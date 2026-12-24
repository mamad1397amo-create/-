import { Bell, ChevronDown, ChevronUp } from 'lucide-react';
import { addDaysIso, getNowTimeHHMM } from '../lib/jalali';
import {
  LIMITS,
  REMINDER_PRIORITY_LABELS,
  ReminderPriority,
} from '../types/crm';
import { Field, JalaliDateTimeField, SelectInput, TextInput } from './FormFields';

export interface InlineReminderDraft {
  enabled: boolean;
  title: string;
  dueDate: string;
  dueTime: string;
  priority: ReminderPriority;
  notes: string;
}

export function createEmptyInlineReminder(defaultDate?: string): InlineReminderDraft {
  return {
    enabled: false,
    title: '',
    dueDate: defaultDate || addDaysIso(1),
    dueTime: getNowTimeHHMM(60),
    priority: 'normal',
    notes: '',
  };
}

interface InlineReminderSectionProps {
  draft: InlineReminderDraft;
  onChange: (next: InlineReminderDraft) => void;
  defaultTitlePlaceholder?: string;
}

export function InlineReminderSection({
  draft,
  onChange,
  defaultTitlePlaceholder = 'مثلاً: تماس و پیگیری نهایی این مورد',
}: InlineReminderSectionProps) {
  return (
    <div className="border border-[#E5E3DD] rounded-md bg-[#F7F6F3] overflow-hidden">
      <button
        type="button"
        onClick={() => onChange({ ...draft, enabled: !draft.enabled })}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-right hover:bg-[#ECE9E2]/60 transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1C1B19]">
          <Bell className={`h-4 w-4 ${draft.enabled ? 'text-[#1F4E46]' : 'text-[#66625A]'}`} />
          تنظیم هشدار دقیق برای این مورد (اختیاری)
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#66625A]">
          {draft.enabled ? 'فعال' : 'غیرفعال'}
          {draft.enabled ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {draft.enabled && (
        <div className="p-4 border-t border-[#E5E3DD] bg-white space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Field label="عنوان هشدار">
                <TextInput
                  value={draft.title}
                  onChange={(title) => onChange({ ...draft, title })}
                  placeholder={defaultTitlePlaceholder}
                  maxLength={LIMITS.reminderTitle}
                />
              </Field>
            </div>
            <Field label="اولویت">
              <SelectInput<ReminderPriority>
                value={draft.priority}
                onChange={(priority) => onChange({ ...draft, priority })}
                options={(Object.keys(REMINDER_PRIORITY_LABELS) as ReminderPriority[]).map((k) => ({
                  value: k,
                  label: REMINDER_PRIORITY_LABELS[k],
                }))}
              />
            </Field>
          </div>

          <JalaliDateTimeField
            dateLabel="تاریخ هشدار (شمسی)"
            timeLabel="ساعت هشدار"
            dateValue={draft.dueDate}
            timeValue={draft.dueTime}
            onDateChange={(dueDate) => onChange({ ...draft, dueDate })}
            onTimeChange={(dueTime) => onChange({ ...draft, dueTime })}
          />

          <Field label="توضیح کوتاه یادآور">
            <TextInput
              value={draft.notes}
              onChange={(notes) => onChange({ ...draft, notes })}
              placeholder="نکته مهم هنگام نمایش اعلان..."
              maxLength={LIMITS.reminderNotes}
            />
          </Field>
        </div>
      )}
    </div>
  );
}
