# ARCH-002 — بازبینی مستقل ADR رشد اجتماعی

تاریخ: 2026-12-09  
بازبین: QA مستقل (خارج از SystemMap/ReleaseGuard)  
موضوع بازبینی: `docs/adr/ADR-0087-social-growth-architecture.md`  
SHA پروندهٔ ADR: `4cd0fcb934572876d40fbb294687b76b0260862ddf8b0c3dfbfcec597d23368b`  
نوع: بازبینی ایستای مستندات؛ هیچ test، نصب، اجرا، تغییر کد/محیط/BOARD یا اختیار release انجام/ایجاد نشد.

## حکم

**`ACCEPTED_STATIC`** — ADR-0087 با شواهد منبعِ نام‌برده، مرزهای `PROPOSED` و محدودیت‌های کار مستندی سازگار است. این حکم، تأیید runtime، ظرفیت، delivery، recovery، readiness یا اجرای تصمیم نیست.

## Context Pack خوانده‌شده

- `docs/control/README.md`، Product Mandate 2026-11-23 (چشم‌انداز، تصمیم CRM و بخش C)، نقش QA و نقش T5.
- ADR-0087 با SHA بالا.
- فقط پرونده‌های شواهد نام‌برده در Context Pack و schema مرتبط. وضعیت runtime عمداً `UNKNOWN` باقی ماند.

## تطبیق مستقل شواهد

| ادعا در ADR | شاهد مستقل | نتیجه |
| --- | --- | --- |
| feed اجتماعی/جغرافیایی و follow در Postgres/Prisma | `routes/socialFeed.ts` SHA `f73aa1053ee03cbb02acfd6d1cd2a93c21318250e19112b3f5cd1b4d567da045`: `Follow` برای `followingOnly`، lookup مکان با bounding box ثابت یا city، مرتب‌سازی `likeCount`/`publishedAt`; `prisma/schema.prisma` SHA `a9cbfe9c0ba72b0cc9f8b3d4e866b1df97a8eda2486152c3f146a22f442391b2`: unique و indexهای `Follow` و مدل‌های `Post`/`PostLocation` | سازگار. `radiusKm` ورودی دارد، اما در منبع بررسی‌شده در محاسبهٔ فاصله به‌کار نمی‌رود؛ ADR ادعای محاسبهٔ دقیق radius نکرده است. |
| post، رسانه و social workspace | `routes/posts.ts` SHA `0fa52ea4a3b577269c2ffb93cb36553491042c17356ee9cd40fb243982039888` و `routes/workspaceSocial.ts` SHA `5b37a246dd173828c5c43daa68529e0804ceaf0b20b86a7401900ccee65eb018`: ثبت URL/type رسانه و کنترل membership/role؛ schema: `PostMedia` دارای thumbnail/duration و `MediaAsset` | سازگار. هیچ شاهدی از transcode/thumbnail consumer یا video worker در جست‌وجوی محدود source پیدا نشد؛ بنابراین ADR به‌درستی آن را موجود نمی‌داند. |
| NATS Core اختیاری و notification اجتماعی اثبات‌نشده | `lib/bus.ts` SHA `aea7a22b530b9ef791d62af71bdc7d7f08ceb0c2e52f159439498a9f3c3eb962`: `nc.publish`، `nc.subscribe` و catch غیرکشنده؛ consumerهای Notification فقط order/contract/quote/payment؛ subjectهای `social.*` تعریف/منتشر می‌شوند اما consumer اجتماعی در این فایل نیست. `server.ts` SHA `b2542ec9d375734a6001c853815656cbf4d8e8dad2b49684a781d52d84a83eca`: خطای اتصال NATS non-fatal است. | سازگار. در source/config بررسی‌شده API/config JetStream مشاهده نشد. |
| Redis، مشاهده‌پذیری، storage و runtime | `lib/redis.ts` SHA `2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d`: fallback حافظه؛ `lib/observability.ts` SHA `27130eeea145bf44c678b5923e31f906eb2c1a47d9e5cb2ee6ffb4eeb9700f07`: check/metric محلی؛ `server.ts`: `/uploads` static؛ `docker-compose.yml` SHA `f949cd8cfc186b80bade18bd2e00edb2894405823a741543c0d3528c496bec68`: declarations MinIO/NATS/Redis. | سازگار. Compose شاهد اجرای MinIO یا NATS نیست؛ runtime، collector/dashboard/alert، backup/recovery و ظرفیت `UNKNOWN` هستند. |

## semantics و تصمیم‌پذیری

- پیوندهای رسمی ADR درست و متناسب‌اند: [NATS JetStream](https://docs.nats.io/concepts/jetstream) صریحاً Core را at-most-once و بدون replay برای subscriber حاضر، و JetStream را persistence/replay/ack و at-least-once معرفی می‌کند؛ نتیجهٔ ADR دربارهٔ نامناسب‌بودن Core برای اثر قابل‌اعتماد درست است.
- [RabbitMQ confirms](https://www.rabbitmq.com/docs/confirms) publisher confirm و consumer acknowledgement را دو سازوکار مستقل می‌داند و مسئولیت data safety را همچنان مشترک با application می‌گذارد؛ ADR نه exactly-once و نه تضمین پردازش را ادعا نمی‌کند.
- [Kafka documentation](https://kafka.apache.org/documentation/) مرجع رسمی است؛ ADR آن را فقط گزینهٔ بعدی برای retention/analytics و مصرف‌کننده‌های مستقل می‌گذارد، نه قابلیتِ موجود یا انتخاب فعلی. ادعای order/delivery سراسری برای Kafka نشده است.
- مقایسهٔ monolith ماژولار + worker مستقل، جداسازی تدریجی و microservices کامل، یک انتخاب «اکنون» و مسیر برگشت‌پذیر دارد. triggerها به اندازه‌گیری p95/p99، backlog، DB/Redis CPU/memory/IO و خطا/retry/dedupe وابسته‌اند؛ عدد ظرفیت یا ادعای runtime ساخته نشده است. outbox، idempotency، نسخهٔ payload و feature-flag/rollback به‌درستی پیش‌شرط آینده‌اند، نه واقعیت حاضر.

## مرز و پیگیری

ADR دامنهٔ اجتماعی/جغرافیا/follow/media/notification را از CRM و release pilot سفارش→پیشنهاد→رزرو جدا نگه می‌دارد و هیچ اثر یا پذیرشی برای AA2 یا handoffهای backend/frontend ایجاد نمی‌کند. نخستین گلوگاه‌های «محتمل» (query feed/follow برای حساب پرطرفدار، geo lookup، burst side-effect رسانه/notification) و مجهولات به‌صورت مشروط بیان شده‌اند، نه ثابت‌شده. هر اجرای بعدی باید به مالک backend/infra/security/QA با قرارداد workload، محیط ایزوله و evidence runtime مستقل ارجاع شود.

## روش و محدودیت

بازبینی با خواندن ایستا و `sha256sum` پرونده‌های Context Pack و جست‌وجوی محدود برای `jetstream`، consumer اجتماعی و transcode/thumbnail worker انجام شد. اجرای برنامه، اتصال broker/DB، benchmark و تست انجام نشد؛ بنابراین این گزارش هیچ gate پنج‌گانه یا آمادگی محصول/release را PASS نمی‌کند.
