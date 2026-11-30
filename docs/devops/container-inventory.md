# Docker container inventory

Observed: 2026-11-29, Docker context `default`. This is a read-only snapshot:
no container, image, volume, network, or Compose project was started, stopped,
removed, pulled, updated, or pruned.

## Executive summary

- 28 containers were observed: 3 stopped `version04_dev`, 14
  `neighborly_staging`, and 11 active legacy `version04` containers.
- The two active application stacks duplicate PostgreSQL, Redis, Traefik,
  MinIO, NATS, Loki, Grafana, Metabase, Portainer, and Dozzle roles.
- No published host-port collision is currently visible. The legacy stack owns
  host port 80, while staging uses the 13xxx/15xxx/18xxx/19xxx ranges.
- A stopped, older `neighborly_staging_api` is duplicated by the active
  replacement `00a08d6199b2_neighborly_staging_api`.
- The active legacy stack uses mutable tags (`latest` and floating major/minor
  tags) in its runtime labels, unlike the pinned staging stack. Availability of
  newer upstream images is **not verified**: this audit did not query or pull a
  registry.

## Containers

`Digest` below is the locally observed image digest/ID prefix, not a claim that
the image was checked against a remote registry. `restart` is `no` for the
development Compose file and `unless-stopped` for the base Compose services.
All containers carry a Compose project/service label; no running container was
found without one.

| Stack | Container | Image / local digest | Age / state / health | Ports | Network / data volume | Restart / proposal |
| --- | --- | --- | --- | --- | --- | --- |
| version04_dev | `version04_dev-postgres-1` | `postgres:16.8-alpine` / `3b057e1c2c6d` | 4d; exited 255 7h; health retained as `starting` | stopped mapping `127.0.0.1:55450→5432` | `version04_dev_default`; `version04_dev_postgres` | `no`; needs-owner-decision — dedicated DB volume may hold test data. |
| version04_dev | `version04_dev-postgres-media-1` | `postgres:16.8-alpine` / `3b057e1c2c6d` | 4d; exited 255 7h; `starting` | stopped mapping `127.0.0.1:55451→5432` | `version04_dev_default`; `version04_dev_postgres_media` | `no`; needs-owner-decision — dedicated media DB volume. |
| version04_dev | `version04_dev-redis-1` | `redis:7.4.2-alpine` / `02419de7eddf` | 4d; exited 255 7h; `starting` | stopped mapping `127.0.0.1:56380→6379` | `version04_dev_default`; `version04_dev_redis` | `no`; needs-owner-decision — persistent append-only Redis volume. |
| neighborly_staging | `00a08d6199b2_neighborly_staging_api` | `neighborly_staging-web-app:latest` / `ca3c5c3c9591` | 3mo; up ~3m; no healthcheck | `18080→8080`, `19090→9090` | `neighborly_staging_network`; app mounts not re-inspected | `unless-stopped`; keep — currently active API replacement. |
| neighborly_staging | `neighborly_staging_frontend` | `neighborly_staging-frontend:latest` / `7d022be13cae` | 3mo; up 7h; no healthcheck | `15173→5173` | `neighborly_staging_network`; anonymous node-modules mount likely | `unless-stopped`; keep — active frontend. |
| neighborly_staging | `neighborly_staging_api` | local image digest `97f1bd9dae4e` | 3mo; exited 0 for 3mo | none | `neighborly_staging_network`; Compose service `web-app` | `unless-stopped`; candidate-remove — stopped duplicate only after owner confirms replacement is canonical. |
| neighborly_staging | `neighborly_staging_grafana` | `grafana/grafana:11.5.2` / `8b37a2f028f1` | 3mo; up 7h; no healthcheck | `13000→3000` | `neighborly_staging_network`; `neighborly_staging_grafana` | `unless-stopped`; keep — persistent dashboard data. |
| neighborly_staging | `neighborly_staging_metabase` | `metabase/metabase:v0.52.7` / `c5f9508d8a1d` | 3mo; up 7h; no healthcheck | `13001→3000` | `neighborly_staging_network`; metadata is in staging PostgreSQL | `unless-stopped`; keep — active analytics. |
| neighborly_staging | `neighborly_staging_media_db` | `postgres:16.8-alpine` / `3b057e1c2c6d` | 3mo; up 7h; healthy | `55433→5432` | `neighborly_staging_network`; `neighborly_staging_media_postgres` | `unless-stopped`; keep — data-bearing media DB. |
| neighborly_staging | `neighborly_staging_db` | `postgres:16.8-alpine` / `3b057e1c2c6d` | 3mo; up 7h; healthy | `55432→5432` | `neighborly_staging_network`; `neighborly_staging_postgres` | `unless-stopped`; keep — data-bearing primary DB. |
| neighborly_staging | `neighborly_staging_redis` | `redis:7.4.2-alpine` / `02419de7eddf` | 3mo; up 7h; healthy | `56379→6379` | `neighborly_staging_network`; `neighborly_staging_redis` | `unless-stopped`; keep — persistent cache. |
| neighborly_staging | `neighborly_staging_portainer` | `portainer/portainer-ce:2.39.2` / `8d2f5c9fbc5b` | 3mo; up 7h; no healthcheck | `19000→9000`; 8000/9443 internal | `neighborly_staging_network`; `neighborly_staging_portainer` | `unless-stopped`; keep — persistent management state. |
| neighborly_staging | `neighborly_staging_traefik` | `traefik:v3.3.4` / `cc11989f418e` | 3mo; up 7h; no healthcheck | `18000→80`, `19191→8080` | `neighborly_staging_network`; Docker socket read-only bind | `unless-stopped`; keep — staging ingress. |
| neighborly_staging | `neighborly_staging_loki` | `grafana/loki:3.3.2` / `8af2de1abbdd` | 3mo; up 7h; no healthcheck | 3100 internal | `neighborly_staging_network`; `neighborly_staging_loki` | `unless-stopped`; keep — persistent logs. |
| neighborly_staging | `neighborly_staging_nats` | `nats:2.10.26-alpine` / `d69eb29526c1` | 3mo; up 7h; no healthcheck | `54222→4222`; 6222/8222 internal | `neighborly_staging_network`; no named data volume declared | `unless-stopped`; keep — active bus. |
| neighborly_staging | `neighborly_staging_dozzle` | `amir20/dozzle:v8.12.13` / `2d295e45854a` | 3mo; up 7h; no healthcheck | `18899→8080` | `neighborly_staging_network`; Docker socket read-only bind | `unless-stopped`; keep — active log UI. |
| neighborly_staging | `neighborly_staging_minio` | `minio/minio:RELEASE.2025-04-22T22-12-26Z` / `a1ea29fa2835` | 3mo; up 7h; no healthcheck | `59002→9000`, `59003→9001` | `neighborly_staging_network`; `neighborly_staging_minio` | `unless-stopped`; keep — data-bearing object storage. |
| legacy version04 | `neighborly_metabase` | `metabase/metabase:latest` / `7075d01d4714` | 5mo; up ~3m; no healthcheck | `3001→3000` | `neighborly_network`; metadata uses legacy PostgreSQL | `unless-stopped`; needs-owner-decision — duplicates staging analytics and uses `latest`. |
| legacy version04 | `neighborly_grafana` | `grafana/grafana:latest` / `2d1f9ae67c17` | 5mo; up 7h; no healthcheck | 3000 internal | `neighborly_network`; `version04_grafana_data` | `unless-stopped`; needs-owner-decision — duplicate dashboard and mutable tag. |
| legacy version04 | `neighborly_media_db` | `postgres:16-alpine` / `20edbde7749f` | 5mo; up 7h; healthy | `5433→5432` | `neighborly_network`; `version04_postgres_media_data` | `unless-stopped`; needs-owner-decision — duplicate data-bearing DB. |
| legacy version04 | `neighborly_db` | `postgres:16-alpine` / `20edbde7749f` | 5mo; up 7h; healthy | none published | `neighborly_network`; `version04_postgres_data` | `unless-stopped`; needs-owner-decision — duplicate data-bearing primary DB. |
| legacy version04 | `neighborly_redis` | `redis:7-alpine` / `8b81dd37ff02` | 5mo; up 7h; healthy | `6379→6379` | `neighborly_network`; `version04_redis_data` | `unless-stopped`; needs-owner-decision — duplicate cache, floating minor tag. |
| legacy version04 | `neighborly_portainer` | `portainer/portainer-ce:2.39.2` / `8d2f5c9fbc5b` | 5mo; up 7h; no healthcheck | `9000→9000`; 8000/9443 internal | `neighborly_network`; `version04_portainer_data` | `unless-stopped`; consolidate — duplicate Portainer with staging. |
| legacy version04 | `neighborly_loki` | `grafana/loki:latest` / `191d4fdfb726` | 5mo; up 7h; no healthcheck | 3100 internal | `neighborly_network`; `version04_loki_data` | `unless-stopped`; needs-owner-decision — duplicate logs and mutable tag. |
| legacy version04 | `neighborly_traefik` | `traefik:v3.3` / `2cd5cc75530c` | 5mo; up 7h; no healthcheck | `80→80`, `9191→8080` | `neighborly_network`; Docker socket read-only bind | `unless-stopped`; needs-owner-decision — owns host 80 and duplicates staging ingress. |
| legacy version04 | `neighborly_bus` | `nats:2.10-alpine` / `b83efabe3e7d` | 5mo; up 7h; no healthcheck | 4222/6222/8222 internal | `neighborly_network`; no named data volume declared | `unless-stopped`; needs-owner-decision — duplicate bus and floating minor tag. |
| legacy version04 | `neighborly_dozzle` | `amir20/dozzle:latest` / `03ac4280eec7` | 5mo; up 7h; no healthcheck | `8899→8080` | `neighborly_network`; Docker socket read-only bind | `unless-stopped`; consolidate — duplicate log UI and mutable tag. |
| legacy version04 | `neighborly_minio` | `minio/minio:latest` / `14cea493d9a3` | 5mo; up 7h; no healthcheck | `9002→9000`, `9003→9001` | `neighborly_network`; `version04_minio_data` | `unless-stopped`; needs-owner-decision — duplicate data-bearing object store and mutable tag. |

## Stack classification and duplication

| Stack | Compose label / network | State | Duplicate roles |
| --- | --- | --- | --- |
| `version04_dev` | `version04_dev`; `version04_dev_default` | three stopped infrastructure containers | PostgreSQL ×2 and Redis ×1, deliberately isolated from both active stacks. |
| `neighborly_staging` | `neighborly_staging`; `neighborly_staging_network` | 13 active containers plus one exited predecessor | PostgreSQL ×2, Redis, Traefik, MinIO, NATS, Loki, Grafana, Metabase, Portainer, Dozzle, API and frontend. |
| legacy `version04` | `version04`; `neighborly_network` | 11 active infrastructure containers | same operational roles as staging except API/frontend are not currently present. |
| unknown | none | none observed among containers | 32 anonymous volumes and named volumes from historical `merge-main`, `temp_version2`, `infra`, and test Compose projects remain; their current ownership/use is unknown. |

## Published ports and conflicts

No two **running** containers publish the same host port. Internal ports such as
3000, 3100, 5432, 6379 and 9000 repeat across isolated Docker networks and are
not host conflicts.

| Host port(s) | Role / owner |
| --- | --- |
| 80, 9191 | legacy Traefik HTTP and dashboard/API |
| 18000, 19191 | staging Traefik HTTP and dashboard/API |
| 18080, 19090 | staging API and admin API |
| 15173 | staging frontend Vite |
| 5433 | legacy media PostgreSQL |
| 55432, 55433 | staging primary and media PostgreSQL |
| 6379, 56379 | legacy and staging Redis |
| 54222 | staging NATS client port |
| 9000, 19000 | legacy and staging Portainer |
| 9002, 9003; 59002, 59003 | legacy and staging MinIO API/console |
| 8899, 18899 | legacy and staging Dozzle |
| 3001, 13000, 13001 | legacy Metabase; staging Grafana and Metabase |
| 55450, 55451, 56380 | stopped `version04_dev` PostgreSQL/media/Redis mappings; not listening while containers are exited |

## Images

Local image inventory contains pinned images used by staging/dev and older,
unreferenced local application images. Examples of mutable tags in use are
`metabase/metabase:latest`, `grafana/grafana:latest`, `grafana/loki:latest`,
`minio/minio:latest`, `amir20/dozzle:latest`, `postgres:16-alpine`,
`redis:7-alpine`, `nats:2.10-alpine`, and `traefik:v3.3`.

Pinned images currently used by staging/dev include `postgres:16.8-alpine`,
`redis:7.4.2-alpine`, `nats:2.10.26-alpine`, `traefik:v3.3.4`,
`grafana/loki:3.3.2`, `grafana/grafana:11.5.2`,
`metabase/metabase:v0.52.7`, `portainer/portainer-ce:2.39.2`,
`amir20/dozzle:v8.12.13`, and
`minio/minio:RELEASE.2025-04-22T22-12-26Z`.

No dangling image could be confirmed: the read-only `docker image ls --filter
dangling=true` query did not return a result before the Docker CLI timeout.
Likewise, no newer image version is claimed available without registry metadata
or a pull.

## Volumes and storage

| Volume family | Intended data | Attachment / status |
| --- | --- | --- |
| `version04_dev_postgres`, `version04_dev_postgres_media`, `version04_dev_redis` | development DB/media DB/Redis append-only data | attached to the three stopped `version04_dev` containers. |
| `neighborly_staging_postgres`, `neighborly_staging_media_postgres`, `neighborly_staging_redis`, `neighborly_staging_minio`, `neighborly_staging_grafana`, `neighborly_staging_loki`, `neighborly_staging_portainer` | staging DB/cache/object/log/dashboard/Portainer data | attached by the active staging Compose definition. |
| `version04_postgres_data`, `version04_postgres_media_data`, `version04_redis_data`, `version04_minio_data`, `version04_grafana_data`, `version04_loki_data`, `version04_portainer_data` | legacy DB/cache/object/log/dashboard/Portainer data | attached by the active legacy Compose definition. |
| `merge-main_*`, `temp_version2_*`, `neighborly-backend-test_*`, `infra_postgres_data`, `neighborly_postgres_data`, `portainer_data`, 32 anonymous volumes | historical/test/unknown data | no current container attachment verified in this audit; owner decision required. |

Exact size is **UNKNOWN** for every volume. `docker system df -v` did not
complete within a 25-second read-only timeout, and Docker volume mountpoints
were not readable by the current user (`Permission denied`). No volume was
mounted, copied, changed, or deleted.

`docker system df` aggregate totals are also **UNKNOWN** for the same timeout
reason.

## Compose and environment mapping

- `docker-compose.yml` defines the legacy `version04` stack and pinned service
  specifications for Traefik, PostgreSQL/media PostgreSQL, MinIO, NATS, Redis,
  web-app, Portainer, Dozzle, Loki, Grafana, Metabase, and frontend; the active
  legacy runtime is drifted because it uses older/mutable runtime image tags.
- `docker-compose.staging.yml` overlays that base with project name
  `neighborly_staging`, distinct port bindings, network
  `neighborly_staging_network`, named staging volumes, and `.env.staging`.
- `docker-compose.development.yml` defines only `version04_dev` PostgreSQL,
  media PostgreSQL, and Redis on `version04_dev_default`.
- `.env`, `.env.example`, `.env.staging`, `.env.staging.example`, and
  `config/ports.env` exist. Their values were not read into this report; only
  variable names/Compose structure were inspected.
- No observed container lacks a Compose label. Historical volumes from other
  Compose projects have no corresponding Compose file in this repository.

## Proposed plan (text only; not executed)

1. Obtain an owner decision identifying the one canonical runtime stack before
   any consolidation. Do not infer staging or legacy ownership from age alone.
2. Before removing any container or volume, take a verified, restorable backup
   of every data-bearing volume: PostgreSQL, media PostgreSQL, MinIO, Grafana,
   Loki, Portainer, and persistent Redis. Record checksum, restore drill and
   retention owner.
3. After application/browser smoke checks against the chosen canonical stack,
   remove only the confirmed stopped predecessor
   `neighborly_staging_api`; this is reversible only at the container level and
   must not remove a volume.
4. In a separately authorized maintenance window, retire the non-canonical
   duplicate stack service-by-service after its backups and rollback path are
   verified. Keep the canonical stack and its data volumes untouched.
5. Pin every production-like Compose image to an immutable release tag, and
   preferably a tested digest; replace all `latest` and floating major/minor
   tags. Build a replacement image separately, verify health and routes, then
   switch the Compose reference. Rollback is the previous pinned digest plus
   its retained data volume backup.
6. Re-run `docker system df -v` under an approved diagnostic window, then
   classify anonymous and historical volumes by attachment and backup evidence;
   no prune/removal until an owner signs each exact target.
