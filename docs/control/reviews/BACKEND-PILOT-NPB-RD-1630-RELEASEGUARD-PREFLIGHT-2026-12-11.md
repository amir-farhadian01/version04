# NPB-RD-001 — 16:30 ReleaseGuard independent preflight

**Scoped verdict:** `PREFLIGHT PASS / NOT TESTED` — one and only one runner
start is permitted for the owner-authorized synthetic flow. This is neither a
booking result nor a release, AA2, schema-release, or rollback verdict.

**Reviewer:** ReleaseGuard, independent of Backend Contracts. **Authority:**
owner approval dated 2026-12-11 16:30 Toronto, limited to a fresh disposable
topology and exactly one retry only after this preflight. No secrets or real
configuration were read or recorded.

## Independently observed same live topology

| Item | Exact observed identity | Result |
| --- | --- | --- |
| Run label | `npb-rd-20261211-1630-28868` | Present on all three containers, network and two volumes. |
| Runner | `b60e446b4454cd983ec922b0d925d224a1673728df1b4de7b35bcca3e2caf4a7` | `created`; image exactly `sha256:9263bddd67b9dcddeb9f6e60e88589f977f503f75d35ed0a00d71a9d3afba492`; context label exactly `898337da5b1faa8948d91b55cb5f1f7fa5003a2548d2b602f0de0765ca7b30c5`. |
| PostgreSQL | `112cdf75f5f7c7f42c59b60d7dfc44e66e9863643181faaa66cc0463d8ce98f3` | Running only on the owned run network; no host-published port. |
| Redis | `9f9d0cf9d8d53ea49eba19c25b6dd106147bd1b5379acaf075f9f10405b4b295` | Running only on the owned run network; no host-published port. |
| Network | `863fe94447bdacd227c3b89f35a526ac5b25d7054fb1506da5f9cd0f6c2e4112` | `internal=true`, `attachable=false`, `ingress=false`; only PostgreSQL and Redis were attached while runner was `created`. |
| Volumes | `npb_rd_20261211_1630_20317_pg`, `npb_rd_20261211_1630_20317_redis` | Named, labeled volumes only; no bind, host, or socket mounts on any container. |

Sanitized inspect confirms no published ports, host networking, links,
privilege, bind mounts, Docker socket mount, or inherited host environment.
The single internal run network is the available circuit evidence for no
external route; it is topology evidence, not a general network-security
claim.

## Fixture, secret and schema gates

- The runner image and frozen context labels above match the independently
  recorded 14:44 immutable context. The current worktree contains `70`
  `migration.sql` inputs; the previously reviewed frozen ordered-copy receipt
  is `migrations-70.sha256` SHA-256
  `dbd411602937cf56cdb159dbff46010e272b225e617488d3062ad0ab480c2617`.
  This is a **clean disposable basis only**, not deployed, release or rollback
  compatibility evidence.
- A read-only query against the exact PostgreSQL ID returned the fresh marker
  `cycle_npb_rd_202612111630|npb_rd_synthetic|0|_prisma_migrations=false`.
  Executor evidence records prestart counts `migrations=0`, `harness=0`,
  `redis_stop=0`, `booking=0`.
- Sanitized exact-runner metadata contains both `JWT_SECRET` and
  `JWT_REFRESH_SECRET`, with no values inspected. The executor's same-process
  pre-harness guard is recorded only as `present=2`, `strong=2`,
  `distinct=true`; it is the first action on runner start and must fail before
  migration/harness if false. No validator is disabled.

## Evidence and decision

`/tmp/neighborly-npb-rd-1630-preflight.txt` SHA-256
`f1abd72ec82a51d295f2a411a9a70cfd32df5eff574c3e5ee25866aa2da900ec`
matches the observed IDs and sanitized claims. On that basis, ReleaseGuard
issued **GO** to Backend Contracts for exactly one runner start. Backend
Contracts remains sole executor and teardown owner. If the guard, migration,
or harness fails, it must record the exact failure and must not retry; it may
remove only the labeled resources above. QA Acceptance must review resulting
evidence without rerunning anything.

No booking has run under this 16:30 authorization at the time of this
preflight, and no conclusion about AA2 or release readiness follows.
