# راهنمای بسته‌بندی و انتشار سنگ‌نگار (Android, iOS, Windows)

این مخزن به‌صورت کامل برای نصب مستقیم (PWA) و بسته‌بندی در مارکت‌های **Google Play**، **کافه بازار**، **App Store (iOS)** و **ویندوز (EXE / MSI)** آماده شده است.

## ۱. ساخت نسخه اندروید (APK برای کافه بازار و AAB برای گوگل پلی)

### روش سریع و بدون کدنویسی (PWABuilder):
1. ابتدا اپلیکیشن را منتشر (Publish) کنید تا یک آدرس HTTPS دائمی داشته باشد.
2. وارد `https://www.pwabuilder.com` شوید و آدرس منتشرشده خود را وارد کنید.
3. در بخش **Android** روی **Package for Store** کلیک کنید:
   - **Google Play**: خروجی `.aab` را دانلود و در Google Play Console بارگذاری کنید.
   - **کافه بازار**: خروجی `.apk` امضاشده را در پنل پیشخوان توسعه‌دهندگان کافه بازار ثبت نمایید.
4. آدرس سیاست حریم خصوصی (الزامی در هر دو مارکت):
   `https://<YOUR-DOMAIN>/privacy-policy.html`

### روش حرفه‌ای با Capacitor (کنترل کامل در Android Studio):
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npm run build
npx cap sync android
npx cap open android
```
سپس در Android Studio از مسیر `Build > Generate Signed Bundle / APK` خروجی `.aab` (گوگل پلی) یا `.apk` (کافه بازار) بگیرید.

---

## ۲. ساخت نسخه آیفون و آیپد (iOS / App Store / TestFlight)

نیازمند سیستم macOS، نرم‌افزار **Xcode** و حساب **Apple Developer**:
```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios
npx cap add ios
npm run build
npx cap sync ios
npx cap open ios
```
سپس از داخل Xcode فایل `.ipa` بسازید و روی **TestFlight / App Store Connect** منتشر کنید.
> **نکته سریع بدون App Store**: کاربران آیفون می‌توانند با باز کردن لینک اپلیکیشن در Safari و انتخاب **Share → Add to Home Screen** برنامه را فوراً نصب کنند.

---

## ۳. ساخت فایل نصب ویندوز (EXE / MSI / Microsoft Store)

### روش سریع (PWABuilder Windows Package):
آدرس منتشرشده را در `pwabuilder.com` وارد کرده و در بخش **Windows** خروجی آماده **Microsoft Store / MSIX** را دریافت کنید.

### روش ساخت فایل نصب `Setup.exe` مستقل (Electron):
فایل `electron-builder.json` در ریشه پروژه قرار داده شده است. پس از افزودن `electron` و `electron-builder` و یک فایل ورودی کوچک `electron/main.cjs`، دستور ساخت خروجی `Sangnegar-CRM-Setup.exe` را اجرا کنید.
> **نکته سریع برای کاربران ویندوز**: کاربران Chrome یا Edge روی ویندوز می‌توانند تنها با زدن آیکون **Install App** در نوار آدرس، برنامه را مانند یک نرم‌افزار دسکتاپ مستقل نصب کنند.
