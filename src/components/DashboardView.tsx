import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Clock, Database, FileSpreadsheet } from 'lucide-react';
import {
  Buyer,
  CustomReminder,
  Deal,
  INQUIRY_STATUS_LABELS,
  Inquiry,
  InventoryItem,
  NavSection,
  SETTLEMENT_STATUS_LABELS,
  SmartAlert,
  Supplier,
  computeDealMetrics,
} from '../types/crm';
import {
  combineIsoDateAndTime,
  formatCompactToman,
  formatJalali,
  formatJalaliDateTime,
  formatNumberFa,
  formatTimeFa,
  formatToman,
  parseAnyTimestamp,
  toPersianDigits,
} from '../lib/jalali';
import { StatusText } from './FormFields';

interface DashboardViewProps {
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
  alerts: SmartAlert[];
  reminders?: CustomReminder[];
  seeding: boolean;
  onEnterDemoMode: () => void;
  onNavigate: (section: NavSection) => void;
  onExportAll: () => void;
}

export function DashboardView({
  suppliers,
  buyers,
  inventory,
  inquiries,
  deals,
  alerts,
  reminders = [],
  seeding,
  onEnterDemoMode,
  onNavigate,
  onExportAll,
}: DashboardViewProps) {
  const isEmpty =
    suppliers.length === 0 &&
    buyers.length === 0 &&
    inventory.length === 0 &&
    inquiries.length === 0 &&
    deals.length === 0 &&
    reminders.length === 0;

  const stats = useMemo(() => {
    const availableArea = inventory
      .filter((i) => i.status === 'available')
      .reduce((sum, i) => sum + (Number(i.areaSqm) || 0), 0);
    const inventoryValue = inventory
      .filter((i) => i.status === 'available')
      .reduce((sum, i) => sum + (Number(i.areaSqm) || 0) * (Number(i.unitPrice) || 0), 0);
    const openInquiries = inquiries.filter((q) => ['new', 'quoting', 'sent'].includes(q.status)).length;

    let totalSale = 0;
    let totalProfit = 0;
    let totalReceivables = 0;
    let totalPayables = 0;

    for (const deal of deals) {
      const m = computeDealMetrics(deal);
      totalSale += deal.saleAmount;
      totalProfit += m.netProfit;
      totalReceivables += m.receivableBalance;
      totalPayables += m.supplierDebt;
    }

    return {
      availableArea,
      inventoryValue,
      openInquiries,
      totalSale,
      totalProfit,
      totalReceivables,
      totalPayables,
    };
  }, [inventory, inquiries, deals]);

  const financialChartData = useMemo(() => {
    return deals.slice(0, 6).map((d) => {
      const m = computeDealMetrics(d);
      return {
        name: d.dealCode,
        فروش: Math.round(d.saleAmount / 1_000_000),
        خرید: Math.round((d.purchaseAmount + d.expenses) / 1_000_000),
        سود: Math.round(m.netProfit / 1_000_000),
      };
    });
  }, [deals]);

  const activeReminders = useMemo(
    () =>
      [...reminders]
        .filter((r) => r.status !== 'done')
        .sort((a, b) => `${a.dueDate}T${a.dueTime}`.localeCompare(`${b.dueDate}T${b.dueTime}`)),
    [reminders],
  );
  const totalAlertsCount = alerts.length + activeReminders.length;
  const urgentAlerts = alerts.slice(0, Math.max(2, 5 - Math.min(2, activeReminders.length)));

  const recentActivity = useMemo(() => {
    const items: Array<{
      id: string;
      tableLabel: string;
      section: NavSection;
      title: string;
      subtitle: string;
      timestamp: unknown;
      sortMs: number;
    }> = [];

    for (const s of suppliers) {
      const ts = s.updatedAt || s.createdAt;
      items.push({
        id: `sup_${s.id}`,
        tableLabel: 'تأمین‌کننده',
        section: 'suppliers',
        title: s.companyName,
        subtitle: s.city || s.contactPerson || '—',
        timestamp: ts,
        sortMs: parseAnyTimestamp(ts)?.getTime() ?? 0,
      });
    }
    for (const b of buyers) {
      const ts = b.updatedAt || b.createdAt;
      items.push({
        id: `buy_${b.id}`,
        tableLabel: 'خریدار',
        section: 'buyers',
        title: b.companyName,
        subtitle: b.neededProducts || b.deliveryLocation || '—',
        timestamp: ts,
        sortMs: parseAnyTimestamp(ts)?.getTime() ?? 0,
      });
    }
    for (const inv of inventory) {
      const ts = inv.updatedAt || inv.createdAt;
      items.push({
        id: `inv_${inv.id}`,
        tableLabel: 'موجودی سنگ',
        section: 'inventory',
        title: inv.stoneName,
        subtitle: `${inv.quarryOrigin || '—'} · ${inv.bundleCode || 'بدون کد بسته'}`,
        timestamp: ts,
        sortMs: parseAnyTimestamp(ts)?.getTime() ?? 0,
      });
    }
    for (const q of inquiries) {
      const ts = q.updatedAt || q.createdAt;
      items.push({
        id: `inq_${q.id}`,
        tableLabel: 'استعلام',
        section: 'inquiries',
        title: `${q.inquiryCode} — ${q.buyerName || 'خریدار'}`,
        subtitle: q.requestedProduct,
        timestamp: ts,
        sortMs: parseAnyTimestamp(ts)?.getTime() ?? 0,
      });
    }
    for (const d of deals) {
      const ts = d.updatedAt || d.createdAt;
      items.push({
        id: `dl_${d.id}`,
        tableLabel: 'معامله مالی',
        section: 'deals',
        title: `${d.dealCode} — ${d.title}`,
        subtitle: d.buyerName || d.supplierName || '—',
        timestamp: ts,
        sortMs: parseAnyTimestamp(ts)?.getTime() ?? 0,
      });
    }

    return items
      .filter((x) => x.sortMs > 0)
      .sort((a, b) => b.sortMs - a.sortMs)
      .slice(0, 6);
  }, [suppliers, buyers, inventory, inquiries, deals]);

  if (isEmpty) {
    return (
      <div className="space-y-8 animate-fade-in">
        <div className="bg-white border border-[#E5E3DD] p-8 md:p-12">
          <p className="text-xs font-medium text-[#1F4E46]">شروع کار با سنگ‌نگار</p>
          <h2 className="mt-3 text-2xl font-semibold text-[#1C1B19] leading-snug [text-wrap:balance]">
            بانک اطلاعاتی تجارت سنگ شما آماده است
          </h2>
          <p className="mt-3 text-sm text-[#66625A] leading-relaxed max-w-2xl">
            هم‌اکنون می‌توانید رکوردهای واقعی تأمین‌کنندگان، خریداران، موجودی اسلب و تایل،
            استعلام‌ها و معاملات خود را ثبت کنید — یا بدون تغییر در حساب واقعی خود، یک
            پیش‌نمایش آزمایشی از داده‌های صنعت سنگ را مشاهده و هر لحظه از آن خارج شوید.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onEnterDemoMode}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-md bg-[#1F4E46] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#173D36] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Database className="h-4 w-4" />
              مشاهده آزمایشی داده‌های نمونه (بدون ذخیره)
            </button>
            <button
              type="button"
              onClick={() => onNavigate('suppliers')}
              className="inline-flex items-center gap-2 rounded-md border border-[#E5E3DD] bg-white px-5 py-2.5 text-sm font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer"
            >
              شروع ثبت اطلاعات واقعی
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px bg-[#E5E3DD] border border-[#E5E3DD]">
          {[
            { num: '۰۱', title: 'تأمین‌کنندگان', desc: 'سنگبری‌ها، شرایط فروش و آخرین استعلام', section: 'suppliers' as NavSection },
            { num: '۰۲', title: 'خریداران', desc: 'نیاز خرید، محدوده قیمت و یادآوری ماهانه', section: 'buyers' as NavSection },
            { num: '۰۳', title: 'موجودی و محصولات', desc: 'ابعاد، سورت، پالت و تاریخ تأیید موجودی', section: 'inventory' as NavSection },
            { num: '۰۴', title: 'استعلام و پیشنهاد', desc: 'مقایسه قیمت سنگبری‌ها و پاسخ مشتری', section: 'inquiries' as NavSection },
            { num: '۰۵', title: 'معاملات و مالی', desc: 'چک، سررسید، مطالبات، بدهی و سود نهایی', section: 'deals' as NavSection },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => onNavigate(item.section)}
              className="bg-white p-5 text-right hover:bg-[#F7F6F3] transition-colors cursor-pointer"
            >
              <div className="text-xs font-mono text-[#66625A] tabular-nums">{item.num}</div>
              <div className="mt-2 text-sm font-semibold text-[#1C1B19]">{item.title}</div>
              <p className="mt-1.5 text-xs text-[#66625A] leading-relaxed">{item.desc}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* KPI Strip: single clean horizontal grid separated by hairline borders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px bg-[#E5E3DD] border border-[#E5E3DD]">
        <div className="bg-white p-5">
          <div className="text-xs text-[#66625A]">موجودی آماده فروش</div>
          <div className="mt-2 text-2xl font-semibold text-[#1C1B19] tabular-nums">
            {formatNumberFa(stats.availableArea, 1)} <span className="text-sm font-normal text-[#66625A]">مترمربع</span>
          </div>
          <div className="mt-2 text-xs text-[#66625A] tabular-nums">
            ارزش تقریبی: {formatCompactToman(stats.inventoryValue)} تومان
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs text-[#66625A]">سود نهایی معاملات</div>
          <div className={`mt-2 text-2xl font-semibold tabular-nums ${stats.totalProfit >= 0 ? 'text-[#1F4E46]' : 'text-[#B91C1C]'}`}>
            {formatCompactToman(stats.totalProfit)} <span className="text-sm font-normal text-[#66625A]">تومان</span>
          </div>
          <div className="mt-2 text-xs text-[#66625A] tabular-nums">
            از {toPersianDigits(deals.length)} معامله · فروش کل: {formatCompactToman(stats.totalSale)}
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs text-[#66625A]">مانده مطالبات از خریداران</div>
          <div className="mt-2 text-2xl font-semibold text-[#1C1B19] tabular-nums">
            {formatCompactToman(stats.totalReceivables)} <span className="text-sm font-normal text-[#66625A]">تومان</span>
          </div>
          <div className="mt-2 text-xs text-[#66625A] tabular-nums">
            بدهی به تأمین‌کنندگان: {formatCompactToman(stats.totalPayables)} تومان
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs text-[#66625A]">استعلام‌های باز و هشدارها</div>
          <div className="mt-2 text-2xl font-semibold text-[#1C1B19] tabular-nums">
            {toPersianDigits(stats.openInquiries)} <span className="text-sm font-normal text-[#66625A]">استعلام فعال</span>
          </div>
          <div className="mt-2 text-xs text-[#B45309] tabular-nums">
            {toPersianDigits(totalAlertsCount)} پیگیری و هشدار فعال
          </div>
        </div>
      </div>

      {/* Main Split: Chart + Smart Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Financial comparison chart */}
        <section className="xl:col-span-7 bg-white border border-[#E5E3DD] p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DD] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#1C1B19]">مقایسه خرید، فروش و سود معاملات</h2>
              <p className="mt-1 text-xs text-[#66625A]">ارقام بر حسب میلیون تومان</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1F4E46]/30 bg-[#1F4E46]/5 px-3 py-2 text-xs font-medium text-[#1F4E46] hover:bg-[#1F4E46]/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                همه نمودارهای ستونی
              </button>
              <button
                type="button"
                onClick={onExportAll}
                className="inline-flex items-center gap-2 rounded-md border border-[#E5E3DD] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#1F4E46]" />
                اکسل کامل
              </button>
            </div>
          </div>

          <div className="mt-5 flex-1 min-h-[260px]" dir="ltr">
            {financialChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#66625A]">
                هنوز معامله‌ای برای رسم نمودار ثبت نشده است.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={financialChartData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DD" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#66625A', fontSize: 11 }} axisLine={{ stroke: '#E5E3DD' }} tickLine={false} />
                  <YAxis tick={{ fill: '#66625A', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => `${toPersianDigits(Number(val).toLocaleString('en-US'))} میلیون تومان`}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5E3DD',
                      borderRadius: '6px',
                      fontSize: '12px',
                      direction: 'rtl',
                      textAlign: 'right',
                    }}
                  />
                  <Bar dataKey="فروش" fill="#1F4E46" radius={[2, 2, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="خرید" fill="#9A958B" radius={[2, 2, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="سود" fill="#B45309" radius={[2, 2, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-[#66625A]">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#1F4E46]" />
              فروش کل
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#9A958B]" />
              خرید و هزینه‌ها
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#B45309]" />
              سود نهایی
            </span>
          </div>
        </section>

        {/* Priority smart alerts feed */}
        <section className="xl:col-span-5 bg-white border border-[#E5E3DD] p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-[#E5E3DD] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#1C1B19]">هشدارها و پیگیری‌های فوری</h2>
              <p className="mt-1 text-xs text-[#66625A]">به‌روزرسانی قیمت، تأیید موجودی و سررسید چک‌ها</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="text-xs font-medium text-[#1F4E46] hover:underline whitespace-nowrap cursor-pointer"
            >
              مشاهده همه ({toPersianDigits(totalAlertsCount)})
            </button>
          </div>

          <div className="divide-y divide-[#E5E3DD] flex-1">
            {urgentAlerts.length === 0 && activeReminders.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#66625A]">
                تمام قیمت‌ها، موجودی‌ها، یادآورها و سررسیدها به‌روز هستند.
              </div>
            ) : (
              <>
                {activeReminders.slice(0, 2).map((rem) => {
                  const dueAt = combineIsoDateAndTime(rem.dueDate, rem.dueTime);
                  const isDue = dueAt !== null && dueAt.getTime() <= Date.now();
                  return (
                    <button
                      key={`rem-${rem.id}`}
                      type="button"
                      onClick={() => onNavigate('alerts')}
                      className="w-full py-3.5 text-right hover:bg-[#F7F6F3] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1C1B19] truncate">{rem.title}</div>
                        <div className="mt-1 text-xs text-[#66625A] truncate tabular-nums">
                          {formatJalali(rem.dueDate)} · ساعت {formatTimeFa(rem.dueTime)}
                          {rem.targetLabel ? ` · ${rem.targetLabel}` : ''}
                        </div>
                      </div>
                      <div className="shrink-0 text-left">
                        <StatusText tone={isDue ? 'danger' : rem.priority === 'high' ? 'warning' : 'accent'}>
                          {isDue ? 'سررسید رسیده' : 'یادآور'}
                        </StatusText>
                      </div>
                    </button>
                  );
                })}
                {urgentAlerts.map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => onNavigate(alert.targetSection)}
                    className="w-full py-3.5 text-right hover:bg-[#F7F6F3] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1C1B19] truncate">{alert.title}</div>
                      <div className="mt-1 text-xs text-[#66625A] truncate">{alert.subtitle}</div>
                    </div>
                    <div className="shrink-0 text-left">
                      <StatusText tone={alert.severity === 'overdue' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'neutral'}>
                        {alert.daysLabel}
                      </StatusText>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        </section>
      </div>

      {/* Bottom quick snapshot tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E5E3DD]">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E3DD]">
            <h3 className="text-sm font-semibold text-[#1C1B19]">آخرین استعلام‌ها و پیشنهادهای فروش</h3>
            <button
              type="button"
              onClick={() => onNavigate('inquiries')}
              className="inline-flex items-center gap-1 text-xs text-[#1F4E46] hover:underline cursor-pointer"
            >
              مدیریت جدول <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F7F6F3] text-xs text-[#66625A]">
                <tr>
                  <th className="text-right font-medium px-5 py-2.5">کد</th>
                  <th className="text-right font-medium px-3 py-2.5">خریدار / کالا</th>
                  <th className="text-right font-medium px-3 py-2.5">پیشنهاد</th>
                  <th className="text-right font-medium px-5 py-2.5">نتیجه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DD]">
                {inquiries.slice(0, 4).map((q) => (
                  <tr key={q.id} className="hover:bg-[#F7F6F3]/60">
                    <td className="px-5 py-3 font-mono text-xs text-[#66625A] whitespace-nowrap">{q.inquiryCode}</td>
                    <td className="px-3 py-3 max-w-[220px]">
                      <div className="font-medium text-[#1C1B19] truncate">{q.buyerName || '—'}</div>
                      <div className="text-xs text-[#66625A] truncate">{q.requestedProduct}</div>
                    </td>
                    <td className="px-3 py-3 text-xs tabular-nums whitespace-nowrap">{q.offeredPrice > 0 ? formatToman(q.offeredPrice) : '—'}</td>
                    <td className="px-5 py-3">
                      <StatusText tone={q.status === 'converted' ? 'success' : q.status === 'rejected' ? 'danger' : q.status === 'sent' ? 'accent' : 'warning'}>
                        {INQUIRY_STATUS_LABELS[q.status]}
                      </StatusText>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-[#E5E3DD]">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E3DD]">
            <h3 className="text-sm font-semibold text-[#1C1B19]">وضعیت معاملات و سررسید چک‌ها</h3>
            <button
              type="button"
              onClick={() => onNavigate('deals')}
              className="inline-flex items-center gap-1 text-xs text-[#1F4E46] hover:underline cursor-pointer"
            >
              مشاهده دفتر مالی <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F7F6F3] text-xs text-[#66625A]">
                <tr>
                  <th className="text-right font-medium px-5 py-2.5">عنوان معامله</th>
                  <th className="text-right font-medium px-3 py-2.5">سررسید</th>
                  <th className="text-right font-medium px-3 py-2.5">سود نهایی</th>
                  <th className="text-right font-medium px-5 py-2.5">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DD]">
                {deals.slice(0, 4).map((d) => {
                  const { netProfit } = computeDealMetrics(d);
                  return (
                    <tr key={d.id} className="hover:bg-[#F7F6F3]/60">
                      <td className="px-5 py-3 max-w-[220px]">
                        <div className="font-medium text-[#1C1B19] truncate">{d.title}</div>
                        <div className="text-xs text-[#66625A] truncate">{d.buyerName} · {d.checkNumber || 'بدون شماره چک'}</div>
                      </td>
                      <td className="px-3 py-3 text-xs tabular-nums whitespace-nowrap">{formatJalali(d.dueDate)}</td>
                      <td className={`px-3 py-3 text-xs font-medium tabular-nums whitespace-nowrap ${netProfit >= 0 ? 'text-[#1F4E46]' : 'text-[#B91C1C]'}`}>
                        {formatToman(netProfit)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusText tone={d.settlementStatus === 'settled' ? 'success' : d.settlementStatus === 'overdue' ? 'danger' : d.settlementStatus === 'check_pending' ? 'warning' : 'neutral'}>
                          {SETTLEMENT_STATUS_LABELS[d.settlementStatus]}
                        </StatusText>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Recent Timestamped Activity Log */}
      {recentActivity.length > 0 && (
        <section className="bg-white border border-[#E5E3DD]">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E3DD]">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#1F4E46]" />
              <h3 className="text-sm font-semibold text-[#1C1B19]">آخرین اسناد و تغییرات ثبت‌شده</h3>
            </div>
            <span className="text-xs text-[#66625A]">به‌ترتیب زمان ثبت و ویرایش</span>
          </div>
          <div className="divide-y divide-[#E5E3DD]">
            {recentActivity.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigate(act.section)}
                className="w-full px-5 py-3 text-right hover:bg-[#F7F6F3] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-[#1F4E46] shrink-0">{act.tableLabel}</span>
                    <span className="text-[#9A958B]">·</span>
                    <span className="text-sm font-medium text-[#1C1B19] truncate">{act.title}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#66625A] truncate">{act.subtitle}</div>
                </div>
                <span className="text-[11px] text-[#66625A] tabular-nums whitespace-nowrap shrink-0">
                  {formatJalaliDateTime(act.timestamp)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
