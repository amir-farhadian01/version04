# ARCH-001 — بازبینی مستقل QA (ایستا)

تاریخ: 2026-12-09 (Toronto)  
بازبین: QA Acceptance Coordinator (مستقل از نویسندهٔ SystemMap و ReleaseGuard)  
دامنه: فقط تطبیق ایستای سند/نقشه با checkout حاضر؛ بدون تست، اجرای محیط، تغییر کد یا BOARD.

## رأی

**NEEDS_REVISION (دقت مستندات).** این رأی پذیرش معماری محصول، آمادگی اجرایی/release یا پنج‌گیت نیست. `AA2` همچنان **HELD** است و SVG/PNG همچنان تحویل نشده/`UNVERIFIED` باقی می‌ماند؛ فقدان renderer محلی توجیهی برای نصب ابزار یا ادعای خروجی تصویری نیست.

## ورودی‌های بازبینی‌شده

| مورد | SHA-256 بازخوانی‌شده | نتیجه |
| --- | --- | --- |
| گزارش اصلی | `54a4ce69dba05267106e348f5e99b1abec1ec621211d8ef8b5f1aa01ae1289b3` | با Context Pack یکسان |
| Mermaid | `13646d6e8b95befd6166fe306ca024f1a1ef1aa7555173e688c127a2bc13ef37` | با Context Pack یکسان |
| شاهدهای S/O/P/C/F/FO/FD/M/RI/BU/OB/ST | SHAهای جدول گزارش | همه با فایل‌های حاضر یکسان |

## تطبیق‌های موفق

- mount `/api/orders` در `server.ts:126-132` و endpointهای draft/submit/candidates/select-provider در `routes/orders.ts:1007,1209,2344,2439` وجود دارند.
- مدل‌های `Order`، `OrderContract`، `ContractVersion` و `AuditLog` در `prisma/schema.prisma` وجود دارند و سرویس‌های Compose فقط پیکربندی‌اند؛ گزارش به‌درستی runtime را از Compose استنتاج نکرده است.
- برچسب‌های `CURRENT` را به «شاهد source/config»، Stripe را `PILOT`/وابسته به secret و runtime/sink مشاهده‌پذیری را `UNKNOWN` محدود کرده است. پیشنهادها نیز از وضعیت فعلی جدا و بدون فرض microservice هستند.

## نقص‌های نیازمند اصلاح

1. فایل `.mmd` سه اعلان مستقل `flowchart` در خطوط 5، 36 و 65 دارد. یک سند Mermaid یک نمودار قابل parse/render می‌پذیرد؛ بنابراین سه‌نما در یک فایل به‌صورت قابل‌ویرایش/سازگار اثبات نشده‌اند. آن‌ها را به سه فایل `.mmd` مستقل (یا یک نمای واحد) تفکیک کنید و در گزارش به هر سه لینک دهید. بدون renderer نصب‌شده، این بازبین فقط نقص ساختاری را ثبت می‌کند و صحت render را PASS نمی‌دهد.
2. در نمای جریان، یال `Select --> Contract` با عنوان «creates/updates contract path» به `routes/orders.ts:2439` نسبت داده شده، اما handler انتخاب فقط Order/attempt/job/audit را در transaction به‌روزرسانی می‌کند. ایجاد `OrderContract`/`ContractVersion` در مسیر دیگری در همان فایل (`routes/orders.ts:920-945`) دیده می‌شود. یال را حذف/به مسیر درست منتقل کنید یا آن را `UNKNOWN` با شاهد صحیح برچسب بزنید.
3. node کلاینت در نمای جریان `CURRENT: 2c17ab4d, M` دارد، ولی `2c17ab4d` در کلید شواهد و جدول SHA گزارش تعریف نشده است. یا آن را به شاهد کامل جدول وصل کنید، یا حذف کنید تا هر اتصال مهم قابل حسابرسی بماند.

## محدودیت‌ها و handoff

هیچ command تست یا inspection runtime اجرا نشد؛ hashها و تطبیق مسیرها فقط شواهد ایستا هستند. پس از اصلاح، بازبین مستقل باید SHAهای جدید، parse/editability هر فایل Mermaid و یال قرارداد را دوباره تطبیق دهد. فقط پس از آن می‌توان رأی **ACCEPTED_STATIC** برای دقت مستندات صادر کرد؛ نه برای AA2 یا پذیرش اجرایی.

---

## بازبینی اصلاحیه (همان دامنهٔ ایستا)

ورودی اصلاح‌شدهٔ بازخوانی‌شده: Markdown `f9ccdbf74bd0783af74210e79baa70095b118ef84b1dd5d13ca428731da35e0f` و Mermaid `1c7ec8037b027ce9f1b0b287bafe02a5fcb04e2b2735d1d169427d62a7cabee5`؛ هر دو با Context Pack اصلاحیه یکسان‌اند.

**رأی جدید: NEEDS_REVISION (فقط دقت مستندات).** اصلاحیه سه نقص پیشین را تا حد ساختار/مدل جریان رفع کرده است: Mermaid اکنون یک `flowchart` واحد با سه `subgraph` دارد؛ یال نادرست selection→contract حذف شده؛ و مسیر `select-provider` با `routes/orders.ts:2439-2575` برای Order/attempt/AuditLog/JobRecord درست نمایش داده شده است. `AA2=HELD`، `UNKNOWN`های runtime و محدودیت SVG/PNG بدون تغییر و صحیح‌اند.

مانع باقیمانده: SHA کامل FOW در جدول گزارش `2c17ab4d77e3d9a3623db7d25cb432a97d97b2ed7801a5afede29f8160fc4a0` ثبت شده، ولی SHA-256 واقعی `frontend/src/pages/order/OrderWizard.tsx` در checkout حاضر `2c17ab4d77e3d9a3623db7d25cb432a97d97b2ed7801a5afede29f8160fc4b46` است. در نتیجه شاهد node `OrderWizard` هنوز قابل انطباق دقیق نیست. تنها همین مقدار SHA را اصلاح و SHA جدید گزارش/Mermaid را برای بازبینی مجدد ارائه کنید؛ هیچ اجرای runtime یا تولید SVG/PNG لازم/مجاز نیست.

---

## بازبینی نهایی اصلاحیه (همان دامنهٔ ایستا)

ورودی نهایی بازخوانی‌شده: Markdown `56eee5cf4d2ef22f781fd5c83707060102b84f9fcc936e8fb791ac89885227b4`، Mermaid `c8d95c030067a5364174603bd2a6556db8c416d7d8cf58b7d34bb064c66d7f2f` و شاهد FOW `2c17ab4d77e3d9a3623db7d25cb432a97d97b2ed7801a5afede29f8160fc4b46`؛ هر سه با checkout حاضر یکسان‌اند.

**رأی نهایی: ACCEPTED_STATIC (فقط دقت مستندات ARCH-001).** Mermaid یک `flowchart` واحد با سه `subgraph` قابل‌ویرایش دارد؛ کلید FOW اکنون کامل و قابل‌انطباق است؛ جریان `select-provider` فقط Order/attempt/AuditLog/JobRecord را مطابق `routes/orders.ts:2439-2575` نشان می‌دهد و یال نادرست قرارداد حذف شده است. برچسب‌های `CURRENT`/`PILOT`/`UNKNOWN`، جداسازی پیشنهادهای آینده، و عدم استنتاج runtime از Compose در بازبینی ایستا سازگار ماندند.

این رأی SVG/PNG یا render محلی را تأیید نمی‌کند (هیچ renderer/تصویر تحویلی بررسی نشد)، `AA2` را از **HELD** خارج نمی‌کند و پذیرش محصول، runtime، امنیت، قابلیت بازیابی یا پنج‌گیت نیست.
