# BACKEND-PILOT-031: exact-candidate independent QA handoff

Status: BLOCKED_PARTIAL. Static readiness preparation only. No reviewer was
assigned or represented as having approved. The pilot is the existing
customer/provider offer-selection journey in Product Mandate C. This is not
the full product, a release, or an authorization to change frontend,
protected modules, roles, paid behavior or scheduled quote policy.

## Candidate and provenance

Checked 2026-12-07 11:24 UTC on branch release/staging-20261130, base
e859e93e094a77a69ba95c912267b334c24cd63c plus inherited dirty inputs.
The ordered manifest of routes/lib TypeScript, backend Vitest config, Prisma
schema and lockfile is byte-identical to the 028 post-run manifest:
efb350d70a5822006854039652de9a5feffe0eaa2a69af9ec637fcb6154df01a.
Migration source manifest:
6af95537f5f7903c632f2528307b279efda17d92933b81629a1bd165c6eb1166.
Both are in /tmp/neighborly-qa-handoff-031-eQ6GIYug. These are backend scope
manifests, not an assertion that all build inputs or client files were tested.
Verify before and after future executions, and hash consumed client and runner
inputs separately. Do not use HEAD by itself.

The 028 implementation is limited to the unpaid order cancellation expected
state and owner condition plus its focused regression. It must not audit,
mutate the contract or release capacity on an expected-state conflict. Its
positive test preserves normal capacity release. Paid cancellation behavior
is unchanged and unverified by this slice. If revision is required, unwind
only those two 028 hunks against the recorded before files, preserving
inherited dirty work and protected paths. No code changed in this handoff.

## Evidence and next independent checks

| Gate | Evidence and limitations | Next check and artifact |
| --- | --- | --- |
| T1 | [028](BACKEND-PILOT-028-2026-12-07.md): 594 backend tests passed, 2 DB-opt-in skipped; typecheck/lint exit 0. Conflict test mocks the persistence result. | Independently confirm manifest and run the pinned backend Vitest command from 028 in isolation; retain exit codes and opt-in accounting. Reuse unless candidate changes. |
| T2 | [029](BACKEND-PILOT-029-2026-12-07.md) real HTTP/Prisma and [027](BACKEND-PILOT-027-2026-12-07.md) bounded slot release; 028 replays applicable positive cases. | Review conditional write and transaction boundary; use synthetic existing contract/audit fixtures and verify separate persisted reads. Verify current quote journey only for the approved product scope. Record migrations, identity, and row assertions. |
| T3 | [023](BACKEND-PILOT-023-2026-12-07.md) was actual Flutter HTTP but predates the current order route and is not visual. [024](BACKEND-PILOT-024-2026-12-07.md) harness exhausted three attempts. | Distinct reviewed harness or approved existing client replay: provider responds, owner selects, fresh read; empty/loading/session/error states; screenshot plus trace. Separate identities and switch the singleton token before sequential personas. Do not rerun the exhausted harness or claim native coverage without a native run. |
| T4 | Executor evidence alone; prior peer sections predate the current candidate. | Independent defensive review of route entry scopes, transactional rollback, and data minimization; reuse standard synthetic allow/deny assertions only. Record reviewer identity, exact reviewed hashes and outcome; never assemble an exploit. |
| T5 | [025](BACKEND-PILOT-025-2026-12-07.md) NATS-down warm smoke predates the current order hash. [030](BACKEND-PILOT-030-2026-12-07.md) proves same-process readiness during initial PostgreSQL startup in its own bounded scope. | Independent bounded synthetic rerun for relevant changed routes under predeclared deadlines/concurrency; retain latency/resource output and persistent outcomes. Do not promote a smoke to broad capacity or promise notification delivery. |

Keep all runners on verified private loopback with disposable databases and
separate listener/process/fixture identities, no secrets, no production,
no shared environment, no real accounts, no paid side effects. Gateway and
the Five-Test Gate remain controlling.

Capacity behavior for an accepted fixed-time quote is still undecided; see
[017](BACKEND-PILOT-017-2026-12-06.md). Reviewers can take the above bounded
checks without that policy decision, but cannot sign overall pilot acceptance
while capacity, visual proof and distinct reviewers are outstanding.

Lesson: classify evidence by consumed source, not by unchanged Git HEAD or
similarity of routes. A later cancellation-only edit still changes the tested
order module's fingerprint; older positive client traces become historical.
