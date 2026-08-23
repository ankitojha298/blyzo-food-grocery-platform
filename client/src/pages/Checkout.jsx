import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { clearCart } from '../store/cartSlice.js';
import api from '../utils/api.js';
import { 
  MapPin, 
  Plus, 
  ShieldCheck, 
  CreditCard, 
  ChevronRight, 
  Loader2, 
  Sparkles, 
  AlertTriangle,
  CheckCircle2,
  Smartphone,
  Landmark,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const SAVED_ADDRESSES = [
  { id: '1', label: 'Home', streetAddress: 'Flat 302, Green Glen Layout, Bellandur', city: 'Bengaluru', coordinates: { lat: 12.9716, lng: 77.5946 } },
  { id: '2', label: 'Work', streetAddress: 'RMZ Ecospace, Outer Ring Road', city: 'Bengaluru', coordinates: { lat: 12.9260, lng: 77.6762 } }
];

const PAYMENT_OPTIONS = [
  { id: 'upi', name: 'UPI / VPA', desc: 'Google Pay, PhonePe, Paytm, BHIM UPI', icon: '⚡' },
  { id: 'card', name: 'Credit / Debit Cards', desc: 'Visa, Mastercard, RuPay, Amex', icon: '💳' },
  { id: 'netbanking', name: 'Net Banking', desc: 'Select from major Indian banks', icon: '🏛️' },
  { id: 'cod', name: 'Cash on Delivery', desc: 'Pay at your doorstep with Cash/UPI', icon: '💵' }
];

const MAJOR_BANKS = [
  { id: 'SBI', name: 'State Bank of India', logo: '🏛️' },
  { id: 'HDFC', name: 'HDFC Bank', logo: '🏦' },
  { id: 'ICICI', name: 'ICICI Bank', logo: '💳' },
  { id: 'AXIS', name: 'Axis Bank', logo: '🏛️' }
];

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export const Checkout = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const cart = useSelector((state) => state.cart);

  const [step, setStep] = useState(1); // 1: Address, 2: Payment
  const [selectedAddress, setSelectedAddress] = useState(SAVED_ADDRESSES[0]);
  const [instructions, setInstructions] = useState('');
  const [newAddressForm, setNewAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState({ label: 'Home', street: '', city: 'Bengaluru' });
  
  const [orderError, setOrderError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [upiProvider, setUpiProvider] = useState('gpay'); // gpay, phonepe, paytm, generic
  const [upiId, setUpiId] = useState('');
  
  // Card states
  const [cardForm, setCardForm] = useState({
    number: '',
    expiry: '',
    cvv: '',
    holder: ''
  });
  const [cardErrors, setCardErrors] = useState({});

  // Net banking state
  const [selectedBank, setSelectedBank] = useState('SBI');

  // Dev controls
  const [simulateFailure, setSimulateFailure] = useState(false);

  // Mobile order summary expanded state
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(false);

  // Payment states overlay control
  const [paymentStatus, setPaymentStatus] = useState('idle'); // idle, processing, verifying, success, failed, delayed

  const isTestMode = import.meta.env.VITE_PAYMENT_MODE === 'test';

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
    }
    if (cart.items.length === 0) {
      navigate('/');
    }
  }, [isAuthenticated, cart.items.length]);

  const handleAddNewAddress = (e) => {
    e.preventDefault();
    const addressObj = {
      id: String(Date.now()),
      label: newAddress.label,
      streetAddress: newAddress.street,
      city: newAddress.city,
      coordinates: { lat: 12.9716, lng: 77.5946 }
    };
    setSelectedAddress(addressObj);
    setNewAddressForm(false);
  };

  const formatCardNumber = (value) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || '';
    const parts = [];

    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }

    if (parts.length > 0) {
      return parts.join(' ');
    } else {
      return v;
    }
  };

  const formatExpiry = (value) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    if (v.length >= 2) {
      return `${v.slice(0, 2)}/${v.slice(2, 4)}`;
    }
    return v;
  };

  const validateCardForm = () => {
    const errors = {};
    const cleanNumber = cardForm.number.replace(/\s+/g, '');
    
    if (cleanNumber.length !== 16 || !/^\d+$/.test(cleanNumber)) {
      errors.number = 'Invalid card number';
    }

    const expiryParts = cardForm.expiry.split('/');
    if (expiryParts.length !== 2) {
      errors.expiry = 'Invalid expiry date';
    } else {
      const month = parseInt(expiryParts[0], 10);
      const year = parseInt(expiryParts[1], 10);
      const currentYear = parseInt(new Date().getFullYear().toString().slice(-2), 10);
      const currentMonth = new Date().getMonth() + 1;

      if (isNaN(month) || isNaN(year) || month < 1 || month > 12) {
        errors.expiry = 'Invalid expiry date';
      } else if (year < currentYear || (year === currentYear && month < currentMonth)) {
        errors.expiry = 'Card is expired';
      }
    }

    if (cardForm.cvv.length !== 3 || !/^\d+$/.test(cardForm.cvv)) {
      errors.cvv = 'CVV must contain 3 digits';
    }

    if (!cardForm.holder.trim()) {
      errors.holder = 'Card holder name is required';
    }

    setCardErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Test checkout execution (when VITE_PAYMENT_MODE === 'test')
  const handleTestCheckout = async () => {
    if (paymentMethod === 'upi' && upiProvider === 'generic') {
      if (!upiId.trim() || !upiId.includes('@')) {
        setOrderError('Please enter a valid UPI ID (e.g. test@upi).');
        return;
      }
    }

    if (paymentMethod === 'card') {
      const isValid = validateCardForm();
      if (!isValid) return;
    }

    setPaymentStatus('processing');
    setOrderError('');

    const orderPayload = {
      restaurantId: cart.restaurant._id,
      items: cart.items,
      deliveryAddress: {
        streetAddress: selectedAddress.streetAddress,
        city: selectedAddress.city,
        coordinates: selectedAddress.coordinates
      },
      couponCode: cart.coupon?.code || null,
      deliveryInstructions: instructions
    };

    try {
      const response = await api.post('/payments/test/create', {
        orderData: orderPayload,
        method: paymentMethod,
        simulateStatus: simulateFailure ? 'FAILED' : 'SUCCESS'
      });

      // Clear card input states for security
      setCardForm({ number: '', expiry: '', cvv: '', holder: '' });

      if (response.data.success && response.data.paymentStatus === 'SUCCESS') {
        const orderDoc = response.data.order;
        setPaymentStatus('success');
        
        setTimeout(() => {
          dispatch(clearCart());
          navigate(`/payment/success?orderId=${orderDoc._id}&orderNumber=${orderDoc.orderId}&restaurantName=${encodeURIComponent(cart.restaurant?.name || 'Restaurant')}&total=${orderDoc.total}&paymentMethod=${paymentMethod.toUpperCase()}`);
        }, 1800);
      } else {
        setOrderError(response.data.message || 'Payment simulation failed.');
        setPaymentStatus('failed');
      }

    } catch (err) {
      setOrderError(err.response?.data?.message || 'Failed to process simulated test payment.');
      setPaymentStatus('failed');
    }
  };

  // Production Razorpay flow (when VITE_PAYMENT_MODE !== 'test')
  const handleRazorpayCheckout = async () => {
    if (paymentMethod === 'upi') {
      if (!upiId.trim() || !upiId.includes('@')) {
        setOrderError('Please enter a valid UPI ID (e.g. name@bank).');
        return;
      }
    }

    setPaymentStatus('processing');
    setOrderError('');

    const orderPayload = {
      restaurantId: cart.restaurant._id,
      items: cart.items,
      deliveryAddress: {
        streetAddress: selectedAddress.streetAddress,
        city: selectedAddress.city,
        coordinates: selectedAddress.coordinates
      },
      couponCode: cart.coupon?.code || null,
      deliveryInstructions: instructions,
      paymentMethod
    };

    // 1. Cash on Delivery (COD) Flow
    if (paymentMethod === 'cod') {
      try {
        const orderRes = await api.post('/orders', orderPayload);
        const { orderData, total, order: orderDoc } = orderRes.data;

        setPaymentStatus('success');
        setTimeout(() => {
          dispatch(clearCart());
          navigate(`/payment/success?orderId=${orderDoc._id}&orderNumber=${orderDoc.orderId}&restaurantName=${encodeURIComponent(cart.restaurant?.name || 'Restaurant')}&total=${total}&paymentMethod=COD`);
        }, 1800);
      } catch (err) {
        setOrderError(err.response?.data?.message || 'Failed to place Cash on Delivery order.');
        setPaymentStatus('failed');
      }
      return;
    }

    // 2. Online Razorpay Flow
    try {
      const orderRes = await api.post('/orders', orderPayload);
      const { orderId, razorpayOrderId, keyId, total } = orderRes.data;

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setOrderError('Failed to load Razorpay Checkout script. Please check your connection.');
        setPaymentStatus('failed');
        return;
      }

      const options = {
        key: keyId,
        amount: total * 100,
        currency: 'INR',
        name: 'BLYZO',
        description: `Payment for order ${orderId}`,
        order_id: razorpayOrderId,
        handler: async (response) => {
          setPaymentStatus('verifying');
          try {
            const verifyPayload = {
              orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature
            };

            const verifyRes = await api.post('/orders/verify', verifyPayload);
            if (verifyRes.data.success && verifyRes.data.order) {
              const orderDoc = verifyRes.data.order;
              setPaymentStatus('success');
              
              setTimeout(() => {
                dispatch(clearCart());
                navigate(`/payment/success?orderId=${orderDoc._id}&orderNumber=${orderDoc.orderId}&restaurantName=${encodeURIComponent(cart.restaurant?.name || 'Restaurant')}&total=${total}&paymentMethod=${paymentMethod.toUpperCase()}`);
              }, 1800);
            } else {
              setOrderError('Payment verification failed.');
              setPaymentStatus('failed');
            }
          } catch (verifyErr) {
            setPaymentStatus('delayed');
          }
        },
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || '',
          method: paymentMethod,
          ...(paymentMethod === 'upi' && { vpa: upiId })
        },
        theme: {
          color: '#f04438'
        },
        modal: {
          ondismiss: () => {
            setPaymentStatus('idle');
            setOrderError('Payment dismissed by user.');
          }
        }
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.open();

    } catch (err) {
      setOrderError(err.response?.data?.message || 'Failed to initiate checkout order.');
      setPaymentStatus('failed');
    }
  };

  const handleCheckoutClick = () => {
    if (isTestMode) {
      handleTestCheckout();
    } else {
      handleRazorpayCheckout();
    }
  };

  const activePaymentOption = PAYMENT_OPTIONS.find(o => o.id === paymentMethod);

  return (
    <div className="min-h-screen bg-background text-primary transition-colors duration-250 pb-20">
      
      {/* Test Mode warning banner */}
      {isTestMode && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 py-2.5 px-4 text-center">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
            <span className="bg-amber-500 text-white rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
              🧪 Test Mode
            </span>
            <span>Payments are simulated for testing. No real money will be charged.</span>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        
        {/* Stepper progress block */}
        <div className="flex items-center gap-3 text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest pb-2">
          <button onClick={() => setStep(1)} className={`transition hover:text-primary ${step === 1 ? 'text-brand-505 font-black border-b-2 border-brand-505 pb-1' : ''}`}>
            1. Delivery Address
          </button>
          <ChevronRight size={14} className="opacity-50" />
          <span className={step === 2 ? 'text-brand-505 font-black border-b-2 border-brand-505 pb-1' : ''}>
            2. Payment Options
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          
          {/* Main settings column */}
          <div className="lg:col-span-2 space-y-6">
            
            {step === 1 && (
              <div className="bg-card rounded-3xl p-6 border border-default shadow-sm space-y-6">
                <h2 className="text-base font-black flex items-center gap-2.5 uppercase tracking-wide">
                  <MapPin className="text-brand-505" size={18} />
                  Choose Delivery Address
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {SAVED_ADDRESSES.map((addr) => (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddress(addr)}
                      className={`p-5 rounded-2xl border-2 transition cursor-pointer space-y-2 relative ${
                        selectedAddress.id === addr.id 
                          ? 'border-brand-505 bg-brand-50/10 dark:bg-brand-950/10' 
                          : 'border-default bg-surface hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-350 font-bold px-2 py-0.5 rounded text-[9px] uppercase tracking-wider">
                          {addr.label}
                        </span>
                        {selectedAddress.id === addr.id && (
                          <span className="text-brand-505">✓</span>
                        )}
                      </div>
                      <p className="text-xs text-secondary font-medium leading-relaxed">
                        {addr.streetAddress}, {addr.city}
                      </p>
                    </div>
                  ))}
                  
                  <button
                    onClick={() => setNewAddressForm(true)}
                    className="p-5 rounded-2xl border-2 border-dashed border-default hover:border-brand-505 text-muted hover:text-brand-505 transition text-center flex flex-col items-center justify-center gap-2 bg-surface dark:bg-slate-900/10"
                  >
                    <Plus size={20} />
                    <span className="text-xs font-bold uppercase tracking-wider">New Address</span>
                  </button>
                </div>

                {newAddressForm && (
                  <form onSubmit={handleAddNewAddress} className="bg-slate-50 dark:bg-slate-900/30 rounded-2xl p-5 border border-default space-y-4 animate-scale-up">
                    <h4 className="text-xs font-black text-secondary uppercase tracking-wider">Add Custom Destination</h4>
                    <div className="grid grid-cols-1 gap-3">
                      <input
                        type="text"
                        placeholder="Label (e.g. Friend's Place)"
                        value={newAddress.label}
                        onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                        className="bg-surface dark:bg-[#161E29] text-primary border border-default dark:border-[#293342] rounded-xl p-3 text-xs font-semibold focus:outline-none focus:border-brand-505 placeholder-[#98A2B3] dark:placeholder-[#94A3B8]"
                        required
                      />
                      <input
                        type="text"
                        placeholder="Street Address, House/Flat Number"
                        value={newAddress.street}
                        onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                        className="bg-surface dark:bg-[#161E29] text-primary border border-default dark:border-[#293342] rounded-xl p-3 text-xs font-semibold focus:outline-none focus:border-brand-505 placeholder-[#98A2B3] dark:placeholder-[#94A3B8]"
                        required
                      />
                    </div>
                    <button type="submit" className="bg-brand-505 hover:bg-brand-600 text-white rounded-xl px-5 py-2.5 text-xs font-black uppercase tracking-wider transition">
                      Save & Use Address
                    </button>
                  </form>
                )}

                {/* Delivery instructions */}
                <div className="space-y-2 border-t border-default pt-6">
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider">Instructions for Delivery Partner</label>
                  <textarea
                    placeholder="e.g. Ring the bell, gate code 403, drop at reception..."
                    rows={2.5}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full bg-surface dark:bg-[#161E29] border border-[#D0D5DD] dark:border-[#293342] text-primary rounded-2xl p-4 text-xs font-semibold focus:outline-none focus:border-brand-505 placeholder-[#98A2B3] dark:placeholder-[#94A3B8] transition"
                  />
                </div>

                <button
                  onClick={() => setStep(2)}
                  disabled={!selectedAddress}
                  className="w-full bg-brand-505 hover:bg-brand-600 text-white font-black py-4 rounded-full text-xs uppercase tracking-widest transition disabled:opacity-50 shadow-md shadow-brand-500/10"
                >
                  Proceed to Payment Selection
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="bg-card rounded-3xl p-6 sm:p-8 border border-default shadow-sm space-y-6">
                
                <div>
                  <h2 className="text-base font-black flex items-center gap-2.5 uppercase tracking-wide">
                    <CreditCard className="text-brand-505" size={18} />
                    Choose Payment Method
                  </h2>
                  <p className="text-xs text-muted font-semibold mt-1">Configure your mock or live gateway settlement method.</p>
                </div>

                {orderError && (
                  <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-rose-600 dark:text-rose-450 rounded-2xl px-4 py-3 text-xs font-bold animate-shake">
                    ⚠️ {orderError}
                  </div>
                )}

                {/* Selection cards list */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {PAYMENT_OPTIONS.map((opt) => (
                    <div
                      key={opt.id}
                      onClick={() => {
                        setPaymentMethod(opt.id);
                        setOrderError('');
                      }}
                      className={`p-4 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between ${
                        paymentMethod === opt.id 
                          ? 'border-brand-505 bg-brand-50/5 dark:bg-brand-950/10' 
                          : 'border-default bg-surface hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{opt.icon}</span>
                        <div>
                          <span className="font-black text-xs uppercase tracking-wide block">{opt.name}</span>
                          <span className="text-[10px] text-muted font-semibold block mt-0.5">{opt.desc}</span>
                        </div>
                      </div>
                      
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors ${
                        paymentMethod === opt.id ? 'border-brand-505 bg-brand-505 text-white' : 'border-slate-300 dark:border-[#293342]'
                      }`}>
                        {paymentMethod === opt.id && <span className="text-[9px] font-black">✓</span>}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Sub-panels for payments */}
                
                {/* 1. UPI Sub-panel */}
                {paymentMethod === 'upi' && (
                  <div className="bg-slate-50 dark:bg-[#161E29]/50 border border-default rounded-2xl p-5 space-y-4 animate-scale-up">
                    <span className="text-[10px] font-black text-secondary uppercase tracking-wider block">
                      Choose UPI Provider
                    </span>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { id: 'gpay', name: 'Google Pay', logo: '📱' },
                        { id: 'phonepe', name: 'PhonePe', logo: '🟣' },
                        { id: 'paytm', name: 'Paytm', logo: '🔵' },
                        { id: 'generic', name: 'UPI ID', logo: '⚡' }
                      ].map((prov) => (
                        <button
                          key={prov.id}
                          type="button"
                          onClick={() => setUpiProvider(prov.id)}
                          className={`p-3 rounded-xl border text-xs font-bold transition flex flex-col items-center gap-1.5 ${
                            upiProvider === prov.id 
                              ? 'border-brand-505 bg-white dark:bg-[#121821] text-brand-505' 
                              : 'border-default bg-surface text-secondary hover:border-slate-350'
                          }`}
                        >
                          <span className="text-lg">{prov.logo}</span>
                          <span>{prov.name}</span>
                        </button>
                      ))}
                    </div>

                    {upiProvider === 'generic' ? (
                      <div className="space-y-2">
                        <label className="block text-[9px] font-bold text-[#667085] uppercase tracking-wider">Generic UPI ID / VPA</label>
                        <input
                          type="text"
                          placeholder="test@upi"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          className="w-full bg-white dark:bg-[#161E29] text-primary border border-[#D0D5DD] dark:border-[#293342] rounded-xl p-3 text-xs font-semibold focus:outline-none focus:border-brand-505 placeholder-[#98A2B3] dark:placeholder-[#94A3B8]"
                        />
                        <p className="text-[9px] text-slate-400 font-medium">For simulated test mode, you can type <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded">test@upi</code>.</p>
                      </div>
                    ) : (
                      <div className="p-3 bg-white dark:bg-[#121821] rounded-xl border border-default text-[11px] font-semibold text-secondary flex items-center justify-between">
                        <span>Simulating direct client launch redirect:</span>
                        <span className="text-brand-505 font-bold uppercase text-[9px]">
                          📱 Direct {upiProvider.toUpperCase()} Link
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. CARD Sub-panel (Redesign with animated/styled Card preview) */}
                {paymentMethod === 'card' && (
                  <div className="bg-slate-50 dark:bg-[#161E29]/50 border border-default rounded-2xl p-5 space-y-6 animate-scale-up">
                    
                    {/* Live Preview Card */}
                    <div className="max-w-xs mx-auto w-full h-44 rounded-2xl bg-gradient-to-tr from-rose-500 via-brand-500 to-amber-500 p-5 text-white flex flex-col justify-between shadow-lg relative overflow-hidden select-none">
                      <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full blur-xl translate-x-4 -translate-y-4" />
                      
                      <div className="flex justify-between items-start">
                        <span className="font-black text-sm uppercase tracking-widest italic text-white/90">BLYZO</span>
                        <span className="bg-white/20 rounded px-1.5 py-0.5 text-[8px] font-bold tracking-widest uppercase">
                          Simulated Card
                        </span>
                      </div>

                      <div className="font-mono text-base tracking-widest py-2 text-center text-white/95">
                        {cardForm.number ? cardForm.number : '•••• •••• •••• ••••'}
                      </div>

                      <div className="flex justify-between items-center text-[10px] uppercase font-bold text-white/80">
                        <div>
                          <span className="text-[8px] block opacity-60">Holder</span>
                          <span className="truncate max-w-[150px] block">{cardForm.holder || 'ANKIT OJHA'}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[8px] block opacity-60">Expiry</span>
                          <span>{cardForm.expiry || 'MM/YY'}</span>
                        </div>
                      </div>
                    </div>

                    {isTestMode && (
                      <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3.5 space-y-1.5 text-xs text-amber-600 dark:text-amber-400 font-semibold leading-relaxed">
                        <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-wider font-black">
                          <span>🧪 Test Card Credentials</span>
                        </div>
                        <p>Number: <code className="bg-white dark:bg-slate-800 px-1 rounded font-bold font-mono">4111 1111 1111 1111</code> | Expiry: <code className="bg-white dark:bg-slate-800 px-1 rounded font-bold font-mono">12/30</code> | CVV: <code className="bg-white dark:bg-slate-800 px-1 rounded font-bold font-mono">123</code></p>
                      </div>
                    )}

                    {/* Inputs form */}
                    <div className="grid grid-cols-2 gap-4">
                      
                      <div className="col-span-2 space-y-1.5">
                        <label className="block text-[10px] font-bold text-[#667085] uppercase tracking-wider">Card Number</label>
                        <input
                          type="text"
                          maxLength="19"
                          placeholder="4111 1111 1111 1111"
                          value={cardForm.number}
                          onChange={(e) => setCardForm({ ...cardForm, number: formatCardNumber(e.target.value) })}
                          className={`w-full bg-white dark:bg-[#161E29] text-primary border rounded-xl p-3 text-xs font-semibold focus:outline-none focus:border-brand-505 placeholder-[#98A2B3] dark:placeholder-[#94A3B8] ${
                            cardErrors.number ? 'border-rose-500' : 'border-[#D0D5DD] dark:border-[#293342]'
                          }`}
                        />
                        {cardErrors.number && <p className="text-[9px] text-rose-500 font-bold">{cardErrors.number}</p>}
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-[#667085] uppercase tracking-wider">Expiry (MM/YY)</label>
                        <input
                          type="text"
                          maxLength="5"
                          placeholder="12/30"
                          value={cardForm.expiry}
                          onChange={(e) => setCardForm({ ...cardForm, expiry: formatExpiry(e.target.value) })}
                          className={`w-full bg-white dark:bg-[#161E29] text-primary border rounded-xl p-3 text-xs font-semibold focus:outline-none focus:border-brand-505 placeholder-[#98A2B3] dark:placeholder-[#94A3B8] ${
                            cardErrors.expiry ? 'border-rose-500' : 'border-[#D0D5DD] dark:border-[#293342]'
                          }`}
                        />
                        {cardErrors.expiry && <p className="text-[9px] text-rose-500 font-bold">{cardErrors.expiry}</p>}
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-[#667085] uppercase tracking-wider">CVV (3 digits)</label>
                        <input
                          type="password"
                          maxLength="3"
                          placeholder="•••"
                          value={cardForm.cvv}
                          onChange={(e) => setCardForm({ ...cardForm, cvv: e.target.value.replace(/\D/g, '') })}
                          className={`w-full bg-white dark:bg-[#161E29] text-primary border rounded-xl p-3 text-xs font-semibold focus:outline-none focus:border-brand-505 placeholder-[#98A2B3] dark:placeholder-[#94A3B8] ${
                            cardErrors.cvv ? 'border-rose-500' : 'border-[#D0D5DD] dark:border-[#293342]'
                          }`}
                        />
                        {cardErrors.cvv && <p className="text-[9px] text-rose-500 font-bold">{cardErrors.cvv}</p>}
                      </div>

                      <div className="col-span-2 space-y-1.5">
                        <label className="block text-[10px] font-bold text-[#667085] uppercase tracking-wider">Name on Card</label>
                        <input
                          type="text"
                          placeholder="ANKIT OJHA"
                          value={cardForm.holder}
                          onChange={(e) => setCardForm({ ...cardForm, holder: e.target.value.toUpperCase() })}
                          className={`w-full bg-white dark:bg-[#161E29] text-primary border rounded-xl p-3 text-xs font-semibold focus:outline-none focus:border-brand-505 placeholder-[#98A2B3] dark:placeholder-[#94A3B8] ${
                            cardErrors.holder ? 'border-rose-500' : 'border-[#D0D5DD] dark:border-[#293342]'
                          }`}
                        />
                        {cardErrors.holder && <p className="text-[9px] text-rose-500 font-bold">{cardErrors.holder}</p>}
                      </div>

                    </div>

                  </div>
                )}

                {/* 3. Net Banking Sub-panel */}
                {paymentMethod === 'netbanking' && (
                  <div className="bg-slate-50 dark:bg-[#161E29]/50 border border-default rounded-2xl p-5 space-y-4 animate-scale-up">
                    <span className="text-[10px] font-black text-secondary uppercase tracking-wider block">
                      Select Your Bank
                    </span>
                    
                    <div className="grid grid-cols-2 gap-3">
                      {MAJOR_BANKS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setSelectedBank(b.id)}
                          className={`p-3 rounded-xl border text-xs font-bold transition flex items-center gap-2.5 ${
                            selectedBank === b.id 
                              ? 'border-brand-505 bg-white dark:bg-[#121821] text-brand-505 shadow-sm' 
                              : 'border-default bg-surface text-secondary hover:border-slate-350'
                          }`}
                        >
                          <span className="text-base">{b.logo}</span>
                          <span>{b.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Secure certificate info */}
                <div className="bg-slate-50 dark:bg-[#161E29]/30 border border-default rounded-2xl p-4 flex gap-3 text-secondary text-[11px] leading-relaxed font-semibold">
                  <ShieldCheck size={18} className="shrink-0 text-emerald-500" />
                  <p>BLYZO secures payment via industry standard verification routines. We do not store PINs, CVVs, bank passwords or other sensitive auth records.</p>
                </div>

                {/* Sandbox simulator controls */}
                {isTestMode && paymentMethod !== 'cod' && (
                  <div className="border-t border-default pt-4 flex flex-col gap-2">
                    <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-wider">
                      <AlertTriangle size={12} />
                      <span>Simulated Sandbox Control</span>
                    </div>
                    
                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer select-none bg-rose-500/5 dark:bg-rose-950/10 border border-rose-200 dark:border-rose-900/30 text-rose-600 dark:text-rose-450 p-3.5 rounded-xl">
                      <input
                        type="checkbox"
                        checked={simulateFailure}
                        onChange={(e) => setSimulateFailure(e.target.checked)}
                        className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                      <span>Simulate Transaction Failure (For Error Testing)</span>
                    </label>
                  </div>
                )}

                {/* Actions buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t border-default">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-205 text-slate-705 dark:text-slate-300 font-bold py-3.5 rounded-full text-xs uppercase tracking-wider transition border border-default"
                  >
                    Back to Address
                  </button>

                  <button
                    onClick={handleCheckoutClick}
                    className="flex-2 bg-brand-505 hover:bg-brand-600 text-white font-black py-3.5 rounded-full text-xs uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-md shadow-brand-500/10"
                  >
                    <span>Pay ₹{cart.total} via {activePaymentOption?.name || 'Gateway'}</span>
                  </button>
                </div>

              </div>
            )}

          </div>

          {/* Sidebar Summary Cart */}
          <div className="bg-card text-primary rounded-3xl p-6 border border-default shadow-sm space-y-4 h-fit sticky top-24">
            
            {/* Desktop header */}
            <div className="flex justify-between items-center pb-2 border-b border-default">
              <h3 className="font-bold text-primary text-sm uppercase tracking-wide">Order Summary</h3>
              <button 
                onClick={() => setIsSummaryExpanded(!isSummaryExpanded)}
                className="lg:hidden p-1 text-slate-400 hover:text-slate-650"
              >
                {isSummaryExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>

            <div className={`space-y-4 ${isSummaryExpanded ? 'block animate-scale-up' : 'hidden lg:block'}`}>
              <div className="bg-slate-50 dark:bg-[#161E29]/50 border border-default rounded-xl p-3.5 text-xs font-bold text-secondary">
                {cart.restaurant?.name}
                <span className="text-[10px] text-muted font-semibold block mt-1">
                  🚴 Estimated delivery in {cart.restaurant?.deliveryTime} mins
                </span>
              </div>

              <div className="divide-y divide-default text-xs max-h-56 overflow-y-auto">
                {cart.items.map((item) => (
                  <div key={item.menuItem} className="py-2.5 flex justify-between gap-4 font-semibold text-secondary">
                    <span>{item.name} x {item.quantity}</span>
                    <span className="text-primary font-bold">₹{item.price * item.quantity}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-default pt-3 space-y-2 text-xs font-semibold text-muted">
                <div className="flex justify-between">
                  <span>Items Total</span>
                  <span className="text-secondary font-bold">₹{cart.subtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  <span className="text-secondary font-bold">₹{cart.deliveryFee}</span>
                </div>
                <div className="flex justify-between">
                  <span>Taxes (5% GST)</span>
                  <span className="text-secondary font-bold">₹{cart.tax}</span>
                </div>
                {cart.discount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-450">
                    <span>Discount Coupon</span>
                    <span className="font-bold">-₹{cart.discount}</span>
                  </div>
                )}
                
                <div className="flex justify-between text-sm font-bold text-primary border-t border-default pt-3.5">
                  <span>Grand Total</span>
                  <span className="text-brand-505 text-base font-black">₹{cart.total}</span>
                </div>
              </div>
            </div>

            {/* Mobile simplified summary footer */}
            <div className="lg:hidden flex justify-between items-center pt-2 text-xs font-bold border-t border-default">
              <div>
                <span className="text-[10px] text-muted uppercase block">Total Items Amount</span>
                <span className="text-brand-505 text-sm font-black">₹{cart.total}</span>
              </div>
              <button 
                onClick={() => setIsSummaryExpanded(!isSummaryExpanded)}
                className="text-xs text-brand-505 font-bold uppercase tracking-wider"
              >
                {isSummaryExpanded ? 'Hide details' : 'View details'}
              </button>
            </div>

          </div>

        </div>

      </div>

      {/* Full-Screen Payment States Overlay */}
      {paymentStatus !== 'idle' && (
        <div className="fixed inset-0 z-50 bg-[#0B0F14]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-card text-primary rounded-3xl p-8 border border-default shadow-2xl max-w-sm w-full text-center space-y-6 animate-scale-up">
            
            {paymentStatus === 'processing' && (
              <div className="space-y-4 py-4">
                <Loader2 size={48} className="animate-spin text-brand-505 mx-auto" />
                <h3 className="font-black text-primary text-base uppercase tracking-wider">Processing Payment...</h3>
                <p className="text-xs text-secondary font-semibold leading-relaxed">
                  Securing transaction details with server validation.
                </p>
              </div>
            )}

            {paymentStatus === 'verifying' && (
              <div className="space-y-4 py-4">
                <div className="w-12 h-12 rounded-full border-4 border-slate-150 border-t-brand-505 animate-spin mx-auto" />
                <h3 className="font-black text-primary text-base uppercase tracking-wider">Verifying response...</h3>
                <p className="text-xs text-secondary font-semibold leading-relaxed">
                  Cryptographically checking signature token with gateway.
                </p>
              </div>
            )}

            {paymentStatus === 'success' && (
              <div className="space-y-4 py-4 flex flex-col items-center">
                <video 
                  className="w-24 h-24 rounded-full object-cover shadow-sm bg-emerald-50 dark:bg-emerald-950/20" 
                  autoPlay 
                  loop 
                  muted 
                  playsInline
                >
                  <source src="https://cdnl.iconscout.com/lottie/premium/preview-watermark/payment-success-animation-gif-download-14805448.mp4" type="video/mp4" />
                </video>
                <h3 className="font-black text-primary text-lg mt-2">Payment Success...</h3>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-black tracking-wider uppercase">✓ Order Confirmed</p>
              </div>
            )}

            {paymentStatus === 'failed' && (
              <div className="space-y-4 py-4">
                <div className="w-14 h-14 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center text-2xl font-black mx-auto shadow-md">
                  ✕
                </div>
                <h3 className="font-black text-primary text-lg">✕ Payment Failed</h3>
                <p className="text-xs text-secondary font-semibold leading-relaxed">
                  {orderError || 'Your payment could not be completed.'}
                </p>
                <div className="flex flex-col gap-2 pt-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setPaymentStatus('idle');
                        setOrderError('');
                      }}
                      className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-205 text-slate-705 dark:text-slate-350 font-bold py-2.5 rounded-full text-[10px] uppercase tracking-wider transition border border-default"
                    >
                      Change Method
                    </button>
                    <button
                      onClick={() => {
                        setPaymentStatus('idle');
                        setOrderError('');
                        handleCheckoutClick();
                      }}
                      className="flex-1 bg-brand-505 hover:bg-brand-600 text-white font-bold py-2.5 rounded-full text-[10px] uppercase tracking-wider transition shadow-md shadow-brand-500/10"
                    >
                      Try Again
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      setPaymentStatus('idle');
                      setOrderError('');
                      navigate('/');
                    }}
                    className="w-full bg-slate-200 dark:bg-slate-700 hover:bg-slate-250 text-slate-700 dark:text-slate-200 font-extrabold py-2.5 rounded-full text-[10px] uppercase tracking-wider transition"
                  >
                    Back to Cart
                  </button>
                </div>
              </div>
            )}

            {paymentStatus === 'delayed' && (
              <div className="space-y-4 py-4">
                <div className="w-14 h-14 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center text-2xl font-black mx-auto shadow-md animate-pulse">
                  ⚠️
                </div>
                <h3 className="font-black text-primary text-lg">Payment pending</h3>
                <p className="text-xs text-secondary font-semibold leading-relaxed">
                  We're confirming your order. You don't need to pay again.
                </p>
                <button
                  onClick={() => navigate('/orders')}
                  className="w-full bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold py-2.5 rounded-full text-[10px] uppercase tracking-wider transition shadow-md"
                >
                  Check Order Status
                </button>
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
};
