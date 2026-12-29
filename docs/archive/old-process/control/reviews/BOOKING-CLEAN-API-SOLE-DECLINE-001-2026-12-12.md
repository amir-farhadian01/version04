# BOOKING-CLEAN-API-SOLE-DECLINE-001 — 2026-12-12 UTC

**INDEPENDENT_BOUNDED_T2_PASS / OPEN_WINDOW_ONLY / NOT_MERGED.** One clean regular API run at 14:17 UTC, followed by separate read-only QA.

Ordinary submission invited exactly one eligible synthetic provider, with one live attempt persisted before response. Authenticated provider decline returned 200. Fresh owner detail, status and candidates agreed on the original matching order, unchanged positive window/deadline, no accepted candidates/provider/job/payment, autoMatchExhausted=false and no initial no-eligible receipt. SQL confirmed one declined attempt and corresponding actor/attempt audit; no replacement, selection, booking, formal contract or payment. Capturing the fresh deadline and initial submit outcome separately prevents conflation with expiry or no provider at submission.

Exact source/dependencies, generated Prisma, harness and symlink manifests validated pre/post. CLI and ordered database ledger matched the 69 SQL migrations. Named disposable main/media, loopback namespace without external routes; healthy required dependencies, optional NATS degraded. Runner, postcheck and wrapper exited 0, with listener cleanup. Not a test after the window expires, an endorsement of waiting policy, UI verification or release sign-off. No product edits, push or deployment.

Evidence SHA-256: result a331f6587e7624d04538216ba44766abc9af232c0a9159628454f9a06da69c46; HTTP d2012fc3a64cc7dd6c274c7bb35fd0a4ea20949b3e74bd0e0694b9c74e60af42; SQL b098b63e5a86b49d9b1e2f0c7cd5e12879f016f4aaf08937bb60e3f922a9d84a; runner 2ca03fce7eabb66b8d733bc68deb3a2a748575109b8ad357584c74bfd287459b.
