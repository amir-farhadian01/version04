# AA5 — Build preflight and rollback prerequisites proposal

**Status:** `PROPOSAL_ONLY / PROVISIONAL_BLOCKED`  
**Lane:** AB · **Coordinator:** Codex · **Contributors:** DashboardProbe and ReleaseGuard · **Skills:** `neighborly-quality` 0.1.0  
**Scope:** local HP/WSL, static non-sensitive metadata and existing documentary evidence only. No build, test, Docker, DB, migration, network, Stripe, rollback, CI, code/config change, Git action, or AA2 action occurred.

## Exact context

| Input | SHA-256 | Use |
| --- | --- | --- |
| Finite build proposal | `41844d97a7969a0ccaaf92bf8afefed96ce9ddbffa3a5a620ec33f20a12b1e83` | Current source/migration proposal; not a manifest. |
| Independent QA of that proposal | `bb27fb41103dd4e770733ec245b80e93fa1e9ccd4028b567cd74d5735fab5650` | Documentary accuracy only. |
| Local 384 classification | `5d041c6c41a09234d60d8fd11db673979e8d18939af4f14bd5c004a5fe5f8ee2` | Per-item baseline; not repeated here. |
| Dockerfile reconciliation | `dad961d4855ab552fe437e3ef436497ae839399d4201fa0a27a4c43de3a42d36` | Confirms current broad `COPY . .` boundary remains unfit. |

## Frontend scope options — DashboardProbe static evidence

| Option | Confirmed local evidence | Missing / stop condition | Status |
| --- | --- | --- | --- |
| **Web-only** | `frontend/index.html` names `/src/main.tsx`; `frontend/package.json`, lock, TypeScript and Vite configs exist. `frontend/tsconfig.json` includes `src`. No local Vite alias/path mapping is evidenced. | `frontend/public/` is absent; image/media use runtime URLs and Google Fonts imports, so asset closure is unknown. `frontend/dist` and `node_modules` are derived and excluded. There is a count discrepancy: the previous summary says 117 web sources, but its stated 92 entry-reachable plus 26 tsconfig-only equals 118. | `BLOCKED` until the exact web source/asset/config closure is reconciled. |
| **Web + admin** | Adds `frontend/admin/index.html`, `frontend/admin/src/main.tsx`, `frontend/admin/vite.config.ts`, `frontend/admin/tsconfig.json`, and 29 admin source candidates. Admin uses relative imports; no local alias is evidenced. | `frontend/admin/package.json` and lockfile are absent; standalone admin dependency/package provenance is unknown. `frontend/admin/dist` is derived and excluded. | `BLOCKED`; do not select this option or infer a package manifest. |

**Backend boundary:** neither option authorizes a backend context. The 146 frontend source candidates remain excluded from backend. The current root broad copy is not evidence of membership.

## Confirmed recovery evidence versus gaps

| Subject | Confirmed documentary evidence | Missing / not proven |
| --- | --- | --- |
| Historical image reference | `backups/staging-20261130T053600Z/rollback-images.txt` records API `sha256:ca3c5c3c9591540a6695f2582996b5fc07a3f389d88a715ab3878d4509da600f` and frontend `sha256:7d022be13cae142bfc881ec1b91c96d3b8a52277c8b55896a2be7bf592fd7b65`. | OCI revision, accepted-candidate linkage, canonical retrievable location, read access and retrieval verification. |
| Schema state | `release-manifest.json` documents 68; local migration metadata has 70; `schema.prisma` fingerprint was recorded in AA5. | Owner-selected coherent span, prior-to-candidate compatibility map, data-preservation proof, and recovery proof. |
| Current proposal identity | The four context hashes above identify documents only. | A frozen candidate, complete inputs/config/lock/generated-client digest, output artifact digest, issuer/date, or dirty/untracked disposition. |

## Required preflight before any separately authorized build or recovery exercise

1. **Freeze identity:** name the non-payment route boundary, then freeze every source/config/lock/schema/migration/generated-client input with SHA-256, ordered migration list, base-image and output-artifact digest, issuer/date, and dirty/untracked disposition. Any byte drift stops the attempt and requires a new QA review.
2. **Prove retrieval/access:** record an accepted-prior artifact's immutable OCI digest, canonical retrievable location and a separately authorized read-only retrieval result. Labels, HEAD and tags do not substitute.
3. **Map schema compatibility:** after the owner chooses an exact 68 or pinned 70 span (including the support boundary), map prior schema to candidate schema and record forward/backward expectations for booked tuple, job and audit data. No shared-schema downgrade is proposed.
4. **Authorize isolation separately:** before a future recovery exercise, Amir must name a disposable environment, synthetic fixture, allowed image/schema pair, egress boundary, cleanup owner and stop boundary.

## Mandatory stop criteria

Stop as `BLOCKED` if any frozen digest drifts; the prior artifact/location is absent or unreadable; the 68/70/support boundary or schema compatibility is undecided; generated client differs from frozen schema; the frontend source-count discrepancy, asset/config closure, or admin package/lock remains unresolved; isolation/synthetic cleanup cannot be proven; any step needs shared/live DB, Stripe, external system or a secret; or QA cannot inspect the exact evidence.

## Later independent verification — not performed now

QA Acceptance must rehash the frozen manifest, check finite path completeness and sensitive-path exclusion, verify artifact identity/location, review the schema/migration map and stop criteria. Only after separate disposable authorization may it independently evidence the approved prior artifact against the approved scratch schema and verify preservation of booked tuple/job/audit plus teardown. That would be recovery-compatibility evidence, not release acceptance.

## Decisions deliberately left to the owner

- Amir: non-payment pilot route boundary; exact 68 versus 70 migration set and `MIG-070` support boundary; accepted-prior reference and future disposable-recovery authority.
- Named frontend/admin packaging owner: whether and how an admin package/lock is supplied.
- Named CI/staging-context owner: any later staged-context generation/reconciliation.

**Next action:** resolve the four owner decisions above; ReleaseGuard may then prepare a new finite freeze for independent QA. No rollback, build or CI action follows from this proposal.
