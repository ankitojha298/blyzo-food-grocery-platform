import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { loginStart, loginSuccess, loginFailure } from '../store/authSlice.js';
import api from '../utils/api.js';
import { Sparkles, Eye, EyeOff, ShieldCheck, Mail, Lock, Phone, User, Landmark, Truck, Loader2 } from 'lucide-react';

export const Login = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [isRegister, setIsRegister] = useState(false);
  const [role, setRole] = useState('CUSTOMER'); // CUSTOMER, RESTAURANT, DELIVERY_PARTNER
  
  // Marketing campaign banners states
  const [loginBanner, setLoginBanner] = useState(null);
  const [signupBanner, setSignupBanner] = useState(null);

  const logBannerImpression = async (bannerId) => {
    try {
      if (!window.authImpressions) window.authImpressions = new Set();
      if (window.authImpressions.has(bannerId)) return;
      window.authImpressions.add(bannerId);
      await api.post(`/admin/banners/${bannerId}/impression`);
    } catch (e) {
      console.warn("Impression tracking bypassed:", e.message);
    }
  };

  const handleBannerClick = async (banner) => {
    try {
      await api.post(`/admin/banners/${banner._id}/click`, { placement: banner.placement });
    } catch (e) {
      console.warn("Click tracking bypassed:", e.message);
    }
    if (banner.ctaUrl) {
      if (banner.ctaUrl.startsWith('http')) {
        window.open(banner.ctaUrl, '_blank');
      } else {
        navigate(banner.ctaUrl);
      }
    }
  };

  React.useEffect(() => {
    const fetchAuthBanners = async () => {
      try {
        const loginRes = await api.get('/banners?placement=LOGIN_PAGE');
        if (loginRes.data.banners?.length > 0) {
          setLoginBanner(loginRes.data.banners[0]);
        }
        const signupRes = await api.get('/banners?placement=SIGNUP_PAGE');
        if (signupRes.data.banners?.length > 0) {
          setSignupBanner(signupRes.data.banners[0]);
        }
      } catch (err) {
        console.warn("Failed to load sponsored auth banners:", err.message);
      }
    };
    fetchAuthBanners();
  }, []);

  React.useEffect(() => {
    if (isRegister && signupBanner) {
      logBannerImpression(signupBanner._id);
    } else if (!isRegister && loginBanner) {
      logBannerImpression(loginBanner._id);
    }
  }, [isRegister, loginBanner, signupBanner]);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    // Restaurant specifics
    restaurantName: '',
    restaurantAddress: '',
    costForTwo: '',
    // Rider specifics
    vehicleType: 'Bike',
    plateNumber: ''
  });
  
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    // Validation
    if (isRegister) {
      if (formData.password !== formData.confirmPassword) {
        setErrorMsg('Passwords do not match ✕');
        return;
      }
      if (formData.phone.length < 10) {
        setErrorMsg('Please enter a valid 10-digit phone number ✕');
        return;
      }
    }

    setLoading(true);
    dispatch(loginStart());

    try {
      if (isRegister) {
        // Register API Call
        const payload = {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          phone: formData.phone,
          role,
          ...(role === 'RESTAURANT' && {
            restaurantName: formData.restaurantName,
            restaurantAddress: formData.restaurantAddress,
            costForTwo: parseInt(formData.costForTwo, 10)
          }),
          ...(role === 'DELIVERY_PARTNER' && {
            vehicleType: formData.vehicleType,
            plateNumber: formData.plateNumber
          })
        };

        const res = await api.post('/auth/register', payload);
        console.log("REGISTER RESPONSE STATUS:", res.status);
        console.log("REGISTER RESPONSE BODY:", { success: res.data.success, message: res.data.message });
        console.log("AUTH USER:", res.data.user);
        console.log("AUTH ROLE:", res.data.user?.role);
        dispatch(loginSuccess({ 
          token: res.data.accessToken, 
          refreshToken: res.data.refreshToken, 
          user: res.data.user 
        }));
        redirectUser(res.data.user.role);
      } else {
        // Login API Call
        console.log("LOGIN REQUEST: email =", formData.email);
        const res = await api.post('/auth/login', {
          email: formData.email,
          password: formData.password
        });
        console.log("LOGIN RESPONSE STATUS:", res.status);
        console.log("LOGIN RESPONSE BODY:", { success: res.data.success, message: res.data.message });
        console.log("AUTH USER:", res.data.user);
        console.log("AUTH ROLE:", res.data.user?.role);
        dispatch(loginSuccess({ 
          token: res.data.accessToken, 
          refreshToken: res.data.refreshToken, 
          user: res.data.user 
        }));
        redirectUser(res.data.user.role);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Authentication failed. Please verify credentials.';
      setErrorMsg(msg);
      dispatch(loginFailure(msg));
    } finally {
      setLoading(false);
    }
  };

  const redirectUser = (userRole) => {
    if (userRole === 'CUSTOMER') navigate('/');
    else if (userRole === 'RESTAURANT') navigate('/restaurant-dashboard');
    else if (userRole === 'DELIVERY_PARTNER') navigate('/rider-dashboard');
    else if (userRole === 'ADMIN') navigate('/admin-dashboard');
  };

  const activeAuthBanner = isRegister ? signupBanner : loginBanner;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col md:flex-row bg-slate-50 relative overflow-hidden">
      
      {/* Left side: Premium Food-Tech Branding Hero panel (visible on desktop) */}
      <div className="w-full md:w-1/2 bg-slate-950 text-white flex flex-col justify-between p-8 sm:p-12 relative overflow-hidden">
        {activeAuthBanner ? (
          <>
            {/* Background covering image with opacity */}
            <div 
              className="absolute inset-0 opacity-40 bg-cover bg-center mix-blend-overlay transition-all duration-700"
              style={{ backgroundImage: `url(${activeAuthBanner.desktopImage})` }} 
            />
            
            <div className="relative z-10 flex justify-between items-center">
              <span className="text-3xl font-black tracking-tight text-brand-505">BLYZO</span>
              {activeAuthBanner.sponsorId && (
                <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-xs px-2.5 py-1 rounded-xl border border-white/10 text-white select-none">
                  <img src={activeAuthBanner.sponsorId.logo} alt={activeAuthBanner.sponsorId.name} className="w-4 h-4 rounded-full object-cover bg-white" />
                  <span className="text-[9px] font-black uppercase tracking-wider">{activeAuthBanner.sponsorId.name}</span>
                </div>
              )}
            </div>

            <div className="relative z-10 max-w-md space-y-5 my-auto py-12 md:py-0">
              <div className="inline-flex items-center gap-1.5 bg-brand-505/20 border border-brand-505/30 rounded-full px-3 py-1 text-[10px] font-black text-brand-400 uppercase tracking-widest">
                <span>Featured Campaign</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight text-slate-100 uppercase">
                {activeAuthBanner.title}
              </h1>
              <p className="text-slate-350 text-xs font-semibold leading-relaxed">
                {activeAuthBanner.description}
              </p>
              <button
                type="button"
                onClick={() => handleBannerClick(activeAuthBanner)}
                className="bg-brand-505 hover:bg-brand-600 text-white font-extrabold text-[10px] uppercase tracking-wider px-5 py-2.5 rounded-xl shadow-md transition self-start"
              >
                {activeAuthBanner.ctaText || 'Learn More'}
              </button>
            </div>

            <div className="relative z-10 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
              © 2026 BLYZO Inc. All rights reserved.
            </div>
          </>
        ) : (
          <>
            {/* Background covering image with opacity */}
            <div 
              className="absolute inset-0 opacity-25 bg-cover bg-center mix-blend-overlay"
              style={{ backgroundImage: "url('https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800&auto=format&fit=crop&q=80')" }} 
            />
            
            <div className="relative z-10">
              <span className="text-3xl font-black tracking-tight text-brand-505">BLYZO</span>
            </div>

            <div className="relative z-10 max-w-md space-y-6 my-auto py-12 md:py-0">
              <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-full px-3 py-1 text-xs font-bold text-brand-300">
                <Sparkles size={12} className="animate-spin" />
                <span>Modern Logistics Engines</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-none text-slate-100">
                Good food.<br />Great moments.
              </h1>
              <p className="text-slate-400 text-xs sm:text-sm font-medium leading-relaxed">
                Discover top local kitchens, place orders securely, and watch your deliveries navigate in real time. Crafted to feel fast, secure, and professional.
              </p>
            </div>

            <div className="relative z-10 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
              © 2026 BLYZO Inc. All rights reserved.
            </div>
          </>
        )}
      </div>

      {/* Right side: Login & Register card forms */}
      <div className="w-full md:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-slate-50 dark:bg-[#0B0F14] transition-colors duration-200">
        <div className="bg-white dark:bg-[#121821] rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-[#293342] shadow-premium max-w-md w-full space-y-6 animate-scale-up">
          
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {isRegister ? 'Welcome to BLYZO' : 'Welcome back 👋'}
            </h2>
            <p className="text-xs text-slate-400 font-semibold mt-1">
              {isRegister ? 'Fill in your details to create an account.' : 'Login to manage your profile and track orders.'}
            </p>
          </div>

          {errorMsg && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 rounded-xl px-4 py-3 text-xs font-semibold animate-shake">
              {errorMsg}
            </div>
          )}

          {/* Form container */}
          <form onSubmit={handleSubmit} className="space-y-4">
            
            {isRegister && (
              <>
                {/* Role Switcher Tabs */}
                <div className="flex bg-slate-100 dark:bg-[#0F1115] p-1 rounded-xl text-[10px] font-black text-slate-500 shadow-inner w-full uppercase tracking-wider mb-2 border border-slate-200/40 dark:border-[#2A2F38]">
                  {['CUSTOMER', 'RESTAURANT', 'DELIVERY_PARTNER'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`flex-1 py-2 rounded-lg transition ${role === r ? 'bg-white dark:bg-[#181B21] text-slate-950 dark:text-white shadow-xs' : 'hover:text-slate-800 dark:hover:text-slate-300'}`}
                    >
                      {r.replace('_', ' ')}
                    </button>
                  ))}
                </div>

                {/* Name */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Full Name</label>
                  <div className="relative">
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="Ankit Kumar"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                    />
                    <User size={14} className="absolute left-3.5 top-3.5 text-slate-400" />
                  </div>
                </div>

                {/* Phone */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Phone Number</label>
                  <div className="relative">
                    <input
                      type="tel"
                      name="phone"
                      required
                      placeholder="9876543210"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                    />
                    <Phone size={14} className="absolute left-3.5 top-3.5 text-slate-400" />
                  </div>
                </div>
              </>
            )}

            {/* Email */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="ankit@upi.com"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                />
                <Mail size={14} className="absolute left-3.5 top-3.5 text-slate-400" />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Password</label>
                {!isRegister && (
                  <span className="text-[10px] text-brand-500 font-bold hover:underline cursor-pointer">Forgot?</span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleInputChange}
                  className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-10 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                />
                <Lock size={14} className="absolute left-3.5 top-3.5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-650 p-0.5"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {isRegister && (
              <div className="space-y-1.5 animate-scale-up">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Confirm Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    required
                    placeholder="••••••••"
                    value={formData.confirmPassword}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                  />
                  <Lock size={14} className="absolute left-3.5 top-3.5 text-slate-400" />
                </div>
              </div>
            )}

            {/* Restaurant owner specifics application inputs */}
            {isRegister && role === 'RESTAURANT' && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-[#2A2F38] animate-scale-up">
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Restaurant Credentials</h4>
                
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Restaurant Name</label>
                  <div className="relative">
                    <input
                      type="text"
                      name="restaurantName"
                      required
                      placeholder="Pizza Palace"
                      value={formData.restaurantName}
                      onChange={handleInputChange}
                      className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                    />
                    <Landmark size={14} className="absolute left-3.5 top-3.5 text-slate-400" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Restaurant Address</label>
                  <input
                    type="text"
                    name="restaurantAddress"
                    required
                    placeholder="Indiranagar, Bengaluru"
                    value={formData.restaurantAddress}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 px-4.5 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Cost for two (₹)</label>
                  <input
                    type="number"
                    name="costForTwo"
                    required
                    placeholder="400"
                    value={formData.costForTwo}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 px-4.5 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                  />
                </div>
              </div>
            )}

            {/* Rider specific application inputs */}
            {isRegister && role === 'DELIVERY_PARTNER' && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-[#2A2F38] animate-scale-up">
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Vehicle Specifications</h4>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Vehicle Type</label>
                    <select
                      name="vehicleType"
                      value={formData.vehicleType}
                      onChange={handleInputChange}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 px-3 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white"
                    >
                      <option value="Bike">Bike</option>
                      <option value="Scooter">Scooter</option>
                      <option value="Cycle">Cycle</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Plate Number</label>
                    <div className="relative">
                      <input
                        type="text"
                        name="plateNumber"
                        required
                        placeholder="KA-03-XX-1234"
                        value={formData.plateNumber}
                        onChange={handleInputChange}
                        className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-[#2A2F38] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 focus:bg-white dark:focus:bg-[#0B0F14] transition text-slate-800 dark:text-white placeholder-slate-400"
                      />
                      <Truck size={14} className="absolute left-3.5 top-3.5 text-slate-400" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-3 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-md shadow-brand-500/10 disabled:opacity-50 mt-6 animate-pulse"
            >
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Please wait...</span>
                </>
              ) : (
                <span>{isRegister ? 'Create Account' : 'Login'}</span>
              )}
            </button>

          </form>

          {/* Social Sign In Mock */}
          <div className="space-y-4">
            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-105 dark:border-[#2A2F38]"></div>
              <span className="flex-shrink mx-4 text-[9px] text-slate-400 font-bold uppercase tracking-wider">or</span>
              <div className="flex-grow border-t border-slate-105 dark:border-[#2A2F38]"></div>
            </div>

            <button
              type="button"
              className="w-full border border-slate-200 dark:border-[#2A2F38] hover:bg-slate-50 dark:hover:bg-[#19212C] text-slate-700 dark:text-slate-200 font-bold py-3 rounded-xl text-xs transition flex items-center justify-center gap-2 bg-white dark:bg-[#121821]"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              <span>Continue with Google</span>
            </button>
          </div>

          <div className="text-center pt-2 border-t border-slate-100 dark:border-[#2A2F38]">
            <button
              onClick={() => {
                setIsRegister(!isRegister);
                setErrorMsg('');
              }}
              className="text-xs text-brand-500 font-bold hover:underline"
            >
              {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Create one"}
            </button>
          </div>

        </div>
      </div>

    </div>
  );
};
