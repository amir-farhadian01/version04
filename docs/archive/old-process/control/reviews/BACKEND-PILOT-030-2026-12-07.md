# BACKEND-PILOT-030: readiness recovers without an API restart

Bounded executor T5 evidence, not independent acceptance. This extends 022,
which used a new Node process per phase. It proves the actual readiness and
liveness middleware recovers in the original process as required storage
becomes usable. No application or frontend edits.

Predeclared: liveness 200 throughout; readiness 503 with PostgreSQL absent
and with a reachable empty database; readiness 200 after migration of the
disposable schema, with degraded status while Redis and NATS are unavailable.
Requests had a 5.5-second deadline, no redirects, and one isolated target.

All three phases passed with the same API process and loopback listener.
Uptime samples were 0, 2, and 7 seconds. PostgreSQL listener identity, fixture
database and data directory were verified before migration. No live/shared
runtime, external network or real data. API and PostgreSQL listeners were
confirmed closed; runner exit 0. Redis was absent; NATS availability was
stubbed false. This does not prove full server startup or recovery of
notifications after an interruption.

Lesson: retain the API process across dependency-state checks to distinguish
service recovery from a clean restart. Quote-capacity policy, exact-candidate
visual evidence and independent acceptance remain open.

UTC recorded: 2026-12-07T10:40:33Z
Base: e859e93e094a77a69ba95c912267b334c24cd63c

Exact consumed source and runner SHA-256:

```text
27130eeea145bf44c678b5923e31f906eb2c1a47d9e5cb2ee6ffb4eeb9700f07  lib/observability.ts
5d0120afa197f0acd60505b1b44776360b6980f1e80eb94d55c0920f7ca8c12b  lib/db.ts
2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d  lib/redis.ts
d735a28e73f74f56a06400f5e32e84b9720db94fc7ec4f0b11a8e0bd59998dbb  prisma/schema.prisma
2eefb50cd4d4d4e8317d17eb1548b6a1b0787b9c868f89a92c3389b16316cec0  /tmp/neighborly-readiness-recovery-030-ZjgtptPe/run.sh
6766d94ebc77c96b9480ec32f4b920689385aab1b3be7f8f9ebe39814ec25192  /tmp/neighborly-readiness-recovery-030-ZjgtptPe/service.ts
f44deccf19c861b75b91fb2747b92b3750027de3119072cddbb66cac5b1ea46f  /tmp/neighborly-readiness-recovery-030-ZjgtptPe/probe.mjs
2dd1938aa077c45d1c5b739dd77624c0f4ddf23897c72d55b56d2e0ae9b377c5  /tmp/neighborly-readiness-recovery-030-ZjgtptPe/result.log
```
