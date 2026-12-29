# BACKEND-PILOT-008: same-slot direct auto-match

Status: BOUNDED BACKEND PASS, not release acceptance. Product outcome: one
durable local booking for the last slot; the other customer has a saved
unmatched order and an honest capacity result. Accountable seat APIShield;
Dot execution, separate API/data and consumer/product static reviewers. Read
Product Mandate, AGENTS, Gateway standards/environment/roles, previous task
evidence and Five-Test Gate. Loaded neighborly-quality and
neighborly-multi-agent. Owner exceptions covered only the approved booking
and receipt change in the two application files, synthetic testing only.

- Baseline e859e93e094a77a69ba95c912267b334c24cd63c, dirty inherited changes.
- lib/matching/orchestrator.ts SHA-256 2f6f3fdc7b47186a5ba04079ccf4e1a7002d16084887a64a738adffdaac82eb2.
- routes/orders.ts SHA-256 505fa723500ab110f1aa2d97575f06444a9227f04831fd4f1a4c87a50a2ac6b1.
- T1: typecheck, diff whitespace and 53 focused Vitest checks PASS. Mocked
  routes and eligibility checks are not real DB evidence.
  Full backend Vitest configuration replay with separate envDir, filesystem
  guard, clean environment and no-egress network: 59 files / 592 tests PASS,
  with the two opt-in PostgreSQL cases skipped here and passed separately
  below. Runner: full.sh / full.config.mjs in the same sandbox.
- T2: disposable Express/Prisma, PostgreSQL 16.14 127.0.0.1:55686 and Redis
  7.4.2 127.0.0.1:56486, new no-egress WSL namespace without network route, no
  project dotenv, nonce-named test database and synthetic identities only.
  Ports checked on Windows, WSL and in the namespace. Baseline schema and
  existing additive migration applied only there; service identity checked.
  Two fresh quote/selection lifecycles and one concurrent direct path: 3/3.
  Two prechecks found one candidate; winner 200 and exactly one durable
  matched row and success audit. Loser 409 CAPACITY_EXCEEDED, saved order
  remained submitted; detail, status payload and replay kept the same result.
  No loser confirmation events or attempt. Bus and token blacklist were
  stubbed; genuine notification transport was not tested. Raw Redis slot
  key count one; legacy app slot listing still returned zero.
- An earlier run of the full receipt probe correctly rejected a mistaken
  top-level assertion on the status endpoint; the endpoint contract is
  data.lastSubmitMatchOutcome. Fixture alone was corrected and replayed on a
  new database. Executor runtime evidence; separate review was static.
  Files: /tmp/neighborly-last-slot-008d-wnduopen/run.sh, last-slot.test.ts, tests.log, result.json.
  Both test services stopped and no listeners remained.
- T3: not run; no frontend changes. Web currently treats a saved-order 409
  as success; Flutter submit screen wiring also remains pending.
- T4: existing focused order authorization regressions PASS, not release-wide
  approval. CRM role and customer-to-workspace privacy boundaries need their
  own authorized remediation and evidence; closed only by independent QA.
- T5: bounded two-request same-slot correctness PASS. Wider load/latency,
  provider timezone and DST, legacy Redis and other booking writers
  (walk-in, manual, quote or reschedule as applicable) are not accepted.
  Review notes: provider-wide lock is consistent across workers but legacy
  daily windows can differ; order capacity lacks a composite index; separate
  paths need the same invariant and timeouts/boundary checks.

No production/shared process, schema, deployment, frontend, commit or push.
Skill improvement: tests need explicit public contract assertions for the
error receipt, status envelope, replay and absence of loser effects, rather
than only counting successful rows.
