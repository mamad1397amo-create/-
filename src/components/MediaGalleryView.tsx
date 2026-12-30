import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { InventoryItem } from '../types/crm';
import { formatJalaliDateTime, toPersianDigits } from '../lib/jalali';
import { compressProductImage, formatBytesFa } from '../lib/imageUtils';
import {
  clearDirectoryHandle,
  deleteMediaItem,
  FolderMediaPreview,
  isFileSystemAccessSupported,
  listMediaItems,
  loadDirectoryHandle,
  MediaVaultItem,
  saveDirectoryHandle,
  saveMediaItem,
  scanMediaFromDirectory,
  updateMediaItemMeta,
} from '../lib/mediaVault';
import { EmptyState } from './FormFields';

interface MediaGalleryViewProps {
  inventory: InventoryItem[];
  onSetInventoryImage?: (inventoryId: string, imageDataUrl: string) => Promise<void>;
  onToast: (kind: 'success' | 'error', text: string) => void;
}

interface RenderableMedia {
  id: string;
  name: string;
  kind: 'image' | 'video';
  size: number;
  url: string;
  source: 'upload' | 'folder';
  linkedInventoryId: string;
  linkedStoneName: string;
  createdAt?: string;
}

export function MediaGalleryView({ inventory, onSetInventoryImage, onToast }: MediaGalleryViewProps) {
  const [vaultItems, setVaultItems] = useState<MediaVaultItem[]>([]);
  const [vaultUrls, setVaultUrls] = useState<Record<string, string>>({});
  const [folderName, setFolderName] = useState<string>('');
  const [folderHandle, setFolderHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [folderPreviews, setFolderPreviews] = useState<FolderMediaPreview[]>([]);
  const [folderUrls, setFolderUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [scanningFolder, setScanningFolder] = useState(false);
  const [settingPhotoId, setSettingPhotoId] = useState<string | null>(null);

  const [sourceTab, setSourceTab] = useState<'all' | 'upload' | 'folder'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video'>('all');
  const [stoneFilter, setStoneFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedLinkStoneId, setSelectedLinkStoneId] = useState<string>('');
  const [previewItem, setPreviewItem] = useState<RenderableMedia | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fsSupported = isFileSystemAccessSupported();

  useEffect(() => {
    if (!previewItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewItem]);

  const refreshVault = useCallback(async () => {
    try {
      const items = await listMediaItems();
      setVaultItems(items);
    } catch {
      onToast('error', 'خطا در خواندن فایل‌های گالری دستگاه.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void refreshVault();
    void loadDirectoryHandle()
      .then((rec) => {
        if (rec) {
          setFolderName(rec.name);
          setFolderHandle(rec.handle);
        }
      })
      .catch(() => {});
  }, [refreshVault]);

  // Create & revoke object URLs for IndexedDB vault items
  useEffect(() => {
    const nextUrls: Record<string, string> = {};
    for (const item of vaultItems) {
      nextUrls[item.id] = URL.createObjectURL(item.blob);
    }
    setVaultUrls(nextUrls);
    return () => {
      Object.values(nextUrls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [vaultItems]);

  // Create & revoke object URLs for linked folder items
  useEffect(() => {
    const nextUrls: Record<string, string> = {};
    for (const f of folderPreviews) {
      nextUrls[f.id] = URL.createObjectURL(f.file);
    }
    setFolderUrls(nextUrls);
    return () => {
      Object.values(nextUrls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [folderPreviews]);

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const linkedStone = inventory.find((i) => i.id === selectedLinkStoneId);
    let added = 0;
    for (const file of files) {
      const isVid = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
      const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
      if (!isVid && !isImg) continue;
      if (file.size > 50 * 1024 * 1024) {
        onToast('error', `حجم فایل «${file.name}» بیش از ۵۰ مگابایت است و ذخیره نشد.`);
        continue;
      }

      const item: MediaVaultItem = {
        id: `med_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        mimeType: file.type || (isVid ? 'video/mp4' : 'image/jpeg'),
        kind: isVid ? 'video' : 'image',
        size: file.size,
        blob: file,
        linkedInventoryId: linkedStone?.id || '',
        linkedStoneName: linkedStone?.stoneName || '',
        note: '',
        source: 'upload',
        createdAt: new Date().toISOString(),
      };
      try {
        await saveMediaItem(item);
        added += 1;
      } catch (err) {
        const errName = err instanceof DOMException ? err.name : '';
        if (errName === 'QuotaExceededError') {
          onToast('error', 'فضای حافظه داخلی مرورگر پر شده است. برخی فایل‌های حجیم‌تر را حذف کنید.');
          break;
        }
        onToast('error', `ذخیره فایل ${file.name} انجام نشد.`);
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
    if (added > 0) {
      await refreshVault();
      onToast('success', `${toPersianDigits(added)} فایل عکس/ویدیو در گالری محلی دستگاه ذخیره شد.`);
    }
  };

  const handlePickFolder = async () => {
    if (!fsSupported) {
      onToast('error', 'انتخاب مستقیم پوشه در مرورگرهای Chrome و Edge دسکتاپ فعال است. در موبایل از دکمه «افزودن از گالری / فایل‌ها» استفاده کنید.');
      return;
    }
    try {
      const picker = (window as unknown as {
        showDirectoryPicker: (opts?: { mode?: 'read' }) => Promise<FileSystemDirectoryHandle>;
      }).showDirectoryPicker;
      const handle = await picker({ mode: 'read' });
      await saveDirectoryHandle(handle);
      setFolderHandle(handle);
      setFolderName(handle.name);
      setScanningFolder(true);
      const files = await scanMediaFromDirectory(handle);
      setFolderPreviews(files);
      setSourceTab('folder');
      onToast('success', `پوشه «${handle.name}» متصل شد (${toPersianDigits(files.length)} عکس/ویدیو یافت شد).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const lower = msg.toLowerCase();
      if (lower.includes('abort')) {
        return;
      }
      if (lower.includes('sub frames') || lower.includes('cross origin') || lower.includes('security')) {
        onToast(
          'error',
          'مرورگر اجازه انتخاب مستقیم پوشه داخل پنجره پیش‌نمایش را نمی‌دهد. برنامه را در تب مستقل باز کنید یا از دکمه «افزودن از گالری / فایل‌ها» استفاده نمایید.',
        );
      } else {
        onToast('error', msg || 'دسترسی به پوشه انتخاب‌شده انجام نشد.');
      }
    } finally {
      setScanningFolder(false);
    }
  };

  const handleRescanFolder = async () => {
    if (!folderHandle) return;
    setScanningFolder(true);
    try {
      const files = await scanMediaFromDirectory(folderHandle);
      setFolderPreviews(files);
      onToast('success', `${toPersianDigits(files.length)} فایل عکس و ویدیو از پوشه «${folderName}» بارگذاری شد.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      onToast('error', msg || 'دسترسی مجدد به پوشه انجام نشد. دوباره پوشه را انتخاب کنید.');
    } finally {
      setScanningFolder(false);
    }
  };

  const handleDisconnectFolder = async () => {
    await clearDirectoryHandle();
    setFolderHandle(null);
    setFolderName('');
    setFolderPreviews([]);
    onToast('success', 'پیوند پوشه فایل سیستم قطع شد.');
  };

  const handleLinkVaultStone = async (itemId: string, inventoryId: string) => {
    const stone = inventory.find((i) => i.id === inventoryId);
    await updateMediaItemMeta(itemId, {
      linkedInventoryId: stone?.id || '',
      linkedStoneName: stone?.stoneName || '',
    });
    await refreshVault();
    onToast('success', 'اتصال فایل به محصول به‌روزرسانی شد.');
  };

  const handleDeleteVaultItem = async (id: string) => {
    await deleteMediaItem(id);
    setConfirmDeleteId(null);
    if (previewItem?.id === id) setPreviewItem(null);
    await refreshVault();
    onToast('success', 'فایل از گالری محلی حذف شد.');
  };

  const handleImportFolderFileToVault = async (folderId: string) => {
    const f = folderPreviews.find((x) => x.id === folderId);
    if (!f) return;
    const linkedStone = inventory.find((i) => i.id === selectedLinkStoneId);
    try {
      await saveMediaItem({
        id: `med_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        name: f.name,
        mimeType: f.mimeType,
        kind: f.kind,
        size: f.size,
        blob: f.file,
        linkedInventoryId: linkedStone?.id || '',
        linkedStoneName: linkedStone?.stoneName || '',
        note: `واردشده از پوشه ${folderName}`,
        source: 'upload',
        createdAt: new Date().toISOString(),
      });
      await refreshVault();
      onToast('success', `«${f.name}» در گالری برنامه ذخیره شد.`);
    } catch {
      onToast('error', 'ذخیره فایل در گالری انجام نشد. ممکن است حافظه مرورگر پر شده باشد.');
    }
  };

  const handleApplyAsProductPhoto = async (item: RenderableMedia) => {
    if (!onSetInventoryImage || item.kind !== 'image') return;
    const targetId = item.linkedInventoryId || selectedLinkStoneId;
    if (!targetId) {
      onToast('error', 'ابتدا محصول مرتبط را از لیست سنگ‌ها انتخاب کنید.');
      return;
    }
    setSettingPhotoId(item.id);
    try {
      let fileToCompress: File | null = null;
      if (item.source === 'upload') {
        const v = vaultItems.find((x) => x.id === item.id);
        if (v) fileToCompress = new File([v.blob], v.name, { type: v.mimeType || 'image/jpeg' });
      } else {
        const f = folderPreviews.find((x) => x.id === item.id);
        if (f) fileToCompress = f.file;
      }
      if (!fileToCompress) throw new Error('فایل تصویر در دسترس نیست.');
      const dataUrl = await compressProductImage(fileToCompress);
      await onSetInventoryImage(targetId, dataUrl);
      const stoneName = inventory.find((i) => i.id === targetId)?.stoneName || 'محصول';
      onToast('success', `تصویر فشرده به‌عنوان عکس اصلی «${stoneName}» ثبت شد.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'ثبت عکس روی محصول انجام نشد.');
    } finally {
      setSettingPhotoId(null);
    }
  };

  const combined = useMemo<RenderableMedia[]>(() => {
    const vaultList: RenderableMedia[] = vaultItems
      .filter((v) => Boolean(vaultUrls[v.id]))
      .map((v) => ({
        id: v.id,
        name: v.name,
        kind: v.kind,
        size: v.size,
        url: vaultUrls[v.id],
        source: 'upload',
        linkedInventoryId: v.linkedInventoryId,
        linkedStoneName: v.linkedStoneName,
        createdAt: v.createdAt,
      }));

    const folderList: RenderableMedia[] = folderPreviews
      .filter((f) => Boolean(folderUrls[f.id]))
      .map((f) => ({
        id: f.id,
        name: f.name,
        kind: f.kind,
        size: f.size,
        url: folderUrls[f.id],
        source: 'folder',
        linkedInventoryId: '',
        linkedStoneName: folderName,
      }));

    const all = [...vaultList, ...folderList];
    const q = search.trim().toLowerCase();
    return all.filter((m) => {
      if (sourceTab !== 'all' && m.source !== sourceTab) return false;
      if (typeFilter !== 'all' && m.kind !== typeFilter) return false;
      if (stoneFilter !== 'all' && m.linkedInventoryId !== stoneFilter) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.linkedStoneName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [vaultItems, vaultUrls, folderPreviews, folderUrls, folderName, sourceTab, typeFilter, stoneFilter, search]);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Action Header: Upload + System Folder Connector */}
      <div className="bg-white border border-[#E5E3DD] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#1C1B19]">گالری و دسترسی به فایل‌های سنگ (عکس و فیلم)</h2>
            <p className="text-xs text-[#66625A] leading-relaxed">
              عکس و ویدیوی پالت‌ها و اسلب‌ها را از گالری موبایل یا رایانه اضافه کنید؛ فایل‌ها روی حافظه داخلی همین دستگاه (IndexedDB) نگهداری می‌شوند تا حجم دیتابیس ابری پر نشود.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={selectedLinkStoneId}
              onChange={(e) => setSelectedLinkStoneId(e.target.value)}
              aria-label="محصول مرتبط برای فایل جدید"
              className="rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#1C1B19] cursor-pointer max-w-[200px]"
            >
              <option value="">اتصال به سنگ (اختیاری)</option>
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.stoneName}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer whitespace-nowrap">
              <Plus className="h-3.5 w-3.5" />
              افزودن از گالری / فایل‌ها
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleUploadFiles}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handlePickFolder}
              disabled={scanningFolder}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1F4E46] bg-white px-3.5 py-2 text-xs font-medium text-[#1F4E46] hover:bg-[#1F4E46] hover:text-white disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              {folderName ? `تغییر پوشه (${folderName})` : 'اتصال به پوشه فایل سیستم'}
            </button>
          </div>
        </div>

        {/* Linked Folder Status Bar */}
        {folderName && (
          <div className="bg-[#F7F6F3] border border-[#E5E3DD] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#1C1B19]">
              <FolderOpen className="h-4 w-4 text-[#1F4E46]" />
              <span>
                پوشه متصل: <strong>{folderName}</strong>
                {folderPreviews.length > 0
                  ? ` · ${toPersianDigits(folderPreviews.length)} فایل بارگذاری‌شده`
                  : ' · برای مشاهده فایل‌های داخل پوشه، دکمه «بازخوانی پوشه» را بزنید.'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRescanFolder}
                disabled={scanningFolder}
                className="inline-flex items-center gap-1 rounded border border-[#E5E3DD] bg-white px-3 py-1.5 text-xs text-[#1C1B19] hover:bg-[#ECE9E2] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${scanningFolder ? 'animate-spin' : ''}`} />
                {scanningFolder ? 'در حال خواندن...' : 'بازخوانی پوشه'}
              </button>
              <button
                type="button"
                onClick={handleDisconnectFolder}
                className="rounded border border-[#E5E3DD] bg-white px-3 py-1.5 text-xs text-[#66625A] hover:text-[#B91C1C] cursor-pointer"
              >
                قطع اتصال
              </button>
            </div>
          </div>
        )}

        {!fsSupported && (
          <p className="text-[11px] text-[#66625A] border-t border-[#E5E3DD] pt-3">
            نکته: در گوشی‌های موبایل و برخی مرورگرها، دسترسی مستقیم به پوشه درایو محدود است؛ اما می‌توانید با دکمه «افزودن از گالری / فایل‌ها» چندین عکس و فیلم را همزمان از گالری یا مدیریت فایل انتخاب کنید.
          </p>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="h-4 w-4 text-[#66625A] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام فایل یا سنگ..."
              className="w-full rounded-md border border-[#E5E3DD] bg-white pr-9 pl-3 py-2 text-xs text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
            {(
              [
                ['all', 'همه'],
                ['image', 'عکس'],
                ['video', 'ویدیو'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  typeFilter === val ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
            {(
              [
                ['all', 'همه منابع'],
                ['upload', 'گالری برنامه'],
                ['folder', 'پوشه سیستم'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setSourceTab(val)}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  sourceTab === val ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={stoneFilter}
            onChange={(e) => setStoneFilter(e.target.value)}
            className="rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-xs text-[#1C1B19] cursor-pointer"
          >
            <option value="all">همه محصولات</option>
            {inventory.map((i) => (
              <option key={i.id} value={i.id}>
                {i.stoneName}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs text-[#66625A] tabular-nums shrink-0">
          {toPersianDigits(combined.length)} فایل
        </span>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] bg-white border border-[#E5E3DD] animate-pulse" />
          ))}
        </div>
      ) : combined.length === 0 ? (
        <EmptyState
          title="هنوز عکس یا فیلمی در گالری نیست"
          description="با دکمه «افزودن از گالری / فایل‌ها» تصاویر و ویدیوهای اسلب و پالت‌های سنگ را انتخاب کنید، یا در Chrome و Edge دسکتاپ پوشه آرشیو سنگ‌های خود را مستقیماً متصل نمایید."
          actionLabel="افزودن اولین عکس یا فیلم"
          onAction={() => fileInputRef.current?.click()}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {combined.map((item) => (
            <article key={item.id} className="bg-white border border-[#E5E3DD] flex flex-col overflow-hidden">
              <button
                type="button"
                onClick={() => setPreviewItem(item)}
                className="relative aspect-[4/3] bg-[#ECE9E2] overflow-hidden cursor-pointer group"
              >
                {item.kind === 'image' ? (
                  <img
                    src={item.url}
                    alt={item.name}
                    className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                ) : (
                  <div className="h-full w-full relative flex items-center justify-center bg-[#1C1B19]">
                    <video src={item.url} className="h-full w-full object-cover opacity-80" muted playsInline />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="h-10 w-10 rounded-full bg-white/90 flex items-center justify-center text-[#1C1B19]">
                        <Film className="h-5 w-5" />
                      </span>
                    </div>
                  </div>
                )}
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#1C1B19]/75 text-white text-[10px] inline-flex items-center gap-1">
                  {item.kind === 'video' ? <Film className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                  {item.kind === 'video' ? 'ویدیو' : 'عکس'}
                </span>
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#1C1B19]/70 text-white text-[10px]">
                  {item.source === 'folder' ? 'پوشه سیستم' : 'گالری دستگاه'}
                </span>
              </button>

              <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#1C1B19] truncate" title={item.name}>
                    {item.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#66625A] tabular-nums flex items-center gap-1.5">
                    <span>{formatBytesFa(item.size)}</span>
                    {item.createdAt && (
                      <>
                        <span>·</span>
                        <span className="truncate">{formatJalaliDateTime(item.createdAt)}</span>
                      </>
                    )}
                  </div>
                </div>

                {item.source === 'upload' ? (
                  <div className="space-y-1.5 pt-1 border-t border-[#E5E3DD]">
                    <div className="flex items-center gap-1.5">
                      <Link2 className="h-3.5 w-3.5 text-[#66625A] shrink-0" />
                      <select
                        value={item.linkedInventoryId}
                        onChange={(e) => void handleLinkVaultStone(item.id, e.target.value)}
                        className="flex-1 min-w-0 rounded border border-[#E5E3DD] bg-[#F7F6F3] px-2 py-1 text-[11px] text-[#1C1B19]"
                      >
                        <option value="">بدون اتصال به سنگ</option>
                        {inventory.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.stoneName}
                          </option>
                        ))}
                      </select>
                      {confirmDeleteId === item.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteVaultItem(item.id)}
                          className="px-2 py-1 text-[10px] font-medium bg-[#B91C1C] text-white rounded cursor-pointer"
                        >
                          تأیید
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label="حذف فایل"
                          className="p-1.5 text-[#66625A] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {item.kind === 'image' && onSetInventoryImage && (item.linkedInventoryId || selectedLinkStoneId) && (
                      <button
                        type="button"
                        disabled={settingPhotoId === item.id}
                        onClick={() => void handleApplyAsProductPhoto(item)}
                        className="w-full inline-flex items-center justify-center gap-1 rounded border border-[#E5E3DD] bg-white px-2 py-1 text-[11px] font-medium text-[#1F4E46] hover:bg-[#F7F6F3] disabled:opacity-60 cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        {settingPhotoId === item.id ? 'در حال ثبت...' : 'تنظیم به‌عنوان عکس محصول'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5 pt-1 border-t border-[#E5E3DD] text-[11px] text-[#66625A]">
                    <div className="flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-[#1F4E46]" />
                      <span className="truncate">پوشه: {item.linkedStoneName || folderName}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleImportFolderFileToVault(item.id)}
                        className="flex-1 rounded border border-[#E5E3DD] bg-white px-2 py-1 text-[10px] font-medium text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer whitespace-nowrap"
                      >
                        ذخیره در گالری
                      </button>
                      {item.kind === 'image' && onSetInventoryImage && (
                        <button
                          type="button"
                          disabled={settingPhotoId === item.id}
                          onClick={() => void handleApplyAsProductPhoto(item)}
                          className="flex-1 rounded bg-[#1F4E46] px-2 py-1 text-[10px] font-medium text-white hover:bg-[#173D36] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                        >
                          {settingPhotoId === item.id ? 'در حال ثبت...' : 'عکس محصول'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Modal for Image & Video */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#1C1B19]/80 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl bg-white border border-[#E5E3DD] overflow-hidden shadow-2xl animate-fade-in"
          >
            <div className="px-4 py-3 border-b border-[#E5E3DD] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#1C1B19] truncate">{previewItem.name}</div>
                <div className="text-[11px] text-[#66625A]">
                  {previewItem.linkedStoneName ? `مرتبط با: ${previewItem.linkedStoneName} · ` : ''}
                  {formatBytesFa(previewItem.size)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="بستن پیش‌نمایش"
                className="p-1.5 text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-[#121210] flex items-center justify-center max-h-[75vh] overflow-hidden">
              {previewItem.kind === 'image' ? (
                <img src={previewItem.url} alt={previewItem.name} className="max-h-[75vh] w-auto object-contain" />
              ) : (
                <video src={previewItem.url} controls autoPlay className="max-h-[75vh] w-full" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
