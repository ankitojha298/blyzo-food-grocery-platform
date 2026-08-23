import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store/index.js';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <ErrorBoundary>
        <ThemeProvider>
          <App />
          <Toaster 
            position="top-center" 
            toastOptions={{
              className: 'dark:bg-[#121821] dark:text-white dark:border dark:border-[#293342] text-xs font-semibold rounded-2xl shadow-premium',
              duration: 3000,
            }}
          />
        </ThemeProvider>
      </ErrorBoundary>
    </Provider>
  </StrictMode>,
);
