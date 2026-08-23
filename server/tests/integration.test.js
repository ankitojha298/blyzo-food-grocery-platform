import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { User, Order, Payment } from '../src/models/index.js';

describe('BLYZO Backend Integration Tests', () => {
  let customerToken = '';
  let restaurantToken = '';
  let customerUser = null;
  let testOrderId = '';

  beforeAll(async () => {
    // Wait for Mongoose to connect before running tests
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/blyzo');
    }
    
    // Clear test records
    await User.deleteMany({ email: /@test.com$/ });
    await Order.deleteMany({ orderId: /TEST/ });
    await Payment.deleteMany({ orderId: /TEST/ });
    await mongoose.model('Restaurant').deleteMany({ name: /Diner|Restaurant/ });
    await mongoose.model('Category').deleteMany({ name: /Category|Breads/ });
    await mongoose.model('MenuItem').deleteMany({ name: /Food|Garlic/ });
    await mongoose.model('DeliveryPartner').deleteMany({});
  });

  afterAll(async () => {
    await User.deleteMany({ email: /@test.com$/ });
    await Order.deleteMany({ orderId: /TEST/ });
    await Payment.deleteMany({ orderId: /TEST/ });
    await mongoose.model('Restaurant').deleteMany({ name: /Diner|Restaurant/ });
    await mongoose.model('Category').deleteMany({ name: /Category|Breads/ });
    await mongoose.model('MenuItem').deleteMany({ name: /Food|Garlic/ });
    await mongoose.model('DeliveryPartner').deleteMany({});
    await mongoose.connection.close();
  });

  describe('1. Authentication APIs & RBAC Shielding', () => {
    it('should register a new CUSTOMER successfully', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Test Customer',
          email: 'customer@test.com',
          password: 'password123',
          phone: '9999999999',
          role: 'CUSTOMER'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.accessToken).toBeDefined();
      customerToken = res.body.accessToken;
      customerUser = res.body.user;
    });

    it('should register a new RESTAURANT owner successfully', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Test Owner',
          email: 'owner@test.com',
          password: 'password123',
          phone: '8888888888',
          role: 'RESTAURANT',
          restaurantName: 'Test Diner',
          restaurantAddress: 'Test Street 1',
          costForTwo: 300
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      restaurantToken = res.body.accessToken;
    });

    it('should login existing customer user', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'customer@test.com',
          password: 'password123'
        });

      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
    });

    it('should block a customer from accessing restaurant endpoints (RBAC check)', async () => {
      // Trying to register a menu category using CUSTOMER token
      const res = await request(app)
        .post('/api/restaurants/categories')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          name: 'New Category',
          restaurantId: '65f04231b268574100808080'
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Forbidden');
    });
  });

  describe('2. Systems Health Dashboard Endpoint', () => {
    it('should query health logs returning component flags successfully', async () => {
      const res = await request(app)
        .get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('Healthy');
      expect(res.body.components.api).toBe('Healthy');
      expect(res.body.components.mongoDB).toBeDefined();
    });
  });

  describe('3. Order State Machine Transitions Checks', () => {
    it('should block invalid status transitions (e.g. PLACED -> DELIVERED immediately)', async () => {
      // Mock order placement
      const payment = await Payment.create({
        orderId: 'BLYZO-TEST01',
        amount: 200,
        status: 'SUCCESS',
        idempotencyKey: 'idemp_key_test'
      });

      const order = await Order.create({
        orderId: 'BLYZO-TEST01',
        customer: new mongoose.Types.ObjectId(),
        restaurant: new mongoose.Types.ObjectId(),
        items: [{ menuItem: new mongoose.Types.ObjectId(), name: 'Tikka', price: 200, quantity: 1 }],
        subtotal: 200,
        total: 240,
        status: 'PLACED',
        deliveryAddress: { streetAddress: 'Test Road', city: 'BLR', coordinates: { lat: 12, lng: 77 } },
        payment: payment._id
      });

      testOrderId = order._id;

      // Request invalid state shift directly to DELIVERED
      const res = await request(app)
        .put(`/api/orders/${order._id}/status`)
        .set('Authorization', `Bearer ${restaurantToken}`)
        .send({ status: 'DELIVERED' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid status transition');
    });
  });

  describe('4. Payment Gateway & Order Placement Flow Integration', () => {
    let rzpOrderId = '';
    let dbOrderId = '';
    let testOrderNumber = '';
    let testRestaurantId = '';
    let testMenuItemId = '';

    beforeAll(async () => {
      // Create a test Restaurant, Category & MenuItem record
      const owner = await User.findOne({ role: 'RESTAURANT' }) || await User.create({
        name: 'Test Owner Node',
        email: 'nodeowner@test.com',
        password: 'password123',
        phone: '7777777777',
        role: 'RESTAURANT'
      });

      const restaurant = await mongoose.model('Restaurant').create({
        name: 'Test Test Restaurant',
        owner: owner._id,
        cuisine: ['North Indian'],
        costForTwo: 500,
        address: '100 Feet Rd, Indiranagar',
        location: { type: 'Point', coordinates: [77.6409, 12.9784] },
        approvalStatus: 'APPROVED',
        isActive: true
      });
      testRestaurantId = restaurant._id;

      const category = await mongoose.model('Category').create({
        name: 'Test Breads',
        restaurant: restaurant._id
      });

      const menuItem = await mongoose.model('MenuItem').create({
        name: 'Test Garlic Naan',
        price: 80,
        restaurant: restaurant._id,
        category: category._id
      });
      testMenuItemId = menuItem._id;
    });

    afterAll(async () => {
      await mongoose.model('Restaurant').deleteMany({ name: /Test Test/ });
      await mongoose.model('Category').deleteMany({ name: /Test Breads/ });
      await mongoose.model('MenuItem').deleteMany({ name: /Test Garlic/ });
    });

    it('should create an order check and yield a Razorpay receipt successfully', async () => {
      const res = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          restaurantId: testRestaurantId,
          items: [{ menuItem: testMenuItemId, name: 'Test Garlic Naan', price: 80, quantity: 2 }],
          deliveryAddress: {
            streetAddress: '456 Test Gali',
            city: 'Bengaluru',
            coordinates: { lat: 12.97, lng: 77.64 }
          }
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.orderId).toBeDefined();
      expect(res.body.razorpayOrderId).toBeDefined();
      
      testOrderNumber = res.body.orderNumber;
      dbOrderId = res.body.order._id;
      rzpOrderId = res.body.razorpayOrderId;
    });

    it('should verify payment signature and confirm the order status successfully', async () => {
      const res = await request(app)
        .post('/api/orders/verify')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: testOrderNumber,
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: 'pay_testpayment123',
          razorpaySignature: 'secured_mock_signature_field_validation'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.order.status).toBe('CONFIRMED');
    });

    it('should handle idempotent payment verification (duplicate verifies should return 200 order immediately)', async () => {
      const res = await request(app)
        .post('/api/orders/verify')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: testOrderNumber,
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: 'pay_testpayment123',
          razorpaySignature: 'secured_mock_signature_field_validation'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('already verified');
    });

    it('should fetch the order details by MongoDB document Object ID', async () => {
      const res = await request(app)
        .get(`/api/orders/${dbOrderId}`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.order.orderId).toBe(testOrderNumber);
    });

    it('should fetch the order details by human-readable order number reference', async () => {
      const res = await request(app)
        .get(`/api/orders/${testOrderNumber}`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.order._id).toBe(dbOrderId);
    });

    it('should fail to fetch order details and return a 404 for a missing order ID', async () => {
      const res = await request(app)
        .get('/api/orders/BLYZO-INVALIDID999')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('5. Admin Platform Approvals & Controls', () => {
    let adminToken = '';
    let testRestaurantIdPending = '';

    it('should register a new ADMIN user successfully', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Test Admin',
          email: 'admin@test.com',
          password: 'password123',
          phone: '7777777777',
          role: 'ADMIN'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      adminToken = res.body.accessToken;
    });

    it('should register a new RESTAURANT and verify it starts as PENDING and INACTIVE', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Pending Owner',
          email: 'pendingowner@test.com',
          password: 'password123',
          phone: '6666666666',
          role: 'RESTAURANT',
          restaurantName: 'Pending Diner',
          restaurantAddress: 'Pending Street 99',
          costForTwo: 200
        });

      expect(res.status).toBe(201);
      
      const rest = await mongoose.model('Restaurant').findOne({ name: 'Pending Diner' });
      expect(rest.approvalStatus).toBe('PENDING');
      expect(rest.isActive).toBe(false);
      testRestaurantIdPending = rest._id;
    });

    it('should block order checkout if the restaurant is pending approval', async () => {
      const res = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          restaurantId: testRestaurantIdPending,
          items: [{ menuItem: '65f04231b268574100808080', name: 'Pending Dish', price: 100, quantity: 1 }],
          deliveryAddress: {
            streetAddress: '123 St',
            city: 'Bengaluru',
            coordinates: { lat: 12.9, lng: 77.6 }
          }
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('review');
    });

    it('should approve restaurant application successfully via admin API', async () => {
      const res = await request(app)
        .patch(`/api/admin/restaurants/${testRestaurantIdPending}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.restaurant.approvalStatus).toBe('APPROVED');
      expect(res.body.restaurant.isActive).toBe(true);
    });

    it('should allow order checkout after restaurant has been approved', async () => {
      // Create a menuItem for this restaurant
      const cat = await mongoose.model('Category').create({
        name: 'Pending Category',
        restaurant: testRestaurantIdPending
      });
      const item = await mongoose.model('MenuItem').create({
        name: 'Approved Food',
        price: 120,
        restaurant: testRestaurantIdPending,
        category: cat._id
      });

      const res = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          restaurantId: testRestaurantIdPending,
          items: [{ menuItem: item._id, name: 'Approved Food', price: 120, quantity: 2 }],
          deliveryAddress: {
            streetAddress: '123 St',
            city: 'Bengaluru',
            coordinates: { lat: 12.9, lng: 77.6 }
          }
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      // Cleanup
      await mongoose.model('Category').findByIdAndDelete(cat._id);
      await mongoose.model('MenuItem').findByIdAndDelete(item._id);
    });
  });
});
