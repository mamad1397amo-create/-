import { Buyer, CustomReminder, Deal, Inquiry, InventoryItem, Supplier } from '../types/crm';

export const LOCAL_MODE_KEY = 'sangnegar_local_mode_v1';
export const LOCAL_DB_KEY = 'sangnegar_local_db_v1';

export type LocalCollectionName =
  | 'suppliers'
  | 'buyers'
  | 'inventory'
  | 'inquiries'
  | 'deals'
  | 'reminders';

export interface LocalDb {
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
  reminders: CustomReminder[];
}

export const EMPTY_LOCAL_DB: LocalDb = {
  suppliers: [],
  buyers: [],
  inventory: [],
  inquiries: [],
  deals: [],
  reminders: [],
};

export function generateLocalId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_loc_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function isLocalModeEnabled(): boolean {
  try {
    return localStorage.getItem(LOCAL_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setLocalModeEnabled(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(LOCAL_MODE_KEY, '1');
    } else {
      localStorage.removeItem(LOCAL_MODE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadLocalDb(): LocalDb {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return EMPTY_LOCAL_DB;
    const parsed = JSON.parse(raw) as Partial<LocalDb>;
    return {
      suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
      buyers: Array.isArray(parsed.buyers) ? parsed.buyers : [],
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      deals: Array.isArray(parsed.deals) ? parsed.deals : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
    };
  } catch {
    return EMPTY_LOCAL_DB;
  }
}

export function countLocalDbRecords(db: LocalDb): number {
  return (
    db.suppliers.length +
    db.buyers.length +
    db.inventory.length +
    db.inquiries.length +
    db.deals.length +
    db.reminders.length
  );
}

export function clearLocalDb(): void {
  try {
    localStorage.removeItem(LOCAL_DB_KEY);
  } catch {
    // Ignore storage errors
  }
}

let quotaErrorHandler: (() => void) | null = null;

export function setLocalStorageQuotaHandler(handler: (() => void) | null): void {
  quotaErrorHandler = handler;
}

export function saveLocalDb(db: LocalDb): boolean {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
    return true;
  } catch {
    quotaErrorHandler?.();
    return false;
  }
}

export function createLocalItemWithId<K extends LocalCollectionName>(
  db: LocalDb,
  col: K,
  prefix: string,
  payload: Record<string, unknown>,
): { db: LocalDb; id: string; ok: boolean } {
  const now = new Date().toISOString();
  const id = generateLocalId(prefix);
  const record = {
    ...payload,
    id,
    ownerId: 'local_device',
    createdAt: now,
    updatedAt: now,
  };
  const next: LocalDb = {
    ...db,
    [col]: [record, ...db[col]],
  };
  if (!saveLocalDb(next)) {
    return { db, id: '', ok: false };
  }
  return { db: next, id, ok: true };
}

export function createLocalItem<K extends LocalCollectionName>(
  db: LocalDb,
  col: K,
  prefix: string,
  payload: Record<string, unknown>,
): LocalDb {
  return createLocalItemWithId(db, col, prefix, payload).db;
}

export function updateLocalItem<K extends LocalCollectionName>(
  db: LocalDb,
  col: K,
  id: string,
  patch: Record<string, unknown>,
): LocalDb {
  const now = new Date().toISOString();
  const list = db[col] as Array<{ id: string }>;
  const nextList = list.map((item) =>
    item.id === id ? { ...item, ...patch, updatedAt: now } : item,
  );
  const next: LocalDb = {
    ...db,
    [col]: nextList,
  };
  return saveLocalDb(next) ? next : db;
}

export function deleteLocalItem<K extends LocalCollectionName>(
  db: LocalDb,
  col: K,
  id: string,
): LocalDb {
  const list = db[col] as Array<{ id: string }>;
  const next: LocalDb = {
    ...db,
    [col]: list.filter((item) => item.id !== id),
  };
  return saveLocalDb(next) ? next : db;
}

export function batchDeleteLocalItems(
  db: LocalDb,
  targets: Array<{ collectionName: LocalCollectionName; id: string }>,
): LocalDb {
  const removeMap: Record<LocalCollectionName, Set<string>> = {
    suppliers: new Set(),
    buyers: new Set(),
    inventory: new Set(),
    inquiries: new Set(),
    deals: new Set(),
    reminders: new Set(),
  };
  for (const t of targets) {
    removeMap[t.collectionName].add(t.id);
  }
  const next: LocalDb = {
    suppliers: db.suppliers.filter((x) => !removeMap.suppliers.has(x.id)),
    buyers: db.buyers.filter((x) => !removeMap.buyers.has(x.id)),
    inventory: db.inventory.filter((x) => !removeMap.inventory.has(x.id)),
    inquiries: db.inquiries.filter((x) => !removeMap.inquiries.has(x.id)),
    deals: db.deals.filter((x) => !removeMap.deals.has(x.id)),
    reminders: db.reminders.filter((x) => !removeMap.reminders.has(x.id)),
  };
  return saveLocalDb(next) ? next : db;
}
