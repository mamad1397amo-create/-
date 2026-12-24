import { useState } from 'react';
import { Check, Copy, ArrowLeft } from 'lucide-react';
import { NavSection, SmartAlert } from '../types/crm';
import { formatJalali, toPersianDigits } from '../lib/jalali';
import { EmptyState, StatusText } from './FormFields';

interface AlertsViewProps {
  alerts: SmartAlert[];
  onNavigate: (section: NavSection) => void;
  onMarkBuyerPriceUpdated: (buyerId: string) => Promise<void>;
  onConfirmInventoryToday: (itemId: string) => Promise<void>;
  onMarkSupplierQueriedToday: (supplierId: string) => Promise<void>;
  onToast: (kind: 'success' | 'error', text: string) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | SmartAlert['category']; label: string }> = [
  { id: 'all', label: 'همه هشدارها' },
  { id: 'check_due', label: 'سررسید چک و تسویه' },
  { id: 'buyer_price', label: 'آپدیت قیمت خریداران' },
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

export function AlertsView({
  alerts,
  onNavigate,
  onMarkBuyerPriceUpdated,
  onConfirmInventoryToday,
  onMarkSupplierQueriedToday,
  onToast,
}: AlertsViewProps) {
  const [filter, setFilter] = useState<'all' | SmartAlert['category']>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible = filter === 'all' ? alerts : alerts.filter((a) => a.category === filter);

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
      <div className="flex flex-wrap items-center justify-between gap-4">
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
      </div>

      <div className="bg-white border border-[#E5E3DD] px-5 py-3.5 text-xs text-[#66625A] leading-relaxed">
        قوانین هشدار خودکار: خریدارانی که بیش از ۳۰ روز از آخرین ارسال قیمت آن‌ها گذشته · موجودی‌های فعال تأییدنشده بیش از ۱۴ روز · تأمین‌کنندگان بدون استعلام بیش از ۲۱ روز · استعلام‌های با موعد پیگیری رسیده · چک‌ها و تسویه‌های تا ۱۰ روز مانده یا معوقه.
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="هشدار فعالی در این دسته وجود ندارد"
          description="تمامی اطلاعات قیمت‌گذاری، موجودی، پیگیری استعلام‌ها و سررسیدهای این بخش به‌روز هستند."
        />
      ) : (
        <div className="bg-white border border-[#E5E3DD] divide-y divide-[#E5E3DD]">
          {visible.map((alert) => {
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
  );
}
