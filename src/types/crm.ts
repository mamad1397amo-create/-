import type { Timestamp } from 'firebase/firestore';

export type SaleTerms = 'cash' | 'check' | 'consignment' | 'mixed';
export type TrustLevel = 'excellent' | 'good' | 'fair' | 'review';
export type ActivityType = 'project' | 'distributor' | 'warehouse' | 'contractor' | 'exporter';
export type PaymentTerms = 'cash' | 'check' | 'barter' | 'mixed';
export type StoneCategory = 'travertine' | 'marble' | 'crystal' | 'granite' | 'onyx' | 'limestone' | 'other';
export type ProductForm = 'block' | 'slab' | 'tile' | 'step' | 'paver';
export type StoneFinish = 'polished' | 'honed' | 'leathered' | 'flamed' | 'bushhammered' | 'raw';
export type SortGrade = 'super' | 'premium' | 'grade1' | 'grade2' | 'mixed';
export type InventoryStatus = 'available' | 'reserved' | 'soldout';
export type InquiryStatus = 'new' | 'quoting' | 'sent' | 'converted' | 'rejected' | 'no_response';
export type SettlementStatus = 'unsettled' | 'partial' | 'check_pending' | 'overdue' | 'settled';

export type NavSection =
  | 'dashboard'
  | 'analytics'
  | 'alerts'
  | 'suppliers'
  | 'buyers'
  | 'inventory'
  | 'inquiries'
  | 'deals'
  | 'gallery'
  | 'calculator'
  | 'excel'
  | 'settings'
  | 'contact';

export interface BaseEntity {
  id: string;
  ownerId: string;
  createdAt?: Timestamp | string | Date | null;
  updatedAt?: Timestamp | string | Date | null;
}

export interface Supplier extends BaseEntity {
  companyName: string;
  contactPerson: string;
  phone: string;
  city: string;
  products: string[];
  stoneTypes: string[];
  saleTerms: SaleTerms;
  trustLevel: TrustLevel;
  inventorySummary: string;
  lastInquiryDate: string; // YYYY-MM-DD
  notes: string;
}

export interface Buyer extends BaseEntity {
  companyName: string;
  contactPerson: string;
  phone: string;
  activityType: ActivityType;
  neededProducts: string;
  typicalVolume: string;
  priceMin: number;
  priceMax: number;
  paymentTerms: PaymentTerms;
  deliveryLocation: string;
  transactionHistory: string;
  lastPriceUpdateDate: string; // YYYY-MM-DD
  notes: string;
}

export interface InventoryItem extends BaseEntity {
  stoneName: string;
  stoneCategory: StoneCategory;
  supplierId: string;
  supplierName: string;
  quarryOrigin: string;
  productForm: ProductForm;
  finish: StoneFinish;
  dimensions: string;
  thicknessMm: number;
  sortGrade: SortGrade;
  quantity: number;
  areaSqm: number;
  appearanceNotes: string;
  bundleCode: string;
  location: string;
  unitPrice: number;
  stockConfirmedDate: string; // YYYY-MM-DD
  status: InventoryStatus;
  imageDataUrl?: string; // compressed JPEG/PNG/WebP data URL
}

export interface SupplierQuote {
  supplierName: string;
  price: number;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface Inquiry extends BaseEntity {
  inquiryCode: string;
  buyerId: string;
  buyerName: string;
  requestedProduct: string;
  requestedVolume: number;
  supplierQuotes: SupplierQuote[];
  selectedSupplierName: string;
  selectedSupplierPrice: number;
  offeredPrice: number;
  sentDate: string; // YYYY-MM-DD
  nextFollowUpDate: string; // YYYY-MM-DD
  customerResponse: string;
  status: InquiryStatus;
}

export interface Deal extends BaseEntity {
  dealCode: string;
  title: string;
  buyerId: string;
  buyerName: string;
  supplierId: string;
  supplierName: string;
  inquiryId: string;
  volumeSqm: number;
  purchaseAmount: number;
  saleAmount: number;
  expenses: number;
  receivedAmount: number;
  paidToSupplier: number;
  checkDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  checkNumber: string;
  settlementStatus: SettlementStatus;
  notes: string;
}

// Blueprint-synchronized validation limits
export const LIMITS = {
  companyName: 160,
  contactPerson: 120,
  phone: 60,
  city: 80,
  inventorySummary: 500,
  notes: 1000,
  neededProducts: 300,
  typicalVolume: 120,
  deliveryLocation: 160,
  transactionHistory: 500,
  stoneName: 160,
  quarryOrigin: 120,
  dimensions: 80,
  appearanceNotes: 400,
  bundleCode: 80,
  location: 160,
  inquiryCode: 40,
  requestedProduct: 240,
  customerResponse: 600,
  dealCode: 40,
  title: 200,
  checkNumber: 80,
  reminderTitle: 160,
  reminderNotes: 600,
  targetLabel: 160,
  imageDataUrl: 200_000,
  maxArrayItems: 10,
  maxMoney: 100_000_000_000_000,
  maxVolume: 10_000_000,
  maxThickness: 5000,
} as const;

export const SALE_TERMS_LABELS: Record<SaleTerms, string> = {
  cash: 'نقدی',
  check: 'چکی',
  consignment: 'امانی',
  mixed: 'ترکیبی',
};

export const TRUST_LEVEL_LABELS: Record<TrustLevel, string> = {
  excellent: 'عالی',
  good: 'خوب',
  fair: 'متوسط',
  review: 'در حال بررسی',
};

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  project: 'پروژه ساختمانی',
  distributor: 'پخش‌کننده / تاجر',
  warehouse: 'انباردار',
  contractor: 'پیمانکار',
  exporter: 'صادرکننده',
};

export const PAYMENT_TERMS_LABELS: Record<PaymentTerms, string> = {
  cash: 'نقدی',
  check: 'چکی',
  barter: 'تهاتر',
  mixed: 'ترکیبی',
};

export const STONE_CATEGORY_LABELS: Record<StoneCategory, string> = {
  travertine: 'تراورتن',
  marble: 'مرمریت',
  crystal: 'چینی / کریستال',
  granite: 'گرانیت',
  onyx: 'مرمر (انیکس)',
  limestone: 'لایم‌استون',
  other: 'سایر',
};

export const PRODUCT_FORM_LABELS: Record<ProductForm, string> = {
  block: 'کوپ',
  slab: 'اسلب',
  tile: 'تایل',
  step: 'پله',
  paver: 'فرشی',
};

export const FINISH_LABELS: Record<StoneFinish, string> = {
  polished: 'صیقلی',
  honed: 'هوند',
  leathered: 'چرمی',
  flamed: 'فلیم',
  bushhammered: 'بوش‌همر',
  raw: 'خام',
};

export const SORT_GRADE_LABELS: Record<SortGrade, string> = {
  super: 'سوپر',
  premium: 'ممتاز',
  grade1: 'درجه ۱',
  grade2: 'درجه ۲',
  mixed: 'مخلوط',
};

export const INVENTORY_STATUS_LABELS: Record<InventoryStatus, string> = {
  available: 'موجود',
  reserved: 'رزرو شده',
  soldout: 'ناموجود',
};

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  new: 'جدید',
  quoting: 'قیمت‌گیری',
  sent: 'پیشنهاد ارسال‌شده',
  converted: 'تبدیل به معامله',
  rejected: 'رد شده',
  no_response: 'بی‌پاسخ',
};

export const SETTLEMENT_STATUS_LABELS: Record<SettlementStatus, string> = {
  unsettled: 'تسویه نشده',
  partial: 'در حال تسویه',
  check_pending: 'چک در جریان',
  overdue: 'سررسید گذشته',
  settled: 'تسویه شده',
};

export const PRODUCT_OPTIONS = ['کوپ', 'اسلب', 'تایل', 'پله', 'فرشی'];
export const STONE_TYPE_OPTIONS = [
  'تراورتن',
  'مرمریت',
  'چینی / کریستال',
  'گرانیت',
  'مرمر (انیکس)',
  'لایم‌استون',
];

export type ReminderTargetType = 'supplier' | 'buyer' | 'inventory' | 'inquiry' | 'deal' | 'custom';
export type ReminderPriority = 'low' | 'normal' | 'high';
export type ReminderStatus = 'pending' | 'snoozed' | 'done';

export interface CustomReminder extends BaseEntity {
  title: string;
  notes: string;
  targetType: ReminderTargetType;
  targetId: string;
  targetLabel: string;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:MM (24h)
  priority: ReminderPriority;
  status: ReminderStatus;
  lastNotifiedAt: string;
}

export const REMINDER_TARGET_LABELS: Record<ReminderTargetType, string> = {
  custom: 'یادآور عمومی',
  supplier: 'تأمین‌کننده',
  buyer: 'خریدار',
  inventory: 'موجودی سنگ',
  inquiry: 'استعلام',
  deal: 'معامله / چک',
};

export const REMINDER_PRIORITY_LABELS: Record<ReminderPriority, string> = {
  low: 'عادی',
  normal: 'متوسط',
  high: 'فوری',
};

export const REMINDER_STATUS_LABELS: Record<ReminderStatus, string> = {
  pending: 'در انتظار',
  snoozed: 'تعویق‌شده',
  done: 'انجام‌شده',
};

export interface SmartAlert {
  id: string;
  category: 'buyer_price' | 'inventory_stale' | 'supplier_stale' | 'check_due' | 'inquiry_followup';
  severity: 'overdue' | 'warning' | 'info';
  title: string;
  subtitle: string;
  dateIso: string;
  daysLabel: string;
  targetSection: NavSection;
  entityId: string;
  whatsappText?: string;
}

export function computeDealMetrics(deal: Pick<Deal, 'purchaseAmount' | 'saleAmount' | 'expenses' | 'receivedAmount' | 'paidToSupplier'>) {
  const netProfit = (Number(deal.saleAmount) || 0) - (Number(deal.purchaseAmount) || 0) - (Number(deal.expenses) || 0);
  const receivableBalance = Math.max(0, (Number(deal.saleAmount) || 0) - (Number(deal.receivedAmount) || 0));
  const supplierDebt = Math.max(0, (Number(deal.purchaseAmount) || 0) - (Number(deal.paidToSupplier) || 0));
  const marginPct = deal.saleAmount > 0 ? (netProfit / deal.saleAmount) * 100 : 0;
  return { netProfit, receivableBalance, supplierDebt, marginPct };
}
