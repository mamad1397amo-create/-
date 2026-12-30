import {
  Buyer,
  Deal,
  Inquiry,
  InventoryItem,
  Supplier,
} from '../types/crm';
import {
  SAMPLE_BUYERS,
  SAMPLE_SUPPLIERS,
  buildSampleDeals,
  buildSampleInquiries,
  buildSampleInventory,
} from './seedData';

export interface AppPreferences {
  companyName: string;
  companySubtitle: string;
  companyPhone: string;
  companyAddress: string;
  quoteFooterNote: string;
  quoteValidityDays: number;
  buyerPriceAlertDays: number;
  inventoryConfirmAlertDays: number;
  supplierInquiryAlertDays: number;
  checkDueSoonDays: number;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  companyName: 'سنگ‌نگار',
  companySubtitle: 'برگه پیشنهاد قیمت و پیش‌فاکتور تجاری سنگ طبیعی',
  companyPhone: '',
  companyAddress: '',
  quoteFooterNote: 'تحویل درب سنگبری یا طبق توافق حمل و بسته‌بندی پالت',
  quoteValidityDays: 7,
  buyerPriceAlertDays: 30,
  inventoryConfirmAlertDays: 14,
  supplierInquiryAlertDays: 21,
  checkDueSoonDays: 10,
};

const PREFS_KEY = 'sangnegar_preferences_v1';

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      companyName: String(parsed.companyName || DEFAULT_PREFERENCES.companyName).slice(0, 120),
      companySubtitle: String(parsed.companySubtitle || DEFAULT_PREFERENCES.companySubtitle).slice(0, 180),
      companyPhone: String(parsed.companyPhone || '').slice(0, 60),
      companyAddress: String(parsed.companyAddress || '').slice(0, 240),
      quoteFooterNote: String(parsed.quoteFooterNote || DEFAULT_PREFERENCES.quoteFooterNote).slice(0, 240),
      quoteValidityDays: Math.max(1, Math.min(90, Number(parsed.quoteValidityDays) || 7)),
      buyerPriceAlertDays: Math.max(7, Math.min(180, Number(parsed.buyerPriceAlertDays) || 30)),
      inventoryConfirmAlertDays: Math.max(3, Math.min(120, Number(parsed.inventoryConfirmAlertDays) || 14)),
      supplierInquiryAlertDays: Math.max(7, Math.min(180, Number(parsed.supplierInquiryAlertDays) || 21)),
      checkDueSoonDays: Math.max(1, Math.min(60, Number(parsed.checkDueSoonDays) || 10)),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

// Known markers to accurately detect sample records previously saved to Firestore
const SAMPLE_SUPPLIER_NAMES = new Set(SAMPLE_SUPPLIERS.map((s) => s.companyName));
const SAMPLE_BUYER_NAMES = new Set(SAMPLE_BUYERS.map((b) => b.companyName));
const SAMPLE_BUNDLE_CODES = new Set(['AB-403-12', 'DH-208-07', 'AL-119-03', 'NT-551-19']);
const SAMPLE_INQUIRY_CODES = new Set(['INQ-1405-101', 'INQ-1405-102', 'INQ-1405-103']);
const SAMPLE_DEAL_CODES = new Set(['DL-1405-01', 'DL-1405-02', 'DL-1405-03']);

export function detectSavedSampleRecords(data: {
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
}) {
  const suppliers = data.suppliers.filter((s) => SAMPLE_SUPPLIER_NAMES.has(s.companyName));
  const buyers = data.buyers.filter((b) => SAMPLE_BUYER_NAMES.has(b.companyName));
  const inventory = data.inventory.filter((i) => SAMPLE_BUNDLE_CODES.has(i.bundleCode));
  const inquiries = data.inquiries.filter((q) => SAMPLE_INQUIRY_CODES.has(q.inquiryCode));
  const deals = data.deals.filter((d) => SAMPLE_DEAL_CODES.has(d.dealCode));
  const total = suppliers.length + buyers.length + inventory.length + inquiries.length + deals.length;
  return { suppliers, buyers, inventory, inquiries, deals, total };
}

export function buildDemoPreviewDataset(): {
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
} {
  const suppliers: Supplier[] = SAMPLE_SUPPLIERS.map((s, idx) => ({
    ...s,
    id: `demo_sup_${idx + 1}`,
    ownerId: 'demo_preview',
  }));
  const buyers: Buyer[] = SAMPLE_BUYERS.map((b, idx) => ({
    ...b,
    id: `demo_buy_${idx + 1}`,
    ownerId: 'demo_preview',
  }));
  const inventory: InventoryItem[] = buildSampleInventory(suppliers).map((i, idx) => ({
    ...i,
    id: `demo_inv_${idx + 1}`,
    ownerId: 'demo_preview',
  }));
  const inquiries: Inquiry[] = buildSampleInquiries(buyers).map((q, idx) => ({
    ...q,
    id: `demo_inq_${idx + 1}`,
    ownerId: 'demo_preview',
  }));
  const deals: Deal[] = buildSampleDeals(buyers, suppliers).map((d, idx) => ({
    ...d,
    id: `demo_dl_${idx + 1}`,
    ownerId: 'demo_preview',
  }));
  return { suppliers, buyers, inventory, inquiries, deals };
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
