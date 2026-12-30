import { useMemo, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Check } from 'lucide-react';
import {
  CustomReminder,
  LIMITS,
  PRODUCT_OPTIONS,
  SALE_TERMS_LABELS,
  STONE_TYPE_OPTIONS,
  SaleTerms,
  Supplier,
  TRUST_LEVEL_LABELS,
  TrustLevel,
} from '../types/crm';
import { daysDiffFromToday, formatJalali, formatJalaliDateTime, getTodayIso, toLatinDigits, toPersianDigits } from '../lib/jalali';
import { exportSingleTable } from '../lib/excel';
import { Drawer } from './Drawer';
import { createEmptyInlineReminder, InlineReminderDraft, InlineReminderSection } from './InlineReminderSection';
import {
  DateField,
  EmptyState,
  Field,
  MultiToggleGroup,
  SelectInput,
  StatusText,
  TableSkeleton,
  TextArea,
  TextInput,
} from './FormFields';

interface SuppliersViewProps {
  suppliers: Supplier[];
  loading: boolean;
  onSave: (id: string | null, data: Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string | null | void>;
  onMarkQueriedToday: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreateReminder?: (data: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const BLANK: Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
  companyName: '',
  contactPerson: '',
  phone: '',
  city: '',
  products: ['اسلب'],
  stoneTypes: ['تراورتن'],
  saleTerms: 'mixed',
  trustLevel: 'good',
  inventorySummary: '',
  lastInquiryDate: getTodayIso(),
  notes: '',
};

export function SuppliersView({
  suppliers,
  loading,
  onSave,
  onMarkQueriedToday,
  onDelete,
  onCreateReminder,
}: SuppliersViewProps) {
  const [search, setSearch] = useState('');
  const [termsFilter, setTermsFilter] = useState<'all' | SaleTerms>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(BLANK);
  const [reminderDraft, setReminderDraft] = useState<InlineReminderDraft>(createEmptyInlineReminder);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (termsFilter !== 'all' && s.saleTerms !== termsFilter) return false;
      if (!q) return true;
      return (
        s.companyName.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.stoneTypes.join(' ').toLowerCase().includes(q) ||
        s.inventorySummary.toLowerCase().includes(q)
      );
    });
  }, [suppliers, search, termsFilter]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...BLANK, lastInquiryDate: getTodayIso() });
    setReminderDraft(createEmptyInlineReminder(getTodayIso()));
    setDrawerOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditingId(s.id);
    setForm({
      companyName: s.companyName,
      contactPerson: s.contactPerson,
      phone: s.phone,
      city: s.city,
      products: s.products,
      stoneTypes: s.stoneTypes,
      saleTerms: s.saleTerms,
      trustLevel: s.trustLevel,
      inventorySummary: s.inventorySummary,
      lastInquiryDate: s.lastInquiryDate,
      notes: s.notes,
    });
    setReminderDraft(createEmptyInlineReminder(getTodayIso()));
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim()) return;
    setSaving(true);
    try {
      const savedId = await onSave(editingId, form);
      if (reminderDraft.enabled && onCreateReminder) {
        await onCreateReminder({
          title: reminderDraft.title.trim() || `استعلام از ${form.companyName}`,
          notes: reminderDraft.notes.trim(),
          targetType: 'supplier',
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
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-[#66625A] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام سنگ‌بری، مسئول، شهر یا نوع سنگ..."
              className="w-full rounded-md border border-[#E5E3DD] bg-white pr-9 pl-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
            {(
              [
                ['all', 'همه'],
                ['cash', 'نقدی'],
                ['check', 'چکی'],
                ['consignment', 'امانی'],
                ['mixed', 'ترکیبی'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTermsFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  termsFilter === val ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A] hover:text-[#1C1B19]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSingleTable('suppliers', { suppliers })}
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
            تأمین‌کننده جدید
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={suppliers.length === 0 ? 'هنوز تأمین‌کننده‌ای ثبت نشده است' : 'موردی با این فیلتر پیدا نشد'}
          description={
            suppliers.length === 0
              ? 'اطلاعات سنگبری‌ها، معادن و انبارهای طرف همکاری خود را ثبت کنید تا تاریخچه استعلام و شرایط فروش آن‌ها همیشه در دسترس باشد.'
              : 'عبارت جستجو یا فیلتر شرایط فروش را تغییر دهید.'
          }
          actionLabel={suppliers.length === 0 ? 'ثبت اولین تأمین‌کننده' : undefined}
          onAction={suppliers.length === 0 ? openNew : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F7F6F3] border-b border-[#E5E3DD] text-xs text-[#66625A]">
              <tr>
                <th className="text-right font-medium px-4 py-3 whitespace-nowrap">نام مجموعه</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">مسئول / تماس</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">محصولات و نوع سنگ</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">شرایط فروش</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">اعتبارسنجی</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">موجودی تأییدشده</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">آخرین استعلام</th>
                <th className="text-left font-medium px-4 py-3 whitespace-nowrap">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DD]">
              {filtered.map((s) => {
                const diff = daysDiffFromToday(s.lastInquiryDate);
                const isStale = diff === null || diff <= -21;
                return (
                  <tr key={s.id} className="hover:bg-[#F7F6F3]/60 transition-colors">
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-[#1C1B19]">{s.companyName}</div>
                      <div className="mt-0.5 text-xs text-[#66625A]">{s.city || '—'}</div>
                      {s.createdAt && (
                        <div className="mt-1 text-[10px] text-[#9A958B] tabular-nums whitespace-nowrap">
                          ثبت: {formatJalaliDateTime(s.createdAt)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-[#1C1B19] text-xs">{s.contactPerson || '—'}</div>
                      {s.phone ? (
                        <a
                          href={`tel:${toLatinDigits(s.phone).replace(/[^\d+]/g, '')}`}
                          className="mt-0.5 block text-xs font-mono text-[#1F4E46] hover:underline tabular-nums"
                          dir="ltr"
                        >
                          {s.phone}
                        </a>
                      ) : (
                        <div className="mt-0.5 text-xs text-[#66625A]">—</div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top max-w-[210px]">
                      <div className="text-xs text-[#1C1B19]">{s.stoneTypes.join('، ') || '—'}</div>
                      <div className="mt-0.5 text-xs text-[#66625A]">{s.products.join(' · ') || '—'}</div>
                    </td>
                    <td className="px-3 py-3 align-top text-xs text-[#1C1B19] whitespace-nowrap">
                      {SALE_TERMS_LABELS[s.saleTerms]}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <StatusText tone={s.trustLevel === 'excellent' ? 'success' : s.trustLevel === 'good' ? 'accent' : s.trustLevel === 'fair' ? 'warning' : 'neutral'}>
                        {TRUST_LEVEL_LABELS[s.trustLevel]}
                      </StatusText>
                    </td>
                    <td className="px-3 py-3 align-top text-xs text-[#66625A] max-w-[220px]">
                      <div className="line-clamp-2 leading-relaxed">{s.inventorySummary || '—'}</div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-xs text-[#1C1B19] tabular-nums">{formatJalali(s.lastInquiryDate)}</div>
                      {isStale && (
                        <button
                          type="button"
                          onClick={() => onMarkQueriedToday(s.id)}
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#B45309] hover:text-[#1F4E46] cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          ثبت استعلام امروز
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          aria-label="ویرایش تأمین‌کننده"
                          className="p-2 rounded text-[#66625A] hover:bg-[#ECE9E2] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === s.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(s.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-white bg-[#B91C1C] rounded cursor-pointer"
                          >
                            تأیید حذف
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(s.id)}
                            aria-label="حذف تأمین‌کننده"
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
        نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(suppliers.length)} تأمین‌کننده
      </div>

      {/* Add / Edit Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'ویرایش اطلاعات تأمین‌کننده' : 'ثبت تأمین‌کننده جدید'}
        subtitle="مشخصات سنگبری یا انبار، شرایط فروش و وضعیت اعتبارسنجی"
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
              form="supplier-form"
              disabled={saving}
              className="rounded-md bg-[#1F4E46] px-5 py-2 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'ثبت تأمین‌کننده'}
            </button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleSubmit} className="space-y-4">
          <Field label="نام مجموعه (سنگبری یا انبار)" required>
            <TextInput
              value={form.companyName}
              onChange={(v) => setForm({ ...form, companyName: v })}
              placeholder="مثال: گروه سنگبری آذرخش محلات"
              maxLength={LIMITS.companyName}
              required
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="شخص مسئول (مدیر فروش یا مالک)">
              <TextInput
                value={form.contactPerson}
                onChange={(v) => setForm({ ...form, contactPerson: v })}
                maxLength={LIMITS.contactPerson}
              />
            </Field>
            <Field label="شماره تماس">
              <TextInput
                value={form.phone}
                onChange={(v) => setForm({ ...form, phone: v })}
                dir="ltr"
                placeholder="0912..."
                maxLength={LIMITS.phone}
                className="font-mono text-left"
              />
            </Field>
          </div>

          <Field label="شهر / منطقه صنعتی">
            <TextInput
              value={form.city}
              onChange={(v) => setForm({ ...form, city: v })}
              placeholder="مثال: اصفهان — محمودآباد"
              maxLength={LIMITS.city}
            />
          </Field>

          <Field label="محصولات عرضه‌شده">
            <MultiToggleGroup
              options={PRODUCT_OPTIONS}
              selected={form.products}
              onChange={(products) => setForm({ ...form, products })}
            />
          </Field>

          <Field label="نوع سنگ‌ها">
            <MultiToggleGroup
              options={STONE_TYPE_OPTIONS}
              selected={form.stoneTypes}
              onChange={(stoneTypes) => setForm({ ...form, stoneTypes })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="شرایط فروش">
              <SelectInput<SaleTerms>
                value={form.saleTerms}
                onChange={(saleTerms) => setForm({ ...form, saleTerms })}
                options={(Object.keys(SALE_TERMS_LABELS) as SaleTerms[]).map((k) => ({
                  value: k,
                  label: SALE_TERMS_LABELS[k],
                }))}
              />
            </Field>
            <Field label="اعتبارسنجی و میزان اعتماد">
              <SelectInput<TrustLevel>
                value={form.trustLevel}
                onChange={(trustLevel) => setForm({ ...form, trustLevel })}
                options={(Object.keys(TRUST_LEVEL_LABELS) as TrustLevel[]).map((k) => ({
                  value: k,
                  label: TRUST_LEVEL_LABELS[k],
                }))}
              />
            </Field>
          </div>

          <DateField
            label="تاریخ آخرین استعلام"
            value={form.lastInquiryDate}
            onChange={(lastInquiryDate) => setForm({ ...form, lastInquiryDate })}
          />

          <Field label="خلاصه موجودی تأییدشده">
            <TextArea
              value={form.inventorySummary}
              onChange={(inventorySummary) => setForm({ ...form, inventorySummary })}
              placeholder="تراورتن عباس‌آباد، متراژ و سورت‌های آماده تحویل..."
              maxLength={LIMITS.inventorySummary}
              rows={2}
            />
          </Field>

          <Field label="توضیحات و شرایط خاص همکاری">
            <TextArea
              value={form.notes}
              onChange={(notes) => setForm({ ...form, notes })}
              placeholder="بسته‌بندی، نحوه بارگیری، شرایط چک و تخفیف..."
              maxLength={LIMITS.notes}
              rows={3}
            />
          </Field>

          {onCreateReminder && (
            <InlineReminderSection
              draft={reminderDraft}
              onChange={setReminderDraft}
              defaultTitlePlaceholder={`یادآور استعلام از ${form.companyName || 'تأمین‌کننده'}`}
            />
          )}
        </form>
      </Drawer>
    </div>
  );
}
