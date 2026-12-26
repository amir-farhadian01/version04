# PLAN: what the team does next

کاوه، مدیرعامل شماره ۱۰، owns this list and proposes the order. The team works on the first task marked NEXT, one at a time.
States: NEXT, WAITING, IN REVIEW (pushed, waits for کاوه), DONE.

## 1. سبز کردن چک‌های GitHub — IN REVIEW
Who: `devops`, then `tester` and `reviewer`. Branch: `task/1-green-checks`.
Why: with red checks nobody can tell a new mistake from an old one.
- Docker build in `ci.yml`: bring in the commit on `claud/project-thread-jgyvkz` (loads `config/ports.env` and the `app` profile). If the build then shows a real error, fix that too.
- Release manifest: `migrationCount` and `latestMigration` in `release-manifest.json` are behind `prisma/migrations/`. Read the newest migrations first, then update. Follow `docs/launch/release-runbook.md` for the ledger.
- Flutter: `hasFlag` is deprecated at two places in `flutter_project/test/customer_booking_preview_test.dart` (lines 306 and 453). Use `flagsCollection`, and keep what the test checks.
- Daily copy from Version2: that repository is deleted. Bring in the change of PR 30, which removes the workflow.
Limits: no app code, and no check is skipped or made weaker.
Done when: `npm run release:manifest-check`, `flutter analyze` and `flutter test` pass, the images build with the command from `ci.yml`, and CI and Code Quality are green on the pushed branch.

## 2. تعریف دقیق رزرو — IN REVIEW
Who: `scout`, then `product`. Branch: `task/2-booking-spec`. Output: one page, `docs/product/booking.md`.
Compare what the code does today with a complete booking for the customer and the business: choose, request, offer, accept, confirm, change, cancel, full slot, refusal. Mark what works, what is missing and what was never decided. End with small build tasks in order.
Limits: no code changes. Decided already: a full slot is not booked, and the order and its offers stay open.
Done when: every step has a status with a file reference, and Amir has at most three business questions to answer.

## 3. بستن راه رزرو برای کسب‌وکار غیرمجاز — WAITING
Who: `backend`, then `tester`, `reviewer` and `security`. Branch: `task/3-booking-eligibility`.
BOOKING-ELIG-002: a provider who stops being eligible can still slip through select-provider, quotes and rebook. Use the same eligibility check in all three.
Limits: do not touch `lib/matching/`.
Done when: a test for each of the three paths fails without the fix and passes with it.

## 4. تمام کردن رزرو روی وب و موبایل — WAITING
Filled in from the result of task 2.

## 5. رمزهای آزمایشی داخل scripts قبل از انتشار حذف شوند — WAITING
Who: `devops`, then `security`. Known places: `scripts/p1.1-verify.ts:13`, `frontend/e2e/utils/auth.ts:150`.
The CI secret scan misses single-quoted values; fix it in the same task.
Done when: no password is written in the code, the scan catches a single-quoted one, and CI is green.

## 6. چک انتشار سابقه‌های قدیمی را عوض نکند — WAITING
Who: `devops`, then `tester` and `reviewer`.
`release:manifest-check` makes every old ledger entry match the newest migrations. Only the newest entry should have to match.
Done when: adding a migration leaves old entries unchanged and the check passes, with a test for it.
