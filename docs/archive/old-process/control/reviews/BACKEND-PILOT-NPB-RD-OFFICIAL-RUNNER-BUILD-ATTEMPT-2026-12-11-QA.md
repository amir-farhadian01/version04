# NPB-RD-001 official runner build attempt — independent QA

**Verdict:** `BLOCKED` — no disposable booking environment or test may start.

**Reviewer:** QA Acceptance, independent of Backend Contracts + ReleaseGuard.
**Scope:** evidence, temporary build-context hashes, Docker resource labels and
image identity only. QA did not build, pull, run a container, migrate, start an
application, read a secret, stop Redis, or rerun the booking test.

## Evidence independently checked

| Item | Result |
| --- | --- |
| Executor evidence | `BACKEND-PILOT-NPB-RD-OFFICIAL-RUNNER-BUILD-ATTEMPT-2026-12-11.md` SHA-256 `e5223b8d4a94d119ccea78b4c481ad1acd1bc0cfe06730c9af70af11ff59a8e7` |
| Exact base acquired | local `node:22.14.0-alpine` reports `node@sha256:9bef0ef1e268f60627da9ba7d7605e8831d5b56ad07487d24d1aa386336d1944` |
| Temporary Dockerfile | SHA-256 `019feef32007dabe41e97095e2e525c468fcfce648b26421bba2d80e7b04cd31`; it pins that digest and uses `npm ci --ignore-scripts` |
| Current migration basis | exactly 70 `migration.sql` files in `/tmp/neighborly-npb-rd-build-DJpsuU/app/prisma/migrations`; this is clean-disposable input only, not deployed/released/rollback compatibility |
| Final runner image | `docker image inspect neighborly-npb-rd-runner:npb-rd-20261211-1421` returns no such image |
| Owned resources | label filters for `neighborly.npb-rd=npb-rd-20261211-1421` return zero containers, networks and volumes |

The temporary Dockerfile exposes no host port or runtime configuration by
itself. Since it produced no image and no labeled runtime resources exist,
there is no actual topology/no-egress proof, database marker, synthetic
identity, migration application, Redis interruption, booking result, bilateral
reopen, durability assertion or owned-resource teardown to accept.

## Provenance discrepancy

The executor report claims build-context aggregate
`b2ff519342cd7ba2e2aa3733c7610daaf48b729c87014411cd814e8eb5f857ef`, but QA's
fresh sorted-relative-path plus SHA-256 recomputation over the current regular
files in the preserved temporary context yields
`25d9672245228be4273d0571c1a565e2ac391af490aac47d67c35bf19866d81b`. The report
does not pin the original aggregate manifest or command output needed to
explain this difference. Therefore the cited context aggregate is
`UNVERIFIED`; do not use it as immutable-runner provenance. This does not
create a second build or authorize a retry.

## Required disposition

`DPF-REV/schema`, `TARGET/DB/NET/PORT`, `FIXTURE/SECRETS`, and the one-test
result remain `BLOCKED/NOT RUN`. The exact next requisite is a successful,
observable completion of the already-bounded acquisition/build with a pinned
build-context manifest so a final runner digest can be reviewed; only then can
a separate fresh isolation preflight decide whether the single owner-authorized
booking run is safe. No release, AA2, or schema-acceptance conclusion follows.
