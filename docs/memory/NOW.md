# NOW: where we are

Under 30 lines. Replace old lines instead of adding. History belongs in `decision-history.md` and `lessons-learned.md`.

Updated: 2026-12-26

**Newest code:** `integration/booking-auth-20261217` (draft PR 28). Not merged.
**Amir says:** the backend was checked and works; bookings are the part that is not finished.

**Next:** nothing starts until Amir says so. First candidate: finish bookings.
- BOOKING-ELIG-002: a provider who stops being eligible can still slip through select-provider, quotes and rebook.
- Real screen test of a booking on web and mobile.

**Waiting for Amir (one at a time):**
- Which email service sends password resets?
- Google and Apple sign-in IDs.
- May people with the "client" role in a business see its customers' orders?
- Replace the leaked AWS key and database password (reported in the 2026-12-17 review; not confirmed as done).

**Open proposals, not merged:** PR 30 (stop the Version2 sync), PR 31 (stop self-verification), PR 32 (invoice and reset emails).
