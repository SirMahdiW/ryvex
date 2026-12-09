# RYVEX

**A modern music player for Android, Windows, and the Web.**  
Discover music, manage your library, build playlists, and enjoy a consistent listening experience across your devices.

[![Latest Release](https://img.shields.io/github/v/release/SirMahdiW/ryvex?label=latest%20release)](https://github.com/SirMahdiW/ryvex/releases/latest)
[![License](https://img.shields.io/badge/license-see%20repository-lightgrey)](LICENSE)

**Website:** https://sirmahdiw.github.io/ryvex/  
**Downloads:** https://github.com/SirMahdiW/ryvex/releases/latest  
**Issues & feedback:** https://github.com/SirMahdiW/ryvex/issues

---

## English

### Platforms

| Platform | Availability | Distribution |
| --- | --- | --- |
| Android | Available | Universal APK |
| Windows | Available | Installer and portable ZIP |
| Web | Available | GitHub Pages |

### Features

- Music discovery, search, and browsing
- Playback queue with shuffle, repeat, seeking, and volume controls
- Personal playlists, favorites, and listening history
- Local audio library and offline files where supported
- Lyrics and track information when available from the source
- Multi-band audio equalizer and playback preferences
- Responsive interfaces designed for desktop, mobile, and web
- Theme and motion preferences

Feature and catalogue availability can vary by platform and by the external music providers used.

### Download

Get the latest builds from the [GitHub Releases page](https://github.com/SirMahdiW/ryvex/releases/latest).

For release **v0.4.0**, the published artifacts are:

- `RYVEX-Android-Universal.apk`
- `RYVEX-Windows-Setup.exe`
- `RYVEX-Windows-Portable.zip`

The Windows portable build may require the **Microsoft Edge WebView2 Runtime**. Android installation may require allowing apps from the browser or file manager used to open the APK.

### Web version

Use RYVEX directly in your browser: **https://sirmahdiw.github.io/ryvex/**

Some playback and catalogue functions depend on external services. Browser security restrictions, provider availability, network conditions, or CORS policies may affect those functions.

### Technology

- React and TypeScript
- Vite
- Tauri 2
- Rust
- HTML5 Audio and Web Audio APIs

### Run locally

Requirements: a recent Node.js LTS release; Rust and the platform build prerequisites are needed for native Tauri builds.

```bash
git clone https://github.com/SirMahdiW/ryvex.git
cd ryvex
npm install
npm run dev
```

For the available production and native build scripts, inspect `package.json` and the Tauri configuration in this repository.

### Compatibility and data

RYVEX has evolved from an earlier codebase. Some internal package identifiers, storage keys, or service integration names may remain unchanged to protect existing installations and user data. These implementation details do not change the RYVEX product name.

### Support

If you find a bug or have a feature request, [open an issue](https://github.com/SirMahdiW/ryvex/issues). When reporting a problem, include your RYVEX version, platform, device/OS details, and clear reproduction steps. Do not include passwords, tokens, or other private information.

---

## فارسی

**RYVEX یک پخش‌کننده موسیقی مدرن برای اندروید، ویندوز و وب است.**  
با RYVEX موسیقی جست‌وجو و کشف کنید، کتابخانه شخصی خود را مدیریت کنید و در دستگاه‌های مختلف به موسیقی گوش دهید.

### پلتفرم‌ها

| پلتفرم | وضعیت | نوع انتشار |
| --- | --- | --- |
| اندروید | در دسترس | فایل APK یونیورسال |
| ویندوز | در دسترس | فایل نصب و نسخه پرتابل |
| وب | در دسترس | GitHub Pages |

### امکانات

- جست‌وجو، کشف و مرور موسیقی
- صف پخش با قابلیت پخش تصادفی، تکرار، جلو و عقب بردن و کنترل صدا
- ساخت و مدیریت پلی‌لیست‌های شخصی
- علاقه‌مندی‌ها و تاریخچه پخش
- کتابخانه موسیقی محلی و فایل‌های آفلاین در پلتفرم‌های پشتیبانی‌شده
- نمایش متن ترانه و اطلاعات آهنگ در صورت موجود بودن
- اکولایزر چندبانده و تنظیمات پخش
- رابط کاربری واکنش‌گرا برای دسکتاپ، موبایل و وب
- تنظیمات پوسته و حرکت‌های رابط کاربری

دسترسی به بعضی امکانات و آهنگ‌ها ممکن است با توجه به پلتفرم و سرویس‌های موسیقی خارجی متفاوت باشد.

### دانلود

برای دریافت آخرین نسخه به [صفحه انتشارهای RYVEX در GitHub](https://github.com/SirMahdiW/ryvex/releases/latest) مراجعه کنید.

فایل‌های انتشار **نسخه 0.4.0**:

- `RYVEX-Android-Universal.apk`
- `RYVEX-Windows-Setup.exe`
- `RYVEX-Windows-Portable.zip`

نسخه پرتابل ویندوز ممکن است به **Microsoft Edge WebView2 Runtime** نیاز داشته باشد. برای نصب APK در اندروید، ممکن است لازم باشد اجازه نصب برنامه از مرورگر یا فایل‌منیجر را فعال کنید.

### نسخه وب

بدون نصب برنامه از نسخه وب استفاده کنید:

**https://sirmahdiw.github.io/ryvex/**

بعضی قابلیت‌های جست‌وجو و پخش به سرویس‌های خارجی وابسته‌اند. محدودیت‌های امنیتی مرورگر، وضعیت سرویس‌ها، شبکه یا سیاست‌های CORS ممکن است روی عملکرد این قابلیت‌ها تأثیر بگذارند.

### فناوری‌های استفاده‌شده

- React و TypeScript
- Vite
- Tauri 2
- Rust
- HTML5 Audio و Web Audio API

### اجرای پروژه

پیش‌نیازها: نسخه جدید و پایدار Node.js؛ برای ساخت نسخه‌های بومی Tauri، نصب Rust و ابزارهای موردنیاز سیستم‌عامل نیز لازم است.

```bash
git clone https://github.com/SirMahdiW/ryvex.git
cd ryvex
npm install
npm run dev
```

برای مشاهده دستورهای ساخت نسخه نهایی و برنامه‌های بومی، فایل `package.json` و تنظیمات Tauri در مخزن را بررسی کنید.

### سازگاری و اطلاعات

RYVEX از یک کدبیس قدیمی‌تر توسعه پیدا کرده است. ممکن است بعضی شناسه‌های داخلی بسته، کلیدهای ذخیره‌سازی یا نام‌های فنی سرویس‌ها برای حفظ سازگاری نصب‌های قبلی و اطلاعات کاربران بدون تغییر باقی مانده باشند. این موارد نام و هویت فعلی محصول را تغییر نمی‌دهند.

### پشتیبانی و گزارش مشکل

برای گزارش باگ یا پیشنهاد قابلیت جدید، در [GitHub Issues](https://github.com/SirMahdiW/ryvex/issues) یک Issue ثبت کنید. لطفاً نسخه RYVEX، پلتفرم، مشخصات دستگاه و سیستم‌عامل و مراحل بازتولید مشکل را بنویسید. رمز عبور، توکن یا اطلاعات خصوصی را ارسال نکنید.

---

**RYVEX — Your music. Your space. Everywhere.**  
**RYVEX — موسیقی تو، فضای تو، همه‌جا.**
