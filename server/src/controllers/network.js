import { Restaurant, DeliveryPartner, RestaurantRiderAssociation, AdminActionLog, Order, User, Notification } from '../models/index.js';
import mongoose from 'mongoose';
import { emitToRoom } from '../sockets/socket.js';

// ==================================================
// RESTAURANT SIDE WORKFLOWS
// ==================================================

// GET /api/restaurants/riders
export const getRestaurantRiders = async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant profile not found.' });
    }

    // 1. My Riders (Approved)
    const myRiders = await RestaurantRiderAssociation.find({
      restaurant: restaurant._id,
      status: 'APPROVED'
    }).populate({
      path: 'rider',
      populate: { path: 'user', select: 'name email phone' }
    });

    // 2. Rider Requests (Pending, requested by Rider)
    const riderRequests = await RestaurantRiderAssociation.find({
      restaurant: restaurant._id,
      status: 'PENDING',
      requestedBy: 'RIDER'
    }).populate({
      path: 'rider',
      populate: { path: 'user', select: 'name email phone' }
    });

    // 3. Sent Requests (Pending, requested by Restaurant)
    const sentRequests = await RestaurantRiderAssociation.find({
      restaurant: restaurant._id,
      status: 'PENDING',
      requestedBy: 'RESTAURANT'
    }).populate({
      path: 'rider',
      populate: { path: 'user', select: 'name email phone' }
    });

    // 4. Available Riders (Admin Approved, not currently associated or pending)
    const existingAssociations = await RestaurantRiderAssociation.find({
      restaurant: restaurant._id,
      status: { $in: ['APPROVED', 'PENDING'] }
    });
    const associatedRiderIds = existingAssociations.map(a => a.rider);

    const availableRiders = await DeliveryPartner.find({
      approvalStatus: 'APPROVED',
      isActive: true,
      _id: { $nin: associatedRiderIds }
    }).populate('user', 'name email phone');

    res.status(200).json({
      success: true,
      myRiders,
      riderRequests,
      sentRequests,
      availableRiders
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/restaurants/riders/request
export const requestRiderAssociation = async (req, res) => {
  try {
    const { riderId } = req.body;
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' });
    }

    const rider = await DeliveryPartner.findById(riderId).populate('user');
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found.' });
    }

    // Security check: Rider must be ADMIN_APPROVED
    if (rider.approvalStatus !== 'APPROVED' || !rider.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Rider must be ADMIN APPROVED and active globally before you can associate.'
      });
    }

    // Check existing
    const existing = await RestaurantRiderAssociation.findOne({
      restaurant: restaurant._id,
      rider: rider._id,
      status: { $in: ['APPROVED', 'PENDING'] }
    });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Relationship request already exists.' });
    }

    const association = await RestaurantRiderAssociation.create({
      restaurant: restaurant._id,
      rider: rider._id,
      status: 'PENDING',
      requestedBy: 'RESTAURANT'
    });

    // Real-time socket event (Section 22: "Spice Route wants to add you as a preferred partner")
    emitToRoom(`rider:${rider._id}`, 'restaurant:request', {
      success: true,
      message: `${restaurant.name} wants to add you as a preferred delivery partner.`,
      associationId: association._id,
      restaurant: {
        _id: restaurant._id,
        name: restaurant.name,
        address: restaurant.address,
        rating: restaurant.rating
      }
    });

    // Database notification log
    await Notification.create({
      recipient: rider.user._id,
      recipientRole: 'DELIVERY_PARTNER',
      type: 'RESTAURANT_REQUEST',
      title: 'Preferred Rider Invite',
      message: `${restaurant.name} has requested to add you to their preferred rider pool.`
    });

    res.status(201).json({ success: true, message: 'Rider association request sent.', association });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/restaurants/riders/:associationId/approve
export const approveRiderRequest = async (req, res) => {
  try {
    const { associationId } = req.params;
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant profile not found.' });
    }

    const association = await RestaurantRiderAssociation.findOne({
      _id: associationId,
      restaurant: restaurant._id
    }).populate({
      path: 'rider',
      populate: { path: 'user' }
    });

    if (!association) {
      return res.status(404).json({ success: false, message: 'Rider association request not found.' });
    }

    // Verify Admin Status
    if (association.rider.approvalStatus !== 'APPROVED' || !association.rider.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Cannot approve rider. Rider is currently suspended or not approved by Admin.'
      });
    }

    association.status = 'APPROVED';
    association.approvedBy = req.user.id;
    association.approvedAt = new Date();
    await association.save();

    // Socket alert & Notification
    emitToRoom(`rider:${association.rider._id}`, 'notification:new', {
      title: 'Partner Approved! 🎉',
      message: `${restaurant.name} has approved your request. You are now a preferred rider.`
    });

    await Notification.create({
      recipient: association.rider.user._id,
      recipientRole: 'DELIVERY_PARTNER',
      type: 'RESTAURANT_APPROVED',
      title: 'Rider Partner Approved',
      message: `You are now listed as a preferred delivery partner for ${restaurant.name}.`
    });

    res.status(200).json({ success: true, message: 'Rider request approved successfully.', association });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/restaurants/riders/:associationId/reject
export const rejectRiderRequest = async (req, res) => {
  try {
    const { associationId } = req.params;
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' });
    }

    const association = await RestaurantRiderAssociation.findOne({
      _id: associationId,
      restaurant: restaurant._id
    });
    if (!association) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    association.status = 'REJECTED';
    await association.save();

    res.status(200).json({ success: true, message: 'Rider association request rejected.', association });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/restaurants/riders/:associationId
export const removeRiderAssociation = async (req, res) => {
  try {
    const { associationId } = req.params;
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant profile not found.' });
    }

    const association = await RestaurantRiderAssociation.findOne({
      _id: associationId,
      restaurant: restaurant._id
    });
    if (!association) {
      return res.status(404).json({ success: false, message: 'Association profile not found.' });
    }

    association.status = 'REMOVED';
    await association.save();

    res.status(200).json({ success: true, message: 'Rider association removed.', association });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


// ==================================================
// RIDER SIDE WORKFLOWS
// ==================================================

// GET /api/restaurants/rider/associations
export const getRiderAssociations = async (req, res) => {
  try {
    const rider = await DeliveryPartner.findOne({ user: req.user.id });
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider profile not found.' });
    }

    // 1. My Restaurant Partners (Approved)
    const myRestaurants = await RestaurantRiderAssociation.find({
      rider: rider._id,
      status: 'APPROVED'
    }).populate('restaurant', 'name address rating coverImage');

    // 2. Incoming Invites (Pending, requested by Restaurant)
    const pendingInvites = await RestaurantRiderAssociation.find({
      rider: rider._id,
      status: 'PENDING',
      requestedBy: 'RESTAURANT'
    }).populate('restaurant', 'name address rating coverImage');

    // 3. Sent Requests (Pending, requested by Rider)
    const sentRequests = await RestaurantRiderAssociation.find({
      rider: rider._id,
      status: 'PENDING',
      requestedBy: 'RIDER'
    }).populate('restaurant', 'name address rating coverImage');

    // 4. Available Restaurants (Any approved restaurant where rider has no association)
    const existing = await RestaurantRiderAssociation.find({
      rider: rider._id,
      status: { $in: ['APPROVED', 'PENDING'] }
    });
    const associatedRestIds = existing.map(a => a.restaurant);

    const availableRestaurants = await Restaurant.find({
      approvalStatus: 'APPROVED',
      isActive: true,
      _id: { $nin: associatedRestIds }
    }).select('name address rating coverImage');

    res.status(200).json({
      success: true,
      myRestaurants,
      pendingInvites,
      sentRequests,
      availableRestaurants
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/restaurants/rider/associations/request
export const requestRestaurantAssociation = async (req, res) => {
  try {
    const { restaurantId } = req.body;
    const rider = await DeliveryPartner.findOne({ user: req.user.id }).populate('user');
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider profile not found.' });
    }

    // Security check: Rider must be ADMIN APPROVED
    if (rider.approvalStatus !== 'APPROVED' || !rider.isActive) {
      return res.status(400).json({ success: false, message: 'You must be approved by BLYZO admin before you can apply.' });
    }

    const restaurant = await Restaurant.findById(restaurantId).populate('owner');
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' });
    }

    const existing = await RestaurantRiderAssociation.findOne({
      restaurant: restaurant._id,
      rider: rider._id,
      status: { $in: ['APPROVED', 'PENDING'] }
    });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Request already exists.' });
    }

    const association = await RestaurantRiderAssociation.create({
      restaurant: restaurant._id,
      rider: rider._id,
      status: 'PENDING',
      requestedBy: 'RIDER'
    });

    // Notify Restaurant
    emitToRoom(`restaurant:${restaurant._id}`, 'rider:request', {
      success: true,
      message: `${rider.user.name} wants to join your preferred rider pool.`,
      associationId: association._id
    });

    await Notification.create({
      recipient: restaurant.owner._id,
      recipientRole: 'RESTAURANT_OWNER',
      type: 'RIDER_REQUEST',
      title: 'New Rider Application',
      message: `${rider.user.name} has requested to join your preferred delivery partner pool.`
    });

    res.status(201).json({ success: true, message: 'Application submitted to restaurant.', association });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/restaurants/rider/associations/:associationId/accept
export const acceptAssociationRequest = async (req, res) => {
  try {
    const { associationId } = req.params;
    const rider = await DeliveryPartner.findOne({ user: req.user.id });
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found.' });
    }

    const association = await RestaurantRiderAssociation.findOne({
      _id: associationId,
      rider: rider._id,
      status: 'PENDING',
      requestedBy: 'RESTAURANT'
    }).populate('restaurant');

    if (!association) {
      return res.status(404).json({ success: false, message: 'Pending invite not found.' });
    }

    association.status = 'APPROVED';
    association.approvedBy = req.user.id;
    association.approvedAt = new Date();
    await association.save();

    // Notify Restaurant
    const restOwner = await User.findById(association.restaurant.owner);
    if (restOwner) {
      await Notification.create({
        recipient: restOwner._id,
        recipientRole: 'RESTAURANT_OWNER',
        type: 'RIDER_ACCEPTED',
        title: 'Rider Joined Pool! 🚴',
        message: `${req.user.name} has accepted your preferred partner invite.`
      });
      emitToRoom(`restaurant:${association.restaurant._id}`, 'notification:new', {
        title: 'Rider Accepted invite',
        message: `${req.user.name} is now in your preferred rider pool.`
      });
    }

    res.status(200).json({ success: true, message: 'Invite accepted. Relationship active.', association });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/restaurants/rider/associations/:associationId/decline
export const declineAssociationRequest = async (req, res) => {
  try {
    const { associationId } = req.params;
    const rider = await DeliveryPartner.findOne({ user: req.user.id });
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found.' });
    }

    const association = await RestaurantRiderAssociation.findOne({
      _id: associationId,
      rider: rider._id,
      status: 'PENDING'
    });
    if (!association) {
      return res.status(404).json({ success: false, message: 'Invite not found.' });
    }

    association.status = 'REJECTED';
    await association.save();

    res.status(200).json({ success: true, message: 'Invite declined.', association });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


// ==================================================
// ADMIN FORCE CONTROL & NETWORK MONITOR
// ==================================================

// GET /api/admin/network
export const getAdminNetwork = async (req, res) => {
  try {
    const associations = await RestaurantRiderAssociation.find()
      .populate('restaurant', 'name address')
      .populate({
        path: 'rider',
        populate: { path: 'user', select: 'name email phone' }
      });
    res.status(200).json({ success: true, associations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/admin/network/:associationId
export const adminRemoveAssociation = async (req, res) => {
  try {
    const { associationId } = req.params;
    const association = await RestaurantRiderAssociation.findById(associationId);
    if (!association) {
      return res.status(404).json({ success: false, message: 'Association record not found.' });
    }

    association.status = 'REMOVED';
    await association.save();

    // Log admin action (Section 28)
    await AdminActionLog.create({
      adminId: req.user.id,
      action: 'REMOVE_RELATIONSHIP',
      entityType: 'RestaurantRiderAssociation',
      entityId: association._id,
      reason: req.body.reason || 'Admin administrative override'
    });

    res.status(200).json({ success: true, message: 'Relationship overridden and removed successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/admin/orders/:id/reassign
export const adminReassignOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { riderId, reason } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order details not found.' });
    }

    const rider = await DeliveryPartner.findById(riderId).populate('user');
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider details not found.' });
    }

    // Security check: Rider details validity (Section 44)
    if (rider.approvalStatus !== 'APPROVED' || !rider.isActive || rider.status !== 'ONLINE') {
      return res.status(400).json({
        success: false,
        message: 'Rider must be ADMIN APPROVED, ACTIVE, and ONLINE to accept assignment.'
      });
    }

    // Reassign order
    const oldRiderId = order.assignedRider;
    order.assignedRider = rider._id;
    order.status = 'RIDER_ASSIGNED';
    await order.save();

    // Reassign details in Rider collection
    rider.activeOrder = order._id;
    rider.status = 'ON_DELIVERY';
    await rider.save();

    // Release old rider
    if (oldRiderId) {
      const oldRider = await DeliveryPartner.findById(oldRiderId);
      if (oldRider) {
        oldRider.activeOrder = null;
        oldRider.status = 'ONLINE';
        await oldRider.save();
      }
    }

    // Log audit
    await AdminActionLog.create({
      adminId: req.user.id,
      action: 'REASSIGN_ORDER',
      entityType: 'Order',
      entityId: order._id,
      reason: reason || 'Manual dispatch override'
    });

    // Notify Rider & Customer
    emitToRoom(`rider:${rider._id}`, 'delivery:new', {
      orderId: order._id,
      restaurantName: 'Admin Override Dispatch',
      total: order.total
    });

    emitToRoom(`customer:${order.customer}`, 'order:status', {
      orderId: order.orderId,
      status: 'RIDER_ASSIGNED',
      riderName: rider.user.name,
      plateNumber: rider.vehicleInfo?.plateNumber
    });

    res.status(200).json({ success: true, message: 'Order reassigned successfully.', order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
