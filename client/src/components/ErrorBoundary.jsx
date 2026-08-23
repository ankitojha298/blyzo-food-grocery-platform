import React from 'react';
import { AlertOctagon, RefreshCw, Home } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // You can log the error to an error reporting service here
    console.error('💥 Error Boundary caught uncaught exception:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback UI matching BLYZO branding
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
          <div className="bg-white rounded-3xl shadow-premium border border-slate-100 max-w-sm w-full p-8 text-center space-y-6">
            
            {/* Visual Warning Shield */}
            <div className="mx-auto bg-rose-50 text-rose-500 w-14 h-14 rounded-full flex items-center justify-center">
              <AlertOctagon size={28} />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">Something went wrong</h2>
              <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                We encountered an unexpected error trying to load this page. Feel free to retry or return back.
              </p>
            </div>

            {/* Error Message for Developer Context */}
            {process.env.NODE_ENV !== 'production' && this.state.error && (
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/50 text-[10px] text-rose-600 font-mono text-left max-h-24 overflow-y-auto">
                {this.state.error.toString()}
              </div>
            )}

            {/* Controls */}
            <div className="flex gap-2">
              <button
                onClick={() => window.location.reload()}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-full text-xs transition flex items-center justify-center gap-1.5"
              >
                <RefreshCw size={12} />
                <span>Retry</span>
              </button>
              
              <button
                onClick={this.handleReset}
                className="flex-1 bg-brand-500 hover:bg-brand-600 text-white font-bold py-2.5 rounded-full text-xs transition flex items-center justify-center gap-1.5"
              >
                <Home size={12} />
                <span>Go Home</span>
              </button>
            </div>

          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
export default ErrorBoundary;
