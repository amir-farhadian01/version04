# BOOKING-CLEAN-API-LAST-DAILY-001 — 2026-12-12 UTC

**INDEPENDENT_BOUNDED_T2_PASS / NOT_MERGED.** One run, 10:17 UTC. Backend specialist executed the regular API with synthetic fixtures; separate QA read original evidence without rerun.

One booking already existed against a daily cap of two. SQL verified both later times, two hours apart on the same Toronto day, were vacant. Two legitimate client requests overlapped in flight: one returned 200 with a booking; the other returned typed 409 CAPACITY_EXCEEDED. Fresh customer and provider reads agreed on the winning job; the other customer reopened the same matching order at the original time, with both accepted offers and no job. Final SQL had two jobs and selection audits total, no loser job/selection, formal contracts, payment or ledger rows. The SQL vacancy check distinguishes this from a same-minute conflict.

Source, runtime dependency tree and generated Prisma pre/post inputs matched; CLI and database matched the same 69 ordered migrations. Distinct scratch application/media DBs, loopback-only/no external routes, healthy required dependencies (optional NATS absent), wrapper/runner/postcheck all 0 and no remaining listeners. Client-side overlap is not proof of database transaction overlap. No mixed writer, UI, security exclusion, load or release proof. No product changes, push or deployment.

Evidence SHA-256: result 4f4d23627f46883c40ba47075ad44526776f405e62ec5e65ab14f191d1e541d0; HTTP 387b6a3d7a809f28262110b46b0acf071ce2adf179b228b718099c14494f41af; SQL preflight db1fd43499e670540c348b4fe5f6ae1d765f890bdf6c832d47c00bae79a632cf; SQL final 3890f1f292a82c8ab7042c2d2f31d43c70d8866aba6a06f0500b05c93ca5ef30; runner a18855ac85fda0bcfe12ffc4cb33bcb54a6024e1779b8d6e23ace25fb45fa3df.
