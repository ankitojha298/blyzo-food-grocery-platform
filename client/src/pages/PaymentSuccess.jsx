import React, { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Check, Clock, MapPin, ClipboardList } from 'lucide-react';

export const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const orderId = searchParams.get('orderId') || '';
  const orderNumber = searchParams.get('orderNumber') || 'BLZ102938';
  const restaurantName = searchParams.get('restaurantName') || 'Pizza Palace';
  const total = searchParams.get('total') || '648';
  const paymentMethod = searchParams.get('paymentMethod') || 'ONLINE';

  // Play browser chime sound for success verification
  useEffect(() => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15); // E5
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.3); // G5
        osc.frequency.setValueAtTime(1046.50, ctx.currentTime + 0.45); // C6
        
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.85);
        
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.85);
      }
    } catch (err) {
      console.warn('AudioContext success chime blocked:', err.message);
    }
  }, []);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-background px-4 py-12 relative overflow-hidden transition-colors duration-200">
      
      {/* Decorative background gradients */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-emerald-100 dark:bg-emerald-950/10 rounded-full blur-3xl opacity-30 -z-10 animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-rose-100 dark:bg-rose-950/10 rounded-full blur-3xl opacity-30 -z-10 animate-pulse" />

      <div className="bg-card text-primary rounded-3xl shadow-premium border border-default max-w-md w-full p-8 text-center space-y-7 relative z-10 animate-scale-up">
        
        {/* Success Video Animation */}
        <div className="mx-auto w-24 h-24 rounded-full border border-default bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center shadow-md animate-bounce">
          <video 
            className="w-full h-full object-cover" 
            autoPlay 
            loop 
            muted 
            playsInline
          >
            <source src="https://cdnl.iconscout.com/lottie/premium/preview-watermark/payment-success-animation-gif-download-14805448.mp4" type="video/mp4" />
          </video>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-black tracking-tight text-primary">Payment Success...</h1>
          <p className="text-xs text-secondary font-semibold">Your order has been confirmed.</p>
        </div>

        {/* Info detail cards */}
        <div className="bg-slate-50 dark:bg-slate-800/40 border border-default rounded-2xl p-5 text-left text-xs font-semibold text-secondary space-y-3.5">
          <div className="flex justify-between items-center pb-2.5 border-b border-default">
            <span className="text-muted">Order ID</span>
            <span className="text-primary font-extrabold">{orderNumber}</span>
          </div>

          <div className="flex justify-between items-center pb-2.5 border-b border-default">
            <span className="text-muted">Restaurant</span>
            <span className="text-primary font-extrabold truncate max-w-[190px]">
              {decodeURIComponent(restaurantName)}
            </span>
          </div>

          <div className="flex justify-between items-center pb-2.5 border-b border-default">
            <span className="text-muted">Payment Type</span>
            <span className="text-primary font-extrabold uppercase">{paymentMethod}</span>
          </div>

          <div className="flex justify-between items-center pb-2.5 border-b border-default">
            <span className="text-muted">Amount Paid</span>
            <span className="text-brand-500 font-black text-sm">₹{total}</span>
          </div>

          <div className="flex justify-between items-center pt-0.5">
            <span className="text-muted flex items-center gap-1">
              <Clock size={12} className="text-brand-500 animate-pulse" />
              <span>Estimated Delivery</span>
            </span>
            <span className="text-primary font-extrabold">25–30 min</span>
          </div>
        </div>

        {/* CTA Buttons */}
        <div className="space-y-2.5 pt-2">
          <button
            onClick={() => navigate(`/order-tracking/${orderId}`)}
            className="w-full bg-brand-500 hover:bg-brand-600 text-white rounded-full py-3.5 text-xs font-bold shadow-md shadow-brand-500/10 transition flex items-center justify-center gap-2"
          >
            <MapPin size={14} />
            <span>Track Order</span>
          </button>
          
          <button
            onClick={() => navigate('/orders')}
            className="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-205 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-250 font-bold py-3.5 rounded-full text-xs transition flex items-center justify-center gap-2 border border-default"
          >
            <ClipboardList size={14} />
            <span>View Order Details</span>
          </button>
        </div>

      </div>
    </div>
  );
};
