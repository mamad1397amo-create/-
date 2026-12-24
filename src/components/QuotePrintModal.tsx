import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { Inquiry } from '../types/crm';
import { AppPreferences, DEFAULT_PREFERENCES } from '../lib/preferences';
import { formatJalali, formatNumberFa, formatToman, getTodayIso, toPersianDigits } from '../lib/jalali';

export function QuotePrintModal({
  inquiry,
  preferences = DEFAULT_PREFERENCES,
  onClose,
}: {
  inquiry: Inquiry | null;
  preferences?: AppPreferences;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!inquiry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inquiry, onClose]);

  if (!inquiry) return null;

  const totalAmount = Math.round((inquiry.requestedVolume || 0) * (inquiry.offeredPrice || 0));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B19]/35 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[#E5E3DD] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto print-only-sheet"
      >
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-[#E5E3DD] bg-[#F7F6F3]">
          <span className="text-sm font-semibold text-[#1C1B19]">پیش‌نمایش پیش‌فاکتور رسمی</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#173D36] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              چاپ / ذخیره PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="p-2 rounded-md border border-[#E5E3DD] bg-white text-[#66625A] hover:text-[#1C1B19] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-8 md:p-10 space-y-6 text-[#1C1B19]">
          <div className="flex items-start justify-between border-b-2 border-[#1F4E46] pb-5 gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">{preferences.companyName || 'سنگ‌نگار'}</h2>
              <p className="mt-1 text-xs text-[#66625A]">{preferences.companySubtitle}</p>
              {(preferences.companyPhone || preferences.companyAddress) && (
                <p className="mt-2 text-[11px] text-[#66625A]">
                  {preferences.companyPhone && <span className="font-mono" dir="ltr">{preferences.companyPhone}</span>}
                  {preferences.companyPhone && preferences.companyAddress && <span className="mx-2">·</span>}
                  {preferences.companyAddress}
                </p>
              )}
            </div>
            <div className="text-left text-xs space-y-1 tabular-nums shrink-0">
              <div>
                <span className="text-[#66625A]">شماره استعلام: </span>
                <span className="font-mono font-semibold" dir="ltr">{inquiry.inquiryCode}</span>
              </div>
              <div>
                <span className="text-[#66625A]">تاریخ صدور: </span>
                <span>{formatJalali(inquiry.sentDate || getTodayIso(), true)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#F7F6F3] border border-[#E5E3DD] p-4">
            <div>
              <span className="text-[#66625A]">نام خریدار / پروژه:</span>
              <div className="mt-1 text-sm font-semibold">{inquiry.buyerName || '—'}</div>
            </div>
            <div>
              <span className="text-[#66625A]">اعتبار پیشنهاد:</span>
              <div className="mt-1 text-sm font-medium">{toPersianDigits(preferences.quoteValidityDays)} روز کاری از تاریخ صدور</div>
            </div>
          </div>

          <table className="w-full text-sm border border-[#E5E3DD] border-collapse">
            <thead className="bg-[#F7F6F3] text-xs text-[#66625A]">
              <tr>
                <th className="border border-[#E5E3DD] px-4 py-3 text-right font-medium">شرح محصول و مشخصات</th>
                <th className="border border-[#E5E3DD] px-3 py-3 text-right font-medium whitespace-nowrap">مقدار (م²)</th>
                <th className="border border-[#E5E3DD] px-3 py-3 text-right font-medium whitespace-nowrap">قیمت واحد</th>
                <th className="border border-[#E5E3DD] px-4 py-3 text-right font-medium whitespace-nowrap">مبلغ کل</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-[#E5E3DD] px-4 py-4 leading-relaxed">{inquiry.requestedProduct}</td>
                <td className="border border-[#E5E3DD] px-3 py-4 tabular-nums whitespace-nowrap">
                  {formatNumberFa(inquiry.requestedVolume, 1)}
                </td>
                <td className="border border-[#E5E3DD] px-3 py-4 tabular-nums whitespace-nowrap">
                  {formatToman(inquiry.offeredPrice)}
                </td>
                <td className="border border-[#E5E3DD] px-4 py-4 font-semibold tabular-nums whitespace-nowrap">
                  {formatToman(totalAmount)}
                </td>
              </tr>
            </tbody>
          </table>

          {inquiry.customerResponse && (
            <div className="text-xs leading-relaxed text-[#66625A] border-t border-[#E5E3DD] pt-4">
              <strong className="text-[#1C1B19]">توضیحات تکمیلی: </strong>
              {inquiry.customerResponse}
            </div>
          )}

          <div className="pt-8 border-t border-[#E5E3DD] flex items-center justify-between gap-4 text-xs text-[#66625A]">
            <span>{preferences.quoteFooterNote}</span>
            <span className="whitespace-nowrap">امضا و مهر فروشنده</span>
          </div>
        </div>
      </div>
    </div>
  );
}
