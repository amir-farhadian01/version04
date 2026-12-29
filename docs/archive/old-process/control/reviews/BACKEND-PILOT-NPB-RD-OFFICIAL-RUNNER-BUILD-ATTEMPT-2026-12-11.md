# NPB-RD-001 — official runner build attempt

**Verdict:** `BLOCKED BEFORE DISPOSABLE RESOURCE CREATION`  
**Owners:** Backend Contracts + ReleaseGuard  
**Scope:** Dec. 11 14:21 Toronto owner authority: obtain the missing official
Node base and only lockfile dependencies for one disposable, synthetic,
no-payment test. This is not a release, AA2, or deployed-schema result.

## What actually ran

The exact official base was acquired once:
`node:22.14.0-alpine@sha256:9bef0ef1e268f60627da9ba7d7605e8831d5b56ad07487d24d1aa386336d1944`.

A fresh, non-worktree build context was made at
`/tmp/neighborly-npb-rd-build-DJpsuU` from current backend/runtime paths only
(`package*.json`, root TypeScript/Vitest files, `server.ts`, `routes/`,
`lib/`, `prisma/`, `config/`, `test-helpers/`) plus the already-pinned scratch
harness. It excluded Git metadata, all node_modules, environment files,
credentials, uploads, private uploads, backups, logs, docs review/memory
areas, and frontend sources. Its sorted path+content aggregate is
`b2ff519342cd7ba2e2aa3733c7610daaf48b729c87014411cd814e8eb5f857ef`; it
contains exactly 70 current `migration.sql` files. This is a clean disposable
basis only; it makes no deployed, accepted, or rollback schema claim and does
not collapse the historic 68-member record into the 70-member set.

The temporary Dockerfile (`019feef32007dabe41e97095e2e525c468fcfce648b26421bba2d80e7b04cd31`)
uses the exact Node digest, runs `npm ci --ignore-scripts` once with
`--fetch-retries=0 --fetch-timeout=30000 --registry=https://registry.npmjs.org`,
then rebuilds bcrypt and generates Prisma. `docker build` was run once with a
600-second outer bound, image tag `neighborly-npb-rd-runner:npb-rd-20261211-1421`
and label `neighborly.npb-rd=npb-rd-20261211-1421`. Its `npm ci` layer stopped
emitting progress and produced no final image; the one build was terminated
after bounded observation rather than retried.

## Gate result and non-actions

No final runner image exists. No labeled container, network, or volume exists;
therefore no internal topology/no-egress proof, database marker, synthetic
secret identity, migration, application start, Redis outage, reservation test,
or teardown ran. Existing `version04` and `neighborly_staging` resources were
not named or contacted. No checkout file was edited and no registry upload,
push, deployment, Stripe, or external test target was used.

**One next requisite:** make the single bounded npm acquisition observable and
successfully complete for this exact context (or supply its exact failure
evidence); only then can the immutable runner digest be inspected and the
separate actual-isolation gate be evaluated before the already-authorized one
test. Do not infer runtime isolation from this static/context evidence.
