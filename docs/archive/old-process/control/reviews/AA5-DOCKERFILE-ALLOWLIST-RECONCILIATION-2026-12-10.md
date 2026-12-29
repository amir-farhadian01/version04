# AA5 — Dockerfile / allowlist reconciliation

**Status:** `BLOCKED / DOCUMENTARY ONLY`  
**Lane:** AB · **Owner/executor:** ReleaseGuard · **Skill actually read:** `neighborly-quality` 0.1.0  
**Scope:** Docker build-context path metadata only. No Docker/build/test/runtime,
source, manifest, schema, AA2, support-schema, Git-write, or release action.

## Fixed context

| Evidence | SHA-256 |
|---|---|
| Accepted-static allowlist design | `cb3d5173bd16947905e259b00a5a49d08e1a35bbdfa9d27e3910c04c5393e504` |
| AA5 decision packet | `e1a3fad0ff8f66f34c8a4174488447ceaf833d382da8339026e22335ca06b2c0` |
| AA5 553-input inventory | `0366141fd6cbf9345b04cfe71d4e8c6026b2e9a1dac543499917e30fba733ace` |
| Root `Dockerfile` / `.dockerignore` | `4edcd7daf0a550306096d6ef8752000fe8386a992d9cee719056b3c5c569e7f0` / `623b2d5d880d379aa7266507742ba3b8997dbef2a8d52fc0110c3eadfc56ab42` |
| `frontend/Dockerfile` / `.dockerignore` | `b4df3fe31c5e0e5c1283f703ef26a2920525f4a1dbc1a2ba858d8b5fdfdd3b6e` / `7a6016e40fa5cba50ffaa993d256d9aa78dabbebb57d5bf2eeacbdd11a8049f9` |

Only Dockerfile, ignore-file, path-name, and hash/config metadata were read.
The listed packet and inventory hashes are context references, not a new
candidate or a claim that their inputs remain immutable.

## Path-by-path reconciliation

| Build context / Dockerfile source path | Build or runtime effect | Allowlist class | Current result |
|---|---|---|---|
| root `package*.json` | root dependency install | root build input | `INCLUDE` — explicitly named; final file expansion still must be frozen |
| root `frontend/package*.json` | frontend dependency install | client build input | `CONDITIONAL` — explicitly named, but exact client stage/source boundary is not frozen |
| root `prisma` | client generation before broad copy | database build input | `CONDITIONAL` — entire directory is copied; schema/migration versus any other member is not reconciled and no schema decision is made |
| root `.` (`COPY . .`) | development and builder receive every non-ignored root-context path | only named necessary source/config may be included | `REJECT / UNKNOWN` — a broad copy overrides the proposed explicit boundary |
| builder `/app` to root production `/app` | runtime receives the full builder workspace, not a minimized runtime set | runtime inputs must be separately named | `REJECT / UNKNOWN` — broad copied paths can persist into runtime |
| frontend `package*.json` | standalone frontend dependency install | client build input | `INCLUDE` — explicitly named; exact expansion must be frozen |
| frontend `.` (`COPY . .`) | standalone frontend builder receives every non-ignored frontend path | only proven client source/assets/config may be included | `REJECT / UNKNOWN` — broad copy; this review did not inspect source contents to prove necessity |
| frontend builder `node_modules` and `dist` to production | derived runtime artifacts | provenance-required derived output | `UNKNOWN` — no build/output provenance was produced; this is not an input allowlist approval |

## Exclusion check and exact gap

The root ignore file excludes `node_modules`, `dist`, `.env`/`.env.*`,
`.agent-credentials`, `*.log`, `uploads`, Flutter, and named frontend outputs.
It does **not** establish exclusion of root `docs`, `backups`, `private-uploads`,
or any other future/unlisted root path. Therefore root `COPY . .` is directly
incompatible with the accepted-static design's `docs/**`, `backups/**`,
uploads/generated-data, secret, and unenumerated-path exclusions.

The frontend ignore file excludes selected dependency/output/test-report and
environment/log classes, but its `COPY . .` still admits every remaining
frontend path. No source-content examination occurred, so all remaining
non-manifest frontend paths are `UNKNOWN → EXCLUDE`, not silently approved.

**Precise open gap:** neither Dockerfile has a reviewed staged-context boundary
or a finite, source-path allowlist. Root production additionally copies the
whole builder workspace into runtime. A denylist cannot demonstrate that
docs/recoveries/user data/future paths are absent.

## Required next owner and acceptance

**Next owner:** ReleaseGuard, only after Amir authorizes a separately scoped
Dockerfile/context change and names the CI/release owner for the staging step.
That owner must provide a generated, finite path manifest for each context;
unlisted paths fail closed. The future decision on whether Prisma migration
files are build, runtime, or neither remains separate and is not a support
schema decision.

Independent QA may mark this reconciliation `ACCEPTED_STATIC` only if it
recomputes the five source hashes above and confirms: (1) every `COPY`/`ADD`
source has a finite matching allowlist entry; (2) neither Dockerfile uses a
repository-root broad copy unless its context is a independently proven staged
allowlist directory; (3) root runtime contains only explicitly approved runtime
paths/artifacts; (4) docs, backups, uploads/private-uploads, credentials,
logs, and an injected unlisted path are absent/fail closed; and (5) client
derived artifacts have separately recorded provenance. Otherwise reject.

**Tests/builds:** `0` (prohibited by scope).  
**Release verdict:** `BLOCKED`; this does not approve a candidate, release,
rollback, AA2, support schema, or runtime configuration.
