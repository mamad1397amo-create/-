import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-5 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-md border bg-white px-4 py-3 text-sm shadow-lg animate-fade-in ${
            t.kind === 'error' ? 'border-[#B91C1C]/40 text-[#991B1B]' : 'border-[#E5E3DD] text-[#1C1B19]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {t.kind === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
            )}
            <span className="leading-snug">{t.text}</span>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="بستن اعلان"
            className="text-[#66625A] hover:text-[#1C1B19] shrink-0 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
