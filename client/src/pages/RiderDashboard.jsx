import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import api from '../utils/api.js';
import { ToggleLeft, ToggleRight, Sparkles, Navigation, CheckCircle2, XCircle, DollarSign, Clock, MapPin } from 'lucide-react';
import { toast } from 'react-hot-toast';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const RiderDashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  const [isOnline, setIsOnline] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);
  const [deliveryRequest, setDeliveryRequest] = useState(null);
  
  const [earnings, setEarnings] = useState(0);
  const [deliveriesCount, setDeliveriesCount] = useState(0);
  const [socket, setSocket] = useState(null);
  const [riderProfile, setRiderProfile] = useState(null);

  // Preferred Restaurant Partnership states (Section 21)
  const [activeTab, setActiveTab] = useState('overview'); // overview, restaurants
  const [networkRestaurants, setNetworkRestaurants] = useState({
    myRestaurants: [],
    pendingInvites: [],
    sentRequests: [],
    availableRestaurants: []
  });
  const [loadingRest, setLoadingRest] = useState(false);

  const fetchNetworkRestaurants = async () => {
    setLoadingRest(true);
    try {
      const res = await api.get('/restaurants/rider/associations');
      setNetworkRestaurants(res.data);
    } catch (err) {
      console.error('Failed to load preferred restaurant details:', err.message);
    } finally {
      setLoadingRest(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'restaurants') {
      fetchNetworkRestaurants();
    }
  }, [activeTab]);

  const handleApplyToRestaurant = async (restaurantId) => {
    try {
      await api.post('/restaurants/rider/associations/request', { restaurantId });
      toast.success('Preferred partner application submitted successfully! 🍽️');
      fetchNetworkRestaurants();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit application');
    }
  };

  const handleAcceptInvite = async (associationId) => {
    try {
      await api.patch(`/restaurants/rider/associations/${associationId}/accept`);
      toast.success('Invite accepted! You are now listed as preferred. 🚴');
      fetchNetworkRestaurants();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to accept invite');
    }
  };

  const handleDeclineInvite = async (associationId) => {
    try {
      await api.patch(`/restaurants/rider/associations/${associationId}/decline`);
      toast.success('Invite declined.');
      fetchNetworkRestaurants();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to decline invite');
    }
  };

  useEffect(() => {
    if (!user || user.role !== 'DELIVERY_PARTNER') {
      navigate('/login');
      return;
    }
    fetchRiderProfile();

    const socketInstance = io(SOCKET_URL);
    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [user]);

  useEffect(() => {
    if (!socket || !riderProfile) return;

    // Join specialized rider socket room
    socket.emit('join_room', `rider:${riderProfile._id}`);

    // Listen for new delivery requests
    socket.on('new_delivery_request', (request) => {
      console.log('🚴 Real-time task incoming socket alert:', request);
      setDeliveryRequest(request);
    });

    // Start coordinate reporting if online and busy on a delivery
    let gpsInterval = null;
    if (isOnline && activeOrder && activeOrder.restaurant && activeOrder.deliveryAddress) {
      // Simulate rider moving from restaurant to customer coordinates
      let step = 0;
      const startLat = activeOrder.restaurant.location?.coordinates?.[1] || 12.9716;
      const startLng = activeOrder.restaurant.location?.coordinates?.[0] || 77.5946;
      const endLat = activeOrder.deliveryAddress.coordinates?.lat || 12.9716;
      const endLng = activeOrder.deliveryAddress.coordinates?.lng || 77.5946;

      gpsInterval = setInterval(() => {
        step += 1;
        const progress = Math.min(step / 10, 1); // 10 steps to reach destination
        
        const currentLat = startLat + (endLat - startLat) * progress;
        const currentLng = startLng + (endLng - startLng) * progress;

        console.log(`🚴 Reporting GPS location: [Lat: ${currentLat}, Lng: ${currentLng}]`);

        socket.emit('update_location', {
          riderId: riderProfile._id,
          lat: currentLat,
          lng: currentLng,
          orderId: activeOrder._id
        });

        if (progress === 1) {
          clearInterval(gpsInterval);
        }
      }, 5000); // report every 5 seconds
    }

    return () => {
      if (gpsInterval) clearInterval(gpsInterval);
    };
  }, [socket, riderProfile, activeOrder, isOnline]);

  const fetchRiderProfile = async () => {
    try {
      const res = await api.get('/auth/me');
      const rider = res.data.rider;
      setRiderProfile(rider);
      if (rider) {
        setEarnings(rider.totalEarnings || 0);
        setIsOnline(rider.status === 'ONLINE' || rider.status === 'ON_DELIVERY');
        setDeliveriesCount(Math.max(0, Math.round((rider.totalEarnings || 0) / 45)));
      }
      if (rider?.activeOrder) {
        // Fetch active order details
        const orderRes = await api.get(`/orders/${rider.activeOrder}`);
        setActiveOrder(orderRes.data.order);
      }
    } catch (err) {
      console.error('Failed to load rider details:', err.message);
    }
  };

  const handleToggleOnline = async () => {
    // Toggle state locally
    setIsOnline(!isOnline);
  };

  const handleAcceptRequest = async () => {
    if (!deliveryRequest) return;
    try {
      // Transition backend order status to PICKED_UP or start lifecycle
      const orderId = deliveryRequest.orderId;
      const res = await api.put(`/orders/${orderId}/status`, { status: 'PICKED_UP' });
      
      setActiveOrder(res.data.order);
      setDeliveryRequest(null);
      setDeliveriesCount(prev => prev + 1);
    } catch (err) {
      console.error('Failed to accept request:', err.message);
    }
  };

  const handleRejectRequest = () => {
    setDeliveryRequest(null);
  };

  const handleMarkStep = async (status) => {
    if (!activeOrder) return;
    try {
      const res = await api.put(`/orders/${activeOrder._id}/status`, { status });
      setActiveOrder(res.data.order);
      
      if (status === 'DELIVERED') {
        // Reset active order, add earnings
        setEarnings(prev => prev + activeOrder.deliveryFee);
        setActiveOrder(null);
        fetchRiderProfile();
      }
    } catch (err) {
      console.error('Step update failed:', err.message);
    }
  };

  if (riderProfile && (riderProfile.approvalStatus !== 'APPROVED' || !riderProfile.isActive)) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 dark:bg-[#0B0F14] px-4">
        <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-3xl shadow-premium max-w-sm w-full p-8 text-center space-y-6">
          <div className="mx-auto bg-amber-50 text-amber-500 w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold">
            ⚠️
          </div>

          <div className="space-y-1.5">
            <h2 className="text-base font-black text-slate-900 tracking-tight">Application Status</h2>

            {riderProfile.approvalStatus === 'PENDING' && (
              <div className="space-y-2">
                <span className="inline-block bg-amber-50 text-amber-600 border border-amber-205 font-bold px-3 py-1 rounded-full text-[9px] uppercase tracking-wider">
                  🟡 Pending Admin Approval
                </span>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed pt-2">
                  You cannot start receiving deliveries until your account is approved by BLYZO administration.
                </p>
              </div>
            )}

            {riderProfile.approvalStatus === 'REJECTED' && (
              <div className="space-y-2">
                <span className="inline-block bg-rose-50 text-rose-600 border border-rose-205 font-bold px-3 py-1 rounded-full text-[9px] uppercase tracking-wider">
                  🔴 Application Rejected
                </span>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed pt-2">
                  Reason: <span className="text-rose-600 font-bold">{riderProfile.rejectionReason || 'Vehicle registration details mismatched.'}</span>
                </p>
              </div>
            )}

            {riderProfile.approvalStatus === 'APPROVED' && !riderProfile.isActive && (
              <div className="space-y-2">
                <span className="inline-block bg-rose-50 text-rose-600 border border-rose-205 font-bold px-3 py-1 rounded-full text-[9px] uppercase tracking-wider">
                  🔴 Account Suspended
                </span>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed pt-2">
                  Your delivery partner portal has been suspended. Please reach out to customer support to reactivate your status.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-6">
      
      {/* Header Profile Switcher */}
      <div className="bg-white rounded-3xl p-5 border border-slate-100 dark:border-[#293342] shadow-card flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-slate-900 flex items-center justify-center text-white text-lg font-black">
            {user?.name.charAt(0)}
          </div>
          <div>
            <h1 className="font-extrabold text-slate-800 text-sm">Good evening, {user?.name} 👋</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase">{riderProfile?.vehicleInfo?.plateNumber}</p>
          </div>
        </div>

        <button onClick={handleToggleOnline} className="focus:outline-none transition">
          {isOnline ? (
            <div className="flex items-center gap-1.5 text-emerald-500 font-bold text-xs">
              <span>ONLINE</span>
              <ToggleRight size={28} className="text-emerald-500 fill-emerald-500" />
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-slate-400 font-bold text-xs">
              <span>OFFLINE</span>
              <ToggleLeft size={28} />
            </div>
          )}
        </button>
      </div>

      {/* Tabs Sub-Navigation */}
      <div className="flex bg-slate-100 dark:bg-[#19212C] p-1 rounded-xl text-[10px] font-black text-slate-500 dark:text-[#AAB4C3] shadow-inner w-full uppercase tracking-wider border border-transparent dark:border-[#293342]">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex-1 py-2 rounded-lg transition ${activeTab === 'overview' ? 'bg-white dark:bg-[#121821] text-slate-955 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white'}`}
        >
          Overview & Map
        </button>
        <button
          onClick={() => setActiveTab('restaurants')}
          className={`flex-1 py-2 rounded-lg transition ${activeTab === 'restaurants' ? 'bg-white dark:bg-[#121821] text-slate-955 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#AAB4C3] hover:text-slate-800 dark:hover:text-white'}`}
        >
          My Restaurant Partners
        </button>
      </div>

      {activeTab === 'overview' && (
        <>
          {/* Main Earnings/Deliveries stats card */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1 text-[#111827] dark:text-[#F8FAFC]">
              <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Earnings</span>
              <div className="text-base font-black text-slate-800 flex items-center justify-center text-emerald-600">
                <DollarSign size={14} />
                <span>{earnings}</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1 text-[#111827] dark:text-[#F8FAFC]">
              <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Deliveries</span>
              <div className="text-base font-black text-slate-800 flex items-center justify-center gap-1">
                <span>{deliveriesCount}</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-4 shadow-card text-center space-y-1 text-[#111827] dark:text-[#F8FAFC]">
              <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Rating</span>
              <div className="text-base font-black text-slate-800 flex items-center justify-center text-amber-500">
                <span>4.8</span>
              </div>
            </div>
          </div>

          {/* Active order panel or idle state */}
          {activeOrder ? (
            <div className="bg-white dark:bg-[#121821] rounded-3xl p-5 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-5 text-[#111827] dark:text-[#F8FAFC]">
              <div className="flex justify-between items-start border-b border-slate-100 dark:border-[#293342] pb-3">
                <div>
                  <span className="text-[9px] uppercase font-bold text-brand-500 tracking-wider">Active Delivery Tasks</span>
                  <h3 className="font-bold text-slate-800 text-sm mt-0.5">{activeOrder.restaurant.name}</h3>
                </div>
                <span className="bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded text-[9px]">
                  {activeOrder.orderId}
                </span>
              </div>

              <div className="space-y-4 text-xs font-semibold text-slate-600">
                <div className="flex gap-2">
                  <MapPin size={16} className="text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Pickup Point</span>
                    <p>{activeOrder.restaurant.address}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Navigation size={16} className="text-brand-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Delivery Point</span>
                    <p>{activeOrder.deliveryAddress.streetAddress}</p>
                  </div>
                </div>
                {activeOrder.deliveryInstructions && (
                  <div className="bg-slate-50 dark:bg-[#19212C] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-xl p-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-350 font-medium">
                    💬: "{activeOrder.deliveryInstructions}"
                  </div>
                )}
                
                <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/40 p-3 rounded-2xl border border-default text-[10px] font-bold text-secondary">
                  <span>Order Total: ₹{activeOrder.total}</span>
                  <span className={`px-1.5 py-0.5 rounded uppercase ${
                    activeOrder.payment?.method === 'COD'
                      ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400'
                      : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-450'
                  }`}>
                    {activeOrder.payment?.method === 'COD' ? '💵 Collect Cash (COD)' : '✓ Paid Online'}
                  </span>
                </div>
              </div>

              {/* Stepper Buttons */}
              <div className="space-y-2 border-t border-slate-100 dark:border-[#293342] pt-4">
                {activeOrder.status === 'RIDER_ASSIGNED' && (
                  <button
                    onClick={() => handleMarkStep('PICKED_UP')}
                    className="w-full bg-slate-800 text-white font-bold py-3 rounded-full text-xs hover:bg-slate-900 transition"
                  >
                    Start Pickup / Arrived at Restaurant
                  </button>
                )}
                {activeOrder.status === 'PICKED_UP' && (
                  <button
                    onClick={() => handleMarkStep('OUT_FOR_DELIVERY')}
                    className="w-full bg-slate-800 text-white font-bold py-3 rounded-full text-xs hover:bg-slate-900 transition"
                  >
                    Food Picked Up - Out for Delivery
                  </button>
                )}
                {activeOrder.status === 'OUT_FOR_DELIVERY' && (
                  <button
                    onClick={() => handleMarkStep('DELIVERED')}
                    className="w-full bg-brand-500 text-white font-bold py-3 rounded-full text-xs hover:bg-brand-600 transition shadow-md shadow-brand-500/10"
                  >
                    Confirm Food Delivered
                  </button>
                )}
              </div>

            </div>
          ) : (
            <div className="text-center py-12 bg-white dark:bg-[#121821] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-3xl p-6 shadow-card text-slate-450 dark:text-slate-400">
              <Clock size={36} className="mx-auto mb-2 animate-pulse text-brand-500" />
              <p className="text-xs font-semibold text-slate-500">
                {isOnline ? "You're ready for your first delivery." : "Waiting for incoming tasks (Go online to receive jobs)."}
              </p>
            </div>
          )}
        </>
      )}

      {activeTab === 'restaurants' && (
        <div className="space-y-6 animate-scale-up">
          {/* Preferred Restaurant Partners */}
          <div className="bg-white dark:bg-[#121821] rounded-3xl p-5 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-4 text-[#111827] dark:text-[#F8FAFC]">
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm">My Restaurant Partners</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Approved Partnerships</p>
            </div>

            {loadingRest ? (
              <div className="h-28 bg-slate-50 animate-pulse rounded-2xl" />
            ) : networkRestaurants.myRestaurants.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold py-6 text-center">No associated restaurant partners yet.</p>
            ) : (
              <div className="space-y-2">
                {networkRestaurants.myRestaurants.map((assoc) => (
                  <div key={assoc._id} className="bg-slate-50 dark:bg-[#19212C] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-3.5 flex justify-between items-center text-slate-800 dark:text-white">
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-xs">{assoc.restaurant?.name}</h4>
                      <p className="text-[9px] text-slate-400 font-semibold mt-0.5">⭐ {assoc.restaurant?.rating || '4.0'} • {assoc.restaurant?.address}</p>
                    </div>
                    <span className="bg-emerald-50 text-emerald-600 font-black px-2 py-0.5 rounded-full text-[8px] uppercase tracking-wider border border-emerald-100">
                      Active
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Invites from Restaurants */}
          <div className="bg-white dark:bg-[#121821] rounded-3xl p-5 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-4 text-[#111827] dark:text-[#F8FAFC]">
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm">Incoming Partnership Invites</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Requests to join preferred pools</p>
            </div>

            {loadingRest ? (
              <div className="h-28 bg-slate-50 animate-pulse rounded-2xl" />
            ) : networkRestaurants.pendingInvites.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold py-4 text-center">No incoming invites.</p>
            ) : (
              <div className="space-y-2">
                {networkRestaurants.pendingInvites.map((assoc) => (
                  <div key={assoc._id} className="bg-slate-50 dark:bg-[#19212C] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-3.5 flex justify-between items-center text-slate-800 dark:text-white">
                    <div className="max-w-[60%]">
                      <h4 className="font-extrabold text-slate-900 text-xs truncate">{assoc.restaurant?.name}</h4>
                      <p className="text-[9px] text-slate-400 font-semibold mt-0.5">wants you as a preferred rider</p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => handleDeclineInvite(assoc._id)}
                        className="bg-white hover:bg-rose-50 border border-rose-150 text-rose-500 px-2.5 py-1 rounded-xl transition text-[9px] font-black uppercase"
                      >
                        Decline
                      </button>
                      <button
                        onClick={() => handleAcceptInvite(assoc._id)}
                        className="bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1 rounded-xl transition text-[9px] font-black uppercase"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Available Restaurants to Apply to */}
          <div className="bg-white dark:bg-[#121821] rounded-3xl p-5 border border-slate-100 dark:border-[#293342] dark:border-[#293342] shadow-card space-y-4 text-[#111827] dark:text-[#F8FAFC]">
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm">Apply to Restaurants</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Join a restaurant's preferred delivery team</p>
            </div>

            {loadingRest ? (
              <div className="h-28 bg-slate-50 animate-pulse rounded-2xl" />
            ) : networkRestaurants.availableRestaurants.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold py-4 text-center">No available restaurants found.</p>
            ) : (
              <div className="space-y-2">
                {networkRestaurants.availableRestaurants.map((rest) => (
                  <div key={rest._id} className="bg-slate-50 dark:bg-[#19212C] border border-slate-100 dark:border-[#293342] dark:border-[#293342] rounded-2xl p-3.5 flex justify-between items-center text-slate-800 dark:text-white">
                    <div className="max-w-[60%]">
                      <h4 className="font-extrabold text-slate-900 text-xs truncate">{rest.name}</h4>
                      <p className="text-[9px] text-slate-400 font-semibold mt-0.5">Rating: ⭐ {rest.rating || '4.0'}</p>
                    </div>
                    <button
                      onClick={() => handleApplyToRestaurant(rest._id)}
                      className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-xl transition text-[9px] font-black uppercase shrink-0"
                    >
                      Apply Partner
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Task Request Popup Overlay Alert */}
      {deliveryRequest && (
        <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" />
          
          <div className="bg-white rounded-3xl p-6 border border-slate-100 dark:border-[#293342] shadow-2xl max-w-sm w-full relative z-10 space-y-4 animate-scale-up">
            <div className="flex items-center gap-1.5 text-brand-600 font-extrabold text-xs uppercase tracking-wider mb-1">
              <Sparkles size={14} className="animate-spin" />
              <span>New Task Available</span>
            </div>
            
            <div>
              <h3 className="font-extrabold text-slate-950 text-base">{deliveryRequest.restaurantName}</h3>
              <p className="text-xs text-slate-500 font-semibold mt-0.5">Est. Payout: <b>₹{deliveryRequest.estimatedEarnings}</b> • Distance: <b>{deliveryRequest.distance} km</b></p>
            </div>

            <div className="space-y-2 border-t border-slate-100 dark:border-[#293342] pt-3 text-xs font-semibold text-slate-600">
              <div className="flex gap-1.5">
                <span className="text-slate-400 shrink-0">From:</span>
                <span className="truncate">{deliveryRequest.restaurantAddress}</span>
              </div>
              <div className="flex gap-1.5">
                <span className="text-slate-400 shrink-0">To:</span>
                <span className="truncate">{deliveryRequest.customerAddress}</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleRejectRequest}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-2.5 rounded-full text-xs transition"
              >
                Reject
              </button>
              <button
                onClick={handleAcceptRequest}
                className="flex-1 bg-brand-500 hover:bg-brand-600 text-white font-bold py-2.5 rounded-full text-xs transition flex items-center justify-center gap-1"
              >
                <CheckCircle2 size={12} />
                <span>Accept</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
