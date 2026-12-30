import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, generateSafeId, handleFirestoreError, OperationType } from './firebase';
import { clampNum, clampStr, getTodayIso, sanitizeDateInput, sanitizeTimeInput } from './jalali';
import {
  buildSampleDeals,
  buildSampleInquiries,
  buildSampleInventory,
  SAMPLE_BUYERS,
  SAMPLE_SUPPLIERS,
} from './seedData';
import {
  Buyer,
  CustomReminder,
  Deal,
  Inquiry,
  InventoryItem,
  LIMITS,
  Supplier,
  SupplierQuote,
} from '../types/crm';

export type FirestoreCollectionName =
  | 'suppliers'
  | 'buyers'
  | 'inventory'
  | 'inquiries'
  | 'deals'
  | 'reminders';

export function subscribeCollection<T>(
  collectionName: FirestoreCollectionName,
  uid: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void,
) {
  const q = query(
    collection(db, collectionName),
    where('ownerId', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as T));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

// --- Sanitizers synchronized with firebase-blueprint.json & firestore.rules ---
function safeEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  const s = String(val ?? '');
  return (allowed as readonly string[]).includes(s) ? (s as T) : fallback;
}

const SALE_TERMS_LIST = ['cash', 'check', 'consignment', 'mixed'] as const;
const TRUST_LEVEL_LIST = ['excellent', 'good', 'fair', 'review'] as const;
const ACTIVITY_TYPE_LIST = ['project', 'distributor', 'warehouse', 'contractor', 'exporter'] as const;
const PAYMENT_TERMS_LIST = ['cash', 'check', 'barter', 'mixed'] as const;
const STONE_CATEGORY_LIST = ['travertine', 'marble', 'crystal', 'granite', 'onyx', 'limestone', 'other'] as const;
const PRODUCT_FORM_LIST = ['block', 'slab', 'tile', 'step', 'paver'] as const;
const FINISH_LIST = ['polished', 'honed', 'leathered', 'flamed', 'bushhammered', 'raw'] as const;
const SORT_GRADE_LIST = ['super', 'premium', 'grade1', 'grade2', 'mixed'] as const;
const INVENTORY_STATUS_LIST = ['available', 'reserved', 'soldout'] as const;
const INQUIRY_STATUS_LIST = ['new', 'quoting', 'sent', 'converted', 'rejected', 'no_response'] as const;
const SETTLEMENT_STATUS_LIST = ['unsettled', 'partial', 'check_pending', 'overdue', 'settled'] as const;
const REMINDER_TARGET_LIST = ['supplier', 'buyer', 'inventory', 'inquiry', 'deal', 'custom'] as const;
const REMINDER_PRIORITY_LIST = ['low', 'normal', 'high'] as const;
const REMINDER_STATUS_LIST = ['pending', 'snoozed', 'done'] as const;

export function sanitizeSupplierPayload(
  input: Omit<Supplier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  uid: string,
) {
  return {
    ownerId: uid,
    companyName: clampStr(input.companyName, LIMITS.companyName),
    contactPerson: clampStr(input.contactPerson, LIMITS.contactPerson),
    phone: clampStr(input.phone, LIMITS.phone),
    city: clampStr(input.city, LIMITS.city),
    products: (Array.isArray(input.products) ? input.products : [])
      .map((p) => clampStr(String(p ?? ''), 80))
      .filter(Boolean)
      .slice(0, LIMITS.maxArrayItems),
    stoneTypes: (Array.isArray(input.stoneTypes) ? input.stoneTypes : [])
      .map((s) => clampStr(String(s ?? ''), 80))
      .filter(Boolean)
      .slice(0, LIMITS.maxArrayItems),
    saleTerms: safeEnum(input.saleTerms, SALE_TERMS_LIST, 'mixed'),
    trustLevel: safeEnum(input.trustLevel, TRUST_LEVEL_LIST, 'good'),
    inventorySummary: clampStr(input.inventorySummary, LIMITS.inventorySummary),
    lastInquiryDate: sanitizeDateInput(input.lastInquiryDate),
    notes: clampStr(input.notes, LIMITS.notes),
  };
}

export function sanitizeBuyerPayload(
  input: Omit<Buyer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  uid: string,
) {
  const priceMin = clampNum(input.priceMin, 0, LIMITS.maxMoney);
  const priceMaxRaw = clampNum(input.priceMax, 0, LIMITS.maxMoney);
  const priceMax = Math.max(priceMin, priceMaxRaw);
  return {
    ownerId: uid,
    companyName: clampStr(input.companyName, LIMITS.companyName),
    contactPerson: clampStr(input.contactPerson, LIMITS.contactPerson),
    phone: clampStr(input.phone, LIMITS.phone),
    activityType: safeEnum(input.activityType, ACTIVITY_TYPE_LIST, 'distributor'),
    neededProducts: clampStr(input.neededProducts, LIMITS.neededProducts),
    typicalVolume: clampStr(input.typicalVolume, LIMITS.typicalVolume),
    priceMin,
    priceMax,
    paymentTerms: safeEnum(input.paymentTerms, PAYMENT_TERMS_LIST, 'mixed'),
    deliveryLocation: clampStr(input.deliveryLocation, LIMITS.deliveryLocation),
    transactionHistory: clampStr(input.transactionHistory, LIMITS.transactionHistory),
    lastPriceUpdateDate: sanitizeDateInput(input.lastPriceUpdateDate),
    notes: clampStr(input.notes, LIMITS.notes),
  };
}

function sanitizeImageDataUrl(raw?: string): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.length > LIMITS.imageDataUrl) return '';
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return '';
  return s;
}

export function sanitizeInventoryPayload(
  input: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  uid: string,
) {
  return {
    ownerId: uid,
    stoneName: clampStr(input.stoneName, LIMITS.stoneName),
    stoneCategory: safeEnum(input.stoneCategory, STONE_CATEGORY_LIST, 'other'),
    supplierId: clampStr(input.supplierId, 128).replace(/[^a-zA-Z0-9_-]/g, ''),
    supplierName: clampStr(input.supplierName, LIMITS.companyName),
    quarryOrigin: clampStr(input.quarryOrigin, LIMITS.quarryOrigin),
    productForm: safeEnum(input.productForm, PRODUCT_FORM_LIST, 'slab'),
    finish: safeEnum(input.finish, FINISH_LIST, 'polished'),
    dimensions: clampStr(input.dimensions, LIMITS.dimensions),
    thicknessMm: clampNum(input.thicknessMm, 0, LIMITS.maxThickness),
    sortGrade: safeEnum(input.sortGrade, SORT_GRADE_LIST, 'mixed'),
    quantity: clampNum(input.quantity, 0, LIMITS.maxVolume),
    areaSqm: clampNum(input.areaSqm, 0, LIMITS.maxVolume),
    appearanceNotes: clampStr(input.appearanceNotes, LIMITS.appearanceNotes),
    bundleCode: clampStr(input.bundleCode, LIMITS.bundleCode),
    location: clampStr(input.location, LIMITS.location),
    unitPrice: clampNum(input.unitPrice, 0, LIMITS.maxMoney),
    stockConfirmedDate: sanitizeDateInput(input.stockConfirmedDate),
    status: safeEnum(input.status, INVENTORY_STATUS_LIST, 'available'),
    imageDataUrl: sanitizeImageDataUrl(input.imageDataUrl),
  };
}

export function sanitizeInquiryPayload(
  input: Omit<Inquiry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  uid: string,
) {
  const rawQuotes = Array.isArray(input.supplierQuotes) ? input.supplierQuotes : [];
  const quotes: SupplierQuote[] = rawQuotes
    .filter((q): q is SupplierQuote => Boolean(q) && typeof q === 'object')
    .slice(0, LIMITS.maxArrayItems)
    .map((q) => ({
      supplierName: clampStr(q.supplierName, LIMITS.companyName),
      price: clampNum(q.price, 0, LIMITS.maxMoney),
      date: sanitizeDateInput(q.date),
      note: clampStr(q.note, 200),
    }));

  return {
    ownerId: uid,
    inquiryCode: clampStr(input.inquiryCode, LIMITS.inquiryCode) || `INQ-${Date.now().toString().slice(-5)}`,
    buyerId: clampStr(input.buyerId, 128).replace(/[^a-zA-Z0-9_-]/g, ''),
    buyerName: clampStr(input.buyerName, LIMITS.companyName),
    requestedProduct: clampStr(input.requestedProduct, LIMITS.requestedProduct),
    requestedVolume: clampNum(input.requestedVolume, 0, LIMITS.maxVolume),
    supplierQuotes: quotes,
    selectedSupplierName: clampStr(input.selectedSupplierName, LIMITS.companyName),
    selectedSupplierPrice: clampNum(input.selectedSupplierPrice, 0, LIMITS.maxMoney),
    offeredPrice: clampNum(input.offeredPrice, 0, LIMITS.maxMoney),
    sentDate: sanitizeDateInput(input.sentDate),
    nextFollowUpDate: sanitizeDateInput(input.nextFollowUpDate),
    customerResponse: clampStr(input.customerResponse, LIMITS.customerResponse),
    status: safeEnum(input.status, INQUIRY_STATUS_LIST, 'new'),
  };
}

export function sanitizeDealPayload(
  input: Omit<Deal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  uid: string,
) {
  return {
    ownerId: uid,
    dealCode: clampStr(input.dealCode, LIMITS.dealCode) || `DL-${Date.now().toString().slice(-5)}`,
    title: clampStr(input.title, LIMITS.title),
    buyerId: clampStr(input.buyerId, 128).replace(/[^a-zA-Z0-9_-]/g, ''),
    buyerName: clampStr(input.buyerName, LIMITS.companyName),
    supplierId: clampStr(input.supplierId, 128).replace(/[^a-zA-Z0-9_-]/g, ''),
    supplierName: clampStr(input.supplierName, LIMITS.companyName),
    inquiryId: clampStr(input.inquiryId, 128).replace(/[^a-zA-Z0-9_-]/g, ''),
    volumeSqm: clampNum(input.volumeSqm, 0, LIMITS.maxVolume),
    purchaseAmount: clampNum(input.purchaseAmount, 0, LIMITS.maxMoney),
    saleAmount: clampNum(input.saleAmount, 0, LIMITS.maxMoney),
    expenses: clampNum(input.expenses, 0, LIMITS.maxMoney),
    receivedAmount: clampNum(input.receivedAmount, 0, LIMITS.maxMoney),
    paidToSupplier: clampNum(input.paidToSupplier, 0, LIMITS.maxMoney),
    checkDate: sanitizeDateInput(input.checkDate),
    dueDate: sanitizeDateInput(input.dueDate),
    checkNumber: clampStr(input.checkNumber, LIMITS.checkNumber),
    settlementStatus: safeEnum(input.settlementStatus, SETTLEMENT_STATUS_LIST, 'unsettled'),
    notes: clampStr(input.notes, LIMITS.notes),
  };
}

export function sanitizeReminderPayload(
  input: Omit<CustomReminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  uid: string,
) {
  return {
    ownerId: uid,
    title: clampStr(input.title, LIMITS.reminderTitle) || 'یادآور پیگیری',
    notes: clampStr(input.notes, LIMITS.reminderNotes),
    targetType: safeEnum(input.targetType, REMINDER_TARGET_LIST, 'custom'),
    targetId: clampStr(input.targetId, 128).replace(/[^a-zA-Z0-9_-]/g, ''),
    targetLabel: clampStr(input.targetLabel, LIMITS.targetLabel),
    dueDate: sanitizeDateInput(input.dueDate) || getTodayIso(),
    dueTime: sanitizeTimeInput(input.dueTime, '09:00'),
    priority: safeEnum(input.priority, REMINDER_PRIORITY_LIST, 'normal'),
    status: safeEnum(input.status, REMINDER_STATUS_LIST, 'pending'),
    lastNotifiedAt: clampStr(input.lastNotifiedAt, 40),
  };
}

// --- CRUD ---
export async function createRecord<T extends Record<string, unknown>>(
  collectionName: FirestoreCollectionName,
  prefix: string,
  payload: T,
): Promise<string> {
  const id = generateSafeId(prefix);
  const path = `${collectionName}/${id}`;
  try {
    await setDoc(doc(db, collectionName, id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecord(
  collectionName: FirestoreCollectionName,
  id: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await updateDoc(doc(db, collectionName, id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecord(
  collectionName: FirestoreCollectionName,
  id: string,
): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleStoneData(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);

    const createdSuppliers: Array<{ id: string; companyName: string }> = [];
    for (const s of SAMPLE_SUPPLIERS) {
      const id = generateSafeId('sup');
      createdSuppliers.push({ id, companyName: s.companyName });
      batch.set(doc(db, 'suppliers', id), {
        ...sanitizeSupplierPayload(s, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const createdBuyers: Array<{ id: string; companyName: string }> = [];
    for (const b of SAMPLE_BUYERS) {
      const id = generateSafeId('buy');
      createdBuyers.push({ id, companyName: b.companyName });
      batch.set(doc(db, 'buyers', id), {
        ...sanitizeBuyerPayload(b, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const i of buildSampleInventory(createdSuppliers)) {
      const id = generateSafeId('inv');
      batch.set(doc(db, 'inventory', id), {
        ...sanitizeInventoryPayload(i, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const q of buildSampleInquiries(createdBuyers)) {
      const id = generateSafeId('inq');
      batch.set(doc(db, 'inquiries', id), {
        ...sanitizeInquiryPayload(q, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const d of buildSampleDeals(createdBuyers, createdSuppliers)) {
      const id = generateSafeId('dl');
      batch.set(doc(db, 'deals', id), {
        ...sanitizeDealPayload(d, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_batch');
  }
}

export async function batchDeleteRecords(
  targets: Array<{
    collectionName: FirestoreCollectionName;
    id: string;
  }>,
): Promise<void> {
  if (targets.length === 0) return;
  try {
    const chunkSize = 350;
    for (let i = 0; i < targets.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = targets.slice(i, i + chunkSize);
      for (const t of slice) {
        batch.delete(doc(db, t.collectionName, t.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'batch_delete');
  }
}
