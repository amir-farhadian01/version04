# BOOKING-CLEAN-API-CANCELLATION-001 — 2026-12-12 UTC

**INDEPENDENT_BOUNDED_T2_PASS / NOT_MERGED**. Backend specialist executed one ordinary unpaid booking recovery scenario. Separate QA read the original evidence on HP without rerunning.

- Regular API: original holder booked and both parties reopened the booking. The second customer received typed 409 CAPACITY_EXCEEDED for the same provider and minute; the same order stayed matching/unbooked with both accepted offers. The holder's ordinary unpaid cancellation returned 200 and was confirmed on a fresh owner read. The second customer then booked the original offer, provider and minute on the same order; repeat selection returned 400 (already out of matching). Fresh customer/provider reads agreed on one confirmed job.
- SQL: two historical jobs, one cancelled and one active contracted order, one cancel audit and one selection per order; no formal contracts, payments or ledger entries.
- Exact clean dependencies, generated Prisma, source and harness verified. Both CLI and applied database migration ledger matched 69 ordered SQL names; ledger cross-check is the workflow improvement. Fresh disposable main/media DB identities, no external routing, owned healthy Redis/storage, optional NATS degraded. Inner runner, postcheck and Windows wrapper exited 0 with cleanup evidence.
- Does not cover paid cancellation, concurrent writers, authorization exclusion, UI, Redis outage, AA2 or release sign-off. No source, shared service or production changes, push or deployment.

Evidence SHA-256: result d8f2534c70387ca71e784252f73af994255ed1d3e03aceab0e6ea1c4b4409220; HTTP d616e0df1ae78e5549b4709965d29776da2b19a3520d14bf6c12ee67bda8a454; SQL 3e52c1fe08aa65d2358e1f1a2f0540639821d81ac7ea9ba0fd6c3d5b8f491ec9; runner da73dd5429eeab812ce8e5f1bd8f8b553641638c094577f00eab6787e2a033a8; ordered migrations c09147bd6054861db09a5b4b0c43c4cf6eb3a8579aa481ca4d0822ea3856c54d.
