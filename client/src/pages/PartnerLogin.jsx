import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { loginSuccess } from '../store/authSlice.js';
import api from '../utils/api.js';
import { Loader2, Mail, Lock, Eye, EyeOff, Shield } from 'lucide-react';

export default function PartnerLogin() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/auth/login', { email, password });
      const { accessToken, refreshToken, user } = res.data;

      if (user.role !== 'RESTAURANT' && user.role !== 'DELIVERY_PARTNER') {
        setError('This portal is only for registered business partners.');
        setLoading(false);
        return;
      }

      dispatch(loginSuccess({ token: accessToken, user, refreshToken }));

      if (user.role === 'RESTAURANT') {
        navigate('/restaurant-dashboard');
      } else if (user.role === 'DELIVERY_PARTNER') {
        navigate('/rider-dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8F4] dark:bg-[#0F1115] flex flex-col lg:flex-row transition-colors duration-200">
      
      {/* Visual Left composition */}
      <div className="lg:w-1/2 bg-slate-900 text-white p-12 flex flex-col justify-between relative overflow-hidden select-none">
        <div className="absolute inset-0 bg-cover bg-center opacity-30" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1552566626-52f8b828add9?w=800')" }} />
        
        <div className="relative z-10">
          <Link to="/partner" className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <span className="bg-brand-500 w-8 h-8 rounded-lg flex items-center justify-center font-bold text-base transform rotate-3">B</span>
            <span>BLYZO PARTNER</span>
          </Link>
        </div>

        <div className="relative z-10 space-y-4 max-w-md">
          <span className="bg-brand-500/20 border border-brand-500/30 text-brand-400 font-extrabold text-[9px] uppercase tracking-wider px-3.5 py-1 rounded-full w-fit block">
            Partner Control Center
          </span>
          <h2 className="text-3xl sm:text-4xl font-black uppercase leading-none">
            Manage your<br />Business smarter.
          </h2>
          <p className="text-slate-400 text-xs font-semibold leading-relaxed">
            Access your custom SaaS control panel to oversee catalog listings, check earnings metrics, invite delivery partners, and coordinate fleet assignments.
          </p>
        </div>

        <div className="relative z-10 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
          © 2026 BLYZO Technologies
        </div>
      </div>

      {/* Right Login form */}
      <div className="lg:w-1/2 flex items-center justify-center p-8 sm:p-12">
        <div className="max-w-sm w-full bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-3xl p-6 sm:p-8 shadow-card space-y-6">
          <div className="space-y-1">
            <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-wide">Partner Sign In</h1>
            <p className="text-xs text-slate-400 dark:text-[#A5AAB4] font-semibold">Enter your registered business credentials below.</p>
          </div>

          {error && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-rose-600 dark:text-rose-450 rounded-xl px-4 py-2.5 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-[10px] font-black text-slate-400 dark:text-[#A5AAB4] uppercase tracking-wider">Email Address</label>
              <div className="relative flex items-center">
                <input
                  type="email"
                  required
                  placeholder="partner@blyzo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5] placeholder-slate-400"
                />
                <Mail className="absolute left-3.5 text-slate-400" size={15} />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-black text-slate-400 dark:text-[#A5AAB4] uppercase tracking-wider">Password</label>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-10 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5] placeholder-slate-400"
                />
                <Lock className="absolute left-3.5 text-slate-400" size={15} />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 text-slate-400 hover:text-slate-600 transition"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-3 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-md shadow-brand-500/10 disabled:opacity-50 mt-6"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={14} />
                  <span>Signing you in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          <div className="border-t border-slate-100 dark:border-[#2A2F38] pt-4 text-center text-xs font-semibold text-slate-400 dark:text-[#A5AAB4]">
            Not a partner yet?{' '}
            <Link to="/partner" className="text-brand-500 hover:underline">
              Apply Now
            </Link>
          </div>
        </div>
      </div>

    </div>
  );
}
