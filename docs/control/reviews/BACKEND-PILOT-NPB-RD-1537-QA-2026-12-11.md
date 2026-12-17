# NPB-RD-001 — 15:37 independent QA acceptance

**Scoped T2 verdict:** `FAIL` — the sole permitted synthetic booking harness was
started once but failed before the approved Redis-interruption checkpoint and
before any booking/selection assertion. This is not a release, AA2, schema
release, rollback, or broader five-gate claim.

**Reviewer:** QA Acceptance, independently of Backend Contracts (executor and
teardown owner) and ReleaseGuard.  **Method:** evidence-only review after
teardown; QA did not build, pull, create/start a resource, migrate, read a
secret, alter the worktree, stop Redis, or rerun the harness.

## Identity and preflight evidence

| Required item | Independently checked result |
| --- | --- |
| Executor record | `BACKEND-PILOT-NPB-RD-1537-EXECUTOR-PREFLIGHT-2026-12-11.md` SHA-256 `2f9a1b35acf8230c341d2c0393390cb77257a3dafb0553702ad487aa941c67ab` — matched. |
| Immutable runner | Read-only `docker image inspect` found `sha256:9263bddd67b9dcddeb9f6e60e88589f977f503f75d35ed0a00d71a9d3afba492`, tagged by Docker as `neighborly-npb-rd-runner@sha256:...`, with context label `898337da5b1faa8948d91b55cb5f1f7fa5003a2548d2b602f0de0765ca7b30c5`. The image retains its original 14:44 run label, consistent with authorized reuse; this QA review does not claim it was rebuilt. |
| Same live IDs before start | The executor record and ReleaseGuard handoff identify runner `365d84b05b43`, PostgreSQL `0400c9d16cfd`, Redis `f74b58578814`, internal network `b5dd7e8df536`, and only the two named owned volumes. Their pre-start evidence records no published ports, host/socket mounts, or inherited host environment, an internal/non-attachable network, and the fresh marker `cycle_npb_rd_202612111537|npb_rd_synthetic|0|_prisma_migrations=false`. These are preserved pre-teardown receipts; the objects no longer exist, so QA does not represent them as current runtime state. |
| Plain runner log | `/tmp/neighborly-npb-rd-1537-runner.log` SHA-256 `7992f5c150047b628f7980ec1bf180770e07e19af88b3d9aa28d8602397a9b2e` — matched. It records all 70 migrations applied, followed by exactly one Vitest invocation and one failed test. |
| Teardown receipt | `/tmp/neighborly-npb-rd-1537-teardown.txt` SHA-256 `d0fa44aa206475f156a16cced98c75ced807514917e9d812e2ef48e54265e869` — matched; it names only the three IDs, one network ID, and two run-owned volumes above. |
| Final owned state | Fresh read-only Docker filters for label `neighborly.npb-rd` returned `0` containers, `0` networks, and `0` volumes. |

## Actual execution count and failure

The sanitized runner log proves the disposable database received exactly 70
migrations, then the single authorized harness invocation failed in token setup
with `JWT_REFRESH_SECRET is missing or insecure`. That occurred before its
controlled private-Redis stop. The evidence supports the following actual
counts, captured by the executor before teardown:

| Item | Count / result |
| --- | --- |
| Harness/booking test invocations | `1`, failed before booking |
| Successful synthetic bookings | `0` |
| Durable selections, jobs, selection-audit records | `0 / 0 / 0` |
| Own Redis interruptions | `0` |
| Bilateral authorized reopens | `0` |
| Synthetic users created | `2` |
| Applied disposable migrations | `70` |

The secret-validation failure is actionable but not safely remediable within
this run: changing it would alter the frozen configuration and require a new
authorization/topology. A Redis stop after that failure would not satisfy the
required midflight test and was correctly not performed. No booking retry is
permitted by this QA result.

## QA disposition

Isolation and ownership evidence is sufficient to accept that the executor
removed only its disclosed resources. It is not evidence of the required
successful ordinary accepted-invitation, fixed-time selection, durable
exactly-one selection/job/audit, or bilateral reopen. Therefore the scoped T2
criterion **fails**, rather than being upgraded from a preflight pass. T1,
T3, T4, and T5 are outside this bounded evidence review and remain
`UNVERIFIED`.

No AA2 or release claim follows. Any recovery must begin with a fresh owner
decision for a new disposable topology and separately validated synthetic
secret configuration; it must not reuse this already-consumed booking-test
authority.

## QA commands

Read-only: `sha256sum` for the executor record, runner log, and teardown
receipt; sanitized plain-log inspection; `docker image inspect`; and
label-filtered `docker ps -a`, `docker network ls`, and `docker volume ls`.
Historical `docker events` produced no retained matching output in the bounded
time window, and no conclusion relies on that absence.
