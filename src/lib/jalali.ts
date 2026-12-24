const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

export function formatToman(amount: number, withUnit = true): string {
  const n = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('en-US').format(Math.abs(n));
  const sign = n < 0 ? '−' : '';
  const fa = `${sign}${toPersianDigits(formatted)}`;
  return withUnit ? `${fa} تومان` : fa;
}

export function formatCompactToman(amount: number): string {
  const n = Number(amount) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${toPersianDigits((abs / 1_000_000_000).toFixed(2).replace(/\.00$/, ''))} میلیارد`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${toPersianDigits((abs / 1_000_000).toFixed(1).replace(/\.0$/, ''))} میلیون`;
  }
  if (abs >= 1_000) {
    return `${sign}${toPersianDigits(Math.round(abs / 1_000))} هزار`;
  }
  return `${sign}${toPersianDigits(Math.round(abs))}`;
}

export function formatNumberFa(value: number, decimals = 0): string {
  const n = Number.isFinite(value) ? value : 0;
  const fixed = decimals > 0 ? n.toFixed(decimals).replace(/\.?0+$/, '') : String(Math.round(n));
  const parts = fixed.split('.');
  parts[0] = new Intl.NumberFormat('en-US').format(Number(parts[0] || 0));
  return toPersianDigits(parts.join('.'));
}

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysIso(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysDiffFromToday(isoDate: string): number | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const today = new Date(`${getTodayIso()}T00:00:00`);
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatJalali(isoDate: string, includeMonthName = false): string {
  if (!isoDate) return '—';
  const match = /^\d{4}-\d{2}-\d{2}$/.test(isoDate);
  const d = match ? new Date(`${isoDate}T12:00:00`) : new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  try {
    if (includeMonthName) {
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(d);
    }
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return isoDate;
  }
}

export function formatRelativeDaysFa(isoDate: string): string {
  const diff = daysDiffFromToday(isoDate);
  if (diff === null) return 'تاریخ نامشخص';
  if (diff === 0) return 'امروز';
  if (diff > 0) return `${toPersianDigits(diff)} روز مانده`;
  return `${toPersianDigits(Math.abs(diff))} روز گذشته`;
}

export function sanitizeDateInput(raw: string): string {
  const latin = toLatinDigits(raw.trim());
  if (!latin) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(latin)) return latin;
  return '';
}

export function clampStr(raw: string, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

export function clampNum(raw: unknown, min: number, max: number): number {
  const cleaned = typeof raw === 'string' ? toLatinDigits(raw).replace(/[,٬\s]/g, '') : raw;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}
