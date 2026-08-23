import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { addToCart, removeFromCart } from '../store/cartSlice.js';
import api from '../utils/api.js';
import { Star, Clock, Compass, Search, Tag, ShoppingBag, Plus, Minus, ArrowLeft } from 'lucide-react';
import { SafeImage } from '../components/SafeImage.jsx';

export const RestaurantDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const cart = useSelector((state) => state.cart);

  const [restaurant, setRestaurant] = useState(null);
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('');
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);

  const [errorResponse, setErrorResponse] = useState(null);

  useEffect(() => {
    fetchRestaurantMenu();
  }, [id]);

  const fetchRestaurantMenu = async () => {
    setLoading(true);
    setErrorResponse(null);
    try {
      const res = await api.get(`/restaurants/${id}`);
      setRestaurant(res.data.restaurant);
      setMenu(res.data.menu || []);
      if (res.data.menu && res.data.menu.length > 0) {
        setActiveCategory(res.data.menu[0].category.name);
      }
    } catch (err) {
      console.error('Error fetching restaurant details:', err.message);
      setRestaurant(null);
      if (err.response && err.response.data) {
        setErrorResponse(err.response.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const getCartQuantity = (itemId) => {
    const cartItem = cart.items.find((item) => item.menuItem === itemId);
    return cartItem ? cartItem.quantity : 0;
  };

  const handleAddItem = (item) => {
    dispatch(addToCart({
      restaurant: {
        _id: restaurant._id,
        name: restaurant.name,
        deliveryTime: restaurant.deliveryTime
      },
      item
    }));
  };

  const handleRemoveItem = (itemId) => {
    dispatch(removeFromCart({ itemId }));
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6 animate-pulse">
        <div className="bg-slate-200 h-64 rounded-3xl w-full" />
        <div className="h-8 bg-slate-200 rounded w-1/3" />
        <div className="h-4 bg-slate-200 rounded w-1/4" />
        <div className="space-y-4 pt-8">
          {[1, 2, 3].map(n => (
            <div key={n} className="flex gap-4 border-b border-slate-100 pb-4">
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-200 rounded w-1/2" />
                <div className="h-3 bg-slate-200 rounded w-3/4" />
              </div>
              <div className="bg-slate-200 h-24 w-24 rounded-2xl" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!restaurant) {
    const isGrocery = errorResponse?.message?.toLowerCase().includes('store') || restaurant?.type === 'GROCERY' || window.location.pathname.includes('grocery');
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4 text-slate-800 dark:text-white">
        <div className="text-4xl animate-bounce">📴</div>
        <h3 className="font-black uppercase tracking-wider text-sm">
          {isGrocery ? 'Store is no longer available.' : 'Restaurant unavailable'}
        </h3>
        <p className="text-xs text-slate-450 dark:text-[#AAB4C3] max-w-xs font-semibold">
          This merchant is currently offline, suspended, or has been removed from the platform.
        </p>
        <button
          onClick={() => {
            if (isGrocery) {
              localStorage.setItem('blyzo_home_mode', 'groceries');
              window.dispatchEvent(new CustomEvent('blyzo-mode-change', { detail: { mode: 'groceries' } }));
            } else {
              localStorage.setItem('blyzo_home_mode', 'food');
              window.dispatchEvent(new CustomEvent('blyzo-mode-change', { detail: { mode: 'food' } }));
            }
            navigate('/');
          }}
          className="bg-slate-900 dark:bg-white dark:text-slate-950 px-6 py-2.5 rounded-full text-xs font-black uppercase tracking-wider shadow-md transition"
        >
          {isGrocery ? 'Browse groceries' : 'Explore other restaurants'}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      
      {/* Back button */}
      <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 text-xs font-bold transition">
        <ArrowLeft size={16} />
        <span>Back to Restaurants</span>
      </button>

      {/* 1. Restaurant cover header with overlapping logo details (Section 15/19/20) */}
      <div className="relative">
        {/* Cover Banner */}
        <div className="h-64 w-full bg-slate-100 rounded-3xl overflow-hidden shadow-sm select-none">
          <SafeImage
            src={restaurant.coverImage}
            alt={restaurant.name}
            fallbackType="restaurant"
            className="w-full h-full object-cover"
          />
        </div>

        {/* Overlapping Info Card */}
        <div className="max-w-4xl mx-auto -mt-16 relative z-10 bg-white rounded-3xl p-6 border border-slate-150/40 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
          
          <div className="relative flex gap-4 items-start pt-6 md:pt-0">
            {/* Logo Badge */}
            <div className="absolute -top-16 left-2 w-20 h-20 rounded-2xl border-4 border-white shadow-md overflow-hidden bg-white select-none shrink-0">
              <SafeImage src={restaurant.logo} alt="Restaurant Logo" fallbackType="restaurant" className="w-full h-full object-cover" />
            </div>

            <div className="pl-24 space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">{restaurant.name}</h1>
              <p className="text-xs text-slate-500 font-semibold">{restaurant.cuisine.join(', ')}</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase">{restaurant.address}</p>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="flex gap-6 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6 shrink-0 text-center text-xs font-bold text-slate-500 uppercase tracking-wider justify-around">
            <div className="space-y-1">
              <span className="text-[9px] text-slate-400 font-black block uppercase tracking-widest">Rating</span>
              <div className="flex items-center justify-center gap-1 text-emerald-600">
                <Star size={13} fill="currentColor" />
                <span className="font-extrabold">{restaurant.rating}</span>
              </div>
            </div>
            <div className="space-y-1 border-x border-slate-100 px-6">
              <span className="text-[9px] text-slate-400 font-black block uppercase tracking-widest">Time</span>
              <div className="text-slate-800">{restaurant.deliveryTime} mins</div>
            </div>
            <div className="space-y-1">
              <span className="text-[9px] text-slate-400 font-black block uppercase tracking-widest">Cost</span>
              <div className="text-slate-800">₹{restaurant.costForTwo} for 2</div>
            </div>
          </div>

        </div>
      </div>

      {/* 2. Menu Section Layout */}
      <div className="flex flex-col md:flex-row gap-8 items-start">
        
        {/* Categories Sidebar */}
        <div className="w-full md:w-52 bg-white rounded-2xl p-4 border border-slate-100 shadow-card sticky top-20 shrink-0 space-y-1.5">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider px-2 block mb-2">Categories</span>
          {menu.map((group) => (
            <button
              key={group.category._id}
              onClick={() => setActiveCategory(group.category.name)}
              className={`w-full text-left text-xs font-bold px-3 py-2 rounded-lg transition ${activeCategory === group.category.name ? 'bg-brand-50 text-brand-600' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              {group.category.name}
            </button>
          ))}
        </div>

        {/* Dishes Content panel */}
        <div className="flex-1 bg-white rounded-3xl p-6 border border-slate-100 shadow-card space-y-6 w-full">
          
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="relative flex-1 max-w-xs">
              <input
                type="text"
                placeholder="Search menu..."
                value={menuSearchQuery}
                onChange={(e) => setMenuSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-full py-1.5 pl-9 pr-4 text-xs focus:outline-none focus:border-brand-500 focus:bg-white transition"
              />
              <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
            </div>

            {/* Veg Switch */}
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span>Veg Only</span>
              <button
                type="button"
                onClick={() => setVegOnly(!vegOnly)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${vegOnly ? 'bg-green-500' : 'bg-slate-200'}`}
              >
                <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ${vegOnly ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>

          {/* Group Loop */}
          <div className="space-y-8">
            {menu
              .filter(group => activeCategory === '' || group.category.name === activeCategory)
              .map((group) => {
                // Filter items based on veg status & search queries
                const filteredItems = group.items.filter((item) => {
                  const matchSearch = item.name.toLowerCase().includes(menuSearchQuery.toLowerCase());
                  const matchVeg = !vegOnly || item.isVeg;
                  return matchSearch && matchVeg;
                });

                if (filteredItems.length === 0) return null;

                return (
                  <div key={group.category._id} className="space-y-4">
                    <h3 className="text-base font-extrabold text-slate-900 border-l-3 border-brand-500 pl-2.5">
                      {group.category.name}
                    </h3>

                    <div className="divide-y divide-slate-100">
                      {filteredItems.map((item) => {
                        const qtyInCart = getCartQuantity(item._id);

                        return (
                          <div key={item._id} className="py-4 flex gap-6 items-center justify-between">
                            <div className="flex-1 space-y-1.5">
                              
                              {/* Veg Indicator / Tags */}
                              <div className="flex items-center gap-2">
                                <span className={`w-3 h-3 border ${item.isVeg ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'} rounded-sm flex items-center justify-center`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${item.isVeg ? 'bg-green-500' : 'bg-red-500'}`} />
                                </span>
                                {item.isBestseller && (
                                  <span className="bg-amber-50 text-amber-700 font-extrabold text-[9px] px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                    <Tag size={10} fill="currentColor" />
                                    <span>Bestseller</span>
                                  </span>
                                )}
                              </div>

                              <h4 className="font-bold text-slate-800 text-sm sm:text-base">{item.name}</h4>
                              <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-xl">{item.description}</p>
                              <div className="font-extrabold text-slate-800 text-sm">₹{item.price}</div>
                            </div>

                            {/* Food Image & Action Counter */}
                            <div className="relative shrink-0 flex flex-col items-center">
                              <div className="w-24 h-24 rounded-2xl overflow-hidden bg-slate-100 border border-slate-100 shadow-xs">
                                <SafeImage
                                  src={item.image}
                                  alt={item.name}
                                  fallbackType="food"
                                  className="w-full h-full object-cover"
                                />
                              </div>

                              {/* Counter Action */}
                              <div className="absolute -bottom-2 bg-white border border-slate-200 rounded-full px-2.5 py-1 flex items-center shadow-md font-bold text-xs min-w-[76px] justify-between">
                                {qtyInCart === 0 ? (
                                  <button
                                    onClick={() => handleAddItem(item)}
                                    className="w-full text-center text-brand-500 font-extrabold hover:text-brand-600 transition"
                                  >
                                    ADD
                                  </button>
                                ) : (
                                  <>
                                    <button onClick={() => handleRemoveItem(item._id)} className="text-slate-500 hover:text-brand-500 transition px-1 p-0.5">
                                      <Minus size={12} />
                                    </button>
                                    <span className="text-slate-800 text-xs px-1.5">{qtyInCart}</span>
                                    <button onClick={() => handleAddItem(item)} className="text-slate-500 hover:text-brand-500 transition px-1 p-0.5">
                                      <Plus size={12} />
                                    </button>
                                  </>
                                )}
                              </div>

                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>

        </div>

      </div>

    </div>
  );
};
