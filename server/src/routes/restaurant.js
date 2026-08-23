import { Router } from 'express';
import {
  getRestaurants,
  getRestaurantById,
  addMenuItem,
  updateMenuItem,
  deleteMenuItem,
  getCategories,
  createCategory,
  updateRestaurant
} from '../controllers/restaurant.js';
import { getCoupons, createCoupon, deleteCoupon } from '../controllers/admin.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// Public routes
router.get('/', getRestaurants);
router.get('/:id', getRestaurantById);
router.get('/:restaurantId/categories', getCategories);

// Protected routes (Restaurant owners)
router.put('/:id', authenticate, authorizeRoles('RESTAURANT', 'ADMIN'), updateRestaurant);
router.post('/categories', authenticate, authorizeRoles('RESTAURANT'), createCategory);
router.post('/menu', authenticate, authorizeRoles('RESTAURANT'), addMenuItem);
router.put('/menu/:id', authenticate, authorizeRoles('RESTAURANT'), updateMenuItem);
router.delete('/menu/:id', authenticate, authorizeRoles('RESTAURANT'), deleteMenuItem);
router.get('/owner/coupons', authenticate, authorizeRoles('RESTAURANT'), getCoupons);
router.post('/owner/coupons', authenticate, authorizeRoles('RESTAURANT'), createCoupon);
router.delete('/owner/coupons/:id', authenticate, authorizeRoles('RESTAURANT'), deleteCoupon);

// ==========================================
// Preferred Rider Network endpoints
// ==========================================
import {
  getRestaurantRiders,
  requestRiderAssociation,
  approveRiderRequest,
  rejectRiderRequest,
  removeRiderAssociation,
  getRiderAssociations,
  requestRestaurantAssociation,
  acceptAssociationRequest,
  declineAssociationRequest
} from '../controllers/network.js';

router.get('/owner/riders', authenticate, authorizeRoles('RESTAURANT'), getRestaurantRiders);
router.post('/owner/riders/request', authenticate, authorizeRoles('RESTAURANT'), requestRiderAssociation);
router.patch('/owner/riders/:associationId/approve', authenticate, authorizeRoles('RESTAURANT'), approveRiderRequest);
router.patch('/owner/riders/:associationId/reject', authenticate, authorizeRoles('RESTAURANT'), rejectRiderRequest);
router.delete('/owner/riders/:associationId', authenticate, authorizeRoles('RESTAURANT'), removeRiderAssociation);

router.get('/rider/associations', authenticate, authorizeRoles('DELIVERY_PARTNER'), getRiderAssociations);
router.post('/rider/associations/request', authenticate, authorizeRoles('DELIVERY_PARTNER'), requestRestaurantAssociation);
router.patch('/rider/associations/:associationId/accept', authenticate, authorizeRoles('DELIVERY_PARTNER'), acceptAssociationRequest);
router.patch('/rider/associations/:associationId/decline', authenticate, authorizeRoles('DELIVERY_PARTNER'), declineAssociationRequest);

export default router;
