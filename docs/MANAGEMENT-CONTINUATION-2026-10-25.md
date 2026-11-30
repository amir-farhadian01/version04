# ادامهٔ مدیریت پروژه — 2026-10-25

Owner: Codex / manager and independent reviewer.
Status: DONE_WITH_CONCERNS برای آماده‌سازی مدیریتی؛ سلامت runtime تأیید نشده.

## دستور فعال امیر

ادامهٔ کار با gstack، بدون راه‌انداختن چیزی. این دستور بر مجوز قبلی اجرای محلی مقدم است. در این نوبت هیچ app/server/container/database/emulator اجرا یا restart نشد؛ نصب، migration، seed، build، تست وابسته به سرویس و ارسال به Cline انجام نشد. اجرای ابزار gstack و خواندن فایل‌ها برای مدیریت انجام شد.

## نقطهٔ توقف بازیابی‌شده

گزارش ۲۰ اکتبر frontend و admin login را قابل نمایش، backend را به علت DB متوقف، و Flutter را در loading ثبت کرده بود. این وضعیت تاریخی است، نه گزارش زندهٔ ۲۵ اکتبر. علت توقف Docker DB اثبات نشده؛ خطای Loki شاهد همزمان است و نباید علت قطعی نامیده شود. تسک‌های C01 تا C05 به Cline ارسال نشده بودند. هیچ تحویل اجرایی جدیدی برای تأیید مستقل ارائه نشده است.

## بررسی ایستای امروز

| سطح | شاهد موجود در checkout | نتیجه و محدودیت |
| --- | --- | --- |
| کاربر | frontend/src/app/router.tsx:98 و مسیرهای /app/home و /app/orders | route و role guard وجود دارند؛ API، ورود و isolation امروز اجرا نشده‌اند |
| بیزینس | همان فایل:117؛ /business/:workspaceId و children staff/calendar/clients/finance/invoices/services/packages/inventory | ساختار navigation موجود؛ نبود داده یا صحت financial metrics از route معلوم نمی‌شود |
| بیزینس alias | همان فایل:138؛ /dashboard | vocabulary نقش‌ها با مسیر دیگر یکسان نیست؛ بررسی mapping لازم است، فعلاً defect اثبات‌شده نیست |
| Flutter | flutter_project/lib/screens/dashboard_screen.dart و screens/customer/dashboard_screen.dart | فایل screen موجود؛ تطابق سه نقش و سه پلتفرم اثبات نشده |
| داده | prisma/schema.prisma شامل User, Company, CompanyUser, Order, Service و enum UserRole | schema موجود؛ اتصال DB و applied migrationها امروز بررسی نشده‌اند |
| ادمین | frontend/admin/src/App.tsx، router مستقل frontend/admin/src/router.tsx | SPA مستقل موجود؛ نتیجهٔ تست مجوز و workflow نداریم |

وجود مسیر یا مدل را با تکمیل قابلیت برابر نگیرید. معیار پذیرش بعدی برای هر قابلیت: actor، action، API، entity، permission، denied access، error/loading/empty state و شواهد اجرای مجاز.

## صف کار و وابستگی‌ها

| ID | مالک و skill | کار بعدی | شرط خروج |
| --- | --- | --- | --- |
| R01 | ReleaseGuard + gstack-investigate | تشخیص ایستای startup و مسیر DB از compose/scripts، بدون اجرا | فرضیه‌های مستند + برنامهٔ بررسی زنده برای مجوز بعدی |
| R02 | DashboardProbe + مهارت QA مناسب در مرحله مجاز | تکمیل route -> API -> role inventory | مسیرهای دقیق و unknownها؛ بدون ادعای browser PASS |
| R03 | MobileGate + gstack-investigate در مرحله تشخیص | بازبینی bootstrap و API config غیرمحرمانه | تفکیک فرضیه loading از علت اثبات‌شده؛ بدون اجرای Flutter |
| R04 | APIShield | mapping نقش UI با backend enum و middleware | expected/observed contract، تست پیشنهادی، بدون تغییر محصول |
| R05 | Analytics/GTM نقش‌های موجود | حل قرارداد سنجه و brief بازار از اسناد | unknownها و اختلاف تعریف‌ها روشن؛ بدون عدد ساختگی یا کمپین |

R02 و R04 قبل از طراحی function/schema جدید لازم‌اند. R01 فقط شرط اجرای integration است و مانع inventory ایستا نیست. انتخاب Windows native و ادمین native روی موبایل تصمیم محصول باقی می‌ماند؛ این سند آن را تصویب نمی‌کند.

## متن آمادهٔ کپی برای اولین تسک Cline

```text
Task ID: R01-STATIC-STARTUP-AUDIT
Role: ReleaseGuard (.agents/devops-release-agent.md)
Workflow skill: gstack-investigate, after reading gstack-standards.
Objective: Inspect local startup/DB wiring from repository files and propose the
smallest evidence-based next diagnostic. Do not execute the application or infra.

Read first: .agents/AGENTS.md, .agents/cline-glm-executor.md,
.clinerules/01-core-rules.md, 04-devops-version-control-ci-cd.md,
05-codex-glm-handoff.md, 06-gstack-standards.md,
07-role-skill-accountability.md and this task.

Allowed inputs: tracked compose files, run-project.sh, scripts/start-all.sh,
package.json, docs/PORTS.md when present, relevant non-secret source/config,
and docs/LOCAL-LAUNCH-AND-MANAGEMENT-2026-10-20.md as HISTORICAL evidence.
Read existing modifications before interpreting a diff. Do not overwrite them.
Allowed output: one new report docs/R01-STATIC-STARTUP-AUDIT.md only.

Forbidden: starting/restarting/stopping app, Docker, DB, emulators or services;
npm install, builds, test runners, migration, seed, network/account actions,
credential/.env inspection or copying, source/config edits, volume/container
recreation, logging changes, commits, pushes, PRs and deployments.
Do not touch lib/matching/, chat-related files or src/. npm only; Prisma 5.x.
Keep current user-selected model/provider. No extra agents or paid tools.

Acceptance criteria:
1. Map expected app/admin/DB ports to file and line evidence.
2. Identify startup side effects, process lifetime and readiness checks.
3. Separate historical P1000/P1001/Loki observations from current static facts.
4. Give ranked hypotheses; do not claim a proven runtime root cause.
5. Provide proposed future commands with purpose, expected evidence, timeout,
   authority needed and stop conditions. List them; DO NOT run them.
6. Return exact files read, report path, findings, unknowns and proposed scope.

Stop when secrets, missing authorization, protected scope or a required runtime
probe is encountered. Record the gap; never bypass it. Codex independently reviews
the report before any implementation task. Completion here is a report, not a fix.
```

این متن هنوز ارسال نشده است. دستورات اجرای قبلی در سند ۲۰ اکتبر تاریخی‌اند و با دستور فعلی اجازهٔ اجرا ندارند. آماده‌بودن prompt به معنی اتصال Cline یا احراز هویت مدل نیست.

## جلسه و پاسخگویی

جلسهٔ پیشنهادی هنوز برگزار نشده است. مدیر هر حوزه سه مسئلهٔ مستند با owner و معیار پذیرش ارائه می‌کند؛ Codex اختلاف‌نظر را حفظ و اولویت را جمع‌بندی می‌کند. پاسخ با role/skill نامرتبط طبق rule 07، NEEDS REVISION می‌گیرد. هیچ نظر ساخته‌شده‌ای به تیم واقعی نسبت داده نمی‌شود.

یادگیری عملی این ادامه: مجوز اجرای قبلی پس از دستور «بدون راه‌اندازی» قابل استفاده نیست؛ handoff اجرایی باید صریحاً به بررسی ایستا محدود شود. این نکته در همین سند ثبت شد؛ حافظهٔ سراسری کاربر تغییر نکرد.
