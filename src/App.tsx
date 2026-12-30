import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  BellRing,
  Building2,
  Calculator,
  CloudUpload,
  FileSpreadsheet,
  FileText,
  Images,
  Layers,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Menu,
  Moon,
  ReceiptText,
  Search,
  Send,
  Settings,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { auth, testConnection } from './lib/firebase';
import {
  batchDeleteRecords,
  createRecord,
  deleteRecord,
  sanitizeBuyerPayload,
  sanitizeDealPayload,
  sanitizeInquiryPayload,
  sanitizeInventoryPayload,
  sanitizeReminderPayload,
  sanitizeSupplierPayload,
  subscribeCollection,
  updateRecord,
} from './lib/firestoreService';
import { buildSmartAlerts } from './lib/alerts';
import { exportFullWorkbook } from './lib/excel';
import {
  addDaysIso,
  combineIsoDateAndTime,
  dateToIsoLocal,
  formatJalali,
  formatTimeFa,
  getTodayIso,
  toPersianDigits,
} from './lib/jalali';
import { playSoftReminderChime, showSystemNotification } from './lib/notifications';
import { AppTheme, loadTheme, saveTheme } from './lib/theme';
import {
  AppPreferences,
  buildDemoPreviewDataset,
  detectSavedSampleRecords,
  loadPreferences,
  savePreferences,
} from './lib/preferences';
import {
  batchDeleteLocalItems,
  countLocalDbRecords,
  createLocalItem,
  createLocalItemWithId,
  deleteLocalItem,
  isLocalModeEnabled,
  loadLocalDb,
  LocalDb,
  saveLocalDb,
  setLocalModeEnabled,
  setLocalStorageQuotaHandler,
  updateLocalItem,
} from './lib/localStore';
import {
  Buyer,
  CustomReminder,
  Deal,
  Inquiry,
  InventoryItem,
  NavSection,
  Supplier,
} from './types/crm';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastItem, ToastStack } from './components/Toast';
import { DashboardView } from './components/DashboardView';
import { AlertsView } from './components/AlertsView';
import { SuppliersView } from './components/SuppliersView';
import { BuyersView } from './components/BuyersView';
import { InventoryView } from './components/InventoryView';
import { InquiriesView } from './components/InquiriesView';
import { DealsView } from './components/DealsView';
import { MediaGalleryView } from './components/MediaGalleryView';
import { ExcelView } from './components/ExcelView';
import { AnalyticsView } from './components/AnalyticsView';
import { CalculatorView } from './components/CalculatorView';
import { SettingsView } from './components/SettingsView';
import { ContactView } from './components/ContactView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { LiveClock } from './components/LiveClock';

const NAV_META: Record<NavSection, { title: string; subtitle: string }> = {
  dashboard: { title: 'داشبورد مدیریتی', subtitle: 'خلاصه موجودی، معاملات، سود نهایی و پیگیری‌های فوری' },
  analytics: { title: 'نمودارها و گزارش تحلیلی', subtitle: 'نمودارهای ستونی فروش، سود، مطالبات، موجودی سنگ و قیف استعلام‌ها' },
  alerts: { title: 'هشدارها و پیگیری‌ها', subtitle: 'یادآوری به‌روزرسانی قیمت خریداران، تأیید موجودی و سررسید چک‌ها' },
  suppliers: { title: 'تأمین‌کنندگان', subtitle: 'جدول اول: سنگبری‌ها، معادن، شرایط فروش و تاریخچه استعلام' },
  buyers: { title: 'خریداران', subtitle: 'جدول دوم: اطلاعات تماس، محدوده قیمت، نیاز خرید و آپدیت ماهانه' },
  inventory: { title: 'موجودی و محصولات', subtitle: 'جدول سوم: اسلب، تایل، کوپ، ابعاد، سورت و شماره بسته/پالت' },
  inquiries: { title: 'استعلام‌ها و پیشنهادهای فروش', subtitle: 'جدول چهارم: مقایسه قیمت تأمین‌کنندگان، چاپ پیش‌فاکتور و پیگیری پاسخ مشتری' },
  deals: { title: 'معاملات و تعهدات مالی', subtitle: 'جدول پنجم: خرید، فروش، هزینه، چک، مطالبات، بدهی و سود نهایی' },
  gallery: { title: 'گالری و فایل‌های سنگ', subtitle: 'عکس و ویدیوی پالت‌ها و اسلب‌ها از گالری دستگاه یا پوشه فایل سیستم' },
  calculator: { title: 'ماشین‌حساب تجارت سنگ', subtitle: 'محاسبه متراژ، وزن تقریبی محموله، بهای تمام‌شده، سود و قیمت صادراتی' },
  excel: { title: 'خروجی و ورود اکسل', subtitle: 'دریافت فایل اکسل ۵ برگ فارسی یا بارگذاری لیست‌های قدیمی' },
  settings: { title: 'تنظیمات و انتشار', subtitle: 'نصب و ارسال نسخه اندروید، iOS و ویندوز، انتشار در گوگل پلی و کافه بازار، سربرگ و پشتیبان' },
  contact: { title: 'ارتباط با ما', subtitle: 'پشتیبانی، پیشنهادها و ارتباط مستقیم با سازندگان از طریق تلگرام' },
};

const VALID_SECTIONS = new Set<NavSection>([
  'dashboard',
  'analytics',
  'alerts',
  'suppliers',
  'buyers',
  'inventory',
  'inquiries',
  'deals',
  'gallery',
  'calculator',
  'excel',
  'settings',
  'contact',
]);

function readInitialSection(): NavSection {
  try {
    const param = new URLSearchParams(window.location.search).get('section') as NavSection | null;
    if (param && VALID_SECTIONS.has(param)) return param;
  } catch {
    // Ignore URL errors
  }
  return 'dashboard';
}

function CrmWorkspace({
  user,
  isLocalMode,
  onExitLocalMode,
}: {
  user: User | null;
  isLocalMode: boolean;
  onExitLocalMode: () => void;
}) {
  const [section, setSection] = useState<NavSection>(readInitialSection);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [preferences, setPreferences] = useState<AppPreferences>(loadPreferences);
  const [theme, setTheme] = useState<AppTheme>(loadTheme);

  const handleSetTheme = useCallback((next: AppTheme) => {
    setTheme(next);
    saveTheme(next);
  }, []);

  // Local device DB (works 100% offline / no VPN / no Google account)
  const [localDb, setLocalDb] = useState<LocalDb>(() => (isLocalMode ? loadLocalDb() : {
    suppliers: [],
    buyers: [],
    inventory: [],
    inquiries: [],
    deals: [],
    reminders: [],
  }));

  // Real Firestore data
  const [cloudSuppliers, setCloudSuppliers] = useState<Supplier[]>([]);
  const [cloudBuyers, setCloudBuyers] = useState<Buyer[]>([]);
  const [cloudInventory, setCloudInventory] = useState<InventoryItem[]>([]);
  const [cloudInquiries, setCloudInquiries] = useState<Inquiry[]>([]);
  const [cloudDeals, setCloudDeals] = useState<Deal[]>([]);
  const [cloudReminders, setCloudReminders] = useState<CustomReminder[]>([]);
  const [loadedFlags, setLoadedFlags] = useState({
    suppliers: isLocalMode,
    buyers: isLocalMode,
    inventory: isLocalMode,
    inquiries: isLocalMode,
    deals: isLocalMode,
  });

  // Cloud account verification & local-to-cloud sync states
  const [emailVerified, setEmailVerified] = useState<boolean>(user ? user.emailVerified : true);
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [pendingLocalSyncCount, setPendingLocalSyncCount] = useState<number>(() =>
    !isLocalMode && user ? countLocalDbRecords(loadLocalDb()) : 0,
  );
  const [syncingLocal, setSyncingLocal] = useState(false);

  // Active due reminder in-app banner
  const [dueReminderBanner, setDueReminderBanner] = useState<CustomReminder | null>(null);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  const realSuppliers = isLocalMode ? localDb.suppliers : cloudSuppliers;
  const realBuyers = isLocalMode ? localDb.buyers : cloudBuyers;
  const realInventory = isLocalMode ? localDb.inventory : cloudInventory;
  const realInquiries = isLocalMode ? localDb.inquiries : cloudInquiries;
  const realDeals = isLocalMode ? localDb.deals : cloudDeals;
  const realReminders = isLocalMode ? localDb.reminders : cloudReminders;

  // Safe isolated Demo Preview Mode (never touches real Firestore!)
  const [demoMode, setDemoMode] = useState(false);
  const demoDataset = useMemo(() => buildDemoPreviewDataset(), []);

  const suppliers = demoMode ? demoDataset.suppliers : realSuppliers;
  const buyers = demoMode ? demoDataset.buyers : realBuyers;
  const inventory = demoMode ? demoDataset.inventory : realInventory;
  const inquiries = demoMode ? demoDataset.inquiries : realInquiries;
  const deals = demoMode ? demoDataset.deals : realDeals;
  const reminders = demoMode ? [] : realReminders;

  const savedSample = useMemo(
    () =>
      detectSavedSampleRecords({
        suppliers: realSuppliers,
        buyers: realBuyers,
        inventory: realInventory,
        inquiries: realInquiries,
        deals: realDeals,
      }),
    [realSuppliers, realBuyers, realInventory, realInquiries, realDeals],
  );

  const totalRealCount =
    realSuppliers.length +
    realBuyers.length +
    realInventory.length +
    realInquiries.length +
    realDeals.length +
    realReminders.length;

  const [deletingSample, setDeletingSample] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const [confirmBannerDelete, setConfirmBannerDelete] = useState(false);
  const [draftFromInquiry, setDraftFromInquiry] = useState<Inquiry | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((kind: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Warn immediately if localStorage runs out of space (e.g. many product photos in offline mode)
  useEffect(() => {
    setLocalStorageQuotaHandler(() => {
      pushToast('error', 'فضای حافظه مرورگر برای ذخیره محلی پر شده است. می‌توانید چند عکس بزرگ را حذف یا اطلاعات را به فضای ابری منتقل کنید.');
    });
    return () => setLocalStorageQuotaHandler(null);
  }, [pushToast]);

  // Global search keyboard shortcut (Ctrl+K / Cmd+K)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Subscribe to all owner-scoped collections when in cloud mode
  useEffect(() => {
    if (isLocalMode || !user) return;
    const uid = user.uid;
    let offlineToastShown = false;
    let genericToastShown = false;

    const onErr = (err?: Error) => {
      const msg = err?.message || '';
      const isUnavailable =
        msg.includes('unavailable') ||
        msg.includes('offline') ||
        msg.includes('Could not reach Cloud Firestore') ||
        (typeof navigator !== 'undefined' && !navigator.onLine);
      if (isUnavailable) {
        if (!offlineToastShown) {
          offlineToastShown = true;
          pushToast(
            'error',
            'اتصال به پایگاه داده ابری برقرار نشد؛ برنامه از حافظه کش آفلاین استفاده می‌کند و پس از اتصال خودکار همگام می‌شود.',
          );
        }
        return;
      }
      if (!genericToastShown) {
        genericToastShown = true;
        pushToast('error', 'خطا در دریافت اطلاعات از پایگاه داده ابری.');
      }
    };

    const u1 = subscribeCollection<Supplier>(
      'suppliers',
      uid,
      (items) => {
        offlineToastShown = false;
        genericToastShown = false;
        setCloudSuppliers(items);
        setLoadedFlags((f) => ({ ...f, suppliers: true }));
      },
      onErr,
    );
    const u2 = subscribeCollection<Buyer>(
      'buyers',
      uid,
      (items) => {
        setCloudBuyers(items);
        setLoadedFlags((f) => ({ ...f, buyers: true }));
      },
      onErr,
    );
    const u3 = subscribeCollection<InventoryItem>(
      'inventory',
      uid,
      (items) => {
        setCloudInventory(items);
        setLoadedFlags((f) => ({ ...f, inventory: true }));
      },
      onErr,
    );
    const u4 = subscribeCollection<Inquiry>(
      'inquiries',
      uid,
      (items) => {
        setCloudInquiries(items);
        setLoadedFlags((f) => ({ ...f, inquiries: true }));
      },
      onErr,
    );
    const u5 = subscribeCollection<Deal>(
      'deals',
      uid,
      (items) => {
        setCloudDeals(items);
        setLoadedFlags((f) => ({ ...f, deals: true }));
      },
      onErr,
    );
    const u6 = subscribeCollection<CustomReminder>(
      'reminders',
      uid,
      (items) => {
        setCloudReminders(items);
      },
      onErr,
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, [isLocalMode, user, pushToast]);

  // Keep emailVerified and pending local sync count up to date
  useEffect(() => {
    setEmailVerified(user ? user.emailVerified : true);
    if (!isLocalMode && user) {
      setPendingLocalSyncCount(countLocalDbRecords(loadLocalDb()));
    } else {
      setPendingLocalSyncCount(0);
    }
  }, [isLocalMode, user]);

  const alerts = useMemo(
    () =>
      buildSmartAlerts(
        { suppliers, buyers, inventory, inquiries, deals },
        {
          buyerPriceAlertDays: preferences.buyerPriceAlertDays,
          inventoryConfirmAlertDays: preferences.inventoryConfirmAlertDays,
          supplierInquiryAlertDays: preferences.supplierInquiryAlertDays,
          checkDueSoonDays: preferences.checkDueSoonDays,
        },
      ),
    [suppliers, buyers, inventory, inquiries, deals, preferences],
  );

  const navigate = useCallback((target: NavSection) => {
    setSection(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSavePreferences = (next: AppPreferences) => {
    setPreferences(next);
    savePreferences(next);
  };

  const guardDemoWrite = (): boolean => {
    if (demoMode) {
      pushToast('error', 'در حالت آزمایشی امکان ذخیره وجود ندارد. ابتدا از نوار بالا از حالت نمونه خارج شوید.');
      return true;
    }
    return false;
  };

  const handleToggleDemoMode = (active: boolean) => {
    setDemoMode(active);
    setSection('dashboard');
    pushToast(
      'success',
      active
        ? 'وارد حالت پیش‌نمایش آزمایشی شدید (هیچ داده‌ای روی حساب شما ذخیره نمی‌شود).'
        : 'از حالت آزمایشی خارج شدید و به اطلاعات واقعی خود بازگشتید.',
    );
  };

  const activeUid = user?.uid ?? 'local_device';

  const handleDeleteSavedSampleData = async () => {
    if (savedSample.total === 0) return;
    setDeletingSample(true);
    try {
      const targets: Array<{ collectionName: 'suppliers' | 'buyers' | 'inventory' | 'inquiries' | 'deals'; id: string }> = [
        ...savedSample.suppliers.map((s) => ({ collectionName: 'suppliers' as const, id: s.id })),
        ...savedSample.buyers.map((b) => ({ collectionName: 'buyers' as const, id: b.id })),
        ...savedSample.inventory.map((i) => ({ collectionName: 'inventory' as const, id: i.id })),
        ...savedSample.inquiries.map((q) => ({ collectionName: 'inquiries' as const, id: q.id })),
        ...savedSample.deals.map((d) => ({ collectionName: 'deals' as const, id: d.id })),
      ];
      if (isLocalMode) {
        setLocalDb((prev) => batchDeleteLocalItems(prev, targets));
      } else {
        await batchDeleteRecords(targets);
      }
      setConfirmBannerDelete(false);
      pushToast('success', `${toPersianDigits(targets.length)} رکورد نمونه با موفقیت حذف شد.`);
    } catch {
      pushToast('error', 'حذف داده‌های نمونه انجام نشد.');
    } finally {
      setDeletingSample(false);
    }
  };

  const handleDeleteAllRealData = async () => {
    setDeletingAll(true);
    try {
      const targets: Array<{ collectionName: 'suppliers' | 'buyers' | 'inventory' | 'inquiries' | 'deals' | 'reminders'; id: string }> = [
        ...realSuppliers.map((s) => ({ collectionName: 'suppliers' as const, id: s.id })),
        ...realBuyers.map((b) => ({ collectionName: 'buyers' as const, id: b.id })),
        ...realInventory.map((i) => ({ collectionName: 'inventory' as const, id: i.id })),
        ...realInquiries.map((q) => ({ collectionName: 'inquiries' as const, id: q.id })),
        ...realDeals.map((d) => ({ collectionName: 'deals' as const, id: d.id })),
        ...realReminders.map((r) => ({ collectionName: 'reminders' as const, id: r.id })),
      ];
      if (isLocalMode) {
        setLocalDb((prev) => batchDeleteLocalItems(prev, targets));
      } else {
        await batchDeleteRecords(targets);
      }
      pushToast('success', 'تمام اطلاعات حساب پاک‌سازی شد. اکنون می‌توانید از صفر شروع کنید.');
    } catch {
      pushToast('error', 'پاک‌سازی کامل اطلاعات انجام نشد.');
    } finally {
      setDeletingAll(false);
    }
  };

  const handleRestoreBackup = async (payload: {
    suppliers?: Array<Record<string, unknown>>;
    buyers?: Array<Record<string, unknown>>;
    inventory?: Array<Record<string, unknown>>;
    inquiries?: Array<Record<string, unknown>>;
    deals?: Array<Record<string, unknown>>;
    reminders?: Array<Record<string, unknown>>;
  }) => {
    if (guardDemoWrite()) return;
    const rawSuppliers = Array.isArray(payload.suppliers) ? payload.suppliers : [];
    const rawBuyers = Array.isArray(payload.buyers) ? payload.buyers : [];
    const rawInventory = Array.isArray(payload.inventory) ? payload.inventory : [];
    const rawInquiries = Array.isArray(payload.inquiries) ? payload.inquiries : [];
    const rawDeals = Array.isArray(payload.deals) ? payload.deals : [];
    const rawReminders = Array.isArray(payload.reminders) ? payload.reminders : [];

    const validSuppliers = rawSuppliers
      .filter((s) => s && typeof s === 'object')
      .map((s) => sanitizeSupplierPayload(s as unknown as Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, activeUid))
      .filter((s) => s.companyName.length > 0);
    const validBuyers = rawBuyers
      .filter((b) => b && typeof b === 'object')
      .map((b) => sanitizeBuyerPayload(b as unknown as Omit<Buyer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, activeUid))
      .filter((b) => b.companyName.length > 0);
    const validInventory = rawInventory
      .filter((i) => i && typeof i === 'object')
      .map((i) => sanitizeInventoryPayload(i as unknown as Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, activeUid))
      .filter((i) => i.stoneName.length > 0);
    const validInquiries = rawInquiries
      .filter((q) => q && typeof q === 'object')
      .map((q) => sanitizeInquiryPayload(q as unknown as Omit<Inquiry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, activeUid))
      .filter((q) => q.requestedProduct.length > 0);
    const validDeals = rawDeals
      .filter((d) => d && typeof d === 'object')
      .map((d) => sanitizeDealPayload(d as unknown as Omit<Deal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, activeUid))
      .filter((d) => d.title.length > 0);
    const validReminders = rawReminders
      .filter((r) => r && typeof r === 'object')
      .map((r) => sanitizeReminderPayload(r as unknown as Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, activeUid))
      .filter((r) => r.title.length > 0);

    let count = 0;
    if (isLocalMode) {
      let next = localDb;
      for (const s of validSuppliers.slice(0, 200)) {
        const res = createLocalItemWithId(next, 'suppliers', 'sup', s);
        if (!res.ok) break;
        next = res.db;
        count++;
      }
      for (const b of validBuyers.slice(0, 200)) {
        const res = createLocalItemWithId(next, 'buyers', 'buy', b);
        if (!res.ok) break;
        next = res.db;
        count++;
      }
      for (const i of validInventory.slice(0, 200)) {
        const res = createLocalItemWithId(next, 'inventory', 'inv', i);
        if (!res.ok) break;
        next = res.db;
        count++;
      }
      for (const q of validInquiries.slice(0, 200)) {
        const res = createLocalItemWithId(next, 'inquiries', 'inq', q);
        if (!res.ok) break;
        next = res.db;
        count++;
      }
      for (const d of validDeals.slice(0, 200)) {
        const res = createLocalItemWithId(next, 'deals', 'dl', d);
        if (!res.ok) break;
        next = res.db;
        count++;
      }
      for (const r of validReminders.slice(0, 200)) {
        const res = createLocalItemWithId(next, 'reminders', 'rem', r);
        if (!res.ok) break;
        next = res.db;
        count++;
      }
      setLocalDb(next);
      if (count > 0) {
        pushToast('success', `${toPersianDigits(count)} رکورد از فایل پشتیبان بازیابی شد.`);
      } else {
        pushToast('error', 'رکورد معتبری برای بازیابی پیدا نشد یا حافظه دستگاه پر است.');
      }
      return;
    }

    try {
      for (const s of validSuppliers.slice(0, 100)) {
        await createRecord('suppliers', 'sup', s);
        count++;
      }
      for (const b of validBuyers.slice(0, 100)) {
        await createRecord('buyers', 'buy', b);
        count++;
      }
      for (const i of validInventory.slice(0, 100)) {
        await createRecord('inventory', 'inv', i);
        count++;
      }
      for (const q of validInquiries.slice(0, 100)) {
        await createRecord('inquiries', 'inq', q);
        count++;
      }
      for (const d of validDeals.slice(0, 100)) {
        await createRecord('deals', 'dl', d);
        count++;
      }
      for (const r of validReminders.slice(0, 100)) {
        await createRecord('reminders', 'rem', r);
        count++;
      }
      if (count > 0) {
        pushToast('success', `${toPersianDigits(count)} رکورد از فایل پشتیبان بازیابی شد.`);
      } else {
        pushToast('error', 'رکورد معتبری در فایل پشتیبان یافت نشد.');
      }
    } catch {
      pushToast(
        'error',
        `بازیابی بعد از ${toPersianDigits(count)} رکورد متوقف شد. اتصال اینترنت و تأیید ایمیل حساب ابری را بررسی کنید.`,
      );
    }
  };

  // --- CRUD Handlers ---
  const saveSupplier = async (
    id: string | null,
    data: Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string | null> => {
    if (guardDemoWrite()) return null;
    const payload = sanitizeSupplierPayload(data, activeUid);
    if (isLocalMode) {
      if (id) {
        const { ownerId: _o, ...updateFields } = payload;
        void _o;
        setLocalDb((prev) => updateLocalItem(prev, 'suppliers', id, updateFields));
        pushToast('success', 'اطلاعات تأمین‌کننده به‌روزرسانی شد.');
        return id;
      } else {
        const res = createLocalItemWithId(localDb, 'suppliers', 'sup', payload);
        if (!res.ok) return null;
        setLocalDb(res.db);
        pushToast('success', 'تأمین‌کننده جدید روی دستگاه ثبت شد.');
        return res.id;
      }
    }
    try {
      if (id) {
        const { ownerId: _o, ...updateFields } = payload;
        void _o;
        await updateRecord('suppliers', id, updateFields);
        pushToast('success', 'اطلاعات تأمین‌کننده به‌روزرسانی شد.');
        return id;
      } else {
        const createdId = await createRecord('suppliers', 'sup', payload);
        pushToast('success', 'تأمین‌کننده جدید ثبت شد.');
        return createdId;
      }
    } catch {
      pushToast('error', 'ذخیره اطلاعات تأمین‌کننده انجام نشد.');
      return null;
    }
  };

  const markSupplierQueriedToday = async (id: string) => {
    if (guardDemoWrite()) return;
    if (isLocalMode) {
      setLocalDb((prev) => updateLocalItem(prev, 'suppliers', id, { lastInquiryDate: getTodayIso() }));
      pushToast('success', 'تاریخ آخرین استعلام به امروز به‌روزرسانی شد.');
      return;
    }
    try {
      await updateRecord('suppliers', id, { lastInquiryDate: getTodayIso() });
      pushToast('success', 'تاریخ آخرین استعلام به امروز به‌روزرسانی شد.');
    } catch {
      pushToast('error', 'به‌روزرسانی تاریخ استعلام انجام نشد.');
    }
  };

  const saveBuyer = async (
    id: string | null,
    data: Omit<Buyer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string | null> => {
    if (guardDemoWrite()) return null;
    const payload = sanitizeBuyerPayload(data, activeUid);
    if (isLocalMode) {
      if (id) {
        const { ownerId: _o, ...updateFields } = payload;
        void _o;
        setLocalDb((prev) => updateLocalItem(prev, 'buyers', id, updateFields));
        pushToast('success', 'اطلاعات خریدار به‌روزرسانی شد.');
        return id;
      } else {
        const res = createLocalItemWithId(localDb, 'buyers', 'buy', payload);
        if (!res.ok) return null;
        setLocalDb(res.db);
        pushToast('success', 'خریدار جدید روی دستگاه ثبت شد.');
        return res.id;
      }
    }
    try {
      if (id) {
        const { ownerId: _o, ...updateFields } = payload;
        void _o;
        await updateRecord('buyers', id, updateFields);
        pushToast('success', 'اطلاعات خریدار به‌روزرسانی شد.');
        return id;
      } else {
        const createdId = await createRecord('buyers', 'buy', payload);
        pushToast('success', 'خریدار جدید ثبت شد.');
        return createdId;
      }
    } catch {
      pushToast('error', 'ذخیره اطلاعات خریدار انجام نشد.');
      return null;
    }
  };

  const markBuyerPriceUpdatedToday = async (id: string) => {
    if (guardDemoWrite()) return;
    if (isLocalMode) {
      setLocalDb((prev) => updateLocalItem(prev, 'buyers', id, { lastPriceUpdateDate: getTodayIso() }));
      pushToast('success', 'تاریخ به‌روزرسانی قیمت خریدار برای امروز ثبت شد.');
      return;
    }
    try {
      await updateRecord('buyers', id, { lastPriceUpdateDate: getTodayIso() });
      pushToast('success', 'تاریخ به‌روزرسانی قیمت خریدار برای امروز ثبت شد.');
    } catch {
      pushToast('error', 'ثبت تاریخ به‌روزرسانی قیمت انجام نشد.');
    }
  };

  const saveInventory = async (
    id: string | null,
    data: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string | null> => {
    if (guardDemoWrite()) return null;
    const payload = sanitizeInventoryPayload(data, activeUid);
    if (isLocalMode) {
      if (id) {
        const { ownerId: _o, ...updateFields } = payload;
        void _o;
        setLocalDb((prev) => updateLocalItem(prev, 'inventory', id, updateFields));
        pushToast('success', 'اطلاعات موجودی به‌روزرسانی شد.');
        return id;
      } else {
        const res = createLocalItemWithId(localDb, 'inventory', 'inv', payload);
        if (!res.ok) return null;
        setLocalDb(res.db);
        pushToast('success', 'قلم موجودی جدید روی دستگاه ثبت شد.');
        return res.id;
      }
    }
    try {
      if (id) {
        const { ownerId: _o, ...updateFields } = payload;
        void _o;
        await updateRecord('inventory', id, updateFields);
        pushToast('success', 'اطلاعات موجودی به‌روزرسانی شد.');
        return id;
      } else {
        const createdId = await createRecord('inventory', 'inv', payload);
        pushToast('success', 'قلم موجودی جدید ثبت شد.');
        return createdId;
      }
    } catch {
      pushToast('error', 'ذخیره اطلاعات موجودی انجام نشد.');
      return null;
    }
  };

  const setInventoryImage = async (inventoryId: string, imageDataUrl: string) => {
    if (guardDemoWrite()) return;
    const existing = realInventory.find((i) => i.id === inventoryId);
    if (!existing) return;
    const sanitized = sanitizeInventoryPayload({ ...existing, imageDataUrl }, activeUid);
    const { ownerId: _o, ...updateFields } = sanitized;
    void _o;
    if (isLocalMode) {
      setLocalDb((prev) => updateLocalItem(prev, 'inventory', inventoryId, updateFields));
      return;
    }
    try {
      await updateRecord('inventory', inventoryId, updateFields);
    } catch {
      pushToast('error', 'ثبت تصویر روی محصول انجام نشد.');
    }
  };

  const confirmInventoryToday = async (id: string) => {
    if (guardDemoWrite()) return;
    if (isLocalMode) {
      setLocalDb((prev) => updateLocalItem(prev, 'inventory', id, { stockConfirmedDate: getTodayIso() }));
      pushToast('success', 'موجودی این قلم برای امروز تأیید شد.');
      return;
    }
    try {
      await updateRecord('inventory', id, { stockConfirmedDate: getTodayIso() });
      pushToast('success', 'موجودی این قلم برای امروز تأیید شد.');
    } catch {
      pushToast('error', 'تأیید موجودی انجام نشد.');
    }
  };

  const saveInquiry = async (
    id: string | null,
    data: Omit<Inquiry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string | null> => {
    if (guardDemoWrite()) return null;
    const payload = sanitizeInquiryPayload(data, activeUid);
    if (isLocalMode) {
      if (id) {
        const { ownerId: _o, ...updateFields } = payload;
        void _o;
        setLocalDb((prev) => updateLocalItem(prev, 'inquiries', id, updateFields));
        pushToast('success', 'استعلام به‌روزرسانی شد.');
        return id;
      } else {
        const res = createLocalItemWithId(localDb, 'inquiries', 'inq', payload);
        if (!res.ok) return null;
        setLocalDb(res.db);
        pushToast('success', 'استعلام جدید روی دستگاه ثبت شد.');
        return res.id;
      }
    }
    try {
      if (id) {
        const existing = realInquiries.find((q) => q.id === id);
        if (existing?.status === 'converted') {
          await updateRecord('inquiries', id, {
            customerResponse: payload.customerResponse,
            nextFollowUpDate: payload.nextFollowUpDate,
          });
        } else {
          const { ownerId: _o, ...updateFields } = payload;
          void _o;
          await updateRecord('inquiries', id, updateFields);
        }
        pushToast('success', 'استعلام به‌روزرسانی شد.');
        return id;
      } else {
        const createdId = await createRecord('inquiries', 'inq', payload);
        pushToast('success', 'استعلام جدید ثبت شد.');
        return createdId;
      }
    } catch {
      pushToast('error', 'ذخیره استعلام انجام نشد.');
      return null;
    }
  };

  const saveDeal = async (
    id: string | null,
    data: Omit<Deal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    sourceInquiry?: Inquiry | null,
  ): Promise<string | null> => {
    if (guardDemoWrite()) return null;
    const payload = sanitizeDealPayload(data, activeUid);
    if (isLocalMode) {
      if (id) {
        const { ownerId: _o, ...updateFields } = payload;
        void _o;
        setLocalDb((prev) => updateLocalItem(prev, 'deals', id, updateFields));
        pushToast('success', 'معامله به‌روزرسانی شد.');
        return id;
      } else {
        const res = createLocalItemWithId(localDb, 'deals', 'dl', payload);
        if (!res.ok) return null;
        let next = res.db;
        if (sourceInquiry && sourceInquiry.status !== 'converted') {
          next = updateLocalItem(next, 'inquiries', sourceInquiry.id, { status: 'converted' });
        }
        setLocalDb(next);
        pushToast('success', 'معامله جدید در دفتر مالی دستگاه ثبت شد.');
        return res.id;
      }
    }
    try {
      if (id) {
        const existing = realDeals.find((d) => d.id === id);
        if (existing?.settlementStatus === 'settled') {
          await updateRecord('deals', id, { notes: payload.notes });
        } else {
          const { ownerId: _o, ...updateFields } = payload;
          void _o;
          await updateRecord('deals', id, updateFields);
        }
        pushToast('success', 'معامله به‌روزرسانی شد.');
        return id;
      } else {
        const createdId = await createRecord('deals', 'dl', payload);
        if (sourceInquiry && sourceInquiry.status !== 'converted') {
          await updateRecord('inquiries', sourceInquiry.id, { status: 'converted' });
        }
        pushToast('success', 'معامله جدید در دفتر مالی ثبت شد.');
        return createdId;
      }
    } catch {
      pushToast('error', 'ذخیره معامله انجام نشد.');
      return null;
    }
  };

  const handleDelete = async (
    col: 'suppliers' | 'buyers' | 'inventory' | 'inquiries' | 'deals' | 'reminders',
    id: string,
    label: string,
  ) => {
    if (guardDemoWrite()) return;
    if (isLocalMode) {
      setLocalDb((prev) => deleteLocalItem(prev, col, id));
      pushToast('success', `${label} حذف شد.`);
      return;
    }
    try {
      await deleteRecord(col, id);
      pushToast('success', `${label} حذف شد.`);
    } catch {
      pushToast('error', `حذف ${label} انجام نشد.`);
    }
  };

  const saveReminder = useCallback(
    async (
      id: string | null,
      data: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    ) => {
      if (demoMode) {
        pushToast('error', 'در حالت آزمایشی امکان ذخیره هشدار وجود ندارد.');
        return;
      }
      const payload = sanitizeReminderPayload(data, activeUid);
      const existingRem = id ? realReminders.find((r) => r.id === id) : undefined;
      const scheduleChanged =
        existingRem && (existingRem.dueDate !== payload.dueDate || existingRem.dueTime !== payload.dueTime);
      const finalPayload = scheduleChanged ? { ...payload, lastNotifiedAt: '' } : payload;
      if (isLocalMode) {
        if (id) {
          const { ownerId: _o, ...updateFields } = finalPayload;
          void _o;
          setLocalDb((prev) => updateLocalItem(prev, 'reminders', id, updateFields));
          pushToast('success', 'هشدار به‌روزرسانی شد.');
        } else {
          let ok = false;
          setLocalDb((prev) => {
            const res = createLocalItemWithId(prev, 'reminders', 'rem', finalPayload);
            ok = res.ok;
            return res.db;
          });
          if (ok) {
            pushToast('success', `هشدار برای ${formatJalali(finalPayload.dueDate)} ساعت ${formatTimeFa(finalPayload.dueTime)} ثبت شد.`);
          }
        }
        return;
      }
      try {
        if (id) {
          const { ownerId: _o, ...updateFields } = finalPayload;
          void _o;
          await updateRecord('reminders', id, updateFields);
          pushToast('success', 'هشدار به‌روزرسانی شد.');
        } else {
          await createRecord('reminders', 'rem', finalPayload);
          pushToast('success', `هشدار برای ${formatJalali(finalPayload.dueDate)} ساعت ${formatTimeFa(finalPayload.dueTime)} ثبت شد.`);
        }
      } catch {
        pushToast('error', 'ذخیره هشدار انجام نشد. اگر با ایمیل وارد شده‌اید ابتدا ایمیل خود را تأیید کنید.');
      }
    },
    [activeUid, demoMode, isLocalMode, pushToast, realReminders],
  );

  const createInlineReminder = useCallback(
    async (data: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      await saveReminder(null, data);
    },
    [saveReminder],
  );

  // Background due reminder scheduler (polls every 20s while app is open)
  useEffect(() => {
    if (demoMode) return;
    const checkDue = () => {
      const now = Date.now();
      for (const r of realReminders) {
        if (r.status === 'done') continue;
        const dueAt = combineIsoDateAndTime(r.dueDate, r.dueTime);
        if (!dueAt || dueAt.getTime() > now) continue;
        const stamp = `${r.dueDate}T${r.dueTime}`;
        const key = `${r.id}_${stamp}`;
        if (notifiedKeysRef.current.has(key)) continue;
        if (r.lastNotifiedAt && r.lastNotifiedAt === stamp) continue;

        notifiedKeysRef.current.add(key);
        setDueReminderBanner(r);
        playSoftReminderChime();
        const body = r.targetLabel ? `${r.targetLabel}${r.notes ? ` — ${r.notes}` : ''}` : r.notes || 'زمان پیگیری این هشدار رسیده است.';
        void showSystemNotification(`هشدار سنگ‌نگار: ${r.title}`, body, `rem-${r.id}`);
      }
    };
    checkDue();
    const timer = setInterval(checkDue, 20_000);
    return () => clearInterval(timer);
  }, [demoMode, realReminders]);

  const dismissDueBanner = async (r: CustomReminder) => {
    setDueReminderBanner(null);
    const stamp = `${r.dueDate}T${r.dueTime}`;
    try {
      if (isLocalMode) {
        setLocalDb((prev) => updateLocalItem(prev, 'reminders', r.id, { lastNotifiedAt: stamp }));
      } else if (user && emailVerified) {
        await updateRecord('reminders', r.id, { lastNotifiedAt: stamp });
      }
    } catch {
      // Keep dismissed locally in notifiedKeysRef
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setResendingVerify(true);
    try {
      await sendEmailVerification(user);
      pushToast('success', 'ایمیل تأیید مجدداً ارسال شد. پوشه Inbox و Spam را بررسی کنید.');
    } catch {
      pushToast('error', 'ارسال مجدد ایمیل تأیید انجام نشد. چند دقیقه بعد امتحان کنید.');
    } finally {
      setResendingVerify(false);
    }
  };

  const handleRecheckVerification = async () => {
    if (!user) return;
    setCheckingVerify(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      const updated = Boolean(auth.currentUser?.emailVerified);
      setEmailVerified(updated);
      if (updated) {
        pushToast('success', 'ایمیل شما تأیید شد! اکنون ذخیره ابری فعال است.');
      } else {
        pushToast('error', 'هنوز تأیید ایمیل ثبت نشده است. روی لینک داخل ایمیل کلیک کنید.');
      }
    } catch {
      pushToast('error', 'بررسی وضعیت تأیید ایمیل انجام نشد.');
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleSyncLocalToCloud = async () => {
    if (!user || isLocalMode) return;
    if (!emailVerified) {
      pushToast('error', 'ابتدا ایمیل حساب کاربری خود را تأیید کنید تا همگام‌سازی ابری مجاز شود.');
      return;
    }
    const localSnapshot = loadLocalDb();
    const count = countLocalDbRecords(localSnapshot);
    if (count === 0) {
      setPendingLocalSyncCount(0);
      return;
    }
    setSyncingLocal(true);
    let remaining: LocalDb = {
      suppliers: [...localSnapshot.suppliers],
      buyers: [...localSnapshot.buyers],
      inventory: [...localSnapshot.inventory],
      inquiries: [...localSnapshot.inquiries],
      deals: [...localSnapshot.deals],
      reminders: [...localSnapshot.reminders],
    };
    let pushed = 0;
    try {
      for (const s of localSnapshot.suppliers) {
        await createRecord('suppliers', 'sup', sanitizeSupplierPayload(s, user.uid));
        remaining = { ...remaining, suppliers: remaining.suppliers.filter((x) => x.id !== s.id) };
        saveLocalDb(remaining);
        pushed += 1;
      }
      for (const b of localSnapshot.buyers) {
        await createRecord('buyers', 'buy', sanitizeBuyerPayload(b, user.uid));
        remaining = { ...remaining, buyers: remaining.buyers.filter((x) => x.id !== b.id) };
        saveLocalDb(remaining);
        pushed += 1;
      }
      for (const i of localSnapshot.inventory) {
        await createRecord('inventory', 'inv', sanitizeInventoryPayload(i, user.uid));
        remaining = { ...remaining, inventory: remaining.inventory.filter((x) => x.id !== i.id) };
        saveLocalDb(remaining);
        pushed += 1;
      }
      for (const q of localSnapshot.inquiries) {
        await createRecord('inquiries', 'inq', sanitizeInquiryPayload(q, user.uid));
        remaining = { ...remaining, inquiries: remaining.inquiries.filter((x) => x.id !== q.id) };
        saveLocalDb(remaining);
        pushed += 1;
      }
      for (const d of localSnapshot.deals) {
        await createRecord('deals', 'dl', sanitizeDealPayload(d, user.uid));
        remaining = { ...remaining, deals: remaining.deals.filter((x) => x.id !== d.id) };
        saveLocalDb(remaining);
        pushed += 1;
      }
      for (const r of localSnapshot.reminders) {
        await createRecord('reminders', 'rem', sanitizeReminderPayload(r, user.uid));
        remaining = { ...remaining, reminders: remaining.reminders.filter((x) => x.id !== r.id) };
        saveLocalDb(remaining);
        pushed += 1;
      }
      setLocalDb(remaining);
      setPendingLocalSyncCount(countLocalDbRecords(remaining));
      pushToast('success', `${toPersianDigits(pushed)} رکورد محلی با موفقیت به فضای ابری منتقل شد.`);
    } catch {
      const left = countLocalDbRecords(remaining);
      setLocalDb(remaining);
      setPendingLocalSyncCount(left);
      pushToast(
        'error',
        `انتقال بعد از ${toPersianDigits(pushed)} مورد متوقف شد؛ ${toPersianDigits(left)} رکورد باقی‌مانده بدون تکرار آماده تلاش مجدد است.`,
      );
    } finally {
      setSyncingLocal(false);
    }
  };

  const handleExportAll = () => {
    exportFullWorkbook({ suppliers, buyers, inventory, inquiries, deals });
    pushToast('success', 'فایل اکسل کامل (۵ برگ) دانلود شد.');
  };

  const handleImportSuppliers = async (
    rows: Array<Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => {
    if (guardDemoWrite()) return;
    if (isLocalMode) {
      setLocalDb((prev) => {
        let next = prev;
        for (const r of rows) {
          next = createLocalItem(next, 'suppliers', 'sup', sanitizeSupplierPayload(r, activeUid));
        }
        return next;
      });
      return;
    }
    for (const r of rows) {
      await createRecord('suppliers', 'sup', sanitizeSupplierPayload(r, activeUid));
    }
  };

  const handleImportBuyers = async (
    rows: Array<Omit<Buyer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => {
    if (guardDemoWrite()) return;
    if (isLocalMode) {
      setLocalDb((prev) => {
        let next = prev;
        for (const r of rows) {
          next = createLocalItem(next, 'buyers', 'buy', sanitizeBuyerPayload(r, activeUid));
        }
        return next;
      });
      return;
    }
    for (const r of rows) {
      await createRecord('buyers', 'buy', sanitizeBuyerPayload(r, activeUid));
    }
  };

  const activeRemindersCount = reminders.filter((r) => r.status !== 'done').length;
  const totalAlertsBadge = alerts.length + activeRemindersCount;

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'داشبورد مدیریتی', icon: LayoutDashboard },
    { id: 'analytics', label: 'نمودارها و تحلیل', icon: BarChart3 },
    { id: 'alerts', label: 'هشدارها و پیگیری', icon: Bell, count: totalAlertsBadge },
    { id: 'suppliers', label: 'تأمین‌کنندگان', icon: Building2, count: suppliers.length },
    { id: 'buyers', label: 'خریداران', icon: Users, count: buyers.length },
    { id: 'inventory', label: 'موجودی و محصولات', icon: Layers, count: inventory.length },
    { id: 'inquiries', label: 'استعلام و پیشنهاد', icon: FileText, count: inquiries.length },
    { id: 'deals', label: 'معاملات و مالی', icon: ReceiptText, count: deals.length },
    { id: 'gallery', label: 'گالری و فایل‌های سنگ', icon: Images },
    { id: 'calculator', label: 'ماشین‌حساب سنگ', icon: Calculator },
    { id: 'excel', label: 'خروجی و ورود اکسل', icon: FileSpreadsheet },
    { id: 'settings', label: 'تنظیمات و انتشار', icon: Settings },
    { id: 'contact', label: 'ارتباط با ما', icon: Send },
  ];

  const meta = NAV_META[section];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-l border-[#E5E3DD]">
      <div className="px-6 py-5 border-b border-[#E5E3DD] flex items-center justify-between">
        <div>
          <span className="text-lg font-bold tracking-tight text-[#1C1B19]">
            {preferences.companyName || 'سنگ‌نگار'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
          aria-label="بستن منو"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-sm transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1F4E46] text-white font-medium'
                  : 'text-[#66625A] hover:bg-[#F7F6F3] hover:text-[#1C1B19]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`text-xs tabular-nums shrink-0 ${
                    active
                      ? 'text-white/85'
                      : item.id === 'alerts' && item.count > 0
                        ? 'text-[#B45309] font-semibold'
                        : 'text-[#9A958B]'
                  }`}
                >
                  {toPersianDigits(item.count)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E5E3DD] space-y-2.5">
        <PWAInstallButton />
        <div className="min-w-0 pt-1">
          <div className="text-xs font-medium text-[#1C1B19] truncate">
            {isLocalMode ? 'حالت محلی (آفلاین)' : user?.displayName || 'کاربر تجاری'}
          </div>
          <div className="text-[11px] text-[#66625A] truncate">
            {isLocalMode ? (
              'ذخیره مستقیم روی این دستگاه'
            ) : (
              <span className="font-mono" dir="ltr">{user?.email}</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => (isLocalMode ? onExitLocalMode() : signOut(auth))}
          className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs font-medium text-[#66625A] hover:text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          {isLocalMode ? 'تغییر حالت / ورود ابری' : 'خروج از حساب'}
        </button>
        <p className="pt-1 text-center text-[10px] leading-relaxed text-[#8C877D]">
          سازندگان: محمد عموتقی و آرمان براهیمی
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F6F3] flex pb-16 lg:pb-0">
      {/* Desktop sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer sidebar */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#1C1B19]/30" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Safe Demo Mode Exit Banner */}
        {demoMode && (
          <div className="no-print bg-[#1F4E46] text-white px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>
              در حال مشاهده <strong>داده‌های نمونه آزمایشی</strong> هستید — این موارد در حساب واقعی شما ذخیره نشده‌اند.
            </span>
            <button
              type="button"
              onClick={() => handleToggleDemoMode(false)}
              className="inline-flex items-center gap-1.5 rounded bg-white px-3 py-1.5 text-xs font-semibold text-[#1F4E46] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              خروج از حالت نمونه
            </button>
          </div>
        )}

        {/* One-click Cleanup Banner for Previously Saved Sample Data */}
        {!demoMode && savedSample.total > 0 && (
          <div className="no-print bg-[#FFFBEB] border-b border-[#FDE68A] px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#92400E]">
            <span>
              <strong>{toPersianDigits(savedSample.total)} رکورد نمونه</strong> (مربوط به بارگذاری قبلی) در حساب شما وجود دارد. می‌توانید با یک کلیک آن‌ها را پاک کنید تا فقط اطلاعات واقعی خودتان بماند.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {confirmBannerDelete ? (
                <>
                  <button
                    type="button"
                    disabled={deletingSample}
                    onClick={handleDeleteSavedSampleData}
                    className="rounded bg-[#B91C1C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#991B1B] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {deletingSample ? 'در حال حذف...' : 'تأیید حذف نمونه‌ها'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBannerDelete(false)}
                    className="rounded border border-[#FDE68A] bg-white px-2.5 py-1.5 text-xs text-[#92400E] cursor-pointer"
                  >
                    انصراف
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmBannerDelete(true)}
                  className="inline-flex items-center gap-1 rounded bg-[#B91C1C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#991B1B] cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  خروج و حذف داده‌های نمونه
                </button>
              )}
            </div>
          </div>
        )}

        {/* Email verification reminder banner for new Email/Password accounts */}
        {!isLocalMode && user && !emailVerified && (
          <div className="no-print bg-[#FFFBEB] border-b border-[#FDE68A] px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#92400E]">
            <span className="inline-flex items-center gap-2">
              <MailCheck className="h-4 w-4 shrink-0" />
              <span>
                برای فعال‌شدن ذخیره ابری اطلاعات، لطفاً لینک ارسال‌شده به <strong className="font-mono" dir="ltr">{user.email}</strong> را تأیید کنید.
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={resendingVerify}
                onClick={handleResendVerification}
                className="rounded border border-[#FDE68A] bg-white px-3 py-1.5 text-xs font-medium text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {resendingVerify ? 'در حال ارسال...' : 'ارسال مجدد ایمیل'}
              </button>
              <button
                type="button"
                disabled={checkingVerify}
                onClick={handleRecheckVerification}
                className="rounded bg-[#1F4E46] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {checkingVerify ? 'در حال بررسی...' : 'تأیید کردم، بررسی مجدد'}
              </button>
            </div>
          </div>
        )}

        {/* Unified Local -> Cloud Sync banner */}
        {!isLocalMode && user && pendingLocalSyncCount > 0 && (
          <div className="no-print bg-[#F0FDF4] border-b border-[#BBF7D0] px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#15803D]">
            <span className="inline-flex items-center gap-2">
              <CloudUpload className="h-4 w-4 shrink-0" />
              <span>
                <strong>{toPersianDigits(pendingLocalSyncCount)} رکورد محلی</strong> روی این دستگاه یافت شد. می‌توانید همه را با یک کلیک به حساب ابری خود منتقل کنید.
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={syncingLocal}
                onClick={handleSyncLocalToCloud}
                className="rounded bg-[#1F4E46] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {syncingLocal ? 'در حال همگام‌سازی...' : 'همگام‌سازی به فضای ابری'}
              </button>
              <button
                type="button"
                onClick={() => setPendingLocalSyncCount(0)}
                className="rounded border border-[#BBF7D0] bg-white px-2.5 py-1.5 text-xs text-[#15803D] cursor-pointer"
              >
                فعلاً نه
              </button>
            </div>
          </div>
        )}

        {/* Active due custom reminder in-app banner */}
        {dueReminderBanner && (
          <div className="no-print bg-[#1F4E46] text-white px-4 md:px-8 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
            <span className="inline-flex items-center gap-2 min-w-0">
              <BellRing className="h-4 w-4 shrink-0" />
              <span className="truncate">
                <strong>هشدار سررسید:</strong> {dueReminderBanner.title}
                {dueReminderBanner.targetLabel ? ` (${dueReminderBanner.targetLabel})` : ''}
                {' · '}ساعت {formatTimeFa(dueReminderBanner.dueTime)}
              </span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const r = dueReminderBanner;
                  const next = new Date(Date.now() + 15 * 60_000);
                  await saveReminder(r.id, {
                    title: r.title,
                    notes: r.notes,
                    targetType: r.targetType,
                    targetId: r.targetId,
                    targetLabel: r.targetLabel,
                    dueDate: dateToIsoLocal(next),
                    dueTime: `${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`,
                    priority: r.priority,
                    status: 'snoozed',
                    lastNotifiedAt: '',
                  });
                  setDueReminderBanner(null);
                }}
                className="rounded border border-white/30 px-2.5 py-1 text-[11px] hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                +۱۵ دقیقه
              </button>
              <button
                type="button"
                onClick={async () => {
                  const r = dueReminderBanner;
                  await saveReminder(r.id, {
                    title: r.title,
                    notes: r.notes,
                    targetType: r.targetType,
                    targetId: r.targetId,
                    targetLabel: r.targetLabel,
                    dueDate: addDaysIso(1),
                    dueTime: r.dueTime,
                    priority: r.priority,
                    status: 'snoozed',
                    lastNotifiedAt: '',
                  });
                  setDueReminderBanner(null);
                }}
                className="rounded border border-white/30 px-2.5 py-1 text-[11px] hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                فردا
              </button>
              <button
                type="button"
                onClick={async () => {
                  const r = dueReminderBanner;
                  await saveReminder(r.id, {
                    title: r.title,
                    notes: r.notes,
                    targetType: r.targetType,
                    targetId: r.targetId,
                    targetLabel: r.targetLabel,
                    dueDate: r.dueDate,
                    dueTime: r.dueTime,
                    priority: r.priority,
                    status: 'done',
                    lastNotifiedAt: `${r.dueDate}T${r.dueTime}`,
                  });
                  setDueReminderBanner(null);
                }}
                className="rounded bg-white px-3 py-1 text-[11px] font-semibold text-[#1F4E46] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
              >
                انجام شد
              </button>
              <button
                type="button"
                onClick={() => void dismissDueBanner(dueReminderBanner)}
                aria-label="بستن اعلان"
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E3DD] px-4 md:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-md border border-[#E5E3DD] text-[#1C1B19] cursor-pointer"
              aria-label="باز کردن منو"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base md:text-lg font-semibold text-[#1C1B19] truncate">
                  {meta.title}
                </h1>
              </div>
              <p className="hidden sm:block text-xs text-[#66625A] truncate mt-0.5">
                {meta.subtitle}
              </p>
              <div className="sm:hidden mt-0.5">
                <LiveClock compact />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden xl:block">
              <LiveClock />
            </div>
            <button
              type="button"
              onClick={() => handleSetTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تاریک'}
              title={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تاریک'}
              className="inline-flex items-center justify-center rounded-md border border-[#E5E3DD] bg-white p-2 text-[#66625A] hover:text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="جستجوی سراسری"
              className="inline-flex items-center gap-2 rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#66625A] hover:text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">جستجوی کل CRM</span>
            </button>
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-3.5 md:px-4 py-2 text-xs font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">خروجی اکسل</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-[1440px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              suppliers={suppliers}
              buyers={buyers}
              inventory={inventory}
              inquiries={inquiries}
              deals={deals}
              alerts={alerts}
              reminders={reminders}
              seeding={false}
              onEnterDemoMode={() => handleToggleDemoMode(true)}
              onNavigate={navigate}
              onExportAll={handleExportAll}
            />
          )}

          {section === 'alerts' && (
            <AlertsView
              alerts={alerts}
              reminders={reminders}
              suppliers={suppliers}
              buyers={buyers}
              inventory={inventory}
              inquiries={inquiries}
              deals={deals}
              onNavigate={navigate}
              onMarkBuyerPriceUpdated={markBuyerPriceUpdatedToday}
              onConfirmInventoryToday={confirmInventoryToday}
              onMarkSupplierQueriedToday={markSupplierQueriedToday}
              onSaveReminder={saveReminder}
              onDeleteReminder={(id) => handleDelete('reminders', id, 'هشدار')}
              onToast={pushToast}
            />
          )}

          {section === 'suppliers' && (
            <SuppliersView
              suppliers={suppliers}
              loading={!demoMode && !loadedFlags.suppliers}
              onSave={saveSupplier}
              onMarkQueriedToday={markSupplierQueriedToday}
              onDelete={(id) => handleDelete('suppliers', id, 'تأمین‌کننده')}
              onCreateReminder={createInlineReminder}
            />
          )}

          {section === 'buyers' && (
            <BuyersView
              buyers={buyers}
              loading={!demoMode && !loadedFlags.buyers}
              onSave={saveBuyer}
              onMarkPriceUpdatedToday={markBuyerPriceUpdatedToday}
              onDelete={(id) => handleDelete('buyers', id, 'خریدار')}
              onCreateReminder={createInlineReminder}
              onToast={pushToast}
            />
          )}

          {section === 'inventory' && (
            <InventoryView
              items={inventory}
              suppliers={suppliers}
              loading={!demoMode && !loadedFlags.inventory}
              onSave={saveInventory}
              onConfirmToday={confirmInventoryToday}
              onDelete={(id) => handleDelete('inventory', id, 'قلم موجودی')}
              onCreateReminder={createInlineReminder}
              onToast={pushToast}
            />
          )}

          {section === 'inquiries' && (
            <InquiriesView
              inquiries={inquiries}
              buyers={buyers}
              suppliers={suppliers}
              loading={!demoMode && !loadedFlags.inquiries}
              preferences={preferences}
              onSave={saveInquiry}
              onConvertToDeal={(inq) => {
                if (guardDemoWrite()) return;
                setDraftFromInquiry(inq);
                setSection('deals');
              }}
              onDelete={(id) => handleDelete('inquiries', id, 'استعلام')}
              onCreateReminder={createInlineReminder}
            />
          )}

          {section === 'deals' && (
            <DealsView
              deals={deals}
              buyers={buyers}
              suppliers={suppliers}
              loading={!demoMode && !loadedFlags.deals}
              draftFromInquiry={draftFromInquiry}
              onClearDraft={() => setDraftFromInquiry(null)}
              onSave={saveDeal}
              onDelete={(id) => handleDelete('deals', id, 'معامله')}
              onCreateReminder={createInlineReminder}
            />
          )}

          {section === 'gallery' && (
            <MediaGalleryView
              inventory={inventory}
              onSetInventoryImage={setInventoryImage}
              onToast={pushToast}
            />
          )}

          {section === 'analytics' && (
            <AnalyticsView
              suppliers={suppliers}
              buyers={buyers}
              inventory={inventory}
              inquiries={inquiries}
              deals={deals}
            />
          )}

          {section === 'calculator' && <CalculatorView onToast={pushToast} />}

          {section === 'excel' && (
            <ExcelView
              suppliers={suppliers}
              buyers={buyers}
              inventory={inventory}
              inquiries={inquiries}
              deals={deals}
              onImportSuppliers={handleImportSuppliers}
              onImportBuyers={handleImportBuyers}
              onToast={pushToast}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              preferences={preferences}
              onSavePreferences={handleSavePreferences}
              theme={theme}
              onChangeTheme={handleSetTheme}
              demoMode={demoMode}
              onToggleDemoMode={handleToggleDemoMode}
              savedSampleCount={savedSample.total}
              deletingSample={deletingSample}
              onDeleteSavedSampleData={handleDeleteSavedSampleData}
              totalRealCount={totalRealCount}
              deletingAll={deletingAll}
              onDeleteAllRealData={handleDeleteAllRealData}
              realData={{
                suppliers: realSuppliers,
                buyers: realBuyers,
                inventory: realInventory,
                inquiries: realInquiries,
                deals: realDeals,
                reminders: realReminders,
              }}
              onRestoreBackup={handleRestoreBackup}
              onToast={pushToast}
            />
          )}

          {section === 'contact' && (
            <ContactView onToast={pushToast} />
          )}
        </main>
      </div>

      {/* Android / Mobile Bottom Navigation Bar */}
      <nav
        aria-label="ناوبری پایین موبایل"
        className="no-print lg:hidden fixed bottom-0 right-0 left-0 z-40 bg-white border-t border-[#E5E3DD] grid grid-cols-5 h-16"
      >
        {(
          [
            { id: 'dashboard' as NavSection, label: 'داشبورد', icon: LayoutDashboard },
            { id: 'analytics' as NavSection, label: 'نمودارها', icon: BarChart3 },
            { id: 'alerts' as NavSection, label: 'هشدارها', icon: Bell, badge: totalAlertsBadge },
            { id: 'deals' as NavSection, label: 'مالی', icon: ReceiptText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] cursor-pointer ${
                active ? 'text-[#1F4E46] font-semibold' : 'text-[#66625A]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>
                {item.label}
                {'badge' in item && item.badge > 0 ? ` (${toPersianDigits(item.badge)})` : ''}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] text-[#66625A] cursor-pointer"
        >
          <Menu className="h-4 w-4" />
          <span>سایر</span>
        </button>
      </nav>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        suppliers={suppliers}
        buyers={buyers}
        inventory={inventory}
        inquiries={inquiries}
        deals={deals}
        reminders={reminders}
        onNavigate={navigate}
      />

      <OfflineIndicator />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  const [localMode, setLocalMode] = useState<boolean>(isLocalModeEnabled);
  const [authReady, setAuthReady] = useState<boolean>(isLocalModeEnabled);
  const [user, setUser] = useState<User | null>(null);
  const [authTheme, setAuthTheme] = useState<AppTheme>(loadTheme);

  const handleAuthTheme = useCallback((next: AppTheme) => {
    setAuthTheme(next);
    saveTheme(next);
  }, []);

  useEffect(() => {
    if (localMode) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAuthReady(true);
      return;
    }
    let cancelled = false;
    // Fast safety timeout so users on restricted networks reach Local Mode without waiting
    const timer = setTimeout(() => {
      if (!cancelled) setAuthReady(true);
    }, 800);
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!cancelled) {
        setUser(u);
        setAuthReady(true);
        if (u) {
          void testConnection();
        }
      }
      clearTimeout(timer);
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsub();
    };
  }, [localMode]);

  const enterLocalMode = () => {
    setLocalModeEnabled(true);
    setLocalMode(true);
    setAuthReady(true);
  };

  const exitLocalMode = () => {
    setLocalModeEnabled(false);
    setLocalMode(false);
  };

  if (!authReady && !localMode) {
    return (
      <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="text-lg font-bold text-[#1C1B19]">سنگ‌نگار</div>
          <p className="text-xs text-[#66625A]">در حال آماده‌سازی فضای کاری...</p>
          <button
            type="button"
            onClick={enterLocalMode}
            className="mt-2 inline-flex items-center justify-center rounded-md border border-[#E5E3DD] bg-white px-4 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer"
          >
            ادامه سریع در حالت محلی (آفلاین)
          </button>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {localMode || user ? (
        <CrmWorkspace
          user={user}
          isLocalMode={localMode && !user}
          onExitLocalMode={exitLocalMode}
        />
      ) : (
        <AuthGate
          onEnterLocalMode={enterLocalMode}
          theme={authTheme}
          onChangeTheme={handleAuthTheme}
        />
      )}
    </ErrorBoundary>
  );
}
