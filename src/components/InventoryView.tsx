import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, FileSpreadsheet, ImagePlus, Layers, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  CustomReminder,
  FINISH_LABELS,
  INVENTORY_STATUS_LABELS,
  InventoryItem,
  InventoryStatus,
  LIMITS,
  PRODUCT_FORM_LABELS,
  ProductForm,
  SORT_GRADE_LABELS,
  STONE_CATEGORY_LABELS,
  SortGrade,
  StoneCategory,
  StoneFinish,
  Supplier,
} from '../types/crm';
import { daysDiffFromToday, formatJalali, formatJalaliDateTime, formatNumberFa, formatToman, getTodayIso, toPersianDigits } from '../lib/jalali';
import { exportSingleTable } from '../lib/excel';
import { compressProductImage } from '../lib/imageUtils';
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

const SWATCH_MAP: Partial<Record<StoneCategory, string>> = {
  travertine: '/src/assets/images/swatch_travertine_1798129005341.jpg',
  marble: '/src/assets/images/swatch_marble_1798129005139.jpg',
  crystal: '/src/assets/images/swatch_crystal_1798129005620.jpg',
};

interface InventoryViewProps {
  items: InventoryItem[];
  suppliers: Supplier[];
  loading: boolean;
  onSave: (id: string | null, data: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string | null | void>;
  onConfirmToday: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreateReminder?: (data: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToast?: (kind: 'success' | 'error', text: string) => void;
}

const BLANK: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
  stoneName: '',
  stoneCategory: 'travertine',
  supplierId: '',
  supplierName: '',
  quarryOrigin: '',
  productForm: 'slab',
  finish: 'honed',
  dimensions: '280×170',
  thicknessMm: 20,
  sortGrade: 'super',
  quantity: 0,
  areaSqm: 0,
  appearanceNotes: '',
  bundleCode: '',
  location: '',
  unitPrice: 0,
  stockConfirmedDate: getTodayIso(),
  status: 'available',
  imageDataUrl: '',
};

function StoneSwatch({
  category,
  name,
  imageDataUrl,
  onZoom,
}: {
  category: StoneCategory;
  name: string;
  imageDataUrl?: string;
  onZoom?: (src: string, title: string) => void;
}) {
  const [failed, setFailed] = useState(false);
  const src = imageDataUrl || SWATCH_MAP[category];
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (src && !failed) {
    return (
      <button
        type="button"
        onClick={() => onZoom?.(src, name)}
        title="مشاهده بزرگ تصویر"
        className="shrink-0 cursor-pointer group"
      >
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-11 w-11 rounded object-cover border border-[#E5E3DD] group-hover:border-[#1F4E46] transition-colors"
        />
      </button>
    );
  }
  const tone = category === 'granite' ? 'bg-[#3C3B38] text-white' : category === 'onyx' ? 'bg-[#DCD6C8] text-[#1C1B19]' : 'bg-[#ECE9E2] text-[#66625A]';
  return (
    <div className={`h-11 w-11 rounded border border-[#E5E3DD] shrink-0 flex items-center justify-center ${tone}`}>
      <Layers className="h-4 w-4 opacity-75" />
    </div>
  );
}

export function InventoryView({
  items,
  suppliers,
  loading,
  onSave,
  onConfirmToday,
  onDelete,
  onCreateReminder,
  onToast,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | StoneCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | InventoryStatus>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(BLANK);
  const [reminderDraft, setReminderDraft] = useState<InlineReminderDraft>(createEmptyInlineReminder);
  const [compressingImage, setCompressingImage] = useState(false);
  const [zoomed, setZoomed] = useState<{ src: string; title: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomed(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.stoneCategory !== categoryFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.stoneName.toLowerCase().includes(q) ||
        item.quarryOrigin.toLowerCase().includes(q) ||
        item.bundleCode.toLowerCase().includes(q) ||
        item.supplierName.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, statusFilter]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...BLANK, stockConfirmedDate: getTodayIso(), imageDataUrl: '' });
    setReminderDraft(createEmptyInlineReminder(getTodayIso()));
    setDrawerOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setForm({
      stoneName: item.stoneName,
      stoneCategory: item.stoneCategory,
      supplierId: item.supplierId,
      supplierName: item.supplierName,
      quarryOrigin: item.quarryOrigin,
      productForm: item.productForm,
      finish: item.finish,
      dimensions: item.dimensions,
      thicknessMm: item.thicknessMm,
      sortGrade: item.sortGrade,
      quantity: item.quantity,
      areaSqm: item.areaSqm,
      appearanceNotes: item.appearanceNotes,
      bundleCode: item.bundleCode,
      location: item.location,
      unitPrice: item.unitPrice,
      stockConfirmedDate: item.stockConfirmedDate,
      status: item.status,
      imageDataUrl: item.imageDataUrl || '',
    });
    setReminderDraft(createEmptyInlineReminder(item.stockConfirmedDate || getTodayIso()));
    setDrawerOpen(true);
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingImage(true);
    try {
      const dataUrl = await compressProductImage(file);
      setForm((prev) => ({ ...prev, imageDataUrl: dataUrl }));
      onToast?.('success', 'عکس محصول فشرده و آماده ذخیره شد.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'پردازش عکس انجام نشد.';
      onToast?.('error', msg);
    } finally {
      setCompressingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const handleSupplierPick = (supplierId: string) => {
    const sup = suppliers.find((s) => s.id === supplierId);
    setForm({
      ...form,
      supplierId,
      supplierName: sup ? sup.companyName : form.supplierName,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.stoneName.trim()) return;
    setSaving(true);
    try {
      const savedId = await onSave(editingId, form);
      if (reminderDraft.enabled && onCreateReminder) {
        await onCreateReminder({
          title: reminderDraft.title.trim() || `تأیید و پیگیری موجودی ${form.stoneName}`,
          notes: reminderDraft.notes.trim(),
          targetType: 'inventory',
          targetId: editingId || savedId || '',
          targetLabel: form.stoneName,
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
              placeholder="جستجوی نام سنگ، معدن، شماره پالت یا انبار..."
              className="w-full rounded-md border border-[#E5E3DD] bg-white pr-9 pl-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | StoneCategory)}
            className="rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#1C1B19] cursor-pointer"
          >
            <option value="all">همه دسته‌ها</option>
            {(Object.keys(STONE_CATEGORY_LABELS) as StoneCategory[]).map((k) => (
              <option key={k} value={k}>
                {STONE_CATEGORY_LABELS[k]}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
            {(
              [
                ['all', 'همه'],
                ['available', 'موجود'],
                ['reserved', 'رزرو'],
                ['soldout', 'ناموجود'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === val ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A] hover:text-[#1C1B19]'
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
            onClick={() => exportSingleTable('inventory', { inventory: items })}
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
            کالای جدید
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? 'موجودی سنگی ثبت نشده است' : 'محصولی با این فیلتر یافت نشد'}
          description="مشخصات دقیق معدن، فرآوری، ابعاد، ضخامت، سورت، شماره بسته/پالت و تاریخ تأیید موجودی را برای فروش مطمئن‌تر ثبت کنید."
          actionLabel={items.length === 0 ? 'ثبت اولین موجودی سنگ' : undefined}
          onAction={items.length === 0 ? openNew : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F7F6F3] border-b border-[#E5E3DD] text-xs text-[#66625A]">
              <tr>
                <th className="text-right font-medium px-4 py-3 whitespace-nowrap">سنگ / معدن</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">نوع و فرآوری</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">ابعاد / ضخامت / سورت</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">تعداد و متراژ</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">بسته / محل نگهداری</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">قیمت / تأیید موجودی</th>
                <th className="text-right font-medium px-3 py-3 whitespace-nowrap">وضعیت</th>
                <th className="text-left font-medium px-4 py-3 whitespace-nowrap">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DD]">
              {filtered.map((item) => {
                const diff = daysDiffFromToday(item.stockConfirmedDate);
                const stale = item.status !== 'soldout' && (diff === null || diff <= -14);
                return (
                  <tr key={item.id} className="hover:bg-[#F7F6F3]/60 transition-colors">
                    <td className="px-4 py-3 align-top">
                      <div className="flex items-start gap-3">
                        <StoneSwatch
                          category={item.stoneCategory}
                          name={item.stoneName}
                          imageDataUrl={item.imageDataUrl}
                          onZoom={(src, title) => setZoomed({ src, title })}
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-[#1C1B19]">{item.stoneName}</div>
                          <div className="mt-0.5 text-xs text-[#66625A]">
                            {item.quarryOrigin || '—'} · {item.supplierName || '—'}
                          </div>
                          {item.createdAt && (
                            <div className="mt-1 text-[10px] text-[#9A958B] tabular-nums whitespace-nowrap">
                              ثبت: {formatJalaliDateTime(item.createdAt)}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-xs text-[#1C1B19]">
                        {PRODUCT_FORM_LABELS[item.productForm]} {STONE_CATEGORY_LABELS[item.stoneCategory]}
                      </div>
                      <div className="mt-0.5 text-xs text-[#66625A]">{FINISH_LABELS[item.finish]}</div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-xs font-mono tabular-nums text-[#1C1B19]" dir="ltr">
                        {item.dimensions || '—'} · {item.thicknessMm}mm
                      </div>
                      <div className="mt-0.5 text-xs text-[#66625A]">سورت {SORT_GRADE_LABELS[item.sortGrade]}</div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap tabular-nums">
                      <div className="text-xs font-medium text-[#1C1B19]">
                        {formatNumberFa(item.areaSqm, 1)} مترمربع
                      </div>
                      <div className="mt-0.5 text-xs text-[#66625A]">
                        {formatNumberFa(item.quantity)} عدد / برگ
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top max-w-[190px]">
                      <div className="text-xs font-mono text-[#1C1B19]" dir="ltr">
                        {item.bundleCode || '—'}
                      </div>
                      <div className="mt-0.5 text-xs text-[#66625A] truncate">{item.location || '—'}</div>
                    </td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <div className="text-xs font-medium tabular-nums text-[#1C1B19]">
                        {formatToman(item.unitPrice)}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="text-[11px] text-[#66625A] tabular-nums">
                          تأیید: {formatJalali(item.stockConfirmedDate)}
                        </span>
                        {stale && (
                          <button
                            type="button"
                            onClick={() => onConfirmToday(item.id)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#B45309] hover:text-[#1F4E46] cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                            به‌روزرسانی
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <StatusText tone={item.status === 'available' ? 'success' : item.status === 'reserved' ? 'warning' : 'neutral'}>
                        {INVENTORY_STATUS_LABELS[item.status]}
                      </StatusText>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label="ویرایش محصول"
                          className="p-2 rounded text-[#66625A] hover:bg-[#ECE9E2] hover:text-[#1C1B19] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === item.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(item.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-white bg-[#B91C1C] rounded cursor-pointer"
                          >
                            تأیید حذف
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label="حذف محصول"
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
        نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(items.length)} قلم موجودی
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        wide
        title={editingId ? 'ویرایش موجودی محصول' : 'ثبت موجودی سنگ جدید'}
        subtitle="تمام مشخصات فنی، شماره بسته/پالت، معدن و تاریخ تأیید موجودی"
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
              form="inventory-form"
              disabled={saving}
              className="rounded-md bg-[#1F4E46] px-5 py-2 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'ثبت موجودی'}
            </button>
          </>
        }
      >
        <form id="inventory-form" onSubmit={handleSubmit} className="space-y-4">
          {/* Product photo upload / camera / default icon preview */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 border border-[#E5E3DD] bg-[#F7F6F3] p-3.5 rounded-md">
            <div className="h-20 w-20 rounded border border-[#E5E3DD] bg-white overflow-hidden shrink-0 flex items-center justify-center">
              {form.imageDataUrl ? (
                <img src={form.imageDataUrl} alt="تصویر محصول" className="h-full w-full object-cover" />
              ) : SWATCH_MAP[form.stoneCategory] ? (
                <img src={SWATCH_MAP[form.stoneCategory]} alt="نمایه پیش‌فرض سنگ" className="h-full w-full object-cover opacity-80" />
              ) : (
                <Layers className="h-7 w-7 text-[#9A958B]" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div className="text-xs font-semibold text-[#1C1B19]">تصویر محصول (اختیاری)</div>
              <p className="text-[11px] text-[#66625A] leading-relaxed">
                عکس واقعی پالت یا اسلب را انتخاب کنید تا فشرده شده و کنار مشخصات محصول ذخیره شود؛ در صورت انتخاب نکردن، نمایه پیش‌فرض دسته سنگ نمایش داده می‌شود.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded border border-[#1F4E46] bg-white px-3 py-1.5 text-xs font-medium text-[#1F4E46] hover:bg-[#1F4E46] hover:text-white cursor-pointer">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {compressingImage ? 'در حال فشرده‌سازی...' : 'انتخاب از گالری / فایل'}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImagePick}
                    className="hidden"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 rounded border border-[#E5E3DD] bg-white px-3 py-1.5 text-xs text-[#1C1B19] hover:bg-[#ECE9E2] cursor-pointer">
                  <Camera className="h-3.5 w-3.5 text-[#1F4E46]" />
                  دوربین
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImagePick}
                    className="hidden"
                  />
                </label>
                {form.imageDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, imageDataUrl: '' })}
                    className="rounded border border-[#E5E3DD] bg-white px-2.5 py-1.5 text-xs text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    حذف عکس
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نام سنگ" required>
              <TextInput
                value={form.stoneName}
                onChange={(stoneName) => setForm({ ...form, stoneName })}
                placeholder="مثال: تراورتن عباس‌آباد موج‌دار سفید"
                maxLength={LIMITS.stoneName}
                required
              />
            </Field>
            <Field label="دسته‌بندی سنگ">
              <SelectInput<StoneCategory>
                value={form.stoneCategory}
                onChange={(stoneCategory) => setForm({ ...form, stoneCategory })}
                options={(Object.keys(STONE_CATEGORY_LABELS) as StoneCategory[]).map((k) => ({
                  value: k,
                  label: STONE_CATEGORY_LABELS[k],
                }))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="تأمین‌کننده مرتبط">
              <select
                value={form.supplierId}
                onChange={(e) => handleSupplierPick(e.target.value)}
                className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19] cursor-pointer"
              >
                <option value="">انتخاب یا ورود دستی...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.companyName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="معدن یا مبدأ اعلام‌شده">
              <TextInput
                value={form.quarryOrigin}
                onChange={(quarryOrigin) => setForm({ ...form, quarryOrigin })}
                placeholder="مثال: محلات — عباس‌آباد"
                maxLength={LIMITS.quarryOrigin}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="نوع محصول">
              <SelectInput<ProductForm>
                value={form.productForm}
                onChange={(productForm) => setForm({ ...form, productForm })}
                options={(Object.keys(PRODUCT_FORM_LABELS) as ProductForm[]).map((k) => ({
                  value: k,
                  label: PRODUCT_FORM_LABELS[k],
                }))}
              />
            </Field>
            <Field label="نوع فرآوری">
              <SelectInput<StoneFinish>
                value={form.finish}
                onChange={(finish) => setForm({ ...form, finish })}
                options={(Object.keys(FINISH_LABELS) as StoneFinish[]).map((k) => ({
                  value: k,
                  label: FINISH_LABELS[k],
                }))}
              />
            </Field>
            <Field label="سورت">
              <SelectInput<SortGrade>
                value={form.sortGrade}
                onChange={(sortGrade) => setForm({ ...form, sortGrade })}
                options={(Object.keys(SORT_GRADE_LABELS) as SortGrade[]).map((k) => ({
                  value: k,
                  label: SORT_GRADE_LABELS[k],
                }))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Field label="ابعاد (سانتی‌متر)">
              <TextInput
                value={form.dimensions}
                onChange={(dimensions) => setForm({ ...form, dimensions })}
                dir="ltr"
                placeholder="280×170"
                maxLength={LIMITS.dimensions}
                className="font-mono text-left"
              />
            </Field>
            <Field label="ضخامت (mm)">
              <NumberInput
                value={form.thicknessMm}
                onChange={(thicknessMm) => setForm({ ...form, thicknessMm })}
              />
            </Field>
            <Field label="تعداد (برگ/عدد)">
              <NumberInput
                value={form.quantity}
                onChange={(quantity) => setForm({ ...form, quantity })}
              />
            </Field>
            <Field label="متراژ (مترمربع)">
              <NumberInput
                value={form.areaSqm}
                onChange={(areaSqm) => setForm({ ...form, areaSqm })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="شماره بسته یا پالت">
              <TextInput
                value={form.bundleCode}
                onChange={(bundleCode) => setForm({ ...form, bundleCode })}
                dir="ltr"
                placeholder="AB-403-12"
                maxLength={LIMITS.bundleCode}
                className="font-mono text-left"
              />
            </Field>
            <Field label="محل نگهداری (انبار/سنگبری)">
              <TextInput
                value={form.location}
                onChange={(location) => setForm({ ...form, location })}
                maxLength={LIMITS.location}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MoneyInput
              label="قیمت واحد (تومان)"
              value={form.unitPrice}
              onChange={(unitPrice) => setForm({ ...form, unitPrice })}
            />
            <DateField
              label="تاریخ تأیید موجودی"
              value={form.stockConfirmedDate}
              onChange={(stockConfirmedDate) => setForm({ ...form, stockConfirmedDate })}
            />
            <Field label="وضعیت">
              <SelectInput<InventoryStatus>
                value={form.status}
                onChange={(status) => setForm({ ...form, status })}
                options={(Object.keys(INVENTORY_STATUS_LABELS) as InventoryStatus[]).map((k) => ({
                  value: k,
                  label: INVENTORY_STATUS_LABELS[k],
                }))}
              />
            </Field>
          </div>

          <Field label="مشخصات ظاهری (رنگ، رگه، ساب، کیفیت لبه‌ها)">
            <TextArea
              value={form.appearanceNotes}
              onChange={(appearanceNotes) => setForm({ ...form, appearanceNotes })}
              rows={2}
              maxLength={LIMITS.appearanceNotes}
            />
          </Field>

          {onCreateReminder && (
            <InlineReminderSection
              draft={reminderDraft}
              onChange={setReminderDraft}
              defaultTitlePlaceholder={`یادآور تأیید موجودی ${form.stoneName || 'سنگ'}`}
            />
          )}
        </form>
      </Drawer>

      {zoomed && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#1C1B19]/80 backdrop-blur-sm"
          onClick={() => setZoomed(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white border border-[#E5E3DD] overflow-hidden shadow-2xl animate-fade-in"
          >
            <div className="px-4 py-3 border-b border-[#E5E3DD] flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#1C1B19] truncate">{zoomed.title}</span>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                aria-label="بستن تصویر"
                className="p-1 text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-[#121210] flex items-center justify-center max-h-[70vh]">
              <img src={zoomed.src} alt={zoomed.title} className="max-h-[70vh] w-auto object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
