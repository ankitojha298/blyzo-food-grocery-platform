import { Router } from 'express';
import {
  getPendingRestaurants,
  approveRestaurant,
  rejectRestaurant,
  suspendRestaurant,
  reactivateRestaurant,
  getRestaurants,
  getPendingRiders,
  approveRider,
  rejectRider,
  suspendRider,
  reactivateRider,
  getRiders,
  getUsers,
  suspendUser,
  reactivateUser,
  getOrders,
  cancelOrder,
  getCoupons,
  createCoupon,
  deleteCoupon,
  deleteRestaurant,
  restoreRestaurant,
  deleteRider,
  restoreRider,
  deleteUser,
  restoreUser,
  getAuditLogs,
  bulkDeleteRestaurants,
  bulkDeleteRiders,
  bulkDeleteOwners,
  getSystemConfig,
  resetSystemData
} from '../controllers/admin.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// Apply RBAC filters to all admin sub-routes
router.use(authenticate, authorizeRoles('ADMIN'));

// Restaurant applications & lifecycle operations
router.get('/restaurants/applications', getPendingRestaurants);
router.patch('/restaurants/:id/approve', approveRestaurant);
router.patch('/restaurants/:id/reject', rejectRestaurant);
router.patch('/restaurants/:id/suspend', suspendRestaurant);
router.patch('/restaurants/:id/reactivate', reactivateRestaurant);
router.get('/restaurants', getRestaurants);

// Rider applications & lifecycle operations
router.get('/delivery-partners/applications', getPendingRiders);
router.patch('/delivery-partners/:id/approve', approveRider);
router.patch('/delivery-partners/:id/reject', rejectRider);
router.patch('/delivery-partners/:id/suspend', suspendRider);
router.patch('/delivery-partners/:id/reactivate', reactivateRider);
router.get('/delivery-partners', getRiders);

// Users system administration
router.get('/users', getUsers);
router.patch('/users/:id/suspend', suspendUser);
router.patch('/users/:id/reactivate', reactivateUser);

// Orders operational controls
router.get('/orders', getOrders);
router.patch('/orders/:id/cancel', cancelOrder);

// Coupons/Offers management
router.get('/coupons', getCoupons);
router.post('/coupons', createCoupon);
router.delete('/coupons/:id', deleteCoupon);

// Soft deletes and restores
router.delete('/restaurants/:id', deleteRestaurant);
router.patch('/restaurants/:id/restore', restoreRestaurant);
router.delete('/delivery-partners/:id', deleteRider);
router.patch('/delivery-partners/:id/restore', restoreRider);
router.delete('/users/:id', deleteUser);
router.patch('/users/:id/restore', restoreUser);

// Bulk deletes
router.post('/restaurants/bulk-delete', bulkDeleteRestaurants);
router.post('/grocery-stores/bulk-delete', bulkDeleteRestaurants);
router.post('/delivery-partners/bulk-delete', bulkDeleteRiders);
router.post('/restaurant-owners/bulk-delete', bulkDeleteOwners);
router.post('/grocery-owners/bulk-delete', bulkDeleteOwners);

// Audit Action Log
router.get('/audit-logs', getAuditLogs);

// ==========================================
// Admin Force Controls & Preferred Rider Network Overrides
// ==========================================
import {
  getAdminNetwork,
  adminRemoveAssociation,
  adminReassignOrder
} from '../controllers/network.js';

router.get('/network', getAdminNetwork);
router.delete('/network/:associationId', adminRemoveAssociation);
router.post('/orders/:id/reassign', adminReassignOrder);

router.get('/system/config', getSystemConfig);
router.post('/system/reset-data', resetSystemData);

export default router;
