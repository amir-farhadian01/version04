# BACKEND-PILOT-032: exact backend candidate selection without NATS

2026-12-07 UTC. Bounded executor T5 replay on the current 028 order
module. Replaces 025 as current bounded evidence, not independent T5
acceptance. No application or frontend changes.

Predeclared in the reused 025 runner: accepted provider invite and customer
selection each return 200; both authorized parties reload contracted;
exactly one durable contracted row; 40 warm reads, concurrency four, all
200 and p95 below 200 ms. All passed: p95 16.89 ms, max 19.98 ms.
Process sample: Node RSS 203376 KiB, PostgreSQL parent 29824 KiB, Redis
wrapper process 8320 KiB. These are one-time readings, not system capacity.

Actual local Express auth/orders and Prisma, scratch migrated PostgreSQL
and Redis, synthetic flexible quote, private loopback-only namespace and
verified database identity and API marker. NATS had no listener and the
service reported a nonfatal connection failure. No claim about notification
delivery. No shared or production services, app secrets or real data.
Runner exit 0 with verified cleanup. Independent T4/T5, visual coverage
and the scheduled quote-capacity decision remain open.

Lesson: replay the same narrow dependency-down user journey after an order
module revision rather than carrying forward the earlier latency result.

Base: e859e93e094a77a69ba95c912267b334c24cd63c

Evidence paths and SHA-256:

```text
724e8603875a87132a7b8e5d7fb5d955ed5c8e652456b7ae32dbf7f2e0f0e324  routes/orders.ts
bc1220edac17d632fb4a9a98c20cc977d05f6d211b6b84d1cef9f9c12f97dbb1  routes/auth.ts
aea7a22b530b9ef791d62af71bdc7d7f08ceb0c2e52f159439498a9f3c3eb962  lib/bus.ts
5d0120afa197f0acd60505b1b44776360b6980f1e80eb94d55c0920f7ca8c12b  lib/db.ts
2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d  lib/redis.ts
d735a28e73f74f56a06400f5e32e84b9720db94fc7ec4f0b11a8e0bd59998dbb  prisma/schema.prisma
8235745f085280a97d02350f83f2ff9fac90d54b6f5df39588d2064600b9c80a  /tmp/neighborly-nats-current-032-xZlNBYZJ/run.sh
c58fd944af1a263f62932e2c5241eb93bfed574957e1ab595487193f9868c713  /tmp/neighborly-nats-current-032-xZlNBYZJ/api.ts
917ba556c0dd70909478be33fbcfc36170849738fcb3233c00a4ba69455270a2  /tmp/neighborly-nats-current-032-xZlNBYZJ/check.mjs
96659507ddf3a903c4c1069cdc638f576519dce196345f46a615ea6ac962a01d  /tmp/neighborly-nats-current-032-xZlNBYZJ/result.log
2d67b393b9bb167af513c44ecbc8ca8096362da52053896daa9a8f646739ab3e  /tmp/neighborly-nats-current-032-xZlNBYZJ/process-sample.txt
```
