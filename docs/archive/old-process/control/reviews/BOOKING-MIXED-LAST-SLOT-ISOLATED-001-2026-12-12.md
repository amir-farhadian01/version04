# BOOKING-MIXED-LAST-SLOT-ISOLATED-001 — 2026-12-12 UTC

Status: BOUNDED_MIXED_CAPACITY_PASS / NOT_MERGED. One normal unpaid workflow, independently verified by QA Acceptance without rerun.

Composed source SHA-256: a5bd7e175185079f54baecbab65813d3e58d22ab133d954e1ea1622777e5da2d. Coverage is the mixed direct and fixed-quote path described by 034 and 038, on this exact new composition. Two eligible customers requested the same provider and fixed minute, with shared capacity one and no prior booking. Requests overlapped at the client. Fixed-quote selection returned 200, with the same scheduled job on fresh customer and provider reads. Direct submit returned 409 CAPACITY_EXCEEDED with the existing order saved; fresh detail and status retained the capacity outcome. Only one booking/job/selection audit persisted; the direct order had no attempts or job. No payments/ledger. Disposable loopback DB and application shutdown independently verified; no remaining test listeners.

The direct-winning concurrent outcome was not observed. No proof of database transaction overlap, load, release, deployment or live readiness. No product file or index changes.

Evidence SHA-256:
- Result: 3161a68eb8edfd0230715771aa86e18282cac43e50dccfa130c78c3561cdcac3
- Pre/post SQL: dc236fd689c5bd56e9eefa2c2526c8701ca6dc984ece9e74e6bba86ce7056262 / 11f0a236e3a708cd8af318a8b65a5ecf0b5987381fe8c11d80e49b97e0b6f3d6
- HTTP: 2888b7dae1ce16e6d29f3bb731e4603db886d221c000919a0b8fa95a78a399da
- Runner: d98bd9e7c8d65ae54aa1b9e3799a07b959db85ed7e8c3cc715f3df26e5c55eb7
