import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { ArrowLeft, HardDrive, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { AppTheme } from '../lib/theme';

const LOGIN_IMAGE = '/src/assets/images/stone_login_showcase_1798129005448.jpg';

interface AuthGateProps {
  onEnterLocalMode: () => void;
  theme?: AppTheme;
  onChangeTheme?: (theme: AppTheme) => void;
}

type AuthTab = 'login' | 'signup';

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : '';

  if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
    return 'پنجره ورود گوگل بسته شد. در صورت نیاز دوباره تلاش کنید.';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'اتصال به سرورهای ابری برقرار نشد. بدون فیلترشکن می‌توانید با گزینه «ورود محلی و آفلاین» بدون هیچ قطعی کار کنید و بعداً اطلاعات را همگام نمایید.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'ایمیل یا رمز عبور اشتباه است. در صورت نیاز می‌توانید بازیابی رمز عبور را بزنید.';
  }
  if (code === 'auth/invalid-email') {
    return 'قالب ایمیل واردشده معتبر نیست.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'این ایمیل قبلاً ثبت شده است. به تب «ورود» بروید.';
  }
  if (code === 'auth/weak-password') {
    return 'رمز عبور باید حداقل ۶ کاراکتر باشد.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'ورود با ایمیل و رمز عبور در تنظیمات پروژه Firebase فعال نشده است. می‌توانید فعلاً با گوگل یا حالت محلی و آفلاین وارد شوید.';
  }
  if (code === 'auth/too-many-requests') {
    return 'تعداد تلاش‌ها زیاد بوده است. چند دقیقه دیگر دوباره امتحان کنید.';
  }
  if (code === 'auth/popup-blocked') {
    return 'مرورگر پنجره ورود را مسدود کرد. لطفاً اجازه باز شدن پنجره را بدهید یا با ایمیل و رمز عبور وارد شوید.';
  }
  return 'ورود به حساب ابری انجام نشد. لطفاً دوباره امتحان کنید یا از حالت محلی و آفلاین استفاده کنید.';
}

function isNetworkAuthError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : '';
  return code === 'auth/network-request-failed' || msg.includes('network-request-failed');
}

const OFFLINE_NETWORK_MESSAGE =
  'اتصال به سرورهای ابری برقرار نشد (ممکن است به دلیل فیلترینگ/محدودیت سرویس گوگل، مسدودکننده مرورگر یا قطعی اینترنت باشد). بدون فیلترشکن می‌توانید با دکمه زیر وارد حالت محلی و آفلاین شوید و بعداً با اتصال به اینترنت همگام نمایید.';

export function AuthGate({ onEnterLocalMode, theme = 'light', onChangeTheme }: AuthGateProps) {
  const [authTab, setAuthTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [error, setError] = useState('');
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [notice, setNotice] = useState('');

  const showNetworkError = () => {
    setIsNetworkError(true);
    setError(OFFLINE_NETWORK_MESSAGE);
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setIsNetworkError(false);
    setNotice('');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showNetworkError();
      return;
    }
    setLoadingGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      if (isNetworkAuthError(err)) {
        showNetworkError();
      } else {
        setError(mapFirebaseAuthError(err));
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  const runEmailAuthOnce = async (trimmedEmail: string) => {
    if (authTab === 'login') {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } else {
      const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // User can resend from banner inside app
      }
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsNetworkError(false);
    setNotice('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('ایمیل و رمز عبور را وارد کنید.');
      return;
    }
    if (authTab === 'signup') {
      if (password.length < 6) {
        setError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
        return;
      }
      if (password !== confirmPassword) {
        setError('رمز عبور و تکرار آن مطابقت ندارند.');
        return;
      }
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showNetworkError();
      return;
    }

    setLoadingEmail(true);
    try {
      await runEmailAuthOnce(trimmedEmail);
    } catch (err) {
      if (isNetworkAuthError(err) && (typeof navigator === 'undefined' || navigator.onLine)) {
        // One brief retry catches transient mobile/4G drops
        await new Promise((r) => setTimeout(r, 600));
        try {
          await runEmailAuthOnce(trimmedEmail);
          return;
        } catch (retryErr) {
          if (isNetworkAuthError(retryErr)) {
            showNetworkError();
          } else {
            setError(mapFirebaseAuthError(retryErr));
          }
          return;
        }
      }
      if (isNetworkAuthError(err)) {
        showNetworkError();
      } else {
        setError(mapFirebaseAuthError(err));
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    setIsNetworkError(false);
    setNotice('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('ابتدا ایمیل خود را در کادر بالا وارد کنید، سپس روی بازیابی رمز بزنید.');
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showNetworkError();
      return;
    }
    setLoadingEmail(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setNotice('لینک بازیابی رمز عبور به ایمیل شما ارسال شد.');
    } catch (err) {
      if (isNetworkAuthError(err)) {
        showNetworkError();
      } else {
        setError(mapFirebaseAuthError(err));
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  const busy = loadingEmail || loadingGoogle;

  return (
    <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl bg-white border border-[#E5E3DD] grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Content column */}
        <div className="lg:col-span-7 p-6 md:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#E5E3DD] pb-4 gap-2">
              <div className="flex items-center gap-3">
                <span className="text-xl font-bold tracking-tight text-[#1C1B19]">سنگ‌نگار</span>
                <span className="text-xs text-[#66625A]">مدیریت تجارت سنگ</span>
              </div>
              {onChangeTheme && (
                <button
                  type="button"
                  onClick={() => onChangeTheme(theme === 'dark' ? 'light' : 'dark')}
                  aria-label={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تاریک'}
                  title={theme === 'dark' ? 'تم روشن' : 'تم تاریک'}
                  className="inline-flex items-center justify-center rounded-md border border-[#E5E3DD] bg-white p-2 text-[#66625A] hover:text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer shrink-0"
                >
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              )}
            </div>

            <h1 className="mt-6 text-2xl md:text-3xl font-semibold text-[#1C1B19] leading-[1.35] [text-wrap:balance]">
              حافظه تجاری خرید، فروش و موجودی سنگ در یک ساختار منظم
            </h1>
            <p className="mt-3 text-sm text-[#66625A] leading-[1.75] max-w-xl">
              تقویم و ساعت کامل شمسی، هشدارهای دقیق با اعلان سیستم، عکس و گالری سنگ‌ها و همگام‌سازی محلی و ابری اطلاعات.
            </p>

            {/* Primary Email / Password Cloud Form */}
            <div className="mt-6 border border-[#E5E3DD] bg-[#F7F6F3] p-4 rounded-md space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1B19]">
                  <Mail className="h-4 w-4 text-[#1F4E46]" />
                  حساب ابری (ایمیل و رمز عبور)
                </span>
                <div className="inline-flex shrink-0 bg-[#ECE9E2] p-0.5 rounded">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setError('');
                      setIsNetworkError(false);
                      setNotice('');
                    }}
                    className={`px-3 py-1 text-xs rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      authTab === 'login' ? 'bg-white text-[#1C1B19] font-medium' : 'text-[#66625A]'
                    }`}
                  >
                    ورود
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('signup');
                      setError('');
                      setIsNetworkError(false);
                      setNotice('');
                    }}
                    className={`px-3 py-1 text-xs rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      authTab === 'signup' ? 'bg-white text-[#1C1B19] font-medium' : 'text-[#66625A]'
                    }`}
                  >
                    ثبت‌نام
                  </button>
                </div>
              </div>

              {error && (
                <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 rounded leading-relaxed space-y-2.5">
                  <p>{error}</p>
                  {isNetworkError && (
                    <button
                      type="button"
                      onClick={onEnterLocalMode}
                      className="inline-flex items-center justify-center gap-1.5 rounded bg-[#1F4E46] px-3.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer"
                    >
                      <HardDrive className="h-3.5 w-3.5" />
                      <span>ورود فوری در حالت محلی و آفلاین</span>
                    </button>
                  )}
                </div>
              )}
              {notice && (
                <p className="text-xs text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 rounded leading-relaxed">
                  {notice}
                </p>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ایمیل (example@mail.com)"
                    dir="ltr"
                    className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none text-left"
                  />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="رمز عبور (حداقل ۶ کاراکتر)"
                    dir="ltr"
                    className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none text-left"
                  />
                </div>

                {authTab === 'signup' && (
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="تکرار رمز عبور"
                    dir="ltr"
                    className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none text-left"
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1F4E46] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loadingEmail
                      ? 'در حال بررسی...'
                      : authTab === 'login'
                        ? 'ورود به حساب ابری'
                        : 'ساخت حساب ابری جدید'}
                  </button>

                  {authTab === 'login' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleResetPassword}
                      className="text-xs text-[#66625A] hover:text-[#1F4E46] cursor-pointer"
                    >
                      فراموشی رمز عبور؟
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <button
                type="button"
                onClick={onEnterLocalMode}
                disabled={busy}
                className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 rounded-md border border-[#1F4E46] bg-white px-4 py-2.5 text-xs font-semibold text-[#1F4E46] hover:bg-[#1F4E46] hover:text-white disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <HardDrive className="h-4 w-4" />
                <span>ورود محلی و آفلاین (بدون نیاز به فیلترشکن)</span>
              </button>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md border border-[#E5E3DD] bg-white px-4 py-2.5 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{loadingGoogle ? 'در حال اتصال...' : 'ورود با حساب گوگل'}</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-start gap-2 text-[11px] text-[#66625A] leading-relaxed">
              <ShieldCheck className="h-4 w-4 text-[#1F4E46] shrink-0 mt-0.5" />
              <span>
                اطلاعات شما در حالت محلی روی همین دستگاه ذخیره می‌شود و هر زمان با ورود به حساب ابری می‌توانید همه داده‌ها را با یک کلیک همگام کنید.
              </span>
            </div>
            <div className="pt-2 border-t border-[#E5E3DD] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8C877D]">
              <span className="notranslate" translate="no">
                سازندگان: محمد عموتقی و آرمان براهیمی
              </span>
              <a
                href="https://t.me/MuhammdMira"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#1F4E46] hover:underline whitespace-nowrap"
              >
                ارتباط با ما در تلگرام
              </a>
            </div>
          </div>
        </div>

        {/* Stone gallery showcase column */}
        <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-[#ECE9E2] overflow-hidden border-t lg:border-t-0 lg:border-r border-[#E5E3DD]">
          <img
            src={LOGIN_IMAGE}
            alt="گالری اسلب‌های تراورتن و مرمریت طبیعی"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1C1B19]/75 via-[#1C1B19]/15 to-transparent" />
          <div className="absolute bottom-0 right-0 left-0 p-6 text-white">
            <p className="text-xs text-white/80">تراورتن · مرمریت · چینی و کریستال · گرانیت</p>
            <p className="mt-1 text-sm font-medium leading-relaxed">
              کنترل دقیق پالت‌ها، گالری عکس و ویدیو سنگ‌ها، هشدارهای ساعتی و محاسبه سود هر معامله
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
