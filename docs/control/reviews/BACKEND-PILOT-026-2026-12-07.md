# BACKEND-PILOT-026: unpaid selected order cancellation

2026-12-07 UTC. Bounded T2 executor evidence, not release acceptance.
Current dirty pilot checkout based on e859e93e094a77a69ba95c912267b334c24cd63c.
No app source, client, or shared system was changed.

An authenticated synthetic provider accepted an invite and the synthetic
owner selected it. Before cancellation the real API read contracted. The
owner cancelled once (200), reopened the order and read cancelled. A later
sequential repeat returned 400; another fresh read confirmed the original
cancel reason and timestamp. The independent data query within the runner
confirmed one cancelled order, one cancellation audit and no transaction
ledger rows. No paid flow, provider payout, refund or external message
was exercised. Runner exit 0.

Disposable PostgreSQL 16.14 with the full current migration chain, local
test Redis and actual Express/Auth/Orders/Prisma. Verified the test marker
and database/listener identity before use. All listeners were loopback
inside a network namespace without an external route and were closed at
exit. Synthetic-only raw evidence: /tmp/neighborly-backend-api-026-2ucWMzUY.

Track separately: atomic lifecycle transitions under concurrency,
scheduled capacity after cancellation, paid cancellation policy, the open
quote-capacity decision, and independent acceptance. This check says
nothing about those cases. Lesson: verify cancellation state and audit
count directly, and keep the unpaid fixture distinct from refund tests.

SHA-256:
43fb85df123d3fc8c056489a69d9744f748a30700b908d04ea0d40487df205e2  routes/orders.ts
bc1220edac17d632fb4a9a98c20cc977d05f6d211b6b84d1cef9f9c12f97dbb1  routes/auth.ts
2547335227e95204a4e667607bf2746b5ed448d64dc33ff2607312b5ac9c10dd  lib/orderCapacity.ts
2e66cae2acbade2f8e6a102c05c6127f0149b2c4f41109a34e0e2263a716d6c8  lib/orderLifecycleNotifications.ts
d735a28e73f74f56a06400f5e32e84b9720db94fc7ec4f0b11a8e0bd59998dbb  prisma/schema.prisma
7fd2327a2d7fb56bf0f615c1e013404f7093847f24e664defab8a99e04048baf  /tmp/neighborly-backend-api-026-2ucWMzUY/check.mjs
719482ba08f1ea8493f8a07feb2c75b33b6aa1a9073caf2c7a1a59a2818fcc8d  /tmp/neighborly-backend-api-026-2ucWMzUY/run.sh
