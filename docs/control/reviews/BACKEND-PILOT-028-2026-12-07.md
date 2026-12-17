# BACKEND-PILOT-028: preserve the current state on unpaid cancellation

2026-12-07 UTC. IMPLEMENTED_PENDING_QA. Base
e859e93e094a77a69ba95c912267b334c24cd63c with inherited dirty changes.
Scope: the existing unpaid order-cancel transition in routes/orders.ts
and one targeted regression in the existing authorization integration suite.
No payment, role, product policy, protected module, frontend or shared
environment change.

Use the existing Prisma conditional-write pattern: a cancellation of an
unpaid order applies only to the owner and the state the handler read. If
that state has already changed, return a 409 rather than overwrite it.
The conflict aborts the transaction (including any earlier contract
writes), does not audit or publish a cancellation, and does not release
capacity. Ordinary cancellation eligibility and the pre-existing paid path
stay unchanged. No schema change. Revert only the scoped hunks if revision is
requested, not the inherited worktree changes.

- T1: backend suite 594 passed, 2 opt-in tests skipped; typecheck and
  whitespace clean. Lint exit 0 with the pre-existing protected-chat warning.
  The conflict regression injects a mocked persistence error and checks the
  conditional write and absence of audit and publication; no attack replay.
- Bounded T2: fresh migrated PostgreSQL/Redis synthetic capacity test passed
  (unpaid direct cancellation freed the slot and a later walk-in succeeded).
  An independent DB read inside a separate temporary real HTTP runner found
  one cancelled unpaid selected order, one audit and zero ledger rows; the
  owner read survived reopening and a sequential retry was rejected.
  These executor runs are not an independent review. No existing service or
  customer data touched; both runners exited 0 and removed their listeners.
- Still open: independent acceptance, live-DB conflicted-claim regression of
  the fixed behavior, paid-path policy/verification, quote-capacity policy,
  and visual client gates. Do not claim the backend is ready.

Evidence: /tmp/neighborly-cancel-claim-028-dA1HiQES,
 /tmp/neighborly-cancel-claim-028-pg-hTKt6DVC, and
 /tmp/neighborly-cancel-claim-028-http-d6HVWxQd. Full T1 input manifest:
 efb350d70a5822006854039652de9a5feffe0eaa2a69af9ec637fcb6154df01a.
Lesson: stale state conflicts must unwind the whole transaction before any
audit or post-commit work; check normal booking-capacity release separately.

SHA-256:
724e8603875a87132a7b8e5d7fb5d955ed5c8e652456b7ae32dbf7f2e0f0e324  routes/orders.ts
b7dbfaae31952d6670f769ed6a5b3053111e146fb38b18000786446287697e96  routes/__tests__/orders.authorization.integration.test.ts
