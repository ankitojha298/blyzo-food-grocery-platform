import { Payment, Order, Restaurant, MenuItem } from '../models/index.js';
import { verifyWebhookSignature } from '../config/razorpay.js';
import { publishOrderEvent } from '../kafka/producer.js';
import { emitToRoom } from '../sockets/socket.js';
import { getQueue } from '../queues/queue.js';
import mongoose from 'mongoose';
import crypto from 'crypto';

// Webhook Handler for Razorpay payment captures
export const handleWebhook = async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = JSON.stringify(req.body);

    const isValid = verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      console.warn('⚠️ Webhook verification failed. Invalid signature.');
      return res.status(400).json({ success: false, message: 'Invalid signature' });
    }

    const { event, payload } = req.body;
    console.log(`🛎️ PAYMENT_WEBHOOK_RECEIVED: Event=${event}`);

    const paymentEntity = payload.payment?.entity || payload.refund?.entity;
    if (!paymentEntity) {
      return res.status(400).json({ success: false, message: 'Invalid payload structure' });
    }

    const rzpOrderId = paymentEntity.order_id;
    const rzpPaymentId = paymentEntity.payment_id || paymentEntity.id;

    if (event === 'payment.authorized') {
      const payment = await Payment.findOne({ razorpayOrderId: rzpOrderId });
      if (payment && payment.status === 'CREATED') {
        payment.status = 'AUTHORIZED';
        await payment.save();
        console.log(`💰 PAYMENT_AUTHORIZED: OrderId=${payment.orderId}, RazorpayPaymentId=${rzpPaymentId}`);
      }
    } else if (event === 'payment.captured') {
      // Find the associated payment in our database
      const payment = await Payment.findOne({ razorpayOrderId: rzpOrderId });
      if (!payment) {
        console.warn(`⚠️ Payment transaction record not found for Razorpay Order ${rzpOrderId}`);
        return res.status(404).json({ success: false, message: 'Payment transaction not found' });
      }

      // Idempotency check: Ignore duplicate webhooks if payment is already successful
      if (payment.status === 'CAPTURED' || payment.status === 'SUCCESS') {
        console.log(`ℹ️ Webhook duplicate. Payment ${payment.orderId} already processed.`);
        return res.status(200).json({ success: true, duplicate: true });
      }

      // Mark payment as succeeded
      payment.status = 'CAPTURED';
      payment.razorpayPaymentId = rzpPaymentId;
      payment.verifiedAt = new Date();
      await payment.save();

      console.log(`💰 PAYMENT_CAPTURED: OrderId=${payment.orderId}, RazorpayPaymentId=${rzpPaymentId}`);

      // Find and confirm the order
      const order = await Order.findOne({ orderId: payment.orderId })
        .populate('customer', 'name email phone')
        .populate('restaurant', 'name address owner');

      if (order && order.status === 'PLACED') {
        order.status = 'CONFIRMED';
        await order.save();

        // Publish events and notify
        await publishOrderEvent('ORDER_CONFIRMED', order);
        
        emitToRoom(`user:${order.customer._id}`, 'order_status_updated', { orderId: order.orderId, status: 'CONFIRMED' });
        emitToRoom(`restaurant:${order.restaurant._id}`, 'new_order_received', order);
        emitToRoom('admin:ops', 'order_stat_update', { event: 'CONFIRMED' });

        // Queue Smart Rider assignment
        const assignQueue = getQueue('rider-assignment');
        await assignQueue.add('search-rider', { orderId: order._id }, { delay: 1000 });
        console.log(`⏱️ Queued smart rider assignment for order ${order.orderId} from Webhook`);
      }
    } else if (event === 'payment.failed') {
      const payment = await Payment.findOne({ razorpayOrderId: rzpOrderId });
      if (payment && payment.status !== 'CAPTURED' && payment.status !== 'SUCCESS') {
        payment.status = 'FAILED';
        await payment.save();

        console.log(`💰 PAYMENT_FAILED: OrderId=${payment.orderId}`);

        const order = await Order.findOneAndUpdate({ orderId: payment.orderId }, { status: 'PAYMENT_FAILED' });
        if (order) {
          emitToRoom(`user:${order.customer}`, 'order_status_updated', { orderId: order.orderId, status: 'PAYMENT_FAILED' });
          emitToRoom('admin:ops', 'order_stat_update', { event: 'PAYMENT_FAILED' });
        }
      }
    } else if (event === 'refund.created' || event === 'refund.processed') {
      const payment = await Payment.findOne({ razorpayOrderId: rzpOrderId });
      if (payment) {
        payment.status = 'REFUNDED';
        await payment.save();

        console.log(`💰 PAYMENT_REFUNDED: OrderId=${payment.orderId}`);

        const order = await Order.findOneAndUpdate({ orderId: payment.orderId }, { status: 'CANCELLED' });
        if (order) {
          emitToRoom(`user:${order.customer}`, 'order_status_updated', { orderId: order.orderId, status: 'CANCELLED' });
        }
      }
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Webhook processing exception:', error.message);
    res.status(500).json({ success: false, message: 'Webhook capture process error' });
  }
};

// Local helper to generate a human-readable order number
const generateOrderNumber = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `BLYZO-${result}`;
};

// Create simulated test payment & confirmed order
export const createTestPayment = async (req, res) => {
  // Safety check: fail if in production or test mode is not enabled
  if (process.env.NODE_ENV === 'production' || process.env.PAYMENT_MODE !== 'test') {
    return res.status(403).json({
      success: false,
      message: 'Test payment mode is disabled in production.'
    });
  }

  try {
    const { orderData, method, simulateStatus } = req.body;
    const customerId = req.user.id;

    // 1. Validate orderData exists
    if (!orderData || !method) {
      return res.status(400).json({ success: false, message: 'Missing order details or payment method' });
    }

    const { restaurantId, items, deliveryAddress, couponCode, deliveryInstructions } = orderData;
    if (!restaurantId || !items || items.length === 0 || !deliveryAddress) {
      return res.status(400).json({ success: false, message: 'Missing required order fields' });
    }

    // 2. Validate restaurant
    let restaurant = null;
    if (mongoose.Types.ObjectId.isValid(restaurantId)) {
      restaurant = await Restaurant.findById(restaurantId);
    }
    if (!restaurant) {
      restaurant = await Restaurant.findOne({ approvalStatus: 'APPROVED', isActive: true });
      if (!restaurant) {
        return res.status(404).json({ success: false, message: 'Restaurant not found' });
      }
    }

    if (restaurant.approvalStatus !== 'APPROVED' || !restaurant.isActive) {
      return res.status(400).json({
        success: false,
        message: 'This restaurant is currently closed, suspended, or under review.'
      });
    }

    // 3. Recalculate amount
    let subtotal = 0;
    for (const cartItem of items) {
      let dbItem = null;
      if (mongoose.Types.ObjectId.isValid(cartItem.menuItem)) {
        dbItem = await MenuItem.findById(cartItem.menuItem);
      } else {
        dbItem = await MenuItem.findOne({ name: cartItem.name });
      }

      if (dbItem) {
        subtotal += dbItem.price * cartItem.quantity;
      } else {
        subtotal += (cartItem.price || 0) * cartItem.quantity;
      }
    }

    const deliveryFee = restaurant.deliveryTime > 40 ? 50 : 35;
    const tax = Math.round(subtotal * 0.05);
    let discount = 0;

    if (couponCode) {
      if (couponCode === 'BLYZO50') {
        discount = Math.min(Math.round(subtotal * 0.5), 100);
      } else if (couponCode === 'TRYFAST') {
        discount = 30;
      }
    }

    const total = subtotal + deliveryFee + tax - discount;
    const orderNumber = generateOrderNumber();

    // 4. Validate payment method
    const validMethods = ['upi', 'googlepay', 'phonepe', 'paytm', 'card', 'netbanking', 'cod'];
    if (!validMethods.includes(method.toLowerCase())) {
      return res.status(400).json({ success: false, message: 'Invalid payment method' });
    }

    // 5. Simulate status
    const isSuccess = simulateStatus !== 'FAILED';

    // 6. Create test payment record
    const transactionId = `TEST_PAY_${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const paymentStatus = isSuccess ? 'CAPTURED' : 'FAILED';

    // Create payment hash to check for duplicate/idempotency
    const idempotencyKey = crypto
      .createHash('md5')
      .update(`${customerId}:${restaurantId}:${total}:${JSON.stringify(items.map(i => i.menuItem).sort())}:${transactionId}`)
      .digest('hex');

    const payment = await Payment.create({
      orderId: orderNumber,
      amount: total,
      razorpayOrderId: `rzp_test_${crypto.randomBytes(6).toString('hex')}`,
      razorpayPaymentId: transactionId,
      status: paymentStatus,
      method: method.toUpperCase() === 'GOOGLEPAY' || method.toUpperCase() === 'PHONEPE' || method.toUpperCase() === 'PAYTM' ? 'UPI' : method.toUpperCase(),
      idempotencyKey,
      verifiedAt: isSuccess ? new Date() : null
    });

    if (!isSuccess) {
      return res.status(200).json({
        success: false,
        message: 'Payment simulation failed',
        paymentStatus: 'FAILED',
        payment
      });
    }

    // 7. Create order only after success
    const order = await Order.create({
      orderId: orderNumber,
      customer: customerId,
      restaurant: restaurantId,
      items: items.map(i => ({
        menuItem: mongoose.Types.ObjectId.isValid(i.menuItem) ? i.menuItem : new mongoose.Types.ObjectId(),
        name: i.name,
        price: i.price,
        quantity: i.quantity,
        isVeg: i.isVeg ?? true
      })),
      subtotal,
      deliveryFee,
      tax,
      discount,
      total,
      couponCode: couponCode || null,
      status: 'CONFIRMED',
      deliveryInstructions: deliveryInstructions || '',
      deliveryAddress,
      payment: payment._id,
      assignedRider: null,
      eta: restaurant.deliveryTime
    });

    console.log(`🧪 TEST_PAYMENT_SUCCESS: OrderId=${orderNumber}, PaymentId=${transactionId}, Amount=${total}`);

    // Trigger Kafka & WebSocket notifies
    await publishOrderEvent('ORDER_CONFIRMED', order);
    
    const populatedOrder = await Order.findById(order._id)
      .populate('customer', 'name email phone')
      .populate('restaurant', 'name address owner');

    emitToRoom(`user:${order.customer}`, 'order_status_updated', { orderId: order.orderId, status: 'CONFIRMED' });
    emitToRoom(`restaurant:${order.restaurant}`, 'new_order_received', populatedOrder);
    emitToRoom('admin:ops', 'order_stat_update', { event: 'CONFIRMED' });

    // Queue Rider assignment
    const assignQueue = getQueue('rider-assignment');
    await assignQueue.add('search-rider', { orderId: order._id }, { delay: 1000 });

    res.status(201).json({
      success: true,
      message: 'Test payment processed and order created successfully',
      paymentStatus: 'SUCCESS',
      orderId: order._id,
      orderNumber: order.orderId,
      total: order.total,
      paymentMethod: method,
      transactionId,
      order: populatedOrder
    });

  } catch (error) {
    console.error('Test payment creation exception:', error.message);
    res.status(500).json({ success: false, message: 'Failed to process test payment' });
  }
};
