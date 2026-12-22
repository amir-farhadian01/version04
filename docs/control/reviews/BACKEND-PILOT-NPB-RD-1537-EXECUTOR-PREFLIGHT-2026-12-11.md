# NPB-RD-001 — 15:37 executor preflight evidence

**Status:** `AWAITING INDEPENDENT RELEASEGUARD DECISION`  
**Executor / teardown owner:** Backend Contracts  
**Authority:** owner approval dated 2026-12-11 15:37 Toronto, limited to one
fresh disposable environment and, only after isolation is independently proven,
one synthetic no-payment booking run.

## Immutable inputs

- Context aggregate:
  `898337da5b1faa8948d91b55cb5f1f7fa5003a2548d2b602f0de0765ca7b30c5`.
- Runner image:
  `sha256:9263bddd67b9dcddeb9f6e60e88589f977f503f75d35ed0a00d71a9d3afba492`.
- No build, pull, download, application-code change, or worktree change was
  performed for this run.

## Stable live topology — captured before any runner start

| Object | Live ID/name | State / proof |
| --- | --- | --- |
| Run label | `npb-rd-20261211-1537` | Applied to every owned resource. |
| Runner | `365d84b05b43` | `created`; no published ports; no mounts; context label matches frozen aggregate. |
| PostgreSQL | `0400c9d16cfd` | Running solely to query the empty-target marker; named volume only; no published port. |
| Redis | `f74b58578814` | `created`; named volume only; no published port. |
| Network | `b5dd7e8df536` / `npb_rd_20261211_1537_internal` | `internal=true`, `attachable=false`, `ingress=false`; no host-published port. |
| Volumes | `npb_rd_20261211_1537_pg`, `npb_rd_20261211_1537_redis` | Labeled named volumes, owned by this run only. |

The runner was created before the marker was latched. Sanitized inspect showed
no bind mounts, Docker socket mounts, inherited host environment, or published
ports. Synthetic-only database/JWT values were supplied consistently to the
Compose services and are intentionally not recorded here.

## Fresh empty DB marker

`cycle_npb_rd_202612111537|npb_rd_synthetic|0|_prisma_migrations=false`

This marker is from PostgreSQL container `0400c9d16cfd` and confirms zero
public base tables and no `_prisma_migrations` table before migration. It is a
disposable-target marker only, not a schema-release or rollback assertion.

## Prohibited/not yet performed

At the time of this evidence capture: migrations `0`; runner/application or
harness starts `0`; Redis interruptions `0`; booking attempts `0`; teardown
`0`. The topology must remain unchanged pending ReleaseGuard's independent
inspection of the exact live IDs above. A negative gate will be evidenced
before Backend Contracts removes only these labeled resources.

## ReleaseGuard-approved single runner result

ReleaseGuard approved the same IDs above. Backend Contracts then started the
already-created Redis and runner exactly once. The runner applied all `70`
migrations (`_prisma_migrations` row count `70`) but exited `1` before the
harness reached its explicit Redis-stop checkpoint.

The plain runner log is outside the worktree at
`/tmp/neighborly-npb-rd-1537-runner.log`, SHA-256
`7992f5c150047b628f7980ec1bf180770e07e19af88b3d9aa28d8602397a9b2e`.
Its actionable failure is: `JWT_REFRESH_SECRET is missing or insecure`.
This is an immutable-runner configuration defect. No remediation, rebuild, or
retry is authorized.

The bounded post-failure counts, captured before teardown, are:

| Evidence | Actual count |
| --- | ---: |
| Applied migrations | 70 |
| Orders / durable selections | 0 |
| Job records | 0 |
| Customer-selection audit records | 0 |
| Synthetic users created before the failure | 2 |
| Redis interruptions | 0 |
| Bilateral authorized reopens | 0 |
| Booking test runs | 1 (failed) |

Thus no booking was made. Redis was not stopped because the harness never
reached its controlled hand-off; stopping it afterward would not test the
approved midflight condition. Backend Contracts is now tearing down only the
three labeled containers, one labeled network and two labeled volumes for this
run.

## Ownership-scoped teardown

Backend Contracts removed, and only removed, runner `365d84b05b43`, PostgreSQL
`0400c9d16cfd`, Redis `f74b58578814`, network `b5dd7e8df536`, and volumes
`npb_rd_20261211_1537_pg` / `npb_rd_20261211_1537_redis`. The saved teardown
receipt is `/tmp/neighborly-npb-rd-1537-teardown.txt`, SHA-256
`d0fa44aa206475f156a16cced98c75ced807514917e9d812e2ef48e54265e869`.

Fresh label-filtered Docker checks return exactly `0` owned containers, `0`
owned networks, and `0` owned volumes. No shared stack, image, source file,
worktree file, or external service was changed. Final executor disposition:
`FAIL / NOT BOOKED`; this is not a release or AA2 claim.
