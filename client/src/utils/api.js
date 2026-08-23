import axios from 'axios';
import { store } from '../store/index.js';
import { loginSuccess, logout } from '../store/authSlice.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach access token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Silent Token Renewal on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // Ignore refresh token request itself failing to avoid infinite loops
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url.includes('/auth/refresh')) {
      originalRequest._retry = true;
      const storedUser = localStorage.getItem('user');
      const refreshToken = storedUser ? JSON.parse(storedUser).refreshToken : null;

      if (refreshToken) {
        try {
          const response = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
          const { accessToken, refreshToken: newRefreshToken } = response.data;

          // Save new tokens
          localStorage.setItem('token', accessToken);
          const parsedUser = JSON.parse(storedUser);
          parsedUser.refreshToken = newRefreshToken;
          localStorage.setItem('user', JSON.stringify(parsedUser));

          // Update Redux Store
          store.dispatch(loginSuccess({ token: accessToken, user: parsedUser }));

          // Retry the original failed request
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        } catch (refreshErr) {
          console.warn('Session expired. Logging out.');
          store.dispatch(logout());
        }
      } else {
        store.dispatch(logout());
      }
    }
    return Promise.reject(error);
  }
);

export default api;
