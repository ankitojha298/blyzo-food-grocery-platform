import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import api from '../utils/api.js';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { ClipboardList, Layers, Settings, IndianRupee, ShoppingBag, Award, Star, Plus, Check, ArrowRight, Eye, Edit, Trash2, Volume2, VolumeX, Bell, AlertCircle, Upload } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { SafeImage } from '../components/SafeImage.jsx';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

const REVENUE_DATA = [
  { name: 'Mon', sales: 12000, orders: 34 },
  { name: 'Tue', sales: 15400, orders: 41 },
  { name: 'Wed', sales: 14200, orders: 37 },
  { name: 'Thu', sales: 18900, orders: 48 },
  { name: 'Fri', sales: 24580, orders: 62 },
  { name: 'Sat', sales: 28900, orders: 74 },
  { name: 'Sun', sales: 22100, orders: 58 }
];

export const RestaurantDashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  
  const [activeSubTab, setActiveSubTab] = useState('kanban'); // kanban, menu, analytics
  const [restaurant, setRestaurant] = useState(null);
  const [orders, setOrders] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);
  
  const [loading, setLoading] = useState(true);

  // New notification system states
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotificationsList, setShowNotificationsList] = useState(false);
  const [isMuted, setIsMuted] = useState(localStorage.getItem('notification_mute') === 'true');
  const [currentToast, setCurrentToast] = useState(null);

  // Menu Form states
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [menuForm, setMenuForm] = useState({ name: '', description: '', price: '', isVeg: true, isBestseller: false, categoryId: '', image: '' });

  // Preferred Riders Pool management states (Section 15)
  const [networkRiders, setNetworkRiders] = useState({
    myRiders: [],
    riderRequests: [],
    sentRequests: [],
    availableRiders: []
  });
  const [loadingRiders, setLoadingRiders] = useState(false);

  // Coupon management states (Section 7, 8)
  const [coupons, setCoupons] = useState([]);
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'PERCENTAGE',
    discountValue: '',
    maxDiscount: '',
    minOrderValue: '',
    expiryDate: ''
  });

  const fetchCoupons = async () => {
    try {
      const res = await api.get('/restaurants/owner/coupons');
      setCoupons(res.data.coupons || []);
    } catch (err) {
      console.error('Failed to load coupons:', err.message);
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      await api.post('/restaurants/owner/coupons', couponForm);
      toast.success('Coupon created successfully! 🎉');
      setShowCouponModal(false);
      setCouponForm({ code: '', discountType: 'PERCENTAGE', discountValue: '', maxDiscount: '', minOrderValue: '', expiryDate: '' });
      fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create coupon');
    }
  };

  const handleDeleteCoupon = async (id) => {
    if (!window.confirm('Are you sure you want to delete this coupon?')) return;
    try {
      await api.delete(`/restaurants/owner/coupons/${id}`);
      toast.success('Coupon deleted successfully.');
      fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete coupon');
    }
  };

  const fetchNetworkRiders = async () => {
    setLoadingRiders(true);
    try {
      const res = await api.get('/restaurants/owner/riders');
      setNetworkRiders(res.data);
    } catch (err) {
      console.error('Failed to load preferred rider pool details:', err.message);
    } finally {
      setLoadingRiders(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'riders') {
      fetchNetworkRiders();
    } else if (activeSubTab === 'coupons') {
      fetchCoupons();
    }
  }, [activeSubTab]);

  const handleInviteRider = async (riderId) => {
    try {
      await api.post('/restaurants/owner/riders/request', { riderId });
      toast.success('Preferred rider partner invite sent successfully! 🚴');
      fetchNetworkRiders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send invite');
    }
  };

  const handleApproveRiderAssociation = async (associationId) => {
    try {
      await api.patch(`/restaurants/owner/riders/${associationId}/approve`);
      toast.success('Rider request approved! 🎉');
      fetchNetworkRiders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve rider');
    }
  };

  const handleRejectRiderAssociation = async (associationId) => {
    try {
      await api.patch(`/restaurants/owner/riders/${associationId}/reject`);
      toast.success('Rider request rejected.');
      fetchNetworkRiders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject rider');
    }
  };

  const handleRemoveRiderAssociation = async (associationId) => {
    if (!window.confirm('Are you sure you want to remove this rider from your preferred pool?')) return;
    try {
      await api.delete(`/restaurants/owner/riders/${associationId}`);
      toast.success('Rider association removed.');
      fetchNetworkRiders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove association');
    }
  };

  useEffect(() => {
    if (!user || user.role !== 'RESTAURANT') {
      navigate('/login');
      return;
    }
    fetchRestaurantData();
  }, [user]);

  const toggleMute = () => {
    const nextVal = !isMuted;
    setIsMuted(nextVal);
    localStorage.setItem('notification_mute', String(nextVal));
  };

  useEffect(() => {
    if (!restaurant) return;

    // Connect socket for real-time order incoming alerts
    const socket = io(SOCKET_URL);
    socket.emit('join_room', `restaurant:${restaurant._id}`);

    const handleNewOrder = (newOrder) => {
      console.log('🔌 Real-time new order socket hit:', newOrder);

      // Deduplicate orders
      setOrders(prev => {
        if (prev.some(o => o.orderId === newOrder.orderId)) return prev;

        // Play Beep sound chime if unmuted
        if (localStorage.getItem('notification_mute') !== 'true') {
          try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
              const ctx = new AudioContext();
              const osc1 = ctx.createOscillator();
              const gain1 = ctx.createGain();
              osc1.connect(gain1);
              gain1.connect(ctx.destination);
              osc1.frequency.value = 587.33; // D5
              gain1.gain.setValueAtTime(0.15, ctx.currentTime);
              gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
              osc1.start(ctx.currentTime);
              osc1.stop(ctx.currentTime + 0.15);

              const osc2 = ctx.createOscillator();
              const gain2 = ctx.createGain();
              osc2.connect(gain2);
              gain2.connect(ctx.destination);
              osc2.frequency.value = 880; // A5
              gain2.gain.setValueAtTime(0.15, ctx.currentTime + 0.15);
              gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
              osc2.start(ctx.currentTime + 0.15);
              osc2.stop(ctx.currentTime + 0.35);
            }
          } catch (err) {
            console.warn('AudioContext failed to chime:', err.message);
          }
        }

        // Trigger toast alert instead of browser push alert
        toast.success(`🔔 New Order Received: #${newOrder.orderId} for ₹${newOrder.total || newOrder.totalAmount}`, {
          duration: 6000,
          position: 'top-right'
        });

        // Append to notification histories list
        setNotifications(nPrev => [
          {
            id: String(Date.now()),
            title: 'New Order Received',
            message: `Order #${newOrder.orderId} for ₹${newOrder.total || newOrder.totalAmount}`,
            timestamp: new Date().toLocaleTimeString(),
            orderId: newOrder._id
          },
          ...nPrev
        ]);
        setUnreadCount(c => c + 1);

        // Show Toast overlay popup at bottom right corner
        setCurrentToast({
          orderId: newOrder.orderId,
          _id: newOrder._id,
          customerName: newOrder.customerName || newOrder.customer?.name || 'Customer',
          total: newOrder.total || newOrder.totalAmount,
          items: newOrder.items || []
        });

        return [newOrder, ...prev];
      });
    };

    socket.on('new_order_received', handleNewOrder);
    socket.on('restaurant:order:new', handleNewOrder);

    socket.on('order_status_updated', (data) => {
      setOrders(prev => prev.map(o => o.orderId === data.orderId ? { ...o, status: data.status } : o));
    });

    return () => {
      socket.disconnect();
    };
  }, [restaurant]);

  const fetchRestaurantData = async () => {
    try {
      // 1. Fetch profile to discover rest ID
      const meRes = await api.get('/auth/me');
      const rest = meRes.data.restaurant;
      setRestaurant(rest);

      if (rest) {
        // 2. Fetch active orders
        const ordersRes = await api.get('/orders/restaurant');
        setOrders(ordersRes.data.orders || []);

        // 3. Fetch menu detail listings
        const restDetailRes = await api.get(`/restaurants/${rest._id}`);
        // categories & menu items mapping
        const catRes = await api.get(`/restaurants/${rest._id}/categories`);
        setCategories(catRes.data.categories || []);

        // Flatten menu items from detailed response
        const items = [];
        if (restDetailRes.data.menu) {
          restDetailRes.data.menu.forEach(group => {
            items.push(...group.items);
          });
        }
        setMenuItems(items);
      }
    } catch (err) {
      console.error('Failed to load restaurant dashboard data:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e, type = 'menu') => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      const imageUrl = res.data.url;
      if (type === 'menu') {
        setMenuForm(prev => ({ ...prev, image: imageUrl }));
      } else if (type === 'logo') {
        await api.put(`/restaurants/${restaurant._id}`, { logo: imageUrl });
        setRestaurant(prev => ({ ...prev, logo: imageUrl }));
        toast.success('Restaurant logo updated successfully! 📷');
      } else if (type === 'coverImage') {
        await api.put(`/restaurants/${restaurant._id}`, { coverImage: imageUrl });
        setRestaurant(prev => ({ ...prev, coverImage: imageUrl }));
        toast.success('Restaurant cover image updated successfully! 📷');
      }
    } catch (err) {
      console.error('Upload image error:', err.message);
      toast.error(err.response?.data?.message || 'Failed to upload image. Try again.');
    }
  };

  // Status transitions triggered from the Kanban columns
  const handleTransitionStatus = async (orderId, currentStatus) => {
    let nextStatus = '';
    if (currentStatus === 'PLACED') nextStatus = 'CONFIRMED';
    else if (currentStatus === 'CONFIRMED') nextStatus = 'PREPARING';
    else if (currentStatus === 'PREPARING') nextStatus = 'READY_FOR_PICKUP';

    if (!nextStatus) return;

    try {
      const res = await api.put(`/orders/${orderId}/status`, { status: nextStatus });
      setOrders(prev => prev.map(o => o._id === orderId ? { ...o, status: nextStatus } : o));
    } catch (err) {
      console.error('Status transition failure:', err.message);
    }
  };

  // Menu Form submissions
  const handleMenuSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...menuForm,
        price: parseInt(menuForm.price, 10),
        restaurantId: restaurant._id
      };

      if (editingItem) {
        const res = await api.put(`/restaurants/menu/${editingItem._id}`, payload);
        setMenuItems(prev => prev.map(item => item._id === editingItem._id ? res.data.item : item));
      } else {
        const res = await api.post('/restaurants/menu', payload);
        setMenuItems(prev => [...prev, res.data.item]);
      }

      setIsMenuModalOpen(false);
      setEditingItem(null);
      setMenuForm({ name: '', description: '', price: '', isVeg: true, isBestseller: false, categoryId: '', image: '' });
    } catch (err) {
      console.error('Failed to save menu changes:', err.message);
    }
  };

  const handleEditItemClick = (item) => {
    setEditingItem(item);
    setMenuForm({
      name: item.name,
      description: item.description,
      price: String(item.price),
      isVeg: item.isVeg,
      isBestseller: item.isBestseller,
      categoryId: item.category,
      image: item.image || ''
    });
    setIsMenuModalOpen(true);
  };

  const handleDeleteItem = async (itemId) => {
    if (!window.confirm('Are you sure you want to delete this menu item?')) return;
    try {
      await api.delete(`/restaurants/menu/${itemId}`);
      setMenuItems(prev => prev.filter(i => i._id !== itemId));
    } catch (err) {
      console.error('Delete menu item error:', err.message);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-6 animate-pulse">
        <div className="bg-slate-200 h-10 w-1/4 rounded" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(n => <div key={n} className="bg-slate-200 h-28 rounded-2xl" />)}
        </div>
        <div className="bg-slate-200 h-96 rounded-3xl" />
      </div>
    );
  }

  // Restaurant application status visual check screen (Matches Section 14 specifications)
  if (restaurant && (restaurant.approvalStatus !== 'APPROVED' || !restaurant.isActive)) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 dark:bg-[#0B0F14] px-4">
        <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-3xl shadow-premium max-w-md w-full p-8 text-center space-y-6 animate-scale-up">
          <div className="mx-auto bg-amber-50 text-amber-500 w-14 h-14 rounded-full flex items-center justify-center">
            <AlertCircle size={28} />
          </div>
          
          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-slate-900 tracking-tight">Application Status</h2>
            
            {restaurant.approvalStatus === 'PENDING' && (
              <div className="space-y-3">
                <span className="inline-block bg-amber-50 text-amber-600 border border-amber-205 font-bold px-3 py-1 rounded-full text-[10px] uppercase tracking-wider">
                  🟡 Pending Admin Approval
                </span>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed pt-2">
                  Your restaurant application is under review. You will be notified once the BLYZO administration makes a decision.
                </p>
                <p className="text-[10px] text-slate-400 font-bold">Submitted: {new Date(restaurant.createdAt).toLocaleDateString()}</p>
              </div>
            )}

            {restaurant.approvalStatus === 'REJECTED' && (
              <div className="space-y-3">
                <span className="inline-block bg-rose-50 text-rose-600 border border-rose-205 font-bold px-3 py-1 rounded-full text-[10px] uppercase tracking-wider">
                  🔴 Application Rejected
                </span>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed pt-2">
                  Reason: <span className="text-rose-650 font-black">{restaurant.rejectionReason || 'Business verification details mismatched.'}</span>
                </p>
              </div>
            )}

            {restaurant.approvalStatus === 'APPROVED' && !restaurant.isActive && (
              <div className="space-y-3">
                <span className="inline-block bg-rose-50 text-rose-600 border border-rose-205 font-bold px-3 py-1 rounded-full text-[10px] uppercase tracking-wider">
                  🔴 Account Suspended
                </span>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed pt-2">
                  Your restaurant has been suspended by administration. Please reach out to customer support to reactivate your portal.
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => navigate('/')}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 rounded-full text-xs transition"
          >
            Go to Home
          </button>
        </div>
      </div>
    );
  }

  // Kanban buckets mapping
  const filterOrdersByStatus = (statusGroup) => {
    if (statusGroup === 'NEW') return orders.filter(o => o.status === 'PLACED');
    if (statusGroup === 'CONFIRMED') return orders.filter(o => o.status === 'CONFIRMED');
    if (statusGroup === 'PREPARING') return orders.filter(o => o.status === 'PREPARING');
    if (statusGroup === 'READY') return orders.filter(o => ['READY_FOR_PICKUP', 'RIDER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(o.status));
    if (statusGroup === 'COMPLETED') return orders.filter(o => o.status === 'DELIVERED');
    return [];
  };

  const todayRevenue = orders
    .filter(o => o.status === 'DELIVERED')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  const avgOrderValue = orders.length > 0
    ? Math.round(orders.reduce((sum, o) => sum + (o.total || 0), 0) / orders.length)
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* SaaS Dashboard Title block */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-[#293342] pb-6">
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Restaurant Portal</span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            {restaurant?.name || 'SaaS Dashboard'}
            {/* Mute/Sound toggle controls */}
            <button
              onClick={toggleMute}
              className={`p-1.5 rounded-full border transition-all text-xs ${isMuted ? 'border-slate-200 dark:border-[#293342] text-slate-400 bg-slate-50' : 'border-rose-100 text-rose-500 bg-rose-50/50 hover:bg-rose-50'}`}
              title={isMuted ? 'Unmute Sound Notification' : 'Mute Sound Notification'}
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </h1>
          <p className="text-xs text-slate-500 font-medium">Manage incoming orders, update menus, and inspect revenues.</p>
        </div>

        {/* Tab triggers and notification bell grouped together */}
        <div className="flex items-center gap-4">
          
          {/* Unread notification bell icon */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotificationsList(!showNotificationsList);
                setUnreadCount(0); // clear count on open
              }}
              className="p-2 rounded-full border border-slate-200 dark:border-[#293342] text-slate-600 bg-white hover:bg-slate-50 transition relative"
              title="Recent Order Alerts"
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-brand-500 text-white rounded-full text-[9px] font-black w-4.5 h-4.5 flex items-center justify-center animate-bounce">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Dropdown popup of notifications */}
            {showNotificationsList && (
              <div className="absolute right-0 mt-2 bg-white dark:bg-[#121821] rounded-2xl border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-premium text-slate-800 dark:text-slate-200 w-64 p-4 z-40 space-y-2">
                <h4 className="font-extrabold text-xs text-slate-800 border-b border-slate-100 dark:border-[#293342] pb-2">Recent Notifications</h4>
                {notifications.length === 0 ? (
                  <p className="text-[10px] text-slate-400 font-semibold py-4 text-center">No recent alerts</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {notifications.map(n => (
                      <div key={n.id} className="text-[10px] text-slate-600 border-b border-slate-50 pb-1.5 last:border-0">
                        <span className="font-bold text-slate-800 block">{n.title}</span>
                        <span>{n.message}</span>
                        <span className="block text-[8px] text-slate-400 font-medium mt-0.5">{n.timestamp}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Tab triggers */}
          <div className="flex bg-slate-100 dark:bg-[#19212C] p-1 rounded-xl text-xs font-bold text-slate-500 dark:text-[#AAB4C3] shadow-inner border border-transparent dark:border-[#293342]">
            <button
              onClick={() => setActiveSubTab('kanban')}
              className={`px-4 py-2 rounded-lg transition ${activeSubTab === 'kanban' ? 'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white'}`}
            >
              Live Kanban Board
            </button>
            <button
              onClick={() => setActiveSubTab('menu')}
              className={`px-4 py-2 rounded-lg transition ${activeSubTab === 'menu' ? 'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white'}`}
            >
              Menu Management
            </button>
            <button
              onClick={() => setActiveSubTab('analytics')}
              className={`px-4 py-2 rounded-lg transition ${activeSubTab === 'analytics' ? 'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white'}`}
            >
              Revenue Analytics
            </button>
            <button
              onClick={() => setActiveSubTab('riders')}
              className={`px-4 py-2 rounded-lg transition ${activeSubTab === 'riders' ? 'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white'}`}
            >
              Preferred Riders Pool
            </button>
            <button
              onClick={() => setActiveSubTab('coupons')}
              className={`px-4 py-2 rounded-lg transition ${activeSubTab === 'coupons' ? 'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white'}`}
            >
              Offers & Coupons
            </button>
            <button
              onClick={() => setActiveSubTab('settings')}
              className={`px-4 py-2 rounded-lg transition ${activeSubTab === 'settings' ? 'bg-white dark:bg-[#121821] text-slate-950 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white'}`}
            >
              Settings
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-5 shadow-card flex items-center justify-between text-[#111827] dark:text-[#F8FAFC]">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Today's Revenue</span>
            <div className="text-xl font-black text-slate-800">₹{todayRevenue}</div>
          </div>
          <div className="bg-brand-50 p-2.5 rounded-xl text-brand-600">
            <IndianRupee size={20} />
          </div>
        </div>
        <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-5 shadow-card flex items-center justify-between text-[#111827] dark:text-[#F8FAFC]">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Total Orders</span>
            <div className="text-xl font-black text-slate-800">{orders.length}</div>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-xl text-slate-600">
            <ShoppingBag size={20} />
          </div>
        </div>
        <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-5 shadow-card flex items-center justify-between text-[#111827] dark:text-[#F8FAFC]">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Average Order Value</span>
            <div className="text-xl font-black text-slate-800">₹{avgOrderValue}</div>
          </div>
          <div className="bg-emerald-50 p-2.5 rounded-xl text-emerald-600">
            <Award size={20} />
          </div>
        </div>
        <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-5 shadow-card flex items-center justify-between text-[#111827] dark:text-[#F8FAFC]">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Average Rating</span>
            <div className="text-xl font-black text-slate-800">{restaurant?.rating || '4.0'}</div>
          </div>
          <div className="bg-amber-50 p-2.5 rounded-xl text-amber-600">
            <Star size={20} fill="currentColor" />
          </div>
        </div>
      </div>

      {/* Main Panels */}
      {activeSubTab === 'kanban' && orders.length === 0 && (
        <div className="bg-white dark:bg-[#121821] border border-slate-150 dark:border-[#293342] rounded-3xl p-12 text-center shadow-card max-w-xl mx-auto space-y-4 animate-scale-up">
          <div className="text-5xl animate-bounce">🍳</div>
          <div>
            <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-800 dark:text-white">
              {restaurant?.type === 'GROCERY' ? "Your store is ready for its first order." : "Your restaurant is ready for its first order."}
            </h3>
            <p className="text-xs text-slate-450 font-semibold mt-1">
              Active orders will appear here as customers buy items. Keep this board open to process orders in real time.
            </p>
          </div>
        </div>
      )}

      {activeSubTab === 'kanban' && orders.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-start">
          {['NEW', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'].map((column) => {
            const columnOrders = filterOrdersByStatus(column);

            return (
              <div key={column} className="bg-slate-100 dark:bg-[#19212C] rounded-2xl p-3 space-y-3 shrink-0 flex flex-col max-h-[550px] border border-slate-200 dark:border-[#293342]/50 dark:border-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                
                {/* Header */}
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-black uppercase text-slate-500 tracking-wider">
                    {column} {column === 'READY' ? 'ON DELIVERY' : ''}
                  </h3>
                  <span className="bg-slate-200 text-slate-700 rounded-full text-[10px] font-black px-2 py-0.5">
                    {columnOrders.length}
                  </span>
                </div>

                {/* Items List */}
                <div className="space-y-2.5 overflow-y-auto flex-1 pb-1">
                  {columnOrders.map((ord) => (
                    <div key={ord._id} className="bg-white dark:bg-[#121821] rounded-xl p-3 border border-slate-200 dark:border-[#293342]/40 dark:border-[#293342] shadow-xs space-y-3 text-[#111827] dark:text-[#F8FAFC]">
                      <div>
                        <div className="flex justify-between items-start mb-0.5">
                          <span className="font-bold text-slate-800 text-xs truncate max-w-[100px]">{ord.customer?.name}</span>
                          <span className="text-[9px] text-slate-400 font-semibold">{ord.orderId}</span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-medium leading-relaxed">
                          {ord.items.map(i => `${i.name} x${i.quantity}`).join(', ')}
                        </p>
                      </div>

                      <div className="flex flex-col border-t border-slate-50 dark:border-slate-800/40 pt-2 text-[10px] gap-1 font-bold w-full">
                        <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
                          <span>Total: ₹{ord.total}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase tracking-wide ${
                            ord.payment?.method === 'COD' 
                              ? 'bg-amber-55 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400' 
                              : 'bg-emerald-55 text-emerald-650 dark:bg-emerald-950/20 dark:text-emerald-450'
                          }`}>
                            {ord.payment?.method === 'COD' ? '💵 COD' : '💳 Paid Online'}
                          </span>
                        </div>

                        {/* Kanban action buttons */}
                        {column === 'NEW' && (
                          <button
                            onClick={() => handleTransitionStatus(ord._id, 'PLACED')}
                            className="bg-brand-500 hover:bg-brand-600 text-white rounded-md px-2 py-1 text-[9px] uppercase tracking-wide font-black"
                          >
                            Accept
                          </button>
                        )}
                        {column === 'CONFIRMED' && (
                          <button
                            onClick={() => handleTransitionStatus(ord._id, 'CONFIRMED')}
                            className="bg-slate-800 hover:bg-slate-900 text-white rounded-md px-2 py-1 text-[9px] uppercase tracking-wide font-black flex items-center gap-0.5"
                          >
                            <span>Prepare</span>
                            <ArrowRight size={10} />
                          </button>
                        )}
                        {column === 'PREPARING' && (
                          <button
                            onClick={() => handleTransitionStatus(ord._id, 'PREPARING')}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-md px-2 py-1 text-[9px] uppercase tracking-wide font-black"
                          >
                            Ready
                          </button>
                        )}
                        {column === 'READY' && (
                          <span className="text-slate-400 text-[9px] uppercase tracking-wider">
                            Rider Assigned
                          </span>
                        )}
                        {column === 'COMPLETED' && (
                          <span className="text-emerald-600 text-[9px] font-black uppercase flex items-center gap-0.5">
                            <Check size={10} />
                            <span>Delivered</span>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}

                  {columnOrders.length === 0 && (
                    <div className="text-center py-8 text-slate-400 text-[10px] font-semibold border-2 border-dashed border-slate-200 dark:border-[#293342] rounded-xl bg-slate-50/50">
                      Empty column
                    </div>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}

      {activeSubTab === 'menu' && (
        <div className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-6 text-[#111827] dark:text-[#F8FAFC]">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#293342] pb-4">
            <h2 className="text-base font-bold text-slate-800">Restaurant Menu Configuration</h2>
            <button
              onClick={() => {
                setEditingItem(null);
                setMenuForm({ name: '', description: '', price: '', isVeg: true, isBestseller: false, categoryId: categories[0]?._id || '' });
                setIsMenuModalOpen(true);
              }}
              className="bg-slate-900 hover:bg-slate-800 text-white rounded-full px-4 py-2 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Plus size={14} />
              <span>Add Dish</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#19212C] text-slate-500 dark:text-[#AAB4C3] font-bold uppercase border-b border-slate-100 dark:border-[#293342] dark:border-[#293342]">
                <tr>
                  <th className="p-3.5">Name</th>
                  <th className="p-3.5">Price</th>
                  <th className="p-3.5">Veg/Non-Veg</th>
                  <th className="p-3.5">Bestseller</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#293342] text-slate-700 dark:text-[#CBD5E1] font-medium">
                {menuItems.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/50 transition">
                    <td className="p-3.5">
                      <div className="font-bold text-slate-800 dark:text-white">{item.name}</div>
                      <div className="text-[10px] text-slate-400 max-w-sm truncate mt-0.5">{item.description}</div>
                    </td>
                    <td className="p-3.5 text-slate-900 font-bold">₹{item.price}</td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${item.isVeg ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                        {item.isVeg ? 'VEG' : 'NON-VEG'}
                      </span>
                    </td>
                    <td className="p-3.5">
                      {item.isBestseller ? (
                        <span className="bg-amber-50 text-amber-700 border border-amber-200 rounded px-1.5 py-0.5 text-[9px] font-extrabold">BESTSELLER</span>
                      ) : '-'}
                    </td>
                    <td className="p-3.5 text-right space-x-2">
                      <button onClick={() => handleEditItemClick(item)} className="p-1 text-slate-500 hover:text-slate-900 transition">
                        <Edit size={14} />
                      </button>
                      <button onClick={() => handleDeleteItem(item._id)} className="p-1 text-slate-400 hover:text-rose-600 transition">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#121821] rounded-3xl p-5 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-4 text-[#111827] dark:text-[#F8FAFC]">
            <h3 className="font-bold text-slate-800 text-sm">Weekly Sales Trends</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={REVENUE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} fontWeight="bold" />
                  <YAxis stroke="#94a3b8" fontSize={10} fontWeight="bold" />
                  <Tooltip formatter={(value) => [`₹${value}`, 'Sales']} />
                  <Line type="monotone" dataKey="sales" stroke="#e11d48" strokeWidth={3} dot={{ fill: '#e11d48', strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-[#121821] rounded-3xl p-5 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-4 text-[#111827] dark:text-[#F8FAFC]">
            <h3 className="font-bold text-slate-800 text-sm">Weekly Order Volumes</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={REVENUE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} fontWeight="bold" />
                  <YAxis stroke="#94a3b8" fontSize={10} fontWeight="bold" />
                  <Tooltip formatter={(value) => [value, 'Orders']} />
                  <Bar dataKey="orders" fill="#1e293b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'riders' && (
        <div className="space-y-6 animate-scale-up">
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Preferred Riders Pool */}
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-slate-800 text-sm">Preferred Riders Pool</h3>
                <p className="text-xs text-slate-400 font-semibold">Riders in this pool are prioritized for your order assignments.</p>
              </div>

              {loadingRiders ? (
                <div className="h-44 bg-slate-50 animate-pulse rounded-2xl" />
              ) : networkRiders.myRiders.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-200 dark:border-[#293342] rounded-2xl p-6">
                  <span className="text-2xl block mb-2">🚴</span>
                  <p className="text-xs text-slate-400 font-bold">No riders currently associated with your restaurant.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {networkRiders.myRiders.map((assoc) => (
                    <div key={assoc._id} className="bg-slate-50 border border-slate-150 rounded-2xl p-4 flex justify-between items-center">
                      <div>
                        <h4 className="font-extrabold text-slate-900 text-xs">{assoc.rider?.user?.name}</h4>
                        <div className="text-[10px] text-slate-500 font-semibold space-y-0.5 mt-1">
                          <p>Rating: ⭐ {assoc.rider?.averageRating || '5.0'}</p>
                          <p>Vehicle: {assoc.rider?.vehicleInfo?.type} ({assoc.rider?.vehicleInfo?.plateNumber})</p>
                          <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[8px] font-black uppercase ${
                            assoc.rider?.status === 'ONLINE' ? 'bg-emerald-50 text-emerald-600' :
                            assoc.rider?.status === 'ON_DELIVERY' ? 'bg-blue-50 text-blue-650' : 'bg-slate-200 text-slate-650'
                          }`}>
                            {assoc.rider?.status}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleRemoveRiderAssociation(assoc._id)}
                        className="bg-white hover:bg-rose-50 border border-rose-100 text-rose-500 px-3 py-1.5 rounded-xl transition text-[9px] font-black uppercase"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Rider Requests */}
            <div className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-6 text-[#111827] dark:text-[#F8FAFC]">
              <div>
                <h3 className="font-extrabold text-slate-800 text-sm">Rider Join Requests</h3>
                <p className="text-xs text-slate-400 font-semibold">Incoming applications from delivery partners.</p>
              </div>

              {loadingRiders ? (
                <div className="h-44 bg-slate-50 animate-pulse rounded-2xl" />
              ) : networkRiders.riderRequests.length === 0 ? (
                <p className="text-xs text-slate-400 font-bold py-6 text-center">No pending association requests.</p>
              ) : (
                <div className="space-y-3">
                  {networkRiders.riderRequests.map((assoc) => (
                    <div key={assoc._id} className="bg-slate-50 border border-slate-150 rounded-2xl p-4 space-y-3">
                      <div>
                        <h4 className="font-extrabold text-slate-900 text-xs">{assoc.rider?.user?.name}</h4>
                        <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Rating: ⭐ {assoc.rider?.averageRating || '5.0'}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleRejectRiderAssociation(assoc._id)}
                          className="flex-1 bg-white hover:bg-rose-50 border border-rose-150 text-rose-500 py-1.5 rounded-lg transition text-[9px] font-black uppercase"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => handleApproveRiderAssociation(assoc._id)}
                          className="flex-1 bg-slate-900 hover:bg-slate-800 text-white py-1.5 rounded-lg transition text-[9px] font-black uppercase"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Available Riders for Inviting */}
          <div className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-6 text-[#111827] dark:text-[#F8FAFC]">
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm">Available BLYZO Approved Riders</h3>
              <p className="text-xs text-slate-400 font-semibold">Send association invites to nearby admin-approved active riders.</p>
            </div>

            {loadingRiders ? (
              <div className="h-44 bg-slate-50 animate-pulse rounded-2xl" />
            ) : networkRiders.availableRiders.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold py-6 text-center">All active riders in your region are already requested or associated.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {networkRiders.availableRiders.map((rider) => (
                  <div key={rider._id} className="bg-slate-50 border border-slate-100 dark:border-[#293342] rounded-2xl p-4 flex flex-col justify-between gap-3">
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-xs">{rider.user?.name}</h4>
                      <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Rating: ⭐ {rider.averageRating || '5.0'}</p>
                      <p className="text-[9px] text-slate-500 font-semibold mt-1">Vehicle: {rider.vehicleInfo?.type} ({rider.vehicleInfo?.plateNumber})</p>
                    </div>
                    <button
                      onClick={() => handleInviteRider(rider._id)}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white py-2 rounded-xl transition text-[9px] font-black uppercase tracking-wider text-center"
                    >
                      Invite Preferred Pool
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}

      {activeSubTab === 'settings' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-card max-w-2xl mx-auto space-y-6">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm">Restaurant Portal Settings</h3>
            <p className="text-xs text-slate-400 font-semibold">Upload and replace restaurant logo and cover photo branding assets.</p>
          </div>

          <div className="space-y-6">
            {/* Logo Settings */}
            <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-[#293342]">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Restaurant Logo Badge</label>
              <div className="flex items-center gap-6">
                <SafeImage src={restaurant?.logo} className="w-20 h-20 rounded-full border border-slate-200 dark:border-[#293342] shadow-inner" fallbackType="restaurant" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'logo')}
                  className="text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-750 hover:file:bg-slate-200 transition cursor-pointer"
                />
              </div>
            </div>

            {/* Cover Settings */}
            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Dashboard Banner Cover Image</label>
              <div className="space-y-4">
                <SafeImage src={restaurant?.coverImage} className="w-full h-48 rounded-3xl border border-slate-200 dark:border-[#293342] shadow-sm" fallbackType="restaurant" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'coverImage')}
                  className="text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-750 hover:file:bg-slate-200 transition cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'coupons' && (
        <div className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-6 text-[#111827] dark:text-[#F8FAFC]">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#293342] pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-800">Coupons & Promo Offers</h2>
              <p className="text-xs text-slate-400 font-semibold">Offer discount coupon codes to attract more orders.</p>
            </div>
            <button
              onClick={() => {
                setCouponForm({ code: '', discountType: 'PERCENTAGE', discountValue: '', maxDiscount: '', minOrderValue: '', expiryDate: '' });
                setShowCouponModal(true);
              }}
              className="bg-slate-900 hover:bg-slate-800 text-white rounded-full px-4 py-2 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Plus size={14} />
              <span>Create Coupon</span>
            </button>
          </div>

          {coupons.length === 0 ? (
            <p className="text-xs text-slate-400 font-bold py-12 text-center bg-slate-50/50 rounded-2xl border-2 border-dashed">No active coupons created by your restaurant.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#19212C] text-slate-500 dark:text-[#AAB4C3] font-bold uppercase border-b border-slate-100 dark:border-[#293342] dark:border-[#293342]">
                  <tr>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Discount Type</th>
                    <th className="p-3.5">Value</th>
                    <th className="p-3.5">Min Order</th>
                    <th className="p-3.5">Expiry</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 font-semibold">
                  {coupons.map((coupon) => (
                    <tr key={coupon._id} className="hover:bg-slate-50/50 transition">
                      <td className="p-3.5">
                        <span className="bg-brand-50 text-brand-650 px-2 py-0.5 border border-brand-100 rounded-md font-black">
                          {coupon.code}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-900 font-extrabold">{coupon.discountType}</td>
                      <td className="p-3.5 font-bold">{coupon.discountType === 'FLAT' ? `₹${coupon.discountValue}` : `${coupon.discountValue}%`}</td>
                      <td className="p-3.5 font-bold text-slate-900">₹{coupon.minOrderValue}</td>
                      <td className="p-3.5 text-slate-500 font-bold">{new Date(coupon.expiryDate).toLocaleDateString()}</td>
                      <td className="p-3.5 text-right">
                        <button
                          onClick={() => handleDeleteCoupon(coupon._id)}
                          className="p-1.5 border border-rose-100 text-rose-500 rounded-lg hover:bg-rose-50 transition"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create Coupon Modal */}
      {showCouponModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowCouponModal(false)} />
          <div className="bg-white rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800">
            <h3 className="font-extrabold text-slate-950 text-sm uppercase tracking-wider">Create New Promotion</h3>
            
            <form onSubmit={handleCreateCoupon} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Promo Code</label>
                <input
                  type="text"
                  required
                  placeholder="DELIGHT50"
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Discount Type</label>
                  <select
                    value={couponForm.discountType}
                    onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FLAT">Flat Rate (₹)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Value</label>
                  <input
                    type="number"
                    required
                    placeholder="50"
                    value={couponForm.discountValue}
                    onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Max Cap (₹)</label>
                  <input
                    type="number"
                    placeholder="Optional"
                    value={couponForm.maxDiscount}
                    onChange={(e) => setCouponForm({ ...couponForm, maxDiscount: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Min Order (₹)</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={couponForm.minOrderValue}
                    onChange={(e) => setCouponForm({ ...couponForm, minOrderValue: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Expiry Date</label>
                <input
                  type="date"
                  required
                  value={couponForm.expiryDate}
                  onChange={(e) => setCouponForm({ ...couponForm, expiryDate: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCouponModal(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md"
                >
                  Create Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Menu Form Modal */}
      {isMenuModalOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsMenuModalOpen(false)} />
          
          <div className="bg-white rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-2xl max-w-sm w-full relative z-10 space-y-4 animate-scale-up">
            <h3 className="font-extrabold text-slate-950 text-base">{editingItem ? 'Edit Menu Item' : 'Add New Dish'}</h3>

            <form onSubmit={handleMenuSubmit} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Dish Name</label>
                <input
                  type="text"
                  required
                  placeholder="Butter Chicken"
                  value={menuForm.name}
                  onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-lg p-2 text-xs focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Price (₹)</label>
                <input
                  type="number"
                  required
                  placeholder="250"
                  value={menuForm.price}
                  onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-lg p-2 text-xs focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Category</label>
                <select
                  required
                  value={menuForm.categoryId}
                  onChange={(e) => setMenuForm({ ...menuForm, categoryId: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-lg p-2 text-xs focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Description</label>
                <textarea
                  placeholder="Rich and aromatic gravy cooked in butter..."
                  rows={2}
                  value={menuForm.description}
                  onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#151C26] border border-slate-200 dark:border-[#293342] dark:border-[#293342] rounded-lg p-2 text-xs focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Dish Image</label>
                {menuForm.image && (
                  <SafeImage src={menuForm.image} className="w-16 h-16 rounded-xl object-cover mb-2 border border-slate-200 dark:border-[#293342]" fallbackType="food" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'menu')}
                  className="w-full text-[10px] text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[9px] file:font-black file:uppercase file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 transition"
                />
              </div>

              <div className="flex gap-4 py-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <input
                    type="checkbox"
                    checked={menuForm.isVeg}
                    onChange={(e) => setMenuForm({ ...menuForm, isVeg: e.target.checked })}
                    className="rounded border-slate-300 text-brand-500 focus:ring-brand-500"
                  />
                  <span>Veg Dish</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <input
                    type="checkbox"
                    checked={menuForm.isBestseller}
                    onChange={(e) => setMenuForm({ ...menuForm, isBestseller: e.target.checked })}
                    className="rounded border-slate-300 text-brand-500 focus:ring-brand-500"
                  />
                  <span>Bestseller Tag</span>
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMenuModalOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-2 rounded-full text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 rounded-full text-xs transition"
                >
                  Save Dish
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Real-time Order incoming Toast banner */}
      {currentToast && (
        <div className="fixed bottom-6 right-6 bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl p-6 max-w-sm w-full space-y-4 z-50 animate-scale-up">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-2.5">
              <span className="text-xl animate-bounce">🔔</span>
              <div>
                <h4 className="font-extrabold text-[10px] tracking-wider text-slate-400 uppercase">New Order Received</h4>
                <p className="font-black text-sm text-slate-100">{currentToast.orderId}</p>
              </div>
            </div>
            <button
              onClick={() => setCurrentToast(null)}
              className="text-slate-400 hover:text-white transition text-xs font-bold"
            >
              ✕
            </button>
          </div>

          <div className="bg-slate-900 rounded-xl p-3.5 border border-slate-800 text-xs text-slate-300 font-semibold space-y-2">
            <div className="flex justify-between border-b border-slate-800 pb-1.5 text-[10px] text-slate-500 uppercase">
              <span>Cust: {currentToast.customerName}</span>
              <span className="text-emerald-500 font-bold">PAID</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              {currentToast.items.map(i => `${i.name} x${i.quantity}`).join(', ')}
            </p>
          </div>

          <div className="flex justify-between items-center text-xs font-bold pt-1">
            <span className="text-slate-300 text-sm font-black">Total: ₹{currentToast.total}</span>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setCurrentToast(null);
                  setActiveSubTab('kanban');
                }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 py-1.5 rounded-full transition text-[10px] font-bold"
              >
                View
              </button>
              <button
                onClick={() => {
                  handleTransitionStatus(currentToast._id, 'PLACED');
                  setCurrentToast(null);
                }}
                className="bg-brand-500 hover:bg-brand-600 text-white px-3.5 py-1.5 rounded-full transition text-[10px] font-bold shadow-md shadow-brand-500/10"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
