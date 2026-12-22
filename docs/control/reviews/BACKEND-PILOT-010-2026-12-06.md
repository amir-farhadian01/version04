# BACKEND-PILOT-010: Redis slot namespace consistency

Date 2026-12-06. APIShield. Base e859e93e094a77a69ba95c912267b334c24cd63c
with inherited local changes. Bounded implementation/test only; release not
accepted. Scope: lib/redis.ts slot helpers, no schema, frontend, protected
matching code or shared environment edits. Gateway environment controls apply.

Atomic reservation used an explicit prefix on keys which ioredis also
prefixes; pattern reads omitted the literal namespace. This left committed
reservations invisible to listing and canonical release. Use one physical
key namespace and treat unexpired legacy keys as advisory capacity once per
slot suffix; use canonical write/release. Do not delete ambiguous legacy
keys or use their cache as a durable source of truth. Legacy TTL transition
and concurrent old/new workers still need a release plan. See [ioredis key
prefixing](https://github.com/redis/ioredis#transparent-key-prefixing).
Read-only list uses cursor scans rather than KEYS; the atomic legacy
compatibility script's keyspace work is still a performance gate.

Executor runtime: loopback-only no-egress environment cycle_backend_pilot_010,
PostgreSQL 16.14 port 25687 and Redis 7.4.2 port 26487, synthetic fixtures,
registered/existing listener collisions checked and disposable DB identity
verified. The original Windows port was occupied; it was not touched.
Fresh Express/Prisma/Redis regression 4/4 PASS: both quote/selection
lifecycles, one 200/one 409 persisted last-slot outcome with exactly one
app-visible and raw Redis reservation, and canonical/legacy capacity
deduplication and canonical release. No external bus. Both temporary
services stopped and their listeners cleared. Evidence /tmp/neighborly-redis-slot-010-twao_gza.
Production, staging, migrations on real data, commit, push and frontend
not performed. Five-Gate product verdict remains BLOCKED.

Next sequence: verify the current pilot list with bounded backend checks for
concurrent order status transitions, recoverability and permission decisions
already documented by the owner. Do not silently enable other booking modes
or make a timezone/role policy decision. Keep scope of readiness distinct
from web/Flutter release and whole-product readiness. User requests no
intermediate chat reports; notify only once readiness is verified.

Typecheck and git diff whitespace PASS; lib/redis.ts SHA-256
2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d.
Independent API/data static PASS for prefix and overlap. Existing workers
ignore newly canonical keys; no mixed-version writer or load safety proved.
