# NOW: where we are

Under 30 lines. Replace old lines instead of adding. History belongs in `decision-history.md` and `lessons-learned.md`.

Updated: 2026-12-26

**Newest code:** `main` = version 5, repo `amir-farhadian01/version5` (was `version04`). It holds the booking and sign-in work.
**On the laptop:** `/home/amir/version05`, sample data only.
**Amir says:** the backend was checked and works; bookings are the part that is not finished.

**Task 1 (green checks):** done, merged in PR 33; PR 30 closed.
**Task 2 (booking spec):** `docs/product/booking.md` reviewed; draft PR 34, not merged yet. Amir decided: a booking is confirmed when the customer picks the business; a contract only where the business requires it; a new time applies only when the other side accepts. The first version uses ready package prices only; custom quotes come later.
**Follow-up:** the release check forces old ledger entries to match the newest migrations; needs its own task. CI secret scan misses single-quoted values.
**Next:** `docs/PLAN.md`: tasks 5 to 14 finish bookings on web and mobile, task 15 adds the remaining rules. It starts when Amir says «قدم بعد».
- Task 3 (BOOKING-ELIG-002) accepted, draft PR 35, not merged yet: select-provider, quotes and reorder refuse a business that lost eligibility (409 `PROVIDER_NOT_ELIGIBLE`, `lib/providerEligibility.ts`).
- Task 4 is in review on `task/4-safe-booking-doors`: the same check in guest checkout, walk-in and custom orders; a guest token covers one order.
- `backup/2026-12-26-order-wizard` has clearer error messages for the order page. Review it with this work.
- Real screen test of a booking on web and mobile.

**Waiting for Amir (one at a time):**
- Which email service sends password resets?
- Google and Apple sign-in IDs.
- May people with the "client" role in a business see its customers' orders?
- Replace the leaked AWS key and database password (reported in the 2026-12-17 review; not confirmed as done).

**Open proposals, not merged:** PR 31 (stop self-verification), PR 32 (invoice and reset emails).
