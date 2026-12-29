# BACKEND-PILOT-025: order selection with the event bus absent

2026-12-07 UTC. Bounded executor T5 check on the current dirty candidate at
base e859e93e094a77a69ba95c912267b334c24cd63c. No app, client or deployment
change. Current consumed sources and runner fingerprints follow below.

Used the real Auth and Orders middleware and Prisma with a fresh migrated
PostgreSQL 16.14, isolated Redis and a private namespace with only loopback.
Verified listener PID and database identity before fixture writes and the API
marker before requests. The event bus port had no listener; the app logged its
optional connection failure. No external routes, actual customer data or
existing service was used. PostgreSQL, Redis and API listeners were closed.

Predeclared: provider invite acceptance and owner selection must both return
200 with NATS absent; fresh reads for customer and provider must show
contracted; 40 authenticated warm reads in ten waves of four must all return
200 with p95 below 200 ms, following the latency reference in docs/TESTING.md.
This is a small smoke budget, not a representative normal-production load.

Verified replay: provider acceptance 200, customer selection 200, both party
reads contracted, and a separate PostgreSQL read found exactly one contracted
row for the single-order fixture. The 40 warm reads all passed; p95 was
21.25 ms, maximum 28.41 ms. Runner and acceptance assertions exited 0.
No event delivery was expected or verified while NATS was absent. Replay data
and runner: /tmp/neighborly-backend-api-025b-ubnAkRKQ. An initial run printed
the same assertions with p95 19.67 ms but the outer wrapper exited nonzero
without an explicit runner code, so only the verified replay is claimed.

This is not broad load capacity, notification recovery, closure of the open
quote capacity decision, visual coverage, or independent gate acceptance.
Lesson: verify the persisted result separately and log the inner exit code,
not just a printed pass line from a temporary test harness.

SHA-256:
43fb85df123d3fc8c056489a69d9744f748a30700b908d04ea0d40487df205e2  routes/orders.ts
bc1220edac17d632fb4a9a98c20cc977d05f6d211b6b84d1cef9f9c12f97dbb1  routes/auth.ts
aea7a22b530b9ef791d62af71bdc7d7f08ceb0c2e52f159439498a9f3c3eb962  lib/bus.ts
2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d  lib/redis.ts
d735a28e73f74f56a06400f5e32e84b9720db94fc7ec4f0b11a8e0bd59998dbb  prisma/schema.prisma
317d0486a0b84c3bce2e9a7d563b3965d4ccb7fe59d86263159834e7ee6e5835  /tmp/neighborly-backend-api-025b-ubnAkRKQ/check.mjs
a49e6217a6d61bb2dd21c119947b6eb7b8d98716126ef89da67a2d1a06e3b5ad  /tmp/neighborly-backend-api-025b-ubnAkRKQ/run.sh
