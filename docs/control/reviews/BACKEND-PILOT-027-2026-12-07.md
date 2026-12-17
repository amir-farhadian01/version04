# BACKEND-PILOT-027: unpaid direct cancellation releases shared capacity

2026-12-07 UTC. Bounded executor T2/T5 evidence, not independent acceptance.
Current dirty checkout at base e859e93e094a77a69ba95c912267b334c24cd63c.
No application, client or shared runtime changed.

On a disposable full-migration PostgreSQL 16.14 database and real Redis
with one synthetic provider and two synthetic customers, the existing
Orders router accepted a scheduled direct booking (200, matched). Redis
recorded one slot. A separate customer's walk-in received
409/CAPACITY_EXCEEDED. The first customer cancelled the unpaid booking
(200, cancelled); the Redis slot count returned to zero; the second
customer's walk-in then succeeded (201). The database retained the cancelled
first order and exactly one contracted order for that provider and fixture
service, with one cancellation audit.

The test used signed synthetic access tokens; external message delivery
and token blacklist lookup were stubbed. Actual order routing, Prisma,
capacity and Redis were used. The local-only network and fixture database
were verified before writes, and both dependency listeners closed at exit.
One test passed, exit 0. Runner and evidence:
 /tmp/neighborly-capacity-cancel-027-48SDMicK.

This proves the ordinary sequential unpaid path on the synthetic day,
not concurrent cancellation, paid refunds, all booking writers, the
scheduled quote policy, or broad release/independent acceptance. Lesson:
verify both the Redis precheck and the authoritative PostgreSQL outcome
when testing whether a customer can book newly freed capacity.

SHA-256:
43fb85df123d3fc8c056489a69d9744f748a30700b908d04ea0d40487df205e2  routes/orders.ts
2f6f3fdc7b47186a5ba04079ccf4e1a7002d16084887a64a738adffdaac82eb2  lib/matching/orchestrator.ts
2547335227e95204a4e667607bf2746b5ed448d64dc33ff2607312b5ac9c10dd  lib/orderCapacity.ts
2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d  lib/redis.ts
d735a28e73f74f56a06400f5e32e84b9720db94fc7ec4f0b11a8e0bd59998dbb  prisma/schema.prisma
7d78a7145f1b0177281ff02224c51f05b3256af7458638bedc04d8f454b08d16  /tmp/neighborly-capacity-cancel-027-48SDMicK/cancel-capacity.test.ts
