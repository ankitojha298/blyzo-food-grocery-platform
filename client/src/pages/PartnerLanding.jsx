import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Sparkles, TrendingUp, Clock, MapPin, CreditCard, BarChart2, MessageSquare } from 'lucide-react';
import { SafeImage } from '../components/SafeImage.jsx';

export default function PartnerLanding() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#FFF8F4] dark:bg-[#0F1115] text-slate-900 dark:text-[#F5F5F5] py-12 px-4 sm:px-6 lg:px-8 space-y-16 transition-colors duration-200">
      
      {/* Hero Head */}
      <section className="max-w-4xl mx-auto text-center space-y-6">
        <span className="bg-brand-100 dark:bg-brand-900/50 text-brand-700 dark:text-brand-300 font-extrabold text-[10px] uppercase tracking-widest px-3.5 py-1.5 rounded-full">
          BLYZO PARTNER NETWORK
        </span>
        <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-none uppercase dark:text-white">
          Grow your business<br />with BLYZO
        </h1>
        <p className="text-slate-500 dark:text-[#A5AAB4] text-xs sm:text-sm font-semibold max-w-lg mx-auto leading-relaxed">
          Reach more customers, manage your operations efficiently, and boost your revenue with our high-performance food delivery infrastructure.
        </p>
        <div className="flex justify-center gap-4 pt-2">
          <Link
            to="/partner/login"
            className="bg-slate-900 dark:bg-[#181B21] hover:bg-slate-800 dark:hover:bg-[#22262D] text-white border border-transparent dark:border-[#2A2F38] px-6 py-2.5 rounded-full text-xs font-black uppercase tracking-wider transition shadow-sm"
          >
            Partner Login
          </Link>
        </div>
      </section>

      {/* Grid Partner options */}
      <section className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Restaurant Option */}
        <div className="bg-white dark:bg-[#181B21] rounded-3xl p-6 border border-slate-100 dark:border-[#2A2F38] shadow-card hover:shadow-premium-hover transition duration-300 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="h-40 rounded-2xl overflow-hidden bg-slate-100 relative select-none">
              <SafeImage src="https://images.unsplash.com/photo-1552566626-52f8b828add9?w=500" alt="Restaurant Kitchen" className="w-full h-full object-cover" fallbackType="restaurant" />
              <div className="absolute inset-0 bg-slate-950/20" />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-black uppercase tracking-wide flex items-center gap-2 dark:text-white">
                🍔 Restaurant Partner
              </h3>
              <p className="text-slate-500 dark:text-[#A5AAB4] text-[11px] font-medium leading-relaxed">
                List your restaurant on BLYZO, customize your menu items, accept live orders, and dispatch deliveries through our verified rider network.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/partner/restaurant/register')}
            className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black py-2.5 rounded-full text-[11px] uppercase tracking-wider transition shadow-md shadow-brand-500/10 text-center"
          >
            Register Restaurant
          </button>
        </div>

        {/* Grocery Option */}
        <div className="bg-white dark:bg-[#181B21] rounded-3xl p-6 border border-slate-100 dark:border-[#2A2F38] shadow-card hover:shadow-premium-hover transition duration-300 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="h-40 rounded-2xl overflow-hidden bg-slate-100 relative select-none">
              <SafeImage src="https://images.unsplash.com/photo-1542838132-92c53300491e?w=500" alt="Grocery Supermarket" className="w-full h-full object-cover" fallbackType="restaurant" />
              <div className="absolute inset-0 bg-slate-950/20" />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-black uppercase tracking-wide flex items-center gap-2 dark:text-white">
                🛒 Grocery Partner
              </h3>
              <p className="text-slate-500 dark:text-[#A5AAB4] text-[11px] font-medium leading-relaxed">
                Tie up with BLYZO to list your grocery store or hypermarket, handle inventory items, and deliver fresh daily essentials directly to customers.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/partner/grocery/register')}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black py-2.5 rounded-full text-[11px] uppercase tracking-wider transition shadow-md shadow-emerald-500/10 text-center"
          >
            Register as Grocery
          </button>
        </div>

        {/* Rider Option */}
        <div className="bg-white dark:bg-[#181B21] rounded-3xl p-6 border border-slate-100 dark:border-[#2A2F38] shadow-card hover:shadow-premium-hover transition duration-300 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="h-40 rounded-2xl overflow-hidden bg-slate-100 relative select-none">
              <SafeImage src="https://images.unsplash.com/photo-1534080391025-49798711737f?w=500" alt="Delivery Rider" className="w-full h-full object-cover" fallbackType="profile" />
              <div className="absolute inset-0 bg-slate-950/20" />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-black uppercase tracking-wide flex items-center gap-2 dark:text-white">
                🚴 Delivery Partner
              </h3>
              <p className="text-slate-500 dark:text-[#A5AAB4] text-[11px] font-medium leading-relaxed">
                Earn money on your schedule! Deliver piping-hot food and essential groceries from kitchens and stores to customer doorsteps. Flexible shifts.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/partner/rider/register')}
            className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black py-2.5 rounded-full text-[11px] uppercase tracking-wider transition shadow-md shadow-brand-500/10 text-center"
          >
            Become a Rider
          </button>
        </div>

      </section>

      {/* Why BLYZO Value propositions */}
      <section className="max-w-4xl mx-auto space-y-8 bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-3xl p-8 shadow-card">
        <div className="text-center">
          <h2 className="text-xl font-black uppercase tracking-wider dark:text-white">Why partner with BLYZO?</h2>
          <p className="text-xs text-slate-400 dark:text-[#A5AAB4] font-medium mt-1">We build tools designed to maximize your efficiency and reach.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-4">
          <div className="flex gap-3">
            <TrendingUp size={20} className="text-brand-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase">More Customers</h4>
              <p className="text-[10px] text-slate-500 dark:text-[#A5AAB4] leading-relaxed">Gain immediate exposure to thousands of local users craving your cuisines.</p>
            </div>
          </div>

          <div className="flex gap-3">
            <Clock size={20} className="text-brand-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase">Easy Management</h4>
              <p className="text-[10px] text-slate-500 dark:text-[#A5AAB4] leading-relaxed">Simple menu updates, active hours controls, and live status updates.</p>
            </div>
          </div>

          <div className="flex gap-3">
            <MapPin size={20} className="text-brand-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase">Live Tracking</h4>
              <p className="text-[10px] text-slate-500 dark:text-[#A5AAB4] leading-relaxed">Integrated Socket.IO mapping guides riders right to the location.</p>
            </div>
          </div>

          <div className="flex gap-3">
            <CreditCard size={20} className="text-brand-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase">Secure Payments</h4>
              <p className="text-[10px] text-slate-500 dark:text-[#A5AAB4] leading-relaxed">Weekly payouts processed directly via Razorpay signature integrations.</p>
            </div>
          </div>

          <div className="flex gap-3">
            <BarChart2 size={20} className="text-brand-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase">Analytics Dashboard</h4>
              <p className="text-[10px] text-slate-500 dark:text-[#A5AAB4] leading-relaxed">Check earnings dashboards, peak hours logs, and rating metrics.</p>
            </div>
          </div>

          <div className="flex gap-3">
            <MessageSquare size={20} className="text-brand-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase">Dedicated Support</h4>
              <p className="text-[10px] text-slate-500 dark:text-[#A5AAB4] leading-relaxed">Onboarding specialists assist with uploading catalog files anytime.</p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
