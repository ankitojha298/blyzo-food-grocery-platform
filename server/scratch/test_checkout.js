import axios from 'axios';

const testCheckout = async () => {
  const instance = axios.create({
    baseURL: 'http://localhost:5000/api',
    headers: { 'Content-Type': 'application/json' }
  });

  try {
    console.log('🔄 Logging in test customer...');
    const loginRes = await instance.post('/auth/login', {
      email: 'customer@gmail.com',
      password: 'password123'
    });

    const token = loginRes.data.accessToken;
    instance.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    console.log('🟢 Login successful! Token received.');

    // Fetch restaurants to get a valid ID
    console.log('🔄 Fetching approved restaurants...');
    const restRes = await instance.get('/restaurants');
    const restaurant = restRes.data.restaurants[0];
    
    if (!restaurant) {
      throw new Error('No approved restaurants found. Please run seed or ensure database has restaurants.');
    }
    console.log(`🟢 Using restaurant: ${restaurant.name} (${restaurant._id})`);

    // Prepare mock order payload matching client structure
    const orderPayload = {
      restaurantId: restaurant._id,
      items: [
        {
          menuItem: 'tf-3', // mock trending food item ID
          name: 'Classic Margherita Pizza',
          price: 299,
          quantity: 2,
          isVeg: true
        },
        {
          menuItem: 'tf-4', // another mock ID
          name: 'Double Cheese Burger',
          price: 199,
          quantity: 1,
          isVeg: false
        }
      ],
      deliveryAddress: {
        streetAddress: 'Flat 302, Green Glen Layout, Bellandur',
        city: 'Bengaluru',
        coordinates: { lat: 12.9716, lng: 77.5946 }
      },
      couponCode: 'BLYZO50',
      deliveryInstructions: 'Leave at gate'
    };

    console.log('🔄 Submitting simulated card payment...');
    const checkoutRes = await instance.post('/payments/test/create', {
      orderData: orderPayload,
      method: 'card',
      simulateStatus: 'SUCCESS'
    });

    console.log('🟢 Checkout Response:', JSON.stringify(checkoutRes.data, null, 2));
    console.log('✅ TEST PASSED: Payment and Order created successfully with mock items!');

  } catch (error) {
    console.error('❌ TEST FAILED:', error.response?.data || error.message);
  }
};

testCheckout();
