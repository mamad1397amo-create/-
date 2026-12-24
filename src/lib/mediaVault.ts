const DB_NAME = 'sangnegar_media_v1';
const DB_VERSION = 1;
const STORE_MEDIA = 'media_items';
const STORE_HANDLES = 'folder_handles';
const FOLDER_KEY = 'primary_stone_folder';

export interface MediaVaultItem {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'video';
  size: number;
  blob: Blob;
  linkedInventoryId: string;
  linkedStoneName: string;
  note: string;
  source: 'upload' | 'folder';
  createdAt: string; // ISO
}

export interface DirectoryHandleRecord {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
  updatedAt: string;
}

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('خطا در باز کردن حافظه محلی گالری.'));
  });
}

export async function listMediaItems(): Promise<MediaVaultItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const req = tx.objectStore(STORE_MEDIA).getAll();
    req.onsuccess = () => {
      const items = (req.result as MediaVaultItem[]) || [];
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      resolve(items);
    };
    req.onerror = () => reject(req.error || new Error('خطا در خواندن فایل‌های گالری.'));
  });
}

export async function saveMediaItem(item: MediaVaultItem): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('ذخیره فایل در گالری انجام نشد.'));
  });
}

export async function updateMediaItemMeta(
  id: string,
  patch: Partial<Pick<MediaVaultItem, 'linkedInventoryId' | 'linkedStoneName' | 'note' | 'name'>>,
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    const store = tx.objectStore(STORE_MEDIA);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as MediaVaultItem | undefined;
      if (!existing) {
        resolve();
        return;
      }
      store.put({ ...existing, ...patch });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('به‌روزرسانی مشخصات فایل انجام نشد.'));
  });
}

export async function deleteMediaItem(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('حذف فایل انجام نشد.'));
  });
}

export async function saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openDb();
  const rec: DirectoryHandleRecord = {
    id: FOLDER_KEY,
    name: handle.name,
    handle,
    updatedAt: new Date().toISOString(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HANDLES, 'readwrite');
    tx.objectStore(STORE_HANDLES).put(rec);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('ذخیره پیوند پوشه انجام نشد.'));
  });
}

export async function loadDirectoryHandle(): Promise<DirectoryHandleRecord | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HANDLES, 'readonly');
    const req = tx.objectStore(STORE_HANDLES).get(FOLDER_KEY);
    req.onsuccess = () => resolve((req.result as DirectoryHandleRecord) || null);
    req.onerror = () => reject(req.error || new Error('خواندن پیوند پوشه انجام نشد.'));
  });
}

export async function clearDirectoryHandle(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HANDLES, 'readwrite');
    tx.objectStore(STORE_HANDLES).delete(FOLDER_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('حذف پیوند پوشه انجام نشد.'));
  });
}

export interface FolderMediaPreview {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'video';
  size: number;
  file: File;
}

export async function scanMediaFromDirectory(
  handle: FileSystemDirectoryHandle,
  maxFiles = 80,
): Promise<FolderMediaPreview[]> {
  const results: FolderMediaPreview[] = [];
  const dirHandle = handle as unknown as {
    requestPermission?: (opts: { mode: 'read' }) => Promise<PermissionState>;
    values: () => AsyncIterable<FileSystemHandle>;
  };

  if (typeof dirHandle.requestPermission === 'function') {
    const perm = await dirHandle.requestPermission({ mode: 'read' });
    if (perm !== 'granted') {
      throw new Error('مجوز دسترسی به پوشه داده نشد.');
    }
  }

  for await (const entry of dirHandle.values()) {
    if (results.length >= maxFiles) break;
    if (entry.kind !== 'file') continue;
    try {
      const file = await (entry as FileSystemFileHandle).getFile();
      const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
      const isVid = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
      if (!isImg && !isVid) continue;
      results.push({
        id: `folder_${file.name}_${file.lastModified}_${file.size}`,
        name: file.name,
        mimeType: file.type || (isVid ? 'video/mp4' : 'image/jpeg'),
        kind: isVid ? 'video' : 'image',
        size: file.size,
        file,
      });
    } catch {
      // Skip unreadable file entries
    }
  }
  results.sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  return results;
}
