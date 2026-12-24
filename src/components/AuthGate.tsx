import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowLeft, HardDrive, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

const LOGIN_IMAGE = '/src/assets/images/stone_login_showcase_1798129005448.jpg';

interface AuthGateProps {
  onEnterLocalMode: () => void;
}

export function AuthGate({ onEnterLocalMode }: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setError('پنجره ورود گوگل بسته شد. در صورت نیاز دوباره تلاش کنید.');
      } else {
        setError('ورود با حساب گوگل انجام نشد. لطفاً دوباره امتحان کنید.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl bg-white border border-[#E5E3DD] grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Content column */}
        <div className="lg:col-span-7 p-8 md:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#E5E3DD] pb-5">
              <span className="text-xl font-bold tracking-tight text-[#1C1B19]">سنگ‌نگار</span>
              <span className="text-xs text-[#66625A]">مدیریت تجارت سنگ</span>
            </div>

            <h1 className="mt-10 text-3xl md:text-4xl font-semibold text-[#1C1B19] leading-[1.35] [text-wrap:balance]">
              حافظه تجاری خرید، فروش و موجودی سنگ در یک ساختار منظم
            </h1>
            <p className="mt-5 text-[15px] text-[#66625A] leading-[1.8] max-w-xl">
              پنج جدول مستقل و به‌هم‌متصل برای تأمین‌کنندگان، خریداران، موجودی اسلب و تایل،
              استعلام‌ها و تعهدات مالی — همراه با تقویم شمسی، واحد تومان، هشدار سررسید و
              خروجی اکسل چندبرگ.
            </p>

            <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 border-y border-[#E5E3DD] py-5 text-xs text-[#66625A]">
              <div>
                <div className="font-semibold text-[#1C1B19] text-sm">ذخیره ابری امن</div>
                <div className="mt-1">دسترسی انحصاری و همگام بین دستگاه‌ها</div>
              </div>
              <div>
                <div className="font-semibold text-[#1C1B19] text-sm">هشدار قیمت و چک</div>
                <div className="mt-1">یادآوری ماهانه لیست قیمت و سررسیدها</div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="font-semibold text-[#1C1B19] text-sm">اکسل ۵ برگ فارسی</div>
                <div className="mt-1">خروجی و ورود آسان فایل‌های XLSX</div>
              </div>
            </div>
          </div>

          <div className="mt-10">
            {error && (
              <p className="mb-4 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 rounded-md">
                {error}
              </p>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={onEnterLocalMode}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-md bg-[#1F4E46] px-6 py-3 text-sm font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer whitespace-nowrap"
              >
                <HardDrive className="h-4 w-4" />
                <span>ورود محلی و آفلاین (بدون نیاز به فیلترشکن)</span>
              </button>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-md border border-[#E5E3DD] bg-white px-5 py-3 text-sm font-medium text-[#1C1B19] hover:bg-[#F7F6F3] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{loading ? 'در حال اتصال...' : 'ورود با حساب گوگل (ابری)'}</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex items-start gap-2 text-xs text-[#66625A] leading-relaxed">
              <ShieldCheck className="h-4 w-4 text-[#1F4E46] shrink-0 mt-0.5" />
              <span>
                در <strong>حالت محلی و آفلاین</strong> همه اطلاعات مستقیم روی همین گوشی یا رایانه ذخیره می‌شود و بدون حساب گوگل یا اینترنت قابل استفاده است (با خروجی اکسل و پشتیبان JSON). در حالت ابری، داده‌ها با حساب گوگل بین دستگاه‌ها همگام می‌شوند.
              </span>
            </div>
          </div>
        </div>

        {/* Stone gallery showcase column */}
        <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-full bg-[#ECE9E2] overflow-hidden border-t lg:border-t-0 lg:border-r border-[#E5E3DD]">
          <img
            src={LOGIN_IMAGE}
            alt="گالری اسلب‌های تراورتن و مرمریت طبیعی"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1C1B19]/70 via-[#1C1B19]/15 to-transparent" />
          <div className="absolute bottom-0 right-0 left-0 p-6 text-white">
            <p className="text-xs text-white/80">تراورتن · مرمریت · چینی و کریستال · گرانیت</p>
            <p className="mt-1 text-sm font-medium leading-relaxed">
              کنترل دقیق پالت‌ها، مقایسه قیمت سنگبری‌ها و محاسبه سود نهایی هر معامله
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
