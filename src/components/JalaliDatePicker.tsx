import { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import {
  formatJalaliShortFromParts,
  formatTimeFa,
  getJalaliFirstWeekday,
  getJalaliMonthDays,
  getTodayIso,
  isoToJalaliParts,
  JALALI_MONTH_NAMES,
  JALALI_WEEKDAYS_SHORT,
  jalaliPartsToIso,
  sanitizeTimeInput,
  toPersianDigits,
} from '../lib/jalali';

interface JalaliDatePickerProps {
  value: string; // YYYY-MM-DD (Gregorian ISO stored internally)
  onChange: (isoDate: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  includeTime?: boolean;
  timeValue?: string; // HH:MM
  onTimeChange?: (hhmm: string) => void;
}

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const QUICK_TIMES = ['08:00', '09:00', '10:30', '12:00', '14:00', '16:00', '18:00', '20:00'];

export function JalaliDatePicker({
  value,
  onChange,
  placeholder = 'انتخاب تاریخ شمسی...',
  allowClear = true,
  includeTime = false,
  timeValue = '09:00',
  onTimeChange,
}: JalaliDatePickerProps) {
  const [open, setOpen] = useState(false);

  const todayIso = getTodayIso();
  const todayParts = useMemo(() => isoToJalaliParts(todayIso) || { jy: 1405, jm: 1, jd: 1 }, [todayIso]);
  const selectedParts = useMemo(() => isoToJalaliParts(value), [value]);

  const [viewYear, setViewYear] = useState<number>(selectedParts?.jy ?? todayParts.jy);
  const [viewMonth, setViewMonth] = useState<number>(selectedParts?.jm ?? todayParts.jm);

  useEffect(() => {
    if (!open) return;
    const base = isoToJalaliParts(value) || todayParts;
    setViewYear(base.jy);
    setViewMonth(base.jm);
  }, [open, value, todayParts]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const years = useMemo(() => {
    const start = Math.min(todayParts.jy - 10, viewYear - 2);
    const end = Math.max(todayParts.jy + 12, viewYear + 2);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [todayParts.jy, viewYear]);

  const daysInMonth = getJalaliMonthDays(viewYear, viewMonth);
  const firstWeekday = getJalaliFirstWeekday(viewYear, viewMonth);

  const cells: Array<number | null> = useMemo(() => {
    const list: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) list.push(d);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [firstWeekday, daysInMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const iso = jalaliPartsToIso(viewYear, viewMonth, day);
    onChange(iso);
    if (!includeTime) {
      setOpen(false);
    }
  };

  const safeTime = sanitizeTimeInput(timeValue, '09:00');
  const [curHour, curMinute] = safeTime.split(':');

  const displayLabel = selectedParts
    ? `${formatJalaliShortFromParts(selectedParts.jy, selectedParts.jm, selectedParts.jd)} — ${toPersianDigits(selectedParts.jd)} ${JALALI_MONTH_NAMES[selectedParts.jm - 1]}`
    : '';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19] hover:border-[#1F4E46]/50 focus:border-[#1F4E46] focus:outline-none focus:ring-2 focus:ring-[#1F4E46]/15 transition-colors flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className={`truncate tabular-nums ${displayLabel ? 'text-[#1C1B19]' : 'text-[#9A958B]'}`}>
          {displayLabel || placeholder}
          {includeTime && displayLabel ? ` · ساعت ${formatTimeFa(safeTime)}` : ''}
        </span>
        <Calendar className="h-4 w-4 text-[#1F4E46] shrink-0" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#1C1B19]/35 backdrop-blur-[1px]"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="انتخابگر تاریخ شمسی"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] bg-white border border-[#E5E3DD] rounded-md shadow-2xl overflow-hidden animate-fade-in"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-[#E5E3DD] bg-[#F7F6F3] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[#1F4E46]" />
                <span className="text-xs font-semibold text-[#1C1B19]">
                  {includeTime ? 'انتخاب تاریخ و ساعت شمسی' : 'تقویم شمسی'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="بستن تقویم"
                className="p-1 text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Month / Year nav */}
            <div className="px-3 py-3 flex items-center justify-between gap-2 border-b border-[#E5E3DD]">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="ماه قبل"
                className="p-1.5 rounded border border-[#E5E3DD] text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-1.5 flex-1 justify-center">
                <select
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  aria-label="انتخاب ماه شمسی"
                  className="rounded border border-[#E5E3DD] bg-white px-2 py-1 text-xs font-medium text-[#1C1B19] cursor-pointer"
                >
                  {JALALI_MONTH_NAMES.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  aria-label="انتخاب سال شمسی"
                  className="rounded border border-[#E5E3DD] bg-white px-2 py-1 text-xs font-medium text-[#1C1B19] tabular-nums cursor-pointer"
                >
                  {years.map((yr) => (
                    <option key={yr} value={yr}>
                      {toPersianDigits(yr)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={goNextMonth}
                aria-label="ماه بعد"
                className="p-1.5 rounded border border-[#E5E3DD] text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday header */}
            <div className="grid grid-cols-7 px-3 pt-2.5 pb-1 text-center text-[11px] font-medium text-[#66625A]">
              {JALALI_WEEKDAYS_SHORT.map((wd, idx) => (
                <div key={wd} className={idx === 6 ? 'text-[#B91C1C]' : ''}>
                  {wd}
                </div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-1 px-3 pb-3">
              {cells.map((day, idx) => {
                if (day === null) return <div key={`empty-${idx}`} />;
                const isSelected =
                  selectedParts !== null &&
                  selectedParts.jy === viewYear &&
                  selectedParts.jm === viewMonth &&
                  selectedParts.jd === day;
                const isToday =
                  todayParts.jy === viewYear &&
                  todayParts.jm === viewMonth &&
                  todayParts.jd === day;
                const isFriday = idx % 7 === 6;

                return (
                  <button
                    key={`d-${day}`}
                    type="button"
                    onClick={() => handleSelectDay(day)}
                    className={`h-9 rounded text-xs tabular-nums transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1F4E46] text-white font-semibold'
                        : isToday
                          ? 'border border-[#1F4E46] text-[#1F4E46] font-semibold hover:bg-[#F7F6F3]'
                          : isFriday
                            ? 'text-[#B91C1C] hover:bg-[#FEF2F2]'
                            : 'text-[#1C1B19] hover:bg-[#ECE9E2]'
                    }`}
                  >
                    {toPersianDigits(day)}
                  </button>
                );
              })}
            </div>

            {/* Optional time picker */}
            {includeTime && onTimeChange && (
              <div className="px-3 py-3 border-t border-[#E5E3DD] bg-[#F7F6F3] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1C1B19]">
                    <Clock className="h-3.5 w-3.5 text-[#1F4E46]" />
                    ساعت هشدار (۲۴ ساعته)
                  </span>
                  <div className="flex items-center gap-1" dir="ltr">
                    <select
                      value={curHour}
                      onChange={(e) => onTimeChange(`${e.target.value}:${curMinute}`)}
                      aria-label="ساعت"
                      className="rounded border border-[#E5E3DD] bg-white px-2 py-1 text-xs font-mono tabular-nums text-[#1C1B19] cursor-pointer"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h} value={h}>
                          {toPersianDigits(h)}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs font-bold text-[#66625A]">:</span>
                    <select
                      value={curMinute}
                      onChange={(e) => onTimeChange(`${curHour}:${e.target.value}`)}
                      aria-label="دقیقه"
                      className="rounded border border-[#E5E3DD] bg-white px-2 py-1 text-xs font-mono tabular-nums text-[#1C1B19] cursor-pointer"
                    >
                      {MINUTE_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {toPersianDigits(m)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {QUICK_TIMES.map((qt) => (
                    <button
                      key={qt}
                      type="button"
                      onClick={() => onTimeChange(qt)}
                      className={`py-1 rounded text-[11px] tabular-nums border cursor-pointer ${
                        safeTime === qt
                          ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                          : 'bg-white border-[#E5E3DD] text-[#66625A] hover:text-[#1C1B19]'
                      }`}
                    >
                      {toPersianDigits(qt)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="px-3 py-2.5 border-t border-[#E5E3DD] bg-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onChange(todayIso);
                    setViewYear(todayParts.jy);
                    setViewMonth(todayParts.jm);
                    if (!includeTime) setOpen(false);
                  }}
                  className="rounded border border-[#E5E3DD] bg-[#F7F6F3] px-2.5 py-1.5 text-xs font-medium text-[#1F4E46] hover:bg-[#ECE9E2] cursor-pointer"
                >
                  امروز
                </button>
                {allowClear && value && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      setOpen(false);
                    }}
                    className="rounded border border-[#E5E3DD] bg-white px-2.5 py-1.5 text-xs text-[#66625A] hover:text-[#B91C1C] cursor-pointer"
                  >
                    پاک کردن
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded bg-[#1F4E46] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#173D36] cursor-pointer"
              >
                تأیید
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function JalaliTimeSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (hhmm: string) => void;
}) {
  const safe = sanitizeTimeInput(value, '09:00');
  const [hour, minute] = safe.split(':');
  return (
    <div className="flex items-center gap-1.5 rounded-md border border-[#E5E3DD] bg-white px-3 py-1.5" dir="ltr">
      <select
        value={hour}
        onChange={(e) => onChange(`${e.target.value}:${minute}`)}
        aria-label="ساعت"
        className="flex-1 bg-transparent text-sm font-mono tabular-nums text-[#1C1B19] focus:outline-none cursor-pointer text-center"
      >
        {HOUR_OPTIONS.map((h) => (
          <option key={h} value={h}>
            {toPersianDigits(h)}
          </option>
        ))}
      </select>
      <span className="text-sm font-bold text-[#66625A]">:</span>
      <select
        value={minute}
        onChange={(e) => onChange(`${hour}:${e.target.value}`)}
        aria-label="دقیقه"
        className="flex-1 bg-transparent text-sm font-mono tabular-nums text-[#1C1B19] focus:outline-none cursor-pointer text-center"
      >
        {MINUTE_OPTIONS.map((m) => (
          <option key={m} value={m}>
            {toPersianDigits(m)}
          </option>
        ))}
      </select>
      <Clock className="h-4 w-4 text-[#1F4E46] shrink-0" />
    </div>
  );
}
