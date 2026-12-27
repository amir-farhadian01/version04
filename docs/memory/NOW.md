# NOW: where we are

Under 30 lines. Replace old lines instead of adding. History belongs in `decision-history.md` and `lessons-learned.md`.

Updated: 2026-12-27

**Newest code:** `main` = version 5, repo `amir-farhadian01/version5` (was `version04`).
**Where we work:** in the cloud since 2026-12-27, so the laptop can be off. The laptop copy is `/home/amir/version05`, sample data only.
**Done:** tasks 1 to 14, 16 and 17 of `docs/PLAN.md`: a booking works from request to finish on web and mobile.
**Now:** task 15, first part, on `task/15a-booking-polish`: a business gets the contact details of the customer only after the customer picked it.
**Next:** task 19 (screen to write and send a contract), then the rest of 15. Task 18 (separate reviews) before public release; ask Amir first, it probably changes the database.

**Decided by Amir:** a booking is confirmed when the customer picks the business. A contract only where the business requires it. A new time applies only when the other side accepts. First version: ready package prices only. Payment by agreement or in person. Every merge needs Amir's yes.

**Waiting for Amir (one at a time):**
- Which email service sends password resets?
- Google and Apple sign-in IDs.
- May people with the "client" role in a business see its customers' orders? Until then they do not.
- Replace the leaked AWS key and database password (reported in the 2026-12-17 review; not confirmed as done).

**Open proposals, not merged:** PR 31 (stop self-verification), PR 32 (invoice and reset emails), old PRs 8 and 9.
