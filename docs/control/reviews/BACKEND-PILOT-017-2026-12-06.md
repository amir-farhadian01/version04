# BACKEND-PILOT-017: exact-candidate gate handoff and open capacity decision

2026-12-06 Toronto. Static preparation, not independent QA or release
acceptance. Mandate C / Gateway / Five-Test Gate. HEAD e859e93e094a77a69ba95c912267b334c24cd63c
with inherited dirty state. Named backend path fingerprints (SHA-256):

- routes/orders.ts: 43fb85df123d3fc8c056489a69d9744f748a30700b908d04ea0d40487df205e2
- routes/workspaces.ts: f57b6fccba41c1d1602957fc23ecc60a55b88df6030c6c967d7245e063f9ba31
- routes/workspaceCrm.ts: 0d0829c65324aac8c4149cdb18adf218c6131e9e294ff95d240462307c77a213
- lib/workspaceAccess.ts: 92c80557bf44470cdb5a134ade942214ef3f509b319ec553a4a5c5123aeac7dc
- lib/matching/orchestrator.ts: 2f6f3fdc7b47186a5ba04079ccf4e1a7002d16084887a64a738adffdaac82eb2
- lib/matching/roundRobin.ts: e58db91682c0ad354266b841ff40b907f06ec13bc20f998f28155d67c8b5f944
- lib/matching/eligibility.ts: 6a35ac87b3ea12a46ddf993ad4a33f845d3b771733ecb70b25086b2664f2ecb4
- lib/orderCapacity.ts: 2547335227e95204a4e667607bf2746b5ed448d64dc33ff2607312b5ac9c10dd
- lib/redis.ts: 2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d
- prisma/schema.prisma: d735a28e73f74f56a06400f5e32e84b9720db94fc7ec4f0b11a8e0bd59998dbb

| Gate | Evidence usable now | Required next check |
| --- | --- | --- |
| T1 | 593 pass at 014; current 016 typecheck/whitespace and focused integration pass | Re-run suite on the final content; do not transplant suite status to a later revision. |
| T2 | 015 migration replay and 016 11 focused API/real PostgreSQL + Redis cases; 009 CRM synthetic evidence predates later writes to workspaces.ts | Recheck CRM routes at the exact current fingerprint, plus the final approved mixed booking cases, with real middleware and disposable fixtures only. |
| T3 | Existing web and APK artifacts are historical evidence for this candidate | Replay request, provider acceptance, customer selection, reload, and empty/failure/session states with existing clients against the isolated API. No UI implementation under this backend task; no claim for a build or device not replayed. |
| T4 | Existing contract cases are bounded and not current independent acceptance | Independent static review and defensive scope/authorization regression of the final changed candidate. |
| T5 | Durable winner/audit/event checks, migrated fixture and mixed walk-in/direct capacity evidence | Separate predeclared isolated dependency-down behavior and query/lock contention evidence; use the existing normal-load reference in docs/TESTING.md only for comparable workloads. No production or 100,000-user claims. |

## Decision needed before changing scheduled quote-selection behavior

The offer-selection route contracts the order on customer selection, keeps
scheduledAt when supplied, and does not currently apply a capacity rejection
policy. These contracted records count in the direct writer's day/minute
availability. ADR-0086 covers scheduled automatic direct matching only;
ADR-0065 explicitly requires a daily cap for walk-in; the current pilot
mandate does not specify the contract when a scheduled quote is selected
after capacity fills. Do not silently invent rejection or change matching.

Recommended decision for pilot: for a quote with a specific time, enforce
the same existing day/minute capacity rules on selection; on conflict, keep
the order and eligible offers available, return a typed 409, and create no
job or confirmation. For flexible quotes, defer the check until a time is
actually agreed. Alternative: pilot quote selection only without a scheduled
time while the product rule is unresolved; do not claim all-writer capacity
when a competing scheduled writer is still reachable. Neither option is
approved by this review.

Independent work that can proceed without this decision: current CRM
integration evidence, isolated dependency checks, and the query-plan proof
for the day/minute predicate. Current Prisma schema lacks an index leading
with matchedProviderId and scheduledAt; use a representative synthetic plan
to decide whether a new index is justified instead of assuming a small test
database timing proves production readiness. Protected expiry remains a
separate owner-scoped question. No runtime, protected-file, product policy,
frontend, Git publication or production change in this review.
