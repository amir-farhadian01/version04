# BOOKING-CLEAN-API-MIXED-LAST-SLOT-001 — 2026-12-12 UTC

**INDEPENDENT_BOUNDED_T2_PASS / QUOTE_WINS_ONLY / NOT_MERGED.** One run, 11:17 UTC, regular clean API; separate QA inspected original evidence without rerunning.

An accepted fixed quote and a direct draft for the same provider/workspace and minute competed for one remaining place. Both ordinary client requests were in flight together. Quote selection returned 200 and fresh customer/provider reads agreed on the same order and job ID. Direct submission returned typed 409 CAPACITY_EXCEEDED with orderSaved and the original order ID; fresh detail/status preserved the capacity result without matched provider, job or invitation attempt. SQL verified the same winning job ID, one job and path-specific selection audit, zero contracts, payments or ledger transactions. Exact HTTP-to-SQL job ID correlation is the added evidence improvement.

Source/dependency/Prisma manifests matched pre/post; CLI and DB ledger matched 69 ordered migration names. Named scratch main/media DBs, no external routes, regular API with required dependencies (optional NATS degraded), wrapper/runner/postcheck 0 and no listeners after. No proof of direct-winning outcome, DB transaction overlap, load, security or release. No product changes, push or deployment.

Evidence SHA-256: result b6449a5d4e1e36081e12568bd4c491efc4003eda67be9ba64bf34fce8b8932a9; HTTP c3a2de268024c10c9e81e759e52c6261630114402693cd1f893a0e46452c23c5; SQL-before dc236fd689c5bd56e9eefa2c2526c8701ca6dc984ece9e74e6bba86ce7056262; SQL-after 11f0a236e3a708cd8af318a8b65a5ecf0b5987381fe8c11d80e49b97e0b6f3d6; runner b320febcf69f41d033da013f1b95f0d7682c90e99186093ef642f7660c39b0d8.
