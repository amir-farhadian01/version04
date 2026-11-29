# گزارش شبانهٔ UI — 2026-11-29

## تصمیم‌گیرنده

امیر تصمیم‌گیرنده است. تصمیم phone-first و ماندن `PhoneContainer` بدون تغییر
حفظ شد. این گزارش فقط شواهد تازهٔ checkout فعلی را ثبت می‌کند و ادعای پذیرش
release یا browser/AT ندارد.

## تیم اجرا

| مرحله | وضعیت | commit / نتیجه |
| --- | --- | --- |
| ۰، قرارداد UI | DONE | `ab74611` — `Add UI contract for dialogs, forms and async states` |
| ۱، helper مشترک Dialog | DONE | `bb426f3` — `Add shared accessible dialog helper` |
| ۲، pilot خانوادهٔ Social | DONE | `7d545ec` — `Migrate social dialogs to shared dialog helper`؛ `22138ec` — `Wire social dialog triggers to returnFocusRef` |
| ۳، dialogهای Profile | DONE | `8d1abc8` — `Exclude hidden controls from dialog focus trap`؛ `4711efd` — `Improve profile menu operability`؛ `d076389` — `Migrate profile dialogs and harden delete confirmation` |
| ۴، semantics فرم‌ها | DONE | `933ab84` — `Improve form accessibility semantics` |
| ۵، async state | DONE | `17ac179` — `Add shared async state primitives` |
| ۶، کنترل‌های semantic و TabButton | DONE | `553a0fa` — `Fix TabButton remount in SocialMediaManager`؛ `7634dbb` — `Convert remaining clickable divs to semantic controls` |
| ۷، ایمیل تکراری | DONE (تحلیل) | UI duplicate submit را قفل و خطای conflict سرور را نشان می‌دهد؛ تضمین یکتایی backend/DB در این شب اثبات نشد. |
| ۸، Order | DONE (تحلیل) | برای intake form، custom bundle، bundle details و pipeline stageهای `a0bacee` client/route فرانت‌اند موجود نیست. |
| ۹، تست جامع | FAIL | typecheck، lint کامل و build PASS؛ Vitest کامل 223/224 PASS و یک test نامرتبط FAIL شد. |
| ۱۰، گزارش | DONE | این سند با شواهد تازه به‌روزرسانی شد. |

## تیم نقد

مرور مستقل انجام‌نشده/در انتظار است. مرور خودکار فقط محدودهٔ staged هر commit
و کنترل‌های محلی را پوشش داد؛ این معادل QA مستقل، screen reader یا پذیرش release
نیست.

تنها شکست مجموعهٔ کامل Vitest در
`src/pages/business/__tests__/BusinessMessages.test.tsx` بود: آزمون متن
`Loading active offers...` را می‌خواهد، اما UI متن `Loading active offers…` را
رندر می‌کند. همان اجرا دو `ECONNREFUSED` برای `127.0.0.1:3000` نیز ثبت کرد.
این فایل یا surface در commitهای امشب تغییر نکرده بود؛ بنابراین اصلاحی انجام
نشد.

## مدیر پروژه

محدودهٔ کار رعایت شد: هیچ push، نصب، restart، DB یا تغییر کد در مرحلهٔ ۹ و ۱۰
انجام نشد. `frontend/tsconfig.tsbuildinfo` پس از build فقط untracked باقی ماند
و stage نشد. گزارش فقط پس از ثبت نتایج تازه commit می‌شود.

## مدیر بررسی فنی

| check | وضعیت | شواهد |
| --- | --- | --- |
| `npm run typecheck` در `frontend/` | PASS | exit 0 |
| `npm run lint` در `frontend/` | PASS | exit 0؛ warning چاپ نشد |
| `npm test` در `frontend/` | FAIL | 35/36 فایل و 223/224 آزمون PASS؛ یک failure در `BusinessMessages.test.tsx` با mismatch `...` در برابر `…` |
| `npm run build` در `frontend/` | PASS | exit 0؛ Vite production build کامل شد |
| Browser headless در `http://localhost:5173` | Browser انجام نشد | URL با `ECONNREFUSED` پاسخ داد؛ Playwright 1.60.0 در محیط هست، اما شروع/restart server ممنوع بود. بنابراین Explore، CreatePost، console و network اجرا/ادعا نشدند. |
| screen reader واقعی | انجام‌نشده/در انتظار | ادعا نشده است. |
| جریان‌های authenticated | انجام‌نشده/در انتظار | خارج از درخواست browser بدون login و بدون fixture/credential بود. |

## موارد باقی‌مانده

- رفع یا به‌روزرسانی مستقل failure در `BusinessMessages.test.tsx`، همراه با
  تعیین تکلیف dependency آن به `127.0.0.1:3000`.
- Browser بدون login برای Explore: tabها، sort، Retry، Clear Location و باز/بسته
  شدن CreatePost با Tab و Escape، پس از فراهم‌شدن server موجود؛ console و network
  نیز باید همان‌جا بررسی شوند.
- screen reader، browser/AT برای dialogها، و همهٔ جریان‌های authenticated:
  انجام‌نشده/در انتظار.
- بازبینی مستقل UI، visual parity و keyboard regression در مرورگر:
  انجام‌نشده/در انتظار.
