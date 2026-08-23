import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import {
  User,
  Restaurant,
  Category,
  MenuItem,
  DeliveryPartner,
  Order,
  Payment,
  Review,
  Coupon
} from './models/index.js';
import { redisClient } from './config/redis.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/blyzo';

// High-quality food imagery from Unsplash for realistic presentation
const FOOD_IMAGES = {
  biryani: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500&auto=format&fit=crop&q=60',
  burger: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=60',
  pizza: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=60',
  northIndian: 'https://images.unsplash.com/photo-1601050690597-df056fb4ce78?w=500&auto=format&fit=crop&q=60',
  desserts: 'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?w=500&auto=format&fit=crop&q=60',
  beverages: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=500&auto=format&fit=crop&q=60',
  chinese: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=500&auto=format&fit=crop&q=60',
  healthy: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=500&auto=format&fit=crop&q=60',
  southIndian: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=500&auto=format&fit=crop&q=60'
};

const REST_COVERS = [
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&auto=format&fit=crop&q=80'
];

const seedData = async () => {
  try {
    console.log('🔄 Connecting to MongoDB for seeding...');
    await mongoose.connect(MONGODB_URI);
    console.log('🟢 Connected to Database');

    // Clean existing data
    console.log('🧹 Clearing old collections...');
    await User.deleteMany({});
    await Restaurant.deleteMany({});
    await Category.deleteMany({});
    await MenuItem.deleteMany({});
    await DeliveryPartner.deleteMany({});
    await Order.deleteMany({});
    await Payment.deleteMany({});
    await Review.deleteMany({});
    await Coupon.deleteMany({});

    if (redisClient) {
      try {
        await redisClient.del('riders:locations');
        console.log('🧹 Cleared Redis rider locations');
      } catch (err) {
        console.warn('Redis clear failed during seed:', err.message);
      }
    }

    console.log('👥 Creating Default Users (Admin, Customer, Riders)...');
    const salt = await bcrypt.genSalt(10);
    const defaultPassword = await bcrypt.hash('password123', salt);

    // 1. Admin
    const adminUser = await User.create({
      name: 'System Administrator',
      email: 'admin@blyzo.com',
      password: defaultPassword,
      phone: '9876543210',
      role: 'ADMIN'
    });

    // 2. Customer
    const customerUser = await User.create({
      name: 'Rahul Sharma',
      email: 'customer@gmail.com',
      password: defaultPassword,
      phone: '9898989898',
      role: 'CUSTOMER'
    });

    await User.create({
      name: 'Ankit Ojha',
      email: 'ankit@upi.com',
      password: defaultPassword,
      phone: '9898989899',
      role: 'CUSTOMER'
    });

    // 3. Riders (Delivery Partners)
    const riderUsers = [];
    const ridersData = [
      { name: 'Amit Kumar', email: 'rider1@blyzo.com', phone: '9111111111', plate: 'KA-01-EH-1234' },
      { name: 'Vijay Singh', email: 'rider2@blyzo.com', phone: '9222222222', plate: 'KA-03-MX-8888' },
      { name: 'Rohan Patil', email: 'rider3@blyzo.com', phone: '9333333333', plate: 'MH-12-PQ-5678' }
    ];

    for (const rider of ridersData) {
      const u = await User.create({
        name: rider.name,
        email: rider.email,
        password: defaultPassword,
        phone: rider.phone,
        role: 'DELIVERY_PARTNER'
      });
      riderUsers.push(u);

      const dp = await DeliveryPartner.create({
        user: u._id,
        status: 'ONLINE',
        vehicleInfo: { type: 'Bike', plateNumber: rider.plate },
        averageRating: 4.8,
        totalEarnings: 2450,
        approvalStatus: 'APPROVED',
        isActive: true
      });

      // Add to Redis Geospatial locations for assignment simulation
      if (redisClient) {
        try {
          // Central Bangalore: 12.9716 N, 77.5946 E (slightly scattered)
          const offsetLat = (Math.random() - 0.5) * 0.02;
          const offsetLng = (Math.random() - 0.5) * 0.02;
          await redisClient.geoadd('riders:locations', 77.5946 + offsetLng, 12.9716 + offsetLat, dp._id.toString());
        } catch (err) {
          console.warn('Redis geoadd failed during seed:', err.message);
        }
      }
    }

    // 4. Restaurant Owners
    const restaurantOwnerUsers = [];
    for (let i = 1; i <= 20; i++) {
      const owner = await User.create({
        name: `Owner Restaurant ${i}`,
        email: `owner${i}@blyzo.com`,
        password: defaultPassword,
        phone: `99000000${String(i).padStart(2, '0')}`,
        role: 'RESTAURANT'
      });
      restaurantOwnerUsers.push(owner);
    }

    console.log('🍔 Seeding Restaurants and Categories...');
    const cuisines = [
      ['Biryani', 'Mughlai', 'Indian'],
      ['Burgers', 'Fast Food', 'Beverages'],
      ['Pizza', 'Italian', 'Salads'],
      ['Chinese', 'Asian', 'Noodles'],
      ['North Indian', 'Curries', 'Breads'],
      ['Desserts', 'Ice Cream', 'Bakery'],
      ['Healthy', 'Salads', 'Juices'],
      ['South Indian', 'Dosa', 'Idli']
    ];

    const restaurantNames = [
      'Biryani By Kilo', 'Leon Grill', 'Empire Restaurant', 'Truffles Cafe',
      'Corner House', 'Third Wave Coffee', 'Nandhana Palace', 'Punjab Grill',
      'Chai Point', 'Chinatown Junction', 'The Pizza Slice', 'The Salad Bowl',
      'Mani Dum Biryani', 'Wow! Momo', 'Imperial Kitchen', 'Burger Bistro',
      'Sagar Ratna', 'Haldirams Delight', 'Baskin Robbins', 'Subway Fresh'
    ];

    const createdRestaurants = [];
    for (let i = 0; i < restaurantNames.length; i++) {
      const selectedCuisine = cuisines[i % cuisines.length];
      const offsetLat = (Math.random() - 0.5) * 0.04;
      const offsetLng = (Math.random() - 0.5) * 0.04;

      const rest = await Restaurant.create({
        name: restaurantNames[i],
        owner: restaurantOwnerUsers[i]._id,
        cuisine: selectedCuisine,
        rating: parseFloat((4.0 + Math.random() * 0.9).toFixed(1)),
        numRatings: Math.floor(50 + Math.random() * 450),
        deliveryTime: Math.floor(20 + Math.random() * 25),
        distance: parseFloat((1.0 + Math.random() * 4).toFixed(1)),
        costForTwo: Math.floor(250 + Math.random() * 600),
        logo: '',
        coverImage: REST_COVERS[i % REST_COVERS.length],
        address: `${10 + i * 3}, MG Road, Central Bengaluru`,
        location: {
          type: 'Point',
          coordinates: [77.5946 + offsetLng, 12.9716 + offsetLat]
        },
        offers: ['50% OFF up to ₹100', 'Free Delivery above ₹299'],
        active: true,
        approvalStatus: 'APPROVED',
        isActive: true
      });

      createdRestaurants.push(rest);
    }

    console.log('🍕 Seeding categories and menu items (100+ items)...');
    const categoriesNames = ['Recommended', 'Starters', 'Main Course', 'Desserts', 'Drinks'];
    
    // Sample dish structures
    const dishesTemplates = [
      { name: 'Hyderabadi Chicken Biryani', price: 280, isVeg: false, isBestseller: true, img: FOOD_IMAGES.biryani, desc: 'A rich and aromatic rice dish layered with chicken, authentic spices and saffron.' },
      { name: 'Paneer Makhani Biryani', price: 240, isVeg: true, isBestseller: false, img: FOOD_IMAGES.biryani, desc: 'Fragrant basmati rice layered with creamy, spiced paneer pieces.' },
      { name: 'Veg Supreme Burger', price: 140, isVeg: true, isBestseller: true, img: FOOD_IMAGES.burger, desc: 'Crispy vegetable patty topped with lettuce, fresh tomatoes, cheese slice and mayo.' },
      { name: 'Double Cheese Chicken Burger', price: 180, isVeg: false, isBestseller: false, img: FOOD_IMAGES.burger, desc: 'Two juicy chicken patties layered with cheddar cheese, pickles and mustard.' },
      { name: 'Pepperoni Pizza 10 inch', price: 340, isVeg: false, isBestseller: true, img: FOOD_IMAGES.pizza, desc: 'Thin crust loaded with mozzarella cheese and sliced pork pepperoni.' },
      { name: 'Paneer Tikka Pizza', price: 290, isVeg: true, isBestseller: false, img: FOOD_IMAGES.pizza, desc: 'Spiced tandoori paneer cubes, capsicum, onion and coriander on a cheesy base.' },
      { name: 'Butter Chicken Masala', price: 320, isVeg: false, isBestseller: true, img: FOOD_IMAGES.northIndian, desc: 'Classic tandoori chicken cooked in a rich, creamy tomato gravy topped with butter.' },
      { name: 'Dal Makhani Combo', price: 210, isVeg: true, isBestseller: false, img: FOOD_IMAGES.northIndian, desc: 'Overnight simmered black lentils cooked in butter and cream, served with 2 Rotis.' },
      { name: 'Chocolate Fudge Brownie', price: 120, isVeg: true, isBestseller: true, img: FOOD_IMAGES.desserts, desc: 'Decadent chocolate brownie topped with fudge sauce and almonds.' },
      { name: 'Mango Lassi', price: 80, isVeg: true, isBestseller: false, img: FOOD_IMAGES.beverages, desc: 'Sweetened yogurt drink blended with fresh mango pulp.' },
      { name: 'Iced Latte', price: 130, isVeg: true, isBestseller: false, img: FOOD_IMAGES.beverages, desc: 'Chilled espresso topped with cold milk and sweetener.' },
      { name: 'Schezwan Fried Rice', price: 190, isVeg: true, isBestseller: false, img: FOOD_IMAGES.chinese, desc: 'Wok tossed rice with finely chopped veggies in spicy schezwan sauce.' },
      { name: 'Quinoa Avocado Salad', price: 220, isVeg: true, isBestseller: true, img: FOOD_IMAGES.healthy, desc: 'High protein quinoa with fresh avocado chunks, cherry tomatoes and lime dressing.' },
      { name: 'Masala Dosa Classic', price: 110, isVeg: true, isBestseller: true, img: FOOD_IMAGES.southIndian, desc: 'Crispy rice crepe filled with spiced potato mash, served with sambar and coconut chutney.' }
    ];

    const menuItemsInstances = [];

    for (const rest of createdRestaurants) {
      // 1. Create categories for this restaurant
      const categoriesDocs = [];
      for (const catName of categoriesNames) {
        const c = await Category.create({ name: catName, restaurant: rest._id });
        categoriesDocs.push(c);
      }

      // 2. Generate 6 distinct menu items per restaurant
      for (let j = 0; j < 6; j++) {
        const template = dishesTemplates[(rest.name.charCodeAt(0) + j) % dishesTemplates.length];
        const categoryDoc = categoriesDocs[j % categoriesDocs.length];

        const item = await MenuItem.create({
          restaurant: rest._id,
          category: categoryDoc._id,
          name: `${template.name}`,
          description: template.desc,
          price: template.price + (j * 10), // slight variation
          isVeg: template.isVeg,
          isBestseller: template.isBestseller,
          image: template.img,
          rating: parseFloat((4.2 + Math.random() * 0.7).toFixed(1))
        });
        menuItemsInstances.push(item);
      }
    }

    console.log(`🍟 Created ${menuItemsInstances.length} menu items total`);

    console.log('🎫 Seeding Coupons...');
    await Coupon.create([
      { code: 'BLYZO50', discountType: 'PERCENTAGE', discountValue: 50, maxDiscount: 100, minOrderValue: 199, expiryDate: new Date('2028-12-31'), active: true },
      { code: 'TRYFAST', discountType: 'FLAT', discountValue: 30, minOrderValue: 150, expiryDate: new Date('2028-12-31'), active: true },
      { code: 'WELCOME10', discountType: 'PERCENTAGE', discountValue: 10, minOrderValue: 99, expiryDate: new Date('2028-12-31'), active: true }
    ]);

    console.log('📊 Seeding Historic Orders and Payments...');
    // Create 30 historical orders scattered over the past 30 days to build analytics charts
    const ordersStatuses = ['DELIVERED', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'CANCELLED'];
    const activeRider = await DeliveryPartner.findOne();

    for (let k = 1; k <= 30; k++) {
      const rest = createdRestaurants[k % createdRestaurants.length];
      const itemsCount = 1 + (k % 3);
      const itemsSelected = [];
      let subtotal = 0;

      // Select random items from restaurant
      const restItems = menuItemsInstances.filter(item => item.restaurant.toString() === rest._id.toString());
      for (let m = 0; m < itemsCount && m < restItems.length; m++) {
        const item = restItems[m];
        itemsSelected.push({
          menuItem: item._id,
          name: item.name,
          price: item.price,
          quantity: 1,
          isVeg: item.isVeg
        });
        subtotal += item.price;
      }

      const deliveryFee = 35;
      const tax = Math.round(subtotal * 0.05);
      const total = subtotal + deliveryFee + tax;
      const orderNum = `BLYZO-HIST${String(k).padStart(2, '0')}`;
      const orderDate = new Date();
      orderDate.setDate(orderDate.getDate() - k); // step backward in days

      const payment = await Payment.create({
        orderId: orderNum,
        amount: total,
        status: k % 10 === 0 ? 'FAILED' : 'SUCCESS',
        razorpayOrderId: `rzp_order_hist_${k}`,
        razorpayPaymentId: k % 10 === 0 ? null : `rzp_pay_hist_${k}`,
        idempotencyKey: `idempotency_hist_${k}`,
        createdAt: orderDate
      });

      const orderStatus = k % 10 === 0 ? 'PAYMENT_FAILED' : ordersStatuses[k % ordersStatuses.length];

      const order = await Order.create({
        orderId: orderNum,
        customer: customerUser._id,
        restaurant: rest._id,
        items: itemsSelected,
        subtotal,
        deliveryFee,
        tax,
        total,
        status: orderStatus,
        deliveryAddress: {
          streetAddress: 'Flat 302, Green Glen Layout',
          city: 'Bengaluru',
          coordinates: { lat: 12.9716, lng: 77.5946 }
        },
        payment: payment._id,
        assignedRider: orderStatus === 'DELIVERED' ? activeRider._id : null,
        createdAt: orderDate,
        updatedAt: orderDate
      });

      // Create reviews for some delivered orders
      if (orderStatus === 'DELIVERED' && k % 2 === 0) {
        await Review.create({
          user: customerUser._id,
          order: order._id,
          type: 'RESTAURANT',
          referenceId: rest._id,
          rating: 4 + (k % 2),
          comment: 'Delicious food! Handled packaging well, hot and tasty.'
        });
      }
    }

    console.log('✅ Database Seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed with exception:', error.message);
    process.exit(1);
  }
};

seedData();
