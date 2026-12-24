import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatLiveClock } from '../lib/jalali';

export function LiveClock({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const { weekday, dateStr, timeStr } = formatLiveClock(now);

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 text-[11px] text-[#66625A] tabular-nums whitespace-nowrap">
        <Clock className="h-3 w-3 text-[#1F4E46] shrink-0" />
        <span>{dateStr}</span>
        <span>·</span>
        <span className="font-medium text-[#1C1B19]">{timeStr}</span>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-2 rounded-md border border-[#E5E3DD] bg-[#F7F6F3] px-3 py-1.5 text-xs text-[#66625A] tabular-nums whitespace-nowrap"
      title={`${weekday}، ${dateStr} — ساعت ${timeStr}`}
    >
      <Clock className="h-3.5 w-3.5 text-[#1F4E46] shrink-0" />
      <span className="hidden 2xl:inline">{weekday}،</span>
      <span>{dateStr}</span>
      <span className="text-[#9A958B]">|</span>
      <span className="font-semibold text-[#1C1B19] min-w-[60px] text-center">{timeStr}</span>
    </div>
  );
}
