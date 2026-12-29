# NPB-RD-001 immutable runner preflight — independent QA

**Verdict:** `BLOCKED` — no authorized runtime action occurred or may begin.

**Lane:** AB. **Reviewer:** QA Acceptance, independent of Backend
Contracts/APIShield + ReleaseGuard. **Scope:** exact executor evidence and
scratch candidate only; this is not a rerun of Docker, a migration, or the
booking test.

## Inputs independently inspected

| Evidence | SHA-256 / result |
| --- | --- |
| Executor preflight | `BACKEND-PILOT-NPB-RD-IMMUTABLE-RUNNER-PREFLIGHT-2026-12-11.md` — `d02e85e29ee2b596ba5ee8bc1223333bb601c72b72b53513e6eb8c1ed1333880` |
| Scratch candidate evidence | `BACKEND-PILOT-NPB-RD-SCRATCH-CANDIDATE-2026-12-11.md` — `8919343f2afaa062cb16f84b5fcd6f29f8e3c049f0e915b6a70d154a15f97018` |
| Prior independent candidate QA | `BACKEND-PILOT-NPB-RD-SCRATCH-CANDIDATE-2026-12-11-QA.md` — `0a53a02bc8c47d64d2b106a07f3176acf6a22a6b7d78bf0d29d6e4fe41b22201` |
| Candidate aggregate | independently recomputed sorted regular-file digest: `aaed68481502343b416977485f3bab7d1efa0053af9d318a66efca8c0eb4236a` |

Read-only checks performed: `sha256sum` of the three evidence files;
deterministic candidate aggregate recomputation; `sha256sum -c` on all 15
selected source/generated inputs and all 70 migration entries; and comparison
of every listed candidate input/migration hash with its corresponding current
local path. All matched. The candidate has 90 regular files and exactly 70
copied `migration.sql` files. Its Compose text declares a fresh labelled
internal network and fresh labelled volumes, with no published-port,
`env_file`, host-network, external-network, Docker-socket, host-mount, or
normal-stack reference. These are static design facts, not topology proof.

## Gate ledger

| Required proof | Independent disposition |
| --- | --- |
| Attributable immutable runner | `BLOCKED`: executor evidence identifies no local digest-pinned Node 22-compatible runner embedding the complete frozen source, dependencies, generated Prisma client, 70 migrations, and exact harness. Candidate byte integrity cannot substitute for runtime closure. |
| Clean disposable 70-migration basis | `UNVERIFIED AT RUNTIME`: all 70 copied bytes are intact and remain expressly limited to one fresh empty disposable PostgreSQL; they are not a released, rollback, applied-schema, or compatibility assertion. No database was created. |
| Actual topology and database identity/marker | `NOT REACHED`: no uniquely labelled resources were created, so no actual internal/no-egress topology, service identity, or fresh database marker exists to verify. |
| Synthetic fixture and ephemeral secrets | `NOT REACHED`: no approved injector/fixture identity or created-fixture evidence exists. No credential value was inspected. |
| One-test-only booking/Redis interruption/rereads | `NOT RUN`: no booking, migration, app, Redis interruption, harness, client selection, or participant reopen occurred. Thus no durable selection/job/audit assertion is available. |
| Owned teardown | `NOT APPLICABLE`: executor reports no owned Docker resource was created; accordingly there is nothing to tear down. This is not a successful teardown proof for a future run. |

## Non-actions and conclusion

QA did **not** invoke Docker, inspect a runtime, create a network/container/
volume/database/Redis instance, build, pull, install, migrate, start an app,
read secrets, or rerun the harness. The executor’s `BLOCKED BEFORE RESOURCE
CREATION` result is supported by the independently checked static evidence.

**Exact remaining blocker:** a locally available, digest-pinned Node
22-compatible immutable runner must embed the complete rehashed current
source/dependency/generated-client closure, the exact scratch harness, and all
70 migrations, with approved synthetic ephemeral secret/fixture injection.
Only then may a fresh preflight create uniquely labelled internal resources and
positively verify actual topology plus database identity/marker before the one
authorized run. No release, AA2 closure, rollback, commit, push, or deployment
conclusion follows.
