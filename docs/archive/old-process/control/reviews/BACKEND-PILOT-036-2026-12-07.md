# BACKEND-PILOT-036: fixed-time quote and walk-in share the last daily place

2026-12-07 UTC. Bounded executor T2/T5, exact 034 backend input manifest.
One concurrent pair of ordinary authorized operations, with separate
synthetic customers and separate packages owned by the same provider.
Expected one confirmed order, typed capacity refusal on the other and
exactly one confirmation audit/event. Observed quote selected (200),
walk-in refused (409 CAPACITY_EXCEEDED). Real Prisma read found one
contracted order, the matched attempt, one selection job and one audit;
the isolated publish stub observed one confirmation. Does not prove the
walk-in-winning arrival order, direct vs quote, or real event delivery.

Actual order router, middleware, PostgreSQL and Redis; test doubles only
at token-blacklist and event publication boundaries. Private loopback,
fixture identity verified before data changes. Scratch runners exited and
closed both listeners. Initial fixture run rejected non-UUID catalog
and package IDs at walk-in validation; corrected fixture returned the
expected result, exit 0. No app code, policy or frontend changes.

Lesson: size fixtures to the real route's identifier schema before
interpreting a non-capacity refusal as a capacity result.

Base: e859e93e094a77a69ba95c912267b334c24cd63c

Evidence SHA-256:

```text
2168c9e0e679bdf5818ebd85f0d997ce5d0419b98756287c5e47683d69608e9a  /tmp/neighborly-fixed-quotes-034-GVMfpGci/after
f6dd67a004a90bc928e74a29813ce8e8683a7a8a0a2c3a2bc4ce4d2e1dc99f2a  /tmp/neighborly-mixed-quote-036b-ooQt4zWT/run.sh
875c1c69f9b209af47667bebb115a3565fd4851905ab227a1fe000e55e1abc5b  /tmp/neighborly-mixed-quote-036b-ooQt4zWT/mixed-quote.test.ts
d01291e2347c6ac4bc738dd67337693932d3e61d7a3c2bbb7213778064f2566b  /tmp/neighborly-mixed-quote-036b-ooQt4zWT/result.log
```
