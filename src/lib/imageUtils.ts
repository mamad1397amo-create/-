import { LIMITS } from '../types/crm';

export function isSupportedImageFile(file: File): boolean {
  return /^image\/(jpeg|jpg|png|webp)$/i.test(file.type);
}

/**
 * Compresses a user-selected image client-side via Canvas into a compact JPEG Data URL
 * guaranteed to fit inside Firestore's safe thumbnail cap (<= 200,000 chars).
 */
export async function compressProductImage(file: File, maxDimension = 560): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('فقط فایل تصویری مجاز است.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('خواندن تصویر انجام نشد.'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('پردازش تصویر در این مرورگر در دسترس نیست.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const attempts: Array<{ quality: number; shrink: number }> = [
      { quality: 0.78, shrink: 1 },
      { quality: 0.65, shrink: 1 },
      { quality: 0.55, shrink: 0.8 },
      { quality: 0.45, shrink: 0.65 },
    ];

    for (const attempt of attempts) {
      let targetCanvas = canvas;
      if (attempt.shrink < 1) {
        const sc = document.createElement('canvas');
        sc.width = Math.max(1, Math.round(width * attempt.shrink));
        sc.height = Math.max(1, Math.round(height * attempt.shrink));
        const sctx = sc.getContext('2d');
        if (sctx) {
          sctx.fillStyle = '#ffffff';
          sctx.fillRect(0, 0, sc.width, sc.height);
          sctx.drawImage(canvas, 0, 0, sc.width, sc.height);
          targetCanvas = sc;
        }
      }
      const dataUrl = targetCanvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= LIMITS.imageDataUrl) {
        return dataUrl;
      }
    }

    throw new Error('حجم تصویر پس از فشرده‌سازی همچنان بیش از حد مجاز است.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function formatBytesFa(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '۰ بایت';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', '/')} مگابایت`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} کیلوبایت`;
  }
  return `${Math.round(bytes)} بایت`;
}
