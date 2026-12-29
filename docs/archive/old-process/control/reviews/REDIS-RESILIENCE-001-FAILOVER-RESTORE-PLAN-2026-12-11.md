# REDIS-RESILIENCE-001 — failover and restore plan

**Status:** `PLAN_ONLY / BLOCKED FOR EXECUTION`

**Owner:** ReleaseGuard
**Scope:** read-only analysis of the recorded disposable evidence and current
AA5 documentary evidence. No service, Redis, Docker, database, build, test,
configuration, Git, Stripe, shared/live resource, or secret was accessed or
changed for this plan.

## Short context pack and evidence boundary

| Input | What it establishes | What it does not establish |
| --- | --- | --- |
| `BACKEND-PILOT-NPB-RD-TRACE-SAFE-2026-12-11.md` | In two earlier, owner-authorized disposable runs, an invitation completed before deliberate Redis loss. One trace then waited 15 seconds and produced no booking; a bounded prototype returned `503 SESSION_VERIFICATION_UNAVAILABLE` with matching unchanged, zero jobs, and the accepted invitation retained. | The production cause of a Redis outage, a working failover, a booking during Redis loss, or independent acceptance. |
| `BACKEND-PILOT-NPB-RD-1630-RELEASEGUARD-PREFLIGHT-2026-12-11.md` | A prior internal-only disposable topology had separate labeled PostgreSQL and Redis containers, no published ports, synthetic secrets, and a 70-migration disposable basis. | Continuing authorization, a reusable environment, failover capacity, or recovery proof. |
| `BACKEND-PILOT-NPB-RD-DIRECT-2026-12-11.md` | A later direct isolated run stopped before the Redis-loss marker because its fixture found no offer-match attempt; no retry was run. | A Redis defect, failover behavior, or booking result. |
| `AA5-PREFLIGHT-ROLLBACK-PROPOSAL-2026-12-10.md` plus QA review | AA5 is proposal-only: immutable prior artifact/location/retrieval, frozen candidate identity, 68/70 schema decision, compatibility map, and separately authorized synthetic recovery are still required. | An artifact rollback, schema restore, release candidate, T1–T5 pass, or AA2 clearance. |

## Facts separated from hypotheses

### Observed facts

1. The recorded outage occurred **after** the invitation response checkpoint.
   The trace records Redis retry/errors followed by a 15-second timeout, while
   the order and accepted invitation remained and job count was zero.
2. The bounded safe-outage prototype failed closed when token revocation could
   not be confirmed: it returned `503 SESSION_VERIFICATION_UNAVAILABLE`, made
   no match/job change, and did not convert the unknown session state into a
   valid booking.
3. The recorded trace does not identify why Redis became unavailable in a real
   environment. It is not evidence of an unplanned production incident.
4. The available direct rerun did not reach Redis stop. Its fixture/matching
   mismatch is a separate prerequisite for any future behavioral exercise.

### Not-yet-proven hypotheses

- The apparent request delay may be at session-revocation lookup, connection
  retry/backoff, or another request dependency; traces alone do not select one.
- A second Redis container on the same host would not tolerate host failure;
  it cannot meet a host-failure claim.
- A replica, sentinel, managed failover service, or another topology has not
  been chosen, provisioned, configured, or tested. No topology is approved by
  this plan.

## Required design invariants for a later change

1. **Fail closed for revocation:** a revoked session must never become valid
   from stale Redis state. If the active source, replica, or validation path
   cannot establish current revocation status within a bounded deadline, return
   the existing explicit unavailable response without order/match/job mutation.
2. **No stale-read promotion:** promotion/read-routing must define what data is
   authoritative for revocation, how replication freshness is measured, and
   what happens when that freshness cannot be proven. Cache age alone is not a
   substitute for revocation confirmation.
3. **Separate availability domains:** the chosen primary/standby design must
   state host, storage, network, and control-plane fault domains. Same-host
   containers are only a component-level exercise, not host resilience.
4. **Bounded failure:** every Redis call on the selection path needs an
   observable timeout/retry budget. Exhaustion must preserve the existing
   order/offer state and return promptly; it must not hang or imply success.
5. **Recoverability:** backups must be encrypted/secret-safe, have retention
   and integrity checks, and be restored only into an isolated named target.
   A Redis restore alone does not prove PostgreSQL booking consistency.

## Sequenced plan — execution requires separate approval

### A. Design and preflight (no runtime until all gates pass)

1. **Backend/APIShield:** map the exact session-revocation read/write paths,
   timeout ownership, error contract, and any durable authority outside Redis.
   This plan does not authorize application behavior changes.
2. **ReleaseGuard:** select a topology only after documenting fault domains,
   promotion trigger/authority, DNS or endpoint update mechanism, replication
   lag/freshness signal, backup method, retention, encryption/key ownership,
   monitoring, and alert ownership. Record connection configuration by
   variable name/identity only; never record secret values.
3. **Environment gate:** Amir must explicitly name a new or already-proven
   disposable environment, exact revision/fingerprint, isolated network,
   synthetic fixture, allowed images, target endpoint, egress deny proof,
   cleanup owner, and stop boundary. Revalidate all identifiers immediately
   before any start/stop/failover. No shared/staging/live target is a fallback.
4. **Evidence gate:** freeze the tested inputs and plan version with SHA-256;
   require a clean target marker and a pre-run inventory showing no real
   accounts/orders/credentials. If the direct fixture remains unable to reach
   the invitation checkpoint, stop and return it to Backend Contracts rather
   than exercising Redis.

### B. Controlled failover validation (future, synthetic only)

1. Capture secret-safe baseline telemetry with a common monotonic/UTC time:
   application correlation IDs, Redis role/replication/freshness health,
   promotion events, NATS publish/consumer state, and PostgreSQL transaction
   IDs/counts. Record names/statuses and redacted error classes only.
2. Establish one valid synthetic session and one separately revoked synthetic
   session. Capture the authoritative revoke event before fault injection.
3. At the authorized checkpoint, make the original Redis primary unavailable;
   execute the documented promotion path once. Do not simulate a host failure
   with same-host containers or claim it was tested.
4. After routing/health confirms the chosen active role, exercise exactly:
   - valid session: one selection produces exactly one persisted booking;
   - revoked session: produces no booking, job, or order-state mutation;
   - unverifiable session: returns the bounded unavailable error promptly and
     preserves order/offer state.
5. Independently reconcile PostgreSQL booking/job/audit rows, application
   correlation IDs, Redis role/freshness records, and NATS observations. Keep
   logs/receipts and exact teardown evidence before cleanup.

### C. Backup restore drill (future, separately authorized)

1. Before backup, declare the snapshot/replication point, checksum, retention,
   encryption/key access procedure, source role, and restore target identity.
   Never export or print credential material.
2. Restore only to a fresh isolated Redis target; verify checksum/integrity,
   version compatibility, role isolation, and that no shared endpoint can be
   contacted. Do not overwrite an existing service or volume.
3. Demonstrate the agreed revocation semantics after restore/promotion: a
   revoked token remains rejected, while unknown freshness fails closed. A
   restore cannot be accepted merely because Redis starts.
4. Treat PostgreSQL booking tuple/job/audit preservation as a distinct AA5
   recovery exercise. Do not downgrade a shared schema or assert cross-store
   point-in-time consistency without the owner-approved compatibility map.

## Secret-safe logging and stop/rollback controls

- Log run label, component role, image/artifact digest, config **name**,
  correlation ID, timestamp, event/error class, retry count and bounded
  duration. Exclude URLs containing credentials, authorization/JWT values,
  cookie values, raw backup contents, Redis keys containing identities, and
  environment values.
- Stop immediately on target identity drift, missing egress proof, a real or
  shared resource, missing synthetic marker, missing freshness evidence,
  unexpected mutation, a revoked session accepted, an unverifiable session
  accepted/hung, secret exposure, or failed independent evidence capture.
- For a future change, rollback means restore the previously frozen connection
  configuration and remove only the exact labeled disposable resources after
  evidence capture. It is not a Redis data rollback, a PostgreSQL downgrade,
  or an AA5 artifact rollback. Promotion must have a tested safe-failure mode
  before its first authorized runtime exercise.

## Current AA5 evidence (no duplicated proof)

**AA5 remains `HELD / BLOCKED`.** The eligible current evidence is the
accepted-static preflight/rollback proposal and recoverable-version metadata
review. They establish only documentary gaps: no immutable accepted prior
API/frontend artifact with a canonical retrievable location, no authorized
retrieval result, no frozen candidate provenance, and no owner-approved schema
compatibility map preserving booking tuple/job/audit. The 68-manifest versus
70-local-migration and dormant-support boundary remain owner decisions.

This Redis plan supplies no AA5 artifact, migration membership decision,
build-context closure, build, restore, rollback, release, or AA2 evidence.

## Exact authorization blockers and next owners

| Blocker | Required action | Owner |
| --- | --- | --- |
| No current runtime authority | Name and approve one isolated synthetic environment and exact failover/restore scope. | Amir |
| Redis/session semantics unresolved | Specify authoritative revocation source, stale-read/freshness rule, deadline, and error contract; implement only in separately scoped work. | Backend/APIShield + Amir for policy |
| No chosen resilient topology | Produce a topology/fault-domain/promotion/backup design under a scoped infrastructure task. | ReleaseGuard + Amir approval |
| Direct fixture stops before outage point | Repair/verify the distinct fixture/matching prerequisite and obtain a fresh bounded runtime authorization. | Backend Contracts |
| No independent runtime acceptance | Review exact frozen inputs and captured artifacts without rerunning them. | QA Acceptance |
| AA5 recovery prerequisites absent | Supply artifact reference/location, candidate freeze, schema decision/compatibility map, then authorize an isolated recovery drill. | Amir, then ReleaseGuard and QA Acceptance |

**Release verdict:** `BLOCKED`. This is a concrete execution plan, not proof
that Redis failover, restore, session safety, AA5 recovery, or release
readiness has been achieved.
