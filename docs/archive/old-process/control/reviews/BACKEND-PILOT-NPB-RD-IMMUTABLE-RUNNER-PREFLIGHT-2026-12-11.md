# NPB-RD-001 — immutable runner preflight

**Verdict:** `BLOCKED BEFORE RESOURCE CREATION`  
**Lane:** AB · **Executor:** Backend Contracts/APIShield + ReleaseGuard  
**Authority:** Amir's Dec. 11 10:57 Toronto local-only authority permits one
synthetic no-payment run only after every isolation and provenance gate is
positive. It does not permit a substitute runtime, network, pull, install,
shared stack, checkout edit, or retry.

## Scope and non-actions

This is a fresh, read-only recheck of the recoverable scratch candidate and
the local Docker cache. No Docker resource, image build, pull, container,
network, volume, database, Redis instance, migration, application process,
secret source, fixture, booking, Redis interruption, or test was created or
run. The existing `version04` and `neighborly_staging` stacks were not used.
No `neighborly.npb-rd` labeled resource exists.

## Reverified candidate identity

Candidate: `/tmp/neighborly-npb-rd-candidate-c49wlm/`.

- Candidate aggregate recomputation over sorted relative regular-file paths
  and SHA-256 values: `aaed68481502343b416977485f3bab7d1efa0053af9d318a66efca8c0eb4236a`.
- Candidate executor evidence remains
  `8919343f2afaa062cb16f84b5fcd6f29f8e3c049f0e915b6a70d154a15f97018`.
- The five pinned candidate artifacts match their recorded hashes.
- `sha256sum -c` accepted all 15 selected source/generated inputs and all 70
  ordered migration files. Every selected source input still matches the
  corresponding current local path; both current checkout and candidate list
  contain 70 `migration.sql` files.

This proves source-copy integrity only. Per the owner direction, 70 is a clean
disposable migration basis, not a released or rollback schema claim.

## Immutable-runner gate

Read-only Docker metadata shows cached PostgreSQL and Redis images at the
already-pinned digests, but no attributable current runner exists:

| Requirement | Fresh evidence | Result |
| --- | --- | --- |
| Node base compatible with current runner provenance | Local cache has `node:20-alpine@sha256:fb4cd12c85ee03686f6af5362a0b0d56d50c58a04632e6c0fb8363f609372293`; no Node 22 image is cached. The current Dockerfile pins Node 22.14.0 Alpine. | `BLOCKED` — Node 20 cannot be substituted. |
| Complete frozen runtime | The candidate has 90 regular files: selected inputs, 70 migrations, and only selected Prisma generated-client files. It does not contain the complete source/dependency/generated-client closure needed to embed and execute the harness. | `BLOCKED`. |
| Current-runner/harness provenance | The sole historical backend test image is `neighborly-backend-test-web-app@sha256:45a9d39e1e18d3536eed293e6b3572b976aa18e9f639abf6aec8ee7d1f7a3b56`, labeled for a prior Compose project and configured to run `npx prisma@5.22.0 migrate deploy && npx tsx server.ts`; it is neither attributable to the reverified candidate nor known to embed the NPB-RD harness. | `BLOCKED` — also unsuitable under no-install/no-network constraints. |
| 70-migration disposable basis | All 70 copied migration bytes verify and owner scope limits them to a fresh disposable empty PostgreSQL. No database was created, so application/migration runtime compatibility remains unverified. | `UNVERIFIED` until a valid runner exists. |

## Disposition

`DPF-REV/schema` is negative before any topology can be created. Therefore
`TARGET`, `DB`, `NET`, `PORT`, `FIXTURE`, and `SECRETS` were not advanced; it
would be unsafe to create resources merely to inspect them. Independent QA's
candidate review hash
`0a53a02bc8c47d64d2b106a07f3176acf6a22a6b7d78bf0d29d6e4fe41b22201`
remains static evidence, not runtime authorization.

**Exact remaining blocker:** provide a locally available, digest-pinned Node
22-compatible immutable runner that embeds the complete, rehashed current
source/dependency/generated-client closure, all 70 migrations, and the exact
scratch harness—plus the already-required synthetic ephemeral secret/fixture
identity. A fresh preflight can then create only uniquely labeled internal
resources and verify the actual topology and database marker before the one
authorized run. No release or AA2 conclusion follows.
