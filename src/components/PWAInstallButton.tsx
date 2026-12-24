import { useEffect, useState } from 'react';
import { Download, MonitorSmartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap shrink-0'
            : 'w-full inline-flex items-center justify-center gap-2 rounded-md border border-[#1F4E46]/30 bg-[#1F4E46]/5 px-3 py-2 text-xs font-medium text-[#1F4E46] hover:bg-[#1F4E46]/10 transition-colors cursor-pointer whitespace-nowrap'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'نصب اپلیکیشن' : 'نصب روی گوشی یا دسکتاپ'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1C1B19]/35 p-4">
          <div className="w-full max-w-md bg-white border border-[#E5E3DD] shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <MonitorSmartphone className="h-5 w-5 text-[#1F4E46]" />
                <h3 className="text-base font-semibold text-[#1C1B19]">راهنمای نصب سنگ‌نگار</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#66625A] leading-relaxed">
              {isIOS ? (
                <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-3.5 space-y-1.5">
                  <div className="font-semibold text-[#1C1B19]">آیفون / آیپد (Safari)</div>
                  <p>۱. دکمه Share (اشتراک‌گذاری) را در نوار پایین مرورگر لمس کنید.</p>
                  <p>۲. گزینه Add to Home Screen (افزودن به صفحه اصلی) را انتخاب کنید.</p>
                  <p>۳. روی Add بزنید تا آیکون سنگ‌نگار مانند یک اپلیکیشن نصب شود.</p>
                </div>
              ) : (
                <>
                  <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-3.5 space-y-1.5">
                    <div className="font-semibold text-[#1C1B19]">کامپیوتر (Chrome / Edge)</div>
                    <p>۱. اپلیکیشن را در تب مستقل مرورگر باز کنید.</p>
                    <p>۲. در نوار آدرس بالای مرورگر روی آیکون «نصب / Install» کلیک کنید (یا از منوی سه‌نقطه گزینه Install App را انتخاب نمایید).</p>
                  </div>
                  <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-3.5 space-y-1.5">
                    <div className="font-semibold text-[#1C1B19]">موبایل اندروید (Chrome)</div>
                    <p>از منوی سه‌نقطه گوشه بالا گزینه «Add to Home screen / نصب برنامه» را بزنید.</p>
                  </div>
                </>
              )}
              <p className="text-[11px] text-[#66625A]">
                نکته: پس از نصب، سنگ‌نگار در پنجره اختصاصی و بدون نوار مرورگر اجرا می‌شود و تمامی اطلاعات شما همچنان به‌صورت خودکار روی فضای ابری ذخیره می‌گردند.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-md bg-[#1F4E46] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#173D36] cursor-pointer"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="no-print fixed bottom-5 right-5 z-[65] flex items-center gap-2 rounded-md border border-[#B45309]/40 bg-white px-4 py-2.5 text-xs font-medium text-[#B45309] shadow-lg">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>حالت آفلاین — تغییرات پس از اتصال مجدد همگام می‌شوند.</span>
    </div>
  );
}
