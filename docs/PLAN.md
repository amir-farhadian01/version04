# PLAN: what the team does next

کاوه، مدیرعامل شماره ۱۰، owns this list and proposes the order. The team works on the first task marked NEXT, one at a time.
States: NEXT, WAITING, IN REVIEW (pushed, waits for کاوه), DONE.

## 1. سبز کردن چک‌های GitHub — DONE
Who: `devops`, then `tester` and `reviewer`. Branch: `task/1-green-checks`.
Why: with red checks nobody can tell a new mistake from an old one.
- Docker build in `ci.yml`: bring in the commit on `claud/project-thread-jgyvkz` (loads `config/ports.env` and the `app` profile). If the build then shows a real error, fix that too.
- Release manifest: `migrationCount` and `latestMigration` in `release-manifest.json` are behind `prisma/migrations/`. Read the newest migrations first, then update. Follow `docs/launch/release-runbook.md` for the ledger.
- Flutter: `hasFlag` is deprecated at two places in `flutter_project/test/customer_booking_preview_test.dart` (lines 306 and 453). Use `flagsCollection`, and keep what the test checks.
- Daily copy from Version2: that repository is deleted. Bring in the change of PR 30, which removes the workflow.
Limits: no app code, and no check is skipped or made weaker.
Done when: `npm run release:manifest-check`, `flutter analyze` and `flutter test` pass, the images build with the command from `ci.yml`, and CI and Code Quality are green on the pushed branch.

## 2. تعریف دقیق رزرو — DONE
Who: `scout`, then `product`. Branch: `task/2-booking-spec`. Output: one page, `docs/product/booking.md`.
Compare what the code does today with a complete booking for the customer and the business: choose, request, offer, accept, confirm, change, cancel, full slot, refusal. Mark what works, what is missing and what was never decided. End with small build tasks in order.
Limits: no code changes. Decided already: a full slot is not booked, and the order and its offers stay open.
Done when: every step has a status with a file reference, and Amir has at most three business questions to answer.

## 3. بستن راه رزرو برای کسب‌وکار غیرمجاز — DONE
Who: `backend`, then `tester`, `reviewer` and `security`. Branch: `task/3-booking-eligibility`.
BOOKING-ELIG-002: a provider who stops being eligible can still slip through select-provider, quotes and rebook. Use the same eligibility check in all three.
Limits: do not touch `lib/matching/`.
Done when: a test for each of the three paths fails without the fix and passes with it.

## 4. امن کردن راه‌های دیگر رزرو — DONE
Who: `backend`, then `reviewer` and `security`. Branch: `task/4-safe-booking-doors`.
Guest checkout, walk-in and custom orders follow the same eligibility check. A guest token covers one order. A business moves an order to accepted or later only after the customer chose it, and does not reopen a cancelled one.
Limits: no change in `lib/matching/`, chat, schema or UI.
Done when: every new rule has a test that fails on the old code, and the normal flows still work.

Tasks 5 to 14 come from `docs/product/booking.md`, which says when each one is finished. The first version uses ready package prices only (Amir, 2026-12-26); custom quotes come later.

## 5. برداشتن دکمه Counter-offer در وب — DONE
Who: `web`, then `tester`. The button must not accept an invitation by accident.

## 6. شروع و پایان کار بدون پرداخت آنلاین — DONE
Who: `backend`, `web`, `mobile`, then `tester` and `reviewer`. Show the text for payment by agreement.

## 7. قطعی شدن رزرو با انتخاب کسب‌وکار — DONE
Who: `backend`, `web`, `mobile`, then `tester` and `reviewer`. The contract is optional: only where the business asks for one.

## 8. ثبت درخواست در موبایل — DONE
Who: `mobile`, then `tester`. The request is really sent, with the package price and the text for payment by agreement.
With it, on the server, web and mobile: after an automatic or admin match the customer confirms the business; the business alone cannot.

## 9. پذیرش و رد دعوت برای کسب‌وکار در موبایل — DONE
Who: `mobile`, then `tester`. Also start and finish the work, and approve or reject a sent contract as the customer.

## 10. لغو برای مشتری و کسب‌وکار — DONE
Who: `backend`, `web`, `mobile`, then `tester` and `reviewer`. Before the work starts, with a reason. Stock comes back only when it was really taken, which happens at the start of the work.
With it: the customer can refuse a business that was found for the request and look for another one, and the business is told when the customer picks or confirms it.

## 11. پیام ظرفیت پر — DONE
Who: `web`, `mobile`, then `tester`. Every way to confirm a booking checks the room of the business in the same way.

## 12. رزرو دوباره — DONE
Who: `backend`, `web`, `mobile`, then `tester`. From a finished or cancelled order, with today's price and a new time. The earlier business is asked first when its package takes direct bookings.

## 13. تغییر زمان با پیشنهاد و قبول — DONE
Who: `backend`, `web`, `mobile`, then `tester` and `reviewer`. One side proposes, the other side accepts or declines; until then the old time stays.
With it: only a confirmed booking takes room at its time.

## 14. تست واقعی صفحه‌های رزرو روی وب و موبایل — DONE
Who: `tester`. The whole path, cancel, refusal and full slot, on sample data. Results: `docs/product/booking.md`.

## 15. قانون‌های باقی‌مانده رزرو — first part DONE, rest WAITING
Who: `backend`, then `tester`, `reviewer` and `security`. First part (`task/15a-booking-polish`): contact details of the customer only after the choice (`lib/customerContact.ts`), contracts and quotes for the business side only, a declined match ends its contract, and the findings of the screen test. Still to add, each with a test:
- Decide whether an admin may override the eligibility check in a manual match.
- Rejecting a quote changes only an order that is still waiting. Needed before the quotes router is connected. `routes/quotes.ts` writes contract amounts in cents while contracts use dollars; use one unit first.
- Automatic matching checks the business and the provider again when it saves. This is in `lib/matching/`: ask Amir first.
- A selection and a suspension at the same moment are saved one after the other.
- An open dispute ends only through the dispute flow, not through a CRM stage.
- Guest checkout and walk-in accept the package ids that the database really uses; today they expect another format.
- A guest can turn the guest account into a full account after proving the email address.
- A booking keeps the package price the customer agreed to, also when the business changes the package later. This probably needs a schema change: ask Amir first.
- A request that starts from one package goes to every business that offers the service. Decide whether it goes to that business first. This is in `lib/matching/`: ask Amir first.
- Automatic matching and the invitations save only while the request is still open. This is in `lib/matching/`: ask Amir first. Then looking for another business no longer needs to keep a database connection while it searches.
- A cancellation is also told to businesses that accepted the invitation and were waiting for the choice of the customer.
- A cancelled order with a planned delivery also frees the time of the driver.
- A matched provider who has left the business no longer acts for it on an order.
- A decline reason has a maximum length, as a cancellation reason has.
- A contract whose sender has left the business is sent again by a current member before the customer can approve it.
- Accepting an invitation from the inbox is written in the audit log.
- Uploads accept a list of allowed file types.
- The admin match, a payment and a quote each change an order only in the states that allow it.
- The status of an account is checked on each request, not only at sign-in.
- The inbox of a business no longer lists a request as won after the customer refused that business.
- A side can propose another time for one booking only a few times a day, and the time has an upper limit.
- Leave of the staff and an accepted delivery take the same lock as a new time of a booking, so nobody is planned twice.
- The order list of a business really filters by phase and can load more than the newest 50.
- Order chat: a business sees the same limited data as in its inbox until the customer picks it, and members with the `client` role do not read it. These are chat files: ask Amir first.
- The name on a public profile, the staff who can be assigned to an order, and the reason of a cancellation follow the same contact rule. Also check the older direct requests, tickets and delivery routes.
- Photos of an order lose their hidden data (place, device) at upload. Decide what happens to photos already stored.
- Subcontracting: its sign-in check never lets anybody in. Repair it together with the role check, and end an assignment when the match ends.
- A contract made from an accepted quote names its sender, so the customer can approve it.
- The price of a booking is fixed when the customer picks the business, so a later change of the package does not change its contract. Ask Amir first.
- A contract for a custom bundle takes the total of the bundle as its price.

## 16. رمزهای آزمایشی داخل scripts قبل از انتشار حذف شوند — DONE
Who: `devops`, then `security`. Known places: `scripts/p1.1-verify.ts:13`, `frontend/e2e/utils/auth.ts:150`.
The CI secret scan misses single-quoted values; fix it in the same task.
Done when: no password is written in the code, the scan catches a single-quoted one, and CI is green.

## 17. چک انتشار سابقه‌های قدیمی را عوض نکند — DONE
Who: `devops`, then `tester` and `reviewer`.
`release:manifest-check` makes every old ledger entry match the newest migrations. Only the newest entry should have to match.
Done when: adding a migration leaves old entries unchanged and the check passes, with a test for it.

## 18. امتیاز مشتری و امتیاز کسب‌وکار از هم جدا شوند — WAITING, must be finished before public release
Who: `backend`, then `tester` and `reviewer`.
A review by the business about a customer and a review by the customer about the business are two different things. Each order can hold both, and only reviews by customers count in the score and on the page of the business. Probably needs a schema change: ask Amir first.
Done when: both reviews of one order are saved, and a test shows that the score of the business uses only the ones by customers.

## 19. ساختن و فرستادن قرارداد روی صفحه — IN REVIEW
Who: `web`, `mobile`, then `tester` and `reviewer`. The business opens the contract on the card of a confirmed booking, changes the starting text and sends it.
Done when: a business writes and sends a contract for a confirmed booking, and the customer approves or declines it, on web and mobile.

## Conditions for later work
- Online payment: a payment that arrives late never moves started, finished or cancelled work back to `paid`, and is returned when the order was cancelled. A refund entry is written only after the money was really returned. Add this rule and its test before any online payment work.
