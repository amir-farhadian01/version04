# BOOKING-INVITATION-EXPIRY-ISOLATED-001 — 2026-12-12 UTC

Status: BOUNDED_EXPIRY_RECOVERY_PASS / NOT_MERGED. Backend Contracts ran one ordinary non-payment case; QA Acceptance independently matched the exact evidence without rerunning.

- Composed source SHA-256: `a5bd7e175185079f54baecbab65813d3e58d22ab133d954e1ea1622777e5da2d`. Fixture aged exactly one synthetic invitation deadline in disposable PostgreSQL; no change to order window, second invitation, application or host clock.
- Late provider response returned 404, leaving the order matching and unbooked. One invite was expired, the other still invited, and no accept, selection or job had been created. The valid provider later accepted; the same customer booked that offer. Both customer and provider reopened the same booking; SQL confirmed one job and selection, zero payments and ledger entries.
- Verified integration finding: both the order-detail response and SQL showed `autoMatchExhausted=true` with a positive window and a live invitation. The flag alone must not trigger a terminal or no-options message. No frontend runtime claim.
- Fresh isolated loopback services shut down cleanly. No original product edits or push. Not a test of total order-window expiry, background expiry, outages or release readiness.

Evidence SHA-256: result `7bb54bfeae914d8da4976c0114637da08a8a558f98e460714d61242cafb08acf`; intermediate SQL `e3ae79c97ae63a51082102571b29a48af45eb83d14bd9c30c3ce9ba0df88e86a`; final SQL `65de5165cfa0b50d2cd83f0cc1ec59f0377ebdd8ef37eccc5f2e42311d0848de`; runner `b38ead9664e164f9054e71149ac99e36766047a59c4bbef704264146f888854e`.
