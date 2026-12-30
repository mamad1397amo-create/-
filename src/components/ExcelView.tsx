import { useState, useRef } from 'react';
import { Download, Upload, FileSpreadsheet, Check } from 'lucide-react';
import { Buyer, Deal, Inquiry, InventoryItem, LIMITS, Supplier } from '../types/crm';
import { exportFullWorkbook, exportSingleTable, parseExcelFile } from '../lib/excel';
import { clampNum, getTodayIso, toPersianDigits } from '../lib/jalali';

interface ExcelViewProps {
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
  onImportSuppliers: (rows: Array<Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onImportBuyers: (rows: Array<Omit<Buyer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onToast: (kind: 'success' | 'error', text: string) => void;
}

export function ExcelView({
  suppliers,
  buyers,
  inventory,
  inquiries,
  deals,
  onImportSuppliers,
  onImportBuyers,
  onToast,
}: ExcelViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<{
    sheetNames: string[];
    rowsBySheet: Record<string, Record<string, string>[]>;
  } | null>(null);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [targetTable, setTargetTable] = useState<'suppliers' | 'buyers'>('suppliers');
  const [importing, setImporting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await parseExcelFile(file);
      if (result.sheetNames.length === 0) {
        onToast('error', 'فایل اکسل خالی است.');
        return;
      }
      setParsed(result);
      setSelectedSheet(result.sheetNames[0]);
      onToast('success', `فایل با ${toPersianDigits(result.sheetNames.length)} برگ خوانده شد.`);
    } catch (err) {
      const msg = err instanceof Error && err.message.includes('مگابایت')
        ? err.message
        : 'خواندن فایل اکسل ناموفق بود. از فرمت xlsx یا csv استفاده کنید.';
      onToast('error', msg);
    }
  };

  const previewRows = parsed && selectedSheet ? parsed.rowsBySheet[selectedSheet] || [] : [];
  const previewCols = previewRows.length > 0 ? Object.keys(previewRows[0]).slice(0, 6) : [];

  const handleConfirmImport = async () => {
    if (previewRows.length === 0) return;
    setImporting(true);
    try {
      const limited = previewRows.slice(0, 50);
      if (targetTable === 'suppliers') {
        const mapped = limited
          .map((row) => ({
            companyName: (row['نام مجموعه'] || row['companyName'] || row['نام'] || '').trim(),
            contactPerson: (row['شخص مسئول'] || row['contactPerson'] || '').trim(),
            phone: (row['شماره تماس'] || row['تلفن'] || row['phone'] || '').trim(),
            city: (row['شهر / منطقه'] || row['شهر'] || row['city'] || '').trim(),
            products: (row['محصولات'] || '').split(/[،,]/).map((s) => s.trim()).filter(Boolean).slice(0, 10),
            stoneTypes: (row['نوع سنگ'] || '').split(/[،,]/).map((s) => s.trim()).filter(Boolean).slice(0, 10),
            saleTerms: 'mixed' as const,
            trustLevel: 'good' as const,
            inventorySummary: (row['موجودی تأییدشده'] || row['موجودی'] || '').trim(),
            lastInquiryDate: getTodayIso(),
            notes: (row['توضیحات'] || '').trim(),
          }))
          .filter((r) => r.companyName.length > 0);

        if (mapped.length === 0) {
          onToast('error', 'ستون «نام مجموعه» یا «نام» در فایل پیدا نشد.');
          return;
        }
        await onImportSuppliers(mapped);
        onToast('success', `${toPersianDigits(mapped.length)} تأمین‌کننده با موفقیت وارد شد.`);
      } else {
        const mapped = limited
          .map((row) => ({
            companyName: (row['نام مجموعه / خریدار'] || row['نام خریدار'] || row['نام'] || row['companyName'] || '').trim(),
            contactPerson: (row['شخص مسئول'] || row['contactPerson'] || '').trim(),
            phone: (row['اطلاعات تماس'] || row['تلفن'] || row['phone'] || '').trim(),
            activityType: 'distributor' as const,
            neededProducts: (row['محصولات موردنیاز'] || row['نیاز'] || '').trim(),
            typicalVolume: (row['مقدار خرید معمول'] || '').trim(),
            priceMin: clampNum(row['حداقل قیمت (تومان)'], 0, LIMITS.maxMoney),
            priceMax: clampNum(row['حداکثر قیمت (تومان)'], 0, LIMITS.maxMoney),
            paymentTerms: 'mixed' as const,
            deliveryLocation: (row['محل تحویل'] || '').trim(),
            transactionHistory: (row['سابقه معاملات'] || '').trim(),
            lastPriceUpdateDate: getTodayIso(),
            notes: (row['یادداشت'] || row['توضیحات'] || '').trim(),
          }))
          .filter((r) => r.companyName.length > 0);

        if (mapped.length === 0) {
          onToast('error', 'ستون «نام مجموعه / خریدار» یا «نام» در فایل پیدا نشد.');
          return;
        }
        await onImportBuyers(mapped);
        onToast('success', `${toPersianDigits(mapped.length)} خریدار با موفقیت وارد شد.`);
      }
      setParsed(null);
      if (fileRef.current) fileRef.current.value = '';
    } finally {
      setImporting(false);
    }
  };

  const singleExports: Array<{
    key: 'suppliers' | 'buyers' | 'inventory' | 'inquiries' | 'deals';
    title: string;
    count: number;
    desc: string;
  }> = [
    { key: 'suppliers', title: 'جدول تأمین‌کنندگان', count: suppliers.length, desc: 'نام مجموعه، مسئول، شرایط فروش، اعتبار و آخرین استعلام' },
    { key: 'buyers', title: 'جدول خریداران', count: buyers.length, desc: 'اطلاعات تماس، نوع فعالیت، محدوده قیمت و تاریخ آپدیت' },
    { key: 'inventory', title: 'جدول موجودی و محصولات', count: inventory.length, desc: 'معدن، ابعاد، سورت، شماره پالت، متراژ و قیمت واحد' },
    { key: 'inquiries', title: 'جدول استعلام‌ها و پیشنهادها', count: inquiries.length, desc: 'خریدار، مقایسه قیمت، قیمت پیشنهادی و پاسخ مشتری' },
    { key: 'deals', title: 'جدول معاملات و مالی', count: deals.length, desc: 'خرید، فروش، هزینه، سود نهایی، چک و مانده مطالبات' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Full 5-sheet workbook export */}
      <section className="bg-white border border-[#E5E3DD] p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <h2 className="text-base font-semibold text-[#1C1B19]">دانلود فایل اکسل کامل (۵ برگ راست‌به‌چپ)</h2>
          <p className="mt-1.5 text-sm text-[#66625A] leading-relaxed max-w-2xl">
            تمام پنج جدول CRM در یک فایل استاندارد Excel (.xlsx) با چیدمان راست‌به‌چپ فارسی، عرض ستون‌های تنظیم‌شده، تاریخ شمسی و محاسبه خودکار سود نهایی و مانده مطالبات صادر می‌شود.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            exportFullWorkbook({ suppliers, buyers, inventory, inquiries, deals });
            onToast('success', 'فایل اکسل کامل ۵ برگ با موفقیت دانلود شد.');
          }}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1F4E46] px-5 py-3 text-sm font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          دانلود خروجی کامل XLSX
        </button>
      </section>

      {/* Single-table exports */}
      <section className="bg-white border border-[#E5E3DD]">
        <div className="px-6 py-4 border-b border-[#E5E3DD]">
          <h3 className="text-sm font-semibold text-[#1C1B19]">خروجی مجزای هر جدول</h3>
        </div>
        <div className="divide-y divide-[#E5E3DD]">
          {singleExports.map((row) => (
            <div key={row.key} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#1C1B19]">{row.title}</span>
                  <span aria-hidden="true" className="text-[#E5E3DD]">·</span>
                  <span className="text-xs text-[#66625A] tabular-nums">{toPersianDigits(row.count)} رکورد</span>
                </div>
                <p className="mt-1 text-xs text-[#66625A]">{row.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  exportSingleTable(row.key, { suppliers, buyers, inventory, inquiries, deals });
                  onToast('success', `خروجی اکسل «${row.title}» دانلود شد.`);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#1F4E46]" />
                دانلود XLSX
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Import Excel / CSV */}
      <section className="bg-white border border-[#E5E3DD] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#1C1B19]">ورود اطلاعات از فایل اکسل یا CSV قدیمی</h3>
            <p className="mt-1 text-xs text-[#66625A] leading-relaxed">
              لیست تأمین‌کنندگان یا خریداران خود را با ستون‌هایی مثل «نام مجموعه»، «شخص مسئول»، «شماره تماس» و «شهر» آپلود کنید تا پس از پیش‌نمایش در سیستم ذخیره شوند (حداکثر ۵۰ ردیف در هر بار).
            </p>
          </div>
          <label className="inline-flex items-center justify-center gap-2 rounded-md border border-[#E5E3DD] bg-white px-4 py-2.5 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap shrink-0">
            <Upload className="h-3.5 w-3.5 text-[#1F4E46]" />
            انتخاب فایل XLSX / CSV
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {parsed && (
          <div className="border-t border-[#E5E3DD] pt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#66625A]">برگ فایل:</span>
                <select
                  value={selectedSheet}
                  onChange={(e) => setSelectedSheet(e.target.value)}
                  className="rounded-md border border-[#E5E3DD] bg-white px-3 py-1.5 text-xs text-[#1C1B19]"
                >
                  {parsed.sheetNames.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#66625A]">مقصد ورود:</span>
                <select
                  value={targetTable}
                  onChange={(e) => setTargetTable(e.target.value as 'suppliers' | 'buyers')}
                  className="rounded-md border border-[#E5E3DD] bg-white px-3 py-1.5 text-xs text-[#1C1B19]"
                >
                  <option value="suppliers">جدول تأمین‌کنندگان</option>
                  <option value="buyers">جدول خریداران</option>
                </select>
              </div>
              <button
                type="button"
                disabled={importing || previewRows.length === 0}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                {importing ? 'در حال ذخیره...' : `تأیید و ورود ${toPersianDigits(Math.min(50, previewRows.length))} ردیف`}
              </button>
            </div>

            {previewRows.length > 0 && (
              <div className="overflow-x-auto border border-[#E5E3DD]">
                <table className="w-full text-xs">
                  <thead className="bg-[#F7F6F3] text-[#66625A]">
                    <tr>
                      {previewCols.map((c) => (
                        <th key={c} className="text-right font-medium px-3 py-2 whitespace-nowrap">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E3DD]">
                    {previewRows.slice(0, 5).map((row, idx) => (
                      <tr key={idx}>
                        {previewCols.map((c) => (
                          <td key={c} className="px-3 py-2 text-[#1C1B19] whitespace-nowrap max-w-[180px] truncate">
                            {row[c] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
