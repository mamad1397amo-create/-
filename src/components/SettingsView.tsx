import { useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
  Square,
  Sun,
  TabletSmartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppTheme } from '../lib/theme';
import {
  AppPreferences,
  DEFAULT_PREFERENCES,
  downloadTextFile,
} from '../lib/preferences';
import { getTodayIso, toPersianDigits } from '../lib/jalali';
import { Buyer, CustomReminder, Deal, Inquiry, InventoryItem, Supplier } from '../types/crm';
import { Field, NumberInput, TextArea, TextInput } from './FormFields';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  preferences: AppPreferences;
  onSavePreferences: (prefs: AppPreferences) => void;
  theme?: AppTheme;
  onChangeTheme?: (theme: AppTheme) => void;
  demoMode: boolean;
  onToggleDemoMode: (active: boolean) => void;
  savedSampleCount: number;
  deletingSample: boolean;
  onDeleteSavedSampleData: () => Promise<void>;
  totalRealCount: number;
  deletingAll: boolean;
  onDeleteAllRealData: () => Promise<void>;
  realData: {
    suppliers: Supplier[];
    buyers: Buyer[];
    inventory: InventoryItem[];
    inquiries: Inquiry[];
    deals: Deal[];
    reminders?: CustomReminder[];
  };
  onRestoreBackup: (payload: {
    suppliers?: Array<Record<string, unknown>>;
    buyers?: Array<Record<string, unknown>>;
    inventory?: Array<Record<string, unknown>>;
    inquiries?: Array<Record<string, unknown>>;
    deals?: Array<Record<string, unknown>>;
    reminders?: Array<Record<string, unknown>>;
  }) => Promise<void>;
  onToast: (kind: 'success' | 'error', text: string) => void;
}

const STORE_CHECKLIST_KEY = 'sangnegar_store_checklist_v1';

const STORE_CHECKLIST_ITEMS: Array<{ id: string; label: string; hint: string }> = [
  {
    id: 'public_url',
    label: 'انتشار عمومی برنامه و دریافت آدرس HTTPS دائمی',
    hint: 'برای PWABuilder، گوگل پلی و کافه بازار از آدرس نهایی منتشرشده استفاده کنید.',
  },
  {
    id: 'keystore',
    label: 'ساخت کلید امضای دیجیتال (Keystore) و نگهداری امن آن',
    hint: 'رمز و فایل Keystore را برای به‌روزرسانی‌های بعدی در جای امن نگه دارید.',
  },
  {
    id: 'assets',
    label: 'آماده‌سازی آیکون ۵۱۲×۵۱۲ و اسکرین‌شات‌های محیط فارسی',
    hint: 'آیکون‌های اصلی و Maskable داخل پروژه قرار دارند؛ ۳ تا ۵ تصویر از محیط برنامه بگیرید.',
  },
  {
    id: 'package',
    label: 'دریافت خروجی .aab برای گوگل پلی و .apk برای کافه بازار',
    hint: 'از طریق PWABuilder یا Bubblewrap / Android Studio با فایل‌های دانلودشده زیر.',
  },
  {
    id: 'privacy',
    label: 'ثبت آدرس صفحه سیاست حریم خصوصی در پنل مارکت',
    hint: 'آدرس /privacy-policy.html روی دامنه اصلی شما قابل استفاده است.',
  },
  {
    id: 'submit',
    label: 'آپلود بسته امضاشده و ارسال برای بررسی نهایی',
    hint: 'در پیشخوان توسعه‌دهندگان Google Play Console یا کافه بازار ثبت و منتشر کنید.',
  },
];

function loadStoreChecklist(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORE_CHECKLIST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function SettingsView({
  preferences,
  onSavePreferences,
  theme = 'light',
  onChangeTheme,
  demoMode,
  onToggleDemoMode,
  savedSampleCount,
  deletingSample,
  onDeleteSavedSampleData,
  totalRealCount,
  deletingAll,
  onDeleteAllRealData,
  realData,
  onRestoreBackup,
  onToast,
}: SettingsViewProps) {
  const [form, setForm] = useState<AppPreferences>(preferences);
  const [confirmSampleDelete, setConfirmSampleDelete] = useState(false);
  const [wipePhrase, setWipePhrase] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [platformTab, setPlatformTab] = useState<'android' | 'ios' | 'windows'>('android');
  const [checklist, setChecklist] = useState<Record<string, boolean>>(loadStoreChecklist);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const privacyUrl = `${appOrigin}/privacy-policy.html`;
  const completedChecks = STORE_CHECKLIST_ITEMS.filter((item) => Boolean(checklist[item.id])).length;

  const toggleChecklistItem = (id: string) => {
    setChecklist((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORE_CHECKLIST_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const copyText = async (text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', successMsg);
    } catch {
      onToast('error', 'کپی خودکار در این مرورگر پشتیبانی نشد.');
    }
  };

  const handleCopyInviteMessage = () => {
    const brand = (preferences.companyName || 'سنگ‌نگار').trim();
    const message = [
      `دعوت به نصب اپلیکیشن ${brand} (CRM تجارت سنگ):`,
      appOrigin,
      '',
      '• اندروید (Chrome): لینک را باز کنید و «نصب اپلیکیشن» یا «افزودن به صفحه اصلی» را بزنید.',
      '• آیفون و آیپد (Safari): دکمه Share را بزنید و گزینه Add to Home Screen را انتخاب کنید.',
      '• ویندوز (Chrome / Edge): آیکون نصب در نوار آدرس مرورگر را بزنید تا به‌صورت برنامه دسکتاپ اضافه شود.',
    ].join('\n');
    void copyText(message, 'متن دعوت‌نامه واتس‌اپ و تلگرام کپی شد.');
  };

  const handleSavePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePreferences(form);
    onToast('success', 'تنظیمات پیش‌فاکتور و آستانه هشدارها ذخیره شد.');
  };

  const handleExportJsonBackup = () => {
    const payload = {
      app: 'sangnegar-crm',
      version: 1,
      exportedAt: getTodayIso(),
      preferences: form,
      suppliers: realData.suppliers.map(({ id: _i, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
      buyers: realData.buyers.map(({ id: _i, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
      inventory: realData.inventory.map(({ id: _i, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
      inquiries: realData.inquiries.map(({ id: _i, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
      deals: realData.deals.map(({ id: _i, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
      reminders: (realData.reminders || []).map(({ id: _i, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
    };
    downloadTextFile(`Sangnegar-Backup-${getTodayIso()}.json`, JSON.stringify(payload, null, 2));
    onToast('success', 'فایل پشتیبان کامل (JSON) دانلود شد.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      onToast('error', 'حجم فایل پشتیبان نباید بیشتر از ۱۵ مگابایت باشد.');
      if (backupInputRef.current) backupInputRef.current.value = '';
      return;
    }
    setRestoring(true);
    try {
      const text = await file.text();
      const json = JSON.parse(text) as Record<string, unknown>;
      if (!json || typeof json !== 'object' || Array.isArray(json)) {
        throw new Error('bad');
      }
      const hasKnownArray = ['suppliers', 'buyers', 'inventory', 'inquiries', 'deals', 'reminders'].some((k) =>
        Array.isArray(json[k]),
      );
      if (!hasKnownArray) {
        onToast('error', 'ساختار فایل پشتیبان با فرمت سنگ‌نگار مطابقت ندارد.');
        return;
      }
      await onRestoreBackup(json);
      if (backupInputRef.current) backupInputRef.current.value = '';
    } catch {
      onToast('error', 'فایل پشتیبان معتبر نیست.');
    } finally {
      setRestoring(false);
    }
  };

  const handleDownloadCapacitorConfig = () => {
    const cfg = {
      appId: 'ir.sangnegar.crm',
      appName: 'سنگ‌نگار',
      webDir: 'dist',
      bundledWebRuntime: false,
      android: {
        allowMixedContent: false,
        captureInput: true,
      },
      ios: {
        contentInset: 'automatic',
        scheme: 'SangnegarCRM',
      },
      plugins: {
        SplashScreen: {
          launchShowDuration: 1200,
          backgroundColor: '#F7F6F3',
          showSpinner: false,
        },
      },
    };
    downloadTextFile('capacitor.config.json', JSON.stringify(cfg, null, 2));
    onToast('success', 'فایل capacitor.config.json (اندروید و iOS) دانلود شد.');
  };

  const handleDownloadTwaManifest = () => {
    const host = window.location.host;
    const twa = {
      packageId: 'ir.sangnegar.crm',
      host,
      name: 'سنگ‌نگار — CRM تجارت سنگ',
      launcherName: 'سنگ‌نگار',
      display: 'standalone',
      themeColor: '#1F4E46',
      backgroundColor: '#F7F6F3',
      navigationColor: '#1F4E46',
      startUrl: '/',
      orientation: 'portrait',
      splashScreenFadeOutDuration: 300,
      enableNotifications: true,
      webManifestUrl: `${window.location.origin}/manifest.json`,
      iconUrl: `${window.location.origin}/pwa-512x512.png`,
      maskableIconUrl: `${window.location.origin}/pwa-maskable-512x512.png`,
    };
    downloadTextFile('twa-manifest.json', JSON.stringify(twa, null, 2));
    onToast('success', 'فایل twa-manifest.json (Bubblewrap / گوگل پلی / کافه بازار) دانلود شد.');
  };

  const handleDownloadAssetLinks = () => {
    const assetLinks = [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'ir.sangnegar.crm',
          sha256_cert_fingerprints: [
            'REPLACE_WITH_YOUR_RELEASE_KEYSTORE_SHA256_FINGERPRINT',
          ],
        },
      },
    ];
    downloadTextFile('assetlinks.json', JSON.stringify(assetLinks, null, 2));
    onToast('success', 'قالب assetlinks.json دانلود شد؛ اثر انگشت SHA-256 کلید خود را جایگزین کنید.');
  };

  const handleDownloadElectronConfig = () => {
    const electronCfg = {
      appId: 'ir.sangnegar.crm',
      productName: 'Sangnegar CRM',
      directories: {
        output: 'release',
      },
      files: ['dist/**/*'],
      win: {
        target: [
          { target: 'nsis', arch: ['x64'] },
          { target: 'portable', arch: ['x64'] },
        ],
        artifactName: 'Sangnegar-CRM-Setup-${version}.${ext}',
      },
      nsis: {
        oneClick: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
      },
    };
    downloadTextFile('electron-builder.json', JSON.stringify(electronCfg, null, 2));
    onToast('success', 'فایل electron-builder.json (نسخه ویندوز EXE) دانلود شد.');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Appearance: Light / Dark Stone Theme */}
      {onChangeTheme && (
        <section className="bg-white border border-[#E5E3DD] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#1C1B19]">ظاهر و تم صفحه</h2>
            <p className="mt-1 text-xs text-[#66625A]">
              بین تم روشن (سنگ آلاباستر) و تم تاریک (سنگ بازالت) جابه‌جا شوید؛ پیش‌فاکتور چاپی همیشه با پس‌زمینه سفید چاپ می‌شود.
            </p>
          </div>
          <div className="grid grid-cols-2 border border-[#E5E3DD] bg-[#F7F6F3] p-1 rounded-md gap-1 shrink-0 min-w-[240px]">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`inline-flex items-center justify-center gap-2 rounded px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                theme === 'light'
                  ? 'bg-white text-[#1C1B19] border border-[#E5E3DD]'
                  : 'text-[#66625A] hover:text-[#1C1B19] border border-transparent'
              }`}
            >
              <Sun className="h-3.5 w-3.5 text-[#B45309]" />
              تم روشن
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`inline-flex items-center justify-center gap-2 rounded px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                theme === 'dark'
                  ? 'bg-white text-[#1C1B19] border border-[#E5E3DD]'
                  : 'text-[#66625A] hover:text-[#1C1B19] border border-transparent'
              }`}
            >
              <Moon className="h-3.5 w-3.5 text-[#1F4E46]" />
              تم تاریک
            </button>
          </div>
        </section>
      )}

      {/* Section 1: Safe Demo Mode & Sample Data Cleanup */}
      <section className="bg-white border border-[#E5E3DD] p-6 space-y-5">
        <div className="border-b border-[#E5E3DD] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1C1B19]">مدیریت حالت آزمایشی و داده‌های نمونه</h2>
            <p className="mt-1 text-xs text-[#66625A] leading-relaxed">
              حالت آزمایشی کاملاً ایزوله است و هیچ داده‌ای را در حساب واقعی شما ذخیره نمی‌کند. هر زمان بخواهید با یک کلیک از آن خارج می‌شوید.
            </p>
          </div>
          {demoMode ? (
            <button
              type="button"
              onClick={() => onToggleDemoMode(false)}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#B91C1C] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#991B1B] cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              خروج از حالت نمونه و بازگشت به اطلاعات من
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleDemoMode(true)}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#1F4E46] bg-white px-4 py-2.5 text-xs font-medium text-[#1F4E46] hover:bg-[#1F4E46] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Eye className="h-3.5 w-3.5" />
              مشاهده ایزوله داده‌های نمونه (بدون ذخیره)
            </button>
          )}
        </div>

        {/* Saved sample data detector & 1-click remover */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#F7F6F3] border border-[#E5E3DD] p-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#1C1B19]">
              {savedSampleCount > 0
                ? `${toPersianDigits(savedSampleCount)} رکورد نمونه در دیتابیس واقعی شما شناسایی شد`
                : 'هیچ داده نمونه‌ای در دیتابیس واقعی شما ذخیره نشده است'}
            </div>
            <p className="text-xs text-[#66625A]">
              {savedSampleCount > 0
                ? 'با زدن دکمه روبه‌رو، فقط داده‌های نمونه (عباس‌آباد، دهبید، الهیه و...) حذف می‌شوند و اطلاعات شخصی شما دست‌نخورده باقی می‌مانند.'
                : 'تمام رکوردهای ذخیره‌شده فعلی متعلق به کسب‌وکار خودتان است.'}
            </p>
          </div>
          {savedSampleCount > 0 && (
            confirmSampleDelete ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={deletingSample}
                  onClick={async () => {
                    await onDeleteSavedSampleData();
                    setConfirmSampleDelete(false);
                  }}
                  className="rounded-md bg-[#B91C1C] px-4 py-2 text-xs font-medium text-white hover:bg-[#991B1B] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {deletingSample ? 'در حال حذف...' : 'تأیید و حذف نمونه‌ها'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSampleDelete(false)}
                  className="rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#66625A] cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSampleDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#B91C1C]/40 bg-white px-4 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                حذف داده‌های نمونه ذخیره‌شده
              </button>
            )
          )}
        </div>
      </section>

      {/* Section 2: Multi-platform Distribution Hub */}
      <section className="bg-white border border-[#E5E3DD] p-6 space-y-5">
        <div className="border-b border-[#E5E3DD] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Share2 className="h-5 w-5 text-[#1F4E46] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-[#1C1B19]">مرکز نصب، ارسال به کاربران و انتشار در مارکت‌ها</h2>
              <p className="mt-1 text-xs text-[#66625A] leading-relaxed">
                لینک نصب را برای کاربران اندروید، آیفون و ویندوز بفرستید یا بسته‌های آماده انتشار در گوگل پلی، کافه بازار، اپ‌استور و ویندوز را دریافت کنید.
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>

        {/* Shareable link & invite message bar */}
        <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-semibold text-[#1C1B19]">ارسال سریع لینک نصب برای کاربران</div>
            <div className="text-[11px] font-mono text-[#66625A] truncate" dir="ltr">
              {appOrigin}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void copyText(appOrigin, 'آدرس مستقیم نصب برنامه کپی شد.')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5 text-[#1F4E46]" />
              کپی لینک مستقیم
            </button>
            <button
              type="button"
              onClick={handleCopyInviteMessage}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#173D36] cursor-pointer whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" />
              کپی متن دعوت (واتس‌اپ / تلگرام)
            </button>
          </div>
        </div>

        {/* Platform segmented tabs */}
        <div className="grid grid-cols-3 border border-[#E5E3DD] bg-[#F7F6F3] p-1 rounded-md gap-1">
          {(
            [
              { id: 'android', label: 'اندروید و مارکت‌ها', icon: Smartphone },
              { id: 'ios', label: 'آیفون و آیپد (iOS)', icon: TabletSmartphone },
              { id: 'windows', label: 'ویندوز (EXE)', icon: Monitor },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = platformTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPlatformTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#1C1B19] border border-[#E5E3DD]'
                    : 'text-[#66625A] hover:text-[#1C1B19] border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Android / Google Play / Cafe Bazaar tab */}
        {platformTab === 'android' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#66625A] leading-relaxed">
              <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-4 space-y-2">
                <div className="font-semibold text-[#1C1B19] text-sm">انتشار در گوگل پلی (.aab) و کافه بازار (.apk)</div>
                <p>۱. آدرس عمومی HTTPS برنامه را در سرویس PWABuilder.com وارد کنید و گزینه Android را انتخاب کنید.</p>
                <p>۲. یا از ابزار رسمی Google Bubblewrap / Android Studio به همراه فایل‌های زیر خروجی امضاشده بگیرید.</p>
                <p>۳. گوگل پلی فایل <span className="font-mono">AAB</span> و کافه بازار فایل <span className="font-mono">APK</span> امضاشده می‌پذیرند.</p>
              </div>

              <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-4 space-y-2">
                <div className="font-semibold text-[#1C1B19] text-sm">نصب فوری برای کاربران (بدون نیاز به مارکت)</div>
                <p>۱. کاربر لینک برنامه را با مرورگر Chrome در گوشی اندروید باز می‌کند.</p>
                <p>۲. دکمه «نصب اپلیکیشن» بالای صفحه یا «Install App» از منوی سه‌نقطه Chrome را می‌زند.</p>
                <p>۳. برنامه با آیکون اختصاصی، نوار پایین موبایل، میانبرهای سریع و بدون نوار مرورگر اجرا می‌شود.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadTwaManifest}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#1F4E46]" />
                دانلود twa-manifest.json
              </button>
              <button
                type="button"
                onClick={handleDownloadCapacitorConfig}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#1F4E46]" />
                دانلود capacitor.config.json
              </button>
              <button
                type="button"
                onClick={handleDownloadAssetLinks}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#1F4E46]" />
                دانلود assetlinks.json
              </button>
              <a
                href="/privacy-policy.html"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1F4E46] hover:bg-[#F7F6F3] whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                مشاهده سیاست حریم خصوصی
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => void copyText(privacyUrl, 'آدرس صفحه سیاست حریم خصوصی کپی شد.')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#66625A] hover:text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
              >
                <Copy className="h-3.5 w-3.5" />
                کپی لینک حریم خصوصی
              </button>
            </div>

            {/* Interactive Google Play & Cafe Bazaar checklist */}
            <div className="border-t border-[#E5E3DD] pt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#1C1B19]">چک‌لیست آماده انتشار در گوگل پلی و کافه بازار</div>
                <span className="text-xs font-medium text-[#1F4E46] tabular-nums">
                  {toPersianDigits(completedChecks)} از {toPersianDigits(STORE_CHECKLIST_ITEMS.length)} انجام‌شده
                </span>
              </div>
              <div className="divide-y divide-[#E5E3DD] border border-[#E5E3DD]">
                {STORE_CHECKLIST_ITEMS.map((item) => {
                  const checked = Boolean(checklist[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleChecklistItem(item.id)}
                      className="w-full flex items-start gap-3 p-3 text-right hover:bg-[#F7F6F3] transition-colors cursor-pointer"
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-[#1F4E46] mt-0.5 shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-[#9A958B] mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className={`text-xs font-medium ${checked ? 'text-[#66625A] line-through' : 'text-[#1C1B19]'}`}>
                          {item.label}
                        </div>
                        <div className="text-[11px] text-[#66625A] mt-0.5">{item.hint}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* iOS / App Store tab */}
        {platformTab === 'ios' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#66625A] leading-relaxed">
              <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-4 space-y-2">
                <div className="font-semibold text-[#1C1B19] text-sm">نصب فوری روی آیفون و آیپد (Safari)</div>
                <p>۱. کاربر لینک برنامه را در مرورگر Safari آیفون یا آیپد باز می‌کند.</p>
                <p>۲. آیکون اشتراک‌گذاری (Share) را در نوار پایین Safari لمس می‌کند.</p>
                <p>۳. گزینه «Add to Home Screen» و سپس «Add» را می‌زند تا آیکون سنگ‌نگار کنار برنامه‌های گوشی قرار بگیرد.</p>
              </div>

              <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-4 space-y-2">
                <div className="font-semibold text-[#1C1B19] text-sm">ساخت فایل IPA برای TestFlight و App Store</div>
                <p>۱. فایل <span className="font-mono">capacitor.config.json</span> را روی مک (macOS) همراه پروژه قرار دهید.</p>
                <p>۲. دستورات <span className="font-mono" dir="ltr">npx cap add ios</span> و <span className="font-mono" dir="ltr">npx cap open ios</span> را اجرا کنید.</p>
                <p>۳. در Xcode با حساب Apple Developer برنامه را امضا و روی TestFlight یا App Store منتشر کنید.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadCapacitorConfig}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#1F4E46]" />
                دانلود capacitor.config.json (مجهز به تنظیمات iOS)
              </button>
              <a
                href="/privacy-policy.html"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1F4E46] hover:bg-[#F7F6F3] whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                مشاهده سیاست حریم خصوصی
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}

        {/* Windows EXE / Microsoft Store tab */}
        {platformTab === 'windows' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#66625A] leading-relaxed">
              <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-4 space-y-2">
                <div className="font-semibold text-[#1C1B19] text-sm">نصب فوری دسکتاپ روی ویندوز (Chrome / Edge)</div>
                <p>۱. آدرس برنامه را در مرورگر Chrome یا Microsoft Edge روی ویندوز باز کنید.</p>
                <p>۲. آیکون «نصب اپلیکیشن» در انتهای نوار آدرس یا منوی بالا را کلیک کنید.</p>
                <p>۳. سنگ‌نگار به‌عنوان پنجره مستقل در منوی Start و دسکتاپ ویندوز اضافه می‌شود.</p>
              </div>

              <div className="bg-[#F7F6F3] border border-[#E5E3DD] p-4 space-y-2">
                <div className="font-semibold text-[#1C1B19] text-sm">ساخت فایل نصبی EXE یا MSIX (مایکروسافت استور)</div>
                <p>۱. برای نسخه سریع مایکروسافت استور: آدرس عمومی برنامه را در PWABuilder.com وارد و بسته Windows (MSIX) بگیرید.</p>
                <p>۲. برای نصاب مستقل <span className="font-mono">Setup.exe</span> و نسخه Portable: از فایل پیکربندی <span className="font-mono">electron-builder.json</span> استفاده کنید.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadElectronConfig}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#1F4E46]" />
                دانلود electron-builder.json (نصاب ویندوز EXE)
              </button>
              <a
                href="/privacy-policy.html"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1F4E46] hover:bg-[#F7F6F3] whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                مشاهده سیاست حریم خصوصی
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}

        <p className="text-[11px] text-[#66625A] border-t border-[#E5E3DD] pt-3 leading-relaxed">
          توجه: تولید و امضای دیجیتال باینری‌های بومی (<span className="font-mono">.apk / .aab / .ipa / .exe</span>) در محیط مرورگر انجام نمی‌شود؛ اما مانیفست PWA، آیکون‌های Maskable، فایل‌های تنظیمات اندروید/iOS/ویندوز، راهنمای ساخت (<span className="font-mono">BUILD_GUIDE.md</span>) و صفحه سیاست حریم خصوصی همگی آماده شده‌اند تا به‌سرعت از طریق PWABuilder، Capacitor یا Electron خروجی نهایی بگیرید.
        </p>
      </section>

      {/* Section 3: Personalize Letterhead & Alert Thresholds */}
      <form onSubmit={handleSavePrefs} className="bg-white border border-[#E5E3DD] p-6 space-y-5">
        <div className="border-b border-[#E5E3DD] pb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1C1B19]">سربرگ پیش‌فاکتور و آستانه هشدارهای هوشمند</h2>
            <p className="mt-1 text-xs text-[#66625A]">اطلاعات شرکت شما در چاپ پیش‌فاکتور PDF و پیشنهاد قیمت‌ها نمایش داده می‌شود</p>
          </div>
          <button
            type="button"
            onClick={() => setForm(DEFAULT_PREFERENCES)}
            className="inline-flex items-center gap-1 text-xs text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            پیش‌فرض
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="نام تجاری / مجموعه شما">
            <TextInput
              value={form.companyName}
              onChange={(companyName) => setForm({ ...form, companyName })}
              maxLength={120}
            />
          </Field>
          <Field label="شماره تماس روی پیش‌فاکتور">
            <TextInput
              value={form.companyPhone}
              onChange={(companyPhone) => setForm({ ...form, companyPhone })}
              dir="ltr"
              placeholder="0912..."
              maxLength={60}
              className="font-mono text-left"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="توضیح کوتاه زیر نام مجموعه">
            <TextInput
              value={form.companySubtitle}
              onChange={(companySubtitle) => setForm({ ...form, companySubtitle })}
              maxLength={180}
            />
          </Field>
          <Field label="اعتبار پیش‌فاکتور (روز)">
            <NumberInput
              value={form.quoteValidityDays}
              min={1}
              onChange={(quoteValidityDays) => setForm({ ...form, quoteValidityDays })}
            />
          </Field>
        </div>

        <Field label="آدرس دفتر / انبار یا سنگبری">
          <TextInput
            value={form.companyAddress}
            onChange={(companyAddress) => setForm({ ...form, companyAddress })}
            maxLength={240}
          />
        </Field>

        <Field label="یادداشت ثابت پاورقی پیش‌فاکتور">
          <TextArea
            value={form.quoteFooterNote}
            onChange={(quoteFooterNote) => setForm({ ...form, quoteFooterNote })}
            rows={2}
            maxLength={240}
          />
        </Field>

        <div className="border-t border-[#E5E3DD] pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Field label="هشدار آپدیت قیمت خریدار (روز)">
            <NumberInput
              value={form.buyerPriceAlertDays}
              min={7}
              onChange={(buyerPriceAlertDays) => setForm({ ...form, buyerPriceAlertDays })}
            />
          </Field>
          <Field label="هشدار تأیید موجودی (روز)">
            <NumberInput
              value={form.inventoryConfirmAlertDays}
              min={3}
              onChange={(inventoryConfirmAlertDays) => setForm({ ...form, inventoryConfirmAlertDays })}
            />
          </Field>
          <Field label="هشدار استعلام تأمین‌کننده (روز)">
            <NumberInput
              value={form.supplierInquiryAlertDays}
              min={7}
              onChange={(supplierInquiryAlertDays) => setForm({ ...form, supplierInquiryAlertDays })}
            />
          </Field>
          <Field label="هشدار نزدیک سررسید چک (روز)">
            <NumberInput
              value={form.checkDueSoonDays}
              min={1}
              onChange={(checkDueSoonDays) => setForm({ ...form, checkDueSoonDays })}
            />
          </Field>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#173D36] cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            ذخیره تنظیمات
          </button>
        </div>
      </form>

      {/* Section 4: Full JSON Backup & Restore + Danger Zone */}
      <section className="bg-white border border-[#E5E3DD] p-6 space-y-5">
        <div className="border-b border-[#E5E3DD] pb-4">
          <h2 className="text-base font-semibold text-[#1C1B19]">پشتیبان‌گیری کامل و بازیابی (JSON)</h2>
          <p className="mt-1 text-xs text-[#66625A]">
            از کل اطلاعات واقعی خود ({toPersianDigits(totalRealCount)} رکورد در ۵ جدول) نسخه پشتیبان بگیرید تا هر زمان روی همین حساب یا حساب جدید بازیابی کنید.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJsonBackup}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#173D36] cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" />
            دانلود پشتیبان کامل JSON
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-4 py-2.5 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer">
            <Upload className="h-3.5 w-3.5 text-[#1F4E46]" />
            {restoring ? 'در حال بازیابی...' : 'بازیابی از فایل JSON'}
            <input
              ref={backupInputRef}
              type="file"
              accept=".json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>
        </div>

        {totalRealCount > 0 && (
          <div className="border-t border-[#E5E3DD] pt-4 space-y-3">
            <div className="text-xs font-semibold text-[#B91C1C]">پاک‌سازی کامل و شروع از صفر</div>
            <p className="text-xs text-[#66625A] leading-relaxed">
              اگر می‌خواهید همه {toPersianDigits(totalRealCount)} رکورد ذخیره‌شده در حساب واقعی خود را پاک کنید، کلمه <strong>حذف</strong> را در کادر زیر بنویسید و دکمه پاک‌سازی را بزنید.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={wipePhrase}
                onChange={(e) => setWipePhrase(e.target.value)}
                placeholder="بنویسید: حذف"
                className="w-40 rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#1C1B19] focus:border-[#B91C1C] focus:outline-none"
              />
              <button
                type="button"
                disabled={wipePhrase.trim() !== 'حذف' || deletingAll}
                onClick={async () => {
                  await onDeleteAllRealData();
                  setWipePhrase('');
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#B91C1C] px-4 py-2 text-xs font-medium text-white hover:bg-[#991B1B] disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingAll ? 'در حال پاک‌سازی...' : 'حذف همه اطلاعات حساب'}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="bg-white border border-[#E5E3DD] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#1C1B19]">درباره سامانه سنگ‌نگار</h3>
            <p className="mt-1 text-xs text-[#66625A] leading-relaxed">
              سامانه مدیریت ارتباط با مشتری و معاملات سنگ طبیعی با پشتیبانی از حالت آفلاین، تاریخ شمسی، هشدارهای ساعتی و گالری فایل.
            </p>
          </div>
          <div className="text-xs text-[#66625A] sm:text-left shrink-0">
            <div>سازندگان:</div>
            <div className="mt-0.5 font-semibold text-[#1C1B19]">محمد عموتقی و آرمان براهیمی</div>
          </div>
        </div>
      </section>
    </div>
  );
}
