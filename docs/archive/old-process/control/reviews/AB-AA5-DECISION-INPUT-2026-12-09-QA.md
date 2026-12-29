# AA5 decision-input package: independent static review

2026-12-09. **ACCEPTED_STATIC for package completeness and source consistency only.**
Reviewer: distinct Codex execution `/root/aa5_qa`, QA Acceptance; package author:
`/root/aa5_releaseguard`. Coordinator: `/root`. No product, build, recovery,
rollback, API-contract, legal or release acceptance follows. AA2 remains **HELD**.

## Exact reviewed delivery

- [Packet](../gateway/memory/AB-AA5-DECISION-INPUT-2026-12-09.md), SHA-256
  `e1a3fad0ff8f66f34c8a4174488447ceaf833d382da8339026e22335ca06b2c0`.
- [Inventory](../gateway/memory/AB-AA5-INPUTS-2026-12-09.json), SHA-256
  `0366141fd6cbf9345b04cfe71d4e8c6026b2e9a1dac543499917e30fba733ace`.
- [Gateway intake](../tasks/SPECIALIST-CYCLE-001.md#aa5-decision-input-package--2026-12-09),
  reviewed whole-file SHA `ad9096f402003db22c2267b38c56d91333a2399c922a7fc296a3e00a7c5842c8`.
  The first 129147 bytes independently hash to
  `19f7daac352ed11d1f50e003125f1c97582a506688cc79acaaca1fb762b1b357`:
  earlier task evidence was preserved and intake was appended. Later coordinator
  append-only routing is not covered by the whole-file hash above.
- Checkout `/home/amir/version04`, branch `release/staging-20261130`, HEAD
  `e859e93e094a77a69ba95c912267b334c24cd63c`, with inherited dirty/untracked inputs.

The packet's PENDING marker is its execution-time snapshot. This separate review
is the static verdict; neither source file was edited by the reviewer.

## Independently checked findings

| Check | Actual observation |
|---|---|
| Input identity | All 553 inventory SHA-256 values and byte lengths matched local files. A second pre-write hash pass found no input drift. No overlapping write was observed; this cannot prove the absence of an unknown outside writer. |
| Origin | Independent Git read-only metadata agreed for all entries: 523 tracked clean, 15 tracked dirty, 9 untracked local and 6 ignored generated-local metadata files. No origin mismatch. |
| Migration reconciliation | Manifest still names 68 and its latest migration is November 26. Disk and inventory both contain 70 migration.sql files: 68 tracked clean and exactly the two named untracked outcome/support additions. No manifest correction or migration execution was performed. |
| Schema coverage | Actual schema diff contains the outcome field, support enum/model and two inverse relations. The packet classifies all five additions and their two SQL migrations, with associated source inputs. No unsupported 69-migration artifact is claimed. |
| Proposal versus bytes | The outcome column is INCLUDE PROPOSED. Support activation is EXCLUDE PROPOSED; retaining its schema is OWNER_DECISION, default inert retention in the current 70-input proposal. Physical source removal or a coherent support-free alternative is explicitly future work, not fabricated. |
| Generated client | Source and installed generated schema differ even after line-ending normalization. Installed schema contains lastSubmitMatchOutcome but not PilotSupportCase; local prisma and @prisma/client metadata both say 5.22.0. This identifies a local alignment gap, not the result of an unexecuted future Docker generation step. |
| Build/config boundary | Read Dockerfile, .dockerignore and package scripts: root/frontend dependency graphs, Prisma generation, broad COPY . ., frontend/admin builds and TS API runtime match the packet. The inventory explicitly does not approve a complete secret-safe Docker build context, engine graph or base-image/output digest. |
| Product/gate consistency | Proposed request-to-booking/reopen boundary is unpaid; capacity refusal, waiting and formal-contract separation remain distinct. No post-acceptance eligibility fix, live support activation, AA2/API approval or Ontario-counsel approval is inferred. |
| Recovery/owner decisions | Three owner questions have explicit defaults: unpaid boundary, inert support schema versus separately coherent exclusion, and exact prior accepted recovery reference/future bounded authorization. Missing accepted OCI/schema/retrieval/recovery proof remains explicit. Identification hashes are not claimed to preserve absent executable bytes. |

## Actual inspection operations

Only documentation/source/metadata reads and the new review file were used:

- `Get-Content` for the delivery, governance/roles, Dockerfile, .dockerignore,
  schema/migrations, package scripts and relevant task/Board excerpts.
- `Get-FileHash` for packet/inventory/role/skill, and a PowerShell foreach over
  inventory entries comparing SHA-256 and file length, twice; no mismatches.
- Read-only WSL Git metadata: `git ls-files`, `git diff --name-only HEAD`,
  `git diff -- prisma/schema.prisma`, and `git rev-parse HEAD`.
- In-memory SHA-256 of the first 129147 task bytes, raw JSON inspection,
  schema text comparison, package metadata reads and Markdown local-link checks.
  Initial link inspection found only this not-yet-created review path; that
  planned target is fulfilled by this file. No other packet link was missing.

These are static document checks, **not application tests**. Tests/builds run: 0.
No DB/service/Docker/Stripe/migration/rollback, external contact, secret values,
package install, product code, Git staging/commit/push or deployment was used.
Only this review path was authored. Prior evidence was read, not rerun or
rewritten. T1-T5 and runtime readiness receive no PASS from this review.

## Role, skill and next owner

Actually read `.agents/qa-acceptance-coordinator.md`, SHA-256
`49222b9b0352a549abc12d15c9bf1ccff9c4deb76b5e9e28eadd318adaa51f02`;
installed `neighborly-quality` **0.1.0** at
`C:/Users/HP/.codex/plugins/cache/neighborly-local/neighborly-quality/0.1.0/skills/neighborly-quality/SKILL.md`,
SHA-256 `83fa7a33af345ee9e5c6e437a9ea7e8c185f1f0780fb012dd91d69b16247ae8d`.
Applied rule: a different reviewer checks exact files; document-only acceptance
does not stand in for five product gates or authority to execute recovery.

Next owner: coordinator records this bounded verdict in Lane AB/AA5 and routes
the three owner decisions. ReleaseGuard may prepare a later coherent freeze only
within its next authorized scope. API-contract and licensed-counsel decisions,
AA2, executable packaging and disposable recovery verification remain separate.
No correction is required for this documentary delivery.

Skill lesson: verify current raw hashes and Git origin independently, and keep
schema footprint, feature activation and executable recovery as separate claims.
