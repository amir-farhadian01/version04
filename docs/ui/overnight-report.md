# گزارش شبانهٔ UI — 2026-11-29

## تصمیم‌گیرنده

امیر تصمیم‌گیرنده است و تا صبح در دسترس نبود. تصمیم‌های در انتظار: پذیرش یا
بازگرداندن تلاش uncommitted مرحلهٔ ۱، تعیین journey و نقش‌های فرانت‌اند برای APIهای
Order در `a0bacee`، و فراهم‌کردن credential/fixture غیرواقعی برای Browser/AT.
تصمیم phone-first و ماندن `PhoneContainer` بدون تغییر حفظ شد.

## تیم اجرا

| مرحله | وضعیت | فایل‌های تغییرکرده | commit / دلیل |
| --- | --- | --- | --- |
| ۰، ممیزی و قرارداد | DONE | `docs/ui/ui-contract.md` | `ab74611` — `Add UI contract for dialogs, forms and async states` |
| ۱، helper مشترک Dialog | BLOCKED | uncommitted: `frontend/src/components/ui/dialog/Dialog.tsx` و `Dialog.test.tsx` | پس از دو اجرای اصلاحی، آزمون restore-focus هنوز FAIL بود؛ commit نشد. |
| ۲، pilot Social | BLOCKED | — | وابسته به helper مرحلهٔ ۱ است. |
| ۳، dialogهای Profile | BLOCKED | — | وابسته به helper مرحلهٔ ۱ است؛ `Profile.tsx` نیز از ابتدا dirty بود. |
| ۴، فرم‌ها | BLOCKED | — | `Profile.tsx` تغییرات قبلی دارد و stage یکپارچهٔ فرم بدون stage کردن hunk دیگران امن نبود. |
| ۵، async state | BLOCKED | — | primitive مرحلهٔ ۱ پذیرفته نشد؛ `ActiveOffersTab.tsx` نیز از ابتدا hunk مرتبطِ uncommitted داشت. |
| ۶، کنترل‌های semantic | BLOCKED | — | inventory کامل نیازمند تغییر در فایل‌های dirty و تصمیم برای موارد پرریسک بود. |
| ۷، ایمیل تکراری | DONE (تحلیل) | — | ثبت‌نام UI duplicate submit را قفل و خطای conflict سرور را نشان می‌دهد؛ تضمین یکتایی نهایی backend/DB است و اثبات نشده. |
| ۸، Order | DONE (تحلیل) | — | فرانت‌اند هیچ client/route برای intake form، custom bundle، bundle details یا pipeline stageهای commit `a0bacee` ندارد. |
| ۹، تست جامع | BLOCKED | — | Vitest کامل FAIL شد؛ browser flowهای authenticated و AT انجام نشدند. |
| ۱۰، گزارش | DONE | `docs/ui/overnight-report.md` | این commit پس از بازبینی staged scope ثبت می‌شود. |

## تیم نقد

بازبینی خودکار مرحلهٔ ۱ نقص واقعی initial-focus را در نخستین اجرا پیدا کرد و
اصلاح شد؛ اجرای دوم تنها به‌دلیل این بود که `fireEvent.click` در jsdom trigger را
focus نمی‌کند، پس restore-focus به `body` برمی‌گشت. قاعدهٔ توقف دو تلاش اجازهٔ
اصلاح سوم—even فقط برای آزمون—نداد. helper و آزمون آن عمداً uncommitted ماندند.

بازبینی مستقل انجام‌نشده/در انتظار است. هیچ PASS مستقل، screen-reader واقعی،
یا پذیرش release ادعا نمی‌شود.

## مدیر پروژه

محدودهٔ مجاز و worktree dirty در ابتدا ثبت شد. فقط سند قرارداد مستقل و مجاز
commit شد. هیچ service متوقف/restart/kill نشد؛ package، lockfile، API، auth، DB
و فایل‌های محافظت‌شده تغییر نکردند. push، PR و deploy انجام نشد.

گام بعدی پیشنهادی: مالک ابتدا دربارهٔ نگه‌داشتن یا حذف تلاش مرحلهٔ ۱ تصمیم بگیرد؛
سپس یک executor با scope تمیز، آزمون restore-focus که trigger را واقعاً focus
می‌کند، و fixture مجاز browser برای familyهای Social و Profile ادامه دهد.

## مدیر بررسی فنی

| check | وضعیت | شواهد |
| --- | --- | --- |
| `npm run typecheck` در `frontend/` | PASS | exit 0 |
| `npm run lint` در `frontend/` | PASS با warning | صفر error؛ یک `react-hooks/exhaustive-deps` در `src/pages/business/BusinessMessages.tsx:212` |
| `npm test` در `frontend/` | FAIL | `Dialog.test.tsx`: ۱ از ۳ آزمون (restore-focus) FAIL؛ خروجی همچنین ECONNREFUSED به `127.0.0.1:3000` گزارش کرد. |
| `npm run build` در `frontend/` | PASS | exit 0؛ Vite build کامل شد. |
| browser headless | PARTIAL / BLOCKED | Chrome/Playwright موجود بود؛ `http://localhost:5173/` HTTP 200، title `Neighborly`، zero dialog؛ یک 404 console error. dialog/form/retry flow بدون credential/fixture قابل انجام نبود. |
| screen reader واقعی | انجام‌نشده/در انتظار | ادعا نشده است. |

ریسک اصلی: دو فایل uncommitted مرحلهٔ ۱ در worktree باقی است و test suite کامل را
قرمز می‌کند. ریسک دوم: APIهای Order در `a0bacee` بدون قرارداد UX/role و client
فرانت‌اند مانده‌اند.

## موارد باقی‌مانده

- Browser/AT تعاملات dialog، Tab/Shift+Tab، Escape، restore-focus، submit و Retry
  انجام‌نشده/در انتظار است.
- Profile، Create Post، Social و ActiveOffers migration انجام‌نشده‌اند.
- تضمین backend/DB برای email تکراری بررسی یا تغییر داده نشد؛ توصیه: endpoint
  ثبت‌نام باید uniqueness database، normalization ایمیل و پاسخ conflict پایدار را
  با test backend اثبات کند.
- برای Order، مالک باید journey مشتری/کسب‌وکار، نقش‌های مجاز، navigation و contract
  payload/error را تأیید کند؛ پس از آن services، routeها، loading/empty/error/retry
  و آزمون‌های fixture قابل برنامه‌ریزی‌اند.
- worktree نسبت به snapshot مرحلهٔ ۰ فقط با `docs/ui/ui-contract.md` و فایل‌های
  uncommitted خود مرحلهٔ ۱ افزوده شد؛ تغییرات dirty دیگر حفظ و stage/revert نشدند.

شبانه تمام شد — مراحل DONE: ۰، ۷، ۸، ۱۰. مراحل BLOCKED: ۱، ۲، ۳، ۴، ۵، ۶، ۹.
