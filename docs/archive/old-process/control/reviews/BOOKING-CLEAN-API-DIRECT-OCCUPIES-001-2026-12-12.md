# BOOKING-CLEAN-API-DIRECT-OCCUPIES-001 — 2026-12-12 UTC

**INDEPENDENT_BOUNDED_T2_PASS / SEQUENTIAL_ONLY / NOT_MERGED.** One ordinary run at 12:17 UTC on the clean regular API; separate QA examined original evidence, no rerun.

A direct submission first reserved the only place for the same provider and minute (200 matched/auto_matched; no JobRecord). A fresh owner read established occupation before selecting the already accepted fixed quote. Quote selection returned typed 409 CAPACITY_EXCEEDED; a fresh owner read retained that same matching order, both original accepted options, and no booking. Fresh direct customer and provider reads agreed on the provider/workspace/package/minute and absence of a JobRecord. SQL: one durable direct match, matched attempt and auto-match audit; two quote attempts remained accepted, with no quote selection audit, jobs, contracts, payments or ledger transactions. Checking occupation via fresh owner read before selection is the evidence improvement.

Exact source/dependency/generated Prisma and symlink inputs, 69 ordered migrations in CLI/DB ledger, named disposable main/media PostgreSQL, no external routes, healthy required dependencies (optional NATS degraded), zero wrapper/inner/postcheck exit and no residual listener. No concurrent direct-winning proof, security/load/final release sign-off, product change, push or deployment.

Evidence SHA-256: result ba18a7f84f479f89966e7dd508830a06afe0d4677cc2590a946ce077e4c4e100; HTTP 5ce388d9d38cc380bebbf425e121880a97e00f9ac651e8c1ee904220c0a5791d; SQL f4e9330c54c78f51e55f1b13aa8e257c2836969b1bb480ae6d9489622c91dc2e; runner 8c35308c4aedd8344d18bd94bc9a1c9e3bac3183aef8140222ef8ce5c12fa4f3.
