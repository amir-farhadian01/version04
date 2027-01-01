# NOW: where we are

Under 30 lines. Replace old lines instead of adding. History belongs in `decision-history.md` and `lessons-learned.md`.

Updated: 2027-01-01

**Newest code:** branch `task/34-today-near-me` (not in `main`), repo `amir-farhadian01/version5`.
**Task 39 (three panels, Amir 2027-01-01):** PR 62 to 74 are merged into task 34 with Amir's yes (not `main`, nothing deployed). PR 75 to 78 are merged too, with Amir's yes (crash fix and booking test, browser tests, faster home page, admin buttons). Draft PR 79 (hide the admin form builder) waits for a yes. Open: published forms never reach the customer order form. See `docs/product/app-check.md`. Direct messages: proposal only.
**Task 47 (UI/UX, Amir 2027-01-01):** draft PR from `claud/project-thread-pdbavj`, waits for a yes. Booking screens: a second draft PR stacked on PR 81 (branch `claud/project-thread-pdbavj-booking`).
**Where we work:** in the cloud since 2026-12-27, so the laptop can be off. The laptop copy is `/home/amir/version05`, sample data only.
**Done and in `main` (2026-12-27, PR 48 to 58, with Amir's yes):** tasks 1 to 17, 19 to 27, 31 and 32 of `docs/PLAN.md`, except what task 15 still lists: a booking from request to finish on web and mobile, the blue look on the customer pages, accounts and several devices, access rules, and a business that signs itself up, is found, is told of a request and finishes a booking.
**Now:** the first version for Richmond Hill, web only, sample businesses, no payment in the app. Tasks 34 (home page "today near you" in seven languages), 35 (write the job you need, an admin connects it), 36 (Explorer full on day one) and 37 (the simple business panel, with a new table that Amir allowed) are on branch `task/34-today-near-me`, not merged. The laptop runs 24ecd38 since 2026-12-27.
**Done, same branch, not merged:** task 38: sign-in, order, public business and requests pages in seven languages. English is the default until a person chooses another (Amir, 2026-12-28). **Next:** the texts for about, contact, terms and privacy: a draft is with Amir, nothing is in the app until a yes. Then tasks 29 and 30 and the rest of task 15. Task 18 before public release; ask Amir first, it probably changes the database.

**Decided by Amir:** a booking is confirmed when the customer picks the business. A contract only where the business requires it. A request goes first to the business the customer chose, then to others (task 28, same branch). A new time applies only when the other side accepts. The price of a confirmed booking stays the same. First version: ready package prices only. Payment by agreement or in person. Every merge needs Amir's yes.

**Waiting for Amir (one at a time):**
- Which service comes first? (The place is Richmond Hill.)
- Which email service sends password resets and email checks? Without it a new business cannot send its documents.
- Google and Apple sign-in IDs.
- Must a one-person business give a Federal Business Number to be checked? Today it must.
- Anyone can follow anyone and then see followers-only stories. Is that wanted?
- May an employee of a business see its money (finance, invoices)? Today they may.
- May people with the "client" role in a business see its customers' orders? Until then they do not.
- Replace the leaked AWS key and database password (reported in the 2026-12-17 review; not confirmed as done).

**Open proposals, not merged:** PR 31 (stop self-verification; task 23 covers it), PR 32 (invoice and reset emails; task 23 has the reset part), old PRs 8 and 9.
