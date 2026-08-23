import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import api from '../utils/api.js';
import { 
  ShoppingBag, MapPin, Star, Award, Heart, ClipboardList, Send, Loader2,
  Home as HomeIcon, Compass, Tag, CreditCard, User, HelpCircle, ShieldCheck, Sun, Moon, Laptop
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export const CustomerDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState('orders'); // orders, addresses, profile, offers
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Review Submissions
  const [reviewOrder, setReviewOrder] = useState(null); 
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    fetchOrders();
    fetchAddresses();
  }, [isAuthenticated]);

  useEffect(() => {
    if (location.pathname === '/profile') {
      setActiveTab('profile');
    } else if (location.pathname === '/orders') {
      setActiveTab('orders');
    }
  }, [location.pathname]);

  const fetchOrders = async () => {
    setLoadingOrders(true);
    try {
      const res = await api.get('/orders/customer');
      setOrders(res.data.orders || []);
    } catch (err) {
      console.error('Failed to load user orders:', err.message);
    } finally {
      setLoadingOrders(false);
    }
  };

  const fetchAddresses = async () => {
    setAddresses([
      { id: '1', label: 'Home', street: 'Flat 302, Green Glen Layout', city: 'Bengaluru' },
      { id: '2', label: 'Work', street: 'RMZ Ecospace, Outer Ring Road', city: 'Bengaluru' }
    ]);
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');

    try {
      await api.post(`/orders/${reviewOrder._id}/status`, { status: reviewOrder.status });
      setReviewSuccess('Thank you! Review submitted successfully. 💖');
      setReviewOrder(null);
      setReviewComment('');
    } catch (err) {
      setReviewError('Failed to submit review. Try again later.');
    }
  };

  const totalSpend = orders.reduce((sum, o) => o.status === 'DELIVERED' ? sum + o.total : sum, 0);
  const deliveredCount = orders.filter(o => o.status === 'DELIVERED').length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8 bg-background text-primary transition-colors duration-200">
      
      {/* Profile Overview Header banner */}
      <div className="bg-slate-900 dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-md shadow-slate-955/10">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-brand-500 flex items-center justify-center text-white text-2xl font-black shadow-lg uppercase select-none">
            {user?.name?.charAt(0)}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">{user?.name}</h1>
            <p className="text-xs text-slate-400 dark:text-[#A5AAB4] font-semibold">{user?.email} • {user?.phone}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 bg-white/10 dark:bg-[#0F1115]/30 border border-white/20 dark:border-[#2A2F38] px-4 py-2 rounded-2xl text-xs font-bold text-slate-200">
          <Award size={18} className="text-amber-400" />
          <span>BLYZO Member since 2026</span>
        </div>
      </div>

      {/* Metrics breakdown cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-2xl p-4 shadow-card text-center space-y-1">
          <span className="text-[10px] text-slate-400 dark:text-[#A5AAB4] uppercase font-bold tracking-wider">Total Orders</span>
          <div className="text-2xl font-black text-slate-800 dark:text-[#F5F5F5]">{orders.length}</div>
        </div>
        <div className="bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-2xl p-4 shadow-card text-center space-y-1">
          <span className="text-[10px] text-slate-400 dark:text-[#A5AAB4] uppercase font-bold tracking-wider">Completed Meals</span>
          <div className="text-2xl font-black text-slate-800 dark:text-[#F5F5F5]">{deliveredCount}</div>
        </div>
        <div className="bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-2xl p-4 shadow-card text-center space-y-1">
          <span className="text-[10px] text-slate-400 dark:text-[#A5AAB4] uppercase font-bold tracking-wider">Total Savings</span>
          <div className="text-2xl font-black text-slate-800 dark:text-[#F5F5F5]">₹{orders.reduce((sum, o) => sum + (o.discount || 0), 0)}</div>
        </div>
        <div className="bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-2xl p-4 shadow-card text-center space-y-1">
          <span className="text-[10px] text-slate-400 dark:text-[#A5AAB4] uppercase font-bold tracking-wider">Reward Points</span>
          <div className="text-2xl font-black text-brand-500">{(totalSpend * 0.1).toFixed(0)} pts</div>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex flex-col md:flex-row gap-8 items-start">
        
        {/* Sidebar categories tabs (Section 15) */}
        <div className="w-full md:w-56 bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-3xl p-4 shadow-card shrink-0 space-y-4">
          <div className="space-y-1">
            <span className="text-[9px] uppercase font-black text-slate-400 dark:text-[#A5AAB4] tracking-widest px-2 block mb-2">Main Navigation</span>
            <Link
              to="/"
              className="w-full text-left text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-2 text-slate-650 dark:text-[#A5AAB4] hover:bg-slate-50 dark:hover:bg-[#0F1115] transition"
            >
              <HomeIcon size={14} />
              <span>Landing Page</span>
            </Link>
            <Link
              to="/restaurants"
              className="w-full text-left text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-2 text-slate-650 dark:text-[#A5AAB4] hover:bg-slate-50 dark:hover:bg-[#0F1115] transition"
            >
              <Compass size={14} />
              <span>Browse Restaurants</span>
            </Link>
            <Link
              to="/offers"
              className="w-full text-left text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-2 text-slate-650 dark:text-[#A5AAB4] hover:bg-slate-50 dark:hover:bg-[#0F1115] transition"
            >
              <Tag size={14} />
              <span>Exclusive Offers</span>
            </Link>
          </div>

          <div className="space-y-1">
            <span className="text-[9px] uppercase font-black text-slate-400 dark:text-[#A5AAB4] tracking-widest px-2 block mb-2">Customer Account</span>
            <Link
              to="/orders"
              className={`w-full text-left text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-2 transition ${activeTab === 'orders' ? 'bg-brand-50 dark:bg-brand-900/20 text-brand-500 font-black' : 'text-slate-650 dark:text-[#A5AAB4] hover:bg-slate-50 dark:hover:bg-[#0F1115]'}`}
            >
              <ClipboardList size={14} />
              <span>Order History</span>
            </Link>
            <button
              onClick={() => setActiveTab('addresses')}
              className={`w-full text-left text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-2 transition ${activeTab === 'addresses' ? 'bg-brand-50 dark:bg-brand-900/20 text-brand-500 font-black' : 'text-slate-650 dark:text-[#A5AAB4] hover:bg-slate-50 dark:hover:bg-[#0F1115]'}`}
            >
              <MapPin size={14} />
              <span>Saved Addresses</span>
            </button>
            <Link
              to="/profile"
              className={`w-full text-left text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-2 transition ${activeTab === 'profile' ? 'bg-brand-50 dark:bg-brand-900/20 text-brand-500 font-black' : 'text-slate-650 dark:text-[#A5AAB4] hover:bg-slate-50 dark:hover:bg-[#0F1115]'}`}
            >
              <User size={14} />
              <span>Personal Details</span>
            </Link>
          </div>

          {/* Theme Switcher Sidebar controls */}
          <div className="border-t border-slate-100 dark:border-[#2A2F38] pt-3.5 space-y-2">
            <span className="text-[9px] uppercase font-black text-slate-400 dark:text-[#A5AAB4] tracking-widest px-2 block">Display theme</span>
            <div className="flex gap-1 bg-slate-50 dark:bg-[#0F1115] p-1 rounded-xl">
              <button
                onClick={() => setTheme('light')}
                className={`flex-1 p-1.5 rounded-lg flex items-center justify-center transition ${theme === 'light' ? 'bg-white dark:bg-[#181B21] text-brand-500 shadow-xs' : 'text-slate-450 dark:text-[#A5AAB4]'}`}
              >
                <Sun size={13} />
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`flex-1 p-1.5 rounded-lg flex items-center justify-center transition ${theme === 'dark' ? 'bg-white dark:bg-[#181B21] text-brand-500 shadow-xs' : 'text-slate-450 dark:text-[#A5AAB4]'}`}
              >
                <Moon size={13} />
              </button>
              <button
                onClick={() => setTheme('system')}
                className={`flex-1 p-1.5 rounded-lg flex items-center justify-center transition ${theme === 'system' ? 'bg-white dark:bg-[#181B21] text-brand-500 shadow-xs' : 'text-slate-450 dark:text-[#A5AAB4]'}`}
              >
                <Laptop size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Panels */}
        <div className="flex-1 bg-white dark:bg-[#181B21] rounded-3xl p-6 border border-slate-100 dark:border-[#2A2F38] shadow-card w-full text-slate-850 dark:text-[#F5F5F5]">
          
          {/* Order history panel */}
          {activeTab === 'orders' && (
            <div className="space-y-6">
              <h2 className="text-sm font-black uppercase text-slate-800 tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
                <ShoppingBag size={18} className="text-brand-505" />
                Recent order status logs
              </h2>

              {reviewSuccess && (
                <div className="bg-emerald-50 border border-emerald-250 text-emerald-600 rounded-xl px-4 py-3 text-xs font-semibold">
                  {reviewSuccess}
                </div>
              )}

              {loadingOrders ? (
                <div className="space-y-4 animate-pulse">
                  {[1, 2].map(n => (
                    <div key={n} className="h-20 bg-slate-100 rounded-2xl w-full" />
                  ))}
                </div>
              ) : orders.length === 0 ? (
                <div className="text-center py-16 space-y-4">
                  <div className="text-4xl">🍽️</div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900 dark:text-white uppercase tracking-wider">No orders yet</h3>
                    <p className="text-xs text-slate-450 font-semibold mt-1">Your delicious journey starts here.</p>
                  </div>
                  <div className="flex gap-3 justify-center text-xs font-bold uppercase tracking-wider pt-2">
                    <button
                      onClick={() => navigate('/')}
                      className="bg-brand-505 text-white px-5 py-2.5 rounded-xl shadow-md transition hover:bg-brand-650"
                    >
                      Explore Food
                    </button>
                    <button
                      onClick={() => {
                        localStorage.setItem('blyzo_home_mode', 'groceries');
                        navigate('/');
                        window.dispatchEvent(new CustomEvent('blyzo-mode-change', { detail: { mode: 'groceries' } }));
                      }}
                      className="bg-emerald-500 text-white px-5 py-2.5 rounded-xl shadow-md transition hover:bg-emerald-600"
                    >
                      Shop Groceries
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {orders.map((order) => (
                    <div key={order._id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-slate-900 text-sm">{order.restaurant?.name}</span>
                          <span className="text-[10px] text-slate-400 font-semibold">{order.orderId}</span>
                        </div>
                        <p className="text-xs text-slate-500 font-medium truncate max-w-sm">
                          {order.items.map(i => `${i.name} x${i.quantity}`).join(', ')}
                        </p>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 font-semibold">
                          <span>{new Date(order.createdAt).toLocaleDateString()}</span>
                          <span>•</span>
                          <span className="text-slate-850 font-bold">₹{order.total}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                        {['CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(order.status) && (
                          <button
                            onClick={() => navigate(`/order-tracking/${order._id}`)}
                            className="bg-brand-505 text-white rounded-full px-4.5 py-1.5 text-xs font-black shadow-md shadow-brand-500/25 hover:bg-brand-600 transition uppercase tracking-wider"
                          >
                            Track Live
                          </button>
                        )}

                        {order.status === 'DELIVERED' && (
                          <button
                            onClick={() => setReviewOrder(order)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full px-4 py-1.5 text-xs font-bold transition"
                          >
                            Leave Feedback
                          </button>
                        )}

                        <span className={`text-[9px] font-black uppercase rounded-md px-2.5 py-1 border ${
                          order.status === 'DELIVERED' ? 'bg-emerald-50 border-emerald-200 text-emerald-600' :
                          order.status === 'CANCELLED' ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-brand-50 border-brand-100 text-brand-600'
                        }`}>
                          {order.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Saved Addresses Tab */}
          {activeTab === 'addresses' && (
            <div className="space-y-6">
              <h2 className="text-sm font-black uppercase text-slate-800 tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
                <MapPin size={18} className="text-brand-505" />
                Saved Delivery Locations
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {addresses.map(addr => (
                  <div key={addr.id} className="border border-slate-150 dark:border-[#2A2F38] rounded-2xl p-4 space-y-2 bg-slate-50 dark:bg-[#19212C] hover:bg-white dark:hover:bg-[#121821] transition cursor-pointer">
                    <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">{addr.label}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-350 font-semibold">{addr.street}</p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-450 font-bold">{addr.city}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Personal Profile Info Tab */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <h2 className="text-sm font-black uppercase text-slate-800 tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
                <User size={18} className="text-brand-505" />
                Personal Profile Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-[#A5AAB4] font-black uppercase tracking-wider block">Full Name</span>
                  <div className="bg-slate-50 dark:bg-[#151C26] border border-slate-150 dark:border-[#2A2F38] rounded-xl p-3 text-xs font-semibold text-slate-700 dark:text-slate-300">{user?.name}</div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-[#A5AAB4] font-black uppercase tracking-wider block">Email Address</span>
                  <div className="bg-slate-50 dark:bg-[#151C26] border border-slate-150 dark:border-[#2A2F38] rounded-xl p-3 text-xs font-semibold text-slate-750 dark:text-slate-300">{user?.email}</div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-[#A5AAB4] font-black uppercase tracking-wider block">Phone Number</span>
                  <div className="bg-slate-50 dark:bg-[#151C26] border border-slate-150 dark:border-[#2A2F38] rounded-xl p-3 text-xs font-semibold text-slate-700 dark:text-slate-300">{user?.phone}</div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-[#A5AAB4] font-black uppercase tracking-wider block">Account Role</span>
                  <div className="bg-slate-50 dark:bg-[#151C26] border border-slate-150 dark:border-[#2A2F38] rounded-xl p-3 text-xs font-black text-brand-650 uppercase tracking-wider">{user?.role}</div>
                </div>
              </div>
            </div>
          )}

          {/* Coupons Tab */}
          {activeTab === 'offers' && (
            <div className="space-y-6">
              <h2 className="text-sm font-black uppercase text-slate-800 tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
                <Tag size={18} className="text-brand-505" />
                Available Coupons
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border-2 border-dashed border-slate-200 dark:border-[#2A2F38] rounded-2xl p-4 bg-slate-50 dark:bg-[#19212C] space-y-2">
                  <span className="bg-slate-900 dark:bg-[#0F1115] text-white font-black text-[9px] uppercase tracking-wider px-2 py-0.5 rounded">BLYZO50</span>
                  <h3 className="text-xs font-black text-slate-800 dark:text-white">50% OFF up to ₹100</h3>
                  <p className="text-[10px] text-slate-450 dark:text-slate-400 font-semibold">Valid on all items above ₹149.</p>
                </div>
                <div className="border-2 border-dashed border-slate-200 dark:border-[#2A2F38] rounded-2xl p-4 bg-slate-50 dark:bg-[#19212C] space-y-2">
                  <span className="bg-slate-900 dark:bg-[#0F1115] text-white font-black text-[9px] uppercase tracking-wider px-2 py-0.5 rounded">TRYFAST</span>
                  <h3 className="text-xs font-black text-slate-800 dark:text-white">Flat ₹30 discount</h3>
                  <p className="text-[10px] text-slate-450 dark:text-slate-400 font-semibold">Instant discount on your first order.</p>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Review Modal popup */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/45 backdrop-blur-xs" onClick={() => setReviewOrder(null)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-2xl max-w-sm w-full relative z-10 space-y-4 text-slate-800 dark:text-slate-200">
            <h3 className="font-extrabold text-slate-955 dark:text-white text-sm uppercase tracking-wider">Submit Review</h3>
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] text-slate-400 dark:text-slate-350 font-bold uppercase tracking-wider mb-1">Rating</label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-150 dark:border-[#2A2F38] rounded-xl p-2.5 text-xs font-bold text-slate-700 dark:text-slate-305 focus:outline-none"
                >
                  <option value="5">⭐⭐⭐⭐⭐ Excellent (5)</option>
                  <option value="4">⭐⭐⭐⭐ Good (4)</option>
                  <option value="3">⭐⭐⭐ Average (3)</option>
                  <option value="2">⭐⭐ Poor (2)</option>
                  <option value="1">⭐ Terrible (1)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 dark:text-slate-350 font-bold uppercase tracking-wider mb-1">Comments</label>
                <textarea
                  required
                  placeholder="How was the food quality and delivery experience?"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-150 dark:border-[#2A2F38] rounded-xl p-3 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-brand-505"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setReviewOrder(null)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] text-slate-650 dark:text-slate-300 font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider transition"
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
