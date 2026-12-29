# BACKEND-PILOT-038: scheduled direct and fixed quote share capacity

2026-12-07 UTC. Bounded executor T2/T5 evidence, not release acceptance.
Read-only application candidate; no protected, frontend or runtime edits.
Base e859e93e094a77a69ba95c912267b334c24cd63c with inherited dirty changes.
The full 034 input manifest and the direct writer fingerprints matched before
and after the run.

Two ordinary authorized HTTP booking paths against real Express, Prisma,
PostgreSQL and Redis with isolated synthetic fixtures and one provider/day
at capacity one. Both requests targeted the same minute through separate
packages and separate customers. No application capacity logic was mocked.

- Parallel: fixed quote 200, scheduled direct submit 409 CAPACITY_EXCEEDED.
  Only the quote was confirmed.
- Direct first, then quote: direct 200 auto_matched, quote 409
  CAPACITY_EXCEEDED. The rejected quote remained matching and its offer
  accepted, with no quote job. In both cases, one durable confirmation,
  one success audit and one observed primary confirmation publication call.
- 2/2, exit 0. Scratch DB identity was checked before migrating; private
  Redis and PostgreSQL stopped with no remaining test listeners. No egress,
  production/shared state, deployment, commit or push.

This is not proof of the opposite *parallel* winner, of delivery by real
notification transport (publisher observed through a stub), of the direct
loser's reopen/retry receipt, or of wider load/clock behavior. Integrated
client 409 display and separate independent review still open. Lesson:
separate the sequential reverse-order check from the concurrent outcome.

Evidence SHA-256:

~~~text
56fc7c8fb1b803606395a42d6f817c1bf8cab2a5ec8fbe064bed8b0ca409c3f9  /tmp/neighborly-direct-quote-038-cQ5gKdXe/run.sh
4b4ee57c5ab9163f5b0046a799aa64104653bda2c9a0293358331760260d2238  /tmp/neighborly-direct-quote-038-cQ5gKdXe/mixed-quote.test.ts
722dd4e97a09ef4f0d5a18e9bf45e1ffc1713e3623ef25a5eb5b6f392b1b20ee  /tmp/neighborly-direct-quote-038-cQ5gKdXe/result.log
f118cdced02a82177807944ae2f8db99fcb85158004c2f14ba7c3a92db2f103e  /tmp/neighborly-direct-quote-038-cQ5gKdXe/result.json
6533cc441061a730e9eea4edde2562991be0f525c1fb81484eae6a92e91c96e1  /tmp/neighborly-direct-quote-038-cQ5gKdXe/direct-before.sha
2f6f3fdc7b47186a5ba04079ccf4e1a7002d16084887a64a738adffdaac82eb2  lib/matching/orchestrator.ts
2547335227e95204a4e667607bf2746b5ed448d64dc33ff2607312b5ac9c10dd  lib/orderCapacity.ts
~~~
