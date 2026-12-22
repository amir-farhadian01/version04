# BACKEND-PILOT-034: owner-approved capacity rule for fixed-time quotes

2026-12-07 UTC | IMPLEMENTED_PENDING_QA
Owner-approved in the private project conversation: when a customer
selects a quote for a specific time and capacity is full, do not book;
keep the order and offers open to allow a different selection.

The fixed-time selection transaction now shares the existing provider
advisory transaction lock with direct and walk-in writers and checks
durable confirmed orders against the selected package's daily limit and
the requested minute. The latter follows the existing scheduled-direct
rule; this does not introduce duration-overlap or timezone policy changes.
A full date/minute results in 409 CAPACITY_EXCEEDED before changing the
order, accepted attempt, job, selection audit or selection event. Flexible
quote capacity remains deferred. A conditional claim also verifies the
schedule snapshot. No protected, payments, frontend or live changes.
Rollback: revert only 034 selection/test hunks against saved before files.

- T1: exact backend suite 596 passed, 2 opt-in skipped. Typecheck and
  whitespace check exit 0. Lint exit 0 with one inherited chat warning. Focused mock cases cover full daily limit
  and an occupied requested minute.
- T2 executor: real Auth/Orders HTTP, freshly migrated PostgreSQL,
  isolated Redis and synthetic owner/provider. An already-used minute
  returned 409; the owner could still reopen the matching order; the
  attempt stayed accepted and no selection job/audit was recorded. A
  different free minute while under the daily limit returned 200,
  persisted contracted and produced one job/audit. Separate SQL read
  verified both outcomes. No shared runtime or outward network;
  runner exit 0, private listeners closed. First wrapper attempt stopped
  at a misplaced SQL assertion before API/migrations; corrected
  runner used a new scratch cluster and passed.
- Open: real PostgreSQL daily-cap and mixed-writer last-slot checks,
  current client visual/contract evidence and distinct independent
  acceptance. Do not promote to overall backend readiness.

Lesson: use the same durable transactional guard for the new writer.
A Redis-only preflight is not a booking claim, and a slot conflict must
not consume any eligible quote or produce a booking side effect.

Base: e859e93e094a77a69ba95c912267b334c24cd63c

T1 manifest and key output hashes:

```text
2168c9e0e679bdf5818ebd85f0d997ce5d0419b98756287c5e47683d69608e9a  /tmp/neighborly-fixed-quotes-034-GVMfpGci/after
761e2834fd7f8c8ce876cd42101972931ff77e846a2902e556292410d6c4a2e1  routes/orders.ts
21b389eafbcf1aafbffbbf5e5589e6ff7227dd3c883443ad3cd197621bed5677  routes/__tests__/orders.authorization.integration.test.ts
f4bf82a8951192b26aeb8fa30c7119c688f4496e40a3e6228b3731f4b147a55c  /tmp/neighborly-fixed-quotes-http-034b-iJjMYmkL/run.sh
f19f0c0653f81b1a504bb82fe3e7c692e119b3c1a4c38205029e614d44818ff0  /tmp/neighborly-fixed-quotes-http-034b-iJjMYmkL/api.ts
d52aa826cd5c883dec70b39797e276d42367de979574a7cf2cb0042aa96aa78e  /tmp/neighborly-fixed-quotes-http-034b-iJjMYmkL/check.mjs
b5ffde530c78e921f82d73988c583bab002abb8a4eab05400e0853ab5188fb4c  /tmp/neighborly-fixed-quotes-http-034b-iJjMYmkL/result.log
1be22351419ad14ae94384035dfeb95c842738ba5861711e4515b45003d5c0b5  /tmp/neighborly-fixed-quotes-http-034b-iJjMYmkL/db-assertions.log
```
