# RUN-001A — Isolated Local Runtime Evidence

- **Status:** COMPLETE — runtime setup + boot + evidence capture. Zero source edits. No 5-gate claims (live QA is Manager QA's independent acceptance).
- **Executed by:** Cline (backend-database-security-qa role), RUN-001 dispatch.
- **Date:** 2026-10-26 (~13:39–13:47 UTC). Timebox 20 min / 3 attempts — 1 attempt, no failures.
- **Runtime left running** for Manager QA per explicit manager override; cleanup deferred to final handoff (§9).

## 1. Isolation contract (RUN-001 mandatory startup rules)

| Requirement | Implementation | Evidence |
|---|---|---|
| Never load real `.env` | `DOTENV_CONFIG_PATH=/dev/null` in boot env | §4 command; no config values from repo `.env` observed |
| Sanitized environment | `env -i` with explicit `HOME=/tmp/version04-run001-a/home` and safe `PATH` (node v22.14.0 bin + system dirs) | §4 |
| Disposable PG16 on loopback | Fresh cluster, `listen_addresses=127.0.0.1`, port 55440, socket dir in `/tmp` | §2 |
| Synthetic config only | DB URLs inline to disposable cluster; JWT secrets generated at boot (`openssl rand -hex 32`, distinct, values never recorded); **no** Stripe / Google / mail / metrics keys | §4 |
| No external services | Redis + NATS intentionally absent → app's documented non-fatal fallbacks; `lib/stripe.ts getStripe()` returns null without `STRIPE_SECRET_KEY` (source-verified during review) | §5 |
| Payment fixtures empty | `payments`=0, `"Order"`=0, `media_assets`=0 after boot and after QA traffic | §6 |

Source isolation review (18/18 read cap reached): `scripts/autoReleaseEscrow.ts` and `scripts/matchingWindowExpiry.ts` perform DB-only queries against `Payment` / `Order` respectively; with empty fixtures they are silent no-ops (the NATS publish sits inside the per-payment loop and is unreachable). Both cron schedulers are safe left running against the disposable cluster.

## 2. Disposable PostgreSQL 16 cluster

```
PG=/usr/lib/postgresql/16/bin
R=/tmp/version04-run001-a
mkdir -p $R/data $R/logs $R/sock $R/home
$PG/initdb -D $R/data -U run001admin --auth=trust --encoding=UTF8 --no-locale   # → INITDB_OK
$PG/pg_ctl -D $R/data -l $R/logs/postgres.log \
  -o "-p 55440 -c listen_addresses=127.0.0.1 -k $R/sock" -w start               # → server started
$PG/psql -h 127.0.0.1 -p 55440 -U run001admin -d postgres \
  -c "CREATE DATABASE neighborly_run001;" \
  -c "CREATE DATABASE neighborly_media_run001;"                                 # → DBS_CREATED
```

- **postgres PID:** 25652
- **Listener:** `LISTEN 0 200 127.0.0.1:55440 … users:(("postgres",pid=25652,fd=6))`
- **Version:** `PostgreSQL 16.14 (Ubuntu 16.14-0ubuntu0.24.04.1) on x86_64-pc-linux-gnu`
- **SHOW port →** `55440`; **SHOW listen_addresses →** `127.0.0.1`
- **Databases on cluster:** `postgres`, `neighborly_run001`, `neighborly_media_run001` (one fresh cluster hosts both app DBs; a second media port is not required — `lib/mediaDb.ts` consumes a second connection string)
- **Main cluster untouched (verified before and after the run):** `pg_lsclusters` → `16  main  5432  down  postgres  /var/lib/postgresql/16/main`; `ss` → no 5432 listener.

## 3. Migrations

```
env -i HOME=… PATH=… DOTENV_CONFIG_PATH=/dev/null \
  DATABASE_URL="postgresql://run001admin@127.0.0.1:55440/neighborly_run001" \
  node node_modules/prisma/build/index.js migrate deploy
```

- Result: **"All migrations have been successfully applied."**
- `_prisma_migrations` rows: **67**

## 4. Backend boot (sanitized, verbatim structure)

```
JWT1=$(openssl rand -hex 32); JWT2=$(openssl rand -hex 32)
env -i HOME=/tmp/version04-run001-a/home \
  PATH="/home/amir/.nvm/versions/node/v22.14.0/bin:/usr/local/bin:/usr/bin:/bin" \
  DOTENV_CONFIG_PATH=/dev/null NODE_ENV=development APP_ENV=run001a-local \
  PORT=8080 ADMIN_PORT=9090 \
  DATABASE_URL="postgresql://run001admin@127.0.0.1:55440/neighborly_run001" \
  MEDIA_DATABASE_URL="postgresql://run001admin@127.0.0.1:55440/neighborly_media_run001" \
  JWT_SECRET="$JWT1" JWT_REFRESH_SECRET="$JWT2" \
  nohup node node_modules/tsx/dist/cli.mjs server.ts \
  > /tmp/version04-run001-a/logs/backend.log 2>&1 &
```

- **Launcher PID:** 25952 (recorded in `/tmp/version04-run001-a/backend.pid`); **node listener PID:** 25975 (child)
- **Node:** v22.14.0 via explicit nvm path (default PATH node is v20.20.2; v22 used per runtime requirement)
- **Listeners:** `node pid=25975` on `0.0.0.0:8080` (fd 45) and `0.0.0.0:9090` (fd 46)
- **Deliberately not set:** `STRIPE_SECRET_KEY`, Google OAuth keys, mail credentials, `METRICS_TOKEN`

## 5. Startup log highlights (`backend.log`)

```
PostgreSQL connected
[Redis] Error: connect ECONNREFUSED 127.0.0.1:6379
[Redis] Connection closed, falling back to in-memory cache
Redis not available (non-fatal)
[LocationFlusher] Started (interval: 300000ms)
NATS connection failed (non-fatal): NatsError: CONNECTION_REFUSED  (→ 127.0.0.1:4222)
NATS not available (non-fatal)
Media DB schema ready
  Dev mode: frontend served separately at http://localhost:5173
  Admin panel: serving built admin SPA from /home/amir/version04/frontend/admin/dist
  App (Vite+API)  →  http://localhost:8080/
  Admin (React dashboard)  →  http://localhost:9090/
```

- JWT secret validation passed (no fatal exit); media-DB schema ensured.
- Escrow / matching-expiry schedulers emit no log lines on empty fixtures — consistent with the source-review no-op finding; no errors logged.

## 6. HTTP + DB evidence (captured 13:42:11Z)

| Check | Result |
|---|---|
| `GET :8080/api/health` | **200** `{"status":"ok","service":"neighborly-api","version":"0.0.0","environment":"run001a-local","uptimeSeconds":36,…}` |
| `GET :8080/api/ready` | **200** `{"status":"degraded","checks":{"database":{"status":"up","latencyMs":1,"required":true},"redis":{"status":"down","required":false},"nats":{"status":"down","required":false},"storage":{"status":"up","required":true}},"unavailableRequired":[],"unavailableOptional":["redis","nats"]}` — **all required services up**; redis/nats optional-down by design |
| `GET :8080/api/version` | **200** `{"version":"0.0.0","environment":"run001a-local","gitSha":"unknown"}` |
| `GET :9090/api/health` | **200** `{"status":"ok","service":"neighborly-admin",…}` |
| Main-DB tables (checked subset) | `User`, `Order`, `payments`, `group_service_sessions`, `group_session_attendees`, `order_sessions` |
| Media DB | `media_assets` table present, **0 rows** |
| Fixture integrity | `payments`=**0**, `"Order"`=**0** — empty ✓ (re-checked after QA traffic) |
| `_prisma_migrations` | **67** rows |

## 7. Synthetic accounts observed (attributed — closed)

Two customer accounts exist in the disposable DB: `run001-1793022129985@example.invalid` and `browser-run001-1793022268724@example.invalid`, with matching `UsernameHistory` rows. **Attributed to Manager QA independent live tests via the open API** (`POST /api/auth/register 201` visible in the request log). Expected acceptance traffic, not startup seeds; per manager instruction, not investigated further.

## 8. Manager QA acceptance summary (relayed, independent)

- Health/ready 200; register 201; login / me / cookie-refresh 200; React UI login, profile, orders **PASS**; no browser page errors.
- **Defect found (live):** `POST /api/auth/logout` 200 → the same access token still authenticates `GET /api/auth/me` 200. Cause per manager: with Redis down, the token blacklist is dropped by the in-memory fallback. Tracked as `docs/control/tasks/LIVE-LOGOUT-001.md`. No repair work started in this slice — awaiting manager dispatch.

## 9. Runtime inventory left running (Manager QA / final handoff)

| Item | Value |
|---|---|
| PG cluster | `/tmp/version04-run001-a/data` — PID 25652 — `127.0.0.1:55440` (trust auth, loopback-only) |
| Databases | `neighborly_run001` (67 migrations applied), `neighborly_media_run001` (`media_assets`, empty) |
| Backend | node PID 25975 (launcher 25952) — API `:8080`, Admin `:9090` |
| Logs | `/tmp/version04-run001-a/logs/{initdb,postgres,backend}.log` |
| Stop procedure (final handoff only) | `kill 25975` (and launcher 25952 if needed) → `$PG/pg_ctl -D /tmp/version04-run001-a/data -m fast stop` → optional `rm -rf /tmp/version04-run001-a` |

## 10. Blockers / limitations

1. **Backend binds `0.0.0.0`** (8080/9090), not loopback — no host-bind env var observed in the read set; restricting would require a source edit (out of RUN-001A scope). Mitigations: disposable DB with loopback-only trust auth, synthetic secrets, no real keys. Flagged for future runtime hardening.
2. **Token blacklist ineffective while Redis is down** (logout non-revocation) — functional defect owned by LIVE-LOGOUT-001; the runtime-setup slice is not blocked by it.
3. Redis / NATS / Stripe intentionally absent or unset — required services unaffected (`/api/ready` → `unavailableRequired: []`).
4. Cleanup deferred to final handoff per manager override — runtime left running for QA.

**Verdict:** RUN-001A runtime objectives met with actually captured evidence (PIDs, ports, health/readiness, psql-level DB state). No source edits. No 5-gate PASS claims. Handoff: Manager QA owns live acceptance; repair brief awaits dispatch at `docs/control/tasks/LIVE-LOGOUT-001.md`.
