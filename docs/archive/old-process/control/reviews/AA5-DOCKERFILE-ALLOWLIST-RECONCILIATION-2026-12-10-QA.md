# AA5 — Independent QA: Dockerfile / allowlist reconciliation

**Verdict:** `ACCEPTED_STATIC` — documentary reconciliation only; the
implementation/release state remains `BLOCKED`.

**Lane:** AB  
**Independent reviewer:** QA Acceptance (separately dispatched)  
**Role / skill read:** QA Acceptance Coordinator / `neighborly-quality` 0.1.0  
**Scope:** public Dockerfile and `.dockerignore` metadata plus the two named
AA5 documents. No Docker/build/test/runtime/DB/code/manifest/schema/AA2 or
support-policy action was performed.

## Inputs independently checked

| Input | SHA-256 | Result |
|---|---|---|
| ReleaseGuard reconciliation | `dad961d4855ab552fe437e3ef436497ae839399d4201fa0a27a4c43de3a42d36` | exact supplied hash matched |
| Prior accepted-static allowlist | `cb3d5173bd16947905e259b00a5a49d08e1a35bbdfa9d27e3910c04c5393e504` | exact supplied hash matched |
| Root `Dockerfile` / `.dockerignore` | `4edcd7daf0a550306096d6ef8752000fe8386a992d9cee719056b3c5c569e7f0` / `623b2d5d880d379aa7266507742ba3b8997dbef2a8d52fc0110c3eadfc56ab42` | matched reconciliation |
| `frontend/Dockerfile` / `.dockerignore` | `b4df3fe31c5e0e5c1283f703ef26a2920525f4a1dbc1a2ba858d8b5fdfdd3b6e` / `7a6016e40fa5cba50ffaa993d256d9aa78dabbebb57d5bf2eeacbdd11a8049f9` | matched reconciliation |

## Independent static findings

1. Root metadata contains `COPY package*.json`, `COPY frontend/package*.json`,
   `COPY prisma`, then `COPY . .`. Its production stage also copies the entire
   builder workspace: `COPY --from=builder /app /app`.
2. Frontend metadata contains `COPY package*.json` then `COPY . .`; production
   copies derived `node_modules` and `dist` from its builder.
3. The root ignore metadata excludes several classes, including `.env*`,
   credentials, logs and `uploads`, but does not prove exclusion of `docs`,
   `backups`, `private-uploads`, or an unlisted future root path. The frontend
   ignore metadata likewise cannot convert its broad copy into a finite
   allowlist.
4. The ReleaseGuard document accurately classifies both broad copies and the
   root builder-to-runtime workspace copy as `REJECT / UNKNOWN`; it does not
   grant a build, runtime, schema/support, AA2, candidate, rollback or release
   permission. Unknown frontend source paths and derived-artifact provenance
   remain explicitly blocked.

## Acceptance basis and limitation

The reconciliation meets its stated documentary acceptance threshold: it names
every observed `COPY` source class, preserves fail-closed treatment for
unnamed paths, and records the precise staging/finite-manifest gap and next
owner. This QA verdict accepts the accuracy and boundary of that *report*, not
the current Docker contexts.

**Tests:** `0`; prohibited and not implied by a static QA review.  
**Independent QA gate:** static/documentary only; no T1–T5 product gate passes
are claimed.

## Remaining blocker and next owner

**ReleaseGuard** must receive separately scoped authority to produce a finite,
reviewable staged-context manifest and reconcile every future `COPY`/`ADD`
source to it. A later independent QA review must verify fail-closed absence of
docs, backups, uploads/private-uploads, credentials, logs, and an injected
unlisted path, plus minimized runtime contents and derived-artifact
provenance. Until then all build/runtime execution and release decisions remain
`BLOCKED`; AA2 and all schema/support decisions remain outside this result.
