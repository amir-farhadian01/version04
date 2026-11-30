# R01 — Static Startup & DB-Port Wiring Audit (file evidence only)

| Field | Value |
|---|---|
| **Task ID** | R01-STATIC-STARTUP-AUDIT |
| **Role** | DevOps & Release-Control Agent (ReleaseGuard) — read-only audit |
| **Workflow / skill** | gstack-standards → gstack-investigate (analysis-only, `upstream-SKILL.md`); handoff per `.agents/cline-glm-executor.md` |
| **Date** | 2026-10-25 |
| **Repo state audited** | HEAD `d453f13` on `chore/issue-4-visual-sync` |
| **Runtime execution** | **None.** No processes started, no servers, no containers, no DB connections, no tests. Every statement below is derived from file contents or read-only `git`/file-system inspection. |
| **Files edited by this task** | This report only. No code, config, script, or docs elsewhere touched. |
| **Degraded mode** | gstack telemetry unavailable in this session (per `.clinerules/06-gstack-standards.md` adapter note); workflow followed manually. |

> **Rev 2 (2026-10-25, review pass — this file only):** the six key findings (F1, F2, F3, F7, F9, repo-state) re-verified line-by-line against the sources; several `start-all.sh` / `lib/observability.ts` / compose citation line numbers corrected (§3–§6); hypothesis ranks downgraded where static evidence is absent (H1 High→Medium-unverified, H3 Medium→Low, H4 Low–Medium→Low); every runtime-cause wording softened to "consistent with / would / unconfirmed". Still **zero runtime execution**; no `.env` or `logs/` access.
>
> **Rev 3 (2026-10-25, second review pass — this file only):** five corrections, applied as removals/precise fixes rather than softened wording: (1) the claim "startup files are clean / changes only under `docs/memory`" **withdrawn** — a 0/0 diff vs HEAD does not prove cleanliness (§1, §5); (2) the attribution of P1001 to mid-session disconnects during admin sessions **removed** — the historical doc records P1001 only at startup, after PostgreSQL was stopped; idle teardown is now a hypothesis with no historical witness (§5, H3); (3) the claim "the historical doc shows `tsx watch`" **removed** — `grep -i tsx` over the historical doc finds no match, so it had no verifiable source (§5, F8); (4) C4/H5 readiness evidence corrected to the actual response shape `checks.database.status` / `checks.nats.status` = `"up"|"down"` (`lib/observability.ts:157–163`), with the pre-listen unreachability caveat and the note that current health does not refute a historical failure (§7, §8); (5) C1 extracts variable **names only** and cannot close H1, and an observed connection error alone does not prove the exact cause (§7, §8, §9). Still **zero runtime execution**; no `.env` or `logs/` access.

---

> **Coordinator clarification after Rev 3:** Codex corrected residual numstat/error-code wording and the assumption that diagnosis requires URL exposure. Only this report was edited. A direct no-tools Cline consultation timed out without a final answer and is not approval evidence. Static report acceptance does not authorize runtime commands.

## 1. Scope and method

**Goal:** statically audit how local startup scripts, the Node server entrypoint, and Docker wiring resolve the database/infrastructure ports — to give the historical P1000/P1001 incidents a file-evidence baseline before any runtime investigation.

**In scope:** `server.ts`, `lib/db.ts`, `lib/redis.ts`, `lib/bus.ts` (+ export-line greps of `lib/mediaDb.ts`, `lib/locationCache.ts`, `lib/jwt.ts`), `lib/observability.ts`, `package.json`, `Dockerfile`, `docker-compose.yml`, `docker-compose.staging.yml`, `run-project.sh`, `scripts/start-all.sh`, `frontend/admin/vite.config.ts`, `docker/postgres-init/*.sql`, `docker/postgres-media-init/*.sql`, `docs/PORTS.md`, `docs/LOCAL-LAUNCH-AND-MANAGEMENT-2026-10-20.md`.

**Out of scope / forbidden (respected):**
- `.env` — existence verified only (393 bytes, mtime Oct 4 22:39); **contents never read** (credentials).
- `logs/*.log` — listed for names only; contents never read (not permitted inputs; may contain secrets/PII).
- `lib/matching/`, chat-related files, `src/` — not opened (project guardrails).
- No runtime commands: no `docker`, no `curl`, no `ss`, no node/tsx execution, no Prisma Client instantiation.

**Verification of repo state (corrected in Rev 3):** `git status --short --branch` and `git log -1` show HEAD `d453f13`. This session's `git status` showed unstaged tracked changes under `docs/memory/*` and a 0/0 working-tree delta on the cited startup files — **but a 0/0 numstat reports zero counted textual additions/deletions; it does not override git status or certify a clean working tree**. Review-side `git status` shows the startup files as modified, and edits may also already reside inside HEAD itself. The Rev 2 wording "every tracked file cited is **unmodified vs HEAD** / pre-existing changes exist only under `docs/memory/*`" is therefore **withdrawn**: treat cleanliness of the startup files as unproven, and read every `file:line` citation in this report as describing the file **as read in this session**, not a certified-clean state. `git ls-files` confirms the init-SQL files and `.env.example` are tracked; `.env` is **untracked** (good — no secret risk in VCS).

---

## 2. Evidence inventory (files read, with what was extracted)

| File | Lines read | Key extraction |
|---|---|---|
| `server.ts` | 68–470 (full) | startup sequence, fatal/non-fatal gates, port resolution, admin SPA wiring |
| `lib/db.ts` | full | PrismaClient construction; log levels; no pool tuning |
| `lib/redis.ts` | 41–54, 95–105, 326–327 | Redis defaults, retry strategy, in-memory fallback |
| `lib/bus.ts` | ~60–80 | NATS_URL default `nats://localhost:4222` (line 69) |
| `lib/observability.ts` | 60–170 | `/api/health`, `/api/ready`, `/api/metrics` semantics |
| `lib/mediaDb.ts`, `lib/locationCache.ts`, `lib/jwt.ts` | export lines only (`ensureMediaSchema` :16, `startLocationFlusher` :476, `validateJwtSecrets` :38) | bodies not read (gap) |
| `package.json` | 1–40 | `dev` = `tsx server.ts` (:8); Prisma `^5.22.0` (:34) — 5.x constraint holds |
| `Dockerfile` | full | dev target runs `npm run dev` (:25–28); **production stage also ends in `npm run dev`** (:57–58) |
| `docker-compose.yml` | 4–352 (targeted) | all service port/env/healthcheck wiring |
| `docker-compose.staging.yml` | full (9–62) | staging port overlay |
| `run-project.sh` | full | naive launcher; port drift (§4.1) |
| `scripts/start-all.sh` | 1–340 (incl. 109–218) | orchestrator: infra up, backend/frontend/flutter launch, health gates |
| `frontend/admin/vite.config.ts` | full | admin Vite dev port **9091** (:12) |
| `docker/postgres-init/init.sql`, `01-metabase.sql` | full | neighborly DB user/grants; metabase_db bootstrap |
| `docker/postgres-media-init/init.sql`, `01-media.sql` | full | media DB schema bootstrap |
| `docs/PORTS.md` | full | documented port contract (checked against compose — §3.5) |
| `docs/LOCAL-LAUNCH-AND-MANAGEMENT-2026-10-20.md` | full | **historical runtime observations only** — treated as unverified claims (§5) |

Commands executed (all read-only): `git status --short --branch`, `git log -1`, `git ls-files` (init SQL / `.env` tracking), `grep -n` passes for `/api/health`, `PORT`, `P1000|P1001|canReachDatabase`, `FLUTTER_WEB_PORT`, admin Vite port, service blocks in compose; `ls logs/`; existence checks for `.env` / `.start-all-pids` (existence only).


---

## 3. Port map with file:line evidence

### 3.1 Map A — Local Node flow (`npm run dev` → `tsx server.ts`)

| Surface | Port | Source of value | Evidence |
|---|---|---|---|
| Main HTTP API | **8080** default | `process.env.PORT \|\| "8080"` | `server.ts:299`; listen `server.ts:452–454` |
| Admin HTTP API (same process) | **9090** default | `process.env.ADMIN_PORT \|\| "9090"` | `server.ts:300`; listen `server.ts:455–457` |
| Port collision guard | exit(1) if `PORT === ADMIN_PORT` | runtime guard | `server.ts:301–304` |
| Address-in-use guard | exit(1) on `EADDRINUSE` (either listener) | runtime guard | `server.ts:434–447` |
| Admin SPA (when built) | served **by the 9090 admin app** from `frontend/admin/dist` | dev wiring | `server.ts:376–403` (missing build → warn `:400–403`) |
| Admin Vite dev server | **9091** | `frontend/admin/vite.config.ts:12` — **distinct from ADMIN_PORT 9090** (see F7) | §3.5 |
| React frontend (Vite) | **5173** | `npm run dev -- --port 5173` | `start-all.sh:177`; `docs/PORTS.md:15` |
| Flutter web | **7357** | `flutter run -d web-server --web-port 7357` | `start-all.sh:189`; `server.ts:441` hints Flutter default **9088** (a third Flutter port value in play) |
| PostgreSQL (primary) | **5432** host | `.env` `DATABASE_URL` (contents unread — gap); compose default 5432 | `docker-compose.yml:46`; `lib/db.ts` (env-driven PrismaClient) |
| PostgreSQL (media) | **5433** host → 5432 in-container | compose mapping | `docker-compose.yml:74` |
| Redis | **6379** | `.env`/defaults `localhost:6379` | `lib/redis.ts:41–54`; `docker-compose.yml:142` |
| NATS | **4222** | default `nats://localhost:4222` | `lib/bus.ts:69` |
| Root status page | links to 5173 & 7357 | root handler | `server.ts:311–342` |

### 3.2 Map B — Orchestrator (`scripts/start-all.sh`)

| Step | Action | Port touched | Evidence |
|---|---|---|---|
| Pre-up teardown | `docker compose --profile infra down --remove-orphans` (side effect) | — | `start-all.sh:100–108` |
| Infra up | `docker compose --profile infra up -d` — **only infra profile; app images never built** | — | `start-all.sh:110–119` (`up` at `:114`) |
| Fallback | native PostgreSQL via `pg_ctlcluster`/`pg_ctl` when Docker missing/failing | 5432 | `start-all.sh:125–153` (`pg_ctlcluster` `:136`, `pg_ctl` `:143`) |
| Backend | `npx tsx server.ts > logs/backend.log &`, PID → `.start-all-pids` | 8080 + 9090 (server defaults) | `start-all.sh:157–171` (launch `:163`) |
| Backend gate | `wait_for_http http://localhost:8080/api/health`, 60 s × 3 s | 8080 | `start-all.sh:169` |
| Frontend | `npm run dev -- --port 5173` | 5173 | `start-all.sh:173–183` |
| Flutter | `flutter run -d web-server --web-port 7357` | 7357 | `start-all.sh:185–195` |
| Status check | probes `8080/api/health`, `9090/admin`, `5173`, `7357` | — | `start-all.sh:198–228` (URLs `:206–209`, 2xx/3xx acceptance `:217`) |
| DB wait | `wait_for_port 5432` (60 s) before backend | 5432 | `start-all.sh:245` |
| Lifetime | trap SIGINT/SIGTERM → kill PIDs in `.start-all-pids`; blocks on `wait` | — | `start-all.sh:29–55, 335–337` |

### 3.3 Map C — Docker base (`docker-compose.yml`, profile `infra`)

| Service | Host:container | Evidence |
|---|---|---|
| traefik | **80:80**, **9191:8080** (dashboard) | `docker-compose.yml:16–18` |
| postgres | **${POSTGRES_HOST_PORT:-5432}:5432**; healthcheck present | `docker-compose.yml:46–47` |
| postgres-media | **5433:5432**; healthcheck present | `docker-compose.yml:74–75` |
| nats | **no published ports** (internal 4222 only) | `docker-compose.yml:117–128` — no `ports:` block |
| redis | **6379:6379**; healthcheck `redis-cli ping` | `docker-compose.yml:141–147` |
| minio | **9002:9000** (API), **9003:9001** (console) | minio block `:87–114` (ports `:100–102`) |
| web-app (backend container) | **ports commented out** (local-dev contract); env `DATABASE_URL …@postgres:5432/…`, `MEDIA_DATABASE_URL …@postgres-media:5432/…`, `NATS_URL nats://nats:4222`; `depends_on` postgres/postgres-media `service_healthy`, nats/redis `service_started` | `docker-compose.yml:162–180, 184–190` |
| portainer | **9000:9000** | `docker-compose.yml:204–215` |
| dozzle | **8899:8080** | `docker-compose.yml:230–242` |
| loki | **no published ports** (in-network :3100; all services push logs to it) | `docker-compose.yml:256–265` (loki drivers e.g. `:25,:53,:81,:149`) |
| grafana | **no published ports**; Traefik router `grafana.localhost` | `docker-compose.yml:268–287` |
| metabase | **3001:3000**; `MB_DB_HOST: postgres` | `docker-compose.yml:299–313` |
| frontend (container) | **ports commented out** with local-dev note | `docker-compose.yml:339–343` |
| restart policy | `unless-stopped` (web-app et al.) | `docker-compose.yml:183` |

### 3.4 Map D — Staging overlay (`docker-compose.staging.yml`, 9–62)

All host ports shifted: postgres **55432**, postgres-media **55433**, redis **56379**, nats **54222**, minio **59002/59003**, backend web-app **18080→8080** + admin **19090→9090** (:33), frontend **15173** (:38), traefik **18000→80** / dashboard **19191→8080** (:48), grafana **13000** (:53), metabase **13001** (:59). Staging additionally publishes NATS and Loki, which the base file does not.

### 3.5 Documentation cross-check (`docs/PORTS.md` vs compose)

- PORTS.md:13–19 (backend 8080, admin 9090, vite 5173, flutter 7357, pg 5432/5433, redis 6379) — **matches Maps A/C**.
- PORTS.md:30 (traefik 9191) and :39 (metabase 3001) — **match Map C**. The 19191/13001/18000 values seen in the historical launch doc correspond to the **staging overlay** (Map D), not a contradiction.
- Gap: `POSTGRES_HOST_PORT` override (`docker-compose.yml:46`) is not documented in PORTS.md.


---

## 4. Startup side effects, process lifetime, and readiness

### 4.1 Startup sequence of `server.ts` (`startServer`, lines 295–470)

1. `validateJwtSecrets()` — `server.ts:297` (import from `lib/jwt.ts:38`; body not read — behavior on bad secrets unverified).
2. Port resolution: `PORT` default 8080, `ADMIN_PORT` default 9090 (`:299–300`); equal → `exit(1)` (`:301–304`).
3. Two Express apps created; middleware incl. morgan dev, cookieParser, Stripe raw-body route (main only, `:200–202`), JSON 10 MB, CORS resolve + fail-closed errors (`:205–218`), CSP (`:228–244`), helmet (`:246`), uploads static (`:268–275`), `installObservability` on **both** apps (`:254–267`).
4. Root status page on main app (`:311–342`).
5. **`prisma.$connect()` — FATAL GATE**: on failure logs the error and `process.exit(1)` — `server.ts:344–350`. This is the path where Prisma errors **P1000/P1001 terminate the process before any HTTP listener exists** (listen happens later, `:452–457`). While the DB is unreachable, `8080/api/health` does not exist at all — external probes see connection refused, not an error response.
6. Redis ping — **non-fatal** warn (`:352–357`). Backed by `lib/redis.ts`: lazy connect, retry stops after 3 attempts (`:41–54`), in-memory fallback (`:95–105`); fallback slot-reservation is **not atomic** (`lib/redis.ts:326–327`).
7. `startLocationFlusher()` — background flusher (`server.ts:360`; `lib/locationCache.ts:476`).
8. `getNats()` — **non-fatal** warn (`:362–367`); `lib/bus.ts:69` default `nats://localhost:4222`.
9. `ensureMediaSchema()` — **non-fatal** warn (`:369–374`; `lib/mediaDb.ts:16`); `MEDIA_DATABASE_URL` → `postgres-media:5432` in-container (`docker-compose.yml:165`).
10. Dev-only: admin SPA served from `frontend/admin/dist` if present, warn if not (`:376–403`).
11. `createServer` for both apps (`:431–432`); shared `EADDRINUSE` handler → `exit(1)` with Flutter(9088)/admin guidance (`:434–447`).
12. Listen on `0.0.0.0` PORT and ADMIN_PORT (`:452–457`) — reached **only** if step 5 succeeded.
13. Escrow cron every 10 min (`:459–470`).

**Fatal vs non-fatal summary:** exactly one external dependency is fatal — the primary database. Redis, NATS, and the media DB degrade with warnings. This asymmetry is *consistent with* the historical pattern (§5, unverified) in which failures surfaced as Prisma `P1000`/`P1001` at process boot rather than as HTTP 5xx — a static code-path reading, **not** a proven runtime cause.

### 4.2 Launcher side effects and drift

- `run-project.sh` — naive launcher: `npm run dev` (`:14`), frontend dev (`:21`), stop via `fuser -k` (`:27–28`), copies `.env.example → .env` if missing (`:44`). **Drift:** `BACKEND_PORT="${PORT:-3000}"` (`:8`) assumes 3000, but `server.ts:299` defaults to **8080**; with no exported `PORT`, the script's status/stop logic targets the wrong port.
- `scripts/start-all.sh` — orchestrator side effects: `docker compose --profile infra down --remove-orphans` **stops listed containers before each start** (`:100–108`); `npm install` ×2 (`:160,176`); `flutter pub get` (`:188`); writes `logs/backend.log` (`:163`), `logs/frontend.log` (`:177`), `logs/flutter-pubget.log` (`:188`), `logs/flutter.log` (`:189`), `.start-all-pids`. It **never starts app containers** (comment `:110–112`).
- No local auto-restart: `package.json:8` `dev` = `tsx server.ts` (plain, not `watch`) — a crash leaves nothing listening; the orchestrator's `wait` (`:335–337`) merely keeps the script alive. In Docker mode, `restart: unless-stopped` (`docker-compose.yml:183`) restarts the container.


### 4.3 Readiness surface (what would actually demonstrate DB connectivity)

| Endpoint | Behavior | Evidence |
|---|---|---|
| `GET /api/health` | **Liveness only** — static 200 once the process is up; no dependency checks | `lib/observability.ts:110–119` |
| `GET /api/ready` | Real checks: DB migrations + `User` table via `$queryRaw`, 2 s timeout (`:59–70`), Redis `pingRedis`, NATS availability, uploads-dir access; required set = `database,storage` default (`READINESS_REQUIRED_SERVICES`, `server.ts:249–254` → `lib/observability.ts:73`); 503 if a required service is down | `lib/observability.ts:130–164` |
| `GET /api/version` | static metadata | `lib/observability.ts:122–128` |
| `GET /api/metrics` | token-gated via `METRICS_TOKEN` | `lib/observability.ts:166+` |

**Mismatch:** the orchestrator's boot gate is `/api/health` (`start-all.sh:169`) — the one endpoint that *cannot* detect a DB problem. DB assurance rests entirely on the fatal `$connect` at boot (`server.ts:344–350`); a DB that dies **after** boot leaves `/api/health` green. `/api/ready` is mounted but unused by any startup script.

Compose-level health is separate: `postgres`/`postgres-media` healthchecks exist (`docker-compose.yml:47,75`), redis `redis-cli ping` (`:143–147`), and `web-app` `depends_on` waits for the two DBs to be healthy but only *started* for nats/redis (`:172–180`).

---

## 5. Historical observations (2026-10-20 doc) — unverified, separated from static facts

From `docs/LOCAL-LAUNCH-AND-MANAGEMENT-2026-10-20.md` (runtime claims, **not re-verified here**):

- **P1000** on backend boot against the unrelated local PostgreSQL instance (authentication failure, distinct from unreachable-server P1001) — *consistent with* the fatal gate (`server.ts:344–350`) plus the orchestrator gating on liveness-only `/api/health` (`start-all.sh:169`); the doc's transcript itself was not re-verifiable (§9).
- **P1001** — the historical doc records it at **startup, after a local PostgreSQL was stopped** ("P1000 روی PostgreSQL محلی نامرتبط، سپس P1001 پس از توقف آن" — historical doc:18); it does **not** document P1001 during admin sessions or mid-query, so the Rev 2 framing "during admin sessions (connection closed mid-query)" is **removed in Rev 3** as unsupported by the doc. No static root cause identified; `lib/db.ts` contains **no explicit pool tuning** (only client construction + log config, `lib/db.ts:5–7`), so Prisma defaults apply. Idle TCP teardown / container restarts as P1001 causes are **speculation with no historical witness** (H3).
- Admin UI historically screenshotted at **9091** (admin Vite dev port, `frontend/admin/vite.config.ts:12`) while the API-side admin app is **9090** — two distinct surfaces (see F7).
- The doc's claim that startup files carried pre-existing local modifications (historical doc:41) is **neither confirmed nor refuted by this audit**: the Rev 2 wording ("no longer applies — all audited tracked files are clean vs HEAD `d453f13`, verified this session") is **withdrawn in Rev 3**; a 0/0 numstat alone does not establish cleanliness; normalization, mode and index state require separate inspection (§1).
- "Loki" mentions map to the compose `logging: driver: loki` pushers (`docker-compose.yml:27` et al.); the base stack publishes no Loki host port (`:256–265`), so nothing outside the Docker network ships to it. No Loki shipper exists in the Node startup path read.


---

## 6. Static findings (file-evidence only, no runtime root cause claimed)

- **F1 — Fatal DB gate precedes any listener.** `prisma.$connect()` failure → `process.exit(1)` before `listen` (`server.ts:344–350` vs `:452–457`). During a DB outage the backend exposes *nothing* on 8080/9090 (static inference from this code path); the orchestrator probe of `/api/health` would then fail for a second reason (no server), so the *observed symptom* would be "backend never became healthy" while the DB cause is visible only in `logs/backend.log` (unread — gap). Interpretation of code, not a runtime observation.
- **F2 — Boot gate checks liveness, not readiness.** `wait_for_http /api/health` (`start-all.sh:169`) passes for any 2xx/3xx (`start-all.sh:79–96`), and `/api/health` is a static 200 with no dependency checks (`lib/observability.ts:110–119`). `/api/ready` (`:130–164`) is the only endpoint that verifies DB/Redis/NATS/storage and is used by **no** startup script.
- **F3 — NATS is unreachable in the documented local flow.** Profile `infra` does not publish NATS ports (`docker-compose.yml:117–128`), while the local Node default is `nats://localhost:4222` (`lib/bus.ts:69`). Static implication: local backend cannot reach NATS under `start-all.sh` unless env overrides; failure is non-fatal (`server.ts:362–367`). (Consistent with degraded notifications locally; cannot by itself explain P1000/P1001 — a static code-path exclusion, not a runtime observation.)
- **F4 — Loki and Grafana are in-network only (base stack).** No host ports (`docker-compose.yml:256–265`, `:268–287`); access is via Traefik host-routing (`grafana.localhost`, `:283–287`) and the logging drivers (`:27` et al.).
- **F5 — Redis degrades to in-memory, including non-atomic slot reservation.** `server.ts:352–357`; `lib/redis.ts:41–54` (3-attempt retry then give up), `:95–105`, `:326–327`. Capacity-critical flows lose cross-process atomicity silently in that mode (security/consistency note for a later task).
- **F6 — Media DB failure is non-fatal.** `server.ts:369–374`; `postgres-media` on 5433 with healthcheck + init SQL (`docker-compose.yml:59–82`; `docker/postgres-media-init/01-media.sql`).
- **F7 — Three "admin" port values coexist.** Node admin API **9090** (`server.ts:300`), admin Vite dev **9091** (`frontend/admin/vite.config.ts:12`), and Flutter hint 9088 (`server.ts:441`). `start-all.sh:207` (probe list `:206–209`, 2xx/3xx acceptance `:217`) probes `9090/admin`, which returns 404 unless `frontend/admin/dist` is built (`server.ts:376–403`, static reading) — a *plausible* source of "admin is down" confusion that would not be a DB problem; whether it contributed to any historical report is unverified (logs unread).
- **F8 — Launcher/docs drift.** `run-project.sh:8` assumes backend 3000 vs actual 8080 (`server.ts:299`); `POSTGRES_HOST_PORT` (`docker-compose.yml:46`) undocumented in `docs/PORTS.md`. (Rev 3: the earlier sub-claim "historical doc shows `tsx watch` vs current plain `tsx`" was **removed** — `grep -i tsx` over `docs/LOCAL-LAUNCH-AND-MANAGEMENT-2026-10-20.md` finds no match, so it had no verifiable source.)
- **F9 — Compose local-dev contract.** `web-app`/`frontend` container ports are deliberately commented out (`docker-compose.yml:184–190`, `:339–343`); container env points at in-network hosts `postgres`/`postgres-media`/`nats` (`:164–166`). Any reuse of compose-style `DATABASE_URL` (host `postgres`) by a host-side `npm run dev` could fail hostname resolution/connectivity; this is not authentication error P1000 (inference, never observed). Whether `.env` contains such a value is **unknown** (contents unread — the pivotal gap).
- **F10 — Dockerfile production stage runs the dev script.** Final stage `CMD ["npm","run","dev"]` (`Dockerfile:57–58`) — dev orchestration (tsx, not a production runner) would run in prod images. Flagged for a future release-readiness task; **no change made here**.


---

## 7. Ranked hypotheses (static priority; none runtime-proven)

| # | Hypothesis | Static supporting evidence | Confidence (Rev 2) | How it would be confirmed/falsified (future, not run) |
|---|---|---|---|---|
| H1 | Local `.env` `DATABASE_URL` *may* be wrong for host-side `npm run dev` (e.g. docker-internal host `postgres`, or wrong db/user for the running instance), which could make `$connect` fail before listen; the error code depends on the failure mode | F1, F9; `.env` exists but **unread**; compose builds `@postgres:5432` for containers (`docker-compose.yml:164`) | **Medium — unverified.** Downgraded from High in Rev 2: the decisive evidence (`.env`) was never read; this is inference from the compose contract, not an observation | `logs/backend.log` tail (C5): a captured error *supports* the failure mechanism but does not by itself prove which misconfiguration caused it; `curl /api/ready` (C4) per its caveats — yields no evidence if the backend exits pre-listen (F1); C1 lists variable **names only** and cannot close H1 by itself (Rev 3) |
| H2 | 5432 contention/race: orchestrator fallback can start **native** PostgreSQL (`start-all.sh:125–153`) while Docker postgres later binds `${POSTGRES_HOST_PORT:-5432}` (`docker-compose.yml:46`) — a second binder *would* fail, and the backend *would* then connect to an instance with unexpected database/user configuration; the error code depends on the actual failure | F1; both code paths exist statically; init SQL runs only in the Docker path (`docker/postgres-init/init.sql`) | **Medium — partially evidenced** (both paths evidenced; the race itself never observed) | `ss -ltnp` on 5432 (C3) + `docker compose --profile infra ps` (C2); compare responder to expectation |
| H3 | P1001 *could* arise from idle TCP teardown between host Node and Docker postgres (WSL2 NAT) or container restarts; Prisma pool defaults unmitigated (`lib/db.ts:5–7`, no tuning) | **None static and none historical.** The historical doc records P1001 only at startup, after PostgreSQL was stopped (§5); it does not witness mid-session disconnects, idle teardown, or restarts — this hypothesis has no witness of any kind | **Low — speculative.** Downgraded from Medium in Rev 2; Rev 3 removed the implied historical mid-session P1001 witness | In a controlled runtime session, correlate `docker events`/postgres logs with any P1001 occurrences (approval-gated); then consider `connection_limit`/`pool_timeout` via a future ADR |
| H4 | "Backend down" reports *partially* caused by admin-surface confusion (9090 vs 9091, unbuilt `frontend/admin/dist` 404 on `/admin`) rather than DB failure | F7 — the 404 mechanics are evidenced in code; that they caused any historical report is unevidenced (logs unread) | **Low.** Downgraded from Low–Medium in Rev 2 | `ls frontend/admin/dist` (C6); probe 9090 vs 9091 during a live session |
| H5 | NATS absence causes local feature degradation (notifications) but **cannot** cause P1000/P1001 (non-fatal path) | F3 — direct code-path evidence (`server.ts:362–367`) | High *as a static exclusion only* — not a runtime observation | `curl /api/ready` (C4) would show `checks.nats.status: "down"` with `checks.database.status: "up"` (`lib/observability.ts:157–163`); yields **no evidence** if the backend exited pre-listen (F1) |
| H6 | Redis fallback silently degrades capacity flows (non-atomic reservations) — not a startup failure mode but a latent correctness risk | F5 — direct code evidence (`lib/redis.ts:326–327`) | High *as a static risk only* — behavior never observed at runtime | Force no-Redis run + inspect slot-reservation behavior (later task) |

**Explicit statement (Rev 2; amended Rev 3):** no runtime root cause is claimed, and none can be confirmed statically. Among *causal* hypotheses the post-review ranking by static evidence strength is **H2 (partially evidenced) > H1 (inference, unread evidence) > H4 > H3 (no static evidence)**; H5/H6 are code-path conclusions (exclusion / risk), not observed causes. H1 and H3 rest on evidence that was never read (`.env`, `logs/`) and must remain unconfirmed; the §8 commands can at best **partially inform** them — C1 lists variable names only and cannot close H1, C4 is unreachable when the backend exits pre-listen (F1), and an observed connection error does not by itself identify the exact cause.


---

## 8. Proposed future commands — **not executed**, for the runtime investigation only

Every row requires explicit user (Amir) authorization before running. Stop conditions apply per row; global stop: any unexpected credential exposure, or any state change beyond the row's purpose → abort and report.

| # | Command | Purpose | Expected evidence | Timeout | Authority level | Stop conditions |
|---|---|---|---|---|---|---|
| C1 | `grep -oE '^[A-Za-z_]+=' .env` (keys only, no values) | Learn which env knobs exist without reading secrets | List of variable **names only**; presence of `DATABASE_URL`, `MEDIA_DATABASE_URL`, `REDIS_HOST`, `NATS_URL`, `PORT`, `ADMIN_PORT`. **Limitation (Rev 3): C1 cannot reveal the host, credentials, or `DATABASE_URL` correctness, so it alone can neither confirm nor close H1** | 5 s | User approval (file contains secrets) | Abort if any value leaks into output |
| C2 | `docker compose --profile infra ps -a` | Which infra containers exist/healthy/exited | Container states vs Map C; an exited postgres would *inform* H1/H2 (not confirm them) | 10 s | ReleaseGuard (read-only) | Abort if command would mutate (should not) |
| C3 | `ss -ltnp \| grep -E ':(5432\|5433\|6379\|4222\|8080\|9090\|9091\|5173\|7357\|9191\|3001)\b'` | Who actually owns each documented port now | Port→PID table; distinguishes native vs docker postgres (H2) | 5 s | ReleaseGuard (read-only) | None expected; abort on unexpected listeners → report |
| C4 | `curl -sS -m 5 http://localhost:8080/api/ready` (if backend up) | True readiness incl. DB check (F2) | JSON per `lib/observability.ts:157–163`: `checks.database.status` / `checks.nats.status` = `"up"` or `"down"` (HTTP 503 when a required check is down). `checks.database.status: "down"` would *support* H1/H2; **`"up"` on a healthy service today does *not* refute them** — current health does not disprove the historical failure cause. If the backend exits before `listen` (F1), the endpoint is unreachable and yields **no evidence** | 10 s | ReleaseGuard (read-only GET) | Abort if endpoint triggers side effects (it should not) |
| C5 | `tail -n 80 logs/backend.log` | Capture the actual P1000/P1001 error text | Prisma error code + failing URL host/port | 5 s | **User approval** (logs may embed secrets/PII) | Abort on any credential in output; redact before quoting |
| C6 | `ls -la frontend/admin/dist` | Test F7/H4 (admin 404 root cause) | dist present/absent | 2 s | ReleaseGuard (read-only) | None |
| C7 | `docker compose --profile infra up -d postgres postgres-media redis` | **State-changing**: start only DBs+redis for controlled test | Healthy containers on 5432/5433/6379 | 60 s | **User approval + Codex sign-off** | Abort if any other service would start; never run `down` first in same command |
| C8 | `npx prisma migrate status` (with current `.env`) | Verify DB reachable + migration state (Prisma 5.x read-only command) | "Database schema is up to date" or concrete error | 30 s | User approval (touches DB connection) | Abort on schema-drift prompts; never run `migrate reset`/`deploy` without separate approval |

Ordering proposal: C6 → C3 → C2 → C1 → C4/C5 → C7/C8 (cheapest, least-authority first).


---

## 9. Recorded gaps and limitations

- **`.env` contents unknown.** Existence only (393 bytes, untracked, mtime Oct 4). Because H1 (downgraded to *Medium — unverified* in Rev 2) hinges on `DATABASE_URL`, the audit cannot close the primary question statically. **No §8 command closes H1** (Rev 3): C1 extracts variable **names only** — no host, credentials, or URL correctness; C5 may capture the connection error, but an observed error does not by itself prove which specific misconfiguration caused it (wrong host vs wrong db/user vs wrong instance); C4 yields evidence only if the backend is listening (F1). Future separately authorized local diagnostics could validate connection properties and emit only sanitized or boolean results without exposing credentials. No such diagnostic was executed; the current evidence does not establish the root cause.
- **`logs/*.log` unread.** Names listed only (`backend.log`, `backend-dev.log`, `frontend.log`, `flutter.log`, `flutter-pubget.log`, …). The actual historical error text therefore remains unverified.
- **Bodies not read:** `lib/mediaDb.ts`, `lib/locationCache.ts`, `lib/jwt.ts` (export lines only), `lib/cache.ts` (not opened), `run_dev_web.sh` (referenced at `server.ts:441`, not located/read in this task's allowed set).
- **Compose line-detail caveats:** postgres/postgres-media *healthcheck command bodies* were seen only as block markers (`docker-compose.yml:47,75`); the postgres block `:31–53` was read in a prior pass and is cited at block level.
- **Session degraded mode:** no gstack telemetry was available; the gstack-investigate workflow was applied manually per `.clinerules/06-gstack-standards.md` (advisory hooks not enforced here).
- **Historical doc is narrative, not reproducible:** its runtime transcript cannot be re-derived statically; all §5 items remain claims.
- **`docs/memory/decision-history.md` not appended by this task:** the handoff restricts output to this report; the coordinator/Codex should log this audit there if desired.

## 10. Acceptance criteria mapping and closure

| # | Acceptance criterion (handoff) | Where satisfied |
|---|---|---|
| 1 | Port map with evidence | §3 (Maps A–D + cross-check §3.5) |
| 2 | Startup side effects / process lifetime / readiness | §4.1–4.3 (sequence, fatal/non-fatal, pid/trap, no-restart, health-vs-ready) |
| 3 | Historical observations separated from static facts | §5 (explicitly labeled unverified) |
| 4 | Ranked hypotheses, no runtime root cause claimed | §7 (H1–H6 + explicit statement) |
| 5 | Proposed future commands with purpose/timeout/authority/stop conditions | §8 (C1–C8, none executed) |
| 6 | Recorded gaps | §9 |

**Definition of Done (per `.clinerules/01-core-rules.md`, scoped to this read-only audit):**
- [x] Zero runtime execution — only `git` read-only, `grep`/`sed`/`ls` file reads (evidence above).
- [x] No edits outside this report; no commits, pushes, deployments, migrations.
- [x] `.env` contents and `logs/` contents never read; forbidden paths (`lib/matching/`, chat files, `src/`) untouched.
- [x] Every factual claim carries a `file:line` citation or is explicitly marked a gap.
- [x] New behavior: none (audit-only), hence no new tests required; Prisma remains 5.x (`package.json:34`).
- [ ] **Pending human/Codex acceptance** — this report is evidence, not approval; any follow-up implementation requires a new authorized task.

*End of R01 static audit. Prepared by the DevOps & Release-Control Agent (ReleaseGuard) for independent Codex review; completion of this task is the report itself, not a fix.*
