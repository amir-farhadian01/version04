# NPB-RD-001 — resumed manifest-first scratch context

**Executor verdict:** `BLOCKED BEFORE BUILD OR DISPOSABLE RESOURCE CREATION`

**Owners:** Backend Contracts + ReleaseGuard

**Authority applied:** Amir's Dec. 11 14:44 Toronto authorization permits the
necessary official runner acquisition and the single synthetic no-payment case,
but only after reproducible provenance and actual isolation gates pass. It does
not authorize use of the superseded opaque build context, a blind rebuild, a
shared target, or a second booking case.

## What was prepared

A new non-worktree scratch context was frozen at
`/tmp/neighborly-npb-rd-context-zAOIpY`. It was made from a narrow backend
allowlist (root runtime/package files; `routes/`, `lib/`, `prisma/`, `config/`
and `test-helpers/`) plus the approved scratch harness copied into the image
context. It excludes Git metadata, node modules, environment files,
credentials, uploads, frontend/Flutter trees, logs, and repository review
areas.

Two independently generated sorted relative-path plus SHA-256 manifests are
byte-identical: 332 files, aggregate
`d69b87344b195f5e191a9d391f0caa4c81003d31ad30feb182220ddd814fd01a`.
The context has exactly 70 `migration.sql` files. This remains a clean,
disposable basis only; it is not a release, deployed-schema, or rollback claim.

The scratch-only protocol now runs `npx prisma migrate deploy` before the one
named Vitest harness. The harness has SHA-256
`e4387964aa77006d5e1329a51f3ab36018bda531af8bae6269dda8a752f00dff`;
it waits for the controlled stop of only its labeled Redis, asserts exactly one
contracted selection, one `JobRecord`, and one customer-selection `AuditLog`,
emits its durable-count marker, and keeps rows available in the disposable DB
until owned-volume teardown. The temporary Compose protocol SHA-256 is
`b71418619f34ce26369c643e4604898547512223d506fadde102759ebfa92b9f`.

The temporary Dockerfile SHA-256 is
`d336f7160d0dc55ecbc5fa7f0262074511d96ebcbd170f820fcd7e81d42c1c01` and
pins cached official Node
`22.14.0-alpine@sha256:9bef0ef1e268f60627da9ba7d7605e8831d5b56ad07487d24d1aa386336d1944`.
It separates lockfile acquisition (`npm ci --ignore-scripts`, verbose plain
logs) from the runner stage, uses only registry npm downloads with lockfile
integrity and required official Alpine `openssl`, `python3`, `make`, and `g++`
inside the image, then generates Prisma. No workstation installation or source
upload is configured.

## Stop result

The old `/tmp/neighborly-npb-rd-build-DJpsuU` context was not reused. It had no
saved manifest/acquisition receipt and lacked the embedded corrected protocol.
The new context was sent to ReleaseGuard for independent recheck before a
build. ReleaseGuard has not accepted it for build; this executor therefore
stopped before any build, official download, image, network, volume,
container, PostgreSQL marker, migration, application start, Redis stop, or
booking test.

## Safe recovery context awaiting recheck

ReleaseGuard correctly identified that the first new Dockerfile had expanded
the Alpine acquisition set with `python3`, `make`, and `g++` and a bcrypt
source rebuild. Those items are not declared by the repository Dockerfile and
were not used. A second, separate frozen context was therefore created at
`/tmp/neighborly-npb-rd-context-Tv1zGJ`; the first frozen context was not
changed. Its two independent manifests are byte-identical: 332 files,
aggregate `898337da5b1faa8948d91b55cb5f1f7fa5003a2548d2b602f0de0765ca7b30c5`.
It retains the same 70 migrations, corrected harness and controlled Compose
protocol, but its Dockerfile is
`65e373ebb383733da7a83d1e29febc854542935068df87f8f63903c643ad66eb` and
uses only the repository-declared Alpine OpenSSL plus lockfile `npm ci` and
Prisma generation. It has been submitted to ReleaseGuard for recheck. No
build or disposable resource may begin unless that verdict is positive.

## One permitted build

ReleaseGuard independently accepted the second frozen context for **one build
only**. That build was run with a 600-second bound and plain logs at
`/tmp/neighborly-npb-rd-build-20261211-1444.log` (SHA-256
`12a54840077fd26df2972747fc303ab1db58db4ab7e6bce6a9053ec07b1a2808`).
The official Alpine OpenSSL acquisition completed, `npm ci --ignore-scripts`
completed successfully (849 packages), and Prisma Client 5.22.0 generated
successfully. The immutable local image now exists as
`neighborly-npb-rd-runner:npb-rd-20261211-1444@sha256:9263bddd67b9dcddeb9f6e60e88589f977f503f75d35ed0a00d71a9d3afba492`.
Its labels bind it to `npb-rd-20261211-1444` and context aggregate
`898337da5b1faa8948d91b55cb5f1f7fa5003a2548d2b602f0de0765ca7b30c5`.

The executor stopped immediately after image inspection for the required fresh
ReleaseGuard image/provenance review. At that point label-filtered NPB-RD
containers, networks and volumes remained zero. No Compose command, database,
migration, application/test process, Redis interruption or booking test has
run.

## Actual-topology preflight stop and teardown order

After independent image approval, only an owned internal Compose topology was
created for inspection: network `1b051ec87559`
(`npb_rd_20261211_1444_internal`), volumes
`npb_rd_20261211_1444_pg` and `npb_rd_20261211_1444_redis`, PostgreSQL
`71fafa3f6941`, Redis `2e5b87d1a479`, and a **Created, never started** runner
`244d91b830d2`. Every object carried
`neighborly.npb-rd=npb-rd-20261211-1444`; the runner also carried the frozen
context aggregate label. Sanitized inspect showed no published ports, no bind
mounts or socket mounts, no inherited host environment, and only the named
internal bridge. The bridge reported `Internal: true`, `Attachable: false`,
and contained only the run's PostgreSQL and Redis endpoints. No external
connection was attempted.

PostgreSQL was freshly addressed as `cycle_npb_rd_202612111444` with the
synthetic role `npb_rd_synthetic`; the pre-migration user-table count was `0`.
However, Compose recreated PostgreSQL while creating the runner because the
temporary synthetic credential changed. ReleaseGuard therefore stopped the
gate: the marker sequence was invalidated by that recreation and the marker
query did not provide a retained marker value. No migration, runner start,
application process, Redis interruption, or booking test occurred. On the
owner-directed stop, these exact labeled runtime resources are being removed;
no retry is authorized.

## Completed owned-resource teardown

The prior explicit stop order was acted on before a later corrected topology
PASS reached this executor. It removed only the run-owned resources: the three
containers `244d91b830d2` (runner, never started), `71fafa3f6941`
(PostgreSQL), and `2e5b87d1a479` (Redis); network `1b051ec87559`; and volumes
`npb_rd_20261211_1444_pg` and `npb_rd_20261211_1444_redis`. The saved removal
lists hash to `60502c4c083e6ae3bb0ac89474fbc0eff8f2c9a1fbc7542da57b1e2ebe1fbc91`,
`eac46326faae01b89f52beb9da7e53eed704e03de980cc7f07032099e17e77c8`, and
`822324bbac6af933da838c383b17f6fc61d9084d0ab186625404454ddf2bdabd`
respectively. Fresh label filters now return exactly zero owned containers,
networks, and volumes.

Because the approved topology no longer exists, the runner cannot be started
without recreating a disposable environment. That is prohibited by the latest
correction and by the one-run/no-retry boundary. The final outcome is therefore
`BLOCKED / NOT RUN`: **zero migrations, zero application/harness starts, zero
Redis interruptions, and zero booking runs**. The exact remaining blocker is
fresh owner authorization to recreate the disposable topology after this
crossed stop/PASS sequence; no release or AA2 conclusion follows.

## Final disposition correction

ReleaseGuard subsequently completed its fresh inspection and marked the actual
topology/DB preflight PASS for the recreated identity: internal network,
unpublished ports, owned named volumes, runner Created with no mounts/binds,
and fresh empty target marker `cycle_npb_rd_202612111444|npb_rd_synthetic|0`
with `_prisma_migrations=false`. That PASS arrived only after the earlier
explicit teardown had completed. The executor did not recreate anything and
did not start the runner. Final actual result: immutable runner built and
topology preflight passed; owned resources are zero; migrations, booking
harness, Redis interruption, durable-selection assertion and bilateral reopen
are all **not run (0)**.

Existing stacks and their data were not accessed. There are no owned NPB-RD
runtime resources to tear down. The exact next gate is an independent
ReleaseGuard provenance/protocol verdict on the saved context; only a PASS can
allow the separately observable one acquisition/build, followed by a fresh
actual-isolation preflight.
