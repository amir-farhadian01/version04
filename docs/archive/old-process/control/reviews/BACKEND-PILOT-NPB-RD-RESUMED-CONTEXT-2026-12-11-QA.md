# NPB-RD-001 — resumed context independent QA

**Verdict:** `BLOCKED` — scoped T2 was not run.  
**Reviewer:** independent QA Acceptance (separate from Backend Contracts and ReleaseGuard).  
**Scope:** evidence-only acceptance of the resumed scratch context, one runner-build receipt, and final owned-resource state. No build, pull, container start, migration, application/harness execution, Redis interruption, booking attempt, secret read, or runtime rerun was performed by QA.

## Independently checked evidence

| Check | Independent result |
| --- | --- |
| Executor record | `BACKEND-PILOT-NPB-RD-RESUMED-CONTEXT-2026-12-11.md` SHA-256 is `25a51f6714b908672ec96f463845f4f339d53c0159e13ec534f2afcf78d7a4ec` — matched. |
| Final frozen context | In `/tmp/neighborly-npb-rd-context-Tv1zGJ`, both saved manifests pass `sha256sum -c`, each reports aggregate `898337da5b1faa8948d91b55cb5f1f7fa5003a2548d2b602f0de0765ca7b30c5`, and the copied tree contains exactly 70 `migration.sql` files. The Dockerfile SHA-256 is `65e373ebb383733da7a83d1e29febc854542935068df87f8f63903c643ad66eb`; Compose protocol SHA-256 is `b71418619f34ce26369c643e4604898547512223d506fadde102759ebfa92b9f`. This is only a clean disposable basis, never release/rollback schema proof. |
| One build receipt | `/tmp/neighborly-npb-rd-build-20261211-1444.log` hashes to `12a54840077fd26df2972747fc303ab1db58db4ab7e6bce6a9053ec07b1a2808`. Its plain log records `npm ci --ignore-scripts` completion (`849` packages) and Prisma Client `5.22.0` generation. |
| Immutable image identity | Read-only `docker image inspect` returns `sha256:9263bddd67b9dcddeb9f6e60e88589f977f503f75d35ed0a00d71a9d3afba492`, labeled `neighborly.npb-rd=npb-rd-20261211-1444` and with the final context aggregate above. |
| Final owned-runtime state | Fresh label filters return `0` containers, `0` networks, and `0` volumes for `neighborly.npb-rd=npb-rd-20261211-1444`. No NPB-RD resource remains for QA to start or inspect. |

## Acceptance boundary

The surviving records establish a reproducible final context and a locally built, labeled runner. They do **not** establish a completed T2. The executor record says the owned topology was torn down before runner start, and therefore reports: zero migrations, zero application/harness starts, zero Redis interruptions, and zero booking runs. There is consequently no durable selection/job/audit count, bilateral authorized reopen, or post-run teardown result to accept.

The report contains both an intermediate marker-invalidated topology stop and a later statement that ReleaseGuard marked topology/DB preflight PASS after teardown. Since the topology has been removed, QA can independently verify only the final `0/0/0` resource state, not reconstruct the vanished network/DB marker. This inconsistency cannot turn an unrun harness into a PASS and is not a reason to recreate it.

## Disposition

`DPF-REV` (final runner/context) is evidenced; final owned cleanup is evidenced. `DPF-TARGET/DB/NET/PORT` are historical executor claims only after teardown, and migration/test outcome, Redis-loss behavior, durable single-selection/job/audit assertion, and bilateral reopen are **NOT RUN (0)**. The scoped T2 verdict is therefore **`BLOCKED`**.

No release, AA2 closure, schema-release/rollback conclusion, commit, push, deployment, or rerun follows. Any later execution requires fresh owner authority to create a new disposable topology; it must not be inferred from this QA review.

## Commands used by QA

`sha256sum`; `sha256sum -c` against the two saved manifests; read-only `find` migration count; read-only log inspection; `docker image inspect`; and label-filtered read-only Docker list commands. Docker events returned no retained matching output in the checked time range; no conclusion was drawn from that absence.
