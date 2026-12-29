# ARCH-001 — نقشهٔ معماری شواهدی Version04

تاریخ: 2026-12-09 (Toronto)  
مالک مستند: SystemMap (Software Architecture Documentation Agent)  
نوع: بازبینی ایستا و مستندات؛ بدون اجرای سرویس، آزمون، تغییر کد/محیط/BOARD یا تماس خارجی.

## نتیجهٔ کوتاه

نقشهٔ قابل‌ویرایش در [ARCH-001-VERSION04-ARCHITECTURE-2026-12-09.mmd](ARCH-001-VERSION04-ARCHITECTURE-2026-12-09.mmd) است: یک `flowchart` Mermaid واحد و قابل‌پردازش با سه `subgraph` برای نمای کلی، جریان سفارش→پیشنهاد→رزرو، و مرز داده/سرویس خارجی. SVG/PNG تحویل نشده است: renderer محلی قابل‌استفاده مشاهده نشد؛ طبق کارت نقش، نصب یا دریافت renderer مجاز نیست.

مبنای دقیق: `HEAD=e859e93e094a77a69ba95c912267b334c24cd63c` روی شاخهٔ dirty `release/staging-20261130`. بنابراین SHA هر فایل زیر، نه فقط HEAD، شاهد نقشه است. وضعیت `CURRENT` یعنی اتصال در منبع/پیکربندی حاضر دیده شد، نه اجرای زنده.

## کلید شواهد اتصال‌ها

| کلید | فایل و SHA-256 | شاهد ایستا / وضعیت |
| --- | --- | --- |
| S | `server.ts` — `b2542ec9d375734a6001c853815656cbf4d8e8dad2b49684a781d52d84a83eca` | دو Express app، mount مسیرها، Prisma/Redis/NATS/media و webhook؛ `CURRENT` منبع |
| O | `routes/orders.ts` — `761e2834fd7f8c8ce876cd42101972931ff77e846a2902e556292410d6c4a2e1` | draft/submit/candidates/select-provider، تراکنش و کنترل ظرفیت؛ `CURRENT` منبع |
| P | `prisma/schema.prisma` — `a9cbfe9c0ba72b0cc9f8b3d4e866b1df97a8eda2486152c3f146a22f442391b2` | `Order`، `ProviderServicePackage`، `Payment`، `OrderContract`، `ContractVersion` و `AuditLog`؛ `CURRENT` قرارداد داده |
| C | `docker-compose.yml` — `f949cd8cfc186b80bade18bd2e00edb2894405823a741543c0d3528c496bec68` | PostgreSQL، postgres-media، Redis، NATS، MinIO، Traefik و web-app تعریف شده‌اند؛ `CURRENT` پیکربندی و `UNKNOWN` runtime |
| F/FO/FD/FOW | `frontend/src/main.tsx` — `d8a9c10cc1ec5ce9de8350aa5853f8ab7b805882279304b3eb1e49451b606492`؛ `services/orders.ts` — `41424e29117908093fc4fdd36e4c8e5fbf7efb40cf80079551cf09613469d5e3`؛ `services/orderDraft.ts` — `ade2e779a5fd9af52bef5b4eb58ab6cbc4f0ab0be76cdda10522cd56c136bc03`؛ `pages/order/OrderWizard.tsx` — `2c17ab4d77e3d9a3623db7d25cb432a97d97b2ed7801a5afede29f8160fc4b46` | React/Vite entry و فراخوانی API سفارش؛ `CURRENT` منبع |
| M | `flutter_project/lib/main.dart` — `675d01b2b2dbd0e94b2d0120f2077527e4772a8eea3b1faf48ee292a770d1f3b` | مسیرهای سفارش Flutter؛ `CURRENT` منبع |
| RI/BU/OB | `lib/redis.ts` — `2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d`؛ `lib/bus.ts` — `aea7a22b530b9ef791d62af71bdc7d7f08ceb0c2e52f159439498a9f3c3eb962`؛ `lib/observability.ts` — `27130eeea145bf44c678b5923e31f906eb2c1a47d9e5cb2ee6ffb4eeb9700f07` | fallback Redis، bus و instrumentation؛ `CURRENT` منبع، وضعیت اتصال/sink `UNKNOWN` |
| ST | `routes/stripeWebhook.ts` — `2d6ddb453769fe7a97e54f227ea1fa2b8c18878b90cd673347e76e2d667f4b71`؛ `lib/stripe.ts` — `b756a3db3a447796e2c76dfb7cbdc1e22adf4523c27645e75ef939b2fab016bc`؛ `lib/paymentProvider.ts` — `cb1d8c12a05a076b8a734d54e3044bf141c272e04f45fd2dafeb0128a48ff141` | Stripe فقط وابسته به secrets و در source به staging/test محدود شده؛ `PILOT`، پیکربندی و تماس واقعی `UNKNOWN` |

### مرز و جریان واقعیِ قابل‌استناد

- `server.ts` مسیر `/api/orders` را به `routes/orders.ts` mount می‌کند؛ router پس از احراز هویت، draft (`:1007`) و submit (`:1209`) را ثبت می‌کند.
- submit، اعتبارسنجی و تغییر `Order` به `submitted` را همراه `AuditLog` در تراکنش Prisma انجام می‌دهد؛ سپس publish و جست‌وجو/تطبیق provider را فرا می‌خواند. route `select-provider` ظرفیت را دوباره در تراکنش کنترل می‌کند، `Order` و attemptها را به‌روز و `JobRecord` را upsert می‌کند؛ در آن route ایجاد/به‌روزرسانی `OrderContract`/`ContractVersion` دیده نشد، پس یال انتخاب→قرارداد از نقشه حذف شده است.
- client وب مسیرهای سفارش را از serviceهای خود می‌خواند؛ Flutter نیز در `ApiService` مسیرهای create/submit/candidates/select-provider و در `main.dart` صفحات سفارش را دارد. این صرفاً وجود integration در source است؛ E2E یا اجرای دستگاه ثابت نشده است.
- Compose صرفاً topology اعلام می‌کند. نه MinIO، نه Traefik، نه PostgreSQL/Redis/NATS و نه web-app در این تحویل «در حال اجرا» قلمداد نشده‌اند.

## ایرادهای ثابت‌شده و مجهولات

**ثابت‌شده:**

- Redis در کد به fallback حافظه‌ای تنزل می‌کند و NATS/media DB در startup non-fatal هستند؛ بنابراین رفتار degraded در source تعریف شده، اما دوام/کارایی آن آزموده نشده است.
- `uploads/` به‌صورت static از filesystem process سرو می‌شود؛ در همین نقشه شاهدی برای اتصال عملی برنامه به MinIO نیست.
- مرز tenant/workspace در داده و routeها وجود دارد، ولی پذیرش مستقل T4 برای همهٔ مسیرهای سفارش/رزرو از این بررسی ایستا نتیجه نمی‌شود.

**مجهول:**

- runtime، نسخهٔ image، migration/schema اعمال‌شده، سلامت backup/restore، اتصال واقعی سرویس‌های Compose و پیکربندی secrets همگی `UNKNOWN` هستند.
- مشاهده‌پذیری end-to-end (collector، dashboard، alert، retention) و ظرفیت/latency واقعی `UNKNOWN` است.
- وضعیت واقعی Stripe، هرگونه payment و ذخیره/پردازش دادهٔ حساس `UNKNOWN` است؛ `PILOT` در source برابر فعال‌بودن نیست.
- `AA2` برای eligibility-loss همچنان **OPEN / HELD** است: API-contract approval، legal/counsel gate و approved disposable-PG preflight/manifest باز هستند؛ هیچ پذیرش اجرا یا انتقال پذیرش تاریخی ادعا نمی‌شود.

## پیشنهادهای Enterprise (آینده، جدا از واقعیت فعلی)

| پیشنهاد | اثر | هزینه | وابستگی | مالک | معیار پذیرش |
| --- | --- | --- | --- | --- | --- |
| E1: runbook بازیابی و تمرین restore برای PostgreSQL/media | قابلیت بازیابی و RPO/RTO قابل‌سنجش | متوسط | مالک محیط، backup محل امن، دادهٔ مصنوعی | ReleaseGuard + DBA | restore ایزوله با manifest، زمان/نتیجه ثبت‌شده؛ بدون ادعای production |
| E2: مرز object storage را صریح کن (uploads یا S3/MinIO) | کاهش ابهام دوام و مقیاس media | متوسط | تصمیم معماری، threat model و migration جداگانه | Architecture + Backend | ADR و تست سازگاری؛ تا آن زمان MinIO «فعال» نامیده نشود |
| E3: SLO/alert حداقلی برای API، DB، صف و jobها | مشاهده‌پذیری و نگهداری بهتر | کم تا متوسط | sink/collector و مالک on-call | SRE/ReleaseGuard | dashboard و alert آزمایشی از محیط ایزوله، با معیار latency/error و retention |
| E4: ماتریس authorization/tenant برای order-selection | کاهش خطر دسترسی میان مشتری/Workspace | متوسط | API contract و پنج‌گیت T2/T4 | APIShield + QA | تست disposable برای customer/Workspace نامرتبط؛ دادهٔ نامرتبط تغییر نکند |
| E5: ظرفیت و degraded-mode budget برای matching | رفتار قابل‌پیش‌بینی در Redis/NATS unavailable | متوسط | runner ایزوله و threshold مصوب | Backend + ReleaseGuard | T5 مصوب با workload/threshold و گزارش؛ تا آن زمان `BLOCKED` |

هیچ‌یک از این‌ها migration معماری یا microservice را پیش‌فرض نمی‌گیرد؛ هر کدام scope مستقل، تصمیم مالک و پذیرش جدا می‌خواهد.

## محدودیت و handoff مستقل

- Mermaid به‌صورت خوانش انسانی بازبینی شد؛ renderer نصب‌شده پیدا نشد، پس PNG/SVG تولید نشده است.
- بازبین مستقل باید node/edgeهای `.mmd`، SHAهای جدول و ادعاهای CURRENT/PILOT/PROPOSED/UNKNOWN را با checkout dirty حاضر تطبیق دهد. پذیرش این سند، پذیرش محصول یا release نیست.
- خوانده‌شده: کارت SystemMap، Gateway/Control entry، Mandate، BOARD و Lane AC/AA2، `docs/ARCHITECTURE.md` و فایل‌های شاهد جدول. اسناد قدیمی معماری برای واقعیت runtime استفاده نشده‌اند.
