import {
  Buyer,
  Deal,
  Inquiry,
  InventoryItem,
  SmartAlert,
  Supplier,
  computeDealMetrics,
} from '../types/crm';
import { daysDiffFromToday, formatJalali, formatToman, toPersianDigits } from './jalali';

export interface AlertThresholds {
  buyerPriceAlertDays: number;
  inventoryConfirmAlertDays: number;
  supplierInquiryAlertDays: number;
  checkDueSoonDays: number;
}

const DEFAULT_THRESHOLDS: AlertThresholds = {
  buyerPriceAlertDays: 30,
  inventoryConfirmAlertDays: 14,
  supplierInquiryAlertDays: 21,
  checkDueSoonDays: 10,
};

export function buildSmartAlerts(
  data: {
    suppliers: Supplier[];
    buyers: Buyer[];
    inventory: InventoryItem[];
    inquiries: Inquiry[];
    deals: Deal[];
  },
  thresholds: AlertThresholds = DEFAULT_THRESHOLDS,
): SmartAlert[] {
  const alerts: SmartAlert[] = [];

  // 1. Check due dates & overdue financial deals
  for (const deal of data.deals) {
    if (deal.settlementStatus === 'settled') continue;
    const { receivableBalance, supplierDebt } = computeDealMetrics(deal);
    const diff = daysDiffFromToday(deal.dueDate);

    if (deal.settlementStatus === 'overdue' || (diff !== null && diff < 0)) {
      const daysOver = diff !== null ? Math.abs(diff) : 0;
      alerts.push({
        id: `deal_overdue_${deal.id}`,
        category: 'check_due',
        severity: 'overdue',
        title: `سررسید گذشته: ${deal.title}`,
        subtitle: `خریدار: ${deal.buyerName || '—'} · مانده طلب: ${formatToman(receivableBalance)}${supplierDebt > 0 ? ` · بدهی تأمین‌کننده: ${formatToman(supplierDebt)}` : ''}`,
        dateIso: deal.dueDate,
        daysLabel: daysOver > 0 ? `${toPersianDigits(daysOver)} روز گذشته` : 'سررسید گذشته',
        targetSection: 'deals',
        entityId: deal.id,
        whatsappText: `سلام ${deal.buyerName || 'جناب'}، یادآوری محترمانه درخصوص سررسید تعهد/چک مربوط به معامله «${deal.title}» (${deal.checkNumber ? `شماره ${deal.checkNumber}` : ''}) به تاریخ ${formatJalali(deal.dueDate, true)} و مانده ${formatToman(receivableBalance)}. سپاس از همراهی شما.`,
      });
    } else if (diff !== null && diff >= 0 && diff <= thresholds.checkDueSoonDays) {
      alerts.push({
        id: `deal_due_${deal.id}`,
        category: 'check_due',
        severity: 'warning',
        title: `نزدیک به سررسید: ${deal.title}`,
        subtitle: `${deal.checkNumber ? `چک ${deal.checkNumber} · ` : ''}طرف حساب: ${deal.buyerName || '—'} · مانده: ${formatToman(receivableBalance)}`,
        dateIso: deal.dueDate,
        daysLabel: diff === 0 ? 'امروز' : `${toPersianDigits(diff)} روز مانده`,
        targetSection: 'deals',
        entityId: deal.id,
        whatsappText: `سلام ${deal.buyerName || 'جناب'}، یادآوری سررسید نزدیک چک/تسویه معامله «${deal.title}» در تاریخ ${formatJalali(deal.dueDate, true)} به مبلغ ${formatToman(receivableBalance)}.`,
      });
    }
  }

  // 2. Buyers needing monthly price update notification
  for (const buyer of data.buyers) {
    const diff = daysDiffFromToday(buyer.lastPriceUpdateDate);
    if (diff === null || diff <= -thresholds.buyerPriceAlertDays) {
      const daysAgo = diff !== null ? Math.abs(diff) : null;
      alerts.push({
        id: `buyer_price_${buyer.id}`,
        category: 'buyer_price',
        severity: daysAgo === null || daysAgo > thresholds.buyerPriceAlertDays + 15 ? 'warning' : 'info',
        title: `به‌روزرسانی لیست قیمت: ${buyer.companyName}`,
        subtitle: `نیاز: ${buyer.neededProducts || 'تعیین نشده'} · تماس: ${buyer.phone || '—'}`,
        dateIso: buyer.lastPriceUpdateDate,
        daysLabel: daysAgo !== null ? `${toPersianDigits(daysAgo)} روز از آخرین قیمت` : 'بدون تاریخ',
        targetSection: 'buyers',
        entityId: buyer.id,
        whatsappText: `سلام ${buyer.contactPerson || buyer.companyName} عزیز، لیست قیمت و موجودی به‌روز سنگ‌های درخواستی شما (${buyer.neededProducts || 'اسلب و تایل'}) آماده است. در صورت نیاز به استعلام متراژ یا عکس پالت‌های جدید در خدمتیم.`,
      });
    }
  }

  // 3. Stale inventory confirmations
  for (const item of data.inventory) {
    if (item.status === 'soldout') continue;
    const diff = daysDiffFromToday(item.stockConfirmedDate);
    if (diff === null || diff <= -thresholds.inventoryConfirmAlertDays) {
      const daysAgo = diff !== null ? Math.abs(diff) : null;
      alerts.push({
        id: `inv_stale_${item.id}`,
        category: 'inventory_stale',
        severity: daysAgo === null || daysAgo > thresholds.inventoryConfirmAlertDays + 16 ? 'warning' : 'info',
        title: `تأیید مجدد موجودی: ${item.stoneName}`,
        subtitle: `بسته ${item.bundleCode || '—'} · تأمین‌کننده: ${item.supplierName || '—'} · قیمت فعلی: ${formatToman(item.unitPrice)}`,
        dateIso: item.stockConfirmedDate,
        daysLabel: daysAgo !== null ? `${toPersianDigits(daysAgo)} روز از آخرین تأیید` : 'تأیید نشده',
        targetSection: 'inventory',
        entityId: item.id,
      });
    }
  }

  // 4. Open inquiries requiring follow-up
  for (const inq of data.inquiries) {
    if (['converted', 'rejected'].includes(inq.status)) continue;
    const diff = daysDiffFromToday(inq.nextFollowUpDate);
    if (diff !== null && diff <= 2) {
      alerts.push({
        id: `inq_follow_${inq.id}`,
        category: 'inquiry_followup',
        severity: diff < 0 ? 'overdue' : 'warning',
        title: `پیگیری استعلام ${inq.inquiryCode}: ${inq.buyerName || 'خریدار'}`,
        subtitle: `${inq.requestedProduct} · قیمت پیشنهادی: ${inq.offeredPrice > 0 ? formatToman(inq.offeredPrice) : 'ثبت نشده'}`,
        dateIso: inq.nextFollowUpDate,
        daysLabel:
          diff < 0
            ? `${toPersianDigits(Math.abs(diff))} روز عقب‌افتاده`
            : diff === 0
              ? 'پیگیری امروز'
              : `${toPersianDigits(diff)} روز مانده`,
        targetSection: 'inquiries',
        entityId: inq.id,
        whatsappText: `سلام ${inq.buyerName || 'جناب'}، پیرو پیشنهاد ارسال‌شده برای «${inq.requestedProduct}» (${inq.inquiryCode}) به قیمت ${inq.offeredPrice > 0 ? formatToman(inq.offeredPrice) : 'اعلامی'}، در صورت تأیید یا نیاز به نمونه در خدمتیم.`,
      });
    }
  }

  // 5. Suppliers not queried recently
  for (const sup of data.suppliers) {
    const diff = daysDiffFromToday(sup.lastInquiryDate);
    if (diff === null || diff <= -thresholds.supplierInquiryAlertDays) {
      const daysAgo = diff !== null ? Math.abs(diff) : null;
      alerts.push({
        id: `sup_stale_${sup.id}`,
        category: 'supplier_stale',
        severity: 'info',
        title: `استعلام جدید از تأمین‌کننده: ${sup.companyName}`,
        subtitle: `${sup.city || '—'} · مسئول: ${sup.contactPerson || '—'} · ${sup.stoneTypes.join('، ') || 'سنگ طبیعی'}`,
        dateIso: sup.lastInquiryDate,
        daysLabel: daysAgo !== null ? `${toPersianDigits(daysAgo)} روز بدون استعلام` : 'بدون استعلام',
        targetSection: 'suppliers',
        entityId: sup.id,
      });
    }
  }

  const severityRank: Record<SmartAlert['severity'], number> = {
    overdue: 0,
    warning: 1,
    info: 2,
  };

  return alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
}
