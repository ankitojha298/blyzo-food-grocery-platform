import { createSlice } from '@reduxjs/toolkit';

const token = localStorage.getItem('token');
const user = localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null;

const initialState = {
  token: token || null,
  user: user || null,
  isAuthenticated: !!token,
  loading: false,
  authLoading: !!token, // Initialized to true if token exists to check validity on mount
  error: null
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginStart: (state) => {
      state.loading = true;
      state.error = null;
    },
    loginSuccess: (state, action) => {
      state.loading = false;
      state.authLoading = false;
      state.isAuthenticated = true;
      state.token = action.payload.token;
      
      const userData = { ...action.payload.user };
      if (action.payload.refreshToken) {
        userData.refreshToken = action.payload.refreshToken;
      } else if (state.user?.refreshToken) {
        userData.refreshToken = state.user.refreshToken;
      }
      
      state.user = userData;
      localStorage.setItem('token', action.payload.token);
      localStorage.setItem('user', JSON.stringify(userData));
    },
    loginFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    logout: (state) => {
      state.token = null;
      state.user = null;
      state.isAuthenticated = false;
      state.authLoading = false;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    },
    updateUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
      localStorage.setItem('user', JSON.stringify(state.user));
    },
    // Session restoration sub-reducers (Section 4)
    restoreAuthStart: (state) => {
      state.authLoading = true;
    },
    restoreAuthSuccess: (state, action) => {
      state.authLoading = false;
      state.isAuthenticated = true;
      state.token = action.payload.token;
      
      const userData = { ...action.payload.user };
      if (action.payload.refreshToken) {
        userData.refreshToken = action.payload.refreshToken;
      } else if (state.user?.refreshToken) {
        userData.refreshToken = state.user.refreshToken;
      }
      
      state.user = userData;
      localStorage.setItem('token', action.payload.token);
      localStorage.setItem('user', JSON.stringify(userData));
    },
    restoreAuthFailure: (state) => {
      state.authLoading = false;
      state.isAuthenticated = false;
      state.token = null;
      state.user = null;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
  }
});

export const { 
  loginStart, 
  loginSuccess, 
  loginFailure, 
  logout, 
  updateUser,
  restoreAuthStart,
  restoreAuthSuccess,
  restoreAuthFailure 
} = authSlice.actions;

export default authSlice.reducer;
