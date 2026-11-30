# اجرای محلی و جلسهٔ مدیریت Neighborly

تاریخ: 2026-10-20، America/Toronto. وضعیت کلی: **YELLOW / اجرای کامل BLOCKED**.

## هدف و حدود

Codex مدیر و بازبین مستقل؛ Cline مجری تسک‌های برنامه‌نویسی با مدل انتخابی امیر، با عنوان اعلام‌شدهٔ `GLM-5.3-flush`. شناسهٔ واقعی مدل و احراز هویت provider در این جلسه بررسی نشده‌اند. هیچ تسکی به Cline ارسال نشده است؛ این سند برای تحویل توسط امیر است.

هدف محصول: داشبورد کاربر، بیزینس و ادمین روی iOS، Android و Windows. این هدف به معنی پیاده‌سازی یا تأیید فعلی هر ۹ ترکیب نیست. در این جلسه کد محصول، schema، migration و deployment تغییر نکردند.

## شواهد اجرای همین checkout

| سطح | نشانی | نتیجه |
| --- | --- | --- |
| React کاربر/بیزینس | http://localhost:5173 | HTTP 200؛ صفحهٔ عمومی در مرورگر با دکمه‌های Home/Search/Explorer نمایش داده شد؛ داشبوردهای احرازشده تأیید نشده‌اند |
| Admin با ویرایش زنده | http://localhost:9091 | HTTP 200؛ صفحهٔ ورود با Email/Password/Sign In در مرورگر دیده شد؛ API و ورود تأیید نشده‌اند |
| Flutter web | http://localhost:7357 | کامپایل debug و HTTP 200؛ تصویر مرورگر در loading باقی ماند؛ PASS رابط نیست |
| Backend همین checkout | http://localhost:8080/api/health | BLOCKED؛ P1000 روی PostgreSQL محلی نامرتبط، سپس P1001 پس از توقف آن؛ کانتینر مورد انتظار هنوز آغاز نمی‌شود |
| Admin API همین checkout | http://localhost:9090 | اجرا نشده؛ وابسته به همان backend |
| کانتینر staging موجود | http://localhost:18080/api/health | HTTP 200؛ نسخهٔ container، نه تأیید کد checkout |

Docker در ابتدا خاموش بود. با `service docker start` کانتینرهای دارای restart policy توسعه و staging خودکار بالا آمدند. PostgreSQL بومی WSL ابتدا شروع شد؛ به علت عدم تطابق با تنظیم موجود اپ، فقط همان cluster شروع‌شده متوقف شد تا پورت 5432 آزاد بماند. هیچ credential یا داده‌ای تغییر نکرد. `neighborly_db` همچنان Exited است؛ `docker start` منتظر می‌ماند و لاگ daemon خطای resolve کردن Loki نشان می‌دهد. این همبستگی است؛ علت قطعی توقف DB هنوز اثبات نشده است. تکرار کورکورانه متوقف شود؛ logging، volume یا DB را حذف/بازسازی نکنید.

اجرای React با Node 22.14.0 و وابستگی‌های موجود انجام شد. خطای `504 Outdated Optimize Dep` با restart همان dev server و `--force` رفع شد. Admin با dev server جداگانه روی 9091 قابل ویرایش است. Flutter با `--no-pub` اجرا شد. نصب مجدد dependencies انجام نشد.

شواهد موقت در WSL: `/tmp/neighborly-launch-20261020/` شامل `client-final.png`, `admin.png`, `flutter-final.png`. HTTP 200 به‌تنهایی سلامت محصول نیست. تست کامل، lint، typecheck و build انتشار اجرا نشده‌اند؛ این جلسه release assessment نیست. پروسه‌های dev در sessionهای مستقل همین ابزار فعال‌اند؛ تداوم پس از shutdown یا restart سیستم تضمین نمی‌شود.

دستورهای اجرای مجدد، هرکدام در ترمینال جداگانه از ریشهٔ پروژه و پس از بازیابی DB:

```bash
export PATH="/home/amir/.nvm/versions/node/v22.14.0/bin:$PATH"
npm run dev
# separate terminal
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
# separate terminal
npm --prefix frontend run dev:admin -- --host 127.0.0.1 --port 9091 --strictPort
# separate terminal, inside flutter_project/
flutter run --no-pub -d web-server --web-hostname 127.0.0.1 --web-port 7357
```

اسکریپت فعلی `scripts/start-all.sh` شامل compose down و npm install است؛ بدون بررسی آن را برای بازیابی اجرا نکنید. فایل‌های startup از قبل تغییرات محلی داشتند و در این جلسه ویرایش نشدند.

## ماتریس محصول و تصمیم لازم

| نقش | شواهد موجود | iOS | Android | Windows |
| --- | --- | --- | --- | --- |
| کاربر | React `/app/home`, `/app/orders` | پروژه Flutter موجود؛ دستگاه تست در دسترس نیست | پروژه موجود؛ دستگاه متصل نیست | پوشه Flutter windows موجود نیست؛ وب قابل دسترسی، native تأیید نشده |
| بیزینس | React `/business/:workspaceId`, `/dashboard` | تطابق قابلیت‌ها نیازمند inventory | تطابق قابلیت‌ها نیازمند inventory | تصمیم درباره native در برابر browser لازم است |
| ادمین | SPA مستقل frontend/admin | roadmap فعلی web-only؛ نیازمند تصمیم محصول | roadmap فعلی web-only؛ نیازمند تصمیم محصول | dev web بالا است؛ native app تأیید نشده |

`flutter devices` فقط Linux و Chrome را نشان داد. برای iOS ابزار build/signing مربوط به macOS و برای Windows native محیط Windows و شواهد build/device جدا لازم است؛ ادعای اجرای این نسخه‌ها نمی‌شود.

## گزارش مستقل مدیریتی

این موارد نتیجهٔ بررسی اسناد توسط نقش مدیریتی هستند، نه نقل‌قول مشتریان یا تأیید واقعی مدیران بیرونی.

| ID | مسئله / مدرک | مالک و مهارت | خروجی |
| --- | --- | --- | --- |
| M01 | marketing/markets فقط README دارد؛ بازار geography × category فعال نداریم | market-intelligence / micro-market-selection | RESEARCH REQUIRED؛ brief تحقیق بدون اجرای کمپین |
| M02 | WEEKLY_SCORECARD تعریف‌های رقابتی و حل‌نشده دارد؛ مقدار زنده نداریم | analytics-experiments / analytics-scorecard | قرارداد versioned با صورت، مخرج، بازه، منبع، freshness و deduplication |
| M03 | ICP، positioning و سایر contextها placeholder تحقیق دارند | متخصص مربوط / customer-research یا provider-research | شواهد تاریخ‌دار؛ بدون عدد یا نظر ساختگی |
| M04 | roadmap بیزینس را workspace همان client و ادمین را web-only تعریف می‌کند | Product + Architect / plan-eng-review | تصمیم ماتریس ۹ سطح و ADR پیش از گسترش معماری |
| M05 | آماده‌بودن فعلی runtime و journeyها تأیید نشده | ReleaseGuard + web/Flutter QA | evidence ledger برای هر سطح |
| M06 | آزمایش فعال ثبت نشده | analytics-experiments / experiment-design | طرح آزمایش پس از انتخاب بازار و قرارداد سنجه‌ها |

فروش با `sales-supply` و `sales-qualification` باید ظرفیت، محدوده خدمت، تناسب provider و موانع onboarding را گزارش کند. فعلاً دادهٔ provider برای امتیازدهی نداریم؛ RESEARCH REQUIRED. Qualification معادل تأیید هویت یا اجازهٔ پرداخت نیست.

## جلسهٔ پیشنهادی ۴۵ دقیقه‌ای

1. دقیقه ۰ تا ۸: DevOps/QA اجرای واقعی و موانع را نشان دهند.
2. دقیقه ۸ تا ۱۶: Product و Architect ماتریس نقش × پلتفرم و حدود native/web را مشخص کنند.
3. دقیقه ۱۶ تا ۲۶: هر مدیر سه ایراد دارای مدرک را ارائه کند؛ اختلاف‌نظرها ثبت شوند.
4. دقیقه ۲۶ تا ۳۴: وابستگی‌ها و ترتیب تسک‌ها، یک مالک برای هر تسک، تعیین شوند.
5. دقیقه ۳۴ تا ۴۱: Analytics قرارداد سنجه‌ها و GTM کمبود بازار/ICP را مشخص کنند.
6. دقیقه ۴۱ تا ۴۵: دفتر تصمیم برای امیر با مالک، معیار پذیرش و زمان بررسی بعدی آماده شود.

این جلسه هنوز برگزار یا تقویمی نشده است. قالب intake: `ID | نقش و skill | dashboard/platform | expected | observed + date/source | fact/hypothesis | severity rationale | owner | bounded task | acceptance evidence | dependency | approval gate`.

## تسک‌های آمادهٔ تحویل به Cline

هر بار فقط یک تسک. Cline ابتدا `.agents/AGENTS.md`، `.clinerules/05-codex-glm-handoff.md`، `06-gstack-standards.md`، `07-role-skill-accountability.md` و کارت نقش خود را بخواند. از gstack مربوط استفاده کند. نام مدل/provider را تغییر ندهد. نتیجهٔ خودش را independently approved اعلام نکند.

### C01: بازیابی runtime دیتابیس، اولویت اول

- Owner: ReleaseGuard؛ کارت `.agents/devops-release-agent.md`؛ skill: `gstack-investigate`.
- Objective: علت معطل‌ماندن startup کانتینر `neighborly_db` را اثبات و راهکار کم‌خطر پیشنهاد کن تا backend checkout روی 8080 و admin API روی 9090 با DB موجود کار کنند.
- Allowed: خواندن compose/startup و Docker state؛ گزارش تشخیص. اجرای سرویس‌های موجود فقط در حد مجوز اجرای محلی. ابتدا read-only؛ اگر اصلاح فایل لازم شد diff محدود را برای تأیید امیر ارائه کن.
- Excluded: محصول، schema، credentials، production، staging-data mutation، حذف/recreate کانتینر/volume، disable logging/security، نصب dependency، broad compose down.
- Evidence: command/result، علت با مدرک، وضعیت DB، health واقعی backend و admin، توضیح تفاوت checkout/staging. timeout روشن؛ پس از سه تلاش با blocker یکسان توقف.
- Stop: نیاز به credential، migration، destructive action یا تغییر خارج scope. از `.env` چیزی چاپ نکن.

### C02: تشخیص loading در Flutter web

- Owner: `.agents/flutter-qa.md`؛ skill: `gstack-investigate` سپس browser QA مناسب.
- Scope: ابتدا read-only از bootstrap/API/network/console؛ شواهد screenshot فعلی loading و HTTP 200 موجود است.
- Acceptance: علت مشخص، تفکیک environment از defect، گزارش diff حداقلی پیشنهادی اگر coding لازم شد. PASS فقط با نمایش واقعی صفحه و بررسی journey؛ بدون دستگاه native ادعای native نکن.
- Stop: نیاز به کد protected، credential، تغییر product/schema یا dependency جدید. اصلاح اجرایی پس از scope دقیق به امیر برگردد.

### C03: inventory سه داشبورد و ۹ سطح

- Owner: `.agents/web-dashboard-e2e-qa.md`؛ skill: `gstack-qa-only`؛ برای Flutter به MobileGate handoff بده.
- Scope: فقط report؛ مسیرها، APIها، نقش‌ها، امکانات واقعی و حالت denied-access؛ بدون ورود خودسرانه، حساب جدید یا mutation.
- Acceptance: هر سلول implemented / unverified / missing و لینک implementation + شواهد جاری؛ فرق static source با browser/device را صریح ثبت کن.

### C04: قرارداد API، function و database

- Owner: `.agents/backend-database-security-qa.md`؛ skill: `gstack-plan-eng-review` در حد plan.
- Scope: inventory مدل‌ها، ownership، RBAC و API فعلی برای نیازهای C03؛ بدون schema/migration جدید.
- Acceptance: جدول function -> role -> API -> entity -> permissions -> failure cases؛ ADR پیشنهادی و تسک‌های کوچک coding با allowed files و tests. ساخت هیچ function یا DB تا تعیین scope اجرا نشود.

### C05: مدیریت سنجه و گزارش فروش/مارکتینگ

- Owner: نقش‌های موجود رشد؛ skills مربوط به هر سؤال؛ گزارش به gtm-orchestrator.
- Scope: contract و research brief؛ هیچ outreach، انتشار، tracking جدید یا spend.
- Acceptance: unknownها حفظ شوند؛ score یا نظر تیم جعل نشود؛ هر finding به owner و شاهد متصل باشد. بازار فعال برای اجرای بازارمحور لازم است.

برای همه: `lib/matching/`، chat و `src/` محافظت می‌شوند؛ Prisma 5.x و npm ثابت. خروجی: فایل‌های تغییرکرده، commands/results، screenshot/evidence، blockers، risks و درخواست scope بعدی. commit/push/PR/deploy انجام نشود.

## تصمیم‌های این جلسه

- ابزار موجود و نقش‌ها reuse شدند؛ هیچ plugin جدید یا اتصال Cline ادعا نشد.
- کد برنامه و DB به Cline واگذار می‌شود؛ این جلسه فقط runtime و اسناد مدیریتی است.
- gstack telemetry طبق پاسخ امیر OFF باقی ماند.
- قانون تطابق نقش/skill در `.clinerules/07-role-skill-accountability.md` ثبت شد؛ اجرای آن procedural است، نه enforcement سراسری نرم‌افزاری.
- برای جلسه و آینده: startup باید nondestructive و readiness-based باشد؛ HTTP 200 جایگزین journey و DB evidence نیست.
