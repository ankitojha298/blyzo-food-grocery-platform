import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api.js';
import { Search, Star, Clock, Compass, DollarSign, Sparkles, Filter, Leaf } from 'lucide-react';
import { SafeImage } from '../components/SafeImage.jsx';

export default function Restaurants() {
  const navigate = useNavigate();

  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Advanced Filter parameters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [sortOption, setSortOption] = useState(''); // cost_low, cost_high, delivery_time
  const [vegOnly, setVegOnly] = useState(false);

  useEffect(() => {
    fetchRestaurants();
  }, [searchQuery, selectedCuisine, ratingFilter, sortOption, vegOnly]);

  const fetchRestaurants = async () => {
    setLoading(true);
    try {
      const params = {};
      if (searchQuery) params.search = searchQuery;
      if (selectedCuisine) params.cuisine = selectedCuisine;
      if (ratingFilter) params.rating = ratingFilter;
      if (sortOption) params.sort = sortOption;
      if (vegOnly) params.veg = 'true';

      params.lat = 12.9716;
      params.lng = 77.5946;

      const res = await api.get('/restaurants', { params });
      setRestaurants(res.data.restaurants || []);
    } catch (err) {
      console.error('Failed to query restaurants:', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 bg-[#FFF8F4] dark:bg-[#0F1115] min-h-screen text-slate-900 dark:text-[#F5F5F5] transition-colors duration-200">
      
      {/* Search Header layout */}
      <div className="space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wide dark:text-white">Discover Restaurants</h1>
          <p className="text-xs text-slate-400 dark:text-[#A5AAB4] font-semibold">Explore local culinary hubs and kitchen masters near your sector.</p>
        </div>

        {/* Filters and search panel */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] p-4 rounded-3xl shadow-card">
          
          {/* Query input */}
          <div className="relative w-full md:max-w-sm flex items-center">
            <input
              type="text"
              placeholder="Search for store or food item..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] rounded-2xl py-2 pl-9 pr-4 text-xs font-semibold focus:outline-none focus:border-brand-500 transition text-slate-800 dark:text-[#F5F5F5] placeholder-slate-400"
            />
            <Search className="absolute left-3 text-slate-400" size={14} />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-wider text-slate-500 w-full md:w-auto">
            {/* Veg Only filter */}
            <button
              onClick={() => setVegOnly(!vegOnly)}
              className={`px-3 py-2 rounded-xl border transition flex items-center gap-1 ${vegOnly ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-slate-50 dark:bg-[#0F1115] border-slate-200 dark:border-[#2A2F38] hover:bg-slate-100 dark:text-[#A5AAB4]'}`}
            >
              <Leaf size={11} />
              <span>Veg Only</span>
            </button>

            {/* Cuisines Selector */}
            <select
              value={selectedCuisine}
              onChange={(e) => setSelectedCuisine(e.target.value)}
              className="bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] px-3 py-2 rounded-xl text-[10px] font-black focus:outline-none text-slate-750 dark:text-[#F5F5F5]"
            >
              <option value="">All Cuisines</option>
              {['Biryani', 'Burger', 'Pizza', 'Indian', 'Chinese', 'Desserts', 'Healthy'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {/* Rating Filter */}
            <button
              onClick={() => setRatingFilter(prev => prev === '4.0' ? '' : '4.0')}
              className={`px-3 py-2 rounded-xl border transition ${ratingFilter === '4.0' ? 'bg-slate-900 dark:bg-white dark:text-slate-900 text-white border-slate-900' : 'bg-slate-50 dark:bg-[#0F1115] border-slate-200 dark:border-[#2A2F38] hover:bg-slate-100 dark:text-[#A5AAB4]'}`}
            >
              ⭐ 4.0+ Rating
            </button>

            {/* Speed delivery filter */}
            <button
              onClick={() => setSortOption(prev => prev === 'delivery_time' ? '' : 'delivery_time')}
              className={`px-3 py-2 rounded-xl border transition ${sortOption === 'delivery_time' ? 'bg-slate-900 dark:bg-white dark:text-slate-900 text-white border-slate-900' : 'bg-slate-50 dark:bg-[#0F1115] border-slate-200 dark:border-[#2A2F38] hover:bg-slate-100 dark:text-[#A5AAB4]'}`}
            >
              Fastest Delivery
            </button>

            {/* Price Sorting */}
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2A2F38] px-3 py-2 rounded-xl text-[10px] font-black focus:outline-none text-slate-750 dark:text-[#F5F5F5]"
            >
              <option value="">Price Sort</option>
              <option value="cost_low">₹ Low to High</option>
              <option value="cost_high">₹ High to Low</option>
            </select>
          </div>

        </div>
      </div>

      {/* Grid listing */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(n => (
            <div key={n} className="space-y-3 animate-pulse bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] p-3 rounded-3xl shadow-sm">
              <div className="bg-slate-200 dark:bg-[#2A2F38] h-44 rounded-2xl w-full" />
              <div className="h-4 bg-slate-200 dark:bg-[#2A2F38] rounded-md w-3/4" />
              <div className="h-3 bg-slate-200 dark:bg-[#2A2F38] rounded-md w-1/2" />
            </div>
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-[#181B21] border border-slate-100 dark:border-[#2A2F38] rounded-3xl p-8 max-w-sm mx-auto shadow-sm">
          <h3 className="font-extrabold text-slate-800 dark:text-white text-base mb-1">No restaurants match</h3>
          <p className="text-slate-500 dark:text-[#A5AAB4] text-xs">Try loosening the rating parameters or typing another search keyword.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {restaurants.map((res) => (
            <div
              key={res._id}
              onClick={() => navigate(`/restaurant/${res._id}`)}
              className="bg-white dark:bg-[#181B21] rounded-3xl overflow-hidden border border-slate-100/70 dark:border-[#2A2F38] shadow-card hover:shadow-premium-hover transition duration-300 group cursor-pointer flex flex-col justify-between"
            >
              {/* Cover Banner */}
              <div className="h-40 w-full bg-slate-100 dark:bg-[#0F1115] overflow-hidden relative shrink-0">
                <SafeImage src={res.coverImage} alt={res.name} fallbackType="restaurant" className="w-full h-full object-cover group-hover:scale-103 transition duration-300" />
                {res.offers && res.offers.length > 0 && (
                  <span className="absolute bottom-2.5 left-2.5 bg-brand-500 text-white font-black text-[9px] uppercase tracking-wider rounded-md px-2 py-0.5 shadow-md">
                    {res.offers[0]}
                  </span>
                )}
              </div>

              {/* Info details */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-black text-slate-900 dark:text-white text-sm truncate group-hover:text-brand-500 transition duration-200">
                      {res.name}
                    </h3>
                    <div className="flex items-center gap-0.5 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-450 font-extrabold text-[10px] rounded-md px-1.5 py-0.5 shrink-0">
                      <span>{res.rating}</span>
                      <Star size={10} fill="currentColor" />
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#A5AAB4] font-semibold truncate">{res.cuisine.join(', ')}</p>
                </div>

                <div className="flex items-center justify-between text-[10px] font-black uppercase text-slate-400 dark:text-[#A5AAB4] border-t border-slate-50 dark:border-[#2A2F38]/40 pt-2.5">
                  <div className="flex items-center gap-1">
                    <Clock size={12} className="text-slate-400" />
                    <span className="text-slate-700 dark:text-[#F5F5F5]">{res.deliveryTime} mins</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Compass size={12} className="text-slate-400" />
                    <span className="text-slate-700 dark:text-[#F5F5F5]">{res.distance} km</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <DollarSign size={12} className="text-slate-400" />
                    <span className="text-slate-700 dark:text-[#F5F5F5]">₹{res.costForTwo} for 2</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
