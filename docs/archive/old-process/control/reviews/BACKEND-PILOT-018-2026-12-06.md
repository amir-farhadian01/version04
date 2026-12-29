# BACKEND-PILOT-018: scheduled capacity query-plan comparison

2026-12-06 Toronto / 2026-12-07 UTC. Executor evidence; not independent T5
acceptance. Same checkout, HEAD and relevant SHA-256 inputs as 017 (orders,
orchestrator and Prisma schema). No application, migration or protected
changes. Existing T5 application latency threshold in docs/TESTING.md is
not applicable to this isolated SQL experiment.

**Method.** Fresh PostgreSQL 16.14 disposable cluster on loopback in a
network namespace with no external route. Verified listener PID and DB
identity before writes. Replayed the checked-in migration tree on the
disposable database, then used an exact-shape temporary Order clone with its
existing indexes and 120,000 deterministic synthetic rows. Provider skew
included one concentrated provider and a sparser one. No application traffic,
real data or external services. Compared the two current capacity predicates
with and without a non-unique B-tree on (matchedProviderId, scheduledAt).
Predeclared cutoff: unchanged outcomes, naturally chosen candidate index in
all four cases, at least 10x fewer local query buffers per case. One warmup
and three measured repeats per arm. Cap: 120k rows and 12 seconds per
statement. Executed psql with ON_ERROR_STOP and EXPLAIN (ANALYZE, BUFFERS,
TIMING OFF); exited 0 and verified shutdown/no listener.

| Case | Results unchanged | Baseline buffers | Candidate buffers |
| --- | ---: | ---: | ---: |
| Concentrated provider, daily count | 175 rows counted | 5,000 | 179 |
| Concentrated provider, minute miss | 0 | 5,000 | 3 |
| Sparser provider, daily count | 2 rows counted | 5,000 | 5 |
| Sparser provider, minute miss | 0 | 5,000 | 3 |

All 12 measured baseline plans scanned the table; all 12 candidate plans
used the proposed index. Candidate size 4,161,536 bytes. SQL execution
ranges: 20.473–22.781 ms baseline and 0.009–0.082 ms candidate. Temporary
buffer behavior and warmed micro-measurements are not application latency
or storage predictions. The experiment did not measure actual ORM plans,
a positive minute hit, concurrent lock wait or index write cost.

Raw fixture and results: WSL disposable experiment
/tmp/neighborly-query-plan-018-NAADLRrL, files run.sh, plan.sql, sample.sql
and plans.txt (SHA-256 1acc52bc4fddbc3fd932f2394698cdd4f4fb0f204da129411608bed2155fe2b3).

**Disposition.** Bounded cutoff passed. Recommend scoped schema/migration
review, with actual ORM plan, minute hit and lock-wait/write-cost follow-up;
do not introduce a checked-in index without a reviewed migration plan.
Maintain 017's open quote-capacity decision, CRM replay, dependency-down,
client and independent QA gates. Lesson: preserve skew and include misses
under the lock; a tiny fixture or an application-wide p95 cannot isolate the
cost of a provider/day predicate.
