# NOW: where we are

Under 30 lines. Replace old lines instead of adding. History belongs in `decision-history.md` and `lessons-learned.md`.

Updated: 2027-01-01

**Newest code:** `main` = version 5, repo `amir-farhadian01/version5` (was `version04`).
**Where we work:** in the cloud since 2026-12-27, so the laptop can be off. The laptop copy is `/home/amir/version05`, sample data only.
**Done and in `main` (2026-12-27, PR 48 to 58, with Amir's yes):** tasks 1 to 17, 19 to 27, 31 and 32 of `docs/PLAN.md`, except what task 15 still lists: a booking from request to finish on web and mobile, the blue look on the customer pages, accounts and several devices, access rules, and a business that signs itself up, is found, is told of a request and finishes a booking.
**Now:** the newest version, 24ecd38, runs on the laptop since 2026-12-27, with the page of all services and ports (task 33); Amir looks at the app. Task 30: the files for a test site on one server are ready, the server is bought after that. Task 29: only the texts are left.
**Next:** no new features before the first real booking: only tasks 28 to 30, then the rest of task 15. Task 18 (separate reviews) before public release; ask Amir first, it probably changes the database.

**Decided by Amir:** a booking is confirmed when the customer picks the business. A contract only where the business requires it. A new time applies only when the other side accepts. The price of a confirmed booking stays the same. First version: ready package prices only. Payment by agreement or in person. Every merge needs Amir's yes. The one act the app owns is the paid arrangement: what, when, how much (2027-01-01, to be tested with people before anything is built).

**Waiting for Amir (one at a time):**
- Ask 20 people how many paid arrangements they had in two weeks; under 2 for the middle person means stop.
- Does a request go first to the business the customer chose? (task 28)
- Which service and part of the city come first?
- Which email service sends password resets?
- Google and Apple sign-in IDs.
- May people with the "client" role in a business see its customers' orders? Until then they do not.
- Replace the leaked AWS key and database password (reported in the 2026-12-17 review; not confirmed as done).

**Open proposals, not merged:** PR 31 (stop self-verification; task 23 covers it), PR 32 (invoice and reset emails; task 23 has the reset part), old PRs 8 and 9.
