import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { restoreAuthStart, restoreAuthSuccess, restoreAuthFailure } from './store/authSlice.js';
import api from './utils/api.js';
import { Header } from './components/Header.jsx';
import { Home } from './pages/Home.jsx';
import { Login } from './pages/Login.jsx';
import { RestaurantDetails } from './pages/RestaurantDetails.jsx';
import { Checkout } from './pages/Checkout.jsx';
import { OrderTracking } from './pages/OrderTracking.jsx';
import { CustomerDashboard } from './pages/CustomerDashboard.jsx';
import { RestaurantDashboard } from './pages/RestaurantDashboard.jsx';
import { RiderDashboard } from './pages/RiderDashboard.jsx';
import { AdminDashboard } from './pages/AdminDashboard.jsx';
import { PaymentSuccess } from './pages/PaymentSuccess.jsx';
import { FloatingCart } from './components/FloatingCart.jsx';
import { Loader2 } from 'lucide-react';
import { Footer } from './components/Footer.jsx';

// Redesigned and new pages (Navigation & Onboarding)
import Restaurants from './pages/Restaurants.jsx';
import Offers from './pages/Offers.jsx';
import PartnerLanding from './pages/PartnerLanding.jsx';
import PartnerLogin from './pages/PartnerLogin.jsx';
import RestaurantRegister from './pages/RestaurantRegister.jsx';
import RiderRegister from './pages/RiderRegister.jsx';
import NotFound from './pages/NotFound.jsx';

function App() {
  const dispatch = useDispatch();
  const { authLoading } = useSelector((state) => state.auth);

  useEffect(() => {
    const restoreSession = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        dispatch(restoreAuthFailure());
        return;
      }

      dispatch(restoreAuthStart());
      try {
        const res = await api.get('/auth/me');
        dispatch(restoreAuthSuccess({ token, user: res.data.user }));
      } catch (err) {
        console.warn('Session restoration failed. Clearing token.', err.message);
        dispatch(restoreAuthFailure());
      }
    };

    restoreSession();
  }, [dispatch]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background text-primary flex flex-col items-center justify-center space-y-4 transition-colors">
        <Loader2 className="animate-spin text-brand-500" size={48} />
        <p className="text-xs text-slate-500 dark:text-[#A5AAB4] font-bold uppercase tracking-wider animate-pulse">Restoring BLYZO Session...</p>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-background text-primary flex flex-col transition-colors duration-200">
        {/* Navigation header displayed globally */}
        <Header />
        
        {/* Main Content Area */}
        <main className="flex-1 relative">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/home" element={<Home />} />
            <Route path="/restaurants" element={<Restaurants />} />
            <Route path="/offers" element={<Offers />} />
            <Route path="/login" element={<Login />} />
            <Route path="/restaurant/:id" element={<RestaurantDetails />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/payment/success" element={<PaymentSuccess />} />
            <Route path="/order-tracking/:id" element={<OrderTracking />} />
            <Route path="/orders/:id" element={<OrderTracking />} />
            <Route path="/orders" element={<CustomerDashboard />} />
            <Route path="/profile" element={<CustomerDashboard />} />
            <Route path="/dashboard" element={<CustomerDashboard />} />
            <Route path="/restaurant-dashboard" element={<RestaurantDashboard />} />
            <Route path="/rider-dashboard" element={<RiderDashboard />} />
            <Route path="/admin-dashboard" element={<AdminDashboard />} />

            {/* Public Partner onboarding portal routes */}
            <Route path="/partner" element={<PartnerLanding />} />
            <Route path="/partner/login" element={<PartnerLogin />} />
            <Route path="/partner/restaurant/register" element={<RestaurantRegister />} />
            <Route path="/partner/grocery/register" element={<RestaurantRegister type="GROCERY" />} />
            <Route path="/partner/rider/register" element={<RiderRegister />} />

            {/* Catch-all 404 Routing page */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <FloatingCart />
        </main>
        <Footer />
      </div>
    </Router>
  );
}

export default App;
