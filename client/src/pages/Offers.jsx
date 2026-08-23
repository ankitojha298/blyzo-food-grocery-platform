import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { applyCoupon } from '../store/cartSlice.js';
import { Tag, Copy, Award, CheckCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';

const COUPONS = [
  {
    code: 'BLYZO50',
    title: '50% OFF up to ₹120',
    desc: 'Get 50% discount on orders above ₹299.',
    minOrder: 299,
    terms: 'Max discount capped at ₹120. Valid on all restaurant menu items.'
  },
  {
    code: 'FIRSTORDER',
    title: 'Flat ₹100 OFF',
    desc: 'For first-time customers on their first order above ₹299.',
    minOrder: 299,
    terms: 'Valid once per customer account. Minimum cart subtotal of ₹299.'
  },
  {
    code: 'WEEKEND100',
    title: 'Flat ₹100 OFF',
    desc: 'Weekend special discount code on orders above ₹299.',
    minOrder: 299,
    terms: 'Applicable only on orders placed on Friday, Saturday or Sunday.'
  },
  {
    code: '20OFF',
    title: '20% OFF up to ₹80',
    desc: 'Save 20% on any quick bites or meal order.',
    minOrder: 0,
    terms: 'No minimum order threshold. Max discount capped at ₹80.'
  }
];

export default function Offers() {
  const dispatch = useDispatch();
  const cart = useSelector((state) => state.cart);

  const handleCopy = (code) => {
    navigator.clipboard.writeText(code);
    toast.success(`Code "${code}" copied to clipboard! 📋`);
  };

  const handleApply = (coupon) => {
    if (cart.items.length === 0) {
      toast.error('Add items to your cart first to apply this coupon! 🛒');
      return;
    }
    if (cart.subtotal < coupon.minOrder) {
      toast.error(`Minimum order of ₹${coupon.minOrder} required for coupon ${coupon.code}. ❌`);
      return;
    }

    dispatch(applyCoupon({ code: coupon.code }));
    toast.success(`Coupon "${coupon.code}" applied successfully! 🎉`);
  };

  return (
    <div className="min-h-screen bg-background text-primary py-12 px-4 sm:px-6 lg:px-8 space-y-8 transition-colors duration-200">
      
      {/* Title block */}
      <div className="max-w-4xl mx-auto space-y-2 text-center">
        <span className="bg-brand-50 dark:bg-brand-950/20 text-brand-500 dark:text-brand-400 font-extrabold text-[9px] uppercase tracking-widest px-3.5 py-1.5 rounded-full border border-brand-100/40 dark:border-brand-900/30">
          BLYZO SAVINGS CLUB
        </span>
        <h1 className="text-2xl sm:text-4xl font-black uppercase dark:text-white">Exclusive Offers</h1>
        <p className="text-xs text-slate-400 dark:text-[#A5AAB4] font-semibold max-w-sm mx-auto">
          Save more on every delicious order with our handpicked discount codes.
        </p>
      </div>

      {/* Grid coupons */}
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        {COUPONS.map(coupon => {
          const isApplied = cart.coupon?.code === coupon.code;

          return (
            <div
              key={coupon.code}
              className={`bg-white dark:bg-[#181B21] border-2 rounded-3xl p-6 shadow-card flex flex-col justify-between space-y-4 hover:shadow-premium-hover transition duration-200 ${isApplied ? 'border-brand-500 ring-2 ring-brand-100/30' : 'border-slate-100 dark:border-[#2A2F38]'}`}
            >
              <div className="space-y-2.5">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex items-center gap-1.5 bg-brand-50 dark:bg-brand-950/20 text-brand-650 dark:text-brand-300 font-black text-xs uppercase px-3 py-1 rounded-xl border border-brand-100/40 dark:border-brand-900/25">
                    <Tag size={13} />
                    <span>{coupon.code}</span>
                  </div>
                  {isApplied && (
                    <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/20 text-emerald-650 dark:text-emerald-450 px-2.5 py-1 border border-emerald-100/40 dark:border-emerald-900/25 font-black uppercase tracking-wider rounded-xl flex items-center gap-1">
                      <CheckCircle size={10} /> Active
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wide">{coupon.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-[#A5AAB4] font-semibold leading-relaxed">{coupon.desc}</p>
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-[#2A2F38] pt-3.5 space-y-4 flex-1 flex flex-col justify-between">
                <p className="text-[9px] text-slate-400 dark:text-[#A5AAB4] leading-relaxed font-semibold">
                  * {coupon.terms}
                </p>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleCopy(coupon.code)}
                    className="flex-1 bg-slate-55 dark:bg-[#22262D] hover:bg-slate-100 dark:hover:bg-[#2A2F38] border border-slate-200 dark:border-[#2A2F38] text-slate-700 dark:text-[#F5F5F5] font-bold py-2.5 rounded-xl text-[10px] uppercase tracking-wider transition flex items-center justify-center gap-1.5"
                  >
                    <Copy size={12} />
                    <span>Copy Code</span>
                  </button>

                  <button
                    onClick={() => handleApply(coupon)}
                    disabled={isApplied}
                    className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-black py-2.5 rounded-xl text-[10px] uppercase tracking-wider transition text-center disabled:opacity-50"
                  >
                    {isApplied ? 'Applied' : 'Apply'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
