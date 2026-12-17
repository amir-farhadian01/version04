# ADR-0086: Atomic claim for scheduled automatic direct booking

Date: 2026-12-06. Status: scoped pilot implementation; release not accepted.
Owner: APIShield. Scope: automatic direct matching in Version 04 only.

## Context and choice

When two customers observed the last slot as available, both orders and
audits committed before a Redis reservation result was known. Treat the
matched PostgreSQL order as the authoritative claim for this path. Take a
provider-wide transaction advisory lock (independent of the worker time zone).
At Read Committed, check modern and pre-existing matched orders after taking
the lock. Check the existing server-local daily capacity and exact scheduled
minute; neither changes the ranking or makes commitments about interval
overlaps. Guard the order transition and write its attempt and audit in the
same transaction; only then issue match events. Check shortlisted candidates
in ranked order with separate transactions. If capacity rejects every
candidate, reuse the saved-order 409 receipt rather than starting quote
invitations. Configuration and dependency failures are not capacity.

## Alternatives and tradeoffs

- Redis reserve first: fast precheck, but TTL, fallback and cross-store
  rollback cannot make the order/attempt/audit and the reservation atomic.
- Separate persisted slot table: stronger future invariant across every
  writer, but requires schema and history migration plus a scheduling policy
  broader than this approved fix.
- Serialized PostgreSQL work on existing orders: no schema change or new
  service; tradeoffs are contention and queries under a shared lock. An
  advisory lock applies only to writers using the identical protocol. See
  [PostgreSQL 16 explicit locks](https://www.postgresql.org/docs/16/explicit-locking.html)
  and [transaction isolation](https://www.postgresql.org/docs/16/transaction-iso.html).

## Validation and rollback

See [BACKEND-PILOT-008](../control/reviews/BACKEND-PILOT-008-2026-12-06.md).
No new data migration. If rolled back, restore only this slice and keep
scheduled auto-booking blocked; a reversion alone restores the old race.
Do not run or migrate existing environments under this pilot. Before release,
address the shared business-day policy, other booking writers, capacity
queries/index, existing Redis behavior and bounded contention tests.
