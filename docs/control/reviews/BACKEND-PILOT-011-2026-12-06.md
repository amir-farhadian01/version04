# BACKEND-PILOT-011: single committed customer provider selection

2026-12-06. BOUNDED BACKEND PASS; release not accepted. APIShield; Dot
executor and independent API/data static reviewer. Mandate Section C,
Gateway, Five-Test Gate, existing route and protected phase logic reviewed.
Scope: routes/orders.ts selection route only. No edit to protected paths,
roles, frontend, or shared environments. Base e859e93e094a77a69ba95c912267b334c24cd63c
with inherited changes. routes/orders.ts SHA-256
0ea4e08abbd2d2b775c348c2debf17318b04c3ef9e8d00c3c15fc4429aefc8cb.

Move the owner/order status guard ahead of the expiry side effect. Claim the
matching order transactionally, then claim the accepted candidate against
its own status and order. A losing order claim returns 409 with no selection
effects; if the candidate changes, rollback the claim and return 409. The
old sequential repeat status is unchanged. Publish only from the committed
selection path.

T1 typecheck and git diff whitespace PASS. T2/T5 bounded concurrency: two
legitimate simultaneous choices by the same synthetic order owner reached
the transaction, exactly one 200 and one 409, persisted owner choice, one
matched and one superseded candidate, one scheduled job, one success audit
and one mocked publish. Two existing persistence and two last-slot/cache
regressions passed as well (5/5). PostgreSQL 16.14/Redis 7.4.2 in fresh network
namespace, loopback 25689/26489; ports checked on Windows/WSL, test DB scope
and identity verified, off-project environment and no external bus. Test
services stopped, listeners cleared. Evidence /tmp/neighborly-select-011-wn7q4c7d.

Independent static PASS for the narrow contention case; no claim for mixed
writers. Manual or workspace decline flows use different lock order, and
provider invite replies and expiry are still separate. T3, wider T4 and
production/scale reliability remain unaccepted. No commit, push or deploy.
Skill note: parallel valid customer updates should assert one durable state,
audit, and event, not just successful HTTP or final state.

Next bounded work: guard an invite's normal provider response transition
against concurrent state changes without changing the existing role/matching
policy or protected helper files. Validate on disposable fixtures.
