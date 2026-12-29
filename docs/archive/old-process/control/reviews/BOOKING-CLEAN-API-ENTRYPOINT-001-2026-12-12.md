# BOOKING-CLEAN-API-ENTRYPOINT-001 — 2026-12-12 UTC

Status: CLEAN_OFFLINE_REBUILD_AND_BOUNDED_REGULAR_ENTRYPOINT_PASS / NOT_MERGED / NOT_RELEASE_READY.

Backend Contracts assembled a fresh offline lockfile install (849 packages), generated Prisma Client 5.22, passed full API typecheck and native bcrypt load. Source and 69 ordered SQL migrations match the reproducible booking candidate; 86 migration-related file entries are not 86 migrations. Clean generated client footprint differs from historical installed output; prior capacity/refusal tests are not re-labelled for this installed runtime. Durable offline evidence is beside the source archive under offline-build-evidence-Ujm2MM; its SHA256SUMS digest is 167c293304c1a0b8c7621727ec9ba79bd7868651a4f4877ebf020862a8cbe04c.

One normal unpaid booking through regular server.ts independently passed on the clean install. Temporary app and media DBs had distinct identities in one disposable PostgreSQL and an isolated namespace with only loopback/no external route. Readiness 200 with PostgreSQL, Redis and storage up and optional NATS unavailable (degraded). Fresh customer and provider logins reopened the same booking; SQL one job, one match, one selection audit, zero formal contracts or payments/ledger. QA independently rehashed all 35,108 dependencies and all 13 generated files after the run. Clean disposal verified. No Stripe, outage, live, other scenarios, merge, push, deployment or rollback assertion.

Evidence SHA-256:
- Result: 5a7899ab52d407d8e13b5d4fb5fe6bbde390c754560506eb27d5d9268e1d40ec
- SQL: 34fd02fdbae9fed64ac3709aef8356ac662f44e42e8a3f1ee1fd8ae297ba8407
- HTTP: 75b70af87a3a08ae4cdee0230e0123ffb637b478e030cd86da3f20ccd414e5ba
- Runner: f889c10b6d76e66996ce5203a568d8fef740363eff510bf9913c2b6322fd95c0
- Migration-name inventory: c09147bd6054861db09a5b4b0c43c4cf6eb3a8579aa481ca4d0822ea3856c54d
