import { useMemo, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { formatNumberFa, formatToman, toPersianDigits } from '../lib/jalali';
import { Field, MoneyInput, NumberInput, SelectInput, TextInput } from './FormFields';

const DENSITY_OPTIONS = [
  { value: '2400', label: 'تراورتن (حدود ۲.۴ تن بر مترمکعب)' },
  { value: '2650', label: 'مرمریت / چینی (حدود ۲.۶۵ تن بر مترمکعب)' },
  { value: '2750', label: 'گرانیت (حدود ۲.۷۵ تن بر مترمکعب)' },
  { value: '2550', label: 'لایم‌استون (حدود ۲.۵۵ تن بر مترمکعب)' },
];

export function CalculatorView({
  onToast,
}: {
  onToast: (kind: 'success' | 'error', text: string) => void;
}) {
  const [stoneName, setStoneName] = useState('اسلب تراورتن عباس‌آباد سوپر');
  const [lengthCm, setLengthCm] = useState(280);
  const [widthCm, setWidthCm] = useState(170);
  const [thicknessMm, setThicknessMm] = useState(20);
  const [sheetCount, setSheetCount] = useState(40);
  const [density, setDensity] = useState('2400');

  const [buyUnitPrice, setBuyUnitPrice] = useState(2_100_000);
  const [freightPerSqm, setFreightPerSqm] = useState(95_000);
  const [processingPerSqm, setProcessingPerSqm] = useState(45_000);
  const [packingPerSqm, setPackingPerSqm] = useState(30_000);
  const [targetMarginPct, setTargetMarginPct] = useState(14);
  const [usdRate, setUsdRate] = useState(0);
  const [copied, setCopied] = useState(false);

  const calc = useMemo(() => {
    const unitArea = (lengthCm / 100) * (widthCm / 100);
    const totalArea = unitArea * sheetCount;
    const totalVolumeM3 = totalArea * (thicknessMm / 1000);
    const totalWeightTons = (totalVolumeM3 * Number(density || 2400)) / 1000;

    const landedUnitCost = buyUnitPrice + freightPerSqm + processingPerSqm + packingPerSqm;
    const safeMargin = Math.min(80, Math.max(0, targetMarginPct));
    const suggestedUnitSale = safeMargin > 0 ? Math.round(landedUnitCost * (1 + safeMargin / 100)) : landedUnitCost;
    const unitProfit = suggestedUnitSale - landedUnitCost;

    const totalCost = Math.round(landedUnitCost * totalArea);
    const totalSale = Math.round(suggestedUnitSale * totalArea);
    const totalProfit = totalSale - totalCost;
    const usdPerSqm = usdRate > 0 ? suggestedUnitSale / usdRate : 0;

    return {
      unitArea,
      totalArea,
      totalWeightTons,
      landedUnitCost,
      suggestedUnitSale,
      unitProfit,
      totalCost,
      totalSale,
      totalProfit,
      usdPerSqm,
    };
  }, [lengthCm, widthCm, thicknessMm, sheetCount, density, buyUnitPrice, freightPerSqm, processingPerSqm, packingPerSqm, targetMarginPct, usdRate]);

  const handleCopyQuote = async () => {
    const lines = [
      `پیشنهاد قیمت — ${stoneName || 'سنگ طبیعی'}`,
      `ابعاد: ${toPersianDigits(lengthCm)}×${toPersianDigits(widthCm)} سانتی‌متر | ضخامت: ${toPersianDigits(thicknessMm)} میلی‌متر`,
      `تعداد: ${toPersianDigits(sheetCount)} برگ | متراژ کل: ${formatNumberFa(calc.totalArea, 1)} مترمربع`,
      `وزن تقریبی محموله: ${formatNumberFa(calc.totalWeightTons, 2)} تن`,
      `قیمت پیشنهادی هر مترمربع: ${formatToman(calc.suggestedUnitSale)}${calc.usdPerSqm > 0 ? ` (${calc.usdPerSqm.toFixed(1)} دلار)` : ''}`,
      `مبلغ کل تقریبی: ${formatToman(calc.totalSale)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onToast('success', 'متن آماده پیشنهاد قیمت کپی شد.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('error', 'امکان کپی خودکار وجود نداشت.');
    }
  };

  const handleReset = () => {
    setStoneName('اسلب تراورتن عباس‌آباد سوپر');
    setLengthCm(280);
    setWidthCm(170);
    setThicknessMm(20);
    setSheetCount(40);
    setDensity('2400');
    setBuyUnitPrice(2_100_000);
    setFreightPerSqm(95_000);
    setProcessingPerSqm(45_000);
    setPackingPerSqm(30_000);
    setTargetMarginPct(14);
    setUsdRate(0);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fade-in">
      {/* Inputs */}
      <section className="xl:col-span-7 bg-white border border-[#E5E3DD] p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#E5E3DD] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#1C1B19]">ورودی‌های ابعاد، تناژ و هزینه‌های تمام‌شده</h2>
            <p className="mt-1 text-xs text-[#66625A]">ابزار سریع برای قیمت‌دهی تلفنی و محاسبه سود خالص قبل از ارسال پیش‌فاکتور</p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DD] px-3 py-1.5 text-xs text-[#66625A] hover:text-[#1C1B19] hover:bg-[#F7F6F3] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            بازنشانی
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="نام سنگ (برای متن پیش‌فاکتور)">
            <TextInput value={stoneName} onChange={setStoneName} maxLength={120} />
          </Field>
          <Field label="نوع سنگ (برای برآورد وزن)">
            <SelectInput value={density} onChange={setDensity} options={DENSITY_OPTIONS} />
          </Field>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Field label="طول (سانتی‌متر)">
            <NumberInput value={lengthCm} onChange={setLengthCm} />
          </Field>
          <Field label="عرض (سانتی‌متر)">
            <NumberInput value={widthCm} onChange={setWidthCm} />
          </Field>
          <Field label="ضخامت (میلی‌متر)">
            <NumberInput value={thicknessMm} onChange={setThicknessMm} />
          </Field>
          <Field label="تعداد برگ / تایل">
            <NumberInput value={sheetCount} onChange={setSheetCount} />
          </Field>
        </div>

        <div className="border-t border-[#E5E3DD] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <MoneyInput label="قیمت خرید پایه هر مترمربع (تومان)" value={buyUnitPrice} onChange={setBuyUnitPrice} />
          <MoneyInput label="هزینه حمل تا مقصد هر مترمربع (تومان)" value={freightPerSqm} onChange={setFreightPerSqm} />
          <MoneyInput label="هزینه ساب / فرآوری هر مترمربع (تومان)" value={processingPerSqm} onChange={setProcessingPerSqm} />
          <MoneyInput label="پالت، بارگیری و بسته‌بندی (تومان)" value={packingPerSqm} onChange={setPackingPerSqm} />
        </div>

        <div className="border-t border-[#E5E3DD] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="حاشیه سود هدف (درصد)" hint={`${toPersianDigits(targetMarginPct)}٪`}>
            <input
              type="range"
              min={0}
              max={60}
              step={1}
              value={targetMarginPct}
              onChange={(e) => setTargetMarginPct(Number(e.target.value))}
              className="w-full accent-[#1F4E46] mt-2 cursor-pointer"
            />
          </Field>
          <MoneyInput label="نرخ دلار اختیاری (برای قیمت صادراتی)" value={usdRate} onChange={setUsdRate} placeholder="مثال: 65000" />
        </div>
      </section>

      {/* Output Summary */}
      <section className="xl:col-span-5 bg-white border border-[#E5E3DD] p-6 flex flex-col justify-between gap-6">
        <div className="space-y-5">
          <div className="border-b border-[#E5E3DD] pb-4">
            <h3 className="text-base font-semibold text-[#1C1B19]">خلاصه برآورد نهایی</h3>
            <p className="mt-1 text-xs text-[#66625A]">ارقام به‌صورت لحظه‌ای محاسبه می‌شوند</p>
          </div>

          <div className="grid grid-cols-2 gap-px bg-[#E5E3DD] border border-[#E5E3DD]">
            <div className="bg-[#F7F6F3] p-4">
              <div className="text-xs text-[#66625A]">متراژ کل</div>
              <div className="mt-1.5 text-lg font-semibold text-[#1C1B19] tabular-nums">
                {formatNumberFa(calc.totalArea, 1)} <span className="text-xs font-normal">م²</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#66625A] tabular-nums">
                هر برگ: {formatNumberFa(calc.unitArea, 2)} م²
              </div>
            </div>
            <div className="bg-[#F7F6F3] p-4">
              <div className="text-xs text-[#66625A]">وزن تقریبی محموله</div>
              <div className="mt-1.5 text-lg font-semibold text-[#1C1B19] tabular-nums">
                {formatNumberFa(calc.totalWeightTons, 2)} <span className="text-xs font-normal">تن</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#66625A]">
                {calc.totalWeightTons > 24 ? 'نیاز به بیش از ۱ تریلی' : calc.totalWeightTons > 15 ? 'مناسب ۱ تریلی کفی' : 'مناسب کامیون تک/جفت'}
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#E5E3DD] border-y border-[#E5E3DD] text-sm">
            <div className="py-3 flex items-center justify-between">
              <span className="text-xs text-[#66625A]">بهای تمام‌شده هر مترمربع</span>
              <span className="font-medium tabular-nums text-[#1C1B19]">{formatToman(calc.landedUnitCost)}</span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-xs text-[#66625A]">قیمت پیشنهادی فروش هر مترمربع</span>
              <span className="font-semibold tabular-nums text-[#1F4E46]">{formatToman(calc.suggestedUnitSale)}</span>
            </div>
            {calc.usdPerSqm > 0 && (
              <div className="py-3 flex items-center justify-between">
                <span className="text-xs text-[#66625A]">معادل دلاری هر مترمربع</span>
                <span className="font-mono text-xs font-medium text-[#1C1B19]" dir="ltr">
                  ${calc.usdPerSqm.toFixed(2)} / m²
                </span>
              </div>
            )}
            <div className="py-3 flex items-center justify-between">
              <span className="text-xs text-[#66625A]">ارزش کل خرید و هزینه‌ها</span>
              <span className="tabular-nums text-[#66625A]">{formatToman(calc.totalCost)}</span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-xs text-[#66625A]">مبلغ کل فروش پیشنهادی</span>
              <span className="font-semibold tabular-nums text-[#1C1B19]">{formatToman(calc.totalSale)}</span>
            </div>
            <div className="py-3.5 flex items-center justify-between bg-[#F7F6F3]/60 -mx-2 px-2">
              <span className="text-xs font-semibold text-[#1F4E46]">سود خالص پیش‌بینی‌شده</span>
              <span className="text-base font-bold tabular-nums text-[#1F4E46]">{formatToman(calc.totalProfit)}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyQuote}
          className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#1F4E46] px-5 py-3 text-sm font-medium text-white hover:bg-[#173D36] transition-colors cursor-pointer"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'متن پیشنهاد قیمت کپی شد' : 'کپی متن پیشنهاد قیمت برای واتساپ'}
        </button>
      </section>
    </div>
  );
}
