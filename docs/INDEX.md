# docs/INDEX.md — نقشه داکیومنت‌ها (برای کم‌توکن خواندن)

هدف: ایجنت اول این فهرست را ببیند، بعد فقط ۱ تا ۳ بخش مرتبط با همان تسک را باز کند؛
نه اینکه هر بار همه سندها را کامل بخواند. سندهای بزرگ حذف نشده‌اند و قانون پروژه‌اند.
این فهرست روی برنچ integration (نوک مسیر اصلی) در ۲۲ دسامبر ۲۰۲۶ ساخته شد؛
آن روز docs/ روی هم ۴۵۷ فایل داشت که بیشترشان رکوردهای کنترلی‌اند، نه سند زنده.

## اول از همه
- `../STANDARDS.md` — استانداردهای کوتاه تیم؛ همه اول این را می‌خوانند.
- `VISION.md` — در یک صفحه: چه می‌سازیم، برای چه کسی و با چه ترتیبی.
- `ENGINEERING.md` — قانون‌های فنی در یک صفحه: پورت، دیتابیس، دسترسی و کد. قبل از تغییر کد.
- `PLAN.md` — کارهای بعدی به ترتیب؛ کاوه پیشنهاد می‌دهد.
- `memory/NOW.md` — الان کجاییم و قدم بعدی چیست.

## شروع کار (control / محصول)
- `control/README.md` — ترتیب ورود مشترک ایجنت‌ها؛ نقطه شروع هر تسک.
- `control/PRODUCT-MANDATE-2026-11-23.md` — چشم‌انداز رسمی محصول؛ قبل از هر کاری لازم است.
- `control/BOARD.md` — برد وضعیت و تسک‌های فعال (بزرگ؛ فقط بخش مرتبط خوانده شود).
- `control/PROJECT-MAP.md` — نقشه کلی پروژه.
- `control/TEAM-AND-CONNECTIONS.md` — تیم، نقش‌ها و اتصال‌ها.
- `control/UX-001-PILOT-FLOWS.md` — فلوهای پایلوت تجربه کاربری.
- `control/ENG-001-DASHBOARD-CONTRACTS.md` — قراردادهای داشبورد.
- `control/FIVE-TEST-GATE.md` — گیت پنج‌تستی قبل از تحویل.
- `control/QA-BASE-001-TEST-INVENTORY.md` — فهرست تست‌های پایه QA.
- `control/HISTORY.md` — تاریخچه پروژه (مرجع، نه دستور روز).
- `control/COUNCIL-MINUTES-2026-10-25.md` — صورت‌جلسه شورا (رکورد تاریخی).
- `control/gateway/` — ۲۵ فایل: ساختار عملیاتی ایجنت‌ها، handoffها، حافظه و استانداردهای gateway؛ فقط بخش مرتبط با تسک.
- `control/tasks/` — ۵۳ بریف تسک؛ فقط بریف تسک فعال خوانده شود.
- `control/reviews/` — ۲۴۱ گزارش بازبینی/QA؛ رکورد تاریخی، با جست‌وجو پیدا شود، کامل خوانده نشود.
- `control/evidence/` — ۲۰ فایل شاهد (اسکرین‌شات و خروجی)؛ فقط برای اثبات همان تسک.
- `control/templates/` — قالب گزارش QA و بازبینی مدیر.

## معماری و فنی
- `ARCHITECTURE.md` — معماری کلی سیستم (بزرگ؛ بخش مرتبط).
- `architecture/offers-orders-jobs-adr.md` — تصمیم معماری آفر/سفارش/کار.
- `architecture/offers-orders-jobs-backend-plan.md` — برنامه بک‌اند همان حوزه.
- `AGENTS.md` — قوانین ایجنت‌ها (بزرگ؛ فقط وقتی مرتبط است).
- `WORKFLOWS.md` — فلوهای کاری.
- `PORTS.md` — پورت‌ها (بک‌اند 8080، فرانت 5173).
- `DEVELOPMENT-ENVIRONMENT.md` — محیط توسعه.
- `migration-drift-inventory.md` — فهرست اختلاف‌های مایگریشن.
- `R01-STATIC-STARTUP-AUDIT.md` — گزارش ممیزی استارتاپ (رکورد).
- `devops/architecture-gap-analysis.md` — تحلیل شکاف معماری DevOps.
- `devops/container-inventory.md` — فهرست کانتینرها.

## فیچرها و فلو سفارش
- `FEATURES.md` — فهرست فیچرها (بزرگ؛ فقط بخش مرتبط).
- `ORDER_FLOW.md` — فلو سفارش از ابتدا تا انتها (بزرگ؛ بخش مرتبط).
- `ORDER_FLOW_GAP_ANALYSIS.md` — تحلیل شکاف‌های فلو سفارش.
- `product/offers-orders-jobs-product-decision.md` — تصمیم محصولی آفر/سفارش/کار.
- `ui/ui-contract.md` — قرارداد UI.
- `ui/overnight-report.md` — گزارش شبانه UI (رکورد).

## امنیت
- `SECURITY.md` — قوانین و تنظیمات امنیت (بزرگ؛ بخش مرتبط).

## تست
- `TESTING.md` — روش و قوانین تست (بزرگ؛ بخش مرتبط).
- `TEST_RESULTS.md` — نتایج تست‌ها (رکورد؛ ممکن است قدیمی باشد).

## استقرار و عملیات
- `DEPLOYMENT.md` — استقرار (بزرگ؛ بخش مرتبط).
- `LOCAL-LAUNCH-AND-MANAGEMENT-2026-10-20.md` — لانچ و مدیریت محلی (رکورد اکتبر).
- `MANAGEMENT-CONTINUATION-2026-10-25.md` — ادامه مدیریت (رکورد اکتبر).
- `launch/release-runbook.md` — ران‌بوک ریلیز.
- `launch/staging-runbook.md` — ران‌بوک staging.
- `launch/dashboard-inventory.md` — فهرست داشبوردهای لانچ.
- `launch/defect-ledger.md` — دفتر نقص‌های لانچ.
- `launch/release-ledger.json` — دفتر ثبت ریلیزها.
- `launch/evidence/` — ۸ فایل شاهد لانچ/staging (رکورد تاریخی).
- `operations/backend-observability-runbook.md` — ران‌بوک مشاهده‌پذیری بک‌اند.

## تصمیم‌ها (ADR)
- `DECISIONS.md` — دفتر تصمیم‌های پروژه (خیلی بزرگ؛ با جست‌وجو، نه کامل).
- `ADR-0063-escrow-payment-system.md` — پرداخت امانی (escrow).
- `ADR-0064-budget-price-range.md` — بازه قیمت بودجه.
- `ADR-0065-walk-in-booking-mode.md` — حالت رزرو حضوری.
- `ADR-0066-provider-counter-offer.md` — ضدپیشنهاد ارائه‌دهنده.
- `ADR-0067-reorder-flow.md` — فلو سفارش مجدد.
- `ADR-0068-customer-dashboard.md` — داشبورد مشتری.
- `adr/ADR-0078-mvp-contract-v1.md` — قرارداد MVP نسخه ۱.
- `adr/ADR-0079-stripe-approval.md` — تأیید Stripe.
- `adr/ADR-0080-quick-start-onboarding-social-order.md` — آنبوردینگ سریع و سفارش اجتماعی.
- `adr/ADR-0081-codex-multi-agent-plugin.md` — پلاگین چندایجنت Codex.
- `adr/ADR-0082-neighborly-local-plugin-marketplace.md` — مارکت‌پلیس پلاگین محلی.
- `adr/ADR-0083-delivery-driver-operations-foundation.md` — پایه عملیات راننده تحویل.
- `adr/ADR-0084-corrective-schema-alignment-migration.md` — مایگریشن اصلاحی اسکیما.
- `adr/ADR-0085-local-no-docker-staging.md` — staging محلی بدون Docker.
- `adr/ADR-0086-scheduled-auto-booking-atomic-claim.md` — رزرو خودکار زمان‌بندی‌شده.
- `adr/ADR-0087-social-growth-architecture.md` — معماری رشد اجتماعی.
- `memory/decision-history.md` — تاریخچه تصمیم‌ها (بزرگ؛ با جست‌وجو).

## برنامه و وضعیت
- `ROADMAP.md` — نقشه راه فازها.
- `IMPLEMENTATION_ROADMAP.md` — نقشه راه پیاده‌سازی.
- `PLAN_STATUS.md` — وضعیت برنامه‌ها.
- `permanent/` — تسک‌های دائمی MVP و چک‌لیست برابری بصری؛ فقط فایل مرتبط.
- `permanent/task-state/` — ۶ فایل وضعیت ماشین‌خوان تسک‌ها.

## مارکتینگ و رشد
- `GTM-STRATEGY.md` — استراتژی ورود به بازار.
- `MARKETING-AGENTS.md` — ایجنت‌های مارکتینگ.
- `MARKETING-MCP-ARCHITECTURE.md` — معماری MCP مارکتینگ.
- `MARKETING-OPERATING-MODEL.md` — مدل عملیاتی مارکتینگ.

## واژه‌نامه و حافظه
- `GLOSSARY.md` — واژه‌نامه (خیلی بزرگ؛ فقط واژه موردنیاز جست‌وجو شود).
- `memory/lessons-learned.md` — درس‌های آموخته‌شده.
- `memory/goal-log.md` — لاگ هدف‌ها.
- `memory/qa-evidence-ledger.md` — دفتر شاهدهای QA.
- `memory/release-readiness.md` — آمادگی ریلیز.
- `memory/evidence/` — ۶ فایل شاهد ممیزی (رکورد تاریخی).

## ساختار سازمانی ایجنت‌ها
- `enterprise-ai/` — ۴ فایل: فلسفه شرکت، ساختار سازمانی و قالب مشخصات ایجنت.

## آرشیو (تاریخی — دستور روز نیست)
- `archive/plans/` — ۱۲ برنامه قدیمی (از جمله visual-sync و order-flow)؛ فقط برای فهم سابقه، نه اجرا.
