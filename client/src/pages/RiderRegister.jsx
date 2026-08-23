import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../utils/api.js';
import { Loader2, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { SafeImage } from '../components/SafeImage.jsx';
import { toast } from 'react-hot-toast';

export default function RiderRegister() {
  const navigate = useNavigate();

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    vehicleType: 'Bike',
    plateNumber: '',
    licenseNumber: '',
    profilePhoto: ''
  });

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const uploadData = new FormData();
    uploadData.append('image', file);

    try {
      const res = await api.post('/upload', uploadData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFormData(prev => ({ ...prev, profilePhoto: res.data.url }));
    } catch (err) {
      toast.error('Failed to upload profile photo asset.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!termsAccepted) {
      setError('Please accept BLYZO Rider terms and conditions.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const payload = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        phone: formData.phone,
        role: 'DELIVERY_PARTNER',
        vehicleType: formData.vehicleType,
        plateNumber: formData.plateNumber,
        licenseNumber: formData.licenseNumber,
        profileImage: formData.profilePhoto
      };

      await api.post('/auth/register', payload);
      setSubmitted(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Onboarding registration failed. Please check inputs.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#FFF8F4] dark:bg-[#0F1115] flex items-center justify-center p-4 transition-colors duration-200">
        <div className="bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-3xl p-8 max-w-md w-full text-center space-y-6 shadow-card">
          <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-450 rounded-full flex items-center justify-center text-3xl font-black mx-auto animate-bounce">
            ✓
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-wide">✓ Application Submitted</h2>
            <p className="text-xs text-slate-500 dark:text-[#A5AAB4] font-semibold leading-relaxed">
              Your rider application has been sent to BLYZO Admin for verification.
            </p>
          </div>
          <div className="bg-slate-50 dark:bg-[#0F1115] border border-slate-150 dark:border-[#2A2F38] rounded-2xl p-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#F5F5F5]">
            Status: <span className="text-amber-500 font-black">PENDING APPROVAL</span>
          </div>
          <button
            onClick={() => navigate('/partner')}
            className="w-full bg-slate-900 dark:bg-[#22262D] hover:bg-slate-800 text-white font-bold py-3 rounded-full text-xs uppercase tracking-wider transition"
          >
            Return to Portal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8F4] dark:bg-[#0F1115] py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
      <div className="max-w-xl mx-auto space-y-6">
        
        <button onClick={() => navigate('/partner')} className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 dark:text-[#A5AAB4] dark:hover:text-white text-xs font-bold transition uppercase tracking-wider">
          <ArrowLeft size={14} />
          <span>Back to Partner Network</span>
        </button>

        <div className="bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-3xl p-6 sm:p-8 shadow-card space-y-6">
          <div className="space-y-1">
            <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-wide">Become a Rider</h1>
            <p className="text-xs text-slate-400 dark:text-[#A5AAB4] font-semibold">Join our delivery fleet, work flexible hours, and build earnings.</p>
          </div>

          {error && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-205 dark:border-rose-900/30 text-rose-600 dark:text-rose-455 rounded-xl px-4 py-2.5 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Aman Kumar"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="rider@blyzo.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Phone Number</label>
                <input
                  type="tel"
                  required
                  placeholder="9876543210"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Vehicle Type</label>
                <select
                  value={formData.vehicleType}
                  onChange={(e) => setFormData({ ...formData, vehicleType: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5]"
                >
                  <option value="Bike">🏍 Motorcycle / Bike</option>
                  <option value="Scooter">🛵 Electric Scooter</option>
                  <option value="Bicycle">🚲 Bicycle</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Vehicle Plate Number</label>
                <input
                  type="text"
                  required
                  placeholder="KA-03-HA-1234"
                  value={formData.plateNumber}
                  onChange={(e) => setFormData({ ...formData, plateNumber: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Driving License Number</label>
                <input
                  type="text"
                  required
                  placeholder="DL-142021000123"
                  value={formData.licenseNumber}
                  onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">Profile Photo</label>
                {formData.profilePhoto && (
                  <SafeImage src={formData.profilePhoto} className="w-12 h-12 rounded-full border border-slate-200 shadow-sm" fallbackType="profile" />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-[10px] file:font-black file:uppercase file:bg-slate-100 dark:file:bg-[#0F1115] file:text-slate-700 dark:file:text-[#F5F5F5] hover:file:bg-slate-200 transition"
                />
              </div>
            </div>

            <div className="pt-4 flex items-start gap-2">
              <input
                type="checkbox"
                id="terms-rider"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="rounded border-slate-300 text-brand-500 focus:ring-brand-500 mt-0.5"
              />
              <label htmlFor="terms-rider" className="text-[10px] text-slate-450 dark:text-[#A5AAB4] font-semibold leading-relaxed">
                I agree to the BLYZO Rider Code of Conduct, consenting to license verification checks and weekly bank payouts.
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black py-3.5 rounded-full text-xs uppercase tracking-wider transition shadow-md disabled:opacity-50 mt-4"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-1.5">
                  <Loader2 className="animate-spin" size={14} />
                  <span>Submitting Rider Application...</span>
                </div>
              ) : (
                <span>Apply as Delivery Partner</span>
              )}
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}
