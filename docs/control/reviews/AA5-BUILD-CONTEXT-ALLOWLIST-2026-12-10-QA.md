# AA5 — بازبینی مستقل QA برای طرح Build Context

**حکم QA:** `ACCEPTED_STATIC` — فقط کفایت مستنداتیِ طرح؛ نه پذیرش build،
release، runtime، rollback یا طرح پشتیبانی/AA2.

## محدوده و شواهد

بازبینی مستقل فقط روی سند ReleaseGuard و فراداده/هش‌های نام‌برده انجام شد؛
محتوای `docs/`، `backups/`، `uploads/`، `.env*`، credential و log خوانده نشد.
هیچ build/test، Docker/DB، manifest، Git write یا deploy اجرا/تغییر نکرد.

| منبع | SHA-256 مستقل | نتیجه |
| --- | --- | --- |
| `docs/control/reviews/AA5-BUILD-CONTEXT-ALLOWLIST-2026-12-10.md` | `cb3d5173bd16947905e259b00a5a49d08e1a35bbdfa9d27e3910c04c5393e504` | منطبق |
| `docs/control/gateway/memory/AB-AA5-DECISION-INPUT-2026-12-09.md` (packet) | `e1a3fad0ff8f66f34c8a4174488447ceaf833d382da8339026e22335ca06b2c0` | منطبق |
| `docs/control/gateway/memory/AB-AA5-INPUTS-2026-12-09.json` (inventory) | `0366141fd6cbf9345b04cfe71d4e8c6026b2e9a1dac543499917e30fba733ace` | منطبق |

## نتیجهٔ کنترل مستقل

| پرسش پذیرش | مشاهدهٔ سند | نتیجه |
| --- | --- | --- |
| خطر `COPY . .` | root-context را ناکافی دانسته و staged ephemeral directory را کنترل اصلی معرفی می‌کند. | پذیرفته |
| allowlist عملی | ورودی root، Prisma و client را فقط با مسیرِ نام‌دار و نیازِ اثبات‌شده می‌پذیرد؛ COPY صریح نیز باید از همان allowlist تولید/بازبینی شود. | پذیرفته |
| جداسازی حساس | `docs/**`، `backups/**`، `uploads/**`، logs/cache/coverage و `.env*`/credentials جدا و exclude شده‌اند. | پذیرفته |
| ورودی ناشناخته | همهٔ مسیرهای نامشمار `UNKNOWN → EXCLUDE` هستند و برای ورود مالک، مرحله و ضرورت لازم است. | پذیرفته |
| تطبیق مسیر و منبع | معیار روشن است: هر source-path Dockerfile باید allowlist متناظر داشته باشد؛ اما نقشهٔ واقعی source-pathها هنوز تهیه نشده است. | باز و مانع اجرای طرح |
| قبول/رد مستقل | بازتولید هش، تطبیق همهٔ source-pathها، نبودن کلاس‌های exclude، تزریق مسیر ناشناختهٔ fail-closed و ردِ ورودی بی‌مالک، صریح است. | پذیرفته برای طرح |

## محدودیت‌ها و تصمیم‌های باقی‌مانده

1. این حکم، شرط‌های پذیرش پیشنهادی را معتبر می‌داند ولی آن‌ها **اجرا یا اثبات نشده‌اند**؛ بنابراین build-context واقعی هنوز `UNVERIFIED` است.
2. ReleaseGuard باید بدون خواندن اسرار، source-pathهای Dockerfile را به allowlist مسیر-به-مسیر وصل و مالک CI/releaseِ staging را نام‌گذاری کند.
3. جایگاه migrationهای Prisma (build/runtime/neither) و وضعیت `frontend/admin/package.json` همچنان تصمیم بازند؛ این بازبینی دربارهٔ schema پشتیبانی یا manifest تصمیمی نمی‌دهد.
4. هر باقی‌ماندن `COPY . .` علیه ریشهٔ مخزن، ورود یک path خارج از allowlist، یا UNKNOWN بدون مالک/ضرورت، در بازبینی اجرای بعدی `REJECT / NEEDS_REVISION` است.

**وضعیت:** `ACCEPTED_STATIC` برای سند مذکور، با شکاف اجرای بالا. پنج‌گیت، نامزد انتشار و آمادگی بازیابی همگی خارج از این حکم‌اند.
