# سامان — برنامه‌ریز فارسی ویندوز

سامان یک برنامهٔ واقعی Windows/Electron و فارسی‌اول است: تقویم جلالی، تعطیلات ایران، برنامه‌ریزی روزانه و هفتگی، کارهای تکرارشونده، پومودورو، عادت‌ها، یادداشت‌ها و آمار—همه با ذخیره‌سازی محلی و رابط RTL نئوبروتالیست تیره.

## اجرا و آزمون

```bash
npm install
npm run desktop       # build and launch the native Electron app
npm run build         # TypeScript + production renderer
npm test              # domain/unit tests
npm run test:e2e      # Electron end-to-end smoke tests
npm run lint
npm run typecheck
npm run dist:win      # NSIS installer + portable executable in release/
```

## قابلیت‌های ویندوز

- رندرر sandbox شده با `contextIsolation`، بدون Node.js، CSP محدود، IPC مبتنی بر allowlist و بررسی فرستنده، محدودیت navigation و Electron fuses.
- حداقل عرض واقعی ۴۲۰ پیکسل، ذخیرهٔ وضعیت پنجره، single instance، منوی فارسی و System Tray اختیاری.
- ادامهٔ پومودورو و یادآوری کارهای زمان‌دار در پس‌زمینه؛ اجرای اختیاری هنگام ورود به ویندوز.
- پشتیبان روزانهٔ اتمی با پنج نسخهٔ چرخشی، اعتبارسنجی schema و SHA-256، و snapshot خودکار پیش از restore.
- خروجی و ورودی iCalendar با تبدیل میان تاریخ جلالی سامان و تاریخ میلادی استاندارد ICS.

## تقویم و تعطیلات ایران

`تنظیمات ← تقویم و تعطیلات ایران` رویدادهای سال را از PersianHoliday/time.ir تازه می‌کند. برنامه:

- تنها یک نسخهٔ مشترک از دیتابیس منبع را دریافت می‌کند و برای درخواست‌های هم‌زمان دوباره دانلود نمی‌کند؛
- از ETag، امضای SQLite، `PRAGMA integrity_check` و SHA-256 استفاده می‌کند؛
- فایل‌ها را اتمی جایگزین می‌کند و در قطع شبکه به آخرین منبع سالم یا دادهٔ bundled برمی‌گردد؛
- جمعه‌ها، تعطیلات رسمی، رویدادهای قمری سال‌محور، خلاصهٔ تغییرات و مناسبت‌های شخصی را نمایش می‌دهد.

## انتشار امضاشده و به‌روزرسانی

فرایند `.github/workflows/release-windows.yml` برای release امضاشده آماده است و بدون این سه secret عمداً متوقف می‌شود:

- `CSC_LINK`: فایل/رشتهٔ base64 گواهی امضای کد Windows
- `CSC_KEY_PASSWORD`: گذرواژهٔ گواهی
- `SAMAN_UPDATE_URL`: نشانی HTTPS که `latest.yml`، installer و blockmap در آن منتشر می‌شوند

Build محلی بدون گواهی قابل اجراست اما Authenticode-signed نیست. نسخهٔ عمومی باید از workflow امضاشده ساخته شود؛ workflow پس از build امضای تمام فایل‌های `.exe` را بررسی می‌کند. Update feed در زمان build داخل `resources/update-config.json` قرار می‌گیرد و تا زمانی که HTTPS feed تنظیم نشده باشد UI آن را صریحاً غیرفعال نشان می‌دهد.

## ساختار

```text
electron/        native shell, calendar cache, backup service, updater, menus
src/features/    dashboard, calendar, planner, tasks, focus, habits, notes, settings
src/lib/         Jalali date boundary, recurrence, Persian NLP, backup and ICS logic
src/stores/      versioned Zustand persistence and migrations
tests/e2e/       packaged-shell interaction coverage
```

تاریخ canonical همیشه جلالی `yyyy-MM-dd` است. اطلاعات شخصی به هیچ سروری ارسال نمی‌شود.
