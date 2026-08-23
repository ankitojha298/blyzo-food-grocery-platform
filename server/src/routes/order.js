import { Router } from 'express';
import {
  createOrder,
  verifyPayment,
  updateOrderStatus,
  getOrderById,
  getCustomerOrders,
  getRestaurantOrders,
  getRiderOrders
} from '../controllers/order.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// General authentication applied to all order routes
router.use(authenticate);

// Client order operations
router.post('/', createOrder);
router.post('/verify', verifyPayment);
router.get('/customer', getCustomerOrders);

// Dashboard routes mapped to specific roles
router.get('/restaurant', authorizeRoles('RESTAURANT'), getRestaurantOrders);
router.get('/rider', authorizeRoles('DELIVERY_PARTNER'), getRiderOrders);

// Individual status/read endpoints
router.get('/:id', getOrderById);
router.put('/:id/status', authorizeRoles('RESTAURANT', 'DELIVERY_PARTNER', 'ADMIN'), updateOrderStatus);

export default router;
