# NPB-RD-001 — owner-approved disposable preflight

**Verdict:** `BLOCKED BEFORE SERVICE START`  
**Lane:** AB · **Executor:** Backend Contracts/APIShield + ReleaseGuard · **Skill:** `neighborly-quality` 0.1.0  
**Authority used:** Amir's 2026-12-11 authorization for isolated PostgreSQL/Redis **preflight only**. It does not authorize `NPB-RD-001`, booking, Redis-loss simulation, application start, migration, or any behavioural test.

## Scope and non-actions

Fresh local preflight checked non-sensitive executable, listener, permission and current-input metadata only. No task namespace, PostgreSQL cluster/database, Redis instance, marker, fixture, app, Docker, network rule, migration, `.env`/secret/current-config source, current database, external target, or repository file was touched. Because no service was created, teardown is not applicable.

## Fresh DPF evidence

| DPF | Evidence | Result |
| --- | --- | --- |
| `DPF-REV-001` | HEAD `e859e93e094a77a69ba95c912267b334c24cd63c`; relevant dirty paths include `lib/redis.ts`, `prisma/schema.prisma`, `routes/__tests__/orders.persistence.postgres.integration.test.ts`, and `routes/orders.ts`. Current hashes: test `3c01dfb6…`, orders `761e2834…`, schema `a9cbfe9c…`, two local migrations `30e11c74…` / `071aa4a8…`, Redis `2d6d0bb9…`. | `BLOCKED`: dirty checkout plus no complete consumed-input/generated-client/applied-migration-state freeze. |
| `DPF-TARGET-001` | No new project ID, service identities, target URL or storage identity was created because the runtime gate did not pass. | `BLOCKED`. |
| `DPF-DB-001` | PostgreSQL 16.14 server binaries (`initdb`, `pg_ctl`, `postgres`) are present; UID `1000` (`amir`) and `/tmp` permissions could support an owned scratch directory. No directory, cluster, database or marker was created. | `BLOCKED`: no disposable identity marker exists. |
| `DPF-NET-001` | Host default route exists. Read-only `iptables`/`nft` policy inspection is denied without elevation; therefore denial of staging/live/Stripe/mail/webhook egress cannot be positively demonstrated. | `BLOCKED` before any service start. |
| `DPF-PORT-001` | Unregistered loopback candidates `55460` and `56390` had zero observed listeners. No bind or reservation was made; restricted/development/staging ports were not touched. | `BLOCKED`: observation is not a reservation/ownership proof. |
| `DPF-FIXTURE-001` | No synthetic fixture/marker was created before isolation passed. | `BLOCKED`. |
| `DPF-SECRETS-001` | No secret source, `.env`, current config or value was accessed. No separate synthetic secret-source identity has been proven. | `BLOCKED`. |
| `DPF-AUTH-001` | Authorization is explicitly **preflight only**. | `BLOCKED` for any later NPB-RD runtime/booking test. |

## Executable and isolation stop conditions

`redis-server` and `redis-cli` are absent from the local executable inventory, so the required fresh private Redis cannot be supplied without installation or another separately approved provider. Docker is **not needed** to make this blocked preflight decision; it was neither started nor inspected as a fallback. A later preflight may only start services after a non-install Redis provider and an enforceable, verified no-egress boundary are named, ports are reserved, and the remaining DPF evidence is frozen.

**Result:** no false PASS. `NPB-RD-001`, AA2 and all behavioural checks remain held.
