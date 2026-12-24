import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ACTIVITY_TYPE_LABELS,
  ActivityType,
  Buyer,
  Deal,
  INQUIRY_STATUS_LABELS,
  Inquiry,
  InquiryStatus,
  InventoryItem,
  SALE_TERMS_LABELS,
  STONE_CATEGORY_LABELS,
  SaleTerms,
  StoneCategory,
  Supplier,
  computeDealMetrics,
} from '../types/crm';
import { formatCompactToman, formatNumberFa, toPersianDigits } from '../lib/jalali';

interface AnalyticsViewProps {
  suppliers: Supplier[];
  buyers: Buyer[];
  inventory: InventoryItem[];
  inquiries: Inquiry[];
  deals: Deal[];
}

export function AnalyticsView({
  suppliers,
  buyers,
  inventory,
  inquiries,
  deals,
}: AnalyticsViewProps) {
  const [inventoryMetric, setInventoryMetric] = useState<'area' | 'value'>('area');
  const [dealMetric, setDealMetric] = useState<'pnl' | 'balance'>('pnl');

  // 1. Inquiry funnel column chart
  const inquiryData = useMemo(() => {
    const order: InquiryStatus[] = ['new', 'quoting', 'sent', 'converted', 'rejected', 'no_response'];
    const colors: Record<InquiryStatus, string> = {
      new: '#9A958B',
      quoting: '#64748B',
      sent: '#B45309',
      converted: '#1F4E46',
      rejected: '#B91C1C',
      no_response: '#D6D3CB',
    };
    return order.map((status) => ({
      status,
      name: INQUIRY_STATUS_LABELS[status],
      تعداد: inquiries.filter((q) => q.status === status).length,
      color: colors[status],
    }));
  }, [inquiries]);

  // 2. Inventory breakdown by stone category
  const inventoryData = useMemo(() => {
    const map = new Map<StoneCategory, { area: number; value: number; count: number }>();
    for (const item of inventory) {
      if (item.status === 'soldout') continue;
      const cur = map.get(item.stoneCategory) || { area: 0, value: 0, count: 0 };
      cur.area += Number(item.areaSqm) || 0;
      cur.value += (Number(item.areaSqm) || 0) * (Number(item.unitPrice) || 0);
      cur.count += 1;
      map.set(item.stoneCategory, cur);
    }
    return Array.from(map.entries())
      .map(([cat, v]) => ({
        name: STONE_CATEGORY_LABELS[cat],
        متراژ: Number(v.area.toFixed(1)),
        ارزش: Math.round(v.value / 1_000_000),
      }))
      .sort((a, b) => (inventoryMetric === 'area' ? b.متراژ - a.متراژ : b.ارزش - a.ارزش));
  }, [inventory, inventoryMetric]);

  // 3. Deals financial comparison column chart
  const dealChartData = useMemo(() => {
    return deals.map((d) => {
      const m = computeDealMetrics(d);
      return {
        name: d.dealCode,
        فروش: Math.round(d.saleAmount / 1_000_000),
        خرید: Math.round((d.purchaseAmount + d.expenses) / 1_000_000),
        سود: Math.round(m.netProfit / 1_000_000),
        مطالبات: Math.round(m.receivableBalance / 1_000_000),
        بدهی: Math.round(m.supplierDebt / 1_000_000),
      };
    });
  }, [deals]);

  // 4. Buyer activity distribution
  const buyerActivityData = useMemo(() => {
    const keys: ActivityType[] = ['project', 'distributor', 'warehouse', 'contractor', 'exporter'];
    return keys
      .map((k) => ({
        name: ACTIVITY_TYPE_LABELS[k],
        تعداد: buyers.filter((b) => b.activityType === k).length,
      }))
      .filter((x) => x.تعداد > 0);
  }, [buyers]);

  // 5. Supplier sale terms distribution
  const supplierTermsData = useMemo(() => {
    const keys: SaleTerms[] = ['cash', 'check', 'consignment', 'mixed'];
    return keys
      .map((k) => ({
        name: SALE_TERMS_LABELS[k],
        تعداد: suppliers.filter((s) => s.saleTerms === k).length,
      }))
      .filter((x) => x.تعداد > 0);
  }, [suppliers]);

  // Conversion KPIs
  const conversionRate = useMemo(() => {
    if (inquiries.length === 0) return 0;
    const conv = inquiries.filter((q) => q.status === 'converted').length;
    return (conv / inquiries.length) * 100;
  }, [inquiries]);

  const totalMargin = useMemo(() => {
    let sale = 0;
    let profit = 0;
    for (const d of deals) {
      sale += d.saleAmount;
      profit += computeDealMetrics(d).netProfit;
    }
    return sale > 0 ? (profit / sale) * 100 : 0;
  }, [deals]);

  const totalInventorySqm = useMemo(
    () => inventory.filter((i) => i.status !== 'soldout').reduce((s, i) => s + (Number(i.areaSqm) || 0), 0),
    [inventory],
  );

  const avgUnitPrice = useMemo(() => {
    const active = inventory.filter((i) => i.status !== 'soldout' && i.unitPrice > 0);
    if (active.length === 0) return 0;
    return active.reduce((s, i) => s + i.unitPrice, 0) / active.length;
  }, [inventory]);

  const tooltipStyle = {
    backgroundColor: '#FFFFFF',
    border: '1px solid #E5E3DD',
    borderRadius: '6px',
    fontSize: '12px',
    direction: 'rtl' as const,
    textAlign: 'right' as const,
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Analytical KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px bg-[#E5E3DD] border border-[#E5E3DD]">
        <div className="bg-white p-5">
          <div className="text-xs text-[#66625A]">نرخ تبدیل استعلام به معامله</div>
          <div className="mt-2 text-2xl font-semibold text-[#1F4E46] tabular-nums">
            {toPersianDigits(conversionRate.toFixed(1))}٪
          </div>
          <div className="mt-1.5 text-xs text-[#66625A] tabular-nums">
            از مجموع {toPersianDigits(inquiries.length)} استعلام ثبت‌شده
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs text-[#66625A]">میانگین حاشیه سود معاملات</div>
          <div className="mt-2 text-2xl font-semibold text-[#1C1B19] tabular-nums">
            {toPersianDigits(totalMargin.toFixed(1))}٪
          </div>
          <div className="mt-1.5 text-xs text-[#66625A] tabular-nums">
            بر مبنای {toPersianDigits(deals.length)} معامله نهایی
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs text-[#66625A]">حجم کل موجودی فعال</div>
          <div className="mt-2 text-2xl font-semibold text-[#1C1B19] tabular-nums">
            {formatNumberFa(totalInventorySqm, 1)} <span className="text-sm font-normal text-[#66625A]">مترمربع</span>
          </div>
          <div className="mt-1.5 text-xs text-[#66625A] tabular-nums">
            توزیع‌شده در {toPersianDigits(inventoryData.length)} دسته سنگ
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs text-[#66625A]">میانگین قیمت پایه واحد</div>
          <div className="mt-2 text-2xl font-semibold text-[#1C1B19] tabular-nums">
            {formatCompactToman(avgUnitPrice)} <span className="text-sm font-normal text-[#66625A]">تومان</span>
          </div>
          <div className="mt-1.5 text-xs text-[#66625A]">
            هر مترمربع از اقلام دارای قیمت
          </div>
        </div>
      </div>

      {/* Primary Column Chart: Deals Financial Performance vs Balances */}
      <section className="bg-white border border-[#E5E3DD] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E3DD] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#1C1B19]">
              {dealMetric === 'pnl'
                ? 'نمودار ستونی عملکرد مالی معاملات (فروش، خرید، سود)'
                : 'نمودار ستونی مانده مطالبات و بدهی تأمین‌کنندگان'}
            </h2>
            <p className="mt-1 text-xs text-[#66625A]">مقایسه رویکرد مالی هر معامله بر حسب میلیون تومان</p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
            <button
              type="button"
              onClick={() => setDealMetric('pnl')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                dealMetric === 'pnl' ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A] hover:text-[#1C1B19]'
              }`}
            >
              فروش و سود
            </button>
            <button
              type="button"
              onClick={() => setDealMetric('balance')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                dealMetric === 'balance' ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A] hover:text-[#1C1B19]'
              }`}
            >
              مطالبات و بدهی
            </button>
          </div>
        </div>

        <div className="mt-6 h-[300px]" dir="ltr">
          {dealChartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-[#66625A]">
              برای نمایش نمودار ستونی، حداقل یک معامله ثبت کنید یا داده‌های نمونه را بارگذاری نمایید.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={dealChartData} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DD" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#66625A', fontSize: 12 }} axisLine={{ stroke: '#E5E3DD' }} tickLine={false} />
                <YAxis tick={{ fill: '#66625A', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(val) => `${toPersianDigits(Number(val).toLocaleString('en-US'))} میلیون تومان`}
                  contentStyle={tooltipStyle}
                />
                {dealMetric === 'pnl' ? (
                  <>
                    <Bar dataKey="فروش" fill="#1F4E46" radius={[3, 3, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="خرید" fill="#9A958B" radius={[3, 3, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="سود" fill="#B45309" radius={[3, 3, 0, 0]} maxBarSize={36} />
                  </>
                ) : (
                  <>
                    <Bar dataKey="مطالبات" fill="#1F4E46" radius={[3, 3, 0, 0]} maxBarSize={42} />
                    <Bar dataKey="بدهی" fill="#B91C1C" radius={[3, 3, 0, 0]} maxBarSize={42} />
                  </>
                )}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-[#66625A]">
          {dealMetric === 'pnl' ? (
            <>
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
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#1F4E46]" />
                مانده مطالبات از خریدار
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#B91C1C]" />
                بدهی باقی‌مانده به تأمین‌کننده
              </span>
            </>
          )}
        </div>
      </section>

      {/* Two-Column Split: Inventory Column Chart + Inquiry Funnel Column Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white border border-[#E5E3DD] p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DD] pb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1B19]">موجودی سنگ به تفکیک دسته</h3>
              <p className="mt-1 text-xs text-[#66625A]">
                {inventoryMetric === 'area' ? 'حجم موجودی بر حسب مترمربع' : 'ارزش تقریبی بر حسب میلیون تومان'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#ECE9E2] rounded-md">
              <button
                type="button"
                onClick={() => setInventoryMetric('area')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  inventoryMetric === 'area' ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A]'
                }`}
              >
                متراژ
              </button>
              <button
                type="button"
                onClick={() => setInventoryMetric('value')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  inventoryMetric === 'value' ? 'bg-white text-[#1C1B19] shadow-sm' : 'text-[#66625A]'
                }`}
              >
                ارزش
              </button>
            </div>
          </div>

          <div className="mt-5 h-[260px]" dir="ltr">
            {inventoryData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#66625A]">
                موجودی فعالی ثبت نشده است.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={inventoryData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DD" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#66625A', fontSize: 11 }} axisLine={{ stroke: '#E5E3DD' }} tickLine={false} />
                  <YAxis tick={{ fill: '#66625A', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) =>
                      inventoryMetric === 'area'
                        ? `${toPersianDigits(Number(val).toLocaleString('en-US'))} مترمربع`
                        : `${toPersianDigits(Number(val).toLocaleString('en-US'))} میلیون تومان`
                    }
                    contentStyle={tooltipStyle}
                  />
                  <Bar
                    dataKey={inventoryMetric === 'area' ? 'متراژ' : 'ارزش'}
                    fill={inventoryMetric === 'area' ? '#1F4E46' : '#B45309'}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="bg-white border border-[#E5E3DD] p-6 flex flex-col">
          <div className="border-b border-[#E5E3DD] pb-4">
            <h3 className="text-sm font-semibold text-[#1C1B19]">قیف و وضعیت استعلام‌های فروش</h3>
            <p className="mt-1 text-xs text-[#66625A]">تعداد استعلام‌ها در هر مرحله از مذاکره تا معامله</p>
          </div>

          <div className="mt-5 h-[260px]" dir="ltr">
            {inquiries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#66625A]">
                استعلامی ثبت نشده است.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={inquiryData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DD" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#66625A', fontSize: 10 }} axisLine={{ stroke: '#E5E3DD' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#66625A', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => `${toPersianDigits(Number(val))} استعلام`}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="تعداد" radius={[3, 3, 0, 0]} maxBarSize={40}>
                    {inquiryData.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Split: Buyer Activity + Supplier Terms */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white border border-[#E5E3DD] p-6">
          <div className="border-b border-[#E5E3DD] pb-4">
            <h3 className="text-sm font-semibold text-[#1C1B19]">ترکیب خریداران بر اساس نوع فعالیت</h3>
            <p className="mt-1 text-xs text-[#66625A]">تمرکز بازار مشتریان فعلی شما</p>
          </div>
          <div className="mt-5 h-[220px]" dir="ltr">
            {buyerActivityData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#66625A]">خریداری ثبت نشده است.</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={buyerActivityData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DD" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#66625A', fontSize: 11 }} axisLine={{ stroke: '#E5E3DD' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#66625A', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => `${toPersianDigits(Number(val))} خریدار`} contentStyle={tooltipStyle} />
                  <Bar dataKey="تعداد" fill="#3F6E66" radius={[3, 3, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="bg-white border border-[#E5E3DD] p-6">
          <div className="border-b border-[#E5E3DD] pb-4">
            <h3 className="text-sm font-semibold text-[#1C1B19]">پراکندگی شرایط فروش تأمین‌کنندگان</h3>
            <p className="mt-1 text-xs text-[#66625A]">ساختار نقدی، چکی، امانی و ترکیبی سنگبری‌ها</p>
          </div>
          <div className="mt-5 h-[220px]" dir="ltr">
            {supplierTermsData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#66625A]">تأمین‌کننده‌ای ثبت نشده است.</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={supplierTermsData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E3DD" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#66625A', fontSize: 11 }} axisLine={{ stroke: '#E5E3DD' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#66625A', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => `${toPersianDigits(Number(val))} تأمین‌کننده`} contentStyle={tooltipStyle} />
                  <Bar dataKey="تعداد" fill="#66625A" radius={[3, 3, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
