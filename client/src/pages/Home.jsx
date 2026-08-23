import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { toast } from 'react-hot-toast';
import io from 'socket.io-client';
import api from '../utils/api.js';
import { addToCart, clearCart } from '../store/cartSlice.js';
import { Search, Star, Clock, Compass, DollarSign, Sparkles, MapPin, ArrowRight, ArrowLeft, ShieldCheck, Heart, Percent, Zap, Gift, Check } from 'lucide-react';
import { SafeImage } from '../components/SafeImage.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

const CATEGORIES = [
  { name: 'Biryani', image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&auto=format&fit=crop&q=60' },
  { name: 'Pizza', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=200&auto=format&fit=crop&q=60' },
  { name: 'Burger', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=200&auto=format&fit=crop&q=60' },
  { name: 'Indian', image: 'https://images.unsplash.com/photo-1601050690597-df056fb4ce78?w=200&auto=format&fit=crop&q=60' },
  { name: 'Chinese', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=200&auto=format&fit=crop&q=60' },
  { name: 'Desserts', image: 'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?w=200&auto=format&fit=crop&q=60' },
  { name: 'Healthy', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=200&auto=format&fit=crop&q=60' },
  { name: 'Beverages', image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=200&auto=format&fit=crop&q=60' },
  { name: 'Momos', image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=200&auto=format&fit=crop&q=60' },
  { name: 'Rolls', image: 'https://images.unsplash.com/photo-1626132647523-66f5bf380027?w=200&auto=format&fit=crop&q=60' }
];

const GROCERY_CATEGORIES = [
  { name: 'Vegetables', image: 'https://images.unsplash.com/photo-1597362925123-77861d3fbac7?w=200&auto=format&fit=crop&q=60' },
  { name: 'Fruits', image: 'https://images.unsplash.com/photo-1610397613050-3ee99347e6f8?w=200&auto=format&fit=crop&q=60' },
  { name: 'Dairy', image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=200&auto=format&fit=crop&q=60' },
  { name: 'Bakery', image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=200&auto=format&fit=crop&q=60' },
  { name: 'Beverages', image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=200&auto=format&fit=crop&q=60' },
  { name: 'Snacks', image: 'https://images.unsplash.com/photo-1599490659213-e2b9527bc087?w=200&auto=format&fit=crop&q=60' },
  { name: 'Staples', image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=200&auto=format&fit=crop&q=60' },
  { name: 'Personal Care', image: 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=200&auto=format&fit=crop&q=60' }
];

const MOCK_GROCERY_STORES = [
  {
    _id: 'mock-grocery-1',
    name: 'Blinkit Store',
    cuisine: ['Groceries', 'Fruits & Veg'],
    rating: 4.5,
    deliveryTime: 20,
    distance: 1.2,
    costForTwo: 200,
    logo: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=80',
    address: 'Sector 4, HSR Layout, Bengaluru',
    offers: ['Upto 20% OFF']
  },
  {
    _id: 'mock-grocery-2',
    name: 'BigBasket',
    cuisine: ['Fruits & Veg', 'Dairy & Eggs'],
    rating: 4.4,
    deliveryTime: 30,
    distance: 2.1,
    costForTwo: 300,
    logo: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=200&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=800&auto=format&fit=crop&q=80',
    address: 'Indiranagar, Bengaluru',
    offers: ['Upto 25% OFF']
  },
  {
    _id: 'mock-grocery-3',
    name: 'DMart Ready',
    cuisine: ['Beverages', 'Snacks'],
    rating: 4.3,
    deliveryTime: 35,
    distance: 3.5,
    costForTwo: 500,
    logo: 'https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=200&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=800&auto=format&fit=crop&q=80',
    address: 'Koramangala, Bengaluru',
    offers: ['Upto 30% OFF']
  },
  {
    _id: 'mock-grocery-4',
    name: "Nature's Basket",
    cuisine: ['Personal Care', 'Household'],
    rating: 4.6,
    deliveryTime: 25,
    distance: 1.8,
    costForTwo: 450,
    logo: 'https://images.unsplash.com/photo-1588964895597-cfccd6e2dbf9?w=200&auto=format&fit=crop&q=80',
    coverImage: 'https://images.unsplash.com/photo-1588964895597-cfccd6e2dbf9?w=800&auto=format&fit=crop&q=80',
    address: 'MG Road, Bengaluru',
    offers: ['Upto 20% OFF']
  }
];

const MOCK_TRENDING_FOODS = [
  { id: 'tf-1', name: 'Butter Chicken', restaurant: 'Spice Route', price: 280, rating: 4.8, isVeg: false, image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=300&auto=format&fit=crop&q=80' },
  { id: 'tf-2', name: 'Paneer Tikka Masala', restaurant: 'Punjab Grill', price: 240, rating: 4.7, isVeg: true, image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=300&auto=format&fit=crop&q=80' },
  { id: 'tf-3', name: 'Special Chicken Biryani', restaurant: 'Biryani Zone', price: 290, rating: 4.9, isVeg: false, image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=300&auto=format&fit=crop&q=80' },
  { id: 'tf-4', name: 'Cheesy Pepperoni Pizza', restaurant: 'La Pinoz Pizza', price: 340, rating: 4.6, isVeg: false, image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300&auto=format&fit=crop&q=80' },
  { id: 'tf-5', name: 'Crispy Veg Whopper', restaurant: 'Burger King', price: 140, rating: 4.5, isVeg: true, image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&auto=format&fit=crop&q=80' }
];

const MOCK_GROCERY_PRODUCTS = [
  { id: 'gp-1', name: 'Amul Taaza Milk', brand: 'Amul', weight: '1 L', mrp: 68, price: 64, discount: '6% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=300&auto=format&fit=crop&q=80' },
  { id: 'gp-2', name: 'Britannia White Bread', brand: 'Britannia', weight: '400g', mrp: 45, price: 40, discount: '11% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=300&auto=format&fit=crop&q=80' },
  { id: 'gp-3', name: 'Farm Fresh Eggs', brand: 'Safe Harvest', weight: '6 pcs', mrp: 90, price: 75, discount: '16% OFF', isVeg: false, image: 'https://images.unsplash.com/photo-1506976785307-8732e854ad03?w=300&auto=format&fit=crop&q=80' },
  { id: 'gp-4', name: 'Premium Basmati Rice', brand: 'India Gate', weight: '1 kg', mrp: 180, price: 155, discount: '13% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=300&auto=format&fit=crop&q=80' }
];

const MOCK_FRESH_PRODUCE = [
  { id: 'fp-1', name: 'Local Red Tomato', weight: '1 kg', price: 40, mrp: 50, discount: '20% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1595855759920-86582396756a?w=300&auto=format&fit=crop&q=80' },
  { id: 'fp-2', name: 'Organic Potato', weight: '1 kg', price: 30, mrp: 40, discount: '25% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=300&auto=format&fit=crop&q=80' },
  { id: 'fp-3', name: 'Red Onion', weight: '1.5 kg', price: 55, mrp: 75, discount: '26% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1618220179428-22790b461013?w=300&auto=format&fit=crop&q=80' },
  { id: 'fp-4', name: 'Robusta Banana', weight: '6 pcs', price: 35, mrp: 45, discount: '22% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=300&auto=format&fit=crop&q=80' }
];

const MOCK_DAILY_ESSENTIALS = [
  { id: 'de-1', name: 'Fortune Sunflower Oil', weight: '1 L', price: 145, mrp: 175, discount: '17% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=300&auto=format&fit=crop&q=80' },
  { id: 'de-2', name: 'Madhur Refined Sugar', weight: '1 kg', price: 52, mrp: 60, discount: '13% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1581781870027-04212e231e96?w=300&auto=format&fit=crop&q=80' },
  { id: 'de-3', name: 'Tata Iodized Salt', weight: '1 kg', price: 25, mrp: 28, discount: '10% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1608686207856-001b95cf60ca?w=300&auto=format&fit=crop&q=80' },
  { id: 'de-4', name: 'Oreo Chocolate Biscuits', weight: '120g', price: 30, mrp: 35, discount: '14% OFF', isVeg: true, image: 'https://images.unsplash.com/photo-1558961303-1d2021030e86?w=300&auto=format&fit=crop&q=80' }
];

const FOOD_OFFERS = [
  { id: 'fo-1', title: 'Your cravings deserve more.', subtitle: 'Get up to 60% OFF on premium restaurants.', cta: 'Explore Offers', bg: 'from-orange-500 to-amber-500', image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&auto=format&fit=crop&q=80' },
  { id: 'fo-2', title: 'Weekend Feast Deals', subtitle: 'Free delivery on orders above ₹399.', cta: 'Claim Code BLYZO50', bg: 'from-brand-505 to-red-500', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&auto=format&fit=crop&q=80' }
];

const GROCERY_OFFERS = [
  { id: 'go-1', title: 'Freshness delivered daily.', subtitle: 'Upto 40% OFF on fresh farm produce.', cta: 'Shop Now', bg: 'from-emerald-500 to-teal-500', image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80' },
  { id: 'go-2', title: 'Daily essentials at your doorstep.', subtitle: 'Delivered in under 15 minutes.', cta: 'Explore Groceries', bg: 'from-teal-600 to-cyan-600', image: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=400&auto=format&fit=crop&q=80' }
];

export const Home = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const searchParamQuery = searchParams.get('search') || '';

  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const cart = useSelector((state) => state.cart);
  const { theme } = useTheme();

  const [foodRestaurants, setFoodRestaurants] = useState([]);
  const [groceryStores, setGroceryStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeOrder, setActiveOrder] = useState(null);
  
  // Dynamic Banners States
  const [heroBanners, setHeroBanners] = useState([]);
  const [currentHeroIdx, setCurrentHeroIdx] = useState(0);
  const [foodBanners, setFoodBanners] = useState([]);
  const [groceryBanners, setGroceryBanners] = useState([]);

  // Filtering & Sorting states
  const [activeHomeTab, setActiveHomeTab] = useState(localStorage.getItem('blyzo_home_mode') || 'food'); // food, groceries
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState(searchParamQuery);
  const [ratingFilter, setRatingFilter] = useState('');
  const [sortOption, setSortOption] = useState('');

  // Location selector states
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [deliveryLocation, setDeliveryLocation] = useState(localStorage.getItem('blyzo_delivery_location') || 'Indiranagar, Bengaluru');

  // Carousel offer slider
  const [currentOfferIndex, setCurrentOfferIndex] = useState(0);

  const fetchCustomerBanners = async () => {
    try {
      const heroRes = await api.get('/banners?placement=HOME_HERO');
      setHeroBanners(heroRes.data.banners || []);
      
      const foodRes = await api.get('/banners?placement=FOOD_HOME');
      setFoodBanners(foodRes.data.banners || []);

      const groceryRes = await api.get('/banners?placement=GROCERY_HOME');
      setGroceryBanners(groceryRes.data.banners || []);
    } catch (err) {
      console.warn('Failed to load dynamic banners:', err.message);
    }
  };

  const logBannerImpression = async (bannerId) => {
    try {
      if (!window.recordedImpressions) window.recordedImpressions = new Set();
      if (window.recordedImpressions.has(bannerId)) return;
      window.recordedImpressions.add(bannerId);
      await api.post(`/admin/banners/${bannerId}/impression`);
    } catch (err) {
      console.warn('Failed to record banner impression:', err.message);
    }
  };

  const handleBannerClick = async (banner) => {
    try {
      await api.post(`/admin/banners/${banner._id}/click`, { placement: banner.placement });
    } catch (err) {
      console.warn('Failed to record banner click:', err.message);
    }
    navigate(banner.ctaUrl || '/restaurants');
  };

  useEffect(() => {
    setSearchQuery(searchParamQuery);
  }, [searchParamQuery]);

  useEffect(() => {
    fetchRestaurants();
    fetchCustomerBanners();
  }, [selectedCategory, searchQuery, ratingFilter, sortOption, activeHomeTab]);

  useEffect(() => {
    if (isAuthenticated && user?.role === 'CUSTOMER') {
      fetchActiveOrder();
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentOfferIndex(prev => (prev === 0 ? 1 : 0));
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (heroBanners.length === 0) return;
    const banner = heroBanners[currentHeroIdx];
    if (banner) {
      logBannerImpression(banner._id);
    }
  }, [currentHeroIdx, heroBanners]);

  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentHeroIdx(prev => (prev + 1) % heroBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [heroBanners]);

  // Listen to delivery location changes from header
  useEffect(() => {
    const handleLocChange = (e) => {
      setDeliveryLocation(e.detail.location);
    };
    window.addEventListener('blyzo-location-change', handleLocChange);
    return () => window.removeEventListener('blyzo-location-change', handleLocChange);
  }, []);

  // Sync mode changes with header
  const handleTabChange = (mode) => {
    setActiveHomeTab(mode);
    localStorage.setItem('blyzo_home_mode', mode);
    window.dispatchEvent(new CustomEvent('blyzo-mode-change', { detail: { mode } }));
  };

  useEffect(() => {
    if (!activeOrder) return;
    const socket = io(SOCKET_URL);
    socket.emit('join_room', `order:${activeOrder._id}`);
    
    socket.on('order_status_updated', (data) => {
      if (data.status === 'DELIVERED' || data.status === 'CANCELLED') {
        setActiveOrder(null);
      } else {
        setActiveOrder(prev => prev ? { ...prev, status: data.status } : null);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [activeOrder]);

  const fetchActiveOrder = async () => {
    try {
      const res = await api.get('/orders/customer');
      const active = res.data.orders?.find(o => !['DELIVERED', 'CANCELLED'].includes(o.status));
      if (active) {
        setActiveOrder(active);
      }
    } catch (err) {
      console.warn('Failed to load active order:', err.message);
    }
  };

  const fetchRestaurants = async () => {
    setLoading(true);
    try {
      const paramsFood = { type: 'RESTAURANT' };
      if (searchQuery) paramsFood.search = searchQuery;
      if (selectedCategory && activeHomeTab === 'food') paramsFood.cuisine = selectedCategory;
      if (ratingFilter) paramsFood.rating = ratingFilter;
      if (sortOption) paramsFood.sort = sortOption;
      paramsFood.lat = 12.9716;
      paramsFood.lng = 77.5946;

      const resFood = await api.get('/restaurants', { params: paramsFood });
      setFoodRestaurants(resFood.data.restaurants || []);

      const paramsGrocery = { type: 'GROCERY' };
      if (searchQuery) paramsGrocery.search = searchQuery;
      if (selectedCategory && activeHomeTab === 'groceries') paramsGrocery.cuisine = selectedCategory;
      paramsGrocery.lat = 12.9716;
      paramsGrocery.lng = 77.5946;

      const resGroc = await api.get('/restaurants', { params: paramsGrocery });
      let grocList = resGroc.data.restaurants || [];
      if (grocList.length === 0) {
        grocList = MOCK_GROCERY_STORES;
      }
      setGroceryStores(grocList);
    } catch (error) {
      console.error('Failed to load restaurants:', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchRestaurants();
  };

  const toggleCategory = (catName) => {
    setSelectedCategory(prev => prev === catName ? '' : catName);
  };

  // Safe Add Foods
  const handleAddFoodItem = (item) => {
    const targetRest = foodRestaurants[0] || {
      _id: 'mock-food-rest-1',
      name: item.restaurant,
      deliveryTime: 25
    };
    
    if (cart.restaurant && cart.restaurant._id !== targetRest._id) {
      if (!window.confirm(`Adding this item will clear your current cart from ${cart.restaurant.name}. Proceed?`)) {
        return;
      }
      dispatch(clearCart());
    }
    
    dispatch(addToCart({
      restaurant: targetRest,
      item: { _id: item.id, name: item.name, price: item.price, isVeg: item.isVeg }
    }));
    toast.success(`${item.name} added to cart! 🍔`);
  };

  // Safe Add Groceries
  const handleAddGroceryItem = (item) => {
    const targetStore = groceryStores[0] || {
      _id: 'mock-grocery-store-1',
      name: item.brand || 'Blinkit Store',
      deliveryTime: 15
    };
    
    if (cart.restaurant && cart.restaurant._id !== targetStore._id) {
      if (!window.confirm(`Adding this item will clear your current cart from ${cart.restaurant.name}. Proceed?`)) {
        return;
      }
      dispatch(clearCart());
    }
    
    dispatch(addToCart({
      restaurant: targetStore,
      item: { _id: item.id, name: item.name, price: item.price, isVeg: item.isVeg }
    }));
    toast.success(`${item.name} added to cart! 🛒`);
  };

  const totalCartCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12 transition-colors duration-300 ${
      activeHomeTab === 'food' ? 'bg-[#FFF8F4] dark:bg-[#0B0F14]' : 'bg-[#F4FDF9] dark:bg-[#0B0F14]'
    } text-slate-900 dark:text-[#F8FAFC]`}>
      
      {/* 0. Primary Mode Toggle Row */}
      <div className="flex justify-center">
        <div className="bg-white dark:bg-[#121821] border border-slate-150 dark:border-[#293342] rounded-3xl p-1.5 shadow-md flex gap-2 w-full max-w-sm">
          <button
            onClick={() => handleTabChange('food')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition ${
              activeHomeTab === 'food'
                ? 'bg-gradient-to-r from-brand-505 to-orange-500 text-white shadow-md'
                : 'text-slate-500 dark:text-[#AAB4C3] hover:bg-slate-50 dark:hover:bg-[#19212C]'
            }`}
          >
            <span>🍔 Food</span>
          </button>
          <button
            onClick={() => handleTabChange('groceries')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition ${
              activeHomeTab === 'groceries'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md'
                : 'text-slate-500 dark:text-[#AAB4C3] hover:bg-slate-50 dark:hover:bg-[#19212C]'
            }`}
          >
            <span>🛒 Groceries</span>
          </button>
        </div>
      </div>

      {/* Offers strip */}
      <section className="flex flex-wrap items-center justify-center gap-4 sm:gap-8 bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] py-3.5 px-6 rounded-3xl text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-[#AAB4C3] shadow-sm select-none">
        <div className="flex items-center gap-1.5"><Zap size={13} className="text-brand-505 animate-pulse" /> ⚡ Superfast delivery</div>
        <div className="flex items-center gap-1.5"><ShieldCheck size={13} className="text-emerald-500" /> 💳 Secure payments</div>
        <div className="flex items-center gap-1.5"><Gift size={13} className="text-amber-500" /> 🎁 Exclusive offers</div>
        <div className="flex items-center gap-1.5"><Heart size={13} className="text-rose-500" /> ❤️ Picked for you</div>
      </section>

      {/* 1. Animated Hero Banners */}
      {heroBanners.length > 0 ? (
        <section className="relative rounded-3xl overflow-hidden shadow-xl shadow-brand-500/5 select-none h-64 sm:h-72 bg-slate-950 text-white transition-all duration-300">
          {heroBanners.map((banner, idx) => (
            <div
              key={banner._id}
              className={`absolute inset-0 bg-cover bg-center flex items-center justify-between p-8 sm:p-12 transition-opacity duration-700 ${
                currentHeroIdx === idx ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
              style={{ backgroundImage: `linear-gradient(to right, rgba(0,0,0,0.85) 40%, rgba(0,0,0,0.2) 100%), url(${banner.desktopImage})` }}
            >
              <div className="max-w-xl space-y-3.5 text-left relative z-10">
                {banner.sponsorId && (
                  <div className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-xs px-2.5 py-0.5 rounded-lg border border-white/10 text-white">
                    <img src={banner.sponsorId.logo} alt={banner.sponsorId.name} className="w-4 h-4 rounded-full object-cover bg-white" />
                    <span className="text-[9px] font-black uppercase tracking-wider">{banner.sponsorId.name}</span>
                  </div>
                )}
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight uppercase line-clamp-2">
                  {banner.title}
                </h1>
                <p className="text-xs sm:text-sm font-semibold opacity-90 leading-relaxed max-w-md line-clamp-2">
                  {banner.description || 'Exclusive deal from partner brand.'}
                </p>
                <button
                  onClick={() => handleBannerClick(banner)}
                  className="bg-brand-505 hover:bg-brand-600 text-white font-extrabold text-[10px] uppercase tracking-wider px-6 py-3 rounded-xl shadow-lg transition mt-2"
                >
                  {banner.ctaText || 'Order Now'}
                </button>
              </div>

              {/* Slide controls */}
              {heroBanners.length > 1 && (
                <div className="absolute bottom-4 right-8 flex gap-1.5 z-20">
                  {heroBanners.map((_, dotIdx) => (
                    <button
                      key={dotIdx}
                      onClick={() => setCurrentHeroIdx(dotIdx)}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        currentHeroIdx === dotIdx ? 'w-6 bg-brand-505' : 'w-2 bg-white/40 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      ) : (
        <section className="relative rounded-3xl overflow-hidden shadow-xl shadow-brand-500/5 select-none bg-gradient-to-br from-brand-505 via-orange-500 to-amber-500 text-white py-14 px-8 sm:px-12 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="max-w-xl space-y-4 text-center md:text-left">
            {isAuthenticated && (
              <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full">
                Good evening, {user?.name || 'Ankit'} 👋
              </span>
            )}
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight uppercase">
              {activeHomeTab === 'food' ? (
                <>Good food.<br />Delivered beautifully.</>
              ) : (
                <>Everything you need.<br />Delivered quickly.</>
              )}
            </h1>
            <p className="text-xs sm:text-sm font-bold opacity-90 leading-relaxed max-w-md">
              {activeHomeTab === 'food'
                ? "Discover restaurants, explore new flavours and enjoy every bite. Handpicked meals from kitchens nearby."
                : "Fresh groceries and everyday essentials delivered directly to your doorstep in under 15 minutes."
              }
            </p>
          </div>
          <div className="w-52 h-52 rounded-full overflow-hidden border-4 border-white/20 p-1 backdrop-blur-xs shadow-2xl shrink-0 transform hover:scale-103 transition duration-300">
            <img
              src={activeHomeTab === 'food'
                ? "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop&q=80"
                : "https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80"
              }
              alt="Hero Banner Visual"
              className="w-full h-full object-cover rounded-full"
            />
          </div>
        </section>
      )}

      {/* 2. Offers Carousel */}
      <section className="relative rounded-3xl overflow-hidden h-48 sm:h-52 bg-slate-900 text-white shadow-md">
        {(activeHomeTab === 'food' ? FOOD_OFFERS : GROCERY_OFFERS).map((offer, idx) => (
          <div
            key={offer.id}
            className={`absolute inset-0 bg-gradient-to-r ${offer.bg} p-6 sm:p-8 flex items-center justify-between gap-4 transition-opacity duration-700 ${
              currentOfferIndex === idx ? 'opacity-100 z-10' : 'opacity-0 z-0'
            }`}
          >
            <div className="space-y-3 max-w-md">
              <span className="text-[9px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded">Exclusive promo</span>
              <h3 className="text-xl sm:text-2xl font-black uppercase tracking-wide leading-tight">{offer.title}</h3>
              <p className="text-xs font-semibold opacity-90">{offer.subtitle}</p>
              <button 
                onClick={() => navigate('/offers')}
                className="bg-slate-950 hover:bg-slate-900 text-white font-extrabold text-[10px] uppercase tracking-wider px-5 py-2.5 rounded-xl shadow-md transition"
              >
                {offer.cta}
              </button>
            </div>
            <div className="w-28 sm:w-36 h-28 sm:h-36 rounded-2xl overflow-hidden shrink-0 hidden sm:block">
              <img src={offer.image} alt={offer.title} className="w-full h-full object-cover" />
            </div>
          </div>
        ))}
        {/* Navigation Indicator dots */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex gap-2">
          {[0, 1].map(i => (
            <button
              key={i}
              onClick={() => setCurrentOfferIndex(i)}
              className={`w-2 h-2 rounded-full transition-all ${currentOfferIndex === i ? 'bg-white w-4' : 'bg-white/40'}`}
            />
          ))}
        </div>
      </section>

      {/* 3. Category Sections */}
      <section className="space-y-4 pt-2">
        <h2 className="text-lg font-black uppercase tracking-wide">
          {activeHomeTab === 'food' ? "What are you craving?" : "Shop by category"}
        </h2>
        <div className="flex overflow-x-auto gap-5 pb-2 scrollbar-none">
          {(activeHomeTab === 'food' ? CATEGORIES : GROCERY_CATEGORIES).map((cat) => (
            <button
              key={cat.name}
              onClick={() => toggleCategory(cat.name)}
              className="flex-shrink-0 flex flex-col items-center gap-2 group focus:outline-none transition-transform active:scale-95"
            >
              <div className={`relative w-20 h-20 rounded-full overflow-hidden border-2 p-0.5 transition duration-200 ${
                selectedCategory === cat.name
                  ? (activeHomeTab === 'food' ? 'border-brand-505 ring-4 ring-brand-100' : 'border-emerald-500 ring-4 ring-emerald-100')
                  : 'border-slate-200 dark:border-[#293342] group-hover:border-slate-400 bg-white dark:bg-[#121821]'
              }`}>
                <img src={cat.image} alt={cat.name} className="w-full h-full object-cover rounded-full" />
              </div>
              <span className={`text-[11px] font-bold uppercase tracking-wider ${
                selectedCategory === cat.name 
                  ? (activeHomeTab === 'food' ? 'text-brand-500 font-black' : 'text-emerald-500 font-black') 
                  : 'text-slate-600 dark:text-[#AAB4C3]'
              }`}>{cat.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ==================================================
          FOOD EXPERIENCE EXCLUSIVE SECTIONS
          ================================================== */}
      {activeHomeTab === 'food' && (
        <>
          {/* Trending food items */}
          <section className="space-y-4">
            <h3 className="text-lg font-black uppercase tracking-wide">Trending this week 🔥</h3>
            <div className="flex overflow-x-auto gap-6 pb-4 scrollbar-none">
              {MOCK_TRENDING_FOODS.map(item => (
                <div key={item.id} className="w-56 shrink-0 bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-3 hover:shadow-premium-hover transition flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="h-32 rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#0B0F14] select-none">
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover hover:scale-102 transition duration-300" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between items-start gap-1">
                        <span className={`text-[9px] uppercase font-black px-1.5 py-0.5 rounded ${item.isVeg ? 'bg-green-50 text-green-600 dark:bg-green-950/20' : 'bg-red-50 text-red-600 dark:bg-red-950/20'}`}>
                          {item.isVeg ? 'Veg' : 'Non-Veg'}
                        </span>
                        <div className="flex items-center gap-0.5 text-amber-500 font-bold text-[10px]">
                          <span>{item.rating}</span>
                          <Star size={10} fill="currentColor" />
                        </div>
                      </div>
                      <h4 className="font-extrabold text-xs text-slate-900 dark:text-white truncate">{item.name}</h4>
                      <p className="text-[10px] text-slate-455 font-semibold truncate">By {item.restaurant}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-50 dark:border-[#293342]/40">
                    <span className="font-black text-slate-800 dark:text-white text-xs">₹{item.price}</span>
                    <button 
                      onClick={() => handleAddFoodItem(item)}
                      className="bg-slate-900 dark:bg-white dark:text-slate-950 hover:bg-slate-800 text-white text-[10px] font-black uppercase px-4 py-1.5 rounded-full transition shadow-sm"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Exclusives Panel */}
          <section className="bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-slate-800 text-white rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1 text-center sm:text-left">
              <span className="text-[9px] font-black uppercase tracking-wider bg-brand-505/20 text-brand-400 px-2.5 py-1 rounded-md">BLYZO Special</span>
              <h3 className="text-xl font-black uppercase tracking-wider">BLYZO Exclusives</h3>
              <p className="text-xs text-slate-400 font-semibold">Exclusively curated partner kitchens providing deals and flavours found nowhere else.</p>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {foodRestaurants.slice(0, 3).map(res => (
                <div key={res._id} onClick={() => navigate(`/restaurant/${res._id}`)} className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 cursor-pointer hover:border-brand-505/50 transition duration-300 space-y-4">
                  <div className="h-32 rounded-xl overflow-hidden bg-slate-950 select-none">
                    <img src={res.coverImage || 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400'} alt={res.name} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-100">{res.name}</h4>
                    <p className="text-[10px] text-slate-400 truncate mt-1">{res.cuisine.join(', ')}</p>
                    <div className="flex gap-4 text-[9px] font-black uppercase tracking-wider text-slate-400 mt-2.5 pt-2.5 border-t border-slate-800/60">
                      <span className="text-brand-400">⭐ {res.rating}</span>
                      <span>⏱ {res.deliveryTime} mins</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Dynamic FOOD_HOME Sponsored Banner */}
          {foodBanners.length > 0 && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl overflow-hidden p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6 relative">
              <div className="space-y-3 z-10 max-w-lg">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] bg-brand-505/10 text-brand-505 px-2 py-0.5 rounded font-black uppercase tracking-widest">Sponsored Placement</span>
                  {foodBanners[0].sponsorId && (
                    <span className="text-[9px] font-black uppercase text-slate-400">By {foodBanners[0].sponsorId.name}</span>
                  )}
                </div>
                <h3 className="text-xl font-black uppercase tracking-tight text-slate-900 dark:text-white line-clamp-1">{foodBanners[0].title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold line-clamp-2">{foodBanners[0].description}</p>
                <button
                  onClick={() => handleBannerClick(foodBanners[0])}
                  className="bg-slate-950 hover:bg-slate-900 dark:bg-white dark:text-slate-950 text-white font-extrabold text-[10px] uppercase tracking-wider px-5 py-2.5 rounded-xl transition shadow-md"
                >
                  {foodBanners[0].ctaText || 'Claim Deal'}
                </button>
              </div>
              <div className="h-32 w-56 rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800 shadow-sm shrink-0 z-10">
                <img src={foodBanners[0].desktopImage} alt={foodBanners[0].title} className="h-full w-full object-cover" />
              </div>
              {/* Trigger view impressions */}
              {(() => {
                logBannerImpression(foodBanners[0]._id);
                return null;
              })()}
            </div>
          )}

          {/* Nearby Fast Restaurants Section */}
          <section className="space-y-4">
            <h3 className="text-lg font-black uppercase tracking-wide">Food delivered fast ⚡</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {foodRestaurants.filter(r => r.deliveryTime <= 30).slice(0, 4).map(res => (
                <div key={res._id} onClick={() => navigate(`/restaurant/${res._id}`)} className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-3 cursor-pointer hover:shadow-premium-hover transition space-y-3">
                  <div className="h-36 rounded-2xl overflow-hidden select-none">
                    <img src={res.coverImage || 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400'} alt={res.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-extrabold text-xs text-slate-900 dark:text-white truncate">{res.name}</h4>
                    <p className="text-[10px] text-slate-455 truncate font-semibold">{res.cuisine.join(', ')}</p>
                    <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-400 pt-1.5 border-t border-slate-50 dark:border-[#293342]/40">
                      <span className="text-emerald-500">⏱ {res.deliveryTime} mins</span>
                      <span>⭐ {res.rating}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* ==================================================
          GROCERY EXPERIENCE EXCLUSIVE SECTIONS
          ================================================== */}
      {activeHomeTab === 'groceries' && (
        <>
          {/* Quick delivery block */}
          <section className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 border border-slate-800">
            <div className="space-y-2 text-center sm:text-left">
              <span className="text-[9px] font-black bg-emerald-500 text-slate-950 px-2 py-0.5 rounded uppercase tracking-wider">Fast Delivery</span>
              <h3 className="text-xl font-black uppercase tracking-wide">Groceries at your doorstep ⚡</h3>
              <p className="text-xs text-slate-400 font-semibold">Fresh vegetables, staples, snacks, and milk delivered within 10–20 mins.</p>
            </div>
            <div className="flex items-center gap-2 text-emerald-400 font-black uppercase text-sm shrink-0 border border-emerald-500/20 px-5 py-3 rounded-2xl bg-emerald-950/20">
              <Clock size={16} />
              <span>~15 min delivery</span>
            </div>
          </section>

          {/* Popular near you groceries */}
          <section className="space-y-4">
            <h3 className="text-lg font-black uppercase tracking-wide">Popular near you</h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {MOCK_GROCERY_PRODUCTS.map(item => (
                <div key={item.id} className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-3 flex flex-col justify-between space-y-3 hover:shadow-premium-hover transition">
                  <div className="space-y-2">
                    <div className="h-32 rounded-2xl overflow-hidden bg-slate-50 dark:bg-[#0B0F14] select-none p-1">
                      <img src={item.image} alt={item.name} className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <span className="text-[8px] font-black uppercase tracking-wider text-slate-400">{item.brand}</span>
                      <h4 className="font-extrabold text-xs text-slate-900 dark:text-white truncate">{item.name}</h4>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-[#AAB4C3] block">{item.weight}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-50 dark:border-[#293342]/40">
                    <div className="text-xs font-black">
                      <span className="text-slate-800 dark:text-white">₹{item.price}</span>
                      <span className="text-[10px] text-slate-400 line-through ml-1 font-bold">₹{item.mrp}</span>
                    </div>
                    <button 
                      onClick={() => handleAddGroceryItem(item)}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black uppercase px-4 py-1.5 rounded-full transition shadow-sm shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Fresh produce */}
          <section className="space-y-4">
            <h3 className="text-lg font-black uppercase tracking-wide">Fresh from the market 🥦</h3>
            <div className="flex overflow-x-auto gap-6 pb-4 scrollbar-none">
              {MOCK_FRESH_PRODUCE.map(item => (
                <div key={item.id} className="w-48 shrink-0 bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-3 flex flex-col justify-between space-y-3 hover:shadow-premium-hover transition">
                  <div className="space-y-2">
                    <div className="h-28 rounded-xl overflow-hidden bg-slate-50 dark:bg-[#0B0F14] select-none p-1">
                      <img src={item.image} alt={item.name} className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-slate-900 dark:text-white truncate">{item.name}</h4>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-[#AAB4C3] block">{item.weight}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-50 dark:border-[#293342]/40">
                    <span className="font-black text-slate-800 dark:text-white text-xs">₹{item.price}</span>
                    <button 
                      onClick={() => handleAddGroceryItem(item)}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black uppercase px-3.5 py-1.5 rounded-full transition shadow-sm"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Everyday essentials */}
          <section className="space-y-4">
            <h3 className="text-lg font-black uppercase tracking-wide">Your everyday essentials</h3>
            <div className="flex overflow-x-auto gap-6 pb-4 scrollbar-none">
              {MOCK_DAILY_ESSENTIALS.map(item => (
                <div key={item.id} className="w-48 shrink-0 bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-3 flex flex-col justify-between space-y-3 hover:shadow-premium-hover transition">
                  <div className="space-y-2">
                    <div className="h-28 rounded-xl overflow-hidden bg-slate-50 dark:bg-[#0B0F14] select-none p-1">
                      <img src={item.image} alt={item.name} className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-slate-900 dark:text-white truncate">{item.name}</h4>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-[#AAB4C3] block">{item.weight}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-50 dark:border-[#293342]/40">
                    <span className="font-black text-slate-800 dark:text-white text-xs">₹{item.price}</span>
                    <button 
                      onClick={() => handleAddGroceryItem(item)}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black uppercase px-3.5 py-1.5 rounded-full transition shadow-sm"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Deals section */}
          <section className="space-y-4">
            <h3 className="text-lg font-black uppercase tracking-wide">Deals you'll love</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-gradient-to-tr from-rose-500 to-red-500 text-white rounded-3xl p-6 flex justify-between items-center shadow-md">
                <div className="space-y-1">
                  <span className="text-[9px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded">Mega Deal</span>
                  <h4 className="text-lg font-black uppercase tracking-wide">BUY 1 GET 1 FREE</h4>
                  <p className="text-xs opacity-90">On daily milk breads, buns, and confectionery items.</p>
                  <button onClick={() => toggleCategory('Bakery')} className="bg-slate-950 text-white font-extrabold text-[9px] uppercase tracking-wider px-4 py-2 rounded-xl mt-3 shadow-md">
                    Claim Deal
                  </button>
                </div>
                <div className="w-24 h-24 rounded-2xl overflow-hidden shrink-0 select-none">
                  <img src="https://images.unsplash.com/photo-1509440159596-0249088772ff?w=150" alt="deal asset" className="w-full h-full object-cover" />
                </div>
              </div>
              <div className="bg-gradient-to-tr from-amber-500 to-orange-500 text-white rounded-3xl p-6 flex justify-between items-center shadow-md">
                <div className="space-y-1">
                  <span className="text-[9px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded">Bulk Offer</span>
                  <h4 className="text-lg font-black uppercase tracking-wide">FLAT 20% OFF</h4>
                  <p className="text-xs opacity-90">On monthly grocery staples, atta, rice, and cooking oils.</p>
                  <button onClick={() => toggleCategory('Staples')} className="bg-slate-950 text-white font-extrabold text-[9px] uppercase tracking-wider px-4 py-2 rounded-xl mt-3 shadow-md">
                    Claim Deal
                  </button>
                </div>
                <div className="w-24 h-24 rounded-2xl overflow-hidden shrink-0 select-none">
                  <img src="https://images.unsplash.com/photo-1586201375761-83865001e31c?w=150" alt="deal asset" className="w-full h-full object-cover" />
                </div>
              </div>
            </div>
          </section>

          {/* Dynamic GROCERY_HOME Sponsored Banner */}
          {groceryBanners.length > 0 && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl overflow-hidden p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6 relative">
              <div className="space-y-3 z-10 max-w-lg">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded font-black uppercase tracking-widest">Sponsored Placement</span>
                  {groceryBanners[0].sponsorId && (
                    <span className="text-[9px] font-black uppercase text-slate-400">By {groceryBanners[0].sponsorId.name}</span>
                  )}
                </div>
                <h3 className="text-xl font-black uppercase tracking-tight text-slate-900 dark:text-white line-clamp-1">{groceryBanners[0].title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold line-clamp-2">{groceryBanners[0].description}</p>
                <button
                  onClick={() => handleBannerClick(groceryBanners[0])}
                  className="bg-slate-950 hover:bg-slate-900 dark:bg-white dark:text-slate-950 text-white font-extrabold text-[10px] uppercase tracking-wider px-5 py-2.5 rounded-xl transition shadow-md"
                >
                  {groceryBanners[0].ctaText || 'Claim Offer'}
                </button>
              </div>
              <div className="h-32 w-56 rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800 shadow-sm shrink-0 z-10">
                <img src={groceryBanners[0].desktopImage} alt={groceryBanners[0].title} className="h-full w-full object-cover" />
              </div>
              {/* Trigger view impressions */}
              {(() => {
                logBannerImpression(groceryBanners[0]._id);
                return null;
              })()}
            </div>
          )}

          {/* Grocery Stores lists */}
          <section className="space-y-4">
            <h3 className="text-lg font-black uppercase tracking-wide">Stores near you</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {groceryStores.map(store => (
                <div key={store._id} onClick={() => navigate(`/restaurant/${store._id}`)} className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-3 cursor-pointer hover:shadow-premium-hover transition space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="h-32 rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#0B0F14] select-none">
                      <img src={store.coverImage || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400'} alt={store.name} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-slate-900 dark:text-white truncate">{store.name}</h4>
                      <p className="text-[10px] text-slate-455 font-semibold truncate">{store.cuisine.join(', ')}</p>
                    </div>
                  </div>
                  <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-400 pt-2 border-t border-slate-50 dark:border-[#293342]/40">
                    <span className="text-emerald-500">⏱ {store.deliveryTime} min</span>
                    <span>⭐ {store.rating}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* ==================================================
          COMMON HOME PAGE FOOTER SECTIONS
          ================================================== */}

      {/* 8. BLYZO Value propositions */}
      <section className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-6 sm:p-8 shadow-card space-y-6">
        <div className="text-center space-y-1">
          <h3 className="text-base font-black uppercase tracking-wider">Why choose BLYZO?</h3>
          <p className="text-xs text-slate-400 font-semibold">We build services designed to maximize your comfort and trust.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-6 pt-4 text-xs font-bold">
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-500 text-base">✓</span>
            <div>
              <h4 className="text-slate-800 dark:text-white uppercase text-[10px] tracking-wide">Secure payments</h4>
              <p className="text-[9px] text-slate-450 mt-0.5 leading-normal">Fully encrypted checkouts via Razorpay.</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-500 text-base">✓</span>
            <div>
              <h4 className="text-slate-800 dark:text-white uppercase text-[10px] tracking-wide">Verified restaurants</h4>
              <p className="text-[9px] text-slate-455 mt-0.5 leading-normal">Approved food venues complying with FSSAI regulations.</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-500 text-base">✓</span>
            <div>
              <h4 className="text-slate-800 dark:text-white uppercase text-[10px] tracking-wide">Verified riders</h4>
              <p className="text-[9px] text-slate-455 mt-0.5 leading-normal">Onboarded delivery partners with active background validations.</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-500 text-base">✓</span>
            <div>
              <h4 className="text-slate-800 dark:text-white uppercase text-[10px] tracking-wide">Fresh groceries</h4>
              <p className="text-[9px] text-slate-455 mt-0.5 leading-normal">Strict quality control checks on all vegetables and dairy products.</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-500 text-base">✓</span>
            <div>
              <h4 className="text-slate-800 dark:text-white uppercase text-[10px] tracking-wide">Real-time tracking</h4>
              <p className="text-[9px] text-slate-455 mt-0.5 leading-normal">Follow your rider on maps powered by Socket.IO updates.</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-500 text-base">✓</span>
            <div>
              <h4 className="text-slate-800 dark:text-white uppercase text-[10px] tracking-wide">Customer support</h4>
              <p className="text-[9px] text-slate-455 mt-0.5 leading-normal">Instant dispute resolution chat windows open 24/7.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Extra Premium Section (One app. Everything you need) */}
      <section className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-6 sm:p-8 shadow-card space-y-6">
        <div className="text-center space-y-1">
          <h3 className="text-base font-black uppercase tracking-wider">One app. Everything you need.</h3>
          <p className="text-xs text-slate-400 font-semibold font-bold">Discover piping hot meals and fresh grocery supplies in a unified platform.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 text-xs font-bold text-center">
          <div className="p-4 border border-slate-100 dark:border-[#293342] rounded-2xl bg-slate-50 dark:bg-[#19212C]/20 space-y-2">
            <span className="text-xl">🍔</span>
            <h4 className="text-slate-800 dark:text-white uppercase tracking-wider text-[11px]">Food delivery</h4>
            <p className="text-[10px] text-slate-450">Discover great food from the best restaurants around you.</p>
          </div>
          <div className="p-4 border border-slate-100 dark:border-[#293342] rounded-2xl bg-slate-50 dark:bg-[#19212C]/20 space-y-2">
            <span className="text-xl">🛒</span>
            <h4 className="text-slate-800 dark:text-white uppercase tracking-wider text-[11px]">Groceries</h4>
            <p className="text-[10px] text-slate-450 font-bold">Everyday essentials delivered in under 15 minutes.</p>
          </div>
          <div className="p-4 border border-slate-100 dark:border-[#293342] rounded-2xl bg-slate-50 dark:bg-[#19212C]/20 space-y-2">
            <span className="text-xl">⚡</span>
            <h4 className="text-slate-800 dark:text-white uppercase tracking-wider text-[11px]">Fast delivery</h4>
            <p className="text-[10px] text-slate-450">From nearby stores and kitchens straight to your doorstep.</p>
          </div>
        </div>
      </section>

      {/* Mobile Floating Cart Bar */}
      {totalCartCount > 0 && (
        <div className="fixed bottom-4 left-4 right-4 md:hidden z-40 bg-slate-900 text-white rounded-2xl p-4 shadow-xl border border-slate-800 flex justify-between items-center transition-all animate-slide-up">
          <div className="text-xs">
            <span className="font-extrabold block">{totalCartCount} {totalCartCount === 1 ? 'item' : 'items'}</span>
            <span className="font-black text-brand-300 block">₹{cart.total}</span>
          </div>
          <button 
            onClick={() => {
              window.dispatchEvent(new CustomEvent('toggle-cart-drawer'));
            }}
            className="bg-brand-505 hover:bg-brand-600 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition shadow-sm shrink-0"
          >
            View Cart →
          </button>
        </div>
      )}
    </div>
  );
};
