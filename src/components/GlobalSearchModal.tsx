import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Building2, FileText, Layers, ReceiptText, Search, Users, X } from 'lucide-react';
import { Buyer, CustomReminder, Deal, Inquiry, InventoryItem, NavSection, Supplier } from '../types/crm';
import { formatJalali, formatTimeFa, formatToman, toPersianDigits } from '../lib/jalali';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
  reminders?: CustomReminder[];
  onNavigate: (section: NavSection) => void;
}

interface SearchHit {
  id: string;
  section: NavSection;
  groupLabel: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function GlobalSearchModal({
  open,
  onClose,
  suppliers,
  buyers,
  inventory,
  inquiries,
  deals,
  reminders = [],
  onNavigate,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: SearchHit[] = [];

    for (const s of suppliers) {
      if (
        s.companyName.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.stoneTypes.join(' ').toLowerCase().includes(q)
      ) {
        results.push({
          id: `s_${s.id}`,
          section: 'suppliers',
          groupLabel: 'تأمین‌کننده',
          title: s.companyName,
          subtitle: `${s.contactPerson || '—'} · ${s.city || '—'}`,
          icon: Building2,
        });
      }
    }

    for (const b of buyers) {
      if (
        b.companyName.toLowerCase().includes(q) ||
        b.contactPerson.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.neededProducts.toLowerCase().includes(q) ||
        b.deliveryLocation.toLowerCase().includes(q)
      ) {
        results.push({
          id: `b_${b.id}`,
          section: 'buyers',
          groupLabel: 'خریدار',
          title: b.companyName,
          subtitle: `${b.contactPerson || '—'} · ${b.neededProducts || '—'}`,
          icon: Users,
        });
      }
    }

    for (const i of inventory) {
      if (
        i.stoneName.toLowerCase().includes(q) ||
        i.bundleCode.toLowerCase().includes(q) ||
        i.quarryOrigin.toLowerCase().includes(q) ||
        i.supplierName.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q)
      ) {
        results.push({
          id: `i_${i.id}`,
          section: 'inventory',
          groupLabel: 'موجودی سنگ',
          title: i.stoneName,
          subtitle: `پالت ${i.bundleCode || '—'} · ${formatToman(i.unitPrice)}`,
          icon: Layers,
        });
      }
    }

    for (const inq of inquiries) {
      if (
        inq.inquiryCode.toLowerCase().includes(q) ||
        inq.buyerName.toLowerCase().includes(q) ||
        inq.requestedProduct.toLowerCase().includes(q) ||
        inq.selectedSupplierName.toLowerCase().includes(q)
      ) {
        results.push({
          id: `q_${inq.id}`,
          section: 'inquiries',
          groupLabel: 'استعلام',
          title: `${inq.inquiryCode} — ${inq.buyerName || 'خریدار'}`,
          subtitle: inq.requestedProduct,
          icon: FileText,
        });
      }
    }

    for (const d of deals) {
      if (
        d.dealCode.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        d.buyerName.toLowerCase().includes(q) ||
        d.supplierName.toLowerCase().includes(q) ||
        d.checkNumber.toLowerCase().includes(q)
      ) {
        results.push({
          id: `d_${d.id}`,
          section: 'deals',
          groupLabel: 'معامله مالی',
          title: `${d.dealCode} — ${d.title}`,
          subtitle: `فروش: ${formatToman(d.saleAmount)}${d.checkNumber ? ` · چک ${d.checkNumber}` : ''}`,
          icon: ReceiptText,
        });
      }
    }

    for (const r of reminders) {
      if (
        r.title.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q) ||
        r.targetLabel.toLowerCase().includes(q)
      ) {
        results.push({
          id: `r_${r.id}`,
          section: 'alerts',
          groupLabel: 'هشدار و یادآور',
          title: r.title,
          subtitle: `${formatJalali(r.dueDate)} · ساعت ${formatTimeFa(r.dueTime)}${r.targetLabel ? ` · ${r.targetLabel}` : ''}`,
          icon: Bell,
        });
      }
    }

    return results.slice(0, 20);
  }, [query, suppliers, buyers, inventory, inquiries, deals, reminders]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[75] flex items-start justify-center pt-[10vh] p-4 bg-[#1C1B19]/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-[#E5E3DD] shadow-2xl overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E5E3DD]">
          <Search className="h-4 w-4 text-[#66625A] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (hits.length === 0) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (prev + 1) % hits.length);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (prev - 1 + hits.length) % hits.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const picked = hits[activeIndex] || hits[0];
                if (picked) {
                  onNavigate(picked.section);
                  onClose();
                }
              }
            }}
            placeholder="جستجوی سریع در همه ۵ جدول و هشدارها (نام سنگ، خریدار، چک، یادآور)..."
            className="flex-1 bg-transparent text-sm text-[#1C1B19] placeholder:text-[#9A958B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جستجو"
            className="p-1 text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-[#E5E3DD]">
          {!query.trim() ? (
            <div className="px-5 py-8 text-center text-xs text-[#66625A] leading-relaxed">
              نام سنگبری، خریدار، شماره پالت، معدن، شماره چک یا تلفن را تایپ کنید تا بین تمام ۵ جدول به‌سرعت پیدا شود.
            </div>
          ) : hits.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[#66625A]">
              نتیجه‌ای برای «{query}» پیدا نشد.
            </div>
          ) : (
            hits.map((h, idx) => {
              const Icon = h.icon;
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={h.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onNavigate(h.section);
                    onClose();
                  }}
                  className={`w-full px-5 py-3 text-right transition-colors flex items-start gap-3 cursor-pointer ${
                    isHighlighted ? 'bg-[#F7F6F3]' : 'hover:bg-[#F7F6F3]'
                  }`}
                >
                  <Icon className="h-4 w-4 text-[#1F4E46] mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#1C1B19] truncate">{h.title}</span>
                      <span className="text-[11px] text-[#66625A] shrink-0">{h.groupLabel}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#66625A] truncate">{h.subtitle}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#F7F6F3] border-t border-[#E5E3DD] flex items-center justify-between text-[11px] text-[#66625A]">
          <span>{query.trim() ? `${toPersianDigits(hits.length)} نتیجه` : 'میانبر کیبورد: Ctrl+K'}</span>
          <span>ESC برای بستن</span>
        </div>
      </div>
    </div>
  );
}
