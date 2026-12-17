# BACKEND-PILOT-020: cold Redis-unavailable capacity check

2026-12-07. Bounded executor T5 evidence, not independent clearance.
Same candidate HEAD and matching orders/orchestrator/Redis fingerprints
as 017. Predeclared result: verify Redis unreachable, then one legitimate
confirmation on a direct/walk-in race, one typed 409 and exactly one durable
order/audit/confirmation; a later walk-in still returns 409. Reused 016's
concurrent fixture and 8-second per-request deadline.

Fresh fully migrated PostgreSQL 16.14 (cycle_backend_pilot_020, loopback
25700) in a private loopback-only namespace. Checked listener PID and
disposable DB identity before writes. Redis was never started in the
namespace, absent on loopback 26500 before/after; real ping false and
connection refused, no shared service shutdown. No project environment
files, live output, or credentials. HTTP routes and PostgreSQL real;
confirmation publish and blacklist stubbed, barrier only synchronizes the
existing preliminary capacity read.

One integration case passed (1.46 s including Redis retries and fixture
setup; not latency under load). Both initial checks saw capacity, PostgreSQL
arbitrated the winner and the full persisted result passed. Non-fatal Redis
location-cache write was skipped. Command exited 0, cluster stopped and
listener cleared. Evidence: /tmp/neighborly-redis-absent-020-lW9C8Wjp
(run.sh, mixed-capacity.test.ts, identity.txt, tests.log, result.json).
No app, protected-path or migration edits.

Not proven: interruption of an already-connected Redis client, PostgreSQL
outage/readiness responses, real delivery of bus events, or independent T5.
Lesson: prove the dependency is truly unavailable and check persistence,
not just successful HTTP fallback. Quote-capacity policy and other
acceptance gates remain open.
