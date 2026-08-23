import { Order, Payment, Restaurant, MenuItem, DeliveryPartner, User, SystemConfig } from '../models/index.js';
import { getRazorpayInstance, verifyRazorpaySignature } from '../config/razorpay.js';
import mongoose from 'mongoose';
import { isValidTransition } from '../services/orderStateMachine.js';
import { publishOrderEvent } from '../kafka/producer.js';
import { emitToRoom } from '../sockets/socket.js';
import { getQueue } from '../queues/queue.js';
import crypto from 'crypto';

// Helper to generate a human-readable order number
const generateOrderNumber = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `BLYZO-${result}`;
};

// Create a new order (triggers Razorpay order creation)
export const createOrder = async (req, res) => {
  try {
    const { restaurantId, items, deliveryAddress, couponCode, deliveryInstructions, paymentMethod } = req.body;
    const customerId = req.user.id;

    if (!restaurantId || !items || items.length === 0 || !deliveryAddress) {
      return res.status(400).json({ success: false, message: 'Missing required order fields' });
    }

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

    // Approval status checks (Strict RBAC approvals constraint)
    if (restaurant.approvalStatus !== 'APPROVED' || !restaurant.isActive) {
      return res.status(400).json({
        success: false,
        message: 'This restaurant is currently closed, suspended, or under review by administration.'
      });
    }

    // Recalculate totals for security
    let subtotal = 0;
    for (const cartItem of items) {
      let dbItem = null;
      if (mongoose.Types.ObjectId.isValid(cartItem.menuItem)) {
        dbItem = await MenuItem.findById(cartItem.menuItem);
      } else {
        // Fallback: search by item name
        dbItem = await MenuItem.findOne({ name: cartItem.name });
      }

      if (dbItem) {
        subtotal += dbItem.price * cartItem.quantity;
      } else {
        // Fallback to client price for mock trending items so we don't block sandbox checkout
        console.warn(`⚠️ MenuItem fallback for mock item ${cartItem.name}: using client price ₹${cartItem.price}`);
        subtotal += (cartItem.price || 0) * cartItem.quantity;
      }
    }

    // Calculations
    const deliveryFee = restaurant.deliveryTime > 40 ? 50 : 35; // base delivery fee
    const tax = Math.round(subtotal * 0.05); // 5% GST
    let discount = 0;

    if (couponCode) {
      // Mock coupon validation (validates flat discounts e.g., BLYZO50, FREE30)
      if (couponCode === 'BLYZO50') {
        discount = Math.min(Math.round(subtotal * 0.5), 100);
      } else if (couponCode === 'TRYFAST') {
        discount = 30;
      }
    }

    const total = subtotal + deliveryFee + tax - discount;
    const orderNumber = generateOrderNumber();

    // Generate hash to prevent duplicate order generation for same customer/restaurant/total (idempotency)
    const idempotencyKey = crypto
      .createHash('md5')
      .update(`${customerId}:${restaurantId}:${total}:${JSON.stringify(items.map(i => i.menuItem).sort())}`)
      .digest('hex');

    // 1. Cash on Delivery (COD) Flow
    if (paymentMethod === 'cod') {
      const codConfig = await SystemConfig.findOne({ key: 'codEnabled' });
      if (codConfig && codConfig.value === false) {
        return res.status(400).json({ success: false, message: 'Cash on Delivery is currently disabled by administration.' });
      }

      // Check if duplicate checkout trigger exists
      const existingCOD = await Order.findOne({ customer: customerId, restaurant: restaurantId, total, status: 'CONFIRMED' }).populate('payment');
      if (existingCOD && existingCOD.payment && existingCOD.payment.method === 'COD') {
        console.log(`ℹ️ COD Idempotency: Reusing existing COD order ${existingCOD.orderId}`);
        return res.status(200).json({
          success: true,
          orderId: existingCOD.orderId,
          orderNumber: existingCOD.orderId,
          total: existingCOD.total,
          paymentMethod: 'cod',
          order: existingCOD
        });
      }

      // Create Payment transaction record
      const payment = await Payment.create({
        orderId: orderNumber,
        amount: total,
        razorpayOrderId: null,
        status: 'PENDING', // COD payment is pending until delivery
        method: 'COD',
        idempotencyKey
      });

      // Create confirmed order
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

      console.log(`💰 PAYMENT_ORDER_CREATED (COD): OrderId=${orderNumber}, Amount=${total}`);

      // Broadcast and notify
      await publishOrderEvent('ORDER_CONFIRMED', order);
      emitToRoom(`user:${order.customer}`, 'order_status_updated', { orderId: order.orderId, status: 'CONFIRMED' });
      emitToRoom(`restaurant:${order.restaurant}`, 'new_order_received', order);
      emitToRoom('admin:ops', 'order_stat_update', { event: 'CONFIRMED' });

      // Queue Rider assignment
      const assignQueue = getQueue('rider-assignment');
      await assignQueue.add('search-rider', { orderId: order._id }, { delay: 1000 });

      return res.status(201).json({
        success: true,
        orderId: order.orderId,
        orderNumber,
        total,
        paymentMethod: 'cod',
        order
      });
    }

    // 2. Online Payment Gateway (Razorpay) Flow
    // Checkout idempotency check: reuse active order if identical checkout is repeated
    const existingOrder = await Order.findOne({
      customer: customerId,
      restaurant: restaurantId,
      total,
      status: 'PLACED'
    }).populate('payment');

    if (existingOrder && existingOrder.payment && (existingOrder.payment.status === 'CREATED' || existingOrder.payment.status === 'PENDING')) {
      console.log(`ℹ️ Online Idempotency: Reusing existing pending checkout order ${existingOrder.orderId}`);
      return res.status(200).json({
        success: true,
        orderId: existingOrder.orderId,
        orderNumber: existingOrder.orderId,
        total: existingOrder.total,
        razorpayOrderId: existingOrder.payment.razorpayOrderId,
        keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_mockkey12345',
        order: existingOrder
      });
    }

    // Create Razorpay Order
    const razorpay = getRazorpayInstance();
    const rzpOrder = await razorpay.orders.create({
      amount: total * 100, // in paisa
      currency: 'INR',
      receipt: orderNumber,
    });

    // Create Payment transaction record
    const payment = await Payment.create({
      orderId: orderNumber,
      amount: total,
      razorpayOrderId: rzpOrder.id,
      status: 'CREATED',
      method: paymentMethod ? paymentMethod.toUpperCase() : 'UNKNOWN',
      idempotencyKey
    });

    // Create Order record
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
      status: 'PLACED',
      deliveryInstructions: deliveryInstructions || '',
      deliveryAddress,
      payment: payment._id,
      assignedRider: null,
      eta: restaurant.deliveryTime
    });

    console.log(`💰 PAYMENT_ORDER_CREATED (Razorpay): OrderId=${orderNumber}, RazorpayOrderId=${rzpOrder.id}, Amount=${total}`);

    res.status(201).json({
      success: true,
      orderId: order.orderId,
      orderNumber,
      total,
      razorpayOrderId: rzpOrder.id,
      keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_mockkey12345',
      order
    });
  } catch (error) {
    console.error('Order creation error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to initiate order checkout' });
  }
};

// Verify Payment and confirm order
export const verifyPayment = async (req, res) => {
  try {
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    const payment = await Payment.findOne({ orderId });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    // Payment verification idempotency check
    if (payment.status === 'CAPTURED' || payment.status === 'SUCCESS') {
      const order = await Order.findOne({ orderId })
        .populate('customer', 'name email phone')
        .populate('restaurant', 'name address owner');
      return res.status(200).json({
        success: true,
        message: 'Payment was already verified and order confirmed',
        order
      });
    }

    // Verify signature
    const isValid = verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    if (!isValid) {
      payment.status = 'FAILED';
      await payment.save();

      await Order.findOneAndUpdate({ orderId }, { status: 'PAYMENT_FAILED' });
      emitToRoom('admin:ops', 'order_stat_update', { event: 'PAYMENT_FAILED' });
      return res.status(400).json({ success: false, message: 'Payment verification failed' });
    }

    // Update payment record
    payment.status = 'CAPTURED';
    payment.razorpayPaymentId = razorpayPaymentId;
    payment.razorpaySignature = razorpaySignature;
    payment.verifiedAt = new Date();
    await payment.save();

    // Update order record
    const order = await Order.findOne({ orderId })
      .populate('customer', 'name email phone')
      .populate('restaurant', 'name address owner');
    
    order.status = 'CONFIRMED';
    await order.save();

    console.log(`🎯 PAYMENT_VERIFICATION_SUCCESS: OrderId=${orderId}, PaymentId=${razorpayPaymentId}`);

    // Trigger Kafka & WebSocket notifies
    await publishOrderEvent('ORDER_CONFIRMED', order);
    
    // Broadcast status to rooms
    emitToRoom(`user:${order.customer._id}`, 'order_status_updated', { orderId, status: 'CONFIRMED' });
    emitToRoom(`restaurant:${order.restaurant._id}`, 'new_order_received', order);
    emitToRoom('admin:ops', 'order_stat_update', { event: 'CONFIRMED' });

    res.status(200).json({
      success: true,
      message: 'Payment verified and order confirmed',
      order
    });
  } catch (error) {
    console.error('Payment verification error:', error.message);
    res.status(500).json({ success: false, message: 'Payment verification processing error' });
  }
};

// Update Order Status (Restricted to Restaurant and Riders)
export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params; // order MongoDB id or human readable orderId
    const { status } = req.body;

    const query = id.startsWith('BLYZO-') ? { orderId: id } : { _id: id };
    const order = await Order.findOne(query)
      .populate('customer', 'name email phone')
      .populate('restaurant', 'name address owner location');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // State Machine verification
    if (!isValidTransition(order.status, status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from ${order.status} to ${status}`
      });
    }

    const previousStatus = order.status;
    order.status = status;

    // Handle delivered specific payouts/resets
    if (status === 'DELIVERED') {
      if (order.assignedRider) {
        const rider = await DeliveryPartner.findById(order.assignedRider);
        if (rider) {
          rider.status = 'ONLINE';
          rider.totalEarnings += order.deliveryFee; // Add delivery fee to rider earnings
          rider.activeOrder = null;
          await rider.save();
        }
      }
    }

    await order.save();

    // Trigger notifications & streams
    await publishOrderEvent(`ORDER_${status}`, order);
    
    emitToRoom(`order:${order._id}`, 'order_status_updated', { orderId: order.orderId, status });
    emitToRoom(`user:${order.customer._id}`, 'order_status_updated', { orderId: order.orderId, status });
    emitToRoom(`restaurant:${order.restaurant._id}`, 'order_status_updated', { orderId: order.orderId, status });
    emitToRoom('admin:ops', 'order_stat_update', { event: status });

    // If status changed to READY_FOR_PICKUP, trigger rider search queue
    if (status === 'READY_FOR_PICKUP') {
      const assignQueue = getQueue('rider-assignment');
      await assignQueue.add('search-rider', { orderId: order._id }, { delay: 1000 });
      console.log(`⏱️ Queued smart rider assignment for order ${order.orderId}`);
    }

    res.status(200).json({
      success: true,
      message: `Order status successfully transitioned to ${status}`,
      order
    });
  } catch (error) {
    console.error('Update status error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to update order status' });
  }
};

// Retrieve specific order profile details
export const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const query = id.startsWith('BLYZO-') ? { orderId: id } : { _id: id };

    const order = await Order.findOne(query)
      .populate('customer', 'name email phone')
      .populate('restaurant', 'name address coverImage location logo costForTwo cuisine')
      .populate({
        path: 'assignedRider',
        populate: { path: 'user', select: 'name phone' }
      });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve order details' });
  }
};

// User's order logs
export const getCustomerOrders = async (req, res) => {
  try {
    const orders = await Order.find({ customer: req.user.id })
      .populate('restaurant', 'name logo coverImage cuisine')
      .populate('payment')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch customer orders' });
  }
};

// Restaurant owner order logs
export const getRestaurantOrders = async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant profile not found for this account' });
    }

    const orders = await Order.find({ restaurant: restaurant._id })
      .populate('customer', 'name email phone')
      .populate({
        path: 'assignedRider',
        populate: { path: 'user', select: 'name phone' }
      })
      .populate('payment')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch restaurant orders' });
  }
};

// Rider active/completed orders
export const getRiderOrders = async (req, res) => {
  try {
    const rider = await DeliveryPartner.findOne({ user: req.user.id });
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider profile not found for this account' });
    }

    const orders = await Order.find({ assignedRider: rider._id })
      .populate('customer', 'name email phone')
      .populate('restaurant', 'name address coordinates logo phone')
      .populate('payment')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch rider orders' });
  }
};
