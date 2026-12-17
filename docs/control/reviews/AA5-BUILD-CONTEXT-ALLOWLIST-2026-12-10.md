# AA5 — Build Context Allowlist (ReleaseGuard)

**Status:** `DESIGN-ONLY / NOT RELEASE APPROVAL`  
**Lane:** AB · **Scope:** AA5 Build/config/client · **Reviewer:** ReleaseGuard (DevOps)

## Context Pack and evidence boundary

This is a metadata-only review. No content was read from `docs/`, `backups/`,
`uploads/`, `.env*`, `.agent-credentials/`, `logs/`, nor any secret/data file.
No build, test, Docker/DB action, Git write, deploy, AA2 work, or support-schema
decision was performed.

| Source / observed metadata | SHA-256 / result |
|---|---|
| AA5 packet (coordinator-supplied) | `e1a3fad0ff8f66f34c8a4174488447ceaf833d382da8339026e22335ca06b2c0` |
| AA5 inventory (coordinator-supplied) | `0366141fd6cbf9345b04cfe71d4e8c6026b2e9a1dac543499917e30fba733ace` |
| `Dockerfile` | `4edcd7daf0a550306096d6ef8752000fe8386a992d9cee719056b3c5c569e7f0` |
| `.dockerignore` | `623b2d5d880d379aa7266507742ba3b8997dbef2a8d52fc0110c3eadfc56ab42` |
| root `package.json` / `package-lock.json` | `9b9a1d0bc4a7cd100d98cbd03039dbac071e82a8e833a000ab8951d6be12540b` / `2f79e56838765745e720ade0d92757d7353bd21f98686913487799f79d9ddc0b` |
| `server.ts` | `b2542ec9d375734a6001c853815656cbf4d8e8dad2b49684a781d52d84a83eca` |
| `prisma/schema.prisma`; `prisma/migrations/*/migration.sql` | `a9cbfe9c0ba72b0cc9f8b3d4e866b1df97a8eda2486152c3f146a22f442391b2`; path set is inventory-bound |
| `frontend/package.json` / lock / `vite.config.ts` | `aae01873f2f035834ce967849155475bd2d6d4ed0b7fb561fb52f377428a4a19` / `7c7b75b1616443bebba6bcef1a90c375fb46376cd57daea249cae59211fd5369` / `392d9a44c7e0c2e6da5cc6f274fd7bea700e71113e2fce13f291f30638b4e9a2` |
| `frontend/admin/{postcss,tailwind,tsconfig,vite,vitest}.config` (or `tsconfig.json`) | path present; hashes captured in AA5 inventory; `frontend/admin/package.json` is `MISSING` |

## Finding and proposed allowlist

The current Dockerfile fingerprint must be treated as a **broad-context risk**
while it contains/depends on `COPY . .`; `.dockerignore` is a denylist control,
not a proof that new/renamed sensitive paths cannot enter the context.

**Recommended next implementation (not applied here):** build from a staged,
ephemeral directory prepared by CI/release tooling. Copy only an explicit
allowlist into that directory, then retain the Dockerfile's source paths only
after they have been reconciled to this list. This is preferred to maintaining
only exclusions around `COPY . .`.

| Class | Staged-context rule | Decision |
|---|---|---|
| Root build inputs | `Dockerfile`, root package manifest/lock, `server.ts`, and only named runtime source/config paths required by the reconciled Dockerfile | `INCLUDE`, subject to source-path reconciliation |
| Database build input | `prisma/schema.prisma` and named `prisma/migrations/*/migration.sql` only if image build/runtime explicitly requires them | `CONDITIONAL`; migration ownership is not decided here |
| Client build inputs | `frontend/package.json`, lock, named public configs, and only client source/assets proven necessary by the client build stage | `CONDITIONAL`; admin manifest is currently `MISSING` |
| Documentation and recoveries | `docs/**`, `backups/**` | `EXCLUDE` |
| User/generated and operational data | `uploads/**`, `logs/**`, `coverage/**`, temporary/cache directories | `EXCLUDE` |
| Credentials/secrets | `.env`, `.env.*`, `.agent-credentials/**`, key/certificate files, secret-manager exports | `EXCLUDE` (fail closed) |
| Everything else | Any unenumerated path, including future top-level directories and build-generated output | `UNKNOWN → EXCLUDE` until a named owner supplies purpose, stage, and necessity |

An explicit `COPY` list is acceptable **only** when it is generated/reviewed from
the same allowlist and fails on an undeclared source path. A staged directory is
the safer default because it makes accidental broad input impossible even if a
future Dockerfile reintroduces `COPY . .`.

## Independent QA acceptance / rejection

QA may review this document only; this is not execution verification.

**Accept** iff an independent reviewer can: (1) reproduce the document and
source hashes from the named metadata paths; (2) identify every Dockerfile
source path as a matching allowlist entry; (3) prove the staged directory has
no `docs`, `backups`, `uploads`, secret, credential, or log path; (4) see a
fail-closed result for an injected undeclared path; and (5) mark all UNKNOWNs
as unresolved rather than silently included. **Reject** if `COPY . .` remains
against repository root without an independently enforced staged boundary, if
an input lacks an owner/necessity, or if an excluded class is present.

## Open decisions and handoff

1. Reconcile actual Dockerfile source paths without reading secrets and name
   the CI/release owner of the staging step.
2. Decide whether Prisma migration files belong to build image, runtime image,
   or neither; this note makes no schema/support decision.
3. Resolve the missing `frontend/admin/package.json` as `intentionally absent`
   or provide the named manifest path; do not infer it.
4. QA must calculate and record the final file SHA-256 when it independently
   reviews this note. No release approval is implied.

**ReleaseGuard verdict:** `BLOCKED` — a design is supplied, but source-path
reconciliation and independent QA evidence are still absent.
