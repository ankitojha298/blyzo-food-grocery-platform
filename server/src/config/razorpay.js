import Razorpay from 'razorpay';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

let razorpay = null;
let isMockRazorpay = false;

const KEY_ID = process.env.RAZORPAY_KEY_ID;
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || 'blyzo_webhook_secret_123';

if (KEY_ID && KEY_SECRET) {
  try {
    razorpay = new Razorpay({
      key_id: KEY_ID,
      key_secret: KEY_SECRET,
    });
    console.log('🟢 Razorpay SDK initialized successfully');
  } catch (error) {
    console.warn(`⚠️ Failed to initialize Razorpay SDK: ${error.message}. Swapping to Mock Razorpay.`);
    isMockRazorpay = true;
  }
} else {
  console.log('🟡 Razorpay credentials missing. Using Mock Razorpay implementation.');
  isMockRazorpay = true;
}

// Mock Razorpay instance for sandbox verification
const mockRazorpay = {
  orders: {
    create: async (options) => {
      const orderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
      return {
        id: orderId,
        entity: 'order',
        amount: options.amount,
        amount_paid: 0,
        amount_due: options.amount,
        currency: options.currency || 'INR',
        receipt: options.receipt,
        status: 'created',
        created_at: Math.floor(Date.now() / 1000),
      };
    }
  }
};

export const getRazorpayInstance = () => {
  return isMockRazorpay ? mockRazorpay : razorpay;
};

export const verifyRazorpaySignature = (orderId, paymentId, signature) => {
  if (isMockRazorpay) {
    // In mock mode, we accept mock signatures or simulate verification
    return true;
  }
  const body = `${orderId}|${paymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', KEY_SECRET)
    .update(body.toString())
    .digest('hex');
  return expectedSignature === signature;
};

export const verifyWebhookSignature = (rawBody, signature) => {
  if (isMockRazorpay) {
    return true;
  }
  const expectedSignature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  return expectedSignature === signature;
};

export { isMockRazorpay };
