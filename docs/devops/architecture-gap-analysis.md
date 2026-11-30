# Container-first architecture gap analysis

Observed: 2026-11-29. This is a source-only, read-only review. No container,
database, image, secret, service, or application code was changed; no runtime
database queries or registry calls were made.

## Executive finding

Version04 has pinned infrastructure images, restart policies, liveness/readiness
endpoints, and Loki logging-driver configuration. It is **not ready** for
container-first self-healing, horizontal autoscaling, zero-downtime updates, or
a defensible private-data boundary. Principal blockers are a stateful API without
an API healthcheck or connection drain, absent resource limits/scaler, local
upload storage, and privileged analytics access.

## 1. API lifecycle and health

| Area | Evidence | Assessment / gap |
| --- | --- | --- |
| Liveness | `GET /api/health` returns process metadata and uptime ([observability](../../lib/observability.ts#L110-L120)). | Good liveness signal; it does not test dependencies. |
| Readiness | `GET /api/ready` checks primary schema, Redis, NATS and local `uploads`; default required checks are database and storage ([observability](../../lib/observability.ts#L130-L163), [server](../../server.ts#L257-L277)). | Useful base, but storage is only local-path access; Redis/NATS default to optional. |
| SIGTERM | Handler clears intervals, stops the location flusher and disconnects Prisma ([server](../../server.ts#L494-L510)). | Partial: it does not close HTTP servers, stop new requests, drain in-flight requests, close Redis/NATS/media pools, or enforce a deadline. |
| Startup | Requires primary DB; Redis/NATS/media DB failures are non-fatal; starts flusher, NATS consumers, two cron jobs and `ensureMediaSchema()` ([server](../../server.ts#L353-L383), [server](../../server.ts#L468-L492)). | No application-start migration/seed. Startup DDL is a multi-replica race and makes API a schema owner. |
| Migration/seed | Dev launcher runs `prisma migrate deploy` before host processes ([run-project](../../run-project.sh#L246-L303)); Dockerfile app command has no migration/seed step ([Dockerfile](../../Dockerfile#L35-L66)). | Production migration ownership is not encoded in Compose. Use a one-shot versioned job; never seed on startup. |

## 2. Compose posture

Scope: base [docker-compose.yml](../../docker-compose.yml). Staging inherits it
with names/ports overridden; development defines only the two PostgreSQL services
and Redis. Every base service has `restart: unless-stopped`; development services
have no restart policy. No base service declares `deploy.resources`, `mem_limit`,
`cpus`, or autoscaling.

| Service | Image pin | Healthcheck | Restart / dependencies | Resource limits | Gap |
| --- | --- | --- | --- | --- | --- |
| Traefik | `v3.3.4` | No | `unless-stopped`; none | No | No health/reload policy; Docker socket exposure. |
| PostgreSQL | `16.8-alpine` | `pg_isready` | `unless-stopped`; none | No | PII DB is published; no backup/replication policy here. |
| PostgreSQL media | `16.8-alpine` | `pg_isready` | `unless-stopped`; none | No | Separate metadata DB, also published. |
| MinIO | dated release tag | No | `unless-stopped`; none | No | Provisioned but app uploads do not use it. |
| NATS | `2.10.26-alpine` | No | `unless-stopped`; none | No | No healthcheck, persistence, or HA policy. |
| Redis | `7.4.2-alpine` | `redis-cli ping` | `unless-stopped`; none | No | AOF enabled; no eviction/HA/resource policy. |
| web-app | local build, no immutable tag | **No** | `unless-stopped`; DB/media healthy; NATS/Redis started | No | No readiness-gated replacement; source/node_modules mounts are development-oriented. |
| frontend | local build, no immutable tag | No | `unless-stopped`; web-app started | No | No readiness-gated rollout; Vite is not a production artifact. |
| Loki | `3.3.2` | No | `unless-stopped`; none | No | No health/resource/retention policy shown. |
| Grafana | `11.5.2` | No | `unless-stopped`; Loki started | No | Start-order only, no health gate. |
| Metabase | `v0.52.7` | No | `unless-stopped`; PostgreSQL healthy | No | Shares primary DB credential. |
| Portainer | `2.39.2` | No | `unless-stopped`; none | No | Operational surface with Docker socket access. |
| Dozzle | `v8.12.13` | No | `unless-stopped`; none | No | Log visibility surface; no auth/health policy shown. |

`unless-stopped` restarts a crashed process, but does not replace an unhealthy
one, drain traffic, scale replicas, or provide rolling deployment. Compose alone
is not an autoscaler.

## 3. Data, media and expensive paths

The primary Prisma DB contains direct PII. `User` holds email, phone, password,
names, address, birth date, IP/device data, precise coordinates, OAuth IDs,
refresh token and preferences ([schema](../../prisma/schema.prisma#L274-L325)).
`UserAddress` and `UserCar` contain street/city/postal/geocoordinates and vehicle
plate ([schema](../../prisma/schema.prisma#L1438-L1471)). KYC retains legal name,
address snapshot, document number, identity/selfie URLs and AI JSON; KYC documents
retain storage paths and names ([schema](../../prisma/schema.prisma#L405-L432),
[schema](../../prisma/schema.prisma#L1278-L1325)). Company/order/payment models
also contain contact, address and provider-account identifiers. JSON must be
classified before analytics/export entitlement is granted.

PostgreSQL stores media metadata/references—not binary payload in the inspected
upload path—including URL, thumbnail, dimensions, MIME, filename, uploader and
moderation state ([schema](../../prisma/schema.prisma#L1037-L1215),
[schema](../../prisma/schema.prisma#L1532-L1550)). The media DB additionally keeps
URL, local `storage_path`, filename, uploader, metadata JSON and size
([mediaDb](../../lib/mediaDb.ts#L16-L73)).

`/api/upload` writes up to 512 MiB with Multer disk storage to `uploads`, records
`/uploads/...` and local paths, and API serves that directory statically
([upload](../../routes/upload.ts#L10-L42), [server](../../server.ts#L278-L284)).
MinIO is provisioned in Compose, but no inspected app code uses an S3/MinIO
client: current app use is **unverified / apparently unwired**. Local uploads
make API replicas stateful.

`/api/social/posts/feed` performs follow/location prequeries, then a paginated
post query with joins/counts plus total count; authenticated requests add likes
and saves queries ([socialFeed](../../routes/socialFeed.ts#L116-L228)). Offset
pagination, broad coordinate ranges, case-insensitive city matching, large `IN`
lists, total counts and relation fan-out are likely hotspots. The source review
did not find composite indexes matched to common filter/sort shapes. Confirm with
sanitized `EXPLAIN (ANALYZE, BUFFERS)` only after data-owner approval.

## 4. Metabase boundary

Metabase uses PostgreSQL host `postgres`, database `metabase_db`, and the same
`${DB_USER}` identity as the primary app DB ([compose](../../docker-compose.yml#L293-L309)).
No separate read-only analytics user, masked schema, replica, or row/column policy
appears in Compose. It has a **high-risk potential for direct PII access**;
current grants were not inspected because DB access was out of scope.

Target state: dedicated Metabase metadata DB/user plus a distinct read-only
analytics role over minimized views or replica/warehouse; exclude KYC, auth and
precise location by default and audit grants.

## 5. Logging

API request completion emits JSON to stdout/stderr with timestamp, level, service,
request ID, method, route, status and latency ([observability](../../lib/observability.ts#L76-L106)).
Other paths retain ad-hoc `console.*`. Most Compose services use Docker's Loki
driver with `service={{.Name}}` ([compose](../../docker-compose.yml#L23-L28));
Loki itself has no driver block or readiness check. No redaction policy/test,
background-work trace propagation, retention/alert/SLO config, or Loki-driver
failure-mode validation is evidenced.

## 6. Migration compatibility

The migration set is largely additive, but no documented two-release
expand/backfill/dual-read/contract process or mixed-version compatibility test
exists. The corrective migration `20261004120000_align_schema_with_models`
preserves data deliberately, yet drops constraints/indexes, converts types, sets
`NOT NULL`, drops `PostComment.userId`, and eventually drops `PostReaction` after
archival. It is not safe to claim old/new APIs can run concurrently while it
executes. Classify each migration as expand/backfill/contract; run resumable
backfills separately; deploy dual-compatible code; contract only after old
replicas and rollback windows retire. Migrate once, never per API replica.

## 7. Phased gap register

Effort: S ≤2 days, M 3–5 days, L 1–2 weeks, XL multiple coordinated weeks.

| Phase | Priority / gap | Risk | Effort | Exit evidence |
| --- | --- | --- | --- | --- |
| 0 | P0: canonical-stack owner; freeze duplicate mutation; backup/restore + rollback runbook. | Loss/cross-stack access | M | Restore drill and ownership map. |
| 0 | P0: classify PII/JSON; separate secrets and least-privilege analytics roles. | KYC/contact/location disclosure | L | Grant audit and access tests. |
| 0 | P0: private object storage, signed access, migration from local uploads. | Replica inconsistency/media leakage | L | Upload/download/rollback tests. |
| 1 | P0: API healthcheck, HTTP drain, client shutdown and termination deadline. | Requests lost on restart | M | SIGTERM/load and unhealthy-replacement tests. |
| 1 | P1: CPU/memory limits, connection budgets and dependency health/failure policy. | OOM/noisy-neighbour cascade | M | Failure-injection evidence. |
| 2 | P0: immutable API/frontend artifacts; remove deploy source mounts; SBOM/vulnerability gate. | Mutable deployments | M | Reproducible provenance. |
| 2 | P0: orchestrator/managed platform with replicas, rolling updates and autoscaling. | No scale/zero-downtime | XL | Canary, rollback and scale test. |
| 3 | P0: analytics replica/warehouse, masked views and Metabase read-only role. | Direct PII access | L | Denied direct-table test. |
| 3 | P1: object encryption, lifecycle/delete, malware/moderation and KYC bucket isolation. | Sensitive-file breach | L | Access/delete/recovery evidence. |
| 4 | P1: cursor pagination, composite indexes/geo strategy, query budgets/cache. | Feed latency/cost | L | Sanitized plans and SLO. |
| 4 | P1: redacted logs, traces/metrics/alerts, Loki retention/dashboard-as-code. | Diagnosis and log PII risk | M | Alert drill/redaction test. |
| 4 | P0: migration compatibility contract and one-shot job/rollback policy. | Mixed-version outage | L | Mixed-version rehearsal. |

## Limits and decisions needed

- Runtime Docker state, DB grants/data, registry digests, backup status,
  retention and live query plans were deliberately not inspected or changed.
- Authenticated flows, screen-reader testing, production load testing and
  independent security/privacy review are **انجام‌نشده/در انتظار**.
- Before implementation, the owner must select platform, availability objective,
  data residency/retention rules, RPO/RTO and MinIO ownership model.
