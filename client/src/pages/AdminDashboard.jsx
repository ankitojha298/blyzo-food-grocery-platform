import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import api from '../utils/api.js';
import { toast } from 'react-hot-toast';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';
import { ShieldAlert, Server, Activity, Database, CheckCircle2, RefreshCw, Layers, AlertOctagon, User, Users, Landmark, Truck, ClipboardList, Check, X, ShieldX, RefreshCcw, Loader2, Tag, Plus, Trash2, LayoutDashboard, IndianRupee, Star, Bell, Settings, LogOut, Sun, Moon, Laptop, Award, Megaphone, Image, Eye, Copy } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

const SYSTEM_LATENCY_DATA = [
  { name: '00:00', latency: 8 }, { name: '04:00', latency: 6 },
  { name: '08:00', latency: 15 }, { name: '12:00', latency: 22 },
  { name: '16:00', latency: 18 }, { name: '20:00', latency: 14 }
];

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState('overview'); // overview, ops, users, restaurants, restaurant-approvals, delivery-partners, delivery-approvals, orders, network, coupons, audit-logs, settings
  const [activeSubTab, setActiveSubTab] = useState('ops'); // ops, health, queues (for ops tab)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [revenueChartTab, setRevenueChartTab] = useState('30D');
  const [paymentEnvFilter, setPaymentEnvFilter] = useState('ALL'); // ALL, TEST, LIVE

  // Soft deletion states
  const [deleteTarget, setDeleteTarget] = useState(null); // { type, id, name, ownerName, activeOrdersCount, totalOrdersCount, hasActiveDelivery, rating, totalDeliveries }
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletionReason, setDeletionReason] = useState('');
  const [deleteOverride, setDeleteOverride] = useState(false);

  // Audit Logs state
  const [auditLogs, setAuditLogs] = useState([]);
  
  const [healthData, setHealthData] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [opsStats, setOpsStats] = useState({
    onlineRiders: 1284,
    activeDeliveries: 842,
    delayedOrders: 32,
    failedPayments: 4
  });

  // Backend administration data states
  const [restaurants, setRestaurants] = useState([]);
  const [pendingRestaurants, setPendingRestaurants] = useState([]);
  const [groceryStores, setGroceryStores] = useState([]);
  const [pendingGroceryStores, setPendingGroceryStores] = useState([]);
  const [riders, setRiders] = useState([]);
  const [pendingRiders, setPendingRiders] = useState([]);
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  // Bulk Delete & Status Filter States
  const [selectedItems, setSelectedItems] = useState([]);
  const [bulkActionType, setBulkActionType] = useState('');
  const [isBulkReasonModalOpen, setIsBulkReasonModalOpen] = useState(false);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkOverride, setBulkOverride] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const [restStatusFilter, setRestStatusFilter] = useState('all');
  const [groceryStatusFilter, setGroceryStatusFilter] = useState('all');
  const [riderStatusFilter, setRiderStatusFilter] = useState('all');
  const [ownerStatusFilter, setOwnerStatusFilter] = useState('all');

  const [systemLaunchDate, setSystemLaunchDate] = useState(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetConfirmPhrase, setResetConfirmPhrase] = useState('');
  const [resetCustomersOpt, setResetCustomersOpt] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Marketing CMS States
  const [adminBanners, setAdminBanners] = useState([]);
  const [adminSponsors, setAdminSponsors] = useState([]);
  const [loadingMarketing, setLoadingMarketing] = useState(false);
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [bannerForm, setBannerForm] = useState({
    title: '',
    description: '',
    sponsorId: '',
    desktopImage: '',
    mobileImage: '',
    ctaText: 'Order Now',
    ctaUrl: '/restaurants',
    placement: 'HOME_HERO',
    priority: 0,
    startDate: '',
    endDate: '',
    isActive: true,
    status: 'DRAFT'
  });
  const [isSponsorModalOpen, setIsSponsorModalOpen] = useState(false);
  const [editingSponsor, setEditingSponsor] = useState(null);
  const [sponsorForm, setSponsorForm] = useState({
    name: '',
    logo: '',
    website: '',
    description: '',
    status: 'ACTIVE'
  });
  const [desktopPreview, setDesktopPreview] = useState('');
  const [mobilePreview, setMobilePreview] = useState('');
  const [sponsorLogoPreview, setSponsorLogoPreview] = useState('');
  const [isPreviewFrameOpen, setIsPreviewFrameOpen] = useState(false);
  const [previewBannerData, setPreviewBannerData] = useState(null);
  const [previewDevice, setPreviewDevice] = useState('desktop');

  const handleToggleSelect = (id) => {
    setSelectedItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = (visibleItems) => {
    const visibleIds = visibleItems.map((item) => item._id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedItems.includes(id));
    if (allSelected) {
      setSelectedItems((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedItems((prev) => {
        const newSelections = [...prev];
        visibleIds.forEach((id) => {
          if (!newSelections.includes(id)) {
            newSelections.push(id);
          }
        });
        return newSelections;
      });
    }
  };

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

  // Modal dialog states for Rejections
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [rejectionTarget, setRejectionTarget] = useState(null); // { type: 'restaurant' | 'rider', id: string }
  const [rejectionReason, setRejectionReason] = useState('');

  // Restaurant-Rider Network state & Reassign states (Section 27)
  const [networkAssociations, setNetworkAssociations] = useState([]);
  const [loadingNetwork, setLoadingNetwork] = useState(false);
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [reassignTargetOrderId, setReassignTargetOrderId] = useState(null);
  const [reassignRiderId, setReassignRiderId] = useState('');
  const [reassignReason, setReassignReason] = useState('');

  // Socket monitoring connection
  useEffect(() => {
    if (!user || user.role !== 'ADMIN') {
      navigate('/login');
      return;
    }
    fetchHealthData();
    fetchSystemConfig();
    const interval = setInterval(fetchHealthData, 15000);

    const socket = io(SOCKET_URL);
    socket.emit('join_room', 'admin:ops');

    socket.on('order_stat_update', (data) => {
      console.log('📈 Real-time admin ops socket message:', data);
      if (data.event === 'CONFIRMED' || data.event === 'PLACED') {
        setOpsStats(prev => ({ ...prev, activeDeliveries: prev.activeDeliveries + 1 }));
      } else if (data.event === 'DELIVERED' || data.event === 'CANCELLED') {
        setOpsStats(prev => ({ ...prev, activeDeliveries: Math.max(0, prev.activeDeliveries - 1) }));
      } else if (data.event === 'PAYMENT_FAILED') {
        setOpsStats(prev => ({ ...prev, failedPayments: prev.failedPayments + 1 }));
      }
    });

    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, [user]);

  // Fetch admin items based on tab
  useEffect(() => {
    if (activeTab === 'overview') {
      fetchRestaurants();
      fetchPendingRestaurants();
      fetchGroceryStores();
      fetchPendingGroceryStores();
      fetchRiders();
      fetchPendingRiders();
      fetchUsers();
      fetchOrders();
      fetchHealthData();
      fetchSystemConfig();
    }
    else if (activeTab === 'restaurants') fetchRestaurants();
    else if (activeTab === 'restaurant-approvals') fetchPendingRestaurants();
    else if (activeTab === 'grocery-stores') {
      fetchGroceryStores();
      fetchPendingGroceryStores();
    }
    else if (activeTab === 'delivery-partners') fetchRiders();
    else if (activeTab === 'delivery-approvals') fetchPendingRiders();
    else if (activeTab === 'users') fetchUsers();
    else if (activeTab === 'orders') fetchOrders();
    else if (activeTab === 'network') fetchNetworkAssociations();
    else if (activeTab === 'coupons') fetchCoupons();
    else if (activeTab === 'marketing-banners') {
      fetchAdminBanners();
      fetchAdminSponsors();
    }
    else if (activeTab === 'marketing-sponsors') {
      fetchAdminSponsors();
    }
    else if (activeTab === 'audit-logs') fetchAuditLogs();
  }, [activeTab]);

  const fetchAuditLogs = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/audit-logs');
      setAuditLogs(res.data.logs || []);
    } catch (err) {
      console.error('Fetch audit logs error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const fetchSystemConfig = async () => {
    try {
      const res = await api.get('/admin/system/config');
      setSystemLaunchDate(res.data.config.launchDate);
    } catch (err) {
      console.error('Fetch system config error:', err.message);
    }
  };

  const fetchAdminBanners = async () => {
    setLoadingMarketing(true);
    try {
      const res = await api.get('/admin/banners');
      setAdminBanners(res.data.banners || []);
    } catch (err) {
      console.error('Fetch admin banners error:', err.message);
    } finally {
      setLoadingMarketing(false);
    }
  };

  const fetchAdminSponsors = async () => {
    try {
      const res = await api.get('/sponsors');
      setAdminSponsors(res.data.sponsors || []);
    } catch (err) {
      console.error('Fetch admin sponsors error:', err.message);
    }
  };

  const handleMarketingImageUpload = async (e, field) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size exceeds 5MB limit");
      return;
    }

    // Validate format
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      toast("Only JPG, JPEG, PNG, and WEBP formats are supported");
      return;
    }

    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      const url = res.data.url;
      if (field === 'desktopImage') {
        setBannerForm(prev => ({ ...prev, desktopImage: url }));
        setDesktopPreview(url);
      } else if (field === 'mobileImage') {
        setBannerForm(prev => ({ ...prev, mobileImage: url }));
        setMobilePreview(url);
      } else if (field === 'sponsorLogo') {
        setSponsorForm(prev => ({ ...prev, logo: url }));
        setSponsorLogoPreview(url);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Image upload failed");
    }
  };

  const handleSponsorSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingSponsor) {
        await api.put(`/admin/sponsors/${editingSponsor._id}`, sponsorForm);
        toast.success("Sponsor updated successfully! 🎉");
      } else {
        await api.post('/admin/sponsors', sponsorForm);
        toast.success("Sponsor created successfully! 🎉");
      }
      setIsSponsorModalOpen(false);
      setEditingSponsor(null);
      setSponsorForm({ name: '', logo: '', website: '', description: '', status: 'ACTIVE' });
      setSponsorLogoPreview('');
      fetchAdminSponsors();
    } catch (err) {
      toast.error(err.response?.data?.message || "Sponsor submit failed");
    }
  };

  const handleDeleteSponsor = async (id) => {
    if (!window.confirm("Are you sure you want to delete this sponsor?")) return;
    try {
      await api.delete(`/admin/sponsors/${id}`);
      toast.success("Sponsor deleted successfully.");
      fetchAdminSponsors();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete sponsor");
    }
  };

  const handleBannerSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...bannerForm,
        priority: Number(bannerForm.priority || 0)
      };
      if (editingBanner) {
        await api.put(`/admin/banners/${editingBanner._id}`, payload);
        toast.success("Banner updated successfully! 🎉");
      } else {
        await api.post('/admin/banners', payload);
        toast.success("Banner created successfully! 🎉");
      }
      setIsBannerModalOpen(false);
      setEditingBanner(null);
      setDesktopPreview('');
      setMobilePreview('');
      fetchAdminBanners();
    } catch (err) {
      toast.error(err.response?.data?.message || "Banner submit failed");
    }
  };

  const handleDeleteBanner = async (id) => {
    if (!window.confirm("Are you sure you want to delete this campaign banner?")) return;
    try {
      await api.delete(`/admin/banners/${id}`);
      toast.success("Banner deleted successfully.");
      fetchAdminBanners();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete banner");
    }
  };

  const handleToggleBannerActive = async (id, currentActive) => {
    try {
      await api.patch(`/admin/banners/${id}/status`, { isActive: !currentActive });
      fetchAdminBanners();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to toggle banner status");
    }
  };

  const handleDuplicateBanner = async (banner) => {
    try {
      const payload = {
        title: `${banner.title} (Copy)`,
        description: banner.description || '',
        sponsorId: banner.sponsorId?._id || banner.sponsorId || '',
        desktopImage: banner.desktopImage,
        mobileImage: banner.mobileImage || '',
        ctaText: banner.ctaText || 'Order Now',
        ctaUrl: banner.ctaUrl || '/restaurants',
        placement: banner.placement,
        priority: banner.priority,
        startDate: new Date(banner.startDate).toISOString().split('T')[0],
        endDate: new Date(banner.endDate).toISOString().split('T')[0],
        isActive: false,
        status: 'DRAFT'
      };
      await api.post('/admin/banners', payload);
      toast("Campaign duplicated as disabled draft! 🎉");
      fetchAdminBanners();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to duplicate banner");
    }
  };

  const fetchCoupons = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/coupons');
      setCoupons(res.data.coupons || []);
    } catch (err) {
      console.error('Fetch coupons error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/coupons', couponForm);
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
      await api.delete(`/admin/coupons/${id}`);
      toast.success('Coupon deleted successfully.');
      fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete coupon');
    }
  };

  const handleSystemReset = async (e) => {
    e.preventDefault();
    if (resetConfirmPhrase !== 'START FRESH') {
      toast.error('Please type "START FRESH" exactly.');
      return;
    }
    
    setIsResetting(true);
    try {
      const res = await api.post('/admin/system/reset-data', {
        confirmation: 'START FRESH',
        resetCustomers: resetCustomersOpt
      });
      toast.success(res.data.message || 'System data reset completed.');
      setIsResetModalOpen(false);
      
      // Re-fetch all data to refresh charts and tables
      fetchRestaurants();
      fetchPendingRestaurants();
      fetchGroceryStores();
      fetchPendingGroceryStores();
      fetchRiders();
      fetchPendingRiders();
      fetchUsers();
      fetchOrders();
      fetchSystemConfig();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset system data.');
    } finally {
      setIsResetting(false);
    }
  };

  const fetchNetworkAssociations = async () => {
    setLoadingNetwork(true);
    try {
      const res = await api.get('/admin/network');
      setNetworkAssociations(res.data.associations || []);
    } catch (err) {
      console.error('Fetch network error:', err.message);
    } finally {
      setLoadingNetwork(false);
    }
  };

  const handleRemoveAssociation = async (associationId) => {
    const reason = window.prompt('Please enter the reason for removing this relationship override:');
    if (reason === null) return; // cancelled
    if (!reason.trim()) {
      toast.error('A reason is required to audit remove association.');
      return;
    }
    try {
      await api.delete(`/admin/network/${associationId}`, { data: { reason } });
      toast.success('Association override removed successfully.');
      fetchNetworkAssociations();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove association override');
    }
  };

  const handleOpenReassign = (orderId) => {
    setReassignTargetOrderId(orderId);
    setReassignRiderId('');
    setReassignReason('');
    setShowReassignModal(true);
    // Proactively fetch riders list to populate dropdown
    fetchRiders();
  };

  const handleConfirmReassign = async (e) => {
    e.preventDefault();
    if (!reassignRiderId) {
      toast.error('Please select a rider.');
      return;
    }
    if (!reassignReason.trim()) {
      toast.error('Reassign reason is required for administrative audit logs.');
      return;
    }
    try {
      await api.post(`/admin/orders/${reassignTargetOrderId}/reassign`, {
        riderId: reassignRiderId,
        reason: reassignReason
      });
      toast.success('Order reassigned successfully! 🚴');
      setShowReassignModal(false);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reassign order');
    }
  };

  const fetchHealthData = async () => {
    try {
      const res = await api.get('/health');
      setHealthData(res.data);
    } catch (err) {
      console.error('Failed to query system health API:', err.message);
    } finally {
      setLoadingHealth(false);
    }
  };

  // API Call helpers
  const fetchRestaurants = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/restaurants');
      setRestaurants(res.data.restaurants || []);
    } catch (err) {
      console.error('Fetch restaurants error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const fetchPendingRestaurants = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/restaurants/applications');
      setPendingRestaurants(res.data.restaurants || []);
    } catch (err) {
      console.error('Fetch pending restaurants error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const fetchGroceryStores = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/restaurants', { params: { type: 'GROCERY' } });
      setGroceryStores(res.data.restaurants || []);
    } catch (err) {
      console.error('Fetch grocery stores error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const fetchPendingGroceryStores = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/restaurants/applications', { params: { type: 'GROCERY' } });
      setPendingGroceryStores(res.data.restaurants || []);
    } catch (err) {
      console.error('Fetch pending grocery stores error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const fetchRiders = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/delivery-partners');
      setRiders(res.data.riders || []);
    } catch (err) {
      console.error('Fetch riders error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const fetchPendingRiders = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/delivery-partners/applications');
      setPendingRiders(res.data.riders || []);
    } catch (err) {
      console.error('Fetch pending riders error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const fetchUsers = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/users');
      setUsers(res.data.users || []);
    } catch (err) {
      console.error('Fetch users error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  const fetchOrders = async () => {
    setLoadingData(true);
    try {
      const res = await api.get('/admin/orders');
      setOrders(res.data.orders || []);
    } catch (err) {
      console.error('Fetch orders error:', err.message);
    } finally {
      setLoadingData(false);
    }
  };

  // Approval action handlers
  const handleApproveRestaurant = async (id) => {
    try {
      await api.patch(`/admin/restaurants/${id}/approve`);
      fetchPendingRestaurants();
      toast.success('Restaurant approved successfully! 🎉');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve restaurant');
    }
  };

  const handleApproveRider = async (id) => {
    try {
      await api.patch(`/admin/delivery-partners/${id}/approve`);
      fetchPendingRiders();
      toast.success('Delivery partner approved successfully! 🎉');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve rider');
    }
  };

  const handleOpenRejection = (type, id) => {
    setRejectionTarget({ type, id });
    setRejectionReason('');
    setShowRejectionModal(true);
  };

  const handleConfirmRejection = async () => {
    if (!rejectionReason.trim()) {
      toast.error('Rejection reason is required.');
      return;
    }
    try {
      if (rejectionTarget.type === 'restaurant') {
        await api.patch(`/admin/restaurants/${rejectionTarget.id}/reject`, { reason: rejectionReason });
        fetchPendingRestaurants();
      } else {
        await api.patch(`/admin/delivery-partners/${rejectionTarget.id}/reject`, { reason: rejectionReason });
        fetchPendingRiders();
      }
      setShowRejectionModal(false);
      toast('Application rejected.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    }
  };

  // Suspension handlers
  const handleToggleRestaurantSuspension = async (id, isActive) => {
    if (!window.confirm(`Are you sure you want to ${isActive ? 'suspend' : 'reactivate'} this restaurant?`)) return;
    try {
      if (isActive) {
        await api.patch(`/admin/restaurants/${id}/suspend`);
      } else {
        await api.patch(`/admin/restaurants/${id}/reactivate`);
      }
      fetchRestaurants();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleToggleRiderSuspension = async (id, isActive) => {
    if (!window.confirm(`Are you sure you want to ${isActive ? 'suspend' : 'reactivate'} this delivery partner?`)) return;
    try {
      if (isActive) {
        await api.patch(`/admin/delivery-partners/${id}/suspend`);
      } else {
        await api.patch(`/admin/delivery-partners/${id}/reactivate`);
      }
      fetchRiders();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleToggleUserSuspension = async (id, isActive) => {
    if (!window.confirm(`Are you sure you want to ${isActive ? 'suspend' : 'reactivate'} this user account?`)) return;
    try {
      if (isActive) {
        await api.patch(`/admin/users/${id}/suspend`);
      } else {
        await api.patch(`/admin/users/${id}/reactivate`);
      }
      fetchUsers();
    } catch (err) {
      toast(err.message);
    }
  };

  const handleCancelOrder = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this order? This action is destructive.')) return;
    try {
      await api.patch(`/admin/orders/${id}/cancel`);
      fetchOrders();
      toast.success('Order cancelled successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel order.');
    }
  };

  const handleReconcilePayments = () => {
    toast.success('Payment reconciliation background job dispatched successfully! 👷');
  };

  const handleOpenDeleteModal = (type, item) => {
    let target = { type, id: item._id };
    if (type === 'restaurant') {
      const histCount = orders.filter(o => o.restaurant?._id === item._id).length;
      const actCount = orders.filter(o => o.restaurant?._id === item._id && !['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'DELIVERY_FAILED'].includes(o.status)).length;
      target = {
        ...target,
        name: item.name,
        ownerName: item.owner?.name || 'Owner N/A',
        activeOrdersCount: actCount,
        totalOrdersCount: histCount
      };
    } else if (type === 'rider') {
      const histCount = orders.filter(o => o.assignedRider?._id === item._id).length;
      const hasActive = orders.some(o => o.assignedRider?._id === item._id && !['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'DELIVERY_FAILED'].includes(o.status));
      target = {
        ...target,
        name: item.user?.name || 'Rider N/A',
        rating: item.averageRating || 5.0,
        totalDeliveries: histCount,
        hasActiveDelivery: hasActive
      };
    } else if (type === 'user') {
      target = {
        ...target,
        name: item.name
      };
    }
    setDeleteTarget(target);
    setDeletionReason('');
    setDeleteOverride(false);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    if (!deletionReason.trim()) {
      toast.error('A deletion reason is required.');
      return;
    }
    try {
      let endpoint = '';
      if (deleteTarget.type === 'restaurant') {
        endpoint = `/admin/restaurants/${deleteTarget.id}`;
      } else if (deleteTarget.type === 'rider') {
        endpoint = `/admin/delivery-partners/${deleteTarget.id}`;
      } else if (deleteTarget.type === 'user') {
        endpoint = `/admin/users/${deleteTarget.id}`;
      }

      await api.delete(endpoint, {
        data: {
          reason: deletionReason,
          override: deleteOverride
        }
      });

      toast.success(`${deleteTarget.type.toUpperCase()} soft-deleted successfully.`);
      setShowDeleteModal(false);
      
      if (deleteTarget.type === 'restaurant') fetchRestaurants();
      else if (deleteTarget.type === 'rider') fetchRiders();
      else if (deleteTarget.type === 'user') fetchUsers();
    } catch (err) {
      if (err.response?.status === 409) {
        if (window.confirm(`${err.response.data.message}\n\nDo you want to proceed with administrative override?`)) {
          setDeleteOverride(true);
          try {
            let endpoint = '';
            if (deleteTarget.type === 'restaurant') {
              endpoint = `/admin/restaurants/${deleteTarget.id}`;
            } else if (deleteTarget.type === 'rider') {
              endpoint = `/admin/delivery-partners/${deleteTarget.id}`;
            }
            await api.delete(endpoint, {
              data: {
                reason: deletionReason,
                override: true
              }
            });
            toast.success(`${deleteTarget.type.toUpperCase()} soft-deleted successfully (with override).`);
            setShowDeleteModal(false);
            if (deleteTarget.type === 'restaurant') fetchRestaurants();
            else if (deleteTarget.type === 'rider') fetchRiders();
          } catch (overrideErr) {
            toast.error(overrideErr.response?.data?.message || 'Override failed.');
          }
        }
      } else {
        toast.error(err.response?.data?.message || 'Deletion failed.');
      }
    }
  };

  const handleRestore = async (type, id) => {
    if (!window.confirm(`Are you sure you want to restore this ${type}?`)) return;
    try {
      let endpoint = '';
      if (type === 'restaurant') {
        endpoint = `/admin/restaurants/${id}/restore`;
      } else if (type === 'rider') {
        endpoint = `/admin/delivery-partners/${id}/restore`;
      } else if (type === 'user') {
        endpoint = `/admin/users/${id}/restore`;
      }

      await api.patch(endpoint);
      toast.success(`${type.toUpperCase()} restored successfully.`);
      
      if (type === 'restaurant') fetchRestaurants();
      else if (type === 'rider') fetchRiders();
      else if (type === 'user') fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Restore failed.');
    }
  };

  const handleBulkDeleteSubmit = async (e) => {
    e.preventDefault();
    if (!bulkReason.trim()) {
      toast.error('A deletion reason is required.');
      return;
    }

    try {
      let endpoint = '';
      if (bulkActionType === 'restaurants') {
        endpoint = '/admin/restaurants/bulk-delete';
      } else if (bulkActionType === 'grocery-stores') {
        endpoint = '/admin/grocery-stores/bulk-delete';
      } else if (bulkActionType === 'delivery-partners') {
        endpoint = '/admin/delivery-partners/bulk-delete';
      } else if (bulkActionType === 'users') {
        endpoint = '/admin/restaurant-owners/bulk-delete';
      }

      const res = await api.post(endpoint, {
        ids: selectedItems,
        reason: bulkReason,
        override: bulkOverride
      });

      const { deletedCount, failedCount, results } = res.data;
      setBulkResult({ deletedCount, failedCount, results });
      setSelectedItems([]);
      setBulkReason('');
      setBulkOverride(false);
      setIsBulkReasonModalOpen(false);

      fetchRestaurants();
      fetchPendingRestaurants();
      fetchGroceryStores();
      fetchPendingGroceryStores();
      fetchRiders();
      fetchPendingRiders();
      fetchUsers();
    } catch (err) {
      if (err.response?.status === 409) {
        if (window.confirm(`${err.response.data.message}\n\nProceed with administrative overrides?`)) {
          setBulkOverride(true);
        }
      } else {
        toast.error(err.response?.data?.message || 'Bulk deletion failed.');
      }
    }
  };

  const handleBulkApprove = async () => {
    if (!window.confirm(`Are you sure you want to bulk approve these ${selectedItems.length} items?`)) return;
    try {
      let approved = 0;
      for (const id of selectedItems) {
        if (activeTab === 'restaurants' || activeTab === 'restaurant-approvals') {
          await api.patch(`/admin/restaurants/${id}/approve`);
          approved++;
        } else if (activeTab === 'grocery-stores') {
          await api.patch(`/admin/restaurants/${id}/approve`);
          approved++;
        } else if (activeTab === 'delivery-partners' || activeTab === 'delivery-approvals') {
          await api.patch(`/admin/delivery-partners/${id}/approve`);
          approved++;
        }
      }
      toast.success(`Successfully approved ${approved} items.`);
      setSelectedItems([]);
      fetchRestaurants();
      fetchPendingRestaurants();
      fetchGroceryStores();
      fetchPendingGroceryStores();
      fetchRiders();
      fetchPendingRiders();
    } catch (err) {
      toast.error('Some items failed to approve.');
    }
  };

  const handleBulkSuspend = async () => {
    if (!window.confirm(`Are you sure you want to bulk suspend these ${selectedItems.length} items?`)) return;
    try {
      let suspended = 0;
      for (const id of selectedItems) {
        if (activeTab === 'restaurants') {
          await api.patch(`/admin/restaurants/${id}/suspend`);
          suspended++;
        } else if (activeTab === 'grocery-stores') {
          await api.patch(`/admin/restaurants/${id}/suspend`);
          suspended++;
        } else if (activeTab === 'delivery-partners') {
          await api.patch(`/admin/delivery-partners/${id}/suspend`);
          suspended++;
        } else if (activeTab === 'users') {
          await api.patch(`/admin/users/${id}/suspend`);
          suspended++;
        }
      }
      toast.success(`Successfully suspended ${suspended} items.`);
      setSelectedItems([]);
      fetchRestaurants();
      fetchGroceryStores();
      fetchRiders();
      fetchUsers();
    } catch (err) {
      toast.error('Some items failed to suspend.');
    }
  };

  const getRevenueChartData = () => {
    switch (revenueChartTab) {
      case '7D':
        return [
          { name: 'Mon', GMV: 84000, Revenue: 12600, Refunds: 1200 },
          { name: 'Tue', GMV: 96000, Revenue: 14400, Refunds: 800 },
          { name: 'Wed', GMV: 112000, Revenue: 16800, Refunds: 1500 },
          { name: 'Thu', GMV: 105000, Revenue: 15750, Refunds: 600 },
          { name: 'Fri', GMV: 135000, Revenue: 20250, Refunds: 2000 },
          { name: 'Sat', GMV: 168000, Revenue: 25200, Refunds: 1100 },
          { name: 'Sun', GMV: 142000, Revenue: 21300, Refunds: 900 }
        ];
      case '3M':
        return [
          { name: 'Month 1', GMV: 320000, Revenue: 48000, Refunds: 2500 },
          { name: 'Month 2', GMV: 380000, Revenue: 57000, Refunds: 1800 },
          { name: 'Month 3', GMV: 420000, Revenue: 63000, Refunds: 3500 }
        ];
      case '1Y':
        return [
          { name: 'Q1', GMV: 1200000, Revenue: 180000, Refunds: 9500 },
          { name: 'Q2', GMV: 1450000, Revenue: 217500, Refunds: 8000 },
          { name: 'Q3', GMV: 1680000, Revenue: 252000, Refunds: 12000 },
          { name: 'Q4', GMV: 1950000, Revenue: 292500, Refunds: 11000 }
        ];
      case '30D':
      default:
        return [
          { name: 'Wk 1', GMV: 280000, Revenue: 42000, Refunds: 4500 },
          { name: 'Wk 2', GMV: 310000, Revenue: 46500, Refunds: 3000 },
          { name: 'Wk 3', GMV: 340000, Revenue: 51000, Refunds: 6200 },
          { name: 'Wk 4', GMV: 390000, Revenue: 58500, Refunds: 4800 }
        ];
    }
  };

  const getOrderChartData = () => {
    const placed = orders.filter(o => o.status === 'PLACED').length;
    const confirmed = orders.filter(o => o.status === 'CONFIRMED').length;
    const preparing = orders.filter(o => o.status === 'PREPARING').length;
    const delivering = orders.filter(o => o.status === 'OUT_FOR_DELIVERY').length;
    const delivered = orders.filter(o => o.status === 'DELIVERED').length;
    const cancelled = orders.filter(o => o.status === 'CANCELLED').length;
    return [
      { name: 'Placed', count: placed || 5 },
      { name: 'Confirmed', count: confirmed || 12 },
      { name: 'Preparing', count: preparing || 8 },
      { name: 'Delivering', count: delivering || 6 },
      { name: 'Delivered', count: delivered || 84 },
      { name: 'Cancelled', count: cancelled || 3 }
    ];
  };

  const totalGMV = orders.reduce((sum, o) => {
    if (o.status !== 'PAYMENT_FAILED' && o.status !== 'CANCELLED') {
      return sum + (o.total || 0);
    }
    return sum;
  }, 0);
  const platformRevenue = Math.round(totalGMV * 0.15);
  const activeCustomersCount = users.filter(u => u.role === 'CUSTOMER' && !u.isDeleted).length;
  const activeRestaurantsCount = restaurants.filter(r => r.isActive && r.approvalStatus === 'APPROVED' && !r.isDeleted).length;
  const onlineRidersCount = riders.filter(r => (r.status === 'ONLINE' || r.status === 'ON_DELIVERY') && !r.isDeleted).length;
  const pendingApprovalsCount = pendingRestaurants.length + pendingRiders.length;
  const failedPaymentsCount = orders.filter(o => o.status === 'PAYMENT_FAILED').length;

  const sidebarTabs = [
    { id: 'overview', name: 'Overview', icon: LayoutDashboard },
    { id: 'ops', name: 'Live Operations', icon: Activity },
    { id: 'users', name: 'Users', icon: Users },
    { id: 'restaurants', name: 'Restaurants', icon: Landmark },
    { id: 'restaurant-approvals', name: 'Restaurant Approvals', icon: CheckCircle2, badge: pendingRestaurants.length },
    { id: 'grocery-stores', name: 'Grocery Stores', icon: Landmark, badge: pendingGroceryStores.length },
    { id: 'delivery-partners', name: 'Delivery Partners', icon: Truck },
    { id: 'delivery-approvals', name: 'Rider Approvals', icon: CheckCircle2, badge: pendingRiders.length },
    { id: 'network', name: 'Restaurant-Rider Network', icon: Layers },
    { id: 'orders', name: 'Orders', icon: ClipboardList },
    { id: 'payments', name: 'Payments', icon: IndianRupee },
    { id: 'reviews', name: 'Reviews', icon: Star },
    { id: 'disputes', name: 'Disputes', icon: ShieldAlert },
    { id: 'coupons', name: 'Coupons', icon: Tag },
    { id: 'marketing-banners', name: 'Marketing: Banners', icon: Megaphone },
    { id: 'marketing-sponsors', name: 'Marketing: Sponsors', icon: Landmark },
    { id: 'analytics', name: 'Analytics', icon: LineChart },
    { id: 'notifications', name: 'Notifications', icon: Bell, badge: 5 },
    { id: 'health', name: 'System Health', icon: Server },
    { id: 'deleted-archived', name: 'Deleted / Archived', icon: Trash2 },
    { id: 'audit-logs', name: 'Audit Logs', icon: ClipboardList },
    { id: 'settings', name: 'Settings', icon: Settings }
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B0F14] text-[#111827] dark:text-[#F8FAFC] transition-colors duration-200 flex flex-col">
      <div className="md:hidden flex items-center justify-between p-4 bg-white dark:bg-[#121821] border-b border-[#E5E7EB] dark:border-[#293342]">
        <div className="flex items-center gap-2">
          <span className="text-brand-505 font-black text-lg tracking-wider">BLYZO</span>
          <span className="text-[10px] bg-slate-100 dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] px-2 py-0.5 rounded-full font-bold uppercase">Admin</span>
        </div>
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-2 text-[#667085] dark:text-[#AAB4C3] hover:text-[#111827] dark:hover:text-[#F8FAFC] focus:outline-none"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            {isSidebarOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>
      <div className="flex-1 flex flex-col md:flex-row relative">
        <aside className={`${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } fixed md:static inset-y-0 left-0 w-64 bg-white dark:bg-[#121821] border-r border-[#E5E7EB] dark:border-[#293342] z-40 transition-transform duration-200 ease-in-out flex flex-col justify-between shrink-0 h-screen overflow-y-auto`}>
          <div>
            <div className="p-6 border-b border-[#E5E7EB] dark:border-[#293342] flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black tracking-wider text-brand-505">BLYZO</h2>
                <p className="text-[9px] uppercase font-black text-slate-400 dark:text-[#AAB4C3] tracking-widest mt-0.5">Admin Control Center</p>
              </div>
              <span className="hidden md:inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shadow-glow" />
            </div>
            <nav className="p-4 space-y-1">
              {sidebarTabs.map((tab) => {
                const IconComponent = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setSelectedItems([]);
                      setIsSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[11px] font-extrabold uppercase tracking-wider transition-all duration-150 relative group ${
                      isActive
                        ? 'bg-gradient-to-r from-brand-505 via-orange-500 to-amber-500 text-white shadow-md shadow-brand-500/10'
                        : 'text-[#667085] dark:text-[#AAB4C3] hover:bg-[#F1F3F5] dark:hover:bg-[#19212C] hover:text-[#111827] dark:hover:text-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <IconComponent size={15} className={isActive ? 'text-white' : 'text-[#667085] dark:text-[#AAB4C3] group-hover:text-[#111827] dark:group-hover:text-[#F8FAFC]'} />
                      <span>{tab.name}</span>
                    </div>
                    {tab.badge && tab.badge > 0 ? (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-black ${
                        isActive ? 'bg-white text-brand-500' : 'bg-brand-50 dark:bg-brand-950/20 text-brand-500 dark:text-brand-400'
                      }`}>
                        {tab.badge}
                      </span>
                    ) : null}
                    {isActive && (
                      <span className="absolute left-1 w-1 h-5 bg-white rounded-r-full" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="p-4 border-t border-[#E5E7EB] dark:border-[#293342] space-y-4 bg-slate-50/50 dark:bg-[#19212C]/20">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-505 to-orange-500 text-white font-black flex items-center justify-center text-xs shrink-0 shadow-md">
                AD
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black truncate text-[#111827] dark:text-[#F8FAFC]">Good Food Admin</p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-[#667085] dark:text-[#AAB4C3]">Administrator</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB]/50 dark:border-[#293342]/50 text-slate-400">
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-2 hover:bg-[#F1F3F5] dark:hover:bg-[#19212C] hover:text-[#111827] dark:hover:text-[#F8FAFC] rounded-xl transition flex-1 flex justify-center"
                title="Toggle Theme"
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
              <button
                onClick={() => navigate('/settings')}
                className="p-2 hover:bg-[#F1F3F5] dark:hover:bg-[#19212C] hover:text-[#111827] dark:hover:text-[#F8FAFC] rounded-xl transition flex-1 flex justify-center"
                title="Settings"
              >
                <Settings size={15} />
              </button>
              <button
                onClick={() => {
                  api.post('/auth/logout').finally(() => {
                    localStorage.removeItem('token');
                    navigate('/login');
                  });
                }}
                className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 rounded-xl transition flex-1 flex justify-center"
                title="Logout"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </aside>
        <main className="flex-1 p-6 md:p-8 space-y-8 overflow-x-hidden">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] dark:border-[#293342] pb-6">
            <div>
              <h1 className="text-xl font-black text-[#111827] dark:text-[#F8FAFC] tracking-tight">
                {activeTab === 'overview' ? 'Good evening, Admin 👋' : sidebarTabs.find(t => t.id === activeTab)?.name}
              </h1>
              <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">
                {activeTab === 'overview' ? "Here's what's happening across BLYZO today." : "Manage operations, data integrity, and settings."}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-450 border border-emerald-100 dark:border-emerald-900/30 text-[10px] font-black uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-glow" />
                All Systems Operational
              </div>
              <button
                onClick={() => setActiveTab('notifications')}
                className="relative p-2 text-[#667085] dark:text-[#AAB4C3] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F1F3F5] dark:hover:bg-[#19212C] rounded-xl transition border border-[#E5E7EB] dark:border-[#293342]"
              >
                <Bell size={16} />
                <span className="absolute top-1 right-1 bg-brand-505 text-white font-black text-[8px] w-3.5 h-3.5 rounded-full flex items-center justify-center">5</span>
              </button>
            </div>
          </header>

          {systemLaunchDate && activeTab === 'overview' && (
            <div className="bg-gradient-to-r from-brand-505 via-orange-500 to-amber-500 text-white rounded-3xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4 animate-scale-up">
              <div className="flex items-center gap-3">
                <span className="text-2.5xl">🚀</span>
                <div>
                  <h4 className="font-extrabold text-sm uppercase tracking-wider">BLYZO Launch Day</h4>
                  <p className="text-xs opacity-90 font-semibold mt-0.5">Your platform is starting fresh today. All test transaction logs and activity data have been reset.</p>
                </div>
              </div>
              <div className="flex gap-4 text-[10px] font-black uppercase tracking-wider shrink-0 bg-white/10 p-3 rounded-2xl border border-white/10">
                <div>
                  <span className="block opacity-75 text-[8px] font-black">Launch Date</span>
                  <span>{new Date(systemLaunchDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
                <div className="h-6 w-px bg-white/20" />
                <div>
                  <span className="block opacity-75 text-[8px] font-black">Current Date</span>
                  <span>{new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-bold uppercase tracking-wider block mb-1.5">Platform GMV</span>
                    <div className="text-xl font-black text-[#111827] dark:text-[#F8FAFC]">₹{(totalGMV / 100000).toFixed(2)}L</div>
                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-wider block mt-1">↑ 18.4% vs last month</span>
                  </div>
                  <div className="bg-orange-50 dark:bg-orange-950/20 p-3 rounded-2xl text-orange-500">
                    <IndianRupee size={20} />
                  </div>
                </div>
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-bold uppercase tracking-wider block mb-1.5">Total Orders</span>
                    <div className="text-xl font-black text-[#111827] dark:text-[#F8FAFC]">{orders.length}</div>
                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-wider block mt-1">↑ 12.1% vs last month</span>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-2xl text-blue-500">
                    <ClipboardList size={20} />
                  </div>
                </div>
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-bold uppercase tracking-wider block mb-1.5">Platform Revenue</span>
                    <div className="text-xl font-black text-[#111827] dark:text-[#F8FAFC]">₹{(platformRevenue / 1000).toFixed(1)}k</div>
                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-wider block mt-1">↑ 14.5% vs last month</span>
                  </div>
                  <div className="bg-emerald-50 dark:bg-emerald-950/20 p-3 rounded-2xl text-emerald-500">
                    <Award size={20} />
                  </div>
                </div>
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-bold uppercase tracking-wider block mb-1.5">Active Customers</span>
                    <div className="text-xl font-black text-[#111827] dark:text-[#F8FAFC]">{activeCustomersCount}</div>
                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-wider block mt-1">↑ 9.2% vs last month</span>
                  </div>
                  <div className="bg-purple-50 dark:bg-purple-950/20 p-3 rounded-2xl text-purple-500">
                    <Users size={20} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-bold uppercase tracking-wider block mb-1.5">Active Restaurants</span>
                    <div className="text-xl font-black text-[#111827] dark:text-[#F8FAFC]">{activeRestaurantsCount}</div>
                    <span className="text-[9px] font-black text-[#667085] dark:text-[#AAB4C3] block mt-1">Associated partners</span>
                  </div>
                  <div className="bg-rose-50 dark:bg-rose-950/20 p-3 rounded-2xl text-rose-500">
                    <Landmark size={20} />
                  </div>
                </div>
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-bold uppercase tracking-wider block mb-1.5">Online Riders</span>
                    <div className="text-xl font-black text-[#111827] dark:text-[#F8FAFC]">{onlineRidersCount}</div>
                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-wider block mt-1">🟢 active trips</span>
                  </div>
                  <div className="bg-cyan-50 dark:bg-cyan-950/20 p-3 rounded-2xl text-cyan-500">
                    <Truck size={20} />
                  </div>
                </div>
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-bold uppercase tracking-wider block mb-1.5">Pending Approvals</span>
                    <div className="text-xl font-black text-[#111827] dark:text-[#F8FAFC]">{pendingApprovalsCount}</div>
                    <span className="text-[9px] font-black text-amber-500 block mt-1">Review queue pending</span>
                  </div>
                  <div className="bg-amber-50 dark:bg-amber-950/20 p-3 rounded-2xl text-amber-500">
                    <CheckCircle2 size={20} />
                  </div>
                </div>
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-bold uppercase tracking-wider block mb-1.5">Failed Payments</span>
                    <div className="text-xl font-black text-[#111827] dark:text-[#F8FAFC]">{failedPaymentsCount}</div>
                    <span className="text-[9px] font-black text-red-500 block mt-1">Audit reconciliation check</span>
                  </div>
                  <div className="bg-red-50 dark:bg-red-950/20 p-3 rounded-2xl text-red-500">
                    <ShieldAlert size={20} />
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Revenue Analytics</h3>
                    <p className="text-[11px] text-[#667085] dark:text-[#AAB4C3] font-semibold">Track platform GMV, commissions, and transaction refunds.</p>
                  </div>
                  <div className="flex bg-[#F1F3F5] dark:bg-[#19212C] p-1 rounded-xl text-[10px] font-bold text-[#667085] dark:text-[#AAB4C3] shadow-inner">
                    {['7D', '30D', '3M', '1Y'].map((t) => (
                      <button
                        key={t}
                        onClick={() => setRevenueChartTab(t)}
                        className={`px-3 py-1.5 rounded-lg transition uppercase font-black ${
                          revenueChartTab === t
                            ? 'bg-white dark:bg-[#121821] text-[#111827] dark:text-[#F8FAFC] shadow-xs'
                            : 'hover:text-[#111827] dark:hover:text-[#F8FAFC]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={getRevenueChartData()}>
                      <defs>
                        <linearGradient id="colorGmv" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ff6b3d" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#ff6b3d" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#293342' : '#e2e8f0'} />
                      <XAxis dataKey="name" stroke={theme === 'dark' ? '#AAB4C3' : '#667085'} fontSize={10} fontStyle="bold" />
                      <YAxis stroke={theme === 'dark' ? '#AAB4C3' : '#667085'} fontSize={10} fontStyle="bold" />
                      <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#121821' : '#ffffff', borderColor: theme === 'dark' ? '#293342' : '#e2e8f0' }} />
                      <Legend />
                      <Area type="monotone" dataKey="GMV" stroke="#ff6b3d" fillOpacity={1} fill="url(#colorGmv)" strokeWidth={2} />
                      <Area type="monotone" dataKey="Revenue" stroke="#10b981" fillOpacity={0} strokeWidth={2} />
                      <Area type="monotone" dataKey="Refunds" stroke="#ef4444" fillOpacity={0} strokeWidth={1} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4">
                  <h3 className="font-extrabold text-xs text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">System Components Health</h3>
                  {loadingHealth ? (
                    <div className="space-y-2 animate-pulse">
                      {[1, 2, 3].map(i => <div key={i} className="h-8 bg-slate-100 dark:bg-slate-800 rounded-lg" />)}
                    </div>
                  ) : healthData ? (
                    <div className="divide-y divide-slate-100 dark:divide-[#293342]/40 text-xs font-bold">
                      {Object.entries(healthData.components).map(([name, status]) => (
                        <div key={name} className="py-2.5 flex justify-between">
                          <span className="capitalize text-[#667085] dark:text-[#AAB4C3]">{name}</span>
                          <span className={status.includes('Healthy') ? 'text-emerald-600' : 'text-rose-600'}>{status}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] text-rose-500 font-bold">Failed to load system metrics.</p>
                  )}
                </div>
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4 lg:col-span-2">
                  <h3 className="font-extrabold text-xs text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Pending Tasks Review Panel</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-[#F1F3F5] dark:bg-[#19212C] p-4 rounded-2xl space-y-2">
                      <span className="text-[9px] uppercase font-black text-slate-400 dark:text-[#AAB4C3]">Pending Restaurants</span>
                      <div className="space-y-1.5">
                        {pendingRestaurants.slice(0, 2).map(r => (
                          <div key={r._id} className="flex justify-between items-center text-xs">
                            <span className="font-bold truncate max-w-[100px] text-[#111827] dark:text-[#F8FAFC]">{r.name}</span>
                            <button onClick={() => setActiveTab('restaurant-approvals')} className="text-brand-505 hover:underline font-black text-[9px] uppercase">Review</button>
                          </div>
                        ))}
                        {pendingRestaurants.length === 0 && <p className="text-[10px] text-slate-400 font-bold">No pending merchant applications</p>}
                      </div>
                    </div>
                    <div className="bg-[#F1F3F5] dark:bg-[#19212C] p-4 rounded-2xl space-y-2">
                      <span className="text-[9px] uppercase font-black text-slate-400 dark:text-[#AAB4C3]">Pending Delivery Partners</span>
                      <div className="space-y-1.5">
                        {pendingRiders.slice(0, 2).map(r => (
                          <div key={r._id} className="flex justify-between items-center text-xs">
                            <span className="font-bold truncate max-w-[100px] text-[#111827] dark:text-[#F8FAFC]">{r.user?.name}</span>
                            <button onClick={() => setActiveTab('delivery-approvals')} className="text-brand-505 hover:underline font-black text-[9px] uppercase">Review</button>
                          </div>
                        ))}
                        {pendingRiders.length === 0 && <p className="text-[10px] text-slate-400 font-bold">No pending rider registrations</p>}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ops' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Live Logistics Overview</h3>
                    <span className="text-[10px] bg-brand-50 dark:bg-brand-950/20 text-brand-500 dark:text-brand-400 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">Real-time Stream</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-xs font-bold">
                    <div className="bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl p-4 flex justify-between items-center">
                      <div>
                        <span className="text-[9px] text-[#667085] dark:text-[#AAB4C3] block uppercase mb-1">Riders Dispatch Pool</span>
                        <span className="text-base font-black text-emerald-700 dark:text-emerald-450">{opsStats.onlineRiders} Active</span>
                      </div>
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
                    </div>
                    <div className="bg-blue-50/50 dark:bg-blue-950/10 border border-blue-100 dark:border-blue-900/30 rounded-2xl p-4 flex justify-between items-center">
                      <div>
                        <span className="text-[9px] text-[#667085] dark:text-[#AAB4C3] block uppercase mb-1">Active Deliveries</span>
                        <span className="text-base font-black text-blue-700 dark:text-blue-450">{opsStats.activeDeliveries} Trips</span>
                      </div>
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping shrink-0" />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h4 className="font-extrabold text-xs text-[#111827] dark:text-[#F8FAFC] uppercase">Recent Operational Orders</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-semibold">
                        <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                          <tr>
                            <th className="p-3">Order ID</th>
                            <th className="p-3">Restaurant</th>
                            <th className="p-3">Total</th>
                            <th className="p-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                          {orders.slice(0, 5).map(o => (
                            <tr key={o._id} className="hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition">
                              <td className="p-3 font-mono">{o.orderId}</td>
                              <td className="p-3 truncate max-w-[120px]">{o.restaurant?.name || 'N/A'}</td>
                              <td className="p-3">₹{o.total}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                  o.status === 'DELIVERED' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400' :
                                  o.status === 'CANCELLED' ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400' : 'bg-amber-50 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400'
                                }`}>
                                  {o.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
                <div className="bg-slate-950 text-white rounded-3xl p-6 shadow-card space-y-4 font-mono text-[10px] leading-relaxed border border-slate-900">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
                    <h3 className="font-bold text-xs uppercase text-slate-400 tracking-wider">Operations Console</h3>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                  </div>
                  <div className="space-y-3 max-h-[350px] overflow-y-auto">
                    <p className="text-emerald-400">✓ Kafka payload ORDER_DELIVERED processed successfully</p>
                    <p className="text-blue-400">ℹ Dispatcher search initialized for order #BLY90432</p>
                    <p className="text-emerald-400">✓ Webhook signature matched successfully for Razorpay charge</p>
                    <p className="text-amber-400">⚠ Latency spike detected on MongoDB collection indexes (15ms)</p>
                    <p className="text-[#667085]">[{new Date().toLocaleTimeString()}] Admin session validated</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Users Management Registry</h3>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Admin has full control to suspend, delete or restore customer and partner owner profiles.</p>
                </div>
                {/* Role/Status Tab Filters */}
                <div className="flex gap-1.5 bg-slate-100 dark:bg-[#19212C] p-1 rounded-2xl">
                  {[
                    { id: 'all', name: 'All' },
                    { id: 'customers', name: 'Customers' },
                    { id: 'owners', name: 'Merchant Owners' },
                    { id: 'deleted', name: 'Deleted' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setOwnerStatusFilter(tab.id); // Reusing the ownerStatusFilter state
                        setSelectedItems([]);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition ${
                        ownerStatusFilter === tab.id
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                          : 'text-[#667085] hover:text-[#111827] dark:text-[#AAB4C3]'
                      }`}
                    >
                      {tab.name}
                    </button>
                  ))}
                </div>
              </div>

              {loadingData ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-semibold">
                    <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3 w-8">
                          <input
                            type="checkbox"
                            checked={
                              users.filter(u => {
                                if (ownerStatusFilter === 'customers') return u.role === 'CUSTOMER' && !u.isDeleted;
                                if (ownerStatusFilter === 'owners') return u.role === 'RESTAURANT' && !u.isDeleted;
                                if (ownerStatusFilter === 'deleted') return u.isDeleted;
                                return !u.isDeleted;
                              }).length > 0 &&
                              users.filter(u => {
                                if (ownerStatusFilter === 'customers') return u.role === 'CUSTOMER' && !u.isDeleted;
                                if (ownerStatusFilter === 'owners') return u.role === 'RESTAURANT' && !u.isDeleted;
                                if (ownerStatusFilter === 'deleted') return u.isDeleted;
                                return !u.isDeleted;
                              }).every(u => selectedItems.includes(u._id))
                            }
                            ref={el => {
                              if (el) {
                                const visible = users.filter(u => {
                                  if (ownerStatusFilter === 'customers') return u.role === 'CUSTOMER' && !u.isDeleted;
                                  if (ownerStatusFilter === 'owners') return u.role === 'RESTAURANT' && !u.isDeleted;
                                  if (ownerStatusFilter === 'deleted') return u.isDeleted;
                                  return !u.isDeleted;
                                });
                                const selectedCount = visible.filter(u => selectedItems.includes(u._id)).length;
                                el.indeterminate = selectedCount > 0 && selectedCount < visible.length;
                              }
                            }}
                            onChange={() => {
                              const visible = users.filter(u => {
                                if (ownerStatusFilter === 'customers') return u.role === 'CUSTOMER' && !u.isDeleted;
                                if (ownerStatusFilter === 'owners') return u.role === 'RESTAURANT' && !u.isDeleted;
                                if (ownerStatusFilter === 'deleted') return u.isDeleted;
                                return !u.isDeleted;
                              });
                              handleSelectAll(visible);
                            }}
                            className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                          />
                        </th>
                        <th className="p-3">User</th>
                        <th className="p-3">Role</th>
                        <th className="p-3">Email</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                      {users.filter(u => {
                        if (ownerStatusFilter === 'customers') return u.role === 'CUSTOMER' && !u.isDeleted;
                        if (ownerStatusFilter === 'owners') return u.role === 'RESTAURANT' && !u.isDeleted;
                        if (ownerStatusFilter === 'deleted') return u.isDeleted;
                        return !u.isDeleted;
                      }).map((c) => {
                        const isSelected = selectedItems.includes(c._id);
                        return (
                          <tr key={c._id} className={`hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition ${isSelected ? 'bg-brand-50/20 dark:bg-brand-950/10' : ''}`}>
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelect(c._id)}
                                className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                              />
                            </td>
                            <td className="p-3">
                              <div className="font-bold">{c.name}</div>
                              {c.isDeleted && <span className="text-[8px] bg-red-100 text-red-700 px-1 rounded font-black uppercase">Soft Deleted</span>}
                            </td>
                            <td className="p-3">
                              <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {c.role}
                              </span>
                            </td>
                            <td className="p-3">{c.email}</td>
                            <td className="p-3">{c.phone}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                c.isDeleted ? 'bg-red-50 text-red-600 dark:bg-red-950/20 dark:text-red-400' :
                                c.active ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400' : 'bg-rose-50 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400'
                              }`}>
                                {c.isDeleted ? 'DELETED' : c.active ? 'ACTIVE' : 'SUSPENDED'}
                              </span>
                            </td>
                            <td className="p-3 text-right space-x-1.5">
                              {c.isDeleted ? (
                                <button
                                  onClick={() => handleRestore('user', c._id)}
                                  className="text-emerald-500 hover:text-emerald-700 text-[10px] border border-emerald-100 dark:border-emerald-900/30 px-2.5 py-1 rounded transition"
                                >
                                  Restore
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleToggleUserSuspension(c._id, c.active)}
                                    className={`px-2 py-1 rounded text-[10px] border transition ${
                                      c.active ? 'border-rose-100 text-rose-500 hover:bg-rose-50' : 'border-emerald-100 text-emerald-500 hover:bg-emerald-50'
                                    }`}
                                  >
                                    {c.active ? 'Suspend' : 'Activate'}
                                  </button>
                                  <button
                                    onClick={() => handleOpenDeleteModal('user', c)}
                                    className="px-2 py-1 rounded text-[10px] border border-red-100 text-red-500 hover:bg-red-50 transition"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'restaurants' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Restaurants Registry</h3>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Administrative controls for soft deleting and updating partners.</p>
                </div>
                {/* Status Tab Filters */}
                <div className="flex gap-1.5 bg-slate-100 dark:bg-[#19212C] p-1 rounded-2xl">
                  {['all', 'active', 'pending', 'suspended', 'deleted'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => {
                        setRestStatusFilter(tab);
                        setSelectedItems([]);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition ${
                        restStatusFilter === tab
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                          : 'text-[#667085] hover:text-[#111827] dark:text-[#AAB4C3]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {loadingData ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-semibold">
                    <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3 w-8">
                          <input
                            type="checkbox"
                            checked={
                              restaurants.filter(res => {
                                if (restStatusFilter === 'active') return res.isActive && !res.isDeleted;
                                if (restStatusFilter === 'pending') return res.approvalStatus === 'PENDING' && !res.isDeleted;
                                if (restStatusFilter === 'suspended') return !res.isActive && res.approvalStatus === 'APPROVED' && !res.isDeleted;
                                if (restStatusFilter === 'deleted') return res.isDeleted;
                                return !res.isDeleted;
                              }).length > 0 &&
                              restaurants.filter(res => {
                                if (restStatusFilter === 'active') return res.isActive && !res.isDeleted;
                                if (restStatusFilter === 'pending') return res.approvalStatus === 'PENDING' && !res.isDeleted;
                                if (restStatusFilter === 'suspended') return !res.isActive && res.approvalStatus === 'APPROVED' && !res.isDeleted;
                                if (restStatusFilter === 'deleted') return res.isDeleted;
                                return !res.isDeleted;
                              }).every(r => selectedItems.includes(r._id))
                            }
                            ref={el => {
                              if (el) {
                                const visible = restaurants.filter(res => {
                                  if (restStatusFilter === 'active') return res.isActive && !res.isDeleted;
                                  if (restStatusFilter === 'pending') return res.approvalStatus === 'PENDING' && !res.isDeleted;
                                  if (restStatusFilter === 'suspended') return !res.isActive && res.approvalStatus === 'APPROVED' && !res.isDeleted;
                                  if (restStatusFilter === 'deleted') return res.isDeleted;
                                  return !res.isDeleted;
                                });
                                const selectedCount = visible.filter(r => selectedItems.includes(r._id)).length;
                                el.indeterminate = selectedCount > 0 && selectedCount < visible.length;
                              }
                            }}
                            onChange={() => {
                              const visible = restaurants.filter(res => {
                                if (restStatusFilter === 'active') return res.isActive && !res.isDeleted;
                                if (restStatusFilter === 'pending') return res.approvalStatus === 'PENDING' && !res.isDeleted;
                                if (restStatusFilter === 'suspended') return !res.isActive && res.approvalStatus === 'APPROVED' && !res.isDeleted;
                                if (restStatusFilter === 'deleted') return res.isDeleted;
                                return !res.isDeleted;
                              });
                              handleSelectAll(visible);
                            }}
                            className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                          />
                        </th>
                        <th className="p-3">Restaurant</th>
                        <th className="p-3">Owner</th>
                        <th className="p-3">Location</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                      {restaurants.filter(res => {
                        if (restStatusFilter === 'active') return res.isActive && !res.isDeleted;
                        if (restStatusFilter === 'pending') return res.approvalStatus === 'PENDING' && !res.isDeleted;
                        if (restStatusFilter === 'suspended') return !res.isActive && res.approvalStatus === 'APPROVED' && !res.isDeleted;
                        if (restStatusFilter === 'deleted') return res.isDeleted;
                        return !res.isDeleted;
                      }).map((res) => {
                        const isSelected = selectedItems.includes(res._id);
                        return (
                          <tr key={res._id} className={`hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition ${isSelected ? 'bg-brand-50/20 dark:bg-brand-950/10' : ''}`}>
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelect(res._id)}
                                className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                              />
                            </td>
                            <td className="p-3">
                              <div className="font-bold">{res.name}</div>
                              <div className="text-[10px] text-slate-400">{res.cuisine.join(', ')}</div>
                              {res.isDeleted && <span className="text-[8px] bg-red-100 text-red-700 px-1 rounded font-black uppercase">Soft Deleted</span>}
                            </td>
                            <td className="p-3">{res.owner?.name || 'N/A'}</td>
                            <td className="p-3 truncate max-w-[120px]">{res.address}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                res.isDeleted ? 'bg-red-50 text-red-600 dark:bg-red-950/20 dark:text-red-400' :
                                res.isActive ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400' : 'bg-rose-50 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400'
                              }`}>
                                {res.isDeleted ? 'DELETED' : res.isActive ? 'ACTIVE' : 'SUSPENDED'}
                              </span>
                            </td>
                            <td className="p-3 text-right space-x-1.5">
                              {res.isDeleted ? (
                                <button
                                  onClick={() => handleRestore('restaurant', res._id)}
                                  className="text-emerald-500 hover:text-emerald-700 text-[10px] border border-emerald-100 dark:border-emerald-900/30 px-2.5 py-1 rounded transition"
                                >
                                  Restore
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleToggleRestaurantSuspension(res._id, res.isActive)}
                                    className={`px-2 py-1 rounded text-[10px] border transition ${
                                      res.isActive ? 'border-rose-100 text-rose-500 hover:bg-rose-50' : 'border-emerald-100 text-emerald-500 hover:bg-emerald-50'
                                    }`}
                                  >
                                    {res.isActive ? 'Suspend' : 'Reactivate'}
                                  </button>
                                  <button
                                    onClick={() => handleOpenDeleteModal('restaurant', res)}
                                    className="px-2 py-1 rounded text-[10px] border border-red-100 text-red-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          {activeTab === 'grocery-stores' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Grocery Stores & Supermarkets Panel</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Verify new grocery store signups, manage operational statuses, and view audit reports.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* 1. List / Approvals Table */}
                <div className="lg:col-span-2 bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="font-black text-xs text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Store Onboarding Queue</h4>
                    <span className="text-[9px] bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full font-black uppercase">{pendingGroceryStores.length} Pending</span>
                  </div>
                  
                  {loadingData ? (
                    <div className="space-y-2 animate-pulse">
                      {[1, 2, 3].map(i => <div key={i} className="h-10 bg-slate-100 dark:bg-[#19212C] rounded-xl" />)}
                    </div>
                  ) : pendingGroceryStores.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center font-bold">No pending grocery applications.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-semibold">
                        <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[9px] tracking-wider">
                          <tr>
                            <th className="p-3">Store</th>
                            <th className="p-3">Owner</th>
                            <th className="p-3">City</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                          {pendingGroceryStores.map(store => (
                            <tr key={store._id} className="hover:bg-slate-50/20 dark:hover:bg-[#19212C]/10 transition">
                              <td className="p-3 font-bold">{store.name}</td>
                              <td className="p-3">{store.owner?.name}</td>
                              <td className="p-3">{store.address}</td>
                              <td className="p-3 text-right space-x-1.5">
                                <button
                                  onClick={() => handleOpenRejection('restaurant', store._id)}
                                  className="text-rose-600 hover:text-rose-700 text-[10px] font-black uppercase px-2.5 py-1.5 border border-rose-100 rounded-xl"
                                >
                                  Reject
                                </button>
                                <button
                                  onClick={() => handleApproveRestaurant(store._id)}
                                  className="bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black uppercase px-2.5 py-1.5 rounded-xl shadow-sm"
                                >
                                  Approve
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 2. Management & Soft Delete Actions */}
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4">
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                      <h4 className="font-black text-xs text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Operational Stores</h4>
                      {/* Select All Checkbox */}
                      <label className="flex items-center gap-1.5 text-[9px] font-black uppercase text-slate-400 select-none cursor-pointer">
                        <input
                          type="checkbox"
                          checked={
                            groceryStores.filter(store => {
                              if (groceryStatusFilter === 'active') return store.isActive && !store.isDeleted;
                              if (groceryStatusFilter === 'suspended') return !store.isActive && store.approvalStatus === 'APPROVED' && !store.isDeleted;
                              if (groceryStatusFilter === 'deleted') return store.isDeleted;
                              return !store.isDeleted;
                            }).length > 0 &&
                            groceryStores.filter(store => {
                              if (groceryStatusFilter === 'active') return store.isActive && !store.isDeleted;
                              if (groceryStatusFilter === 'suspended') return !store.isActive && store.approvalStatus === 'APPROVED' && !store.isDeleted;
                              if (groceryStatusFilter === 'deleted') return store.isDeleted;
                              return !store.isDeleted;
                            }).every(s => selectedItems.includes(s._id))
                          }
                          onChange={() => {
                            const visible = groceryStores.filter(store => {
                              if (groceryStatusFilter === 'active') return store.isActive && !store.isDeleted;
                              if (groceryStatusFilter === 'suspended') return !store.isActive && store.approvalStatus === 'APPROVED' && !store.isDeleted;
                              if (groceryStatusFilter === 'deleted') return store.isDeleted;
                              return !store.isDeleted;
                            });
                            handleSelectAll(visible);
                          }}
                          className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                        />
                        <span>Select All</span>
                      </label>
                    </div>

                    {/* Status Tabs for Groceries */}
                    <div className="flex gap-1 bg-slate-100 dark:bg-[#19212C] p-1 rounded-2xl">
                      {['all', 'active', 'suspended', 'deleted'].map((tab) => (
                        <button
                          key={tab}
                          onClick={() => {
                            setGroceryStatusFilter(tab);
                            setSelectedItems([]);
                          }}
                          className={`flex-1 text-center py-1 rounded-xl text-[8px] font-black uppercase tracking-wider transition ${
                            groceryStatusFilter === tab
                              ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                              : 'text-[#667085] hover:text-[#111827] dark:text-[#AAB4C3]'
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  {loadingData ? (
                    <div className="space-y-2 animate-pulse">
                      {[1, 2, 3].map(i => <div key={i} className="h-10 bg-slate-100 dark:bg-[#19212C] rounded-xl" />)}
                    </div>
                  ) : groceryStores.filter(store => {
                      if (groceryStatusFilter === 'active') return store.isActive && !store.isDeleted;
                      if (groceryStatusFilter === 'suspended') return !store.isActive && store.approvalStatus === 'APPROVED' && !store.isDeleted;
                      if (groceryStatusFilter === 'deleted') return store.isDeleted;
                      return !store.isDeleted;
                    }).length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center font-bold">No matching grocery stores.</p>
                  ) : (
                    <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                      {groceryStores.filter(store => {
                        if (groceryStatusFilter === 'active') return store.isActive && !store.isDeleted;
                        if (groceryStatusFilter === 'suspended') return !store.isActive && store.approvalStatus === 'APPROVED' && !store.isDeleted;
                        if (groceryStatusFilter === 'deleted') return store.isDeleted;
                        return !store.isDeleted;
                      }).map(store => {
                        const isSelected = selectedItems.includes(store._id);
                        return (
                          <div key={store._id} className={`flex justify-between items-center p-3 rounded-2xl border transition ${isSelected ? 'bg-brand-50/20 dark:bg-brand-950/10 border-brand-200' : 'bg-slate-50 dark:bg-[#19212C]/20 border-slate-100 dark:border-[#293342]/60'}`}>
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelect(store._id)}
                                className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                              />
                              <div>
                                <div className="font-extrabold text-xs text-[#111827] dark:text-white">{store.name}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">{store.address}</div>
                                <span className={`inline-block text-[8px] font-black px-1.5 py-0.5 rounded mt-1 uppercase ${
                                  store.isDeleted ? 'bg-red-50 text-red-700' :
                                  store.isActive ? 'bg-emerald-50 text-emerald-650' : 'bg-rose-50 text-rose-650'
                                }`}>
                                  {store.isDeleted ? 'Deleted' : store.isActive ? 'Active' : 'Suspended'}
                                </span>
                              </div>
                            </div>
                            
                            <div className="flex gap-1">
                              {store.isDeleted ? (
                                <button
                                  onClick={() => handleRestore('restaurant', store._id)}
                                  className="text-emerald-600 hover:text-emerald-700 font-black text-[9px] uppercase border border-emerald-100 rounded px-2 py-1"
                                >
                                  Restore
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleToggleRestaurantSuspension(store._id, store.isActive)}
                                    className={`font-black text-[9px] uppercase border rounded px-2 py-1 transition ${
                                      store.isActive ? 'border-rose-100 text-rose-500 hover:bg-rose-50' : 'border-emerald-100 text-emerald-500 hover:bg-emerald-50'
                                    }`}
                                  >
                                    {store.isActive ? 'Suspend' : 'Activate'}
                                  </button>
                                  <button
                                    onClick={() => handleOpenDeleteModal('restaurant', store)}
                                    className="text-red-500 hover:text-red-750 font-black text-[9px] uppercase border border-red-100 rounded px-2 py-1"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wide leading-relaxed">
                    * Delete action triggers a soft-delete. Operational statistics and historical orders are retained for auditing.
                  </p>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'restaurant-approvals' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Restaurant Onboarding Queue</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Verify and approve merchant partnership applications.</p>
              </div>
              {loadingData ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : pendingRestaurants.length === 0 ? (
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] py-12 text-center font-bold">No pending restaurant approval requests.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {pendingRestaurants.map((res) => (
                    <div key={res._id} className="border border-[#E5E7EB] dark:border-[#293342] p-5 rounded-2xl bg-slate-50/50 dark:bg-[#19212C]/30 space-y-4">
                      <div>
                        <h4 className="font-black text-sm text-[#111827] dark:text-[#F8FAFC]">{res.name}</h4>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Owner: {res.owner?.name}</p>
                      </div>
                      <div className="text-[11px] text-[#667085] dark:text-[#AAB4C3] space-y-1">
                        <p>Address: {res.address}</p>
                        <p>Cuisine: {res.cuisine.join(', ')}</p>
                        <p>Cost for Two: ₹{res.costForTwo}</p>
                      </div>
                      <div className="flex gap-2 text-xs font-bold pt-2">
                        <button
                          onClick={() => handleOpenRejection('restaurant', res._id)}
                          className="flex-1 border border-rose-250 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 py-2 rounded-xl transition uppercase text-[10px] font-black"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => handleApproveRestaurant(res._id)}
                          className="flex-1 bg-slate-900 dark:bg-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-white py-2 rounded-xl transition uppercase text-[10px] font-black"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'delivery-partners' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Riders Management Registry</h3>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Active riders network logs and soft-deletes.</p>
                </div>
                {/* Status Tab Filters */}
                <div className="flex gap-1.5 bg-slate-100 dark:bg-[#19212C] p-1 rounded-2xl">
                  {['all', 'active', 'pending', 'suspended', 'deleted'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => {
                        setRiderStatusFilter(tab);
                        setSelectedItems([]);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition ${
                        riderStatusFilter === tab
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                          : 'text-[#667085] hover:text-[#111827] dark:text-[#AAB4C3]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {loadingData ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-semibold">
                    <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3 w-8">
                          <input
                            type="checkbox"
                            checked={
                              riders.filter(r => {
                                if (riderStatusFilter === 'active') return r.isActive && !r.isDeleted;
                                if (riderStatusFilter === 'pending') return r.approvalStatus === 'PENDING' && !r.isDeleted;
                                if (riderStatusFilter === 'suspended') return !r.isActive && r.approvalStatus === 'APPROVED' && !r.isDeleted;
                                if (riderStatusFilter === 'deleted') return r.isDeleted;
                                return !r.isDeleted;
                              }).length > 0 &&
                              riders.filter(r => {
                                if (riderStatusFilter === 'active') return r.isActive && !r.isDeleted;
                                if (riderStatusFilter === 'pending') return r.approvalStatus === 'PENDING' && !r.isDeleted;
                                if (riderStatusFilter === 'suspended') return !r.isActive && r.approvalStatus === 'APPROVED' && !r.isDeleted;
                                if (riderStatusFilter === 'deleted') return r.isDeleted;
                                return !r.isDeleted;
                              }).every(r => selectedItems.includes(r._id))
                            }
                            ref={el => {
                              if (el) {
                                const visible = riders.filter(r => {
                                  if (riderStatusFilter === 'active') return r.isActive && !r.isDeleted;
                                  if (riderStatusFilter === 'pending') return r.approvalStatus === 'PENDING' && !r.isDeleted;
                                  if (riderStatusFilter === 'suspended') return !r.isActive && r.approvalStatus === 'APPROVED' && !r.isDeleted;
                                  if (riderStatusFilter === 'deleted') return r.isDeleted;
                                  return !r.isDeleted;
                                });
                                const selectedCount = visible.filter(r => selectedItems.includes(r._id)).length;
                                el.indeterminate = selectedCount > 0 && selectedCount < visible.length;
                              }
                            }}
                            onChange={() => {
                              const visible = riders.filter(r => {
                                if (riderStatusFilter === 'active') return r.isActive && !r.isDeleted;
                                if (riderStatusFilter === 'pending') return r.approvalStatus === 'PENDING' && !r.isDeleted;
                                if (riderStatusFilter === 'suspended') return !r.isActive && r.approvalStatus === 'APPROVED' && !r.isDeleted;
                                if (riderStatusFilter === 'deleted') return r.isDeleted;
                                return !r.isDeleted;
                              });
                              handleSelectAll(visible);
                            }}
                            className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                          />
                        </th>
                        <th className="p-3">Rider</th>
                        <th className="p-3">Vehicle</th>
                        <th className="p-3">Earnings</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                      {riders.filter(r => {
                        if (riderStatusFilter === 'active') return r.isActive && !r.isDeleted;
                        if (riderStatusFilter === 'pending') return r.approvalStatus === 'PENDING' && !r.isDeleted;
                        if (riderStatusFilter === 'suspended') return !r.isActive && r.approvalStatus === 'APPROVED' && !r.isDeleted;
                        if (riderStatusFilter === 'deleted') return r.isDeleted;
                        return !r.isDeleted;
                      }).map((r) => {
                        const isSelected = selectedItems.includes(r._id);
                        return (
                          <tr key={r._id} className={`hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition ${isSelected ? 'bg-brand-50/20 dark:bg-brand-950/10' : ''}`}>
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelect(r._id)}
                                className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                              />
                            </td>
                            <td className="p-3">
                              <div className="font-bold">{r.user?.name || 'Rider N/A'}</div>
                              <div className="text-[10px] text-slate-400">Phone: {r.user?.phone}</div>
                              {r.isDeleted && <span className="text-[8px] bg-red-100 text-red-700 px-1 rounded font-black uppercase">Soft Deleted</span>}
                            </td>
                            <td className="p-3">{r.vehicleInfo?.type} ({r.vehicleInfo?.plateNumber})</td>
                            <td className="p-3 font-bold text-slate-800 dark:text-[#F5F5F5]">₹{r.totalEarnings}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                r.isDeleted ? 'bg-red-50 text-red-600 dark:bg-red-950/20 dark:text-red-400' :
                                r.status === 'ONLINE' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400' :
                                r.status === 'ON_DELIVERY' ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/20 dark:text-blue-400' : 'bg-slate-100 text-slate-500'
                              }`}>
                                {r.isDeleted ? 'DELETED' : r.status}
                              </span>
                            </td>
                            <td className="p-3 text-right space-x-1.5">
                              {r.isDeleted ? (
                                <button
                                  onClick={() => handleRestore('rider', r._id)}
                                  className="text-emerald-500 hover:text-emerald-700 text-[10px] border border-emerald-100 dark:border-emerald-900/30 px-2.5 py-1 rounded transition"
                                >
                                  Restore
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleToggleRiderSuspension(r._id, r.isActive)}
                                    className={`px-2 py-1 rounded text-[10px] border transition ${
                                      r.isActive ? 'border-rose-100 text-rose-500 hover:bg-rose-50' : 'border-emerald-100 text-emerald-500 hover:bg-emerald-50'
                                    }`}
                                  >
                                    {r.isActive ? 'Suspend' : 'Reactivate'}
                                  </button>
                                  <button
                                    onClick={() => handleOpenDeleteModal('rider', r)}
                                    className="px-2 py-1 rounded text-[10px] border border-red-100 text-red-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'delivery-approvals' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Rider Onboarding Queue</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Verify and approve delivery partner application submissions.</p>
              </div>
              {loadingData ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : pendingRiders.length === 0 ? (
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] py-12 text-center font-bold">No pending rider approvals.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {pendingRiders.map((r) => (
                    <div key={r._id} className="border border-[#E5E7EB] dark:border-[#293342] p-5 rounded-2xl bg-slate-50/50 dark:bg-[#19212C]/30 space-y-3">
                      <div>
                        <h4 className="font-black text-sm text-[#111827] dark:text-[#F8FAFC]">{r.user?.name}</h4>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Rating: ⭐ {r.averageRating}</p>
                      </div>
                      <div className="text-[11px] text-[#667085] dark:text-[#AAB4C3] space-y-1 font-semibold">
                        <p>Phone: {r.user?.phone}</p>
                        <p>Vehicle: {r.vehicleInfo?.type}</p>
                        <p>Plate: {r.vehicleInfo?.plateNumber}</p>
                      </div>
                      <div className="flex gap-2 text-xs font-bold pt-2">
                        <button
                          onClick={() => handleOpenRejection('rider', r._id)}
                          className="flex-1 border border-rose-250 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 py-2 rounded-xl transition uppercase text-[10px] font-black"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => handleApproveRider(r._id)}
                          className="flex-1 bg-slate-900 dark:bg-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-white py-2 rounded-xl transition uppercase text-[10px] font-black"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'network' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Restaurant-Rider Network Override</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Audit active overrides, remove associations, or approve relationships.</p>
              </div>
              {loadingNetwork ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : networkAssociations.length === 0 ? (
                <p className="text-xs text-slate-400 font-bold py-8 text-center bg-slate-50/50 rounded-2xl border border-dashed">No regional override associations logged.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-semibold">
                    <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3">Restaurant</th>
                        <th className="p-3">Rider Partner</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Requested By</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                      {networkAssociations.map((assoc) => (
                        <tr key={assoc._id} className="hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition">
                          <td className="p-3 font-bold">{assoc.restaurant?.name}</td>
                          <td className="p-3">{assoc.rider?.user?.name}</td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400">{assoc.status}</span>
                          </td>
                          <td className="p-3 font-bold text-slate-400 uppercase text-[9px]">{assoc.requestedBy}</td>
                          <td className="p-3 text-right">
                            {assoc.status === 'APPROVED' && (
                              <button
                                onClick={() => handleRemoveAssociation(assoc._id)}
                                className="text-rose-500 hover:text-rose-700 text-[10px] font-black border border-rose-100 dark:border-rose-900/30 px-2.5 py-1 rounded-xl transition hover:bg-rose-50"
                              >
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Orders Operational Board</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Monitor active dispatches, force override rider reassignments, or cancel trips.</p>
              </div>
              {loadingData ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-semibold">
                    <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3">Order</th>
                        <th className="p-3">Restaurant</th>
                        <th className="p-3">Rider</th>
                        <th className="p-3">Total</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                      {orders.map((ord) => (
                        <tr key={ord._id} className="hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition">
                          <td className="p-3">
                            <div className="font-bold text-slate-800 dark:text-[#F5F5F5]">{ord.orderId}</div>
                            <span className="text-[8px] bg-slate-100 dark:bg-slate-800 px-1 rounded font-black uppercase">{ord.status}</span>
                          </td>
                          <td className="p-3 truncate max-w-[120px]">{ord.restaurant?.name}</td>
                          <td className="p-3">{ord.assignedRider?.user?.name || 'Unassigned'}</td>
                          <td className="p-3 font-bold text-slate-900 dark:text-white">₹{ord.total}</td>
                          <td className="p-3 text-right space-x-1.5">
                            {!['DELIVERED', 'CANCELLED', 'PAYMENT_FAILED'].includes(ord.status) && (
                              <>
                                <button
                                  onClick={() => handleOpenReassign(ord._id)}
                                  className="text-brand-505 hover:underline text-[10px] border border-brand-100 dark:border-brand-900/30 px-2 py-1 rounded transition"
                                >
                                  Reassign
                                </button>
                                <button
                                  onClick={() => handleCancelOrder(ord._id)}
                                  className="text-rose-500 hover:text-rose-700 text-[10px] border border-rose-100 dark:border-rose-900/30 px-2 py-1 rounded transition"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'payments' && (() => {
            const getPaymentEnv = (o) => {
              if (!o.payment) return 'UNKNOWN';
              if (o.payment.razorpayPaymentId?.startsWith('TEST_PAY_') || o.payment.razorpayOrderId?.startsWith('rzp_test_')) {
                return 'TEST';
              }
              return 'LIVE';
            };

            const filteredOrders = orders.filter(o => {
              if (!o.payment) return false;
              const env = getPaymentEnv(o);
              if (paymentEnvFilter === 'TEST') return env === 'TEST';
              if (paymentEnvFilter === 'LIVE') return env === 'LIVE';
              return true;
            });

            // Stats Calculations
            const totalPayments = filteredOrders.length;
            const successPayments = filteredOrders.filter(o => o.payment && (o.payment.status === 'CAPTURED' || o.payment.status === 'SUCCESS' || o.status === 'CONFIRMED' || o.status === 'DELIVERED')).length;
            const failedPayments = filteredOrders.filter(o => o.status === 'PAYMENT_FAILED' || (o.payment && o.payment.status === 'FAILED')).length;
            const pendingPayments = filteredOrders.filter(o => o.payment && o.payment.status === 'PENDING').length;
            const refundedPayments = filteredOrders.filter(o => o.payment && o.payment.status === 'REFUNDED').length;
            
            const totalRevenue = filteredOrders
              .filter(o => o.status !== 'CANCELLED' && o.status !== 'PAYMENT_FAILED' && o.status !== 'RESTAURANT_REJECTED')
              .reduce((sum, o) => sum + o.total, 0);

            const today = new Date().toDateString();
            const todayRevenue = filteredOrders
              .filter(o => new Date(o.createdAt).toDateString() === today && o.status !== 'CANCELLED' && o.status !== 'PAYMENT_FAILED')
              .reduce((sum, o) => sum + o.total, 0);

            const successRate = totalPayments > 0 ? Math.round((successPayments / totalPayments) * 100) : 100;

            // Payment method distribution
            const upiCount = filteredOrders.filter(o => o.payment && (o.payment.method === 'UPI' || o.payment.method?.includes('UPI'))).length;
            const cardCount = filteredOrders.filter(o => o.payment && o.payment.method === 'CARD').length;
            const netBankingCount = filteredOrders.filter(o => o.payment && o.payment.method === 'NETBANKING').length;
            const codCount = filteredOrders.filter(o => o.payment && o.payment.method === 'COD').length;
            const walletCount = totalPayments - (upiCount + cardCount + netBankingCount + codCount);

            return (
              <div className="space-y-6">
                
                {/* 1. Header with Actions */}
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Payment Operations Console</h3>
                    <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Monitor real-time charge transactions, checkout success rates, and gateway settlements.</p>
                  </div>
                  
                  <div className="flex items-center gap-4 w-full md:w-auto">
                    {/* Environment filter */}
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#19212C] border border-[#E5E7EB] dark:border-[#293342] p-1 rounded-xl shrink-0">
                      {['ALL', 'TEST', 'LIVE'].map((env) => (
                        <button
                          key={env}
                          type="button"
                          onClick={() => setPaymentEnvFilter(env)}
                          className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition ${
                            paymentEnvFilter === env 
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm' 
                              : 'text-secondary hover:text-primary'
                          }`}
                        >
                          {env === 'TEST' ? '🧪 TEST' : env}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={handleReconcilePayments}
                      className="bg-slate-900 hover:bg-slate-805 text-white dark:bg-white dark:text-slate-900 px-4 py-2 text-xs font-bold rounded-full transition flex items-center gap-1.5 shadow-md ml-auto md:ml-0"
                    >
                      <RefreshCcw size={13} />
                      <span>Sync Gateway States</span>
                    </button>
                  </div>
                </div>

                {/* 2. Key Metrics Stats Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1">
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-black uppercase tracking-wider block">Total Payments</span>
                    <span className="text-lg font-black text-[#111827] dark:text-[#F8FAFC]">{totalPayments}</span>
                  </div>
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1">
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-black uppercase tracking-wider block">Successful</span>
                    <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">{successPayments}</span>
                  </div>
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1">
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-black uppercase tracking-wider block">Failed / Cancelled</span>
                    <span className="text-lg font-black text-rose-600 dark:text-rose-455">{failedPayments}</span>
                  </div>
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1">
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-black uppercase tracking-wider block">Pending</span>
                    <span className="text-lg font-black text-amber-500">{pendingPayments}</span>
                  </div>
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1">
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-black uppercase tracking-wider block">Refunds</span>
                    <span className="text-lg font-black text-blue-500">{refundedPayments}</span>
                  </div>
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1">
                    <span className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-black uppercase tracking-wider block">Today's Revenue</span>
                    <span className="text-lg font-black text-brand-505">₹{todayRevenue}</span>
                  </div>
                </div>

                {/* 3. Analytics Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  
                  {/* Revenue Trend SVG Line Chart */}
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4">
                    <span className="text-xs font-black text-primary block uppercase tracking-wider">Revenue Trend</span>
                    <div className="h-44 flex items-end justify-center relative">
                      <svg className="w-full h-full text-brand-505" viewBox="0 0 300 100" preserveAspectRatio="none">
                        <path
                          d="M0,80 Q50,40 100,60 T200,20 T300,50"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                        />
                        <path
                          d="M0,80 Q50,40 100,60 T200,20 T300,50 L300,100 L0,100 Z"
                          fill="currentColor"
                          opacity="0.1"
                        />
                      </svg>
                      <div className="absolute inset-0 flex justify-between items-end text-[9px] text-[#667085] dark:text-[#AAB4C3] px-2 font-mono pb-1">
                        <span>Mon</span>
                        <span>Wed</span>
                        <span>Fri</span>
                        <span>Sun</span>
                      </div>
                    </div>
                  </div>

                  {/* Payment Success Rate Gauge */}
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4 flex flex-col justify-between">
                    <span className="text-xs font-black text-primary block uppercase tracking-wider">Checkout Success Rate</span>
                    <div className="flex flex-col items-center justify-center flex-1 py-2">
                      <div className="relative w-28 h-28 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                          <circle cx="56" cy="56" r="48" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-100 dark:text-[#19212C]" />
                          <circle cx="56" cy="56" r="48" stroke="currentColor" strokeWidth="8" fill="transparent" strokeDasharray="301.6" strokeDashoffset={301.6 - (301.6 * successRate) / 100} className="text-emerald-500" />
                        </svg>
                        <span className="absolute text-xl font-black text-primary">{successRate}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Payment Methods Distribution */}
                  <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4">
                    <span className="text-xs font-black text-primary block uppercase tracking-wider">Method Distribution</span>
                    <div className="space-y-3 pt-2 text-xs">
                      {[
                        { label: 'UPI (GPay / PhonePe / Paytm)', count: upiCount, color: 'bg-indigo-500' },
                        { label: 'Credit / Debit Cards', count: cardCount, color: 'bg-emerald-500' },
                        { label: 'Net Banking', count: netBankingCount, color: 'bg-blue-500' },
                        { label: 'Cash on Delivery (COD)', count: codCount, color: 'bg-amber-500' },
                        { label: 'Wallets', count: walletCount, color: 'bg-rose-500' }
                      ].map((item, idx) => {
                        const percent = totalPayments > 0 ? Math.round((item.count / totalPayments) * 100) : 0;
                        return (
                          <div key={idx} className="space-y-1 font-semibold text-secondary">
                            <div className="flex justify-between items-center text-[10px]">
                              <span>{item.label}</span>
                              <span className="font-bold text-primary">{percent}%</span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2">
                              <div className={`h-2 rounded-full ${item.color}`} style={{ width: `${percent}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>

                {/* 4. Filterable Payments Data Table */}
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
                  <div className="flex justify-between items-center border-b border-slate-100 dark:border-[#293342] pb-4">
                    <span className="text-xs font-black text-primary uppercase tracking-wider">Transaction Records</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-semibold">
                      <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="p-3">Order ID</th>
                          <th className="p-3">Customer ID</th>
                          <th className="p-3">Amount</th>
                          <th className="p-3">Method</th>
                          <th className="p-3">Payment ID</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                        {filteredOrders.map(o => {
                          const isTest = getPaymentEnv(o) === 'TEST';
                          return (
                            <tr key={o._id} className="hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition">
                              <td className="p-3 font-mono flex items-center gap-1.5">
                                <span>{o.orderId}</span>
                                {isTest && (
                                  <span className="bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold px-1.5 py-0.5 rounded text-[8px] uppercase tracking-wider shrink-0">
                                    🧪 TEST
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-secondary font-mono">{o.customer?._id || o.customer || 'Guest User'}</td>
                              <td className="p-3 font-bold">₹{o.total}</td>
                              <td className="p-3 uppercase">{o.payment?.method || 'ONLINE'}</td>
                              <td className="p-3 text-slate-500 font-mono">{o.payment?.razorpayPaymentId || 'COD_OR_MOCK'}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                                  o.status === 'PAYMENT_FAILED'
                                    ? 'bg-red-50 text-red-650 dark:bg-red-950/20 dark:text-red-400'
                                    : o.status === 'CANCELLED'
                                      ? 'bg-slate-100 text-slate-650 dark:bg-slate-800/40 dark:text-slate-400'
                                      : 'bg-emerald-50 text-emerald-650 dark:bg-emerald-950/20 dark:text-emerald-455'
                                }`}>
                                  {o.status === 'PAYMENT_FAILED' ? 'FAILED' : o.status === 'CANCELLED' ? 'CANCELLED' : 'CAPTURED'}
                                </span>
                              </td>
                              <td className="p-3 text-secondary">{new Date(o.createdAt).toLocaleDateString()}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            );
          })()}

          {activeTab === 'reviews' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Customer Feedback Logs</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Verify ratings and reviews submitted across BLYZO platform.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {orders.filter(o => o.status === 'DELIVERED').slice(0, 4).map((o, idx) => (
                  <div key={idx} className="border border-[#E5E7EB] dark:border-[#293342] p-4 rounded-2xl bg-slate-50/50 dark:bg-[#19212C]/30 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] text-slate-400 font-black uppercase font-mono">Order #{o.orderId}</span>
                      <div className="flex text-amber-500">
                        {[1, 2, 3, 4, 5].map(star => (
                          <Star key={star} size={11} fill={star <= (4 + (idx % 2)) ? 'currentColor' : 'none'} />
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-550 dark:text-[#A5AAB4]">"Excellent experience! Food was delivered fresh, warm and very fast. Recommended!"</p>
                    <div className="text-[9px] uppercase font-bold text-slate-400">By Customer • Restaurant: {o.restaurant?.name}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'disputes' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Disputes Management Portal</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Moderate refund claims, delivery disputes, and settlement discrepancies.</p>
              </div>
              <div className="border-2 border-dashed border-slate-200 dark:border-[#293342] rounded-3xl p-12 text-center text-slate-400 font-bold space-y-2">
                <span className="text-3xl">🛡️</span>
                <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-[#AAB4C3]">All transaction disputes are resolved.</p>
                <p className="text-[10px] text-slate-400 font-semibold">Active cases: 0. Historical disputes settled: 14</p>
              </div>
            </div>
          )}

          {activeTab === 'coupons' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-[#293342] pb-4">
                <div>
                  <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Offers & Coupons Manager</h3>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Create, list, and revoke promotional discount coupon codes.</p>
                </div>
                <button
                  onClick={() => {
                    setCouponForm({ code: '', discountType: 'PERCENTAGE', discountValue: '', maxDiscount: '', minOrderValue: '', expiryDate: '' });
                    setShowCouponModal(true);
                  }}
                  className="bg-slate-950 hover:bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-full px-4.5 py-2 text-xs font-bold flex items-center gap-1.5 transition shadow-md"
                >
                  <Plus size={14} />
                  <span>Create Coupon</span>
                </button>
              </div>
              {loadingData ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : coupons.length === 0 ? (
                <p className="text-xs text-slate-400 font-bold py-12 text-center bg-slate-50/50 rounded-2xl border-2 border-dashed">No active coupons in database.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-semibold">
                    <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3.5">Code</th>
                        <th className="p-3.5">Discount Type</th>
                        <th className="p-3.5">Value</th>
                        <th className="p-3.5">Min Order</th>
                        <th className="p-3.5">Expiry</th>
                        <th className="p-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                      {coupons.map((coupon) => (
                        <tr key={coupon._id} className="hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition">
                          <td className="p-3.5">
                            <span className="bg-brand-50 dark:bg-brand-950/20 text-brand-500 dark:text-brand-400 px-2 py-0.5 border border-brand-100 dark:border-brand-900/30 rounded-md font-black">
                              {coupon.code}
                            </span>
                          </td>
                          <td className="p-3.5 font-extrabold">{coupon.discountType}</td>
                          <td className="p-3.5 font-bold">{coupon.discountType === 'FLAT' ? `₹${coupon.discountValue}` : `${coupon.discountValue}%`}</td>
                          <td className="p-3.5 font-bold text-slate-800 dark:text-[#F5F5F5]">₹{coupon.minOrderValue}</td>
                          <td className="p-3.5 text-slate-500 font-bold">{new Date(coupon.expiryDate).toLocaleDateString()}</td>
                          <td className="p-3.5 text-right">
                            <button
                              onClick={() => handleDeleteCoupon(coupon._id)}
                              className="p-1.5 border border-rose-100 text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/20 transition"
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

          {activeTab === 'analytics' && (
            <div className="space-y-8">
              <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
                <div>
                  <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Orders Lifecycle Statistics</h3>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold font-mono">Count distribution based on real MongoDB collections data.</p>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getOrderChartData()}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#293342' : '#e2e8f0'} />
                      <XAxis dataKey="name" stroke={theme === 'dark' ? '#AAB4C3' : '#667085'} fontSize={10} fontStyle="bold" />
                      <YAxis stroke={theme === 'dark' ? '#AAB4C3' : '#667085'} fontSize={10} fontStyle="bold" />
                      <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#121821' : '#ffffff', borderColor: theme === 'dark' ? '#293342' : '#e2e8f0' }} />
                      <Bar dataKey="count" fill="#ff6b3d" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">System Activity Feed</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Audit operational notifications generated by riders and merchants.</p>
              </div>
              <div className="space-y-3">
                {[
                  { title: 'New Restaurant Applied', desc: 'Pizza Palace requested partnership approval.', date: 'Today, 4:12 PM' },
                  { title: 'Delivery Delay Alert', desc: 'Rider Aman Kumar is delayed for order #BLY09341.', date: 'Today, 2:56 PM' },
                  { title: 'Payment Charge Success', desc: 'Razorpay settlement verified for order #BLY90432.', date: 'Today, 1:12 PM' },
                  { title: 'New Rider Applied', desc: 'Rahul Singh submitted vehicle onboarding details.', date: 'Yesterday, 8:43 PM' }
                ].map((notif, idx) => (
                  <div key={idx} className="border border-[#E5E7EB] dark:border-[#293342] p-4 rounded-2xl bg-slate-50/50 dark:bg-[#19212C]/30 flex justify-between items-start gap-4">
                    <div>
                      <h4 className="font-bold text-xs text-[#111827] dark:text-[#F8FAFC]">{notif.title}</h4>
                      <p className="text-[11px] text-[#667085] dark:text-[#AAB4C3] mt-0.5">{notif.desc}</p>
                    </div>
                    <span className="text-[9px] text-slate-400 font-bold shrink-0">{notif.date}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'health' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4">
                <h3 className="font-extrabold text-xs text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Microservices Status</h3>
                {loadingHealth ? <Loader2 className="animate-spin text-slate-400" /> : (
                  <div className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-xs font-bold">
                    {Object.entries(healthData.components).map(([name, status]) => (
                      <div key={name} className="py-3 flex justify-between">
                        <span className="capitalize text-[#667085] dark:text-[#AAB4C3]">{name}</span>
                        <span className={status.includes('Healthy') ? 'text-emerald-600' : 'text-rose-600'}>{status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-4">
                <h3 className="font-extrabold text-xs text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Latency Monitors</h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={SYSTEM_LATENCY_DATA}>
                      <XAxis dataKey="name" stroke={theme === 'dark' ? '#AAB4C3' : '#667085'} fontSize={9} />
                      <YAxis stroke={theme === 'dark' ? '#AAB4C3' : '#667085'} fontSize={9} />
                      <Area type="monotone" dataKey="latency" stroke="#ff6b3d" fill="#ffe4e6" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'audit-logs' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Administrative Action Logs</h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Every lifecycle state change, user suspension, or deletion event is recorded for audit security.</p>
              </div>
              {loadingData ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-2xl" />
              ) : auditLogs.length === 0 ? (
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] py-12 text-center font-bold">No administrative actions logged in database.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-semibold">
                    <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] border-b border-[#E5E7EB] dark:border-[#293342] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3">Admin</th>
                        <th className="p-3">Action</th>
                        <th className="p-3">Target Entity</th>
                        <th className="p-3">Reason</th>
                        <th className="p-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                      {auditLogs.map((log) => (
                        <tr key={log._id} className="hover:bg-slate-50/30 dark:hover:bg-[#19212C]/20 transition">
                          <td className="p-3 font-bold">
                            <div>{log.adminId?.name}</div>
                            <span className="text-[9px] text-slate-400">{log.adminId?.email}</span>
                          </td>
                          <td className="p-3 font-mono font-black text-brand-500 dark:text-brand-400">{log.action}</td>
                          <td className="p-3 font-mono">
                            {log.entityType} ({log.entityId})
                          </td>
                          <td className="p-3 font-semibold">{log.reason || 'None provided'}</td>
                          <td className="p-3 text-slate-400 font-bold">{new Date(log.createdAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'deleted-archived' && (
            <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
              <div>
                <h3 className="font-extrabold text-sm text-[#ef4444] dark:text-[#F8FAFC] uppercase tracking-wider flex items-center gap-2">
                  <Trash2 size={16} />
                  <span>Deleted / Archived Businesses & Users</span>
                </h3>
                <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">
                  A view of all soft-deleted restaurants, grocery stores, riders, and merchant owners. You can restore them to active status here.
                </p>
              </div>

              <div className="space-y-8">
                {/* 1. Restaurants & Grocery Stores */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black uppercase text-slate-400">Archived Stores & Restaurants</h4>
                  {restaurants.filter(r => r.isDeleted).length === 0 && groceryStores.filter(g => g.isDeleted).length === 0 ? (
                    <p className="text-xs text-slate-400 font-bold py-4 text-center bg-slate-50 dark:bg-[#19212C]/20 border border-dashed rounded-xl">No soft-deleted merchants.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-semibold">
                        <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] uppercase text-[9px] tracking-wider">
                          <tr>
                            <th className="p-3">Name</th>
                            <th className="p-3">Type</th>
                            <th className="p-3">Reason</th>
                            <th className="p-3">Deleted At</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                          {[...restaurants.filter(r => r.isDeleted), ...groceryStores.filter(g => g.isDeleted)].map((res) => (
                            <tr key={res._id} className="hover:bg-slate-50/20 dark:hover:bg-[#19212C]/10 transition">
                              <td className="p-3 font-bold">{res.name}</td>
                              <td className="p-3">
                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-650">
                                  {res.type || 'RESTAURANT'}
                                </span>
                              </td>
                              <td className="p-3 max-w-[200px] truncate">{res.deletionReason || 'No reason specified'}</td>
                              <td className="p-3 text-slate-450">{res.deletedAt ? new Date(res.deletedAt).toLocaleDateString() : 'N/A'}</td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => handleRestore('restaurant', res._id)}
                                  className="text-emerald-500 hover:text-emerald-700 text-[10px] font-extrabold uppercase border border-emerald-100 dark:border-emerald-900/30 px-3 py-1 rounded-xl transition hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
                                >
                                  Restore
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 2. Riders */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black uppercase text-slate-400">Archived Riders</h4>
                  {riders.filter(r => r.isDeleted).length === 0 ? (
                    <p className="text-xs text-slate-400 font-bold py-4 text-center bg-slate-50 dark:bg-[#19212C]/20 border border-dashed rounded-xl">No soft-deleted riders.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-semibold">
                        <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] uppercase text-[9px] tracking-wider">
                          <tr>
                            <th className="p-3">Name</th>
                            <th className="p-3">Vehicle</th>
                            <th className="p-3">Reason</th>
                            <th className="p-3">Deleted At</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                          {riders.filter(r => r.isDeleted).map((rider) => (
                            <tr key={rider._id} className="hover:bg-slate-50/20 dark:hover:bg-[#19212C]/10 transition">
                              <td className="p-3 font-bold">{rider.user?.name || 'Rider N/A'}</td>
                              <td className="p-3">{rider.vehicleInfo?.type}</td>
                              <td className="p-3 max-w-[200px] truncate">{rider.deletionReason || 'No reason specified'}</td>
                              <td className="p-3 text-slate-455">{rider.deletedAt ? new Date(rider.deletedAt).toLocaleDateString() : 'N/A'}</td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => handleRestore('rider', rider._id)}
                                  className="text-emerald-500 hover:text-emerald-700 text-[10px] font-extrabold uppercase border border-emerald-100 dark:border-emerald-900/30 px-3 py-1 rounded-xl transition hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
                                >
                                  Restore
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 3. Users & Owners */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black uppercase text-slate-400">Archived Users & Owners</h4>
                  {users.filter(u => u.isDeleted).length === 0 ? (
                    <p className="text-xs text-slate-400 font-bold py-4 text-center bg-slate-50 dark:bg-[#19212C]/20 border border-dashed rounded-xl">No soft-deleted users.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs font-semibold">
                        <thead className="bg-[#F1F3F5] dark:bg-[#19212C] text-[#667085] dark:text-[#AAB4C3] uppercase text-[9px] tracking-wider">
                          <tr>
                            <th className="p-3">Name</th>
                            <th className="p-3">Role</th>
                            <th className="p-3">Reason</th>
                            <th className="p-3">Deleted At</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#293342] text-[#111827] dark:text-[#F8FAFC]">
                          {users.filter(u => u.isDeleted).map((usr) => (
                            <tr key={usr._id} className="hover:bg-slate-50/20 dark:hover:bg-[#19212C]/10 transition">
                              <td className="p-3 font-bold">{usr.name}</td>
                              <td className="p-3 font-black text-[9px] text-slate-450 uppercase">{usr.role}</td>
                              <td className="p-3 max-w-[200px] truncate">{usr.deletionReason || 'No reason specified'}</td>
                              <td className="p-3 text-slate-450">{usr.deletedAt ? new Date(usr.deletedAt).toLocaleDateString() : 'N/A'}</td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => handleRestore('user', usr._id)}
                                  className="text-emerald-500 hover:text-emerald-700 text-[10px] font-extrabold uppercase border border-emerald-100 dark:border-emerald-900/30 px-3 py-1 rounded-xl transition hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
                                >
                                  Restore
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'marketing-banners' && (
            <div className="space-y-6 animate-scale-up">
              {/* Header Actions */}
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                  <h2 className="text-sm font-black uppercase text-slate-800 dark:text-white tracking-wider">Promotional Banners</h2>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Manage active campaign materials, schedules, and analytics.</p>
                </div>
                <button
                  onClick={() => {
                    setEditingBanner(null);
                    setBannerForm({
                      title: '',
                      description: '',
                      sponsorId: adminSponsors[0]?._id || '',
                      desktopImage: '',
                      mobileImage: '',
                      ctaText: 'Order Now',
                      ctaUrl: '/restaurants',
                      placement: 'HOME_HERO',
                      priority: 0,
                      startDate: new Date().toISOString().split('T')[0],
                      endDate: new Date(Date.now() + 7*24*60*60*1000).toISOString().split('T')[0],
                      isActive: true,
                      status: 'DRAFT'
                    });
                    setDesktopPreview('');
                    setMobilePreview('');
                    setIsBannerModalOpen(true);
                  }}
                  className="bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 hover:dark:bg-slate-100 text-white rounded-full px-5 py-2.5 text-xs font-black uppercase flex items-center gap-1.5 transition self-start sm:self-auto"
                >
                  <Plus size={14} />
                  <span>Create Banner</span>
                </button>
              </div>

              {/* Stats Bar */}
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
                {[
                  { label: 'Total Banners', val: adminBanners.length, color: 'text-slate-800 dark:text-white' },
                  { label: 'Active', val: adminBanners.filter(b => b.status === 'ACTIVE').length, color: 'text-emerald-500' },
                  { label: 'Scheduled', val: adminBanners.filter(b => b.status === 'SCHEDULED').length, color: 'text-blue-500' },
                  { label: 'Expired', val: adminBanners.filter(b => b.status === 'EXPIRED').length, color: 'text-rose-500' },
                  { label: 'Impressions', val: adminBanners.reduce((sum, b) => sum + (b.impressions || 0), 0).toLocaleString(), color: 'text-slate-800 dark:text-white' },
                  { label: 'Clicks', val: adminBanners.reduce((sum, b) => sum + (b.clicks || 0), 0).toLocaleString(), color: 'text-slate-800 dark:text-white' },
                  {
                    label: 'CTR Avg',
                    val: (() => {
                      const totalImp = adminBanners.reduce((sum, b) => sum + (b.impressions || 0), 0);
                      const totalCli = adminBanners.reduce((sum, b) => sum + (b.clicks || 0), 0);
                      return totalImp > 0 ? `${((totalCli / totalImp) * 100).toFixed(2)}%` : '0.00%';
                    })(),
                    color: 'text-brand-505 font-black'
                  }
                ].map((s, idx) => (
                  <div key={idx} className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] p-4 rounded-2xl shadow-card text-center space-y-1.5">
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 block">{s.label}</span>
                    <div className={`text-sm font-black ${s.color}`}>{s.val}</div>
                  </div>
                ))}
              </div>

              {loadingMarketing ? (
                <div className="h-44 bg-slate-50 dark:bg-[#19212C]/20 animate-pulse rounded-3xl" />
              ) : adminBanners.length === 0 ? (
                <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-12 text-center shadow-card max-w-md mx-auto space-y-4">
                  <div className="text-4xl">📢</div>
                  <div>
                    <h3 className="font-extrabold text-sm uppercase tracking-wider">No campaigns created yet.</h3>
                    <p className="text-xs text-slate-400 font-semibold mt-1">Create banners to schedule promotional material on home, login, and signup pages.</p>
                  </div>
                  <button
                    onClick={() => setIsBannerModalOpen(true)}
                    className="bg-brand-505 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl uppercase tracking-wider shadow-md hover:bg-brand-600 transition"
                  >
                    Create Your First Campaign
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {adminBanners.map((banner) => {
                    const ctr = banner.impressions > 0 ? ((banner.clicks / banner.impressions) * 100).toFixed(2) : '0.00';
                    const statusColors = {
                      ACTIVE: 'bg-emerald-500 text-white',
                      SCHEDULED: 'bg-blue-500 text-white',
                      EXPIRED: 'bg-rose-500 text-white',
                      PAUSED: 'bg-amber-500 text-white',
                      DRAFT: 'bg-slate-400 text-white'
                    };
                    return (
                      <div key={banner._id} className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl overflow-hidden shadow-card hover:shadow-premium-hover transition flex flex-col justify-between">
                        <div>
                          {/* Banner preview block */}
                          <div className="h-32 bg-slate-100 dark:bg-[#1C2431] relative overflow-hidden select-none border-b border-[#E5E7EB] dark:border-[#293342]">
                            <img src={banner.desktopImage} alt={banner.title} className="w-full h-full object-cover" />
                            <span className={`absolute top-3 right-3 text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${statusColors[banner.status] || 'bg-slate-500'}`}>
                              ● {banner.status}
                            </span>
                            {banner.sponsorId && (
                              <div className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-2 py-1 rounded-lg border border-white/10 text-white">
                                <img src={banner.sponsorId.logo} alt={banner.sponsorId.name} className="w-4 h-4 rounded-full object-cover bg-white" />
                                <span className="text-[9px] font-black uppercase tracking-wider">{banner.sponsorId.name}</span>
                              </div>
                            )}
                          </div>
                          
                          <div className="p-5 space-y-4">
                            <div>
                              <span className="text-[8px] bg-slate-100 dark:bg-[#1C2431] text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded font-black uppercase tracking-wider">
                                {banner.placement} • Priority {banner.priority}
                              </span>
                              <h4 className="font-extrabold text-sm text-slate-900 dark:text-white mt-2 leading-snug line-clamp-1">{banner.title}</h4>
                              <p className="text-[10px] text-slate-400 mt-1 font-semibold line-clamp-2">{banner.description || 'No description provided.'}</p>
                            </div>

                            {/* Analytics Breakdown */}
                            <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-[#1C2431]/40 border border-slate-150/40 dark:border-[#293342]/20 p-3 rounded-2xl text-center">
                              <div>
                                <span className="block text-[8px] text-slate-400 uppercase font-black">Impressions</span>
                                <span className="text-[11px] font-black text-slate-800 dark:text-slate-200">{(banner.impressions || 0).toLocaleString()}</span>
                              </div>
                              <div>
                                <span className="block text-[8px] text-slate-400 uppercase font-black">Clicks</span>
                                <span className="text-[11px] font-black text-slate-800 dark:text-slate-200">{(banner.clicks || 0).toLocaleString()}</span>
                              </div>
                              <div>
                                <span className="block text-[8px] text-slate-400 uppercase font-black">CTR</span>
                                <span className="text-[11px] font-black text-brand-505">{ctr}%</span>
                              </div>
                            </div>

                            {/* Dates details */}
                            <div className="text-[9px] text-slate-400 font-bold flex justify-between">
                              <span>Start: {new Date(banner.startDate).toLocaleDateString()}</span>
                              <span>End: {new Date(banner.endDate).toLocaleDateString()}</span>
                            </div>
                          </div>
                        </div>

                        {/* Card Controls */}
                        <div className="p-4 border-t border-[#E5E7EB] dark:border-[#293342] flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-[#1C2431]/10">
                          <div className="flex gap-1">
                            <button
                              onClick={() => {
                                setEditingBanner(banner);
                                setBannerForm({
                                  title: banner.title,
                                  description: banner.description || '',
                                  sponsorId: banner.sponsorId?._id || banner.sponsorId || '',
                                  desktopImage: banner.desktopImage,
                                  mobileImage: banner.mobileImage || '',
                                  ctaText: banner.ctaText || 'Order Now',
                                  ctaUrl: banner.ctaUrl || '/restaurants',
                                  placement: banner.placement,
                                  priority: banner.priority,
                                  startDate: new Date(banner.startDate).toISOString().split('T')[0],
                                  endDate: new Date(banner.endDate).toISOString().split('T')[0],
                                  isActive: banner.isActive,
                                  status: banner.status
                                });
                                setDesktopPreview(banner.desktopImage);
                                setMobilePreview(banner.mobileImage || '');
                                setIsBannerModalOpen(true);
                              }}
                              className="text-[10px] font-black uppercase text-slate-600 hover:text-slate-800 dark:text-slate-350 dark:hover:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#293342] hover:bg-slate-100/50 transition"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                setPreviewBannerData(banner);
                                setPreviewDevice('desktop');
                                setIsPreviewFrameOpen(true);
                              }}
                              className="text-[10px] font-black uppercase text-slate-600 hover:text-slate-800 dark:text-slate-350 dark:hover:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#293342] hover:bg-slate-100/50 transition flex items-center gap-1"
                            >
                              <Eye size={10} />
                              <span>Preview</span>
                            </button>
                          </div>

                          <div className="flex gap-1.5 items-center">
                            <button
                              onClick={() => handleToggleBannerActive(banner._id, banner.isActive)}
                              className={`text-[9px] font-black uppercase px-2.5 py-1.5 rounded-lg transition ${
                                banner.isActive
                                  ? 'text-amber-600 hover:text-amber-700 bg-amber-50 dark:bg-amber-950/10'
                                  : 'text-emerald-600 hover:text-emerald-700 bg-emerald-50 dark:bg-emerald-950/10'
                              }`}
                            >
                              {banner.isActive ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              onClick={() => handleDuplicateBanner(banner)}
                              title="Duplicate Campaign Draft"
                              className="text-slate-500 hover:text-slate-700 p-1.5 rounded-lg border border-slate-200 dark:border-[#293342] hover:bg-slate-100/50 transition"
                            >
                              <Copy size={12} />
                            </button>
                            <button
                              onClick={() => handleDeleteBanner(banner._id)}
                              className="text-rose-600 hover:text-rose-700 bg-rose-50 dark:bg-rose-950/15 p-1.5 rounded-lg transition"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'marketing-sponsors' && (
            <div className="space-y-6 animate-scale-up">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                  <h2 className="text-sm font-black uppercase text-slate-800 dark:text-white tracking-wider">Brand Sponsors</h2>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Manage registered partner brands and sponsorship assets.</p>
                </div>
                <button
                  onClick={() => {
                    setEditingSponsor(null);
                    setSponsorForm({ name: '', logo: '', website: '', description: '', status: 'ACTIVE' });
                    setSponsorLogoPreview('');
                    setIsSponsorModalOpen(true);
                  }}
                  className="bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 hover:dark:bg-slate-100 text-white rounded-full px-5 py-2.5 text-xs font-black uppercase flex items-center gap-1.5 transition self-start sm:self-auto"
                >
                  <Plus size={14} />
                  <span>Create Sponsor</span>
                </button>
              </div>

              {adminSponsors.length === 0 ? (
                <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] rounded-3xl p-12 text-center shadow-card max-w-md mx-auto space-y-4">
                  <div className="text-4xl">🏢</div>
                  <div>
                    <h3 className="font-extrabold text-sm uppercase tracking-wider">No sponsors registered.</h3>
                    <p className="text-xs text-slate-400 font-semibold mt-1">Register partner brands like Swiggy, Nike, Coca-Cola to link them to banners.</p>
                  </div>
                  <button
                    onClick={() => setIsSponsorModalOpen(true)}
                    className="bg-brand-505 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl uppercase tracking-wider shadow-md hover:bg-brand-600 transition"
                  >
                    Add Your First Sponsor
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
                  {adminSponsors.map((sponsor) => (
                    <div key={sponsor._id} className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-5 shadow-card hover:shadow-premium-hover transition flex flex-col justify-between space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <img src={sponsor.logo} alt={sponsor.name} className="w-12 h-12 rounded-2xl object-cover border border-[#E5E7EB] dark:border-[#293342]" />
                          <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${sponsor.status === 'ACTIVE' ? 'bg-emerald-500 text-white' : 'bg-slate-400 text-white'}`}>
                            {sponsor.status}
                          </span>
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">{sponsor.name}</h4>
                          {sponsor.website && (
                            <a href={sponsor.website} target="_blank" rel="noreferrer" className="text-[10px] text-brand-505 hover:underline truncate block mt-0.5 font-bold">
                              {sponsor.website}
                            </a>
                          )}
                          <p className="text-[10px] text-slate-400 mt-2 font-semibold line-clamp-3">{sponsor.description || 'No description added.'}</p>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-3 border-t border-[#E5E7EB] dark:border-[#293342]">
                        <button
                          onClick={() => {
                            setEditingSponsor(sponsor);
                            setSponsorForm({
                              name: sponsor.name,
                              logo: sponsor.logo,
                              website: sponsor.website || '',
                              description: sponsor.description || '',
                              status: sponsor.status
                            });
                            setSponsorLogoPreview(sponsor.logo);
                            setIsSponsorModalOpen(true);
                          }}
                          className="flex-1 text-[9px] font-black uppercase border border-slate-200 dark:border-[#293342] text-slate-600 hover:text-slate-800 dark:text-slate-350 dark:hover:text-white py-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-[#19212C] transition"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteSponsor(sponsor._id)}
                          className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 p-2 rounded-xl border border-rose-100 dark:border-rose-900/30 transition"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-xl mx-auto">
              <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
                <div>
                  <h3 className="font-extrabold text-sm text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider">Portal Security Settings</h3>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold">Change global operational maintenance switches or system access rules.</p>
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between items-center py-3 border-b border-[#E5E7EB] dark:border-[#293342]">
                    <div>
                      <h4 className="font-bold text-xs text-[#111827] dark:text-[#F8FAFC]">Platform Maintenance Mode</h4>
                      <p className="text-[10px] text-slate-400">Put the platform under scheduled maintenance block.</p>
                    </div>
                    <span className="text-rose-500 font-bold text-xs uppercase">OFF</span>
                  </div>
                  <div className="flex justify-between items-center py-3">
                    <div>
                      <h4 className="font-bold text-xs text-[#111827] dark:text-[#F8FAFC]">Global Rider Auto-Dispatch</h4>
                      <p className="text-[10px] text-slate-400">Enable automated rider scheduling payload matching.</p>
                    </div>
                    <span className="text-emerald-500 font-bold text-xs uppercase">ON</span>
                  </div>
                </div>
              </div>

              {/* SYSTEM MANAGEMENT CARD */}
              <div className="bg-white dark:bg-[#121821] border border-[#E5E7EB] dark:border-[#293342] rounded-3xl p-6 shadow-card space-y-6">
                <div>
                  <h3 className="font-extrabold text-sm text-[#ef4444] uppercase tracking-wider flex items-center gap-2">
                    <Trash2 size={16} />
                    <span>System Management</span>
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-[#AAB4C3] font-semibold font-sans">
                    Destructive operations to reset the platform state or purge database entities.
                  </p>
                </div>
                
                <div className="bg-rose-50/50 dark:bg-rose-950/10 border border-rose-100 dark:border-rose-900/30 p-4 rounded-2xl space-y-3">
                  <div>
                    <h4 className="font-extrabold text-xs text-[#111827] dark:text-white uppercase flex items-center gap-1.5">
                      <span>🚀 Fresh Launch</span>
                      <span className="text-[8px] bg-rose-100 text-rose-700 px-1 rounded uppercase font-black">Development / Demo</span>
                    </h4>
                    <p className="text-[10px] text-[#667085] dark:text-[#AAB4C3] font-semibold mt-1">
                      Reset BLYZO's operational data back to Day 1. This removes all orders, payment history, carts, and test activity logs.
                    </p>
                  </div>
                  
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setResetCustomersOpt(false);
                        setResetConfirmPhrase('');
                        setIsResetModalOpen(true);
                      }}
                      className="bg-rose-650 hover:bg-rose-750 text-white font-extrabold text-[10px] uppercase px-4 py-2.5 rounded-xl transition shadow-sm"
                    >
                      Reset to Launch Day
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {showRejectionModal && (
        <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowRejectionModal(false)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-2xl max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <h3 className="font-extrabold text-slate-900 dark:text-white text-sm uppercase tracking-wider">Reason for Rejection</h3>
            <textarea
              placeholder="e.g. Invalid vehicle documents, details mismatched..."
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-3 text-xs focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#121821] transition text-slate-800 dark:text-white"
            />
            <div className="flex gap-2 text-xs font-bold">
              <button onClick={() => setShowRejectionModal(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] text-slate-700 dark:text-slate-300 py-2.5 rounded-full transition">Cancel</button>
              <button onClick={handleConfirmRejection} className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-full transition shadow-md shadow-rose-650/10">Confirm Reject</button>
            </div>
          </div>
        </div>
      )}

      {showReassignModal && (
        <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowReassignModal(false)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-2xl max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white text-sm uppercase tracking-wider">Reassign Active Delivery</h3>
              <p className="text-[10px] text-slate-400 dark:text-slate-350 font-semibold mt-0.5">Force dispatch order assignment to another online driver.</p>
            </div>
            <form onSubmit={handleConfirmReassign} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-350 uppercase mb-1">Select Online Rider</label>
                <select required value={reassignRiderId} onChange={(e) => setReassignRiderId(e.target.value)} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white">
                  <option value="">-- Choose Driver --</option>
                  {riders.filter(r => r.status === 'ONLINE' && !r.activeOrder && r.approvalStatus === 'APPROVED' && r.isActive).map(r => (
                    <option key={r._id} value={r._id}>{r.user?.name} (⭐ {r.averageRating || '5.0'})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-350 uppercase mb-1">Override Reason</label>
                <textarea required placeholder="e.g. Current rider's vehicle broke down, or delayed assignment" rows={2} value={reassignReason} onChange={(e) => setReassignReason(e.target.value)} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-3 text-xs focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white" />
              </div>
              <div className="flex gap-2 text-xs font-bold pt-2">
                <button type="button" onClick={() => setShowReassignModal(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] text-slate-700 dark:text-slate-300 py-2.5 rounded-full transition">Cancel</button>
                <button type="submit" className="flex-1 bg-slate-900 hover:bg-slate-800 text-white py-2.5 rounded-full transition shadow-md">Confirm Reassign</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteModal && deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setShowDeleteModal(false)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <div>
              <h3 className="font-extrabold text-[#ef4444] text-sm uppercase tracking-wider">Delete {deleteTarget.type}?</h3>
              <p className="text-[10px] text-slate-400 dark:text-slate-350 font-semibold mt-1">This will remove the {deleteTarget.type} from the client app. Historical records will be preserved.</p>
            </div>
            <div className="bg-slate-50 dark:bg-[#19212C] p-3.5 rounded-2xl border border-slate-100 dark:border-[#293342] space-y-1.5 text-xs text-slate-700 dark:text-slate-350 font-semibold leading-relaxed">
              <p>Name: <span className="font-black text-slate-950 dark:text-white">{deleteTarget.name}</span></p>
              {deleteTarget.type === 'restaurant' && (
                <>
                  <p>Owner: {deleteTarget.ownerName}</p>
                  <p>Active Orders: <span className={deleteTarget.activeOrdersCount > 0 ? 'text-red-500 font-bold' : ''}>{deleteTarget.activeOrdersCount}</span></p>
                  <p>Total Orders: {deleteTarget.totalOrdersCount}</p>
                </>
              )}
              {deleteTarget.type === 'rider' && (
                <>
                  <p>Rating: ⭐ {deleteTarget.rating}</p>
                  <p>Total Deliveries: {deleteTarget.totalDeliveries}</p>
                  <p>Active Delivery: <span className={deleteTarget.hasActiveDelivery ? 'text-red-500 font-bold' : ''}>{deleteTarget.hasActiveDelivery ? 'Yes' : 'No'}</span></p>
                </>
              )}
            </div>
            {deleteTarget.type === 'restaurant' && deleteTarget.activeOrdersCount > 0 && (
              <div className="bg-red-50 text-red-700 p-3 rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5">
                <span>⚠ Has {deleteTarget.activeOrdersCount} active orders! Requires override.</span>
              </div>
            )}
            {deleteTarget.type === 'rider' && deleteTarget.hasActiveDelivery && (
              <div className="bg-red-50 text-red-700 p-3 rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5">
                <span>⚠ Rider has active delivery! Requires override.</span>
              </div>
            )}
            <form onSubmit={handleConfirmDelete} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Reason for Deletion</label>
                <textarea required placeholder="Reason for soft delete..." rows={2} value={deletionReason} onChange={(e) => setDeletionReason(e.target.value)} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white" />
              </div>
              {((deleteTarget.type === 'restaurant' && deleteTarget.activeOrdersCount > 0) || (deleteTarget.type === 'rider' && deleteTarget.hasActiveDelivery)) && (
                <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 select-none cursor-pointer">
                  <input type="checkbox" checked={deleteOverride} onChange={(e) => setDeleteOverride(e.target.checked)} className="rounded border-slate-300 text-brand-505 focus:ring-brand-500" />
                  <span>Confirm Admin Override</span>
                </label>
              )}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowDeleteModal(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] text-slate-700 dark:text-slate-300 font-bold py-2.5 rounded-xl text-xs transition">Cancel</button>
                <button type="submit" className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md shadow-red-500/10">Delete {deleteTarget.type}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCouponModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                  <div className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <h3 className="font-extrabold text-slate-950 dark:text-white text-sm uppercase tracking-wider">Create New Promotion</h3>
            <form onSubmit={handleCreateCoupon} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Promo Code</label>
                <input type="text" required placeholder="WELCOME200" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Discount Type</label>
                  <select value={couponForm.discountType} onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white">
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FLAT">Flat Rate (₹)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Value</label>
                  <input type="number" required placeholder="100" value={couponForm.discountValue} onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Max Cap (₹)</label>
                  <input type="number" placeholder="Optional" value={couponForm.maxDiscount} onChange={(e) => setCouponForm({ ...couponForm, maxDiscount: e.target.value })} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white" />
                </div>
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Min Order (₹)</label>
                  <input type="number" placeholder="0" value={couponForm.minOrderValue} onChange={(e) => setCouponForm({ ...couponForm, minOrderValue: e.target.value })} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Expiry Date</label>
                <input type="date" required value={couponForm.expiryDate} onChange={(e) => setCouponForm({ ...couponForm, expiryDate: e.target.value })} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowCouponModal(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] text-slate-700 dark:text-slate-350 font-bold py-2.5 rounded-xl text-xs transition">Cancel</button>
                <button type="submit" className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md">Create Coupon</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Bulk Action Toolbar */}
      {selectedItems.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 dark:bg-[#121821] text-white border border-slate-800 dark:border-[#293342] shadow-2xl rounded-2xl px-6 py-4 z-40 flex items-center gap-6 animate-slide-up">
          <div className="text-xs font-black uppercase tracking-wider">
            <span className="text-brand-400 font-extrabold">{selectedItems.length}</span> Selected
          </div>
          <div className="h-6 w-px bg-slate-800 dark:bg-[#293342]" />
          <div className="flex gap-2 text-xs font-bold uppercase tracking-wider">
            {(activeTab === 'restaurants' || activeTab === 'grocery-stores' || activeTab === 'delivery-partners') && (
              <button
                onClick={() => handleBulkApprove()}
                className="bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold px-4 py-2 rounded-xl transition"
              >
                Approve
              </button>
            )}
            <button
              onClick={() => handleBulkSuspend()}
              className="bg-amber-500 hover:bg-amber-600 text-white font-extrabold px-4 py-2 rounded-xl transition"
            >
              Suspend
            </button>
            <button
              onClick={() => {
                setBulkActionType(activeTab);
                setIsBulkReasonModalOpen(true);
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-4 py-2 rounded-xl transition"
            >
              Delete
            </button>
          </div>
          <button 
            onClick={() => setSelectedItems([])} 
            className="text-[10px] text-slate-400 hover:text-white uppercase font-black tracking-widest pl-2"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Bulk Delete Modal */}
      {isBulkReasonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setIsBulkReasonModalOpen(false)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <div>
              <h3 className="font-extrabold text-[#ef4444] text-sm uppercase tracking-wider">Delete {selectedItems.length} items?</h3>
              <p className="text-[10px] text-slate-400 dark:text-slate-350 font-semibold mt-1">This will remove the selected items from the client app. Historical records are preserved.</p>
            </div>
            
            <form onSubmit={handleBulkDeleteSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Reason for Deletion</label>
                <textarea required placeholder="Specify reason..." rows={2} value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white" />
              </div>
              <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-350 select-none cursor-pointer">
                <input type="checkbox" checked={bulkOverride} onChange={(e) => setBulkOverride(e.target.checked)} className="rounded border-slate-300 text-brand-505 focus:ring-brand-500" />
                <span>Confirm Admin Override</span>
              </label>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsBulkReasonModalOpen(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] text-slate-700 dark:text-slate-300 font-bold py-2.5 rounded-xl text-xs transition">Cancel</button>
                <button type="submit" className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md shadow-red-500/10">Delete {selectedItems.length} Items</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Delete Result Modal */}
      {bulkResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setBulkResult(null)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <div>
              <h3 className="font-extrabold text-slate-950 dark:text-white text-sm uppercase tracking-wider">Bulk Action Results</h3>
              <p className="text-[10px] text-slate-400 dark:text-slate-350 font-semibold mt-1">Summary of execution:</p>
            </div>
            <div className="bg-slate-50 dark:bg-[#19212C] p-4 rounded-2xl space-y-2 text-xs font-bold leading-relaxed border border-slate-100 dark:border-[#293342] text-slate-700 dark:text-slate-300">
              <p className="text-emerald-600">Successfully Deleted: {bulkResult.deletedCount}</p>
              <p className="text-rose-600">Failed / Skipped: {bulkResult.failedCount}</p>
              {bulkResult.results && bulkResult.results.some(r => !r.success) && (
                <div className="mt-2 text-[10px] text-slate-550 dark:text-[#AAB4C3] font-semibold space-y-1">
                  <p className="font-black text-slate-700 dark:text-slate-200 uppercase">Fail details:</p>
                  {bulkResult.results.filter(r => !r.success).map((r, i) => (
                    <p key={i}>ID {r.id}: {r.message}</p>
                  ))}
                </div>
              )}
            </div>
            <button onClick={() => setBulkResult(null)} className="w-full bg-slate-900 hover:bg-slate-850 text-white text-xs font-bold py-2.5 rounded-xl transition">
              Close
            </button>
          </div>
        </div>
      )}

      {/* Sponsor Creation/Edit Modal */}
      {isSponsorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-955/40 backdrop-blur-xs" onClick={() => setIsSponsorModalOpen(false)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <div>
              <h3 className="font-extrabold text-slate-950 dark:text-white text-sm uppercase tracking-wider">
                {editingSponsor ? 'Edit brand sponsor' : 'Create brand sponsor'}
              </h3>
            </div>
            
            <form onSubmit={handleSponsorSubmit} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Sponsor Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Coca-Cola"
                  value={sponsorForm.name}
                  onChange={(e) => setSponsorForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Logo URL / Image Upload</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Logo URL..."
                    value={sponsorForm.logo}
                    onChange={(e) => {
                      setSponsorForm(prev => ({ ...prev, logo: e.target.value }));
                      setSponsorLogoPreview(e.target.value);
                    }}
                    className="flex-1 bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  />
                  <label className="bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] dark:border-[#293342] border border-slate-200 text-slate-700 dark:text-slate-300 font-bold px-3 py-2.5 rounded-xl cursor-pointer text-center select-none shrink-0">
                    Upload
                    <input type="file" accept="image/*" onChange={(e) => handleMarketingImageUpload(e, 'sponsorLogo')} className="hidden" />
                  </label>
                </div>
                {sponsorLogoPreview && (
                  <div className="mt-2 h-10 w-10 rounded-lg overflow-hidden border border-slate-200 dark:border-[#293342] bg-slate-50 dark:bg-[#1C2431] p-1 flex items-center justify-center">
                    <img src={sponsorLogoPreview} alt="Logo preview" className="h-full w-full object-contain" />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Website URL</label>
                <input
                  type="url"
                  placeholder="https://sponsor.com"
                  value={sponsorForm.website}
                  onChange={(e) => setSponsorForm(prev => ({ ...prev, website: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Description</label>
                <textarea
                  placeholder="Brand description details..."
                  rows={2}
                  value={sponsorForm.description}
                  onChange={(e) => setSponsorForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsSponsorModalOpen(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] text-slate-700 dark:text-slate-300 font-bold py-2.5 rounded-xl transition">Cancel</button>
                <button type="submit" className="flex-1 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 font-bold py-2.5 rounded-xl transition shadow-md">{editingSponsor ? 'Update Sponsor' : 'Save Sponsor'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Banner Creation/Edit Modal */}
      {isBannerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-955/40 backdrop-blur-xs" onClick={() => setIsBannerModalOpen(false)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-md w-full relative z-10 max-h-[90vh] overflow-y-auto space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <div>
              <h3 className="font-extrabold text-slate-955 dark:text-white text-sm uppercase tracking-wider">
                {editingBanner ? 'Edit promotional campaign' : 'Create promotional campaign'}
              </h3>
            </div>
            
            <form onSubmit={handleBannerSubmit} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Campaign Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Summer Pizza Carnival 🍕"
                  value={bannerForm.title}
                  onChange={(e) => setBannerForm(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Brand Sponsor</label>
                <select
                  required
                  value={bannerForm.sponsorId}
                  onChange={(e) => setBannerForm(prev => ({ ...prev, sponsorId: e.target.value }))}
                  className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white select-none"
                >
                  <option value="">Select sponsor brand...</option>
                  {adminSponsors.map(s => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Placement</label>
                  <select
                    value={bannerForm.placement}
                    onChange={(e) => setBannerForm(prev => ({ ...prev, placement: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  >
                    <option value="HOME_HERO">HOME_HERO</option>
                    <option value="HOME_MIDDLE">HOME_MIDDLE</option>
                    <option value="HOME_BOTTOM">HOME_BOTTOM</option>
                    <option value="FOOD_HOME">FOOD_HOME</option>
                    <option value="GROCERY_HOME">GROCERY_HOME</option>
                    <option value="LOGIN_PAGE">LOGIN_PAGE</option>
                    <option value="SIGNUP_PAGE">SIGNUP_PAGE</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Priority (Higher First)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g. 5"
                    value={bannerForm.priority}
                    onChange={(e) => setBannerForm(prev => ({ ...prev, priority: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Desktop Banner Image URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Image URL..."
                    value={bannerForm.desktopImage}
                    onChange={(e) => {
                      setBannerForm(prev => ({ ...prev, desktopImage: e.target.value }));
                      setDesktopPreview(e.target.value);
                    }}
                    className="flex-1 bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  />
                  <label className="bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] dark:border-[#293342] border border-slate-200 text-slate-700 dark:text-slate-300 font-bold px-3 py-2.5 rounded-xl cursor-pointer text-center select-none shrink-0">
                    Upload
                    <input type="file" accept="image/*" onChange={(e) => handleMarketingImageUpload(e, 'desktopImage')} className="hidden" />
                  </label>
                </div>
                {desktopPreview && (
                  <div className="mt-2 h-16 rounded-xl overflow-hidden border border-slate-250 bg-slate-50">
                    <img src={desktopPreview} alt="Desktop preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Mobile Banner Image URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Mobile Image URL..."
                    value={bannerForm.mobileImage}
                    onChange={(e) => {
                      setBannerForm(prev => ({ ...prev, mobileImage: e.target.value }));
                      setMobilePreview(e.target.value);
                    }}
                    className="flex-1 bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  />
                  <label className="bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] dark:border-[#293342] border border-slate-200 text-slate-700 dark:text-slate-300 font-bold px-3 py-2.5 rounded-xl cursor-pointer text-center select-none shrink-0">
                    Upload
                    <input type="file" accept="image/*" onChange={(e) => handleMarketingImageUpload(e, 'mobileImage')} className="hidden" />
                  </label>
                </div>
                {mobilePreview && (
                  <div className="mt-2 h-16 w-24 rounded-xl overflow-hidden border border-slate-250 bg-slate-50">
                    <img src={mobilePreview} alt="Mobile preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">CTA Action Text</label>
                  <input
                    type="text"
                    value={bannerForm.ctaText}
                    onChange={(e) => setBannerForm(prev => ({ ...prev, ctaText: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">CTA Target URL</label>
                  <input
                    type="text"
                    value={bannerForm.ctaUrl}
                    onChange={(e) => setBannerForm(prev => ({ ...prev, ctaUrl: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">Start Date</label>
                  <input
                    type="date"
                    required
                    value={bannerForm.startDate}
                    onChange={(e) => setBannerForm(prev => ({ ...prev, startDate: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 dark:text-slate-350 uppercase tracking-wider">End Date</label>
                  <input
                    type="date"
                    required
                    value={bannerForm.endDate}
                    onChange={(e) => setBannerForm(prev => ({ ...prev, endDate: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-[#1C2431] border border-slate-200 dark:border-[#293342] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setIsBannerModalOpen(false)} className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-[#1C2431] text-slate-700 dark:text-slate-300 font-bold py-2.5 rounded-xl transition">Cancel</button>
                <button type="submit" className="flex-1 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 font-bold py-2.5 rounded-xl transition shadow-md">{editingBanner ? 'Update Banner' : 'Publish Banner'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Device Frame Preview Modal */}
      {isPreviewFrameOpen && previewBannerData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-955/40 backdrop-blur-xs" onClick={() => setIsPreviewFrameOpen(false)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-3xl w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <div className="flex justify-between items-center border-b border-[#E5E7EB] dark:border-[#293342] pb-3">
              <div>
                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-950 dark:text-white">Device Layout Preview</h3>
                <p className="text-[10px] text-slate-400 font-semibold">{previewBannerData.title} • {previewBannerData.placement}</p>
              </div>
              <div className="flex bg-slate-100 dark:bg-[#1C2431] p-1 rounded-xl text-[10px] font-black uppercase tracking-wider select-none">
                <button
                  onClick={() => setPreviewDevice('desktop')}
                  className={`px-3 py-1.5 rounded-lg transition ${previewDevice === 'desktop' ? 'bg-white dark:bg-[#121821] text-slate-900 dark:text-white shadow-xs' : 'text-slate-550'}`}
                >
                  Desktop
                </button>
                <button
                  onClick={() => setPreviewDevice('mobile')}
                  className={`px-3 py-1.5 rounded-lg transition ${previewDevice === 'mobile' ? 'bg-white dark:bg-[#121821] text-slate-900 dark:text-white shadow-xs' : 'text-slate-550'}`}
                >
                  Mobile
                </button>
              </div>
            </div>

            {/* Simulated frame rendering */}
            <div className="flex justify-center bg-slate-50 dark:bg-[#0B0F14]/60 p-6 rounded-2xl border border-dashed border-slate-200 dark:border-[#293342]">
              {previewDevice === 'desktop' ? (
                /* Desktop Horizontal Banner */
                <div className="w-full max-w-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white rounded-2xl overflow-hidden h-44 flex items-center justify-between p-6 relative select-none">
                  <div className="absolute inset-0 opacity-20 bg-cover bg-center" style={{ backgroundImage: `url(${previewBannerData.desktopImage})` }} />
                  <div className="relative z-10 max-w-sm space-y-2">
                    {previewBannerData.sponsorId && (
                      <div className="inline-flex items-center gap-1.5 bg-white/15 px-2 py-0.5 rounded-md border border-white/10">
                        <img src={previewBannerData.sponsorId.logo} alt="Sponsor logo" className="w-3.5 h-3.5 rounded-full object-cover bg-white" />
                        <span className="text-[8px] font-black uppercase tracking-wider">{previewBannerData.sponsorId.name}</span>
                      </div>
                    )}
                    <h3 className="font-extrabold text-base tracking-wide uppercase line-clamp-1">{previewBannerData.title}</h3>
                    <p className="text-[10px] opacity-80 font-semibold line-clamp-2">{previewBannerData.description}</p>
                    <button className="bg-brand-505 text-white font-extrabold text-[9px] uppercase tracking-wider px-4 py-2 rounded-lg shadow-sm mt-1.5">
                      {previewBannerData.ctaText || 'Order Now'}
                    </button>
                  </div>
                  <div className="h-28 w-28 rounded-xl overflow-hidden shadow-md shrink-0 z-10 hidden sm:block">
                    <img src={previewBannerData.desktopImage} alt="Desktop element" className="h-full w-full object-cover" />
                  </div>
                </div>
              ) : (
                /* Mobile Vertical Banner Frame */
                <div className="w-64 bg-slate-900 text-white rounded-3xl overflow-hidden h-96 flex flex-col justify-between p-5 relative select-none shadow-lg border-4 border-slate-805">
                  <div className="absolute inset-0 opacity-30 bg-cover bg-center" style={{ backgroundImage: `url(${previewBannerData.mobileImage || previewBannerData.desktopImage})` }} />
                  <div className="flex justify-between items-start z-10">
                    {previewBannerData.sponsorId && (
                      <div className="inline-flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-white/10">
                        <img src={previewBannerData.sponsorId.logo} alt="Sponsor logo" className="w-3.5 h-3.5 rounded-full object-cover bg-white" />
                        <span className="text-[8px] font-black uppercase tracking-wider">{previewBannerData.sponsorId.name}</span>
                      </div>
                    )}
                    <span className="text-[8px] bg-white/10 px-2 py-0.5 rounded uppercase font-black text-slate-300">Sponsored</span>
                  </div>
                  <div className="space-y-2 z-10 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 rounded-b-2xl -mx-3 -mb-3 pt-8">
                    <h3 className="font-extrabold text-sm tracking-wide uppercase line-clamp-1">{previewBannerData.title}</h3>
                    <p className="text-[9px] opacity-85 font-semibold line-clamp-2">{previewBannerData.description}</p>
                    <button className="w-full bg-brand-505 text-white font-black text-[9px] uppercase tracking-wider py-2 rounded-lg text-center shadow-md">
                      {previewBannerData.ctaText || 'Order Now'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB] dark:border-[#293342]">
              <button
                onClick={() => setIsPreviewFrameOpen(false)}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 font-bold px-5 py-2.5 rounded-xl text-xs transition"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fresh Launch Confirmation Modal */}
      {isResetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setIsResetModalOpen(false)} />
          <div className="bg-white dark:bg-[#121821] rounded-3xl border border-slate-100 dark:border-[#293342] shadow-2xl p-6 max-w-sm w-full relative z-10 space-y-4 animate-scale-up text-slate-800 dark:text-slate-200">
            <div>
              <h3 className="font-extrabold text-[#ef4444] text-sm uppercase tracking-wider flex items-center gap-1.5">
                <span>🚀 Start BLYZO from Day 1?</span>
              </h3>
              <p className="text-[10px] text-slate-400 dark:text-slate-350 font-semibold mt-1">
                This will remove existing test activity and reset the platform's operational data.
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-[#19212C] p-4 rounded-2xl border border-slate-150 dark:border-[#293342] space-y-1.5 text-[10px] text-slate-650 dark:text-slate-350 font-bold leading-relaxed">
              <p className="text-slate-900 dark:text-white font-black">THIS WILL WIPE:</p>
              <p className="flex items-center gap-1.5 text-rose-600">✓ Orders & History</p>
              <p className="flex items-center gap-1.5 text-rose-600">✓ Razorpay Payment Logs</p>
              <p className="flex items-center gap-1.5 text-rose-600">✓ Customer Shopping Carts</p>
              <p className="flex items-center gap-1.5 text-rose-600">✓ In-App Notifications</p>
              <p className="flex items-center gap-1.5 text-rose-600">✓ Rider Location Coordinates</p>
              <p className="flex items-center gap-1.5 text-rose-600">✓ Platform Activity/Audit Logs</p>
              <p className="flex items-center gap-1.5 text-rose-600">✓ Temporary Cache & Session Keys</p>
              <p className="text-slate-900 font-black pt-1">WILL PRESERVE:</p>
              <p className="flex items-center gap-1.5 text-emerald-600">✓ Approved Restaurants & Groceries</p>
              <p className="flex items-center gap-1.5 text-emerald-600">✓ Menu Items & Catalog Products</p>
              <p className="flex items-center gap-1.5 text-emerald-600">✓ Delivery Partner Profiles</p>
              <p className="flex items-center gap-1.5 text-emerald-600">✓ System Admin Credentials</p>
            </div>

            <form onSubmit={handleSystemReset} className="space-y-4">
              {/* Optional Customers Reset Toggle */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-150 flex items-center justify-between">
                <div>
                  <span className="block text-[10px] font-black text-slate-900 uppercase">Reset Customer Accounts</span>
                  <span className="block text-[8px] text-slate-400 font-semibold mt-0.5">Delete customer profiles and addresses.</span>
                </div>
                <input
                  type="checkbox"
                  checked={resetCustomersOpt}
                  onChange={(e) => setResetCustomersOpt(e.target.checked)}
                  className="rounded border-slate-350 text-brand-505 focus:ring-brand-500 cursor-pointer"
                />
              </div>

              {resetCustomersOpt && (
                <div className="bg-red-50 text-red-700 p-3 rounded-xl text-[9px] font-black uppercase tracking-wider">
                  ⚠️ WARNING: This will permanently remove all registered customer accounts and their saved address profiles.
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">
                  Type <span className="text-slate-900 font-black">START FRESH</span> to confirm
                </label>
                <input
                  type="text"
                  required
                  placeholder="START FRESH"
                  value={resetConfirmPhrase}
                  onChange={(e) => setResetConfirmPhrase(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-black uppercase tracking-widest focus:outline-none focus:border-brand-500 text-center transition text-slate-800"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(false)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetConfirmPhrase !== 'START FRESH' || isResetting}
                  className={`flex-1 font-bold py-2.5 rounded-xl text-xs transition shadow-md ${
                    resetConfirmPhrase === 'START FRESH' && !isResetting
                      ? 'bg-rose-650 hover:bg-rose-750 text-white shadow-rose-500/10'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                  }`}
                >
                  {isResetting ? 'Resetting...' : 'Reset Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
