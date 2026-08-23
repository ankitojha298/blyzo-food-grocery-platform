import { Router } from 'express';
import { handleWebhook, createTestPayment } from '../controllers/payment.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Razorpay webhook calls this endpoint (no general auth because Razorpay has no user session; verified cryptographically instead)
router.post('/webhook', handleWebhook);

// Internal simulated test payments (only available when environment PAYMENT_MODE=test)
router.post('/test/create', authenticate, createTestPayment);

export default router;
