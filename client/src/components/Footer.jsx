import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Linkedin, Twitter, Youtube } from 'lucide-react';

export const Footer = () => {
  const LogoIcon = () => (
    <div className="flex items-center justify-center w-8.5 h-8.5 rounded-xl bg-brand-505 text-white font-black text-base shadow-sm shadow-brand-500/25 transform rotate-3 scale-95 select-none">
      B
    </div>
  );

  return (
    <footer className="bg-slate-50 dark:bg-[#0B0F14] text-slate-600 dark:text-[#AAB4C3] border-t border-slate-200 dark:border-[#293342] pt-16 pb-8 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
        
        {/* Brand column */}
        <div className="lg:col-span-2 space-y-4">
          <Link to="/" className="flex items-center gap-2 group w-fit">
            <LogoIcon />
            <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white group-hover:text-brand-505 transition">BLYZO</span>
          </Link>
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
            Good food. Delivered smarter.
          </p>
          <p className="text-xs leading-relaxed max-w-sm">
            BLYZO is a premium food-tech and quick-commerce platform delivering gourmet meals and household daily essentials in minutes.
          </p>
          <div className="flex items-center gap-4 pt-2">
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="text-slate-450 hover:text-brand-505 dark:hover:text-white transition"><Instagram size={16} /></a>
            <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="text-slate-450 hover:text-brand-505 dark:hover:text-white transition"><Linkedin size={16} /></a>
            <a href="https://x.com" target="_blank" rel="noopener noreferrer" className="text-slate-450 hover:text-brand-505 dark:hover:text-white transition"><Twitter size={16} /></a>
            <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" className="text-slate-450 hover:text-brand-505 dark:hover:text-white transition"><Youtube size={16} /></a>
          </div>
        </div>

        {/* BLYZO Links Column */}
        <div className="space-y-3.5">
          <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white tracking-widest">BLYZO</h4>
          <ul className="space-y-2 text-xs font-semibold">
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">About Us</Link></li>
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Careers</Link></li>
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Contact</Link></li>
            <li><Link to="/partner" className="hover:text-brand-505 dark:hover:text-white transition">Partner with us</Link></li>
          </ul>
        </div>

        {/* Food Column */}
        <div className="space-y-3.5">
          <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white tracking-widest">Food</h4>
          <ul className="space-y-2 text-xs font-semibold">
            <li><Link to="/restaurants" className="hover:text-brand-505 dark:hover:text-white transition">Restaurants</Link></li>
            <li><Link to="/offers" className="hover:text-brand-505 dark:hover:text-white transition">Offers</Link></li>
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Popular cuisines</Link></li>
          </ul>
        </div>

        {/* Groceries Column */}
        <div className="space-y-3.5">
          <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white tracking-widest">Groceries</h4>
          <ul className="space-y-2 text-xs font-semibold">
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Grocery stores</Link></li>
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Fresh produce</Link></li>
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Daily essentials</Link></li>
          </ul>
        </div>

        {/* Support Column */}
        <div className="space-y-3.5">
          <h4 className="text-xs font-black uppercase text-slate-900 dark:text-white tracking-widest">Support</h4>
          <ul className="space-y-2 text-xs font-semibold">
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Help Center</Link></li>
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Terms of Service</Link></li>
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Privacy Policy</Link></li>
            <li><Link to="/" className="hover:text-brand-505 dark:hover:text-white transition">Refund Policy</Link></li>
          </ul>
        </div>

      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 dark:border-[#293342] mt-12 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] text-slate-455 font-bold uppercase tracking-wider">
        <span>© 2026 BLYZO Technologies. All rights reserved.</span>
        <span>Good food. Delivered smarter.</span>
      </div>
    </footer>
  );
};
