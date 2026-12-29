# AA5 decision inputs — proposed unpaid booking candidate

2026-12-09. Lane AB / AA5; **DECISION_INPUTS_ONLY, NOT A RELEASE OR ROLLBACK CANDIDATE**. Independent review: **PENDING**; separate QA owns its [review](../../reviews/AB-AA5-DECISION-INPUT-2026-12-09-QA.md). [Gateway intake](../../tasks/SPECIALIST-CYCLE-001.md#aa5-decision-input-package--2026-12-09) owns scope; [BOARD](../../BOARD.md) still routes through Lane AB. Do not replace earlier evidence or treat this snapshot as acceptance.

## Recover and decide

Owner outcome: ordinary request → eligible invitation/offer → intentional customer selection → durable booking and bilateral reopen, without payment. Per [Mandate §C](../../PRODUCT-MANDATE-2026-11-23.md#c-current-release-scope), full capacity refuses the requested fixed-time booking and preserves order/offers for another choice. Waiting or exhaustion is not booking. `contracted` in current implementation is not proof of a formal contract, payment or completion (Lane S/T). Stripe, paid progression, completion, live support intake, AA2 post-acceptance eligibility changes, and frontend integration are **EXCLUDE PROPOSED**. Existing unmodified paths may be present in source; this does not grant their activation.

Evidence basis, not rerun: [PG-001](../../reviews/BACKEND-PILOT-PG-001-2026-12-06.md) supports seeded selection/reopen; the later lifecycle entry in [the task](../../tasks/SPECIALIST-CYCLE-001.md) supports only its pinned synthetic inputs. Lane I/J/W/X records capacity/recovery/retry, Q clean restart and S/T booking/formal-contract separation. Those are bounded historical checks, not current packaged bytes or migration recovery. **AA2 remains HELD**; its API-contract and licensed Ontario counsel approvals remain open. This package neither approves that contract nor gives legal advice.

## Current-byte identity and provenance

Checkout `/home/amir/version04`; branch `release/staging-20261130`; HEAD `e859e93e094a77a69ba95c912267b334c24cd63c` plus inherited dirty/untracked files. [Input inventory](AB-AA5-INPUTS-2026-12-09.json), SHA-256 `0366141fd6cbf9345b04cfe71d4e8c6026b2e9a1dac543499917e30fba733ace`, records **553 raw-byte inputs** and origin (`tracked_clean`, `tracked_dirty`, `untracked_local`, `generated_local_ignored`) per file. All listed bytes were rehashed before this packet; input drift stops writing. These names/hashes recover identification, **not missing bytes**: the checkout is their current retrievable source, not an immutable archive. No accepted executable is frozen.

| Input | SHA-256 | Origin / decision relevance |
|---|---|---|
| `release-manifest.json` | `d689df6ccbd5b3cbb79b73dad5215443f54c2302426d270c0eebf88ab6bacafd` | `tracked_clean` |
| `prisma/schema.prisma` | `a9cbfe9c0ba72b0cc9f8b3d4e866b1df97a8eda2486152c3f146a22f442391b2` | `tracked_dirty` |
| `prisma/migrations/20261206153000_add_order_submit_match_outcome/migration.sql` | `30e11c74d0ffb9627176cd49b145f5af7d0193900da0d4382d540ca7e81908c9` | `untracked_local` |
| `prisma/migrations/20261208182000_add_pilot_support_case/migration.sql` | `071aa4a86d836c6660e70d86bd5917e85cdcd7fb63342afabb227e4abc7a86c4` | `untracked_local` |
| `Dockerfile` | `4edcd7daf0a550306096d6ef8752000fe8386a992d9cee719056b3c5c569e7f0` | `tracked_clean` |
| `package-lock.json` | `2f79e56838765745e720ade0d92757d7353bd21f98686913487799f79d9ddc0b` | `tracked_clean` |
| `frontend/package-lock.json` | `7c7b75b1616443bebba6bcef1a90c375fb46376cd57daea249cae59211fd5369` | `tracked_clean` |
| `node_modules/.prisma/client/schema.prisma` | `7357635dd7fc8f8a85714203140f875d8583c2bc95adf036395222be1481e6fc` | `generated_local_ignored` |

The unchanged release manifest names **68 migrations**, latest `20261126120000_add_custom_intake_forms_and_order_line_items`; disk has **70 migration.sql files**: 68 tracked-clean plus exactly the two untracked additions below. Inventory pins all 70, not merely the count. No manifest has been updated and no migration applied. Historical support evidence with migration fingerprint `112b8e1…` is not asserted to match current raw support SQL `071aa4a8…`; no silent normalization substitutes for raw provenance.

## Exact schema and associated-input decisions (proposals, not owner consent)

| Addition / associated input | Classification | Reason and default |
|---|---|---|
| `Order.lastSubmitMatchOutcome String?` / SQL `20261206153000_add_order_submit_match_outcome` / existing `routes/orders.ts` receipt writes and owner reads / submit outcome tests | **INCLUDE PROPOSED** | Required to retain supported initial failure/no-eligible distinction after reopen; existing orders remain NULL, no inferred result or backfill. Keep current status/access fences and preserve immediate receipt. This does not reopen AA2. |
| `PilotSupportStatus` enum (`open`, `in_review`, `resolved`) | **OWNER_DECISION** | SQL support dependency; default retain only as inert additive compatibility footprint in the current 70-input proposal, not live workflow approval. |
| `PilotSupportCase` model, order primary/FK, nullable assigned-operator FK and status/default; SQL `20261208182000_add_pilot_support_case` | **OWNER_DECISION** | Separate bounded support data, not legacy Ticket or dispute/payment. Default retain schema for a coherent current-byte 70-migration proposal with route disabled outside test; do not enable real intake. |
| `Order.pilotSupportCase` relation | **OWNER_DECISION** | Prisma relationship to above table; cannot independently exclude while claiming unchanged schema/client. Same default as support model. |
| `User.assignedPilotSupportCases` relation | **OWNER_DECISION** | Inverse operator relation; no independent permission grant. Same default as support model. |
| `lib/pilotSupportPolicy.ts`, `lib/pilotSupportStore.ts`, `routes/pilotSupport.ts`, server import/mount call and policy test | **EXCLUDE PROPOSED from live feature scope; current source snapshotted** | Route source requires `NODE_ENV=test`, explicit enabled flag and operator. Retain this guard; do not activate or assert actual staffing/containment. Physical source removal is **not performed** or presumed. |
| Existing booking/capacity/selection/runtime inputs, including inherited matching edits | **INCLUDE PROPOSED for only the unpaid ordinary path** | Current input hashes identify existing implementation, not new authority over protected code or unresolved AA2 policy. Test hashes identify evidence inputs, not passed tests this round. |

**No fabricated 69-migration candidate:** excluding support schema requires separately scoped coherent source/schema/client selection and new hashes. The current file is 70-migration schema. Current bytes cannot simultaneously be claimed unchanged and support-free. Retaining schema is not permission to run it or expose support. Every schema addition in the current diff is classified above; no other schema change was found in that diff.

## Build/config/client boundary to freeze later

`Dockerfile` installs root and frontend lock graphs, generates Prisma from copied schema, then `COPY . .`; it builds both customer and admin web (`npm run build`, `build:admin`) before copying the builder workspace into production, whose API runs `node --import tsx server.ts`. There is no demonstrated backend-only npm build or immutable API output here. Frontend Dockerfile, package/lock, Vite/TS configs, safe port registry, release-workflow and manifest-validator inputs are pinned in inventory; no scripts ran. Missing optional `frontend/vite.config.admin.ts` is recorded, not invented; admin's actual config is under `frontend/admin/`.

**Important concrete gap:** installed generated-client schema SHA `7357635d…` differs from source schema SHA `a9cbfe9c…` even after diagnostic LF normalization; it has the outcome field but lacks `PilotSupportCase`. Local Prisma and `@prisma/client` metadata both say **5.22.0**. Therefore the installed generated client is not proven aligned to the 70-migration schema. No regeneration occurred. Docker's future generation step may produce another client; without building, this package makes **no claim** its final client is stale or current. Generated JS/package/schema hashes identify only inspected local metadata, not complete engine/binary/dependency provenance.

Inventory is **not complete Docker build-context approval**: `.dockerignore` excludes environment/credential/log/upload paths and dependencies, but broad `COPY . .` can copy other unreviewed repository material. Root docs/backups and arbitrary future files are not approved inclusion merely because present. Before a build, ReleaseGuard must obtain an exact secret-safe context/inclusion manifest, pin base image digests, source/lock/compiler/generated client/config and output artifact. Existing declared payment modes or defaults are not proof of effective runtime settings. No .env values, credentials, signing material or private records were read or embedded.

Historical local rollback labels name API `sha256:ca3c5c3c9591540a6695f2582996b5fc07a3f389d88a715ab3878d4509da600f` and frontend `sha256:7d022be13cae142bfc881ec1b91c96d3b8a52277c8b55896a2be7bf592fd7b65` at `backups/staging-20261130T053600Z/rollback-images.txt`. The existing Lane AB finding is preserved: no accepted-prior-artifact/schema linkage, retrieval proof or disposable backward-compatible recovery proof. This round did not inspect Docker or retrieve images. Restart evidence is not rollback evidence.

## Owner-only decisions with recommended defaults

1. **Approve this unpaid product boundary for the next candidate definition?** Default: request-to-booking/reopen and capacity alternative only; exclude payment/completion/formal-contract assertions, live support and AA2 behavior. This does not authorize packaging or execution.
2. **Retain the inert support schema in a 70-migration proposal, or request a separately scoped coherent support-free candidate?** Default: retain current 70-input snapshot as the decision baseline, keep support disabled; do not silently revise manifest to 70 or claim a nonexistent 69-input build. If support-free is chosen, ReleaseGuard/APIShield must propose exact file/schema/client scope first.
3. **Which exact prior accepted artifact and schema is the recovery reference, and is a separate disposable recovery exercise authorized after input freeze?** Default: no promotion/integration/rollback until that reference and bounded environment/fixture/cleanup scope are approved. If no accepted prior artifact exists, explicitly decide how a first accepted baseline will be established; do not relabel August tags as accepted.

Next handoff: QA Acceptance checks this packet and inventory only, then coordinator routes owner decisions. Future build, manifest correction, client regeneration, migration/recovery and any API/counsel review each require the applicable separate scope. Their absence remains explicit, not another generic blockage report.

## Receipt, static checks and limits

Actual executor: separate Codex `aa5_releaseguard`, existing `.agents/devops-release-agent.md` SHA `5f1c842ac9d380a732ed4bcee7be8bb09370a069460a1312042bf43a411afe09`; installed `neighborly-quality` **0.1.0**, `C:/Users/HP/.codex/plugins/cache/neighborly-local/neighborly-quality/0.1.0/skills/neighborly-quality/SKILL.md` SHA `83fa7a33af345ee9e5c6e437a9ea7e8c185f1f0780fb012dd91d69b16247ae8d`, actually read. Applied: unrun checks remain unverified; Five-Test Gate makes this a documentation-only deliverable pending separate review, not T1–T5 PASS. Governance, Mandate C, relevant Board/AB/AA5/AA2, Five-Test Gate and short context template were read; source/Dockerfile and manifest checks were read, not executed. Git used only read-only status/diff/metadata; raw SHA checks and JSON/link/whitespace inspection only. **0 builds/tests/services/DB/migrations/rollback/Stripe/Git writes/external contacts.** Owned changes: only this packet and inventory. Token/cost telemetry UNKNOWN; no paid trial.

Skill lesson: separate proposed product-feature activation, physical build-context bytes and schema compatibility footprint; count/HEAD or normalized hash cannot replace an exact raw input/provenance inventory. Record this distinction before requesting any build/recovery approval.
