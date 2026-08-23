import mongoose from 'mongoose';
import { User, Restaurant, DeliveryPartner, Order, AdminActionLog, Payment, RiderLocation, Review, Notification, RestaurantRiderAssociation, SystemConfig } from '../models/index.js';
import { emitToRoom } from '../sockets/socket.js';
import { redisClient } from '../config/redis.js';
import { assignBestRider } from '../services/riderAssignment.js';

// ==========================================
// 1. Restaurant Approvals & Management
// ==========================================

const logAdminAction = async (adminId, action, entityType, entityId, reason = '') => {
  try {
    await AdminActionLog.create({
      adminId,
      action,
      entityType,
      entityId,
      reason
    });
  } catch (err) {
    console.error('Failed to log admin action:', err.message);
  }
};

const invalidateRestaurantCache = async (restaurantId) => {
  if (!redisClient) return;
  try {
    // Delete specific restaurant menu cache
    await redisClient.del(`restaurant:menu:${restaurantId}`);
    
    // Invalidate list caches
    const keys = await redisClient.keys('restaurants:list:*');
    if (keys && keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch (err) {
    console.warn('Error invalidating Redis cache in admin controller:', err.message);
  }
};

export const getPendingRestaurants = async (req, res) => {
  try {
    const { type } = req.query;
    const restaurants = await Restaurant.find({ approvalStatus: 'PENDING', type: type || 'RESTAURANT' })
      .populate('owner', 'name email phone');
    res.status(200).json({ success: true, restaurants });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const approveRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    const restaurant = await Restaurant.findById(id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    restaurant.approvalStatus = 'APPROVED';
    restaurant.isActive = true;
    restaurant.active = true;
    restaurant.approvedBy = req.user.id;
    restaurant.approvedAt = new Date();
    await restaurant.save();
    await invalidateRestaurantCache(id);

    await logAdminAction(req.user.id, 'ADMIN_APPROVED_RESTAURANT', 'Restaurant', restaurant._id, 'Application approved');

    // Notify owner via socket room
    emitToRoom(`user:${restaurant.owner}`, 'restaurant_status_updated', {
      approvalStatus: 'APPROVED',
      isActive: true
    });

    res.status(200).json({ success: true, message: 'Restaurant approved successfully', restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const rejectRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    }

    const restaurant = await Restaurant.findById(id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    restaurant.approvalStatus = 'REJECTED';
    restaurant.isActive = false;
    restaurant.active = false;
    restaurant.rejectionReason = reason;
    await restaurant.save();
    await invalidateRestaurantCache(id);

    await logAdminAction(req.user.id, 'ADMIN_REJECTED_RESTAURANT', 'Restaurant', restaurant._id, reason);

    emitToRoom(`user:${restaurant.owner}`, 'restaurant_status_updated', {
      approvalStatus: 'REJECTED',
      rejectionReason: reason
    });

    res.status(200).json({ success: true, message: 'Restaurant application rejected', restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const suspendRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    const restaurant = await Restaurant.findById(id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    restaurant.isActive = false;
    restaurant.active = false;
    await restaurant.save();
    await invalidateRestaurantCache(id);

    await logAdminAction(req.user.id, 'ADMIN_SUSPENDED_RESTAURANT', 'Restaurant', restaurant._id, 'Account suspended');

    emitToRoom(`user:${restaurant.owner}`, 'restaurant_status_updated', {
      isActive: false
    });

    res.status(200).json({ success: true, message: 'Restaurant suspended successfully', restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const reactivateRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    const restaurant = await Restaurant.findById(id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    restaurant.isActive = true;
    restaurant.active = true;
    restaurant.approvalStatus = 'APPROVED';
    await restaurant.save();
    await invalidateRestaurantCache(id);

    await logAdminAction(req.user.id, 'ADMIN_REACTIVATED_RESTAURANT', 'Restaurant', restaurant._id, 'Account reactivated');

    emitToRoom(`user:${restaurant.owner}`, 'restaurant_status_updated', {
      isActive: true,
      approvalStatus: 'APPROVED'
    });

    res.status(200).json({ success: true, message: 'Restaurant reactivated successfully', restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getRestaurants = async (req, res) => {
  try {
    const { type } = req.query;
    const filter = type ? { type } : { type: 'RESTAURANT' };
    const restaurants = await Restaurant.find(filter).populate('owner', 'name email phone');
    res.status(200).json({ success: true, restaurants });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


// ==========================================
// 2. Rider Approvals & Management
// ==========================================

export const getPendingRiders = async (req, res) => {
  try {
    const riders = await DeliveryPartner.find({ approvalStatus: 'PENDING' })
      .populate('user', 'name email phone');
    res.status(200).json({ success: true, riders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const approveRider = async (req, res) => {
  try {
    const { id } = req.params;
    const rider = await DeliveryPartner.findById(id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    rider.approvalStatus = 'APPROVED';
    rider.isActive = true;
    rider.approvedBy = req.user.id;
    rider.approvedAt = new Date();
    await rider.save();

    await logAdminAction(req.user.id, 'ADMIN_APPROVED_RIDER', 'DeliveryPartner', rider._id, 'Application approved');

    emitToRoom(`user:${rider.user}`, 'rider_status_updated', {
      approvalStatus: 'APPROVED',
      isActive: true
    });

    res.status(200).json({ success: true, message: 'Rider approved successfully', rider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const rejectRider = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    }

    const rider = await DeliveryPartner.findById(id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    rider.approvalStatus = 'REJECTED';
    rider.isActive = false;
    rider.rejectionReason = reason;
    await rider.save();

    await logAdminAction(req.user.id, 'ADMIN_REJECTED_RIDER', 'DeliveryPartner', rider._id, reason);

    emitToRoom(`user:${rider.user}`, 'rider_status_updated', {
      approvalStatus: 'REJECTED',
      rejectionReason: reason
    });

    res.status(200).json({ success: true, message: 'Rider application rejected', rider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const suspendRider = async (req, res) => {
  try {
    const { id } = req.params;
    const rider = await DeliveryPartner.findById(id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    rider.isActive = false;
    rider.status = 'OFFLINE';
    await rider.save();

    await logAdminAction(req.user.id, 'ADMIN_SUSPENDED_RIDER', 'DeliveryPartner', rider._id, 'Account suspended');

    emitToRoom(`user:${rider.user}`, 'rider_status_updated', {
      isActive: false,
      status: 'OFFLINE'
    });

    res.status(200).json({ success: true, message: 'Rider suspended successfully', rider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const reactivateRider = async (req, res) => {
  try {
    const { id } = req.params;
    const rider = await DeliveryPartner.findById(id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    rider.isActive = true;
    rider.approvalStatus = 'APPROVED';
    await rider.save();

    await logAdminAction(req.user.id, 'ADMIN_REACTIVATED_RIDER', 'DeliveryPartner', rider._id, 'Account reactivated');

    emitToRoom(`user:${rider.user}`, 'rider_status_updated', {
      isActive: true,
      approvalStatus: 'APPROVED'
    });

    res.status(200).json({ success: true, message: 'Rider reactivated successfully', rider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getRiders = async (req, res) => {
  try {
    const riders = await DeliveryPartner.find().populate('user', 'name email phone');
    res.status(200).json({ success: true, riders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


// ==========================================
// 3. User Management
// ==========================================

export const getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password -refreshToken');
    res.status(200).json({ success: true, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const suspendUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.active = false;
    await user.save();

    await logAdminAction(req.user.id, 'ADMIN_SUSPENDED_USER', 'User', user._id, 'Account suspended');

    res.status(200).json({ success: true, message: 'User account suspended', user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const reactivateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.active = true;
    await user.save();

    await logAdminAction(req.user.id, 'ADMIN_REACTIVATED_USER', 'User', user._id, 'Account reactivated');

    res.status(200).json({ success: true, message: 'User account reactivated', user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


// ==========================================
// 4. Order Control
// ==========================================

export const getOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('customer', 'name email phone')
      .populate('restaurant', 'name')
      .populate('assignedRider')
      .populate('payment')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Cancel state validation checks
    if (['DELIVERED', 'CANCELLED'].includes(order.status)) {
      return res.status(400).json({ success: false, message: 'Cannot cancel a completed or already cancelled order.' });
    }

    order.status = 'CANCELLED';
    await order.save();

    // Dispatch WebSocket notification to user, restaurant, and rider
    emitToRoom(`order:${order._id}`, 'order_status_updated', { orderId: order.orderId, status: 'CANCELLED' });
    emitToRoom(`user:${order.customer}`, 'order_status_updated', { orderId: order.orderId, status: 'CANCELLED' });
    emitToRoom(`restaurant:${order.restaurant}`, 'order_status_updated', { orderId: order.orderId, status: 'CANCELLED' });
    if (order.assignedRider) {
      emitToRoom(`user:${order.assignedRider}`, 'order_status_updated', { orderId: order.orderId, status: 'CANCELLED' });
    }
    emitToRoom('admin:ops', 'order_stat_update', { event: 'CANCELLED' });

    res.status(200).json({ success: true, message: 'Order cancelled successfully', order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 5. Coupon / Offers Management (Section 7, 8)
// ==========================================
import { Coupon } from '../models/index.js';

export const getCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ expiryDate: -1 });
    res.status(200).json({ success: true, coupons });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createCoupon = async (req, res) => {
  try {
    const { code, discountType, discountValue, maxDiscount, minOrderValue, expiryDate } = req.body;
    if (!code || !discountType || !discountValue || !expiryDate) {
      return res.status(400).json({ success: false, message: 'Missing required coupon fields' });
    }
    const coupon = await Coupon.create({
      code: code.toUpperCase().trim(),
      discountType,
      discountValue: Number(discountValue),
      maxDiscount: maxDiscount ? Number(maxDiscount) : undefined,
      minOrderValue: minOrderValue ? Number(minOrderValue) : 0,
      expiryDate: new Date(expiryDate),
      active: true
    });
    res.status(201).json({ success: true, message: 'Coupon created successfully', coupon });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    const coupon = await Coupon.findByIdAndDelete(id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }
    res.status(200).json({ success: true, message: 'Coupon deleted successfully', coupon });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 6. Admin Soft-Delete Operations (Sections 10, 11, 12, 14, 15, 17)
// ==========================================

export const deleteRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, override } = req.body;
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Deletion reason is required' });
    }
    const restaurant = await Restaurant.findById(id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    // Check active orders
    const activeOrdersCount = await Order.countDocuments({
      restaurant: id,
      status: { $nin: ['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'DELIVERY_FAILED'] }
    });

    if (activeOrdersCount > 0 && override !== true) {
      return res.status(409).json({
        success: false,
        message: `This restaurant currently has ${activeOrdersCount} active orders. Deletion requires cancel first or admin override.`,
        activeOrdersCount
      });
    }

    restaurant.isDeleted = true;
    restaurant.deletedAt = new Date();
    restaurant.deletedBy = req.user.id;
    restaurant.deletionReason = reason;
    restaurant.isActive = false;
    restaurant.active = false;
    await restaurant.save();

    // Invalidate Redis Caches
    if (redisClient) {
      try {
        await redisClient.del(`restaurant:menu:${restaurant._id}`);
        const keys = await redisClient.keys('restaurants:list:*');
        for (const key of keys) {
          await redisClient.del(key);
        }
      } catch (cacheErr) {
        console.warn('Redis restaurant cache invalidation failed:', cacheErr.message);
      }
    }

    await logAdminAction(req.user.id, 'ADMIN_DELETED_RESTAURANT', 'Restaurant', restaurant._id, reason);

    res.status(200).json({ success: true, message: 'Restaurant deleted successfully', restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const restoreRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    const restaurant = await Restaurant.findById(id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    restaurant.isDeleted = false;
    restaurant.deletedAt = null;
    restaurant.deletedBy = null;
    restaurant.deletionReason = '';
    restaurant.isActive = true;
    restaurant.active = true;
    restaurant.approvalStatus = 'APPROVED';
    await restaurant.save();

    // Invalidate Redis Caches
    if (redisClient) {
      try {
        await redisClient.del(`restaurant:menu:${restaurant._id}`);
        const keys = await redisClient.keys('restaurants:list:*');
        for (const key of keys) {
          await redisClient.del(key);
        }
      } catch (cacheErr) {
        console.warn('Redis restaurant cache invalidation failed:', cacheErr.message);
      }
    }

    await logAdminAction(req.user.id, 'ADMIN_RESTORED_RESTAURANT', 'Restaurant', restaurant._id, 'Restaurant restored');

    res.status(200).json({ success: true, message: 'Restaurant restored successfully', restaurant });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteRider = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, override } = req.body;
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Deletion reason is required' });
    }
    const rider = await DeliveryPartner.findById(id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    // Check active delivery
    const activeDelivery = await Order.findOne({
      assignedRider: id,
      status: { $nin: ['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'DELIVERY_FAILED'] }
    });

    if (activeDelivery && override !== true) {
      return res.status(409).json({
        success: false,
        message: 'Rider currently has an active delivery. Deletion requires admin override.',
        hasActiveDelivery: true
      });
    }

    // Reassign active delivery if override used
    if (activeDelivery && override === true) {
      activeDelivery.assignedRider = null;
      activeDelivery.status = 'READY_FOR_PICKUP';
      await activeDelivery.save();
      // Reassign in background
      assignBestRider(activeDelivery._id).catch(err => console.error('Rider delete assignment re-trigger failed:', err.message));
    }

    rider.isDeleted = true;
    rider.deletedAt = new Date();
    rider.deletedBy = req.user.id;
    rider.deletionReason = reason;
    rider.isActive = false;
    rider.status = 'OFFLINE';
    rider.activeOrder = null;
    await rider.save();

    // Remove rider from Redis Availability / geospatial data
    if (redisClient) {
      try {
        await redisClient.zrem('riders:locations', rider._id.toString());
      } catch (cacheErr) {
        console.warn('Redis zrem failed for rider:', cacheErr.message);
      }
    }

    await logAdminAction(req.user.id, 'ADMIN_DELETED_RIDER', 'DeliveryPartner', rider._id, reason);

    res.status(200).json({ success: true, message: 'Rider deleted successfully', rider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const restoreRider = async (req, res) => {
  try {
    const { id } = req.params;
    const rider = await DeliveryPartner.findById(id);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    rider.isDeleted = false;
    rider.deletedAt = null;
    rider.deletedBy = null;
    rider.deletionReason = '';
    rider.isActive = true;
    rider.approvalStatus = 'APPROVED';
    await rider.save();

    await logAdminAction(req.user.id, 'ADMIN_RESTORED_RIDER', 'DeliveryPartner', rider._id, 'Rider restored');

    res.status(200).json({ success: true, message: 'Rider restored successfully', rider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Deletion reason is required' });
    }
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.isDeleted = true;
    user.deletedAt = new Date();
    user.deletedBy = req.user.id;
    user.deletionReason = reason;
    user.active = false;
    await user.save();

    await logAdminAction(req.user.id, 'ADMIN_DELETED_USER', 'User', user._id, reason);

    res.status(200).json({ success: true, message: 'User deleted successfully', user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const restoreUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.isDeleted = false;
    user.deletedAt = null;
    user.deletedBy = null;
    user.deletionReason = '';
    user.active = true;
    await user.save();

    await logAdminAction(req.user.id, 'ADMIN_RESTORED_USER', 'User', user._id, 'User restored');

    res.status(200).json({ success: true, message: 'User restored successfully', user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAuditLogs = async (req, res) => {
  try {
    const logs = await AdminActionLog.find()
      .populate('adminId', 'name email')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const bulkDeleteRestaurants = async (req, res) => {
  try {
    const { ids, reason, override } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Array of restaurant/store IDs is required' });
    }
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Deletion reason is required' });
    }

    const results = [];
    let deletedCount = 0;
    let failedCount = 0;

    for (const id of ids) {
      try {
        const restaurant = await Restaurant.findById(id);
        if (!restaurant) {
          failedCount++;
          results.push({ id, success: false, message: 'Merchant not found' });
          continue;
        }

        // Check active orders
        const activeOrdersCount = await Order.countDocuments({
          restaurant: id,
          status: { $nin: ['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'DELIVERY_FAILED'] }
        });

        if (activeOrdersCount > 0 && override !== true) {
          failedCount++;
          results.push({
            id,
            success: false,
            message: `Merchant has ${activeOrdersCount} active orders.`
          });
          continue;
        }

        restaurant.isDeleted = true;
        restaurant.deletedAt = new Date();
        restaurant.deletedBy = req.user.id;
        restaurant.deletionReason = reason;
        restaurant.isActive = false;
        restaurant.active = false;
        await restaurant.save();

        // Invalidate Redis
        if (redisClient) {
          try {
            await redisClient.del(`restaurant:menu:${restaurant._id}`);
            const keys = await redisClient.keys('restaurants:list:*');
            for (const key of keys) {
              await redisClient.del(key);
            }
          } catch (cacheErr) {
            console.warn('Redis key clear failed in bulkDelete:', cacheErr.message);
          }
        }

        await logAdminAction(req.user.id, 'ADMIN_DELETED_RESTAURANT', 'Restaurant', restaurant._id, reason);
        deletedCount++;
        results.push({ id, success: true, message: 'Deleted successfully' });
      } catch (err) {
        failedCount++;
        results.push({ id, success: false, message: err.message });
      }
    }

    res.status(200).json({
      success: true,
      deletedCount,
      failedCount,
      results
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const bulkDeleteRiders = async (req, res) => {
  try {
    const { ids, reason, override } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Array of rider IDs is required' });
    }
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Deletion reason is required' });
    }

    const results = [];
    let deletedCount = 0;
    let failedCount = 0;

    for (const id of ids) {
      try {
        const rider = await DeliveryPartner.findById(id);
        if (!rider) {
          failedCount++;
          results.push({ id, success: false, message: 'Rider not found' });
          continue;
        }

        // Check active delivery
        const activeDelivery = await Order.findOne({
          assignedRider: id,
          status: { $nin: ['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'DELIVERY_FAILED'] }
        });

        if (activeDelivery && override !== true) {
          failedCount++;
          results.push({
            id,
            success: false,
            message: 'Rider has an active delivery.'
          });
          continue;
        }

        // Force delete override reassignments
        if (activeDelivery && override === true) {
          activeDelivery.assignedRider = null;
          activeDelivery.status = 'READY_FOR_PICKUP';
          await activeDelivery.save();
          assignBestRider(activeDelivery._id).catch(err => console.error('Bulk Rider assign error:', err.message));
        }

        rider.isDeleted = true;
        rider.deletedAt = new Date();
        rider.deletedBy = req.user.id;
        rider.deletionReason = reason;
        rider.isActive = false;
        rider.status = 'OFFLINE';
        rider.activeOrder = null;
        await rider.save();

        // Remove from Redis Geospatial
        if (redisClient) {
          try {
            await redisClient.zrem('riders:locations', rider._id.toString());
          } catch (cacheErr) {
            console.warn('Redis zrem failed in bulk delete:', cacheErr.message);
          }
        }

        await logAdminAction(req.user.id, 'ADMIN_DELETED_RIDER', 'DeliveryPartner', rider._id, reason);
        deletedCount++;
        results.push({ id, success: true, message: 'Deleted successfully' });
      } catch (err) {
        failedCount++;
        results.push({ id, success: false, message: err.message });
      }
    }

    res.status(200).json({
      success: true,
      deletedCount,
      failedCount,
      results
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const bulkDeleteOwners = async (req, res) => {
  try {
    const { ids, reason } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'Array of owner IDs is required' });
    }
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Deletion reason is required' });
    }

    const results = [];
    let deletedCount = 0;
    let failedCount = 0;

    for (const id of ids) {
      try {
        const owner = await User.findById(id);
        if (!owner) {
          failedCount++;
          results.push({ id, success: false, message: 'Owner not found' });
          continue;
        }

        owner.isDeleted = true;
        owner.deletedAt = new Date();
        owner.deletedBy = req.user.id;
        owner.deletionReason = reason;
        owner.active = false;
        await owner.save();

        // Deactivate associated stores / restaurants
        const restaurants = await Restaurant.find({ owner: id });
        for (const rest of restaurants) {
          rest.isDeleted = true;
          rest.deletedAt = new Date();
          rest.deletedBy = req.user.id;
          rest.deletionReason = `Owner deleted: ${reason}`;
          rest.isActive = false;
          rest.active = false;
          await rest.save();

          // Invalidate Redis
          if (redisClient) {
            try {
              await redisClient.del(`restaurant:menu:${rest._id}`);
              const keys = await redisClient.keys('restaurants:list:*');
              for (const key of keys) {
                await redisClient.del(key);
              }
            } catch (cacheErr) {
              console.warn('Redis key clear failed in bulkOwnerDelete:', cacheErr.message);
            }
          }
          await logAdminAction(req.user.id, 'ADMIN_DELETED_RESTAURANT', 'Restaurant', rest._id, `Owner deleted: ${reason}`);
        }

        await logAdminAction(req.user.id, 'ADMIN_DELETED_USER', 'User', owner._id, reason);
        deletedCount++;
        results.push({ id, success: true, message: 'Owner and associated businesses deleted successfully' });
      } catch (err) {
        failedCount++;
        results.push({ id, success: false, message: err.message });
      }
    }

    res.status(200).json({
      success: true,
      deletedCount,
      failedCount,
      results
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getSystemConfig = async (req, res) => {
  try {
    const launchDateDoc = await SystemConfig.findOne({ key: 'launchDate' });
    res.status(200).json({
      success: true,
      config: {
        launchDate: launchDateDoc ? launchDateDoc.value : new Date()
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const resetSystemData = async (req, res) => {
  try {
    // 1. Environment variable check
    const enableReset = process.env.ENABLE_DATA_RESET === 'true';
    if (!enableReset) {
      return res.status(403).json({
        success: false,
        message: 'Data reset is disabled in this environment.'
      });
    }

    // 2. Require confirmation phrase
    const { confirmation, resetCustomers } = req.body;
    if (confirmation !== 'START FRESH') {
      return res.status(400).json({
        success: false,
        message: 'Invalid confirmation phrase. Please type "START FRESH" exactly.'
      });
    }

    console.log('🧹 BLYZO RESET SYSTEM DATA: Initiating reset procedure...');

    // 3. Clear Database Collections
    await Order.deleteMany({});
    await Payment.deleteMany({});
    await RiderLocation.deleteMany({});
    await Review.deleteMany({});
    await Notification.deleteMany({});
    await RestaurantRiderAssociation.deleteMany({});

    // Reset all riders to OFFLINE, 0 earnings, and empty activeOrder
    await DeliveryPartner.updateMany(
      {},
      { status: 'OFFLINE', totalEarnings: 0, activeOrder: null }
    );

    // Reset Restaurant reviews count and ratings back to default to ensure clean launch
    await Restaurant.updateMany(
      {},
      { rating: 4.0, numRatings: 0 }
    );

    // Clear AdminActionLog except the new one we are about to create
    await AdminActionLog.deleteMany({});

    // If requested, clear all customer user accounts
    let customersCleared = 0;
    if (resetCustomers === true) {
      const result = await User.deleteMany({ role: 'CUSTOMER' });
      customersCleared = result.deletedCount;
    }

    // 4. Update launchDate in SystemConfig
    const newLaunchDate = new Date();
    await SystemConfig.findOneAndUpdate(
      { key: 'launchDate' },
      { value: newLaunchDate },
      { upsert: true, new: true }
    );

    // 5. Clear Redis Caches Specific to BLYZO
    const collectionsCleared = [
      'Orders',
      'Payments',
      'RiderLocations',
      'Reviews',
      'Notifications',
      'RestaurantRiderAssociations',
      'AdminActionLogs'
    ];
    if (resetCustomers === true) {
      collectionsCleared.push('Customer Users');
    }

    if (redisClient) {
      try {
        const menuKeys = await redisClient.keys('restaurant:menu:*');
        if (menuKeys && menuKeys.length > 0) await redisClient.del(menuKeys);

        const listKeys = await redisClient.keys('restaurants:list:*');
        if (listKeys && listKeys.length > 0) await redisClient.del(listKeys);

        const cartKeys = await redisClient.keys('cart:*');
        if (cartKeys && cartKeys.length > 0) await redisClient.del(cartKeys);

        await redisClient.del('riders:locations');
        console.log('🧹 Redis caches matching BLYZO namespaces cleared successfully.');
      } catch (redisErr) {
        console.error('Redis cache invalidation warning during reset:', redisErr.message);
      }
    }

    // 6. Create clean reset Audit action log record
    await AdminActionLog.create({
      adminId: req.user.id,
      action: 'SYSTEM_DATA_RESET',
      entityType: 'SYSTEM',
      entityId: new mongoose.Types.ObjectId(), // fresh id
      reason: `Platform reset to Day 1. Collections cleared: ${collectionsCleared.join(', ')}. User reset: ${resetCustomers}`
    });

    console.log('✨ BLYZO RESET SYSTEM DATA: Platform reset successfully completed!');

    res.status(200).json({
      success: true,
      message: 'BLYZO has been reset to Launch Day',
      resetAt: newLaunchDate,
      collectionsCleared
    });
  } catch (error) {
    console.error('🔴 BLYZO Reset System Error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Platform data reset failed. Please check logs.'
    });
  }
};
