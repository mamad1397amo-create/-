import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  Buyer,
  CustomReminder,
  Deal,
  Inquiry,
  InventoryItem,
  LIMITS,
  NavSection,
  REMINDER_PRIORITY_LABELS,
  REMINDER_TARGET_LABELS,
  ReminderPriority,
  ReminderTargetType,
  SmartAlert,
  Supplier,
} from '../types/crm';
import {
  addDaysIso,
  combineIsoDateAndTime,
  dateToIsoLocal,
  formatJalali,
  formatTimeFa,
  getNowTimeHHMM,
  getTodayIso,
  toPersianDigits,
} from '../lib/jalali';
import {
  downloadIcsReminder,
  getNotificationPermission,
  NotificationPermissionState,
  playSoftReminderChime,
  requestSystemNotificationPermission,
  showSystemNotification,
} from '../lib/notifications';
import { Drawer } from './Drawer';
import {
  EmptyState,
  Field,
  JalaliDateTimeField,
  SelectInput,
  StatusText,
  TextArea,
  TextInput,
} from './FormFields';

interface AlertsViewProps {
  alerts: SmartAlert[];
  reminders: CustomReminder[];
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
  onNavigate: (section: NavSection) => void;
  onMarkBuyerPriceUpdated: (buyerId: string) => Promise<void>;
  onConfirmInventoryToday: (itemId: string) => Promise<void>;
  onMarkSupplierQueriedToday: (supplierId: string) => Promise<void>;
  onSaveReminder: (
    id: string | null,
    data: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
  onToast: (kind: 'success' | 'error', text: string) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | SmartAlert['category']; label: string }> = [
  { id: 'all', label: 'همه هوشمند' },
  { id: 'check_due', label: 'سررسید چک' },
  { id: 'buyer_price', label: 'قیمت خریداران' },
  { id: 'inventory_stale', label: 'تأیید موجودی' },
  { id: 'inquiry_followup', label: 'پیگیری استعلام' },
  { id: 'supplier_stale', label: 'استعلام تأمین‌کننده' },
];

const CATEGORY_LABELS: Record<SmartAlert['category'], string> = {
  check_due: 'سررسید مالی',
  buyer_price: 'به‌روزرسانی قیمت',
  inventory_stale: 'تأیید موجودی',
  inquiry_followup: 'پیگیری استعلام',
  supplier_stale: 'استعلام تأمین‌کننده',
};

const TARGET_SECTION_MAP: Record<ReminderTargetType, NavSection> = {
  custom: 'alerts',
  supplier: 'suppliers',
  buyer: 'buyers',
  inventory: 'inventory',
  inquiry: 'inquiries',
  deal: 'deals',
};

type ReminderDraft = Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

const makeBlankReminder = (): ReminderDraft => ({
  title: '',
  notes: '',
  targetType: 'custom',
  targetId: '',
  targetLabel: '',
  dueDate: getTodayIso(),
  dueTime: getNowTimeHHMM(60),
  priority: 'normal',
  status: 'pending',
  lastNotifiedAt: '',
});

export function AlertsView({
  alerts,
  reminders,
  suppliers,
  buyers,
  inventory,
  inquiries,
  deals,
  onNavigate,
  onMarkBuyerPriceUpdated,
  onConfirmInventoryToday,
  onMarkSupplierQueriedToday,
  onSaveReminder,
  onDeleteReminder,
  onToast,
}: AlertsViewProps) {
  const [sectionTab, setSectionTab] = useState<'custom' | 'smart'>('custom');
  const [filter, setFilter] = useState<'all' | SmartAlert['category']>('all');
  const [reminderFilter, setReminderFilter] = useState<'active' | 'done' | 'all'>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [permState, setPermState] = useState<NotificationPermissionState>(getNotificationPermission);

  // Create / Edit Reminder Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ReminderDraft>(makeBlankReminder);
  const [saving, setSaving] = useState(false);

  const entityOptions = useMemo(() => {
    switch (form.targetType) {
      case 'supplier':
        return suppliers.map((s) => ({ id: s.id, label: s.companyName }));
      case 'buyer':
        return buyers.map((b) => ({ id: b.id, label: b.companyName }));
      case 'inventory':
        return inventory.map((i) => ({ id: i.id, label: i.stoneName }));
      case 'inquiry':
        return inquiries.map((q) => ({ id: q.id, label: `${q.inquiryCode} — ${q.buyerName || q.requestedProduct}` }));
      case 'deal':
        return deals.map((d) => ({ id: d.id, label: `${d.dealCode} — ${d.title}` }));
      default:
        return [];
    }
  }, [form.targetType, suppliers, buyers, inventory, inquiries, deals]);

  const sortedReminders = useMemo(() => {
    const filteredList = reminders.filter((r) => {
      if (reminderFilter === 'active') return r.status !== 'done';
      if (reminderFilter === 'done') return r.status === 'done';
      return true;
    });
    return [...filteredList].sort((a, b) => {
      if (a.status === 'done' && b.status !== 'done') return 1;
      if (a.status !== 'done' && b.status === 'done') return -1;
      return `${a.dueDate}T${a.dueTime}`.localeCompare(`${b.dueDate}T${b.dueTime}`);
    });
  }, [reminders, reminderFilter]);

  const activeRemindersCount = reminders.filter((r) => r.status !== 'done').length;
  const visibleSmart = filter === 'all' ? alerts : alerts.filter((a) => a.category === filter);

  const openNewReminder = () => {
    setEditingId(null);
    setForm(makeBlankReminder());
    setDrawerOpen(true);
  };

  const openEditReminder = (r: CustomReminder) => {
    setEditingId(r.id);
    setForm({
      title: r.title,
      notes: r.notes,
      targetType: r.targetType,
      targetId: r.targetId,
      targetLabel: r.targetLabel,
      dueDate: r.dueDate,
      dueTime: r.dueTime,
      priority: r.priority,
      status: r.status,
      lastNotifiedAt: r.lastNotifiedAt,
    });
    setDrawerOpen(true);
  };

  const handleSubmitReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      await onSaveReminder(editingId, {
        ...form,
        lastNotifiedAt: editingId ? '' : '',
      });
      setDrawerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleEnableNotifications = async () => {
    const result = await requestSystemNotificationPermission();
    setPermState(result);
    if (result === 'granted') {
      playSoftReminderChime();
      await showSystemNotification('سنگ‌نگار', 'اعلان‌های سیستم روی این دستگاه با موفقیت فعال شد.');
      onToast('success', 'اعلان‌های سیستم روی این دستگاه فعال شد.');
    } else if (result === 'denied') {
      onToast('error', 'مجوز اعلان در مرورگر مسدود است. از تنظیمات مرورگر یا گوشی آن را اجازه دهید.');
    } else if (result === 'unsupported') {
      onToast('error', 'این مرورگر از اعلان سیستم پشتیبانی نمی‌کند؛ می‌توانید از خروجی تقویم (.ics) استفاده کنید.');
    }
  };

  const handleTestNotification = async () => {
    playSoftReminderChime();
    const ok = await showSystemNotification('تست هشدار سنگ‌نگار', 'هشدارهای دقیق تاریخ و ساعت آماده اطلاع‌رسانی هستند.', 'test-notif');
    if (ok) {
      onToast('success', 'اعلان آزمایشی ارسال شد.');
    } else {
      onToast('error', 'ابتدا دکمه «فعال‌سازی اعلان سیستم» را بزنید.');
    }
  };

  const handleSnooze = async (r: CustomReminder, minutes: number | 'tomorrow') => {
    setBusyId(r.id);
    try {
      if (minutes === 'tomorrow') {
        await onSaveReminder(r.id, {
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
      } else {
        const next = new Date(Date.now() + minutes * 60_000);
        await onSaveReminder(r.id, {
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
      }
      onToast('success', minutes === 'tomorrow' ? 'یادآور به فردا منتقل شد.' : `یادآور ${toPersianDigits(minutes)} دقیقه به تعویق افتاد.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDone = async (r: CustomReminder) => {
    setBusyId(r.id);
    try {
      await onSaveReminder(r.id, {
        title: r.title,
        notes: r.notes,
        targetType: r.targetType,
        targetId: r.targetId,
        targetLabel: r.targetLabel,
        dueDate: r.dueDate,
        dueTime: r.dueTime,
        priority: r.priority,
        status: r.status === 'done' ? 'pending' : 'done',
        lastNotifiedAt: r.status === 'done' ? '' : r.lastNotifiedAt,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyWhatsapp = async (alert: SmartAlert) => {
    if (!alert.whatsappText) return;
    try {
      await navigator.clipboard.writeText(alert.whatsappText);
      setCopiedId(alert.id);
      onToast('success', 'متن آماده پیام واتساپ کپی شد.');
      setTimeout(() => setCopiedId((cur) => (cur === alert.id ? null : cur)), 2000);
    } catch {
      onToast('error', 'امکان کپی خودکار وجود نداشت.');
    }
  };

  const handleQuickResolve = async (alert: SmartAlert) => {
    setBusyId(alert.id);
    try {
      if (alert.category === 'buyer_price') {
        await onMarkBuyerPriceUpdated(alert.entityId);
      } else if (alert.category === 'inventory_stale') {
        await onConfirmInventoryToday(alert.entityId);
      } else if (alert.category === 'supplier_stale') {
        await onMarkSupplierQueriedToday(alert.entityId);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top Action & Notification Permission Bar */}
      <div className="bg-white border border-[#E5E3DD] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <BellRing className="h-5 w-5 text-[#1F4E46] mt-0.5 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#1C1B19]">اعلان سیستم (موبایل و ویندوز) و خروجی تقویم</h2>
            <p className="mt-0.5 text-xs text-[#66625A] leading-relaxed">
              {permState === 'granted'
                ? 'اعلان‌های سیستم فعال است؛ در زمان باز بودن برنامه سررسید هشدارها اعلان و صدا نمایش داده می‌شود. برای یادآوری در حالت بسته، دکمه «تقویم (.ics)» را بزنید.'
                : permState === 'denied'
                  ? 'مجوز اعلان در مرورگر مسدود شده است. می‌توانید از تنظیمات مرورگر آن را فعال کنید یا فایل تقویم (.ics) دانلود نمایید.'
                  : permState === 'unsupported'
                    ? 'این مرورگر از اعلان سیستم پشتیبانی نمی‌کند؛ هشدار درون‌برنامه و دانلود فایل تقویم (.ics) فعال هستند.'
                    : 'برای دریافت نوتیفیکیشن روی موبایل یا ویندوز در لحظه سررسید، مجوز اعلان سیستم را فعال کنید.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {permState !== 'granted' && permState !== 'unsupported' ? (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1F4E46] bg-white px-3.5 py-2 text-xs font-medium text-[#1F4E46] hover:bg-[#1F4E46] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bell className="h-3.5 w-3.5" />
              فعال‌سازی اعلان سیستم
            </button>
          ) : permState === 'granted' ? (
            <button
              type="button"
              onClick={handleTestNotification}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap"
            >
              <BellRing className="h-3.5 w-3.5 text-[#1F4E46]" />
              تست اعلان
            </button>
          ) : null}

          <button
            type="button"
            onClick={openNewReminder}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            ایجاد هشدار جدید
          </button>
        </div>
      </div>

      {/* Main section switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
          <button
            type="button"
            onClick={() => setSectionTab('custom')}
            className={`px-4 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              sectionTab === 'custom' ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A] hover:text-[#1C1B19]'
            }`}
          >
            هشدارهای سفارشی من ({toPersianDigits(activeRemindersCount)})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('smart')}
            className={`px-4 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              sectionTab === 'smart' ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A] hover:text-[#1C1B19]'
            }`}
          >
            هشدارهای هوشمند خودکار ({toPersianDigits(alerts.length)})
          </button>
        </div>

        {sectionTab === 'custom' && (
          <div className="inline-flex items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
            {(
              [
                ['active', 'فعال'],
                ['done', 'انجام‌شده'],
                ['all', 'همه'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setReminderFilter(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  reminderFilter === id ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Custom Scheduled Reminders */}
      {sectionTab === 'custom' && (
        <>
          {sortedReminders.length === 0 ? (
            <EmptyState
              title="هشدار سفارشی در این بخش ثبت نشده است"
              description="می‌توانید همین‌جا یک یادآور دقیق با تاریخ شمسی و ساعت دلخواه بسازید یا هنگام ثبت هر خریدار، تأمین‌کننده، استعلام، موجودی و معامله، بخش هشدار را فعال کنید."
              actionLabel="ایجاد اولین هشدار"
              onAction={openNewReminder}
            />
          ) : (
            <div className="bg-white border border-[#E5E3DD] divide-y divide-[#E5E3DD]">
              {sortedReminders.map((r) => {
                const dueAt = combineIsoDateAndTime(r.dueDate, r.dueTime);
                const isOverdue = r.status !== 'done' && dueAt !== null && dueAt.getTime() <= Date.now();
                const tone =
                  r.status === 'done'
                    ? 'success'
                    : isOverdue
                      ? 'danger'
                      : r.priority === 'high'
                        ? 'warning'
                        : 'accent';

                return (
                  <div
                    key={r.id}
                    className={`p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                      r.status === 'done' ? 'opacity-70 bg-[#F7F6F3]/40' : 'hover:bg-[#F7F6F3]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#66625A]">
                        <span>{REMINDER_TARGET_LABELS[r.targetType]}</span>
                        {r.targetLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#1C1B19] font-medium">{r.targetLabel}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <StatusText tone={tone}>
                          {r.status === 'done'
                            ? 'انجام‌شده'
                            : isOverdue
                              ? 'سررسید رسیده'
                              : `اولویت ${REMINDER_PRIORITY_LABELS[r.priority]}`}
                        </StatusText>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums text-[#1C1B19]">
                          <Clock className="h-3 w-3 text-[#1F4E46]" />
                          {formatJalali(r.dueDate, true)} · ساعت {formatTimeFa(r.dueTime)}
                        </span>
                      </div>
                      <h3 className={`mt-1.5 text-sm font-semibold ${r.status === 'done' ? 'line-through text-[#66625A]' : 'text-[#1C1B19]'}`}>
                        {r.title}
                      </h3>
                      {r.notes && (
                        <p className="mt-1 text-xs text-[#66625A] leading-relaxed">{r.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {r.status !== 'done' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleSnooze(r, 15)}
                            className="rounded-md border border-[#E5E3DD] bg-white px-2.5 py-1.5 text-[11px] text-[#66625A] hover:text-[#1C1B19] cursor-pointer whitespace-nowrap"
                          >
                            +۱۵ دقیقه
                          </button>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleSnooze(r, 'tomorrow')}
                            className="rounded-md border border-[#E5E3DD] bg-white px-2.5 py-1.5 text-[11px] text-[#66625A] hover:text-[#1C1B19] cursor-pointer whitespace-nowrap"
                          >
                            فردا
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (downloadIcsReminder(r)) {
                            onToast('success', 'فایل تقویم (.ics) دانلود شد؛ با باز کردن آن، هشدار به تقویم گوشی یا ویندوز اضافه می‌شود.');
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E3DD] bg-white px-2.5 py-1.5 text-xs text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-[#1F4E46]" />
                        تقویم (.ics)
                      </button>

                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleToggleDone(r)}
                        className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          r.status === 'done'
                            ? 'border border-[#E5E3DD] bg-white text-[#66625A] hover:text-[#1C1B19]'
                            : 'bg-[#1F4E46] text-white hover:bg-[#173D36]'
                        }`}
                      >
                        {r.status === 'done' ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                        {r.status === 'done' ? 'بازگردانی' : 'انجام شد'}
                      </button>

                      {r.targetType !== 'custom' && (
                        <button
                          type="button"
                          onClick={() => onNavigate(TARGET_SECTION_MAP[r.targetType])}
                          aria-label="مشاهده جدول مرتبط"
                          className="p-2 rounded border border-[#E5E3DD] bg-white text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditReminder(r)}
                        aria-label="ویرایش هشدار"
                        className="p-2 rounded text-[#66625A] hover:bg-[#ECE9E2] hover:text-[#1C1B19] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {confirmDeleteId === r.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteReminder(r.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 text-[11px] font-medium text-white bg-[#B91C1C] rounded cursor-pointer"
                        >
                          تأیید حذف
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(r.id)}
                          aria-label="حذف هشدار"
                          className="p-2 rounded text-[#66625A] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Existing Smart Alerts */}
      {sectionTab === 'smart' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
            {CATEGORY_TABS.map((tab) => {
              const count = tab.id === 'all' ? alerts.length : alerts.filter((a) => a.category === tab.id).length;
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A] hover:text-[#1C1B19]'
                  }`}
                >
                  {tab.label} ({toPersianDigits(count)})
                </button>
              );
            })}
          </div>

          <div className="bg-white border border-[#E5E3DD] px-5 py-3.5 text-xs text-[#66625A] leading-relaxed">
            قوانین هشدار خودکار: خریدارانی که بیش از ۳۰ روز از آخرین ارسال قیمت آن‌ها گذشته · موجودی‌های فعال تأییدنشده بیش از ۱۴ روز · تأمین‌کنندگان بدون استعلام بیش از ۲۱ روز · استعلام‌های با موعد پیگیری رسیده · چک‌ها و تسویه‌های تا ۱۰ روز مانده یا معوقه.
          </div>

          {visibleSmart.length === 0 ? (
            <EmptyState
              title="هشدار فعالی در این دسته وجود ندارد"
              description="تمامی اطلاعات قیمت‌گذاری، موجودی، پیگیری استعلام‌ها و سررسیدهای این بخش به‌روز هستند."
            />
          ) : (
            <div className="bg-white border border-[#E5E3DD] divide-y divide-[#E5E3DD]">
              {visibleSmart.map((alert) => {
                const canQuickResolve =
                  alert.category === 'buyer_price' ||
                  alert.category === 'inventory_stale' ||
                  alert.category === 'supplier_stale';
                const quickLabel =
                  alert.category === 'buyer_price'
                    ? 'ثبت ارسال قیمت امروز'
                    : alert.category === 'inventory_stale'
                      ? 'تأیید موجودی امروز'
                      : 'ثبت استعلام امروز';

                return (
                  <div
                    key={alert.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F7F6F3]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#66625A]">
                        <span>{CATEGORY_LABELS[alert.category]}</span>
                        <span aria-hidden="true">·</span>
                        <StatusText tone={alert.severity === 'overdue' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'accent'}>
                          {alert.daysLabel}
                        </StatusText>
                        {alert.dateIso && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">تاریخ ثبت‌شده: {formatJalali(alert.dateIso)}</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-[#1C1B19]">{alert.title}</h3>
                      <p className="mt-1 text-xs text-[#66625A] leading-relaxed">{alert.subtitle}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {alert.whatsappText && (
                        <button
                          type="button"
                          onClick={() => handleCopyWhatsapp(alert)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {copiedId === alert.id ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5 text-[#66625A]" />}
                          {copiedId === alert.id ? 'کپی شد' : 'کپی پیام واتساپ'}
                        </button>
                      )}

                      {canQuickResolve && (
                        <button
                          type="button"
                          disabled={busyId === alert.id}
                          onClick={() => handleQuickResolve(alert)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {busyId === alert.id ? 'در حال ثبت...' : quickLabel}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onNavigate(alert.targetSection)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs font-medium text-[#66625A] hover:text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        مشاهده جدول
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Reminder Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'ویرایش هشدار زمان‌بندی‌شده' : 'ایجاد هشدار و یادآور جدید'}
        subtitle="زمان دقیق اعلان را بر اساس تقویم شمسی و ساعت ۲۴ ساعته مشخص کنید"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-md border border-[#E5E3DD] bg-white px-4 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              form="reminder-form"
              disabled={saving}
              className="rounded-md bg-[#1F4E46] px-5 py-2 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'ثبت هشدار'}
            </button>
          </>
        }
      >
        <form id="reminder-form" onSubmit={handleSubmitReminder} className="space-y-4">
          <Field label="عنوان هشدار" required>
            <TextInput
              value={form.title}
              onChange={(title) => setForm({ ...form, title })}
              placeholder="مثال: پیگیری چک صیادی پروژه الهیه"
              maxLength={LIMITS.reminderTitle}
              required
            />
          </Field>

          <JalaliDateTimeField
            dateLabel="تاریخ هشدار (شمسی)"
            timeLabel="ساعت دقیق"
            dateValue={form.dueDate}
            timeValue={form.dueTime}
            onDateChange={(dueDate) => setForm({ ...form, dueDate })}
            onTimeChange={(dueTime) => setForm({ ...form, dueTime })}
          />

          {(() => {
            const dt = combineIsoDateAndTime(form.dueDate, form.dueTime);
            return dt && dt.getTime() < Date.now() && form.status !== 'done' ? (
              <p className="text-[11px] text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 rounded leading-relaxed">
                توجه: تاریخ و ساعت انتخاب‌شده گذشته است؛ پس از ثبت، این هشدار بلافاصله نمایش داده می‌شود.
              </p>
            ) : null;
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="اولویت">
              <SelectInput<ReminderPriority>
                value={form.priority}
                onChange={(priority) => setForm({ ...form, priority })}
                options={(Object.keys(REMINDER_PRIORITY_LABELS) as ReminderPriority[]).map((k) => ({
                  value: k,
                  label: REMINDER_PRIORITY_LABELS[k],
                }))}
              />
            </Field>
            <Field label="اتصال به بخش (اختیاری)">
              <SelectInput<ReminderTargetType>
                value={form.targetType}
                onChange={(targetType) => setForm({ ...form, targetType, targetId: '', targetLabel: '' })}
                options={(Object.keys(REMINDER_TARGET_LABELS) as ReminderTargetType[]).map((k) => ({
                  value: k,
                  label: REMINDER_TARGET_LABELS[k],
                }))}
              />
            </Field>
          </div>

          {form.targetType !== 'custom' && entityOptions.length > 0 && (
            <Field label={`انتخاب ${REMINDER_TARGET_LABELS[form.targetType]}`}>
              <select
                value={form.targetId}
                onChange={(e) => {
                  const chosen = entityOptions.find((x) => x.id === e.target.value);
                  setForm({ ...form, targetId: e.target.value, targetLabel: chosen?.label || '' });
                }}
                className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19] cursor-pointer"
              >
                <option value="">انتخاب مورد...</option>
                {entityOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field label="توضیحات و یادداشت هشدار">
            <TextArea
              value={form.notes}
              onChange={(notes) => setForm({ ...form, notes })}
              placeholder="شماره تماس، مبلغ چک یا نکته مهم زمان یادآوری..."
              rows={3}
              maxLength={LIMITS.reminderNotes}
            />
          </Field>
        </form>
      </Drawer>
    </div>
  );
}
