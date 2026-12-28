# NOW: where we are

Under 30 lines. Replace old lines instead of adding. History belongs in `decision-history.md` and `lessons-learned.md`.

Updated: 2026-12-27

**Newest code:** `main` = version 5, repo `amir-farhadian01/version5` (was `version04`).
**Where we work:** in the cloud since 2026-12-27, so the laptop can be off. The laptop copy is `/home/amir/version05`, sample data only.
**Done:** tasks 1 to 14, 16, 17, 19 and four parts of 15 of `docs/PLAN.md`: a booking works from request to finish on web and mobile.
**Now:** fifth part of task 15 on `task/15e-booking-rules` (PR 48, waits for Amir): matching saves only while the request is open, and the order chat hides contact details until the choice. Amir saw pictures of the web app; task 20 (`task/20-web-look`) corrects the four faults seen there. Task 21 (`task/21-friendlier-ui`) makes the customer pages simpler; Amir did not like that look and chose blue, plain, big text with light and dark mode: task 22 (`task/22-blue-look`), web first, then business pages in depth and mobile. Task 23 (`task/23-account-sign-in`): faults in account, sign-in and sign-up. Task 24 (`task/24-sessions-and-company`): several devices at once. Task 31 (`task/31-access-rules`): who may do what. Tasks 25 and 26 (`task/25-business-sign-up`): a business signs itself up and is found. Task 27 (`task/27-new-request-notice`): it is told about a new request.
**Next:** tasks 28 to 30 of `docs/PLAN.md`, what a real business needs before the first real booking. Then the rest of task 15. Task 18 (separate reviews) before public release; ask Amir first, it probably changes the database.

**Decided by Amir:** a booking is confirmed when the customer picks the business. A contract only where the business requires it. A new time applies only when the other side accepts. The price of a confirmed booking stays the same. First version: ready package prices only. Payment by agreement or in person. Every merge needs Amir's yes.

**Waiting for Amir (one at a time):**
- Does a request go first to the business the customer chose? (task 28)
- Which service and part of the city come first?
- Which email service sends password resets?
- Google and Apple sign-in IDs.
- May people with the "client" role in a business see its customers' orders? Until then they do not.
- Replace the leaked AWS key and database password (reported in the 2026-12-17 review; not confirmed as done).

**Open proposals, not merged:** PR 31 (stop self-verification; task 23 covers it), PR 32 (invoice and reset emails; task 23 has the reset part), old PRs 8 and 9.
