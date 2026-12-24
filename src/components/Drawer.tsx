import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide = false,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="fixed inset-0 bg-[#1C1B19]/25 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
      />
      <aside
        className={`relative z-10 flex h-full w-full flex-col bg-white border-r border-[#E5E3DD] shadow-2xl animate-drawer-in ${
          wide ? 'max-w-2xl' : 'max-w-xl'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E3DD] px-6 py-5 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#1C1B19] leading-snug">{title}</h2>
            {subtitle && (
              <p className="mt-1 text-xs text-[#66625A] leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E5E3DD] text-[#66625A] hover:bg-[#F7F6F3] hover:text-[#1C1B19] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <div className="flex items-center justify-between gap-3 border-t border-[#E5E3DD] bg-[#F7F6F3]/60 px-6 py-4 shrink-0">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
}
