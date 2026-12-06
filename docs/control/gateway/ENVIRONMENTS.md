# Environment guide and preflight

Source for values: [PORTS.md](../../PORTS.md) and [config/ports.env](../../../config/ports.env). Values below are registered, not verified running. Do not assign another project's ports by copying this one.

| Environment | Identity and registered examples | Permitted use |
| --- | --- | --- |
| Development | version04_dev; API 8080, admin 9090, customer Vite 5173; dedicated loopback Postgres/media 55450/55451, Redis 56380 | Local development with dedicated configuration and authorized startup; see [development guide](../../DEVELOPMENT-ENVIRONMENT.md). |
| Staging | neighborly_staging; API/admin/frontend 18080/19090/15173; different storage/network/credentials | Bounded release validation only when explicitly authorized. Not the load-test target. |
| Disposable test/load | New project ID, dedicated network/volumes and synthetic fixtures; host ports UNASSIGNED pending verified reservation | Only target for automated load. No access to staging/live, production backups, real CRM, Stripe, email, carrier or external webhooks. Stub or disable external outputs. |
| Live / production | Authoritative host, runtime and endpoints not verified in this task | Denied to test runners. Never infer it from a host port, historical report, or successful response. Separate release authorization required. |
| Legacy/base | Base Compose and historical addresses | Not a fallback. Treat as out of scope until identified and authorized. |

## Required before a runtime change or test
1. Identify the intended repo revision, environment ID, named Compose/host project, network, target URL, fixture database, storage, service identity and separate secret source. Inspect metadata only; do not expose secret values.
2. Register host ports per project and environment after checking owner reservations, all bindings on Windows/WSL, and collisions. Bind local/test ports to loopback when possible. Container-internal ports may repeat across isolated networks; published host ports may not collide. Never reuse restricted ports documented in PORTS.md.
3. Before starting a runner, verify the target is the allowlisted test instance and actually backed by the disposable DB; check a test-only identity marker plus verified endpoint/network ownership. Require explicit target, reject redirects/out-of-scope hosts and disallow network reachability to staging/live/third parties. Missing or conflicting evidence means BLOCKED. Distinct port numbers alone are not a security control.
4. Never start, stop, reseed, migrate, attach an external service, or change route/permissions outside an approved environment and task. Record revision, environment, runtime evidence, result and reviewer. These are required controls, not claims that they were implemented in this docs-only change.

## Capacity validation (T5)
- Specify the meaning of 100,000 first: fixture accounts, active concurrent sessions/VUs, or traffic rate. Record workload mix, duration/think time and acceptance thresholds for latency (p95/p99), errors, achieved rate and resource headroom.
- Proposed first checkpoint: a small bounded smoke using synthetic journeys such as local feed and provider discovery, separate from any live API. Report app CPU/memory, database/connection saturation, and load-generator saturation; do not mistake a saturated laptop for app capacity.
- Increase only after the last gate, pinned version/scope, approved resource ceiling, and configured stop conditions. A 100,000-concurrent run requires verified capacity of isolated distributed generators and a representative target. Stop on limits or unexpected side effects. No claim that a laptop or free cloud tier can validate that concurrency. Never direct tests toward public endpoints or other people's services.
