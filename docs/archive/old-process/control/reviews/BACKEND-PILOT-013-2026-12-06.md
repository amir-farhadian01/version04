# BACKEND-PILOT-013: workspace inbox and order reply share the invited-state guard

2026-12-06. IMPLEMENTED_PENDING_QA; bounded executor check only. APIShield
and Neighborly Quality. Product Mandate Section C, Gateway and Five-Test Gate
apply. Base e859e93e094a77a69ba95c912267b334c24cd63c with inherited local
changes. Route fingerprints:

- routes/workspaces.ts: SHA-256 c537e721bdca6c609b6eeeb3d36b4837b29da7274010fe4cc6bb1fb8455a72ae
- routes/orders.ts: SHA-256 f59f95f35397276dc63c5b74fa251008508a02c17f5a84c3710331ae45454371

Make the workspace inbox invited branch of acknowledge, accept and decline
claim the same unexpired invited row as the order response API. Use the
existing workspace scope, test that the order is still matching, and return
409 if the guarded write loses. Keep existing success responses and audit
rules. A losing decline cannot audit or attempt a replacement. Matched-order
branches, roles, protected paths and frontend are unchanged.

T1: typecheck and whitespace verification passed. Backend suite: 593 passed,
2 opt-in database tests skipped here and separately exercised.
T2/T5: PostgreSQL 16.14 and Redis, loopback 25691/26491 in a fresh no-route
network namespace, synthetic fixture/DB identity verified; no external
publish. 9/9 passed, including three simultaneous normal provider response
pairs across the workspace and order entry points. Each pair produced one
confirmed response, one 409, one persisted status and one event, with audit
matching the preexisting winner contract. Pre-write fixture barriers left both
requests seeing invited state. Existing single and mixed path regression
checks reran. PostgreSQL and Redis stopped, no listeners. Evidence: /tmp/neighborly-workspace-invite-013-3TonjgJB.

T3, broader T4/T5 and independent acceptance are open. This repair does
not cover the distinct matched-order state machine, protected expiry, or
shared capacity across booking writers. No commit, push, rollout or changes
to existing shared data. Skill lesson: put the test barrier after each
route's final pre-write read; a barrier on the first read can accidentally
test the sequential validation branch instead of the write conflict.
