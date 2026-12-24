import { useState } from 'react';
import { Check, Copy, ExternalLink, Send } from 'lucide-react';

const TELEGRAM_URL = 'https://t.me/MuhammdMira';
const TELEGRAM_HANDLE = '@MUHAMMDMIRA';
const TELEGRAM_QR_IMAGE = '/assets/aistudio/image_e9edfcd9.png';

export function ContactView({
  onToast,
}: {
  onToast: (kind: 'success' | 'error', text: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(TELEGRAM_URL);
      setCopied(true);
      onToast('success', 'لینک تلگرام کپی شد.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('error', 'امکان کپی خودکار وجود نداشت.');
    }
  };

  return (
    <div className="max-w-3xl space-y-6 animate-fade-in">
      <section className="bg-white border border-[#E5E3DD] p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-[260px] rounded-xl overflow-hidden border border-[#E5E3DD] bg-[#141414]">
            <img
              src={TELEGRAM_QR_IMAGE}
              alt="کد QR تلگرام پشتیبانی سنگ‌نگار"
              className="w-full h-auto block"
            />
          </div>
          <span
            dir="ltr"
            className="mt-3 font-mono text-xs font-medium text-[#66625A] notranslate"
            translate="no"
          >
            {TELEGRAM_HANDLE}
          </span>
        </div>

        <div className="md:col-span-7 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-[#1C1B19]">ارتباط با ما در تلگرام</h2>
            <p className="mt-2 text-sm text-[#66625A] leading-relaxed">
              برای پشتیبانی، گزارش خطا، پیشنهاد امکانات جدید یا دریافت راهنمای نصب و استفاده از سامانه سنگ‌نگار می‌توانید مستقیم از طریق تلگرام با ما در ارتباط باشید.
            </p>
          </div>

          <div className="border-t border-b border-[#E5E3DD] py-3.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#66625A]">لینک مستقیم تلگرام:</span>
              <a
                href={TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="font-mono text-[#1F4E46] hover:underline truncate notranslate"
                translate="no"
              >
                {TELEGRAM_URL}
              </a>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#66625A]">سازندگان:</span>
              <span className="font-medium text-[#1C1B19] notranslate" translate="no">
                محمد عموتقی و آرمان براهیمی
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1F4E46] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#173D36] transition-colors whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              <span>باز کردن در تلگرام</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#E5E3DD] bg-white px-4 py-2.5 text-sm font-medium text-[#1C1B19] hover:bg-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="h-4 w-4 text-[#1F4E46]" /> : <Copy className="h-4 w-4 text-[#66625A]" />}
              <span>{copied ? 'کپی شد' : 'کپی لینک تلگرام'}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
