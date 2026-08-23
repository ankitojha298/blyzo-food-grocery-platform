import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../store/authSlice.js';
import { removeFromCart, addToCart, clearCart, applyCoupon, removeCoupon } from '../store/cartSlice.js';
import { ShoppingBag, User, LogOut, MapPin, Search, Trash2, X, Plus, Minus, Tag, Sun, Moon, Laptop, Bell, ChevronDown, Compass, CheckCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import api from '../utils/api.js';
import { useTheme } from '../context/ThemeContext.jsx';

export const Header = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const cart = useSelector((state) => state.cart);
  const { theme, setTheme } = useTheme();
  
  // Theme & Drawers states
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Mode state & Sync (Food vs Groceries)
  const [blyzoMode, setBlyzoMode] = useState(localStorage.getItem('blyzo_home_mode') || 'food');

  // Location selector states
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [deliveryLocation, setDeliveryLocation] = useState(localStorage.getItem('blyzo_delivery_location') || 'Indiranagar, Bengaluru');
  const [customLocationInput, setCustomLocationInput] = useState('');
  const [savedAddresses, setSavedAddresses] = useState([
    { id: '1', label: 'Home', address: 'Indiranagar, Bengaluru', isDefault: true },
    { id: '2', label: 'Office', address: 'Koramangala, Bengaluru', isDefault: false },
    { id: '3', label: 'Gym', address: 'HSR Layout, Bengaluru', isDefault: false }
  ]);

  // Mock Notifications
  const [notifications, setNotifications] = useState([
    { id: 1, text: 'Order #BLY90432 has been delivered! 🚴', read: false, time: '2m ago' },
    { id: 2, text: 'Groceries flash deal: Upto 40% off on Fresh apples! 🍏', read: false, time: '1h ago' }
  ]);

  useEffect(() => {
    const handleToggle = () => setIsCartOpen(true);
    window.addEventListener('toggle-cart-drawer', handleToggle);
    return () => window.removeEventListener('toggle-cart-drawer', handleToggle);
  }, []);

  // Sync mode changes with Home.jsx
  useEffect(() => {
    const handleModeChange = (e) => {
      setBlyzoMode(e.detail.mode);
    };
    window.addEventListener('blyzo-mode-change', handleModeChange);
    return () => window.removeEventListener('blyzo-mode-change', handleModeChange);
  }, []);

  // Sync location changes from Home.jsx
  useEffect(() => {
    const handleLocChange = (e) => {
      setDeliveryLocation(e.detail.location);
    };
    window.addEventListener('blyzo-location-change', handleLocChange);
    return () => window.removeEventListener('blyzo-location-change', handleLocChange);
  }, []);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    navigate(`/?search=${encodeURIComponent(searchQuery)}`);
  };

  const handleSearchInputChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    navigate(`/?search=${encodeURIComponent(query)}`);
  };

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const code = couponCode.toUpperCase().trim();
    if (!code) return;

    if (code === 'BLYZO50') {
      if (cart.subtotal < 299) {
        setCouponMessage('Minimum order of ₹299 required. ❌');
        toast.error('Minimum order of ₹299 required. ❌');
        return;
      }
      dispatch(applyCoupon({ code }));
      setCouponMessage('Coupon BLYZO50 applied! 🎉');
      toast.success('Coupon BLYZO50 applied! 🎉');
    } else if (code === 'FIRSTORDER') {
      if (cart.subtotal < 299) {
        setCouponMessage('Minimum order of ₹299 required. ❌');
        toast.error('Minimum order of ₹299 required. ❌');
        return;
      }
      dispatch(applyCoupon({ code }));
      setCouponMessage('Coupon FIRSTORDER applied! 🎉');
      toast.success('Coupon FIRSTORDER applied! 🎉');
    } else if (code === 'WEEKEND150' || code === 'WEEKEND100') {
      if (cart.subtotal < 299) {
        setCouponMessage('Minimum order of ₹299 required. ❌');
        toast.error('Minimum order of ₹299 required. ❌');
        return;
      }
      dispatch(applyCoupon({ code }));
      setCouponMessage('Coupon WEEKEND100 applied! 🎉');
      toast.success('Coupon WEEKEND100 applied! 🎉');
    } else if (code === '20OFF') {
      dispatch(applyCoupon({ code }));
      setCouponMessage('Coupon 20OFF applied! 🎉');
      toast.success('Coupon 20OFF applied! 🎉');
    } else if (code === 'TRYFAST' || code === 'WELCOME10') {
      dispatch(applyCoupon({ code }));
      setCouponMessage(`Coupon ${code} applied! 🎉`);
      toast.success(`Coupon ${code} applied! 🎉`);
    } else {
      setCouponMessage('Invalid coupon code ❌');
      toast.error('Invalid coupon code ❌');
    }
  };

  const handleRemoveCoupon = () => {
    dispatch(removeCoupon());
    setCouponCode('');
    setCouponMessage('');
  };

  // Change location trigger
  const updateDeliveryLocation = (newLoc) => {
    setDeliveryLocation(newLoc);
    localStorage.setItem('blyzo_delivery_location', newLoc);
    setIsLocationModalOpen(false);
    // Dispatch event to sync with Home page modal/buttons
    window.dispatchEvent(new CustomEvent('blyzo-location-change', { detail: { location: newLoc } }));
  };

  const handleAddAddress = (e) => {
    e.preventDefault();
    if (!customLocationInput.trim()) return;
    const newAddr = {
      id: String(Date.now()),
      label: 'Other',
      address: customLocationInput,
      isDefault: false
    };
    setSavedAddresses([...savedAddresses, newAddr]);
    updateDeliveryLocation(customLocationInput);
    setCustomLocationInput('');
  };

  const cartItemsCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  const LogoIcon = () => (
    <div className="flex items-center justify-center w-9 h-9 rounded-2xl bg-gradient-to-tr from-brand-505 via-orange-500 to-amber-500 text-white font-black text-base shadow-md shadow-brand-500/20 select-none">
      B
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-40 bg-white dark:bg-[#0B0F14] border-b border-slate-100 dark:border-[#293342] shadow-sm backdrop-blur-md bg-white/95 dark:bg-[#0B0F14]/95 transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          
          {/* Left: Logo & Location select button */}
          <div className="flex items-center gap-4 shrink-0">
            <Link to="/" className="flex items-center gap-2.5 group">
              <LogoIcon />
              <span className="text-lg font-black tracking-wider text-slate-900 dark:text-white group-hover:text-brand-500 transition uppercase">BLYZO</span>
            </Link>

            <button 
              onClick={() => setIsLocationModalOpen(true)}
              className="flex items-center gap-1 text-slate-600 dark:text-[#AAB4C3] text-xs hover:text-slate-900 dark:hover:text-white font-extrabold bg-slate-50 dark:bg-[#121821] px-3.5 py-2 rounded-2xl border border-slate-150/40 dark:border-[#293342] transition max-w-[200px]"
            >
              <MapPin size={14} className={blyzoMode === 'food' ? 'text-brand-505' : 'text-emerald-500'} />
              <span className="truncate">{deliveryLocation}</span>
              <ChevronDown size={12} className="opacity-60" />
            </button>
          </div>

          {/* Center: Large search bar */}
          <div className="hidden md:flex flex-1 max-w-lg mx-4">
            <form onSubmit={handleSearchSubmit} className="w-full relative flex items-center">
              <input
                type="text"
                placeholder={blyzoMode === 'food' ? "Search for restaurants, dishes or cuisines" : "Search for groceries, fruits, vegetables and more"}
                value={searchQuery}
                onChange={handleSearchInputChange}
                className="w-full bg-slate-50 dark:bg-[#121821] text-slate-800 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#293342] rounded-full py-2 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 placeholder-slate-400 dark:placeholder-slate-500 transition"
              />
              <Search className="absolute left-3.5 text-slate-400 dark:text-[#AAB4C3]" size={14} />
            </form>
          </div>

          {/* Right: Actions, Theme, Cart */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            
            {/* Nav links */}
            <nav className="hidden lg:flex items-center gap-4 text-xs font-extrabold text-slate-550 dark:text-[#AAB4C3] uppercase tracking-wider">
              <Link to="/offers" className="hover:text-brand-500 transition">Offers</Link>
              {isAuthenticated && (
                <Link to="/orders" className="hover:text-brand-500 transition">Orders</Link>
              )}
            </nav>

            {/* Notifications Bell */}
            <div className="relative">
              <button 
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className="p-2 text-slate-500 dark:text-[#AAB4C3] hover:bg-slate-50 dark:hover:bg-[#121821] rounded-full transition relative"
              >
                <Bell size={16} />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full" />
              </button>
              
              {isNotificationsOpen && (
                <div className="absolute right-0 mt-2 bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-2xl p-4 shadow-2xl z-50 text-xs w-72 text-slate-850 dark:text-[#F8FAFC] space-y-3">
                  <h4 className="font-extrabold uppercase text-[10px] tracking-wider text-slate-400">Notifications</h4>
                  <div className="space-y-2.5">
                    {notifications.map(n => (
                      <div key={n.id} className="p-2 rounded-xl bg-slate-50 dark:bg-[#19212C]/20 space-y-1">
                        <p className="font-semibold leading-normal">{n.text}</p>
                        <span className="text-[9px] text-slate-400">{n.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle Button */}
            <div className="relative">
              <button 
                type="button"
                onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
                className="p-2 text-slate-500 dark:text-[#AAB4C3] hover:bg-slate-50 dark:hover:bg-[#121821] rounded-full transition"
              >
                {theme === 'light' && <Sun size={16} />}
                {theme === 'dark' && <Moon size={16} />}
                {theme === 'system' && <Laptop size={16} />}
              </button>
              
              {isThemeMenuOpen && (
                <div className="absolute right-0 mt-2 bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-2xl p-2 shadow-2xl z-50 text-[9px] font-black uppercase tracking-wider space-y-1 min-w-[100px] text-slate-800">
                  <button 
                    type="button"
                    onClick={() => { setTheme('light'); setIsThemeMenuOpen(false); }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg transition ${theme === 'light' ? 'bg-brand-50 dark:bg-brand-950/20 text-brand-500 dark:text-brand-400' : 'text-slate-600 dark:text-[#AAB4C3] hover:bg-slate-50 dark:hover:bg-[#19212C]'}`}
                  >
                    ☀️ Light
                  </button>
                  <button 
                    type="button"
                    onClick={() => { setTheme('dark'); setIsThemeMenuOpen(false); }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg transition ${theme === 'dark' ? 'bg-brand-50 dark:bg-brand-950/20 text-brand-500 dark:text-brand-400' : 'text-slate-600 dark:text-[#AAB4C3] hover:bg-slate-50 dark:hover:bg-[#19212C]'}`}
                  >
                    🌙 Dark
                  </button>
                  <button 
                    type="button"
                    onClick={() => { setTheme('system'); setIsThemeMenuOpen(false); }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg transition ${theme === 'system' ? 'bg-brand-50 dark:bg-brand-950/20 text-brand-500 dark:text-brand-400' : 'text-slate-600 dark:text-[#AAB4C3] hover:bg-slate-50 dark:hover:bg-[#19212C]'}`}
                  >
                    ⚙️ System
                  </button>
                </div>
              )}
            </div>

            {/* Cart drawer opener button */}
            {(isAuthenticated && user?.role === 'CUSTOMER') && (
              <button
                onClick={() => setIsCartOpen(true)}
                className={`relative flex items-center gap-1.5 px-3 py-2 rounded-full border transition text-xs font-extrabold uppercase tracking-wide ${
                  cartItemsCount > 0 
                    ? (blyzoMode === 'food' ? 'border-brand-500 bg-brand-50/20 text-brand-600' : 'border-emerald-500 bg-emerald-50/20 text-emerald-600')
                    : 'border-slate-200 dark:border-[#293342] text-slate-600 dark:text-[#AAB4C3]'
                }`}
              >
                <ShoppingBag size={15} />
                {cartItemsCount > 0 && (
                  <span className={`absolute -top-1.5 -right-1 text-white text-[9px] font-black rounded-full w-4 h-4 flex items-center justify-center animate-pulse ${blyzoMode === 'food' ? 'bg-brand-500' : 'bg-emerald-500'}`}>
                    {cartItemsCount}
                  </span>
                )}
                <span className="hidden sm:inline">Cart</span>
              </button>
            )}

            {/* Profile Dropdown / User Auth state */}
            {isAuthenticated ? (
              <div className="flex items-center gap-1 sm:gap-3">
                <Link
                  to={
                    user.role === 'CUSTOMER' ? '/dashboard' :
                    user.role === 'RESTAURANT' ? '/restaurant-dashboard' :
                    user.role === 'DELIVERY_PARTNER' ? '/rider-dashboard' : '/admin-dashboard'
                  }
                  className="flex items-center gap-1 px-2 py-1 bg-slate-50 dark:bg-[#121821] hover:bg-slate-100 hover:text-brand-500 transition text-xs font-extrabold uppercase rounded-xl border border-slate-150/40 dark:border-[#293342] text-slate-700 dark:text-[#F8FAFC]"
                >
                  <User size={14} />
                  <span className="hidden md:inline">Profile</span>
                </Link>

                <button
                  onClick={handleLogout}
                  className="p-2 text-slate-400 hover:text-rose-600 rounded-full transition"
                  title="Logout"
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="text-slate-600 dark:text-[#AAB4C3] hover:text-brand-500 transition text-xs font-black uppercase tracking-wider"
                >
                  Sign In
                </Link>
                <Link
                  to="/login"
                  className="hidden sm:inline-block bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 font-black rounded-full px-4 py-2 text-xs transition uppercase tracking-wider shadow-sm"
                >
                  Join
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Slide-out Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setIsCartOpen(false)} />
          
          <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white dark:bg-[#121821] text-slate-850 dark:text-[#F8FAFC] shadow-2xl flex flex-col h-full animate-slide-in transition-colors duration-200">
              
              {/* Drawer Head */}
              <div className="px-6 py-5 border-b border-slate-100 dark:border-[#293342] flex items-center justify-between">
                <h2 className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                  <ShoppingBag className="text-brand-505" />
                  Your Cart {cartItemsCount > 0 && `(${cartItemsCount} items)`}
                </h2>
                <button onClick={() => setIsCartOpen(false)} className="text-slate-400 hover:text-slate-650 transition p-1">
                  <X size={20} />
                </button>
              </div>

              {/* Drawer Body Items */}
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
                {cart.items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center">
                    <div className="bg-slate-50 dark:bg-[#19212C]/20 p-5 rounded-full mb-3 text-slate-400">
                      <ShoppingBag size={44} />
                    </div>
                    <h3 className="font-extrabold text-slate-800 dark:text-white mb-1.5 uppercase text-sm">Your cart is empty</h3>
                    <p className="text-slate-500 dark:text-[#AAB4C3] text-xs max-w-[240px] mb-6">Explore the best dishes and groceries and fill your basket today!</p>
                    <button
                      onClick={() => { setIsCartOpen(false); navigate('/'); }}
                      className="bg-slate-900 dark:bg-white dark:text-slate-950 rounded-full px-6 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-slate-800 transition"
                    >
                      Browse Store
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div>
                      <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Ordering From</span>
                      <h4 className="font-black text-slate-850 dark:text-white text-sm mt-0.5">{cart.restaurant?.name}</h4>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-[#293342]/40">
                      {cart.items.map((item) => (
                        <div key={item.menuItem} className="py-4 flex items-center justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className={`w-2.5 h-2.5 border flex-shrink-0 ${item.isVeg ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'} rounded-xs flex items-center justify-center`}>
                                <span className={`w-1.2 h-1.2 rounded-full ${item.isVeg ? 'bg-green-500' : 'bg-red-500'}`} />
                              </span>
                              <h5 className="font-bold text-slate-800 dark:text-white text-xs truncate">{item.name}</h5>
                            </div>
                            <span className="text-[10px] text-slate-450 dark:text-[#AAB4C3] font-bold">₹{item.price} each</span>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="flex items-center border border-slate-200 dark:border-[#293342] rounded-full p-1 bg-slate-50 dark:bg-[#19212C]">
                              <button
                                onClick={() => dispatch(removeFromCart({ itemId: item.menuItem }))}
                                className="p-0.5 text-slate-500 hover:text-brand-500"
                              >
                                <Minus size={11} />
                              </button>
                              <span className="text-xs font-black px-2.5 text-slate-800 dark:text-white">{item.quantity}</span>
                              <button
                                onClick={() => dispatch(addToCart({ restaurant: cart.restaurant, item: { _id: item.menuItem, name: item.name, price: item.price, isVeg: item.isVeg } }))}
                                className="p-0.5 text-slate-500 hover:text-brand-500"
                              >
                                <Plus size={11} />
                              </button>
                            </div>

                            <span className="font-black text-slate-850 dark:text-white text-xs min-w-[55px] text-right">₹{item.price * item.quantity}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Coupons Promo code */}
                    <div className="bg-slate-50 dark:bg-[#19212C]/20 rounded-2xl p-4 border border-slate-100 dark:border-[#293342]/60">
                      {!cart.coupon ? (
                        <form onSubmit={handleApplyCoupon} className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Enter Promo Code (e.g. BLYZO50)"
                            value={couponCode}
                            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                            className="bg-white dark:bg-[#121821] border border-slate-200 dark:border-[#293342] rounded-xl px-3.5 py-2 text-xs focus:outline-none flex-1 text-slate-800 dark:text-white font-semibold"
                          />
                          <button type="submit" className="bg-slate-900 dark:bg-white dark:text-slate-950 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition">
                            Apply
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 text-emerald-600 font-bold">
                            <Tag size={13} />
                            <span>Promo {cart.coupon.code} active!</span>
                          </div>
                          <button onClick={handleRemoveCoupon} className="text-rose-500 font-black hover:underline uppercase text-[10px]">
                            Remove
                          </button>
                        </div>
                      )}
                      {couponMessage && <p className="text-[9px] font-black uppercase mt-1 text-slate-500 dark:text-[#AAB4C3]">{couponMessage}</p>}
                    </div>

                    {/* Pricing breakdown */}
                    <div className="space-y-3.5 border-t border-slate-100 dark:border-[#293342]/40 pt-4 text-xs font-bold text-slate-500 dark:text-[#AAB4C3]">
                      <div className="flex justify-between">
                        <span>Item Subtotal</span>
                        <span className="text-slate-850 dark:text-white">₹{cart.subtotal}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Delivery Fee</span>
                        <span className="text-slate-850 dark:text-white">₹{cart.deliveryFee}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Taxes & Charges (5%)</span>
                        <span className="text-slate-850 dark:text-white">₹{cart.tax}</span>
                      </div>
                      {cart.discount > 0 && (
                        <div className="flex justify-between text-emerald-600">
                          <span>Coupon Discount</span>
                          <span>-₹{cart.discount}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm font-black text-slate-950 dark:text-white border-t border-slate-100 dark:border-[#293342]/40 pt-3">
                        <span>Grand Total</span>
                        <span>₹{cart.total}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Checkout Footer Action */}
              {cart.items.length > 0 && (
                <div className="px-6 py-5 border-t border-slate-100 dark:border-[#293342] bg-slate-50 dark:bg-[#19212C]/20">
                  <button
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/checkout');
                    }}
                    className={`w-full text-white font-black py-3 rounded-full text-xs uppercase tracking-wider shadow-md text-center transition ${
                      blyzoMode === 'food' ? 'bg-brand-500 hover:bg-brand-600' : 'bg-emerald-500 hover:bg-emerald-600'
                    }`}
                  >
                    Proceed to Checkout
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Location Modal */}
      {isLocationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setIsLocationModalOpen(false)} />
          <div className="bg-white dark:bg-[#121821] text-slate-800 dark:text-white rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-sm w-full relative z-10 space-y-4 animate-scale-up">
            <h3 className="font-extrabold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Select Delivery Location</h3>
            
            {/* GPS Detection */}
            <button 
              onClick={() => updateDeliveryLocation('Indiranagar, Bengaluru')}
              className="w-full flex items-center gap-2.5 p-3 rounded-xl border border-slate-100 dark:border-[#293342] bg-slate-50 dark:bg-[#19212C]/30 text-xs font-extrabold uppercase text-slate-700 dark:text-[#AAB4C3] hover:bg-slate-100 transition"
            >
              <Compass size={14} className="text-brand-505" />
              <span>Use Current GPS Location</span>
            </button>

            {/* Custom Location form */}
            <form onSubmit={handleAddAddress} className="space-y-2">
              <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Search or Add New Address</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="e.g. HSR Layout, Sector 3"
                  value={customLocationInput}
                  onChange={(e) => setCustomLocationInput(e.target.value)}
                  className="bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#293342] rounded-xl px-3 py-2 text-xs focus:outline-none flex-1 text-slate-800 dark:text-white font-semibold"
                />
                <button type="submit" className="bg-slate-900 dark:bg-white dark:text-slate-950 px-3 rounded-xl text-xs font-black uppercase transition">
                  Add
                </button>
              </div>
            </form>

            {/* Saved Addresses List */}
            <div className="space-y-2">
              <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Saved Addresses</label>
              <div className="space-y-1.5">
                {savedAddresses.map(addr => (
                  <button
                    key={addr.id}
                    onClick={() => updateDeliveryLocation(addr.address)}
                    className={`w-full text-left text-xs font-semibold px-4 py-3 rounded-xl transition border flex items-center justify-between ${
                      deliveryLocation === addr.address 
                        ? 'border-brand-505 bg-brand-50/10 text-brand-500 font-black' 
                        : 'border-slate-100 dark:border-[#293342] hover:bg-slate-50 dark:hover:bg-[#19212C]/40 text-slate-700 dark:text-[#AAB4C3]'
                    }`}
                  >
                    <div>
                      <span className="block text-[9px] text-slate-400 font-black uppercase">{addr.label}</span>
                      <span className="block mt-0.5">{addr.address}</span>
                    </div>
                    {deliveryLocation === addr.address && <CheckCircle size={14} className="text-brand-505" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
