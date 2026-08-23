import React from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { ShoppingBag, ArrowRight } from 'lucide-react';

export const FloatingCart = () => {
  const cart = useSelector((state) => state.cart);
  const { isAuthenticated } = useSelector((state) => state.auth);
  const location = useLocation();

  const cartItemsCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  // Hide floating cart on checkout, success, tracking, or dashboard pages
  const hiddenRoutes = [
    '/checkout',
    '/payment/success',
    '/order-tracking',
    '/orders',
    '/profile',
    '/dashboard',
    '/restaurant-dashboard',
    '/rider-dashboard',
    '/admin-dashboard',
    '/login'
  ];
  
  const shouldHide = hiddenRoutes.some(route => location.pathname.startsWith(route));

  if (shouldHide || cartItemsCount === 0 || !isAuthenticated) return null;

  const handleOpenDrawer = () => {
    window.dispatchEvent(new Event('toggle-cart-drawer'));
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] sm:w-full sm:max-w-md z-40 animate-scale-up">
      <div 
        onClick={handleOpenDrawer}
        className="bg-brand-500 hover:bg-brand-600 text-white rounded-2xl p-4 flex items-center justify-between shadow-premium cursor-pointer transition-all duration-300 transform hover:scale-[1.02] border border-brand-400"
      >
        <div className="flex items-center gap-3">
          <div className="bg-white/20 p-2.5 rounded-xl">
            <ShoppingBag size={20} className="text-white" />
          </div>
          <div>
            <span className="text-[9px] uppercase font-black text-brand-100 block tracking-wider">
              {cart.restaurant?.name || 'Your Order'}
            </span>
            <span className="text-xs sm:text-sm font-black">
              {cartItemsCount} {cartItemsCount === 1 ? 'item' : 'items'} • ₹{cart.total}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 font-bold text-xs uppercase tracking-wider bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition">
          <span>View Cart</span>
          <ArrowRight size={12} />
        </div>
      </div>
    </div>
  );
};
