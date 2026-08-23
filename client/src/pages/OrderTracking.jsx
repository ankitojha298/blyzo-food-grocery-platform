import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import api from '../utils/api.js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Clock, Phone, MessageSquare, AlertCircle, RefreshCw } from 'lucide-react';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

// Premium Tailwind-styled markers using L.divIcon
const createMarkerIcon = (color, label) => L.divIcon({
  html: `<div class="flex flex-col items-center">
           <div class="px-2.5 py-1 text-[9px] font-bold text-white bg-slate-900 rounded-md shadow-md mb-0.5 border border-slate-800 whitespace-nowrap">${label}</div>
           <div class="w-8 h-8 rounded-full ${color} text-white flex items-center justify-center border-2 border-white shadow-lg font-bold">
             📍
           </div>
         </div>`,
  className: 'custom-div-icon',
  iconSize: [50, 50],
  iconAnchor: [25, 50]
});

const TIMELINE_STEPS = [
  { status: 'PLACED', label: 'Order Placed' },
  { status: 'CONFIRMED', label: 'Restaurant Confirmed' },
  { status: 'PREPARING', label: 'Food Preparing' },
  { status: 'READY_FOR_PICKUP', label: 'Ready for Pickup' },
  { status: 'RIDER_ASSIGNED', label: 'Rider Assigned' },
  { status: 'PICKED_UP', label: 'Food Picked Up' },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { status: 'DELIVERED', label: 'Delivered' }
];

export const OrderTracking = () => {
  const { id, orderId } = useParams();
  const targetOrderId = id || orderId;

  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  
  // Real-time coordinates and socket refs
  const [riderCoords, setRiderCoords] = useState(null);
  const [socketConnected, setSocketConnected] = useState(true);

  // Map DOM references
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);

  // Core API loader
  const fetchOrderDetails = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const res = await api.get(`/orders/${targetOrderId}`);
      if (res.data.success && res.data.order) {
        setOrder(res.data.order);
        if (res.data.order.riderCoordinates?.lat) {
          setRiderCoords([res.data.order.riderCoordinates.lat, res.data.order.riderCoordinates.lng]);
        }
        setErrorMessage('');
      } else {
        setErrorMessage('Failed to load details from the server response.');
      }
    } catch (error) {
      console.error('Error fetching order details for tracker:', error.message);
      if (error.response?.status === 401) {
        setErrorMessage('Your session has expired. Please sign in again.');
      } else if (error.response?.status === 404) {
        setErrorMessage('We couldn\'t find an active order with this reference ID.');
      } else {
        setErrorMessage('Connection error. Retrying status sync...');
      }
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    if (!targetOrderId) {
      setErrorMessage('No order ID provided.');
      setLoading(false);
      return;
    }

    fetchOrderDetails(true);

    // Establish WebSocket Connection with error safety
    let socketInstance = null;
    try {
      socketInstance = io(SOCKET_URL, {
        withCredentials: true,
        reconnectionAttempts: 3,
        timeout: 5000
      });

      socketInstance.on('connect', () => {
        console.log('🔌 Connected to Sockets for tracking.');
        setSocketConnected(true);
        socketInstance.emit('join_room', `order:${targetOrderId}`);
      });

      socketInstance.on('connect_error', (err) => {
        console.warn('🔌 Socket connection failed. Falling back to HTTP polling:', err.message);
        setSocketConnected(false);
      });

      socketInstance.on('order_status_updated', (data) => {
        console.log(`🛎️ Socket status update: ${data.status}`);
        setOrder(prev => prev ? { ...prev, status: data.status } : null);
        if (data.status === 'DELIVERED') {
          fetchOrderDetails();
        }
      });

      socketInstance.on('rider_location_updated', (coords) => {
        console.log('📍 Socket Rider Location update:', coords);
        if (coords && coords.lat) {
          setRiderCoords([coords.lat, coords.lng]);
        }
      });

      socketInstance.on('rider:location:update', (data) => {
        console.log('📍 Structured location update event:', data);
        if (data && data.latitude) {
          setRiderCoords([data.latitude, data.longitude]);
        }
      });

      socketInstance.on('rider_assigned', (data) => {
        console.log('🚴 Rider assigned socket alert:', data);
        if (data.coords?.lat) {
          setRiderCoords([data.coords.lat, data.coords.lng]);
        }
        fetchOrderDetails();
      });
    } catch (sockErr) {
      console.warn('Socket connection crashed on init. Bypassing socket gateway:', sockErr.message);
      setSocketConnected(false);
    }

    // HTTP Polling Fallback Interval running every 10s
    const pollingInterval = setInterval(() => {
      console.log('🔄 Polling order status via HTTP fallback...');
      fetchOrderDetails();
    }, 10000);

    return () => {
      if (socketInstance) {
        socketInstance.disconnect();
      }
      clearInterval(pollingInterval);
    };
  }, [targetOrderId]);

  // Leaflet initialization and update effect
  useEffect(() => {
    if (loading || !order || !mapRef.current) return;

    // 1. Destroy existing map instance to guarantee clean setup
    if (mapInstanceRef.current) {
      try {
        mapInstanceRef.current.remove();
      } catch (err) {
        console.warn('Leaflet instance teardown exception:', err);
      }
      mapInstanceRef.current = null;
    }

    // 2. Direct DOM cleanup to clear residual bound parameters (StrictMode safety)
    const container = mapRef.current;
    if (container._leaflet_id) {
      container._leaflet_id = null;
    }

    // 3. Extract coordinates
    const restLat = order.restaurant?.location?.coordinates?.[1] || 12.9716;
    const restLng = order.restaurant?.location?.coordinates?.[0] || 77.5946;
    const restCoords = [restLat, restLng];

    const custLat = order.deliveryAddress?.coordinates?.lat || 12.9716;
    const custLng = order.deliveryAddress?.coordinates?.lng || 77.5946;
    const custCoords = [custLat, custLng];
    
    const mapCenter = riderCoords || [
      (restCoords[0] + custCoords[0]) / 2,
      (restCoords[1] + custCoords[1]) / 2
    ];

    // 4. Create vanilla Leaflet map instance
    try {
      const map = L.map(container).setView(mapCenter, 13);
      mapInstanceRef.current = map;

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);

      // Add Restaurant Marker
      L.marker(restCoords, {
        icon: createMarkerIcon('bg-slate-900', order.restaurant?.name || 'Restaurant')
      }).addTo(map);

      // Add Customer Marker
      L.marker(custCoords, {
        icon: createMarkerIcon('bg-emerald-600', 'You')
      }).addTo(map);

      // Add Rider Marker if coordinates are active
      if (riderCoords) {
        L.marker(riderCoords, {
          icon: createMarkerIcon('bg-brand-500 animate-bounce', 'Rider')
        }).addTo(map);
      }

      // Add Polyline route
      const polylinePoints = riderCoords ? [riderCoords, custCoords] : [restCoords, custCoords];
      L.polyline(polylinePoints, {
        color: '#e11d48',
        weight: 3,
        dashArray: '5, 10'
      }).addTo(map);
    } catch (leafletInitError) {
      console.error('Failed to initialize vanilla Leaflet map:', leafletInitError);
    }

    return () => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch (err) {
          console.warn('Leaflet cleanup teardown exception:', err);
        }
        mapInstanceRef.current = null;
      }
    };
  }, [loading, order?._id, riderCoords]);

  const getStepIndex = (currentStatus) => {
    const statuses = TIMELINE_STEPS.map(s => s.status);
    if (['CANCELLED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'DELIVERY_FAILED'].includes(currentStatus)) {
      return -1;
    }
    return statuses.indexOf(currentStatus);
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6 animate-pulse">
        <div className="bg-slate-200 h-96 rounded-3xl w-full" />
        <div className="h-6 bg-slate-200 rounded w-1/4" />
        <div className="h-4 bg-slate-200 rounded w-1/2" />
      </div>
    );
  }

  if (errorMessage || !order) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 px-4">
        <div className="bg-white rounded-3xl shadow-premium border border-slate-100 max-w-sm w-full p-8 text-center space-y-6">
          <div className="mx-auto bg-rose-50 text-rose-500 w-12 h-12 rounded-full flex items-center justify-center">
            <AlertCircle size={24} />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-extrabold text-slate-800 text-base">We couldn't load this page</h3>
            <p className="text-xs text-slate-500 font-semibold">{errorMessage || 'Order tracking details are currently unavailable.'}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => fetchOrderDetails(true)}
              className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 rounded-full text-xs transition flex items-center justify-center gap-1.5"
            >
              <RefreshCw size={12} />
              <span>Retry</span>
            </button>
            <button
              onClick={() => navigate('/')}
              className="flex-1 bg-brand-500 text-white font-bold py-2 rounded-full text-xs hover:bg-brand-600 transition"
            >
              Go Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeStepIdx = getStepIndex(order.status);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* Websocket indicator banner if connection drops */}
      {!socketConnected && (
        <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl px-4 py-2 text-[10px] font-bold flex items-center gap-1.5">
          <AlertCircle size={14} />
          <span>Live tracking temporarily unavailable (Socket disconnected). Swapping to HTTP polling fallback...</span>
        </div>
      )}

      {/* Overview stats header */}
      <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Tracking Code</span>
          <h2 className="text-lg font-bold text-slate-900">{order.orderId}</h2>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Clock className="text-brand-500 animate-pulse" size={20} />
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Estimated Delivery</span>
              <p className="text-sm font-bold text-slate-800">{order.eta ? `${order.eta} mins` : 'Calculating...'}</p>
            </div>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Status</span>
            <p className="text-sm font-black text-brand-500 uppercase">{order.status?.replace(/_/g, ' ')}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Real-time Leaflet Map Display */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-4 border border-slate-100 shadow-card h-96 sm:h-[450px] relative overflow-hidden">
          {/* Vanilla Map Container DOM Ref */}
          <div ref={mapRef} className="w-full h-full rounded-2xl relative z-10 bg-slate-50 border border-slate-100" style={{ minHeight: '380px' }} />
        </div>

        {/* Status Tracker timeline sidebar */}
        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-card space-y-6 flex flex-col justify-between">
          
          {/* Vertical Stepper Timeline */}
          <div className="space-y-4">
            <h3 className="font-extrabold text-slate-900 text-sm uppercase tracking-wider mb-2">Delivery Progress</h3>
            
            {['CANCELLED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'DELIVERY_FAILED'].includes(order.status) ? (
              <div className="bg-rose-50 border border-rose-200 text-rose-600 rounded-xl p-4 text-xs font-semibold">
                ⚠️ Order Delivery Aborted: Status is {order.status}
              </div>
            ) : (
              <div className="relative border-l-2 border-slate-100 ml-4 pl-6 space-y-5 py-1">
                {TIMELINE_STEPS.map((step, idx) => {
                  const isCompleted = idx <= activeStepIdx;
                  const isActive = idx === activeStepIdx;

                  return (
                    <div key={step.status} className="relative flex items-start gap-3">
                      {/* Circle Dot */}
                      <span className={`absolute -left-[31px] w-4 h-4 rounded-full border-2 bg-white flex items-center justify-center transition duration-200 ${isCompleted ? 'border-brand-500 bg-brand-500' : 'border-slate-200'}`}>
                        {isCompleted && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>

                      <div className="text-xs">
                        <h4 className={`font-bold ${isActive ? 'text-brand-500 text-sm' : isCompleted ? 'text-slate-800' : 'text-slate-400'}`}>
                          {step.label}
                        </h4>
                        {isActive && <p className="text-[10px] text-slate-400 mt-0.5 font-medium">Real-time updates active...</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Rider contact widget */}
          {order.assignedRider && (
            <div className="border-t border-slate-100 pt-4 mt-4 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="bg-brand-50 text-brand-600 font-bold p-2.5 rounded-full text-xs">🚴</div>
                  <div>
                    <h5 className="font-bold text-slate-800 text-xs">{order.assignedRider.user?.name}</h5>
                    <p className="text-[10px] text-slate-500 font-medium">{order.assignedRider.vehicleInfo?.plateNumber}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-1.5">
                  <button className="bg-slate-100 hover:bg-slate-200 p-2 rounded-full text-slate-600 transition">
                    <Phone size={14} />
                  </button>
                  <button className="bg-slate-100 hover:bg-slate-200 p-2 rounded-full text-slate-600 transition">
                    <MessageSquare size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
};
