import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  Buyer,
  CustomReminder,
  Deal,
  Inquiry,
  LIMITS,
  SETTLEMENT_STATUS_LABELS,
  SettlementStatus,
  Supplier,
  computeDealMetrics,
} from '../types/crm';
import { formatCompactToman, formatJalali, formatJalaliDateTime, formatNumberFa, formatToman, getTodayIso, toPersianDigits } from '../lib/jalali';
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

interface DealsViewProps {
  deals: Deal[];
  buyers: Buyer[];
  suppliers: Supplier[];
  loading: boolean;
  draftFromInquiry: Inquiry | null;
  onClearDraft: () => void;
  onSave: (
    id: string | null,
    data: Omit<Deal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    sourceInquiry?: Inquiry | null,
  ) => Promise<string | null | void>;
  onDelete: (id: string) => Promise<void>;
  onCreateReminder?: (data: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const BLANK: Omit<Deal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
  dealCode: '',
  title: '',
  buyerId: '',
  buyerName: '',
  supplierId: '',
  supplierName: '',
  inquiryId: '',
  volumeSqm: 0,
  purchaseAmount: 0,
  saleAmount: 0,
  expenses: 0,
  receivedAmount: 0,
  paidToSupplier: 0,
  checkDate: '',
  dueDate: '',
  checkNumber: '',
  settlementStatus: 'unsettled',
  notes: '',
};

export function DealsView({
  deals,
  buyers,
  suppliers,
  loading,
  draftFromInquiry,
  onClearDraft,
  onSave,
  onDelete,
  onCreateReminder,
}: DealsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SettlementStatus>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSettledLocked, setIsSettledLocked] = useState(false);
  const [activeInquiryDraft, setActiveInquiryDraft] = useState<Inquiry | null>(null);
  const [form, setForm] = useState(BLANK);
  const [reminderDraft, setReminderDraft] = useState<InlineReminderDraft>(createEmptyInlineReminder);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!draftFromInquiry) return;
    const matchedSup = suppliers.find((s) => s.companyName === draftFromInquiry.selectedSupplierName);
    const vol = draftFromInquiry.requestedVolume || 0;
    setEditingId(null);
    setIsSettledLocked(false);
    setActiveInquiryDraft(draftFromInquiry);
    setForm({
      ...BLANK,
      dealCode: `DL-1405-${String(deals.length + 1).padStart(2, '0')}`,
      title: `${draftFromInquiry.requestedProduct.slice(0, 60)} — ${draftFromInquiry.buyerName || 'خریدار'}`,
      buyerId: draftFromInquiry.buyerId,
      buyerName: draftFromInquiry.buyerName,
      supplierId: matchedSup?.id || '',
      supplierName: draftFromInquiry.selectedSupplierName,
      inquiryId: draftFromInquiry.id,
      volumeSqm: vol,
      purchaseAmount: Math.round(vol * draftFromInquiry.selectedSupplierPrice),
      saleAmount: Math.round(vol * draftFromInquiry.offeredPrice),
      checkDate: getTodayIso(),
      settlementStatus: 'unsettled',
      notes: `ایجادشده از استعلام ${draftFromInquiry.inquiryCode}`,
    });
    setDrawerOpen(true);
    onClearDraft();
  }, [draftFromInquiry, deals.length, suppliers, onClearDraft]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((d) => {
      if (statusFilter !== 'all' && d.settlementStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        d.dealCode.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        d.buyerName.toLowerCase().includes(q) ||
        d.supplierName.toLowerCase().includes(q) ||
        d.checkNumber.toLowerCase().includes(q)
      );
    });
  }, [deals, search, statusFilter]);

  const summary = useMemo(() => {
    return filtered.reduce(
      (acc, d) => {
        const m = computeDealMetrics(d);
        acc.profit += m.netProfit;
        acc.receivable += m.receivableBalance;
        acc.payable += m.supplierDebt;
        return acc;
      },
      { profit: 0, receivable: 0, payable: 0 },
    );
  }, [filtered]);

  const openNew = () => {
    setEditingId(null);
    setIsSettledLocked(false);
    setActiveInquiryDraft(null);
    setForm({
      ...BLANK,
      dealCode: `DL-1405-${String(deals.length + 1).padStart(2, '0')}`,
      checkDate: getTodayIso(),
    });
    setReminderDraft(createEmptyInlineReminder(getTodayIso()));
    setDrawerOpen(true);
  };

  const openEdit = (d: Deal) => {
    setEditingId(d.id);
    setIsSettledLocked(d.settlementStatus === 'settled');
    setActiveInquiryDraft(null);
    setForm({
      dealCode: d.dealCode,
      title: d.title,
      buyerId: d.buyerId,
      buyerName: d.buyerName,
      supplierId: d.supplierId,
      supplierName: d.supplierName,
      inquiryId: d.inquiryId,
      volumeSqm: d.volumeSqm,
      purchaseAmount: d.purchaseAmount,
      saleAmount: d.saleAmount,
      expenses: d.expenses,
      receivedAmount: d.receivedAmount,
      paidToSupplier: d.paidToSupplier,
      checkDate: d.checkDate,
      dueDate: d.dueDate,
      checkNumber: d.checkNumber,
      settlementStatus: d.settlementStatus,
      notes: d.notes,
    });
    setReminderDraft(createEmptyInlineReminder(d.dueDate || getTodayIso()));
    setDrawerOpen(true);
  };

  const previewMetrics = computeDealMetrics(form);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const savedId = await onSave(editingId, form, activeInquiryDraft);
      if (reminderDraft.enabled && onCreateReminder) {
        await onCreateReminder({
          title: reminderDraft.title.trim() || `یادآور چک / تسویه ${form.title}`,
          notes: reminderDraft.notes.trim(),
          targetType: 'deal',
          targetId: editingId || savedId || '',
          targetLabel: `${form.dealCode} — ${form.title}`,
          dueDate: reminderDraft.dueDate || form.dueDate || getTodayIso(),
          dueTime: reminderDraft.dueTime || '09:00',
          priority: reminderDraft.priority,
          status: 'pending',
          lastNotifiedAt: '',
        });
      }
      setDrawerOpen(false);
      setActiveInquiryDraft(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Live financial summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#E5E3DD] border border-[#E5E3DD]">
        <div className="bg-white px-5 py-3.5 flex items-center justify-between">
          <span className="text-xs text-[#66625A]">جمع سود نهایی (فیلتر فعلی)</span>
          <span className={`text-sm font-semibold tabular-nums ${summary.profit >= 0 ? 'text-[#1F4E46]' : 'text-[#B91C1C]'}`}>
            {formatToman(summary.profit)}
          </span>
        </div>
        <div className="bg-white px-5 py-3.5 flex items-center justify-between">
          <span className="text-xs text-[#66625A]">جمع مانده مطالبات</span>
          <span className="text-sm font-semibold tabular-nums text-[#1C1B19]">
            {formatToman(summary.receivable)}
          </span>
        </div>
        <div className="bg-white px-5 py-3.5 flex items-center justify-between">
          <span className="text-xs text-[#66625A]">جمع بدهی به تأمین‌کنندگان</span>
          <span className="text-sm font-semibold tabular-nums text-[#B45309]">
            {formatToman(summary.payable)}
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-[#66625A] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی عنوان، کد، خریدار، شماره چک..."
              className="w-full rounded-md border border-[#E5E3DD] bg-white pr-9 pl-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | SettlementStatus)}
            className="rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#1C1B19] cursor-pointer"
          >
            <option value="all">همه وضعیت‌های تسویه</option>
            {(Object.keys(SETTLEMENT_STATUS_LABELS) as SettlementStatus[]).map((k) => (
              <option key={k} value={k}>
                {SETTLEMENT_STATUS_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSingleTable('deals', { deals })}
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
            معامله جدید
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={deals.length === 0 ? 'هنوز معامله‌ای ثبت نشده است' : 'معامله‌ای با این فیلتر پیدا نشد'}
          description="خرید، فروش، هزینه‌های حمل و ساب، دریافتی، بدهی تأمین‌کننده و سررسید چک‌ها را ثبت کنید تا سود نهایی و هشدار سررسید به‌صورت خودکار محاسبه شود."
          actionLabel={deals.length === 0 ? 'ثبت اولین معامله' : undefined}
          onAction={deals.length === 0 ? openNew : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F7F6F3] border-b border-[#E5E3DD] text-xs text-[#66625A]">
              <tr>
                <th className="text-right font-medium px-4 py-3 whitespace-nowrap">کد / معامله</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">خریدار / تأمین‌کننده</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">خرید / فروش / هزینه</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">دریافتی / مانده طلب</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">بدهی تأمین‌کننده</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">چک / سررسید</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">سود نهایی</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">تسویه</th>
                <th className="text-left font-medium px-4 py-3 whitespace-nowrap">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DD]">
              {filtered.map((d) => {
                const m = computeDealMetrics(d);
                return (
                  <tr key={d.id} className="hover:bg-[#F7F6F3]/60 transition-colors">
                    <td className="px-4 py-3 align-top max-w-[220px]">
                      <div className="font-mono text-xs text-[#66625A]">{d.dealCode}</div>
                      <div className="mt-0.5 font-medium text-[#1C1B19] line-clamp-2">{d.title}</div>
                      {d.volumeSqm > 0 && (
                        <div className="mt-0.5 text-[11px] text-[#66625A] tabular-nums">
                          {formatNumberFa(d.volumeSqm, 1)} مترمربع
                        </div>
                      )}
                      {d.createdAt && (
                        <div className="mt-1 text-[10px] text-[#9A958B] tabular-nums whitespace-nowrap">
                          ثبت: {formatJalaliDateTime(d.createdAt)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top max-w-[180px]">
                      <div className="text-xs text-[#1C1B19] truncate">{d.buyerName || '—'}</div>
                      <div className="mt-0.5 text-xs text-[#66625A] truncate">{d.supplierName || '—'}</div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs tabular-nums">
                      <div className="text-[#1C1B19]">فروش: {formatCompactToman(d.saleAmount)}</div>
                      <div className="mt-0.5 text-[#66625A]">
                        خرید: {formatCompactToman(d.purchaseAmount)} · هزینه: {formatCompactToman(d.expenses)}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs tabular-nums">
                      <div className="text-[#1C1B19]">دریافت: {formatCompactToman(d.receivedAmount)}</div>
                      <div className={`mt-0.5 ${m.receivableBalance > 0 ? 'text-[#B45309]' : 'text-[#66625A]'}`}>
                        مانده: {formatCompactToman(m.receivableBalance)}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs tabular-nums text-[#1C1B19]">
                      {m.supplierDebt > 0 ? formatToman(m.supplierDebt) : 'تسویه'}
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-xs font-mono text-[#1C1B19]" dir="ltr">
                        {d.checkNumber || '—'}
                      </div>
                      <div className="mt-0.5 text-xs text-[#66625A] tabular-nums">
                        سررسید: {formatJalali(d.dueDate)}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className={`text-xs font-semibold tabular-nums ${m.netProfit >= 0 ? 'text-[#1F4E46]' : 'text-[#B91C1C]'}`}>
                        {formatToman(m.netProfit)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#66625A] tabular-nums">
                        حاشیه {toPersianDigits(m.marginPct.toFixed(1))}٪
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <StatusText tone={d.settlementStatus === 'settled' ? 'success' : d.settlementStatus === 'overdue' ? 'danger' : d.settlementStatus === 'check_pending' ? 'warning' : 'neutral'}>
                        {SETTLEMENT_STATUS_LABELS[d.settlementStatus]}
                      </StatusText>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(d)}
                          aria-label="ویرایش معامله"
                          className="p-2 rounded text-[#66625A] hover:bg-[#ECE9E2] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === d.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(d.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-white bg-[#B91C1C] rounded cursor-pointer"
                          >
                            تأیید حذف
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(d.id)}
                            aria-label="حذف معامله"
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
        نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(deals.length)} معامله
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setActiveInquiryDraft(null);
        }}
        wide
        title={editingId ? `ویرایش معامله ${form.dealCode}` : 'ثبت معامله و تعهد مالی جدید'}
        subtitle={
          isSettledLocked
            ? 'این معامله تسویه کامل شده است و برای حفظ دقت دفاتر مالی فقط یادداشت قابل ویرایش است.'
            : 'سود نهایی، مانده مطالبات و بدهی تأمین‌کننده به‌صورت لحظه‌ای محاسبه می‌شوند.'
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
              form="deal-form"
              disabled={saving}
              className="rounded-md bg-[#1F4E46] px-5 py-2 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'ثبت معامله'}
            </button>
          </>
        }
      >
        <form id="deal-form" onSubmit={handleSubmit} className="space-y-4">
          {!isSettledLocked && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="کد معامله" required>
                  <TextInput
                    value={form.dealCode}
                    onChange={(dealCode) => setForm({ ...form, dealCode })}
                    dir="ltr"
                    maxLength={LIMITS.dealCode}
                    required
                    className="font-mono text-left"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="عنوان معامله" required>
                    <TextInput
                      value={form.title}
                      onChange={(title) => setForm({ ...form, title })}
                      placeholder="مثال: اسلب تراورتن عباس‌آباد — پروژه الهیه"
                      maxLength={LIMITS.title}
                      required
                    />
                  </Field>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="خریدار">
                  <select
                    value={form.buyerId}
                    onChange={(e) => {
                      const b = buyers.find((x) => x.id === e.target.value);
                      setForm({ ...form, buyerId: e.target.value, buyerName: b ? b.companyName : form.buyerName });
                    }}
                    className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19]"
                  >
                    <option value="">انتخاب خریدار...</option>
                    {buyers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.companyName}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="تأمین‌کننده">
                  <select
                    value={form.supplierId}
                    onChange={(e) => {
                      const s = suppliers.find((x) => x.id === e.target.value);
                      setForm({ ...form, supplierId: e.target.value, supplierName: s ? s.companyName : form.supplierName });
                    }}
                    className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19]"
                  >
                    <option value="">انتخاب تأمین‌کننده...</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.companyName}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="متراژ / مقدار">
                  <NumberInput
                    value={form.volumeSqm}
                    onChange={(volumeSqm) => setForm({ ...form, volumeSqm })}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <MoneyInput
                  label="مبلغ خرید کل (تومان)"
                  value={form.purchaseAmount}
                  onChange={(purchaseAmount) => setForm({ ...form, purchaseAmount })}
                />
                <MoneyInput
                  label="مبلغ فروش کل (تومان)"
                  value={form.saleAmount}
                  onChange={(saleAmount) => setForm({ ...form, saleAmount })}
                />
                <MoneyInput
                  label="هزینه‌ها (حمل، ساب، بارگیری)"
                  value={form.expenses}
                  onChange={(expenses) => setForm({ ...form, expenses })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <MoneyInput
                  label="مبلغ دریافتی از خریدار (تومان)"
                  value={form.receivedAmount}
                  onChange={(receivedAmount) => setForm({ ...form, receivedAmount })}
                />
                <MoneyInput
                  label="پرداختی به تأمین‌کننده (تومان)"
                  value={form.paidToSupplier}
                  onChange={(paidToSupplier) => setForm({ ...form, paidToSupplier })}
                />
              </div>

              {/* Live calculated breakdown */}
              <div className="grid grid-cols-3 gap-px bg-[#E5E3DD] border border-[#E5E3DD] text-xs">
                <div className="bg-[#F7F6F3] p-3">
                  <div className="text-[#66625A]">سود نهایی</div>
                  <div className={`mt-1 font-semibold tabular-nums ${previewMetrics.netProfit >= 0 ? 'text-[#1F4E46]' : 'text-[#B91C1C]'}`}>
                    {formatToman(previewMetrics.netProfit)}
                  </div>
                </div>
                <div className="bg-[#F7F6F3] p-3">
                  <div className="text-[#66625A]">مانده مطالبات</div>
                  <div className="mt-1 font-semibold tabular-nums text-[#1C1B19]">
                    {formatToman(previewMetrics.receivableBalance)}
                  </div>
                </div>
                <div className="bg-[#F7F6F3] p-3">
                  <div className="text-[#66625A]">بدهی تأمین‌کننده</div>
                  <div className="mt-1 font-semibold tabular-nums text-[#B45309]">
                    {formatToman(previewMetrics.supplierDebt)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="شماره چک / صیادی">
                  <TextInput
                    value={form.checkNumber}
                    onChange={(checkNumber) => setForm({ ...form, checkNumber })}
                    dir="ltr"
                    placeholder="SAY-..."
                    maxLength={LIMITS.checkNumber}
                    className="font-mono text-left"
                  />
                </Field>
                <DateField
                  label="تاریخ چک"
                  value={form.checkDate}
                  onChange={(checkDate) => setForm({ ...form, checkDate })}
                />
                <DateField
                  label="تاریخ سررسید"
                  value={form.dueDate}
                  onChange={(dueDate) => setForm({ ...form, dueDate })}
                />
              </div>

              <Field label="وضعیت تسویه">
                <SelectInput<SettlementStatus>
                  value={form.settlementStatus}
                  onChange={(settlementStatus) => setForm({ ...form, settlementStatus })}
                  options={(Object.keys(SETTLEMENT_STATUS_LABELS) as SettlementStatus[]).map((k) => ({
                    value: k,
                    label: SETTLEMENT_STATUS_LABELS[k],
                  }))}
                />
              </Field>
            </>
          )}

          <Field label="یادداشت‌های مالی و اسناد تحویل">
            <TextArea
              value={form.notes}
              onChange={(notes) => setForm({ ...form, notes })}
              rows={3}
              maxLength={LIMITS.notes}
            />
          </Field>

          {onCreateReminder && (
            <InlineReminderSection
              draft={reminderDraft}
              onChange={setReminderDraft}
              defaultTitlePlaceholder={`یادآور سررسید معامله ${form.dealCode || ''}`}
            />
          )}
        </form>
      </Drawer>
    </div>
  );
}
