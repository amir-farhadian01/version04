# ADR-0087 — معماری رشد لایهٔ اجتماعی

تاریخ: 2026-12-09  
وضعیت: `PROPOSED` — تصمیم مستندی؛ هیچ تغییر/اجرا یا پذیرش runtime را مجاز نمی‌کند.  
مالک تصمیم: Amir؛ نویسنده: SystemMap.

## زمینه و واقعیت فعلی

چشم‌انداز محصول، پلتفرم محلیِ اجتماعی/کشف و عملیات کسب‌وکار است؛ این ADR جایگزین scope جاریِ محدود customer→provider offer-selection نیست. CRM فقط برای کسب‌وکارِ خود، فروشندهٔ مستقل و کارکنان/اعضای مجاز است؛ مدل دقیق account/membership/workspace هنوز باز است. مسیر AI بلندمدت باید API/SDK/connector، consent و audit داشته باشد.

`routes/socialFeed.ts` (`f73aa105…`) feed صفحه‌بندی‌شده را از Postgres/Prisma می‌خواند: filter دنبال‌شوندگان با `Follow`، مکان با `PostLocation` (bounding-box یا city)، و sort زمانی/`likeCount`. follow دارای unique/indexهای طرفین است (`prisma/schema.prisma`, `a9cbfe9c…`)؛ برای account پرطرفدار، این مسیر هنوز fan-out در read و queryهای follower/following است، نه fan-out-on-write یا cache اثبات‌شده. `routes/posts.ts` (`0fa52ea4…`) و `routes/workspaceSocial.ts` (`5b37a246…`) post/media URL ثبت می‌کنند؛ دومی membership/role اجتماعی Workspace را بررسی می‌کند.

schema برای `PostMedia` و `MediaAsset` URL، thumbnail، duration و moderation metadata دارد؛ migrationهای media/follow به‌ترتیب `e219b6b6…` و `ad53ab33…` هستند. اما source شاهدی برای transcode/thumbnail-worker، صف media یا storage عملیِ object-store ندارد: `server.ts` (`b2542ec9…`) `/uploads` محلی را static سرو می‌کند و Compose (`f949cd8c…`) MinIO را فقط declare می‌کند؛ runtime هر دو `UNKNOWN` است. `Notification` جدول دارد، ولی consumerهای فعلی `lib/bus.ts` (`aea7a22…`) فقط subjectهای order/contract/quote/payment را به Notification rows وصل می‌کنند؛ رویدادهای social publish می‌شوند اما consumer اجتماعی در همین evidence دیده نشد.

Redis (`lib/redis.ts`, `2d6d0bb9…`) fallback in-memory دارد؛ observability (`lib/observability.ts`, `27130eea…`) health/ready/metrics نصب می‌کند، اما collector، dashboard، alert و ظرفیت واقعی `UNKNOWN` هستند. NATS با `nc.publish` و `nc.subscribe` Core استفاده می‌شود و optional/non-fatal است؛ JetStream API/configuration در source مشاهده نشد.

## semantics رسمی brokerها

- [NATS JetStream](https://docs.nats.io/concepts/jetstream): Core NATS فقط پیام را به subscriber متصلِ همان لحظه می‌رساند (at-most-once، بدون replay)؛ JetStream persistence، consumer state، ack و replay/at-least-once می‌افزاید. پس Core حاضر برای notification best-effort است، نه record قابل replay.
- [RabbitMQ confirms](https://www.rabbitmq.com/docs/confirms): publisher confirm و consumer acknowledgement دو تأیید مستقل‌اند و application همچنان مسئول data safety/processing idempotent است.
- [Kafka documentation](https://kafka.apache.org/documentation/): برای log پایدار/partitioned و ecosystem stream/connector قابل بررسی است، اما هیچ استفاده‌ای در منبع حاضر ندارد.

## گزینه‌ها و تصمیم

| گزینه | مزیت | هزینه/ریسک | تصمیم |
| --- | --- | --- | --- |
| monolith ماژولار + worker مستقل | کم‌هزینه، همسو با Node/Prisma حاضر؛ مرز job روشن | نیازمند idempotency/outbox پیش از کار حیاتی | **اکنون انتخاب شد** |
| جداسازی تدریجی (media/notification/analytics) | استقلال scale فقط در hotspot اثبات‌شده | قرارداد/observability/مالکیت بیشتر | مسیر بعدی، فقط با trigger زیر |
| microservices کامل | isolation بالقوه | هزینهٔ عملیات/داده و ریسک premature distribution | ردِ فعلی |

در monolith، Postgres source-of-truth می‌ماند. برای هر side-effect قابل‌اعتماد، **Postgres outbox** در همان transaction نوشته و worker idempotent آن را مصرف می‌کند؛ Core NATS فقط best-effort باقی می‌ماند. وقتی notification/background به retry/replay پایدار نیاز یافت، JetStream را با consumer durable و idempotency key بررسی کنید؛ RabbitMQ تنها وقتی routing/queue semantics و confirms آن نیاز مستند دارند؛ Kafka فقط برای analytics/event-retention و چند مصرف‌کنندهٔ مستقل با replay طولانی، نه notification ساده.

## سناریو، trigger و مسیر برگشت‌پذیر

| سناریو | ریسک/اندازه‌گیری لازم | شرط جداسازی یا broker |
| --- | --- | --- |
| ordinary | user count با concurrency/RPS یکی نیست؛ p95/p99، DB/Redis/resource consumption و backlog را اندازه بگیرید | تا وقتی SLO و saturation مستند نیست، monolith + query/index review |
| hot-city | geo/feed query و cache-miss می‌تواند DB را داغ کند | فقط با p95/p99 و DB CPU/IO یا backlog مستند، read-model/cache یا feed worker جدا؛ data/privacy review لازم |
| popular-account | followers زیاد ≠ concurrent reads؛ read fan-out/notification burst را جدا اندازه بگیرید | فقط با backlog، delivery-failure یا resource saturation مستند: outbox+worker؛ replay لازم شد JetStream؛ analytics retention لازم شد Kafka |

هر worker ابتدا همان repo/schema و feature flag/rollback عملیاتیِ مستقل دارد؛ outbox payload versioned، dedupe/idempotency و retention باید پیش از broker پایدار تعریف شوند. media worker تنها پس از تصمیم storage، threat model، محدودیت file/type، moderation و معیار پردازش ویدئو؛ انتقال به service جدا تنها پس از سناریوی اندازه‌گیری‌شده.

## پیامدها، مجهولات و پذیرش آینده

پیامد فوری فقط ثبت این مرزهاست: `social.*` Core publish ممکن است از دست برود؛ social Notification، media processing، MinIO wiring و throughput هیچ‌کدام اثبات نشده‌اند. اجرای آینده باید نرخ ورودی/خروجی، concurrent connections، RPS، p95/p99، queue/outbox backlog، DB/Redis CPU/memory/IO، خطا/retry/dedupe و هزینهٔ resource را ثبت کند؛ عدد ظرفیت در این ADR تعیین نشده است. هیچ ادعای runtime، backup/recovery، release یا پرداخت از این ADR نتیجه نمی‌شود.

## شواهد و دامنه

فایل‌های خوانده‌شده محدود به Gateway، Mandate، ARCH-001 checkpoint و source/config/schema/migrationهای نام‌برده در متن است. `CURRENT` فقط حضور در منبع/پیکربندی است؛ Docker/Compose یا سند تاریخی شاهد اجرا نیست. بازبینی مستقل لازم است: تطابق source/SHA، نبود JetStream و video worker، و درستی حدود تصمیم/trigger.

## Addendum — 2026-12-09: تفکیک حوزه و سبک معماری

این تکمله بر نسخهٔ pinned `4cd0fcb934572876d40fbb294687b76b0260862ddf8b0c3dfbfcec597d23368b` افزوده شده است؛ QA قبلی به آن منتقل نمی‌شود. چهار محور مستقل‌اند: **استقرار** (monolith در برابر microservices یا serverless)، **ساختار درون‌برنامه‌ای** (layered یا hexagonal)، **تعامل** (sync request/response یا event-driven)، و **read/write** (مدل عادی یا CQRS). بنابراین واژه‌های این جدول جایگزین هم نیستند.

| الگو | محور دقیق | کارکرد/هزینه در این ADR |
| --- | --- | --- |
| Monolith | استقرار | یک deploy/process یا واحد عملیاتی؛ اکنون `PROPOSED` به‌دلیل Node/Prisma و هزینهٔ کمتر |
| Microservices | استقرار + ownership مستقل | deploy/data/contract جدا؛ `PROPOSED_LATER`، نه پیش‌فرض، چون عملیات و consistency گران‌تر می‌شود |
| Serverless | استقرار/اجرا | function-triggered؛ `UNKNOWN` در source و برای job سبک فقط پس از نیاز/محدودیت محیط بررسی می‌شود |
| Layered | ساختار داخلی | route → application/domain → persistence/integration؛ هر دو حوزه می‌توانند **layered** باشند |
| Hexagonal | ساختار داخلی | port/adapter برای تعویض broker/storage؛ برای boundaryهای outbox/media آینده مفید، اکنون `PROPOSED` نه ادعای پیاده‌سازی |
| Event-Driven | تعامل | event پس از write؛ `CURRENT` برای publish Core NATS، اما durable/replay `UNKNOWN` |
| CQRS | مدل read/write | read model جدا از command write؛ `PROPOSED_LATER` فقط برای hotspot اندازه‌گیری‌شده، نه اکنون |

**پاسخ صریح:** Social و Services می‌توانند internal متفاوت داشته باشند و هر دو layered بمانند. امروز هر دو در یک codebase و استقرار Express با route mountهای `server.ts` (`b2542ec9…`) هستند؛ این با «دو استقرار مستقل» فرق دارد. دو استقرار مستقل تنها پس از data ownership، contract versioning، observability، rollback و معیار جداسازی مستند معنا دارد.

| حوزه | امروز / ownership / contract | مثال منبع و مسیر جداسازی با شاهد | ریسک/هزینه |
| --- | --- | --- | --- |
| Social: feed/media/notification | `CURRENT` source: write/readهای Post/Follow/MediaAsset در Postgres؛ owner آیندهٔ داده: Social domain، اما اکنون DB مشترک. contract فعلی HTTP و `social.*` Core NATS best-effort؛ durable contract `UNKNOWN`. | `routes/socialFeed.ts` `f73aa105…`: feed از `Follow`/`PostLocation` می‌خواند و `social.post.created` publish می‌کند؛ `routes/workspaceSocial.ts` `5b37a246…` access role را بررسی می‌کند. ابتدا query/index و outbox+worker در همان deployment؛ فقط با p95/p99، DB/Redis saturation، backlog/delivery failure یا replay/retention مستند، read-model/media/notification deployment جدا؛ JetStream تنها برای replay لازم. | fan-out حساب پرطرفدار، media/storage/moderation و delivery؛ جداکردن زودهنگام، contract و privacy/operation cost می‌افزاید. |
| Services: booking/order/CRM | `CURRENT` source: Order/contract/workspace CRM در Postgres مشترک؛ owner آینده: Services domain با workspace authorization. contract فعلی HTTP و order/attempt events؛ cross-domain durable contract `UNKNOWN`. | `routes/orders.ts` `761e2834…` انتخاب/رزرو را transactional می‌کند؛ `routes/workspaceCrm.ts` `0d0829c…` membership و scope مشتری workspace را enforce می‌کند؛ `routes/workspaces.ts` `f57b6fcc…` inbox/attemptها را دارد. ابتدا layered modular و transaction boundary حاضر؛ فقط با measured contention/p95/p99، DB resource saturation یا مستقل‌شدن lifecycle/مالکیت داده، worker سپس deployment جدا؛ CQRS فقط وقتی read pressure اثبات شود. | correctness/tenant isolation و transaction consistency؛ split بدون outbox/idempotency و contract versioning، consistency و هزینهٔ عملیات را بدتر می‌کند. |

**نامعلوم و مرز:** runtime، ظرفیت، concurrency/RPS، پ95/پ99، backlog و resource consumption اندازه‌گیری نشده‌اند؛ user count جای این معیارها نیست. Core NATS/Compose یا نام route، دو deploy مستقل یا آماده‌بودن را ثابت نمی‌کند. ترتیب پیشنهادی فقط: measure → boundary/contract/outbox → worker در همان استقرار → evidence مستقل → جداسازی؛ نه کد، نصب، run یا تغییر محیط.
