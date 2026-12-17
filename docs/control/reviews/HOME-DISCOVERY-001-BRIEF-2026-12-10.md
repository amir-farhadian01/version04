# HOME-DISCOVERY-001 — بریف Local Discovery & Home Growth

**وضعیت:** READY FOR INDEPENDENT MARKET-STRATEGY REVIEW (مستند؛ نه مجوز انتشار/پیاده‌سازی)  
**مالک:** Local Discovery & Home Growth (Product & UX) · **اسکیل‌های اجراشده:** `content-strategy` و `experiment-design`  
**دامنه:** یک محلهٔ کاندید در Vaughan، بازدیدکنندهٔ مهمانِ EN/fr-CA؛ بدون GPS، ورود، API، انتشار، دادهٔ شخصی یا تغییر کد. **تاریخ بازیابی منابع:** 2026-12-10.

## واقعیت موجود و تصمیم محتاطانه

Inventory فقطِ فراداده: `HomeNewsArticle` اکنون title/body/summary/category (`sports|community|events|city|promotions`)، `publishedAt`، `expiresAt`، active/archive و featured دارد؛ مسیر عمومی فقط خبرِ فعال، منتشرشده و منقضی‌نشده را برمی‌گرداند. `UtilityLink` نیز title/url/category/description/sort دارد. هیچ‌کدام در قرارداد خوانده‌شده **neighbourhood، price/free basis، start/end event، source URL/rights، verifiedAt، cancellation یا duplicate key** ندارند. پس این پیشنهاد جایگزین CMS نیست و هیچ «رویداد تأییدشده»ی را ادعا نمی‌کند.

**هدف کاربر/فرضیه:** اگر مهمان محله را دستی انتخاب کند و دست‌کم یک برنامهٔ واقعاً رایگان، زمان‌دار و راستی‌آزمایی‌شده ببیند، ارزش محلی را پیش از ورود تجربه می‌کند؛ CTA فقط پس از «ذخیره» ظاهر می‌شود. این فرضیه است، نه شواهد بازار.

## جریان کم‌جزئیات موبایل (preview پیشنهادی، نه محصول)

```text
[Home / Nearby] → [Choose neighbourhood] → [Free this week]
  guest                list: local label          card: title, date/time,
  EN | fr-CA            manual list + Change      venue, “Free”, source,
                                                  verified date → [Save]
                                                              │
                                      ┌───────────────────────┴──────────────┐
                                      ↓                                      ↓
                             [Sign up to save]                       [Not now]
                             account intent only;                    remain guest
                             no reservation/reminder
```

حالت‌ها: (۱) empty: «هنوز برنامهٔ رایگانِ تأییدشده نداریم؛ محله را عوض کنید/بعداً ببینید»، بدون کارت ساختگی؛ (۲) stale: کارت از فهرست حذف و پیام تاریخ آخرین بررسی؛ (۳) inaccurate: «گزارش نادرستی» فقط پیشنهاد UX است، هیچ collection/ارسالی در این کار مجاز نیست؛ (۴) cancelled: برچسب لغو، خارج از CTA ذخیره و لینک منبع؛ (۵) source unreachable/unknown: منتشر نشود. عنوان، تاریخ/ساعت و منبع باید متن واقعی و قابل‌خواندن با screen reader باشند؛ کنترل محله/Save دکمهٔ دارای نام، ترتیب فوکوس و target لمسی کافی داشته باشد؛ زبان انتخاب‌شده EN یا fr-CA و تاریخ/منطقه به همان locale نمایش یابد (ترجمه/سیاست زبانی منبع: RESEARCH REQUIRED).

## منابع، editorial gate و هزینهٔ نگهداری

|نوع منبع عمومی|شاهد بازیابی‌شده|کاربردِ مجاز پیشنهادی|محدودیت/گیت|
|---|---|---|---|
|تقویم/خدمات شهرداری|[City of Vaughan Upcoming Events](https://www.vaughan.ca/upcoming-events) و [Recreation Services](https://www.vaughan.ca/about-city-vaughan/departments/recreation-services)، بازیابی 2026-12-10|کاندیدِ برنامه یا رویداد محلی|صفحهٔ رویداد JavaScript-dependent است؛ «free» و لغو برای هر مورد جدا تأیید شود؛ شرایط reuse، SLA و مجوز بازنشر **RESEARCH REQUIRED**.|
|تقویم کتابخانهٔ عمومی|[Vaughan Public Libraries calendar](https://www.vaughanpl.info/events_calendars/calendar_printable)، بازیابی 2026-12-10|کاندیدِ برنامهٔ اجتماعی/یادگیری|تقویم نمونه‌هایی با تاریخ دارد، اما قیمت، ظرفیت، cancellation و rights برای هر کارت ثابت نشده‌اند؛ **RESEARCH REQUIRED**.|

پیش از هر کارت: مالک محتوای Growth Operations، URL منبع، زمان واکشی، `verifiedAt`، مبنای رایگان‌بودن، تاریخ/محله، وضعیت و کلید رفع‌تکرار را دستی تأیید کند؛ خروجی فاقد هرکدام **رد** شود. محتوای خلاصه‌شده و پیوند به منبع، نه کپی کامل. هزینه/مالکیت cadence و حق استفاده هنوز نامعلوم است؛ تا تعیین آن هیچ feed/partner/API فعال نشود.

## اندازه‌گیری کمینه و آزمایش واحد

این سند tracking فعال نمی‌کند. اگر پس از تأیید جداگانه instrumentation مجاز شد، فقط رخدادهای first-party و بدون موقعیت دقیق/نام/ایمیل: `neighbourhood_selected`، `eligible_free_card_viewed`، `save_intent`، `signup_completed_within_7d` (با شناسهٔ حداقلیِ مجاز). معیار اصلی: تعداد **first-time eligible guest sessions** که signup را ظرف ۷ روز تکمیل می‌کنند ÷ همان sessionها؛ بازگشت ۷روزه و save intent ثانویه‌اند. baseline، target، حجم نمونه و رضایت/retention policy: **RESEARCH REQUIRED**.

**آزمایش پیشنهادی (اجرا نشده):** فقط پس از baseline، consent/privacy و قابلیت assignment: مهمانان واجدشرایط به «انتخاب محله + کارت‌های تأییدشده» در برابر Home کنترل فعلی، واحد=session، معیار/denominator بالا، guardrail=کارت stale/cancelled نمایش‌داده‌شده، زمان تا اولین کارت مفید، abandonment و گزارش نادرستی. هیچ metric switching؛ توقف اگر منبع از اعتبار افتاد یا کارت فاقد metadata شد. هدف عددی تعیین نمی‌شود تا baseline مستقل به‌دست آید.

## گیت، نتیجه و handoff

**LEGAL/SAFETY/MONEY-ACTION:** BLOCKED برای نشر/استفادهٔ منبع تا rights، freshness SLA، مالک نگهداری، privacy/consent و هزینه روشن شود؛ بیمه و مقایسهٔ قیمت خارج از این بریف‌اند. **اثر واقعی:** یک بریف و فلو فقط در این فایل؛ تست واقعی **۰** (مستند-فقط؛ تست تکراری اجرا نشد). **درس اسکیل:** «رایگان» یک claim قابل‌چک است، نه category؛ باید evidence field و owner داشته باشد.

### Context Pack برای Market Strategy (بازبین مستقل)

- Task/Board: `docs/control/tasks/HOME-DISCOVERY-001.md` و `BOARD.md` (INTAKE_READY، docs-only).
- Inventory: `routes/homeContent.ts` و `frontend/src/services/homeContentApi.ts`؛ شکاف‌های metadata بالا.
- رأی خواسته‌شده: آیا دو نوع منبع، جداسازی fact/hypothesis، denominator آزمایش و stop gates کافی‌اند؟ رأی جداگانه `ACCEPTED_STATIC` / `NEEDS_REVISION` / `BLOCKED`؛ بدون اجرای محصول یا بازگویی QA.
- مالک بعدی: Growth Operations برای rights/SLA/metadata و Market Strategy برای baseline و کیفیت آزمایش؛ MobileGate فقط پس از preview task مجاز و جدا.
