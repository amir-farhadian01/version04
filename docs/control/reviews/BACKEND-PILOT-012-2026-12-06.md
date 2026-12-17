# BACKEND-PILOT-012: one committed provider reply per invitation

2026-12-06. IMPLEMENTED_PENDING_QA; bounded executor evidence, not backend
acceptance. Existing APIShield role and Neighborly Quality skill. Mandate
Section C, Gateway standards/ENVIRONMENTS and Five-Test Gate apply. Exact base
e859e93e094a77a69ba95c912267b334c24cd63c with inherited dirty files:

- routes/orders.ts: SHA-256 f59f95f35397276dc63c5b74fa251008508a02c17f5a84c3710331ae45454371
- routes/__tests__/orders.authorization.integration.test.ts: SHA-256 83a0e4ca1c49fb7e77a93b3037935ee239a4fd239a683434cf065d200fc91e40

In the existing provider reply handler, use a conditional write on that
provider's still-invited, unexpired attempt and a matching order, with its
audit in the same transaction. A second in-flight writer gets 409 without its
audit or publish. Publish and existing decline cleanup run only after the
commit. A later replay with no active invite keeps the existing 404.
No role or matching policy change. No edit to protected files, app, or live.

- T1: typecheck, whitespace check and backend suite passed (593 tests
  passed, two opt-in PostgreSQL tests skipped in that suite and run separately).
- T2/T5 bounded: isolated PostgreSQL 16.14 and Redis with loopback 25690/26490
  and no external route; image binaries reused locally, synthetic fixture
  identity confirmed before schema setup, nonessential external outputs
  stubbed. Six tests passed: the provider's two normal simultaneous replies
  returned 200 and 409, with one saved status, one audit and one mocked
  event; a replay returned 404. Selection, direct capacity and persisted
  owner/provider reads reran. Services stopped. Evidence: /tmp/neighborly-invite-012-Z8lPzvQL.
- T3, wider T4/T5 and independent Gateway peer acceptance are still open.
  This does not serialize all competing lifecycle writers: the protected
  expiry helper and workspace actions were not changed.

Capacity follow-up: scheduled customer selection and walk-in currently write
contracted orders with provider and timestamps, which the durable direct
booking query counts, but neither takes that lock. Walk-in already performs a
capacity precheck; scheduled selection's preexisting product contract does
not specify what happens when quote-first capacity is full. Map the active
pilot writers and existing owner-approved rules before standardizing writes
or changing product behavior.

Skill lesson: assert the replay while the pass-through spy is still active;
restoring a spy on a Prisma proxy can remove the delegate method in the
fixture process. Affected one test run only; a fresh isolated rerun passed.
No Git publication or production change.
