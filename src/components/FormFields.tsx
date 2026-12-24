import { formatJalali, formatToman } from '../lib/jalali';
import { JalaliDatePicker, JalaliTimeSelect } from './JalaliDatePicker';

const inputBase =
  'w-full rounded-md border border-[#E5E3DD] bg-white px-3 py-2 text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:border-[#1F4E46] focus:outline-none focus:ring-2 focus:ring-[#1F4E46]/15 transition-colors';

export function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs font-medium text-[#1C1B19]">
          {label}
          {required && <span className="text-[#B91C1C] mr-1">*</span>}
        </span>
        {hint && <span className="text-[11px] text-[#66625A] tabular-nums">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  required,
  dir,
  className = '',
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  dir?: 'rtl' | 'ltr';
  className?: string;
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      required={required}
      dir={dir}
      className={`${inputBase} ${className}`}
    />
  );
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 3,
  maxLength,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      maxLength={maxLength}
      className={`${inputBase} resize-y leading-relaxed`}
    />
  );
}

export function SelectInput<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (val: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={`${inputBase} cursor-pointer`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function MoneyInput({
  label,
  value,
  onChange,
  placeholder = '0',
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label} hint={value > 0 ? formatToman(value) : undefined}>
      <input
        type="number"
        min={0}
        step="any"
        value={value === 0 ? '' : value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        placeholder={placeholder}
        dir="ltr"
        className={`${inputBase} font-mono tabular-nums text-left`}
      />
    </Field>
  );
}

export function NumberInput({
  value,
  onChange,
  placeholder = '0',
  min = 0,
  step = 'any',
}: {
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
  min?: number;
  step?: string | number;
}) {
  return (
    <input
      type="number"
      min={min}
      step={step}
      value={value === 0 ? '' : value}
      onChange={(e) => onChange(Math.max(min, Number(e.target.value) || 0))}
      placeholder={placeholder}
      dir="ltr"
      className={`${inputBase} font-mono tabular-nums text-left`}
    />
  );
}

export function DateField({
  label,
  value,
  onChange,
  allowClear = true,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  allowClear?: boolean;
}) {
  return (
    <div className="block">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs font-medium text-[#1C1B19]">{label}</span>
        <span className="text-[11px] text-[#66625A] tabular-nums">
          {value ? formatJalali(value, true) : 'انتخاب نشده'}
        </span>
      </div>
      <JalaliDatePicker value={value} onChange={onChange} allowClear={allowClear} />
    </div>
  );
}

export function JalaliDateTimeField({
  dateLabel = 'تاریخ شمسی',
  timeLabel = 'ساعت (۲۴ ساعته)',
  dateValue,
  timeValue,
  onDateChange,
  onTimeChange,
}: {
  dateLabel?: string;
  timeLabel?: string;
  dateValue: string;
  timeValue: string;
  onDateChange: (isoDate: string) => void;
  onTimeChange: (hhmm: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="sm:col-span-2">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-medium text-[#1C1B19]">{dateLabel}</span>
          <span className="text-[11px] text-[#66625A] tabular-nums">
            {dateValue ? formatJalali(dateValue, true) : 'انتخاب نشده'}
          </span>
        </div>
        <JalaliDatePicker
          value={dateValue}
          onChange={onDateChange}
          allowClear={false}
          includeTime
          timeValue={timeValue}
          onTimeChange={onTimeChange}
        />
      </div>
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-medium text-[#1C1B19]">{timeLabel}</span>
        </div>
        <JalaliTimeSelect value={timeValue} onChange={onTimeChange} />
      </div>
    </div>
  );
}

export function MultiToggleGroup({
  options,
  selected,
  onChange,
}: {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (item: string) => {
    if (selected.includes(item)) {
      onChange(selected.filter((x) => x !== item));
    } else if (selected.length < 10) {
      onChange([...selected, item]);
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = selected.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[#1F4E46] border-[#1F4E46] text-white'
                : 'bg-white border-[#E5E3DD] text-[#66625A] hover:border-[#1C1B19]/30 hover:text-[#1C1B19]'
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

export function StatusText({
  tone,
  children,
}: {
  tone: 'neutral' | 'success' | 'warning' | 'danger' | 'accent';
  children: React.ReactNode;
}) {
  const cls = {
    neutral: 'text-[#66625A]',
    success: 'text-[#15803D]',
    warning: 'text-[#B45309]',
    danger: 'text-[#B91C1C]',
    accent: 'text-[#1F4E46]',
  }[tone];
  return <span className={`text-xs font-medium whitespace-nowrap ${cls}`}>{children}</span>;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-16 px-6 text-center bg-white border border-[#E5E3DD]">
      <h3 className="text-base font-semibold text-[#1C1B19]">{title}</h3>
      <p className="mt-2 text-sm text-[#66625A] max-w-md mx-auto leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center justify-center rounded-md bg-[#1F4E46] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-white border border-[#E5E3DD] overflow-hidden">
      <div className="divide-y divide-[#E5E3DD]">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid gap-4 px-5 py-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((__, c) => (
              <div key={c} className="h-4 rounded bg-[#ECE9E2] animate-pulse" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
