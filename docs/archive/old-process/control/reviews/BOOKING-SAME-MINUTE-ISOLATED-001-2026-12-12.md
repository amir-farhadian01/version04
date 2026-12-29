# BOOKING-SAME-MINUTE-ISOLATED-001 — 2026-12-12 UTC

Status: BOUNDED_CONCURRENT_HTTP_PASS / NOT_MERGED. Backend Contracts executed one ordinary no-payment case; QA Acceptance independently verified the exact evidence without rerunning it. Predecessor: [booking recovery](BOOKING-RECOVERY-ISOLATED-001-2026-12-11.md).

- Exact composed source SHA-256: `a5bd7e175185079f54baecbab65813d3e58d22ab133d954e1ea1622777e5da2d`.
- Two distinct eligible customers with accepted offers sent overlapping HTTP selection requests for the same provider and fixed minute (`start0,start1,finish1,finish0`). One returned 200, one typed `409 CAPACITY_EXCEEDED`. Fresh winner customer and provider reads agreed; losing customer reopened the still-matching order with both accepted options.
- Disposable PostgreSQL confirmed exactly one job and selection audit, no job for the losing order, and zero payments or ledger entries. Private services shut down; no remaining test listeners.
- This proves client HTTP overlap for one same-minute conflict (`maxDailyBookings: 2`), not transaction overlap, daily-cap races, load, payments, outage handling, or release readiness. No original product code changes or push.

Evidence SHA-256: result `6d3e46ce36d913e312a7fcdcfb1ede421e85dec7ffc8bc2d6dd4471f07f0ec5d`; SQL `59f92c8f11961211db9c6f5c62f82c612bb1dea356e49e2c5cce57b8ddbd7b09`; HTTP `79888dd6de8de7fef841ea9f393a38f51cf764b11d04e9260a7ef88cfb4262cb`; runner `e85991df2ff5000ad28c3dd96f2ba57995f7fad4e1535475a80f577dd407a817`.
