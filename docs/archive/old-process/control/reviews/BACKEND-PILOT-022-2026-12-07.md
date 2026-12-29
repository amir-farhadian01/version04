# BACKEND-PILOT-022: required PostgreSQL readiness

2026-12-07. Bounded executor T5 evidence, not release acceptance. Base
e859e93e094a77a69ba95c912267b334c24cd63c, dirty candidate. SHA-256
inputs: lib/observability.ts
27130eeea145bf44c678b5923e31f906eb2c1a47d9e5cb2ee6ffb4eeb9700f07;
lib/db.ts 5d0120afa197f0acd60505b1b44776360b6980f1e80eb94d55c0920f7ca8c12b;
lib/redis.ts 2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d.

Actual observability middleware served through a disposable Express
harness with actual Prisma, optional Redis absent, NATS availability
stubbed false and accessible local temporary storage. Verified a private
loopback-only network, initially absent PostgreSQL listener, then exact
cluster PID, path, DB and port 25702. Reused migrations from current
candidate. No app restarts, shared services, or runtime changes. Expected
HTTP results declared before running; request deadlines 5 and 5.5 seconds.

| Phase | Liveness | Readiness |
| --- | --- | --- |
| PostgreSQL absent | 200 / ok | 503 / not_ready |
| PostgreSQL reachable without app schema | 200 / ok | 503 / not_ready |
| Required DB and storage healthy; optional dependencies absent | 200 / ok | 200 / degraded |

All 3 scenarios passed. Fresh test runner per phase; DB created and migrated
only after identity check. Runner exited 0 and confirmed disposable
listener gone. Evidence: /tmp/neighborly-readiness-022-zHCy4M87
(run.sh, ready.test.ts, identity.txt and phase logs). No app edits. This
does not prove runtime startup, every dependency loss scenario, or business
route response behavior. Lesson: verify both healthy-but-uninitialized
database and unreachable database; a TCP check alone cannot prove readiness.

Remaining release blockers: exact-candidate web/Flutter client replay,
independent verification and the scheduled quote-capacity policy.
