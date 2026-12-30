import { useMemo, useState } from 'react';
import { Check, Copy, FileSpreadsheet, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  ACTIVITY_TYPE_LABELS,
  ActivityType,
  Buyer,
  CustomReminder,
  LIMITS,
  PAYMENT_TERMS_LABELS,
  PaymentTerms,
} from '../types/crm';
import { daysDiffFromToday, formatCompactToman, formatJalali, formatJalaliDateTime, getTodayIso, toLatinDigits, toPersianDigits } from '../lib/jalali';
import { exportSingleTable } from '../lib/excel';
import { Drawer } from './Drawer';
import { createEmptyInlineReminder, InlineReminderDraft, InlineReminderSection } from './InlineReminderSection';
import {
  DateField,
  EmptyState,
  Field,
  MoneyInput,
  SelectInput,
  StatusText,
  TableSkeleton,
  TextArea,
  TextInput,
} from './FormFields';

interface BuyersViewProps {
  buyers: Buyer[];
  loading: boolean;
  onSave: (id: string | null, data: Omit<Buyer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string | null | void>;
  onMarkPriceUpdatedToday: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreateReminder?: (data: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToast: (kind: 'success' | 'error', text: string) => void;
}

const BLANK: Omit<Buyer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
  companyName: '',
  contactPerson: '',
  phone: '',
  activityType: 'project',
  neededProducts: '',
  typicalVolume: '',
  priceMin: 0,
  priceMax: 0,
  paymentTerms: 'mixed',
  deliveryLocation: '',
  transactionHistory: '',
  lastPriceUpdateDate: getTodayIso(),
  notes: '',
};

export function BuyersView({
  buyers,
  loading,
  onSave,
  onMarkPriceUpdatedToday,
  onDelete,
  onCreateReminder,
  onToast,
}: BuyersViewProps) {
  const [search, setSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityType>('all');
  const [onlyNeedsUpdate, setOnlyNeedsUpdate] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(BLANK);
  const [reminderDraft, setReminderDraft] = useState<InlineReminderDraft>(createEmptyInlineReminder);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return buyers.filter((b) => {
      if (activityFilter !== 'all' && b.activityType !== activityFilter) return false;
      if (onlyNeedsUpdate) {
        const diff = daysDiffFromToday(b.lastPriceUpdateDate);
        if (diff !== null && diff > -30) return false;
      }
      if (!q) return true;
      return (
        b.companyName.toLowerCase().includes(q) ||
        b.contactPerson.toLowerCase().includes(q) ||
        b.neededProducts.toLowerCase().includes(q) ||
        b.deliveryLocation.toLowerCase().includes(q)
      );
    });
  }, [buyers, search, activityFilter, onlyNeedsUpdate]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...BLANK, lastPriceUpdateDate: getTodayIso() });
    setReminderDraft(createEmptyInlineReminder(getTodayIso()));
    setDrawerOpen(true);
  };

  const openEdit = (b: Buyer) => {
    setEditingId(b.id);
    setForm({
      companyName: b.companyName,
      contactPerson: b.contactPerson,
      phone: b.phone,
      activityType: b.activityType,
      neededProducts: b.neededProducts,
      typicalVolume: b.typicalVolume,
      priceMin: b.priceMin,
      priceMax: b.priceMax,
      paymentTerms: b.paymentTerms,
      deliveryLocation: b.deliveryLocation,
      transactionHistory: b.transactionHistory,
      lastPriceUpdateDate: b.lastPriceUpdateDate,
      notes: b.notes,
    });
    setReminderDraft(createEmptyInlineReminder(getTodayIso()));
    setDrawerOpen(true);
  };

  const handleCopyPriceMsg = async (b: Buyer) => {
    const text = `سلام ${b.contactPerson || b.companyName} عزیز، لیست قیمت به‌روز سنگ‌های موردنیاز شما (${b.neededProducts || 'اسلب و تایل'}) آماده است. در صورت نیاز به استعلام متراژ جدید یا ارسال نمونه و تصویر پالت، در خدمت هستیم.`;
    try {
      await navigator.clipboard.writeText(text);
      onToast('success', 'متن پیام به‌روزرسانی قیمت کپی شد.');
    } catch {
      onToast('error', 'امکان کپی خودکار وجود نداشت.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim()) return;
    setSaving(true);
    try {
      const savedId = await onSave(editingId, {
        ...form,
        priceMax: Math.max(form.priceMin, form.priceMax),
      });
      if (reminderDraft.enabled && onCreateReminder) {
        await onCreateReminder({
          title: reminderDraft.title.trim() || `پیگیری و ارسال قیمت برای ${form.companyName}`,
          notes: reminderDraft.notes.trim(),
          targetType: 'buyer',
          targetId: editingId || savedId || '',
          targetLabel: form.companyName,
          dueDate: reminderDraft.dueDate || getTodayIso(),
          dueTime: reminderDraft.dueTime || '09:00',
          priority: reminderDraft.priority,
          status: 'pending',
          lastNotifiedAt: '',
        });
      }
      setDrawerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-[#66625A] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام خریدار، محصول موردنیاز یا شهر..."
              className="w-full rounded-md border border-[#E5E3DD] bg-white pr-9 pl-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none"
            />
          </div>

          <select
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value as 'all' | ActivityType)}
            className="rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#1C1B19] cursor-pointer"
          >
            <option value="all">همه فعالیت‌ها</option>
            {(Object.keys(ACTIVITY_TYPE_LABELS) as ActivityType[]).map((k) => (
              <option key={k} value={k}>
                {ACTIVITY_TYPE_LABELS[k]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyNeedsUpdate((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              onlyNeedsUpdate
                ? 'bg-[#B45309] border-[#B45309] text-white'
                : 'bg-white border-[#E5E3DD] text-[#66625A] hover:text-[#1C1B19]'
            }`}
          >
            فقط نیازمند آپدیت قیمت (+۳۰ روز)
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSingleTable('buyers', { buyers })}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#1F4E46]" />
            خروجی اکسل
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            خریدار جدید
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={buyers.length === 0 ? 'هنوز خریداری ثبت نشده است' : 'خریداری با این مشخصات پیدا نشد'}
          description="مشخصات مشتریان، محدوده قیمت، شرایط پرداخت و زمان آخرین ارسال قیمت را ثبت کنید تا سیستم هر ماه نیاز به آپدیت قیمت را یادآوری کند."
          actionLabel={buyers.length === 0 ? 'ثبت اولین خریدار' : undefined}
          onAction={buyers.length === 0 ? openNew : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F7F6F3] border-b border-[#E5E3DD] text-xs text-[#66625A]">
              <tr>
                <th className="text-right font-medium px-4 py-3 whitespace-nowrap">نام خریدار / نوع فعالیت</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">مسئول / تماس</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">محصول موردنیاز / حجم</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">محدوده قیمت (تومان)</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">پرداخت / تحویل</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">آخرین آپدیت قیمت</th>
                <th className="text-left font-medium px-4 py-3 whitespace-nowrap">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DD]">
              {filtered.map((b) => {
                const diff = daysDiffFromToday(b.lastPriceUpdateDate);
                const needsUpdate = diff === null || diff <= -30;
                return (
                  <tr key={b.id} className="hover:bg-[#F7F6F3]/60 transition-colors">
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-[#1C1B19]">{b.companyName}</div>
                      <div className="mt-0.5 text-xs text-[#66625A]">{ACTIVITY_TYPE_LABELS[b.activityType]}</div>
                      {b.createdAt && (
                        <div className="mt-1 text-[10px] text-[#9A958B] tabular-nums whitespace-nowrap">
                          ثبت: {formatJalaliDateTime(b.createdAt)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-xs text-[#1C1B19]">{b.contactPerson || '—'}</div>
                      {b.phone ? (
                        <a
                          href={`tel:${toLatinDigits(b.phone).replace(/[^\d+]/g, '')}`}
                          className="mt-0.5 block text-xs font-mono text-[#1F4E46] hover:underline tabular-nums"
                          dir="ltr"
                        >
                          {b.phone}
                        </a>
                      ) : (
                        <div className="mt-0.5 text-xs text-[#66625A]">—</div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top max-w-[230px]">
                      <div className="text-xs text-[#1C1B19] line-clamp-2">{b.neededProducts || '—'}</div>
                      <div className="mt-0.5 text-xs text-[#66625A]">{b.typicalVolume || '—'}</div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs tabular-nums text-[#1C1B19]">
                      {b.priceMin > 0 || b.priceMax > 0
                        ? `${formatCompactToman(b.priceMin)} تا ${formatCompactToman(b.priceMax)}`
                        : '—'}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <div className="text-xs text-[#1C1B19]">{PAYMENT_TERMS_LABELS[b.paymentTerms]}</div>
                      <div className="mt-0.5 text-xs text-[#66625A] max-w-[160px] truncate">{b.deliveryLocation || '—'}</div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xs tabular-nums text-[#1C1B19]">{formatJalali(b.lastPriceUpdateDate)}</span>
                        {needsUpdate && <StatusText tone="warning">نیاز به آپدیت</StatusText>}
                      </div>
                      <div className="mt-1 flex items-center gap-3">
                        {needsUpdate && (
                          <button
                            type="button"
                            onClick={() => onMarkPriceUpdatedToday(b.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1F4E46] hover:underline cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                            آپدیت شد
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyPriceMsg(b)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <Copy className="h-3 w-3" />
                          پیام قیمت
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(b)}
                          aria-label="ویرایش خریدار"
                          className="p-2 rounded text-[#66625A] hover:bg-[#ECE9E2] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === b.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(b.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-white bg-[#B91C1C] rounded cursor-pointer"
                          >
                            تأیید حذف
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(b.id)}
                            aria-label="حذف خریدار"
                            className="p-2 rounded text-[#66625A] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="text-xs text-[#66625A] tabular-nums">
        نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(buyers.length)} خریدار
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'ویرایش اطلاعات خریدار' : 'ثبت خریدار جدید'}
        subtitle="ثبت اطلاعات تماس، نیاز خرید و تاریخ آخرین اعلام قیمت برای یادآوری ماهانه"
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
              form="buyer-form"
              disabled={saving}
              className="rounded-md bg-[#1F4E46] px-5 py-2 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'ثبت خریدار'}
            </button>
          </>
        }
      >
        <form id="buyer-form" onSubmit={handleSubmit} className="space-y-4">
          <Field label="نام مجموعه / خریدار" required>
            <TextInput
              value={form.companyName}
              onChange={(companyName) => setForm({ ...form, companyName })}
              placeholder="مثال: پروژه برج الهیه یا انبار پاسارگاد"
              maxLength={LIMITS.companyName}
              required
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="شخص مسئول">
              <TextInput
                value={form.contactPerson}
                onChange={(contactPerson) => setForm({ ...form, contactPerson })}
                maxLength={LIMITS.contactPerson}
              />
            </Field>
            <Field label="اطلاعات تماس (تلفن / واتساپ)">
              <TextInput
                value={form.phone}
                onChange={(phone) => setForm({ ...form, phone })}
                dir="ltr"
                placeholder="0912..."
                maxLength={LIMITS.phone}
                className="font-mono text-left"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نوع فعالیت">
              <SelectInput<ActivityType>
                value={form.activityType}
                onChange={(activityType) => setForm({ ...form, activityType })}
                options={(Object.keys(ACTIVITY_TYPE_LABELS) as ActivityType[]).map((k) => ({
                  value: k,
                  label: ACTIVITY_TYPE_LABELS[k],
                }))}
              />
            </Field>
            <Field label="شرایط پرداخت">
              <SelectInput<PaymentTerms>
                value={form.paymentTerms}
                onChange={(paymentTerms) => setForm({ ...form, paymentTerms })}
                options={(Object.keys(PAYMENT_TERMS_LABELS) as PaymentTerms[]).map((k) => ({
                  value: k,
                  label: PAYMENT_TERMS_LABELS[k],
                }))}
              />
            </Field>
          </div>

          <Field label="محصولات موردنیاز">
            <TextInput
              value={form.neededProducts}
              onChange={(neededProducts) => setForm({ ...form, neededProducts })}
              placeholder="مثال: اسلب تراورتن سفید عباس‌آباد، تایل مرمریت"
              maxLength={LIMITS.neededProducts}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="مقدار خرید معمول">
              <TextInput
                value={form.typicalVolume}
                onChange={(typicalVolume) => setForm({ ...form, typicalVolume })}
                placeholder="مثال: ۶۰۰ مترمربع ماهانه"
                maxLength={LIMITS.typicalVolume}
              />
            </Field>
            <Field label="محل تحویل">
              <TextInput
                value={form.deliveryLocation}
                onChange={(deliveryLocation) => setForm({ ...form, deliveryLocation })}
                placeholder="شهر / آدرس پروژه یا اسکله"
                maxLength={LIMITS.deliveryLocation}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <MoneyInput
              label="حداقل محدوده قیمت (تومان)"
              value={form.priceMin}
              onChange={(priceMin) => setForm({ ...form, priceMin })}
            />
            <MoneyInput
              label="حداکثر محدوده قیمت (تومان)"
              value={form.priceMax}
              onChange={(priceMax) => setForm({ ...form, priceMax })}
            />
          </div>

          <DateField
            label="تاریخ آخرین به‌روزرسانی قیمت (یادآور ماهانه)"
            value={form.lastPriceUpdateDate}
            onChange={(lastPriceUpdateDate) => setForm({ ...form, lastPriceUpdateDate })}
          />

          <Field label="سابقه معاملات">
            <TextArea
              value={form.transactionHistory}
              onChange={(transactionHistory) => setForm({ ...form, transactionHistory })}
              rows={2}
              maxLength={LIMITS.transactionHistory}
            />
          </Field>

          <Field label="یادداشت‌های پیگیری">
            <TextArea
              value={form.notes}
              onChange={(notes) => setForm({ ...form, notes })}
              rows={2}
              maxLength={LIMITS.notes}
            />
          </Field>

          {onCreateReminder && (
            <InlineReminderSection
              draft={reminderDraft}
              onChange={setReminderDraft}
              defaultTitlePlaceholder={`یادآور پیگیری ${form.companyName || 'خریدار'}`}
            />
          )}
        </form>
      </Drawer>
    </div>
  );
}
