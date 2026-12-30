import * as XLSX from 'xlsx';
import {
  ACTIVITY_TYPE_LABELS,
  Buyer,
  Deal,
  FINISH_LABELS,
  INQUIRY_STATUS_LABELS,
  INVENTORY_STATUS_LABELS,
  Inquiry,
  InventoryItem,
  PAYMENT_TERMS_LABELS,
  PRODUCT_FORM_LABELS,
  SALE_TERMS_LABELS,
  SETTLEMENT_STATUS_LABELS,
  SORT_GRADE_LABELS,
  STONE_CATEGORY_LABELS,
  Supplier,
  TRUST_LEVEL_LABELS,
  computeDealMetrics,
} from '../types/crm';
import { formatJalali, formatJalaliDateTime, getTodayIso } from './jalali';

function setRtlSheet(ws: XLSX.WorkSheet) {
  ws['!views'] = [{ rightToLeft: true }];
}

function sanitizeExcelCell(val: unknown): unknown {
  if (typeof val !== 'string') return val;
  if (/^[=+\-@\t\r]/.test(val)) return `'${val}`;
  return val;
}

function sanitizeExcelRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map((row) => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      clean[k] = sanitizeExcelCell(v);
    }
    return clean;
  });
}

const MAX_EXCEL_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_EXCEL_SHEETS = 10;
const MAX_EXCEL_ROWS_PER_SHEET = 500;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function autoColWidths(rows: Record<string, unknown>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length + 4;
    for (const row of rows) {
      const val = String(row[key] ?? '');
      if (val.length + 3 > maxLen) maxLen = Math.min(44, val.length + 3);
    }
    return { wch: maxLen };
  });
}

function suppliersToRows(items: Supplier[]) {
  return items.map((s) => ({
    'نام مجموعه': s.companyName,
    'شخص مسئول': s.contactPerson,
    'شماره تماس': s.phone,
    'شهر / منطقه': s.city,
    'محصولات': s.products.join('، '),
    'نوع سنگ': s.stoneTypes.join('، '),
    'شرایط فروش': SALE_TERMS_LABELS[s.saleTerms],
    'سطح اعتبار': TRUST_LEVEL_LABELS[s.trustLevel],
    'موجودی تأییدشده': s.inventorySummary,
    'آخرین استعلام (شمسی)': formatJalali(s.lastInquiryDate),
    'آخرین استعلام (میلادی)': s.lastInquiryDate,
    'تاریخ و ساعت ثبت': formatJalaliDateTime(s.createdAt),
    'آخرین ویرایش': formatJalaliDateTime(s.updatedAt),
    'توضیحات': s.notes,
  }));
}

function buyersToRows(items: Buyer[]) {
  return items.map((b) => ({
    'نام مجموعه / خریدار': b.companyName,
    'شخص مسئول': b.contactPerson,
    'اطلاعات تماس': b.phone,
    'نوع فعالیت': ACTIVITY_TYPE_LABELS[b.activityType],
    'محصولات موردنیاز': b.neededProducts,
    'مقدار خرید معمول': b.typicalVolume,
    'حداقل قیمت (تومان)': b.priceMin,
    'حداکثر قیمت (تومان)': b.priceMax,
    'شرایط پرداخت': PAYMENT_TERMS_LABELS[b.paymentTerms],
    'محل تحویل': b.deliveryLocation,
    'سابقه معاملات': b.transactionHistory,
    'آخرین به‌روزرسانی قیمت (شمسی)': formatJalali(b.lastPriceUpdateDate),
    'آخرین به‌روزرسانی قیمت (میلادی)': b.lastPriceUpdateDate,
    'تاریخ و ساعت ثبت': formatJalaliDateTime(b.createdAt),
    'آخرین ویرایش': formatJalaliDateTime(b.updatedAt),
    'یادداشت': b.notes,
  }));
}

function inventoryToRows(items: InventoryItem[]) {
  return items.map((i) => ({
    'نام سنگ': i.stoneName,
    'دسته سنگ': STONE_CATEGORY_LABELS[i.stoneCategory],
    'تأمین‌کننده': i.supplierName,
    'معدن / مبدأ': i.quarryOrigin,
    'نوع محصول': PRODUCT_FORM_LABELS[i.productForm],
    'فرآوری': FINISH_LABELS[i.finish],
    'ابعاد': i.dimensions,
    'ضخامت (mm)': i.thicknessMm,
    'سورت': SORT_GRADE_LABELS[i.sortGrade],
    'تعداد': i.quantity,
    'متراژ / وزن': i.areaSqm,
    'مشخصات ظاهری': i.appearanceNotes,
    'شماره بسته / پالت': i.bundleCode,
    'محل نگهداری': i.location,
    'قیمت واحد (تومان)': i.unitPrice,
    'تاریخ تأیید موجودی (شمسی)': formatJalali(i.stockConfirmedDate),
    'تاریخ تأیید موجودی (میلادی)': i.stockConfirmedDate,
    'وضعیت': INVENTORY_STATUS_LABELS[i.status],
    'تاریخ و ساعت ثبت': formatJalaliDateTime(i.createdAt),
    'آخرین ویرایش': formatJalaliDateTime(i.updatedAt),
  }));
}

function inquiriesToRows(items: Inquiry[]) {
  return items.map((q) => ({
    'کد استعلام': q.inquiryCode,
    'خریدار': q.buyerName,
    'محصول درخواستی': q.requestedProduct,
    'متراژ / مقدار درخواستی': q.requestedVolume,
    'تأمین‌کننده منتخب': q.selectedSupplierName,
    'قیمت خرید منتخب (تومان)': q.selectedSupplierPrice,
    'قیمت پیشنهادی ارسالی (تومان)': q.offeredPrice,
    'تعداد قیمت‌های مقایسه‌شده': q.supplierQuotes.length,
    'تاریخ ارسال (شمسی)': formatJalali(q.sentDate),
    'تاریخ پیگیری بعدی (شمسی)': formatJalali(q.nextFollowUpDate),
    'پاسخ مشتری': q.customerResponse,
    'نتیجه / وضعیت': INQUIRY_STATUS_LABELS[q.status],
    'تاریخ و ساعت ثبت': formatJalaliDateTime(q.createdAt),
    'آخرین ویرایش': formatJalaliDateTime(q.updatedAt),
  }));
}

function dealsToRows(items: Deal[]) {
  return items.map((d) => {
    const { netProfit, receivableBalance, supplierDebt } = computeDealMetrics(d);
    return {
      'کد معامله': d.dealCode,
      'عنوان': d.title,
      'خریدار': d.buyerName,
      'تأمین‌کننده': d.supplierName,
      'متراژ / مقدار': d.volumeSqm,
      'مبلغ خرید (تومان)': d.purchaseAmount,
      'مبلغ فروش (تومان)': d.saleAmount,
      'هزینه‌ها (تومان)': d.expenses,
      'سود نهایی (تومان)': netProfit,
      'مبلغ دریافتی (تومان)': d.receivedAmount,
      'مانده مطالبات (تومان)': receivableBalance,
      'پرداختی به تأمین‌کننده (تومان)': d.paidToSupplier,
      'بدهی به تأمین‌کننده (تومان)': supplierDebt,
      'شماره چک / صیادی': d.checkNumber,
      'تاریخ چک (شمسی)': formatJalali(d.checkDate),
      'سررسید (شمسی)': formatJalali(d.dueDate),
      'سررسید (میلادی)': d.dueDate,
      'وضعیت تسویه': SETTLEMENT_STATUS_LABELS[d.settlementStatus],
      'تاریخ و ساعت ثبت': formatJalaliDateTime(d.createdAt),
      'آخرین ویرایش': formatJalaliDateTime(d.updatedAt),
      'یادداشت': d.notes,
    };
  });
}

export function exportFullWorkbook(data: {
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
}) {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const sheets: Array<{ name: string; rows: Record<string, unknown>[] }> = [
    { name: 'تأمین‌کنندگان', rows: suppliersToRows(data.suppliers) },
    { name: 'خریداران', rows: buyersToRows(data.buyers) },
    { name: 'موجودی و محصولات', rows: inventoryToRows(data.inventory) },
    { name: 'استعلام‌ها و پیشنهادها', rows: inquiriesToRows(data.inquiries) },
    { name: 'معاملات و مالی', rows: dealsToRows(data.deals) },
  ];

  for (const sheet of sheets) {
    const safeRows = sanitizeExcelRows(sheet.rows);
    const ws =
      safeRows.length > 0
        ? XLSX.utils.json_to_sheet(safeRows)
        : XLSX.utils.aoa_to_sheet([['بدون داده ثبت‌شده']]);
    setRtlSheet(ws);
    ws['!cols'] = autoColWidths(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name);
  }

  XLSX.writeFile(wb, `Sangnegar-CRM-${getTodayIso()}.xlsx`);
}

export function exportSingleTable(
  tableName: 'suppliers' | 'buyers' | 'inventory' | 'inquiries' | 'deals',
  data: {
    suppliers?: Supplier[];
    buyers?: Buyer[];
    inventory?: InventoryItem[];
    inquiries?: Inquiry[];
    deals?: Deal[];
  },
) {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  let sheetTitle = 'گزارش';
  let rows: Record<string, unknown>[] = [];
  if (tableName === 'suppliers') {
    sheetTitle = 'تأمین‌کنندگان';
    rows = suppliersToRows(data.suppliers ?? []);
  } else if (tableName === 'buyers') {
    sheetTitle = 'خریداران';
    rows = buyersToRows(data.buyers ?? []);
  } else if (tableName === 'inventory') {
    sheetTitle = 'موجودی و محصولات';
    rows = inventoryToRows(data.inventory ?? []);
  } else if (tableName === 'inquiries') {
    sheetTitle = 'استعلام‌ها';
    rows = inquiriesToRows(data.inquiries ?? []);
  } else {
    sheetTitle = 'معاملات و مالی';
    rows = dealsToRows(data.deals ?? []);
  }

  const safeRows = sanitizeExcelRows(rows);
  const ws =
    safeRows.length > 0
      ? XLSX.utils.json_to_sheet(safeRows)
      : XLSX.utils.aoa_to_sheet([['بدون داده ثبت‌شده']]);
  setRtlSheet(ws);
  ws['!cols'] = autoColWidths(safeRows);
  XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  XLSX.writeFile(wb, `Sangnegar-${tableName}-${getTodayIso()}.xlsx`);
}

export async function parseExcelFile(
  file: File,
): Promise<{ sheetNames: string[]; rowsBySheet: Record<string, Record<string, string>[]> }> {
  if (file.size > MAX_EXCEL_FILE_BYTES) {
    throw new Error('حجم فایل اکسل نباید بیشتر از ۵ مگابایت باشد.');
  }
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellFormula: false, cellHTML: false });
  const sheetNames = wb.SheetNames.slice(0, MAX_EXCEL_SHEETS);
  const rowsBySheet: Record<string, Record<string, string>[]> = Object.create(null);
  for (const name of sheetNames) {
    if (DANGEROUS_KEYS.has(name)) continue;
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' }).slice(0, MAX_EXCEL_ROWS_PER_SHEET);
    rowsBySheet[name] = json.map((row) => {
      const normalized: Record<string, string> = {};
      for (const [k, v] of Object.entries(row)) {
        const key = String(k).trim();
        if (!key || DANGEROUS_KEYS.has(key)) continue;
        normalized[key] = String(v ?? '').trim();
      }
      return normalized;
    });
  }
  return { sheetNames: Object.keys(rowsBySheet), rowsBySheet };
}
