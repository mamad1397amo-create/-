import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'خطای غیرمنتظره در بارگذاری سامانه رخ داده است.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
        if (parsed?.error?.includes('permission') || parsed?.error?.includes('insufficient')) {
          friendly = 'دسترسی به این بخش در پایگاه داده ابری مجاز نبود. لطفاً دوباره وارد حساب خود شوید یا قوانین دسترسی را بررسی کنید.';
        } else if (parsed?.error) {
          friendly = parsed.error;
        }
      } catch {
        // Keep raw message if not JSON
      }

      return (
        <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E3DD] rounded-lg p-8 text-center">
            <h1 className="text-lg font-semibold text-[#1C1B19]">بروز خطا در سامانه</h1>
            <p className="mt-3 text-sm text-[#66625A] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#1F4E46] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
