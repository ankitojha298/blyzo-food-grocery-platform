import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-[#FFF8F4] dark:bg-[#0F1115] px-4 text-slate-900 dark:text-[#F5F5F5] transition-colors duration-200">
      <div className="bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-3xl p-8 max-w-sm w-full text-center space-y-6 shadow-card">
        
        <div className="w-16 h-16 bg-brand-50 dark:bg-brand-950/20 text-brand-500 rounded-full flex items-center justify-center text-3xl font-black mx-auto animate-spin duration-10000">
          <Compass size={32} />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-black uppercase tracking-wide">Oops! This page went missing</h1>
          <p className="text-xs text-slate-450 dark:text-[#A5AAB4] font-semibold leading-relaxed">
            The page you're trying to visit doesn't exist or has been shifted to another portal.
          </p>
        </div>

        <button
          onClick={() => navigate('/')}
          className="w-full bg-slate-900 dark:bg-[#22262D] hover:bg-slate-800 text-white font-bold py-3 rounded-full text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5"
        >
          <Home size={14} />
          <span>Back Home</span>
        </button>
      </div>
    </div>
  );
}
