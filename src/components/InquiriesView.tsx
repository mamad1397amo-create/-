import { useMemo, useState } from 'react';
import { ArrowLeftRight, FileSpreadsheet, Pencil, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { QuotePrintModal } from './QuotePrintModal';
import { AppPreferences } from '../lib/preferences';
import {
  Buyer,
  CustomReminder,
  INQUIRY_STATUS_LABELS,
  Inquiry,
  InquiryStatus,
  LIMITS,
  Supplier,
  SupplierQuote,
} from '../types/crm';
import { formatJalali, formatJalaliDateTime, formatNumberFa, formatToman, getTodayIso, toPersianDigits } from '../lib/jalali';
import { exportSingleTable } from '../lib/excel';
import { Drawer } from './Drawer';
import { createEmptyInlineReminder, InlineReminderDraft, InlineReminderSection } from './InlineReminderSection';
import {
  DateField,
  EmptyState,
  Field,
  MoneyInput,
  NumberInput,
  SelectInput,
  StatusText,
  TableSkeleton,
  TextArea,
  TextInput,
} from './FormFields';

interface InquiriesViewProps {
  inquiries: Inquiry[];
  buyers: Buyer[];
  suppliers: Supplier[];
  loading: boolean;
  preferences?: AppPreferences;
  onSave: (id: string | null, data: Omit<Inquiry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string | null | void>;
  onConvertToDeal: (inquiry: Inquiry) => void;
  onDelete: (id: string) => Promise<void>;
  onCreateReminder?: (data: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const BLANK: Omit<Inquiry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
  inquiryCode: '',
  buyerId: '',
  buyerName: '',
  requestedProduct: '',
  requestedVolume: 0,
  supplierQuotes: [],
  selectedSupplierName: '',
  selectedSupplierPrice: 0,
  offeredPrice: 0,
  sentDate: getTodayIso(),
  nextFollowUpDate: getTodayIso(),
  customerResponse: '',
  status: 'new',
};

export function InquiriesView({
  inquiries,
  buyers,
  suppliers,
  loading,
  preferences,
  onSave,
  onConvertToDeal,
  onDelete,
  onCreateReminder,
}: InquiriesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isConvertedLocked, setIsConvertedLocked] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [reminderDraft, setReminderDraft] = useState<InlineReminderDraft>(createEmptyInlineReminder);
  const [newQuote, setNewQuote] = useState<SupplierQuote>({
    supplierName: '',
    price: 0,
    date: getTodayIso(),
    note: '',
  });
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [printingInquiry, setPrintingInquiry] = useState<Inquiry | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.inquiryCode.toLowerCase().includes(q) ||
        item.buyerName.toLowerCase().includes(q) ||
        item.requestedProduct.toLowerCase().includes(q) ||
        item.selectedSupplierName.toLowerCase().includes(q)
      );
    });
  }, [inquiries, search, statusFilter]);

  const openNew = () => {
    setEditingId(null);
    setIsConvertedLocked(false);
    const nextNum = 101 + inquiries.length;
    setForm({
      ...BLANK,
      inquiryCode: `INQ-1405-${nextNum}`,
      sentDate: getTodayIso(),
      nextFollowUpDate: getTodayIso(),
    });
    setNewQuote({ supplierName: suppliers[0]?.companyName || '', price: 0, date: getTodayIso(), note: '' });
    setReminderDraft(createEmptyInlineReminder(getTodayIso()));
    setDrawerOpen(true);
  };

  const openEdit = (item: Inquiry) => {
    setEditingId(item.id);
    setIsConvertedLocked(item.status === 'converted');
    setForm({
      inquiryCode: item.inquiryCode,
      buyerId: item.buyerId,
      buyerName: item.buyerName,
      requestedProduct: item.requestedProduct,
      requestedVolume: item.requestedVolume,
      supplierQuotes: item.supplierQuotes || [],
      selectedSupplierName: item.selectedSupplierName,
      selectedSupplierPrice: item.selectedSupplierPrice,
      offeredPrice: item.offeredPrice,
      sentDate: item.sentDate,
      nextFollowUpDate: item.nextFollowUpDate,
      customerResponse: item.customerResponse,
      status: item.status,
    });
    setNewQuote({ supplierName: suppliers[0]?.companyName || '', price: 0, date: getTodayIso(), note: '' });
    setReminderDraft(createEmptyInlineReminder(item.nextFollowUpDate || getTodayIso()));
    setDrawerOpen(true);
  };

  const addQuote = () => {
    if (!newQuote.supplierName.trim() || newQuote.price <= 0) return;
    if (form.supplierQuotes.length >= LIMITS.maxArrayItems) return;
    const next = [...form.supplierQuotes, { ...newQuote }];
    setForm({
      ...form,
      supplierQuotes: next,
      selectedSupplierName: form.selectedSupplierName || newQuote.supplierName,
      selectedSupplierPrice: form.selectedSupplierPrice > 0 ? form.selectedSupplierPrice : newQuote.price,
    });
    setNewQuote({ supplierName: '', price: 0, date: getTodayIso(), note: '' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.requestedProduct.trim()) return;
    setSaving(true);
    try {
      const savedId = await onSave(editingId, form);
      if (reminderDraft.enabled && onCreateReminder) {
        await onCreateReminder({
          title: reminderDraft.title.trim() || `پیگیری استعلام ${form.inquiryCode || form.buyerName}`,
          notes: reminderDraft.notes.trim(),
          targetType: 'inquiry',
          targetId: editingId || savedId || '',
          targetLabel: `${form.inquiryCode} — ${form.buyerName || form.requestedProduct}`,
          dueDate: reminderDraft.dueDate || form.nextFollowUpDate || getTodayIso(),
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
              placeholder="جستجوی کد، خریدار، کالا یا تأمین‌کننده..."
              className="w-full rounded-md border border-[#E5E3DD] bg-white pr-9 pl-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | InquiryStatus)}
            className="rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#1C1B19] cursor-pointer"
          >
            <option value="all">همه وضعیت‌ها</option>
            {(Object.keys(INQUIRY_STATUS_LABELS) as InquiryStatus[]).map((k) => (
              <option key={k} value={k}>
                {INQUIRY_STATUS_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSingleTable('inquiries', { inquiries })}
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
            استعلام جدید
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={inquiries.length === 0 ? 'هنوز استعلامی ثبت نشده است' : 'استعلامی با این فیلتر پیدا نشد'}
          description="درخواست خریداران، مقایسه قیمت‌های گرفته‌شده از سنگبری‌ها، قیمت پیشنهادی و پاسخ نهایی را اینجا ثبت و پیگیری کنید."
          actionLabel={inquiries.length === 0 ? 'ثبت اولین استعلام' : undefined}
          onAction={inquiries.length === 0 ? openNew : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F7F6F3] border-b border-[#E5E3DD] text-xs text-[#66625A]">
              <tr>
                <th className="text-right font-medium px-4 py-3 whitespace-nowrap">کد / خریدار</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">محصول درخواستی / متراژ</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">استعلام تأمین‌کنندگان</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">قیمت پیشنهادی ارسالی</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">پاسخ مشتری / پیگیری</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">نتیجه</th>
                <th className="text-left font-medium px-4 py-3 whitespace-nowrap">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DD]">
              {filtered.map((q) => {
                const unitSpread = q.offeredPrice > 0 && q.selectedSupplierPrice > 0 ? q.offeredPrice - q.selectedSupplierPrice : 0;
                return (
                  <tr key={q.id} className="hover:bg-[#F7F6F3]/60 transition-colors">
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="font-mono text-xs text-[#66625A]">{q.inquiryCode}</div>
                      <div className="mt-0.5 font-medium text-[#1C1B19]">{q.buyerName || '—'}</div>
                      {q.createdAt && (
                        <div className="mt-1 text-[10px] text-[#9A958B] tabular-nums">
                          ثبت: {formatJalaliDateTime(q.createdAt)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top max-w-[230px]">
                      <div className="text-xs text-[#1C1B19] line-clamp-2">{q.requestedProduct}</div>
                      <div className="mt-0.5 text-xs text-[#66625A] tabular-nums">
                        {formatNumberFa(q.requestedVolume, 1)} مترمربع
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-xs text-[#1C1B19]">{q.selectedSupplierName || 'تعیین نشده'}</div>
                      <div className="mt-0.5 text-xs text-[#66625A] tabular-nums">
                        {q.selectedSupplierPrice > 0 ? formatToman(q.selectedSupplierPrice) : '—'} ·{' '}
                        {toPersianDigits(q.supplierQuotes?.length || 0)} استعلام قیمت
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-xs font-medium tabular-nums text-[#1C1B19]">
                        {q.offeredPrice > 0 ? formatToman(q.offeredPrice) : '—'}
                      </div>
                      {unitSpread > 0 && (
                        <div className="mt-0.5 text-[11px] text-[#1F4E46] tabular-nums">
                          حاشیه واحد: +{formatToman(unitSpread)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top max-w-[220px]">
                      <div className="text-xs text-[#66625A] line-clamp-2">{q.customerResponse || '—'}</div>
                      {q.nextFollowUpDate && q.status !== 'converted' && (
                        <div className="mt-0.5 text-[11px] text-[#B45309] tabular-nums">
                          پیگیری بعدی: {formatJalali(q.nextFollowUpDate)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <StatusText tone={q.status === 'converted' ? 'success' : q.status === 'rejected' ? 'danger' : q.status === 'sent' ? 'accent' : 'warning'}>
                        {INQUIRY_STATUS_LABELS[q.status]}
                      </StatusText>
                      {q.status !== 'converted' && q.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => onConvertToDeal(q)}
                          className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#1F4E46] hover:underline cursor-pointer"
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                          تبدیل به معامله
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintingInquiry(q)}
                          aria-label="پیش‌نمایش و چاپ پیش‌فاکتور"
                          className="p-2 rounded text-[#66625A] hover:bg-[#ECE9E2] hover:text-[#1F4E46] cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(q)}
                          aria-label="ویرایش استعلام"
                          className="p-2 rounded text-[#66625A] hover:bg-[#ECE9E2] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === q.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(q.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-white bg-[#B91C1C] rounded cursor-pointer"
                          >
                            تأیید حذف
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(q.id)}
                            aria-label="حذف استعلام"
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
        نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(inquiries.length)} استعلام
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        wide
        title={editingId ? `ویرایش استعلام ${form.inquiryCode}` : 'ثبت استعلام و پیشنهاد فروش جدید'}
        subtitle={
          isConvertedLocked
            ? 'این استعلام به معامله تبدیل شده است؛ فقط پاسخ مشتری و تاریخ پیگیری قابل ویرایش است.'
            : 'درخواست خریدار را ثبت کرده و تا ۱۰ قیمت مختلف از تأمین‌کنندگان مقایسه کنید.'
        }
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
              form="inquiry-form"
              disabled={saving}
              className="rounded-md bg-[#1F4E46] px-5 py-2 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'ثبت استعلام'}
            </button>
          </>
        }
      >
        <form id="inquiry-form" onSubmit={handleSubmit} className="space-y-4">
          {!isConvertedLocked && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="کد استعلام" required>
                  <TextInput
                    value={form.inquiryCode}
                    onChange={(inquiryCode) => setForm({ ...form, inquiryCode })}
                    dir="ltr"
                    maxLength={LIMITS.inquiryCode}
                    required
                    className="font-mono text-left"
                  />
                </Field>
                <Field label="خریدار مرتبط">
                  <select
                    value={form.buyerId}
                    onChange={(e) => {
                      const b = buyers.find((x) => x.id === e.target.value);
                      setForm({ ...form, buyerId: e.target.value, buyerName: b ? b.companyName : form.buyerName });
                    }}
                    className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19]"
                  >
                    <option value="">انتخاب یا ورود دستی...</option>
                    {buyers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.companyName}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="نام خریدار">
                  <TextInput
                    value={form.buyerName}
                    onChange={(buyerName) => setForm({ ...form, buyerName })}
                    maxLength={LIMITS.companyName}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <Field label="محصول و مشخصات درخواستی" required>
                    <TextInput
                      value={form.requestedProduct}
                      onChange={(requestedProduct) => setForm({ ...form, requestedProduct })}
                      placeholder="مثال: اسلب تراورتن عباس‌آباد سوپر سفید، ۲۰ میلی‌متر"
                      maxLength={LIMITS.requestedProduct}
                      required
                    />
                  </Field>
                </div>
                <Field label="متراژ / مقدار درخواستی">
                  <NumberInput
                    value={form.requestedVolume}
                    onChange={(requestedVolume) => setForm({ ...form, requestedVolume })}
                  />
                </Field>
              </div>

              {/* Multi-supplier price comparison block */}
              <div className="border-y border-[#E5E3DD] py-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1C1B19]">
                    مقایسه قیمت‌های گرفته‌شده از تأمین‌کنندگان ({toPersianDigits(form.supplierQuotes.length)}/۱۰)
                  </span>
                </div>

                {form.supplierQuotes.length > 0 && (
                  <div className="divide-y divide-[#E5E3DD] border border-[#E5E3DD] bg-[#F7F6F3]/40">
                    {form.supplierQuotes.map((q, idx) => (
                      <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-medium text-[#1C1B19]">{q.supplierName}</span>
                          <span className="mx-2 text-[#66625A]">·</span>
                          <span className="tabular-nums text-[#1F4E46]">{formatToman(q.price)}</span>
                          {q.note && <span className="mr-2 text-[#66625A]">({q.note})</span>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                selectedSupplierName: q.supplierName,
                                selectedSupplierPrice: q.price,
                              })
                            }
                            className="text-[11px] text-[#1F4E46] hover:underline cursor-pointer"
                          >
                            انتخاب
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                supplierQuotes: form.supplierQuotes.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-[#66625A] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-5">
                    <TextInput
                      value={newQuote.supplierName}
                      onChange={(supplierName) => setNewQuote({ ...newQuote, supplierName })}
                      placeholder="نام تأمین‌کننده"
                      maxLength={LIMITS.companyName}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <NumberInput
                      value={newQuote.price}
                      onChange={(price) => setNewQuote({ ...newQuote, price })}
                      placeholder="قیمت (تومان)"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <TextInput
                      value={newQuote.note}
                      onChange={(note) => setNewQuote({ ...newQuote, note })}
                      placeholder="توضیح"
                      maxLength={120}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={addQuote}
                      className="w-full rounded-md border border-[#1F4E46] px-2 py-2 text-xs font-medium text-[#1F4E46] hover:bg-[#1F4E46] hover:text-white transition-colors cursor-pointer"
                    >
                      افزودن
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="تأمین‌کننده منتخب">
                  <TextInput
                    value={form.selectedSupplierName}
                    onChange={(selectedSupplierName) => setForm({ ...form, selectedSupplierName })}
                    maxLength={LIMITS.companyName}
                  />
                </Field>
                <MoneyInput
                  label="قیمت خرید منتخب (تومان)"
                  value={form.selectedSupplierPrice}
                  onChange={(selectedSupplierPrice) => setForm({ ...form, selectedSupplierPrice })}
                />
                <MoneyInput
                  label="قیمت پیشنهادی ارسالی (تومان)"
                  value={form.offeredPrice}
                  onChange={(offeredPrice) => setForm({ ...form, offeredPrice })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <DateField
                  label="تاریخ ارسال پیشنهاد"
                  value={form.sentDate}
                  onChange={(sentDate) => setForm({ ...form, sentDate })}
                />
                <Field label="نتیجه / وضعیت استعلام">
                  <SelectInput<InquiryStatus>
                    value={form.status}
                    onChange={(status) => setForm({ ...form, status })}
                    options={(Object.keys(INQUIRY_STATUS_LABELS) as InquiryStatus[]).map((k) => ({
                      value: k,
                      label: INQUIRY_STATUS_LABELS[k],
                    }))}
                  />
                </Field>
              </div>
            </>
          )}

          <DateField
            label="تاریخ پیگیری بعدی"
            value={form.nextFollowUpDate}
            onChange={(nextFollowUpDate) => setForm({ ...form, nextFollowUpDate })}
          />

          <Field label="پاسخ مشتری و جزئیات مذاکره">
            <TextArea
              value={form.customerResponse}
              onChange={(customerResponse) => setForm({ ...form, customerResponse })}
              rows={3}
              maxLength={LIMITS.customerResponse}
            />
          </Field>

          {onCreateReminder && (
            <InlineReminderSection
              draft={reminderDraft}
              onChange={setReminderDraft}
              defaultTitlePlaceholder={`یادآور پیگیری استعلام ${form.inquiryCode || ''}`}
            />
          )}
        </form>
      </Drawer>

      <QuotePrintModal
        inquiry={printingInquiry}
        preferences={preferences}
        onClose={() => setPrintingInquiry(null)}
      />
    </div>
  );
}
