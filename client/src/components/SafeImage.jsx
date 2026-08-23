import React, { useState, useEffect } from 'react';
import { Utensils, User, Store } from 'lucide-react';
import { getImageUrl } from '../utils/image.js';

export const SafeImage = ({ src, alt, className = '', fallbackType = 'food', ...props }) => {
  const [imgSrc, setImgSrc] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!src) {
      setError(true);
      setLoading(false);
      return;
    }

    const resolved = getImageUrl(src);
    setImgSrc(resolved);
    setLoading(true);
    setError(false);
  }, [src]);

  const handleLoad = () => {
    setLoading(false);
  };

  const handleError = () => {
    setError(true);
    setLoading(false);
  };

  if (error) {
    const baseClass = `flex flex-col items-center justify-center bg-slate-100 text-slate-400 font-bold text-[10px] uppercase tracking-wider gap-1.5 ${className}`;
    if (fallbackType === 'profile') {
      return (
        <div className={baseClass}>
          <User size={24} className="text-slate-300" />
          <span>No Photo</span>
        </div>
      );
    }
    if (fallbackType === 'restaurant') {
      return (
        <div className={baseClass}>
          <Store size={28} className="text-slate-300" />
          <span>BLYZO Partner</span>
        </div>
      );
    }
    return (
      <div className={baseClass}>
        <Utensils size={24} className="text-slate-300" />
        <span>Delicious Dish</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {loading && (
        <div className="absolute inset-0 bg-slate-150 animate-pulse flex items-center justify-center">
          <Utensils size={20} className="text-slate-300 animate-bounce" />
        </div>
      )}
      <img
        src={imgSrc}
        alt={alt || 'Image'}
        onLoad={handleLoad}
        onError={handleError}
        className={`w-full h-full object-cover transition-opacity duration-300 ${loading ? 'opacity-0' : 'opacity-100'}`}
        loading="lazy"
        {...props}
      />
    </div>
  );
};
