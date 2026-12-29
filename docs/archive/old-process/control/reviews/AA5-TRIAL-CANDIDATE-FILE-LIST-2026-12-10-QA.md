# AA5 — Independent QA: finite trial-candidate file list

**Verdict:** `ACCEPTED_STATIC` for documentary accuracy only.  The candidate
file list itself remains `PROVISIONAL_BLOCKED`; this is neither release,
rollback, build, runtime, schema, support-policy, nor AA2 acceptance.

**Lane:** AB  
**Independent reviewer:** QA Acceptance (separately dispatched)  
**Role / skill:** QA Acceptance Coordinator / `neighborly-quality` 0.1.0  
**Scope:** static filesystem metadata, hashes, and Dockerfile `COPY`/`ADD`
instructions only. No Docker/build/test/runtime/DB/API/Stripe/Git action was
performed and no sensitive-file content or hash was read.

## Exact reviewed artifact

| Artifact | SHA-256 | Result |
|---|---|---|
| Proposed finite file list | `6a9ea9e3ad0c008e4a0b643e70b6521ecc6e4cb3458e88bc95ca945381037fa7` | recomputed and matched |
| ReleaseGuard reconciliation | `dad961d4855ab552fe437e3ef436497ae839399d4201fa0a27a4c43de3a42d36` | context hash matches the list |
| Root `Dockerfile` | `4edcd7daf0a550306096d6ef8752000fe8386a992d9cee719056b3c5c569e7f0` | matches list basis |
| Frontend `Dockerfile` | `b4df3fe31c5e0e5c1283f703ef26a2920525f4a1dbc1a2ba858d8b5fdfdd3b6e` | matches list basis |

## Independent metadata findings

- All **19** allowlisted entries exist at their exact relative paths as regular,
  non-symlink files; each recomputed SHA-256 matches its JSON entry.
- JSON syntax is valid. There are **0** duplicate paths, **0** glob tokens,
  **0** absolute or `..` escape paths, and **0** paths under the excluded
  docs/backups/uploads/private-uploads/logs/environment/credential classes.
  No listed entry is described as a generated or absent output.
- Root Dockerfile sources are `package*.json`, `frontend/package*.json`,
  `prisma`, `.` and the builder workspace. Frontend sources are
  `package*.json`, `.`, `package.json package-lock.json`, and derived builder
  `node_modules`/`dist`; neither Dockerfile has an `ADD` instruction.
  Explicit package-file metadata is present. `prisma` is only partially named
  (`schema.prisma`); its 70 migration members are documented blocked, while
  remaining/undeclared members fail closed. Both `COPY . .` operations and the
  root builder-workspace copy remain documented `BLOCKED`, not covered by a
  directory or denylist. Derived frontend outputs are correctly not claimed as
  present inputs.

## Boundary and next owner

The document accurately labels **311** source-closure entries, **70** Prisma
migrations, and **3** missing/generated outputs as unresolved; sensitive/
operational and undeclared/future paths are intentionally uncounted metadata
classes and remain excluded. Thus the finite list is fit for static review but
incomplete by design: it must stay `PROVISIONAL_BLOCKED` until **ReleaseGuard
and the named CI/staging-context owner** receive separately scoped authority
to provide a complete finite source closure, decide Prisma runtime membership,
and reconcile it against every `COPY` source. No runtime test or release gate
passes are implied.
