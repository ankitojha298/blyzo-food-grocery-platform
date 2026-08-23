import { Order, DeliveryPartner, User, RestaurantRiderAssociation } from '../models/index.js';
import { redisClient } from '../config/redis.js';
import { emitToRoom } from '../sockets/socket.js';
import { publishOrderEvent } from '../kafka/producer.js';

/**
 * Searches for the best delivery partner and assigns them.
 * @param {string} orderObjectId - MongoDB Order Id
 */
export const assignBestRider = async (orderObjectId) => {
  try {
    const order = await Order.findById(orderObjectId).populate('restaurant');
    if (!order) {
      console.error(`❌ Rider assignment aborted: Order ${orderObjectId} not found.`);
      return false;
    }

    if (order.status !== 'READY_FOR_PICKUP' && order.status !== 'CONFIRMED') {
      console.log(`ℹ️ Order ${order.orderId} is currently ${order.status}. Rider assignment is only for preparing/ready orders.`);
      return false;
    }

    const restaurant = order.restaurant;
    if (!restaurant || !restaurant.location || !restaurant.location.coordinates) {
      console.error(`❌ Restaurant info or coordinates missing for order ${order.orderId}`);
      return false;
    }

    const [restLng, restLat] = restaurant.location.coordinates;
    console.log(`🔍 Smart Rider Assignment initiated for ${order.orderId} near [Lng: ${restLng}, Lat: ${restLat}]`);

    // Fetch preferred riders list for the restaurant (Section 17)
    const associations = await RestaurantRiderAssociation.find({
      restaurant: restaurant._id,
      status: 'APPROVED'
    });
    const preferredRiderIds = associations.map(a => a.rider.toString());

    // 1. Redis Geospatial query for nearby online riders within 5km radius
    let nearbyRiders = [];
    if (redisClient) {
      try {
        // GEORADIUS/GEOSEARCH returns: [ [member, distance], ... ]
        nearbyRiders = await redisClient.geosearch(
          'riders:locations',
          'FROMLONLAT', restLng, restLat,
          'BYRADIUS', 5, 'km',
          'WITHDIST'
        );
      } catch (redisErr) {
        console.error('Redis Geosearch failed:', redisErr.message);
      }
    }

    // Fallback: If Redis search returns nothing or failed, query ONLINE delivery partners from MongoDB directly
    if (nearbyRiders.length === 0) {
      console.log('🟡 Redis query returned no riders. Fetching ONLINE riders from MongoDB directly...');
      const onlinePartners = await DeliveryPartner.find({ status: 'ONLINE', activeOrder: null });
      nearbyRiders = onlinePartners.map(p => [p._id.toString(), '2.0']); // Assume default 2km distance
    }

    console.log(`Found ${nearbyRiders.length} candidate rider(s) within range.`);

    const candidates = [];
    for (const [riderId, distanceStr] of nearbyRiders) {
      const distance = parseFloat(distanceStr);
      const riderIdStr = riderId.toString();
      
      const rider = await DeliveryPartner.findById(riderIdStr).populate('user', 'name phone');
      
      // Security checks (Section 18 / Section 44)
      if (!rider || rider.status !== 'ONLINE' || rider.activeOrder || rider.approvalStatus !== 'APPROVED' || !rider.isActive) {
        continue; // skip if offline, busy, suspended, or pending
      }

      // Ranking priorities scoring
      const rating = rider.averageRating || 5.0;
      const activeOrdersCount = rider.activeOrder ? 1 : 0;
      
      // Preferred riders get a substantial ranking boost (represented by a negative offset)
      const isPreferred = preferredRiderIds.includes(riderIdStr);
      const preferredOffset = isPreferred ? -10.0 : 0.0;

      const score = (distance * 0.4) + ((5 - rating) * 0.3) + (activeOrdersCount * 0.3) + preferredOffset;

      candidates.push({ rider, distance, score, isPreferred });
    }

    // Sort by lowest score (lowest score is best match)
    candidates.sort((a, b) => a.score - b.score);

    if (candidates.length === 0) {
      console.warn(`⚠️ No available riders found for Order ${order.orderId}. Re-queueing assignment search.`);
      return false;
    }

    // Try assigning the top candidate by acquiring a Redis lock
    for (const candidate of candidates) {
      const riderIdStr = candidate.rider._id.toString();
      const lockKey = `lock:rider:assign:${riderIdStr}`;
      
      let acquiredLock = false;
      if (redisClient) {
        try {
          // Acquire lock for 15 seconds
          const result = await redisClient.set(lockKey, 'locked', 'EX', 15, 'NX');
          acquiredLock = (result === 'OK');
        } catch (lockErr) {
          console.error('Lock acquisition failed:', lockErr.message);
          acquiredLock = true; // fallback to true in local mock setups
        }
      } else {
        acquiredLock = true;
      }

      if (acquiredLock) {
        console.log(`🟢 Lock acquired for rider ${candidate.rider.user.name}. Assigning to order.`);
        
        // Update Order assigned details
        order.assignedRider = candidate.rider._id;
        order.status = 'RIDER_ASSIGNED';
        order.riderCoordinates = {
          lat: restLat + (Math.random() - 0.5) * 0.005, // mock initial offset near restaurant
          lng: restLng + (Math.random() - 0.5) * 0.005
        };
        await order.save();

        // Update Rider active order state
        candidate.rider.status = 'ON_DELIVERY';
        candidate.rider.activeOrder = order._id;
        await candidate.rider.save();

        // Publish event to Kafka
        await publishOrderEvent('RIDER_ASSIGNED', order);

        // Notify restaurant if fallback was used (Section 18)
        if (!candidate.isPreferred) {
          emitToRoom(`restaurant:${restaurant._id}`, 'notification:new', {
            title: 'Nearby Rider Assigned',
            message: 'No preferred rider was available. System has assigned a nearby online rider.'
          });
        }

        // Notify client and rider through Socket.IO
        emitToRoom(`user:${order.customer}`, 'order_status_updated', { orderId: order.orderId, status: 'RIDER_ASSIGNED' });
        emitToRoom(`rider:${riderIdStr}`, 'new_delivery_request', {
          orderId: order._id,
          orderNumber: order.orderId,
          restaurantName: restaurant.name,
          restaurantAddress: restaurant.address,
          customerAddress: order.deliveryAddress.streetAddress,
          distance: candidate.distance.toFixed(1),
          estimatedEarnings: order.deliveryFee,
          eta: order.eta
        });

        // Trigger socket alert to the customer room
        emitToRoom(`order:${order._id}`, 'rider_assigned', {
          riderName: candidate.rider.user.name,
          riderPhone: candidate.rider.user.phone,
          coords: order.riderCoordinates
        });

        return true;
      }
    }

    return false;
  } catch (error) {
    console.error('Error in smart rider assignment service:', error.message);
    return false;
  }
};
