# AA5 — Historical Git migration-source candidate

**Status:** `GIT_SOURCE_DELTA_PROVEN_STATIC / DEPLOYED_AND_ACCEPTED_SCHEMA_UNVERIFIED / HELD`  
**Lane:** AB · **Coordinator:** ReleaseGuard · **Specialist:** Prisma/schema  
**Scope:** local Git/object and non-private control-record metadata only. No rollback/artifact search, private-backup read, manifest/migration/code change, build, test, runtime, DB/Docker, network, Stripe, secret read, Git write, push or deployment occurred.

## Short context pack — pinned source identities

| Subject | Identity / SHA-256 | Static meaning |
| --- | --- | --- |
| Historical Git commit | `7bd8871ba10d5429ed878c2094308762cac8396b` | Commit, tree `7390492fdab9b7ae02ac56bad1f9ea17fed1d102`, parent `a0bacee91a5b33eb49c86c9bc62e2f4ec39c5160`; subject `Update release manifest for new migration`. |
| Historical ordered 68 source paths and raw-byte SHA-256 pairs | `dd6b1b7cf48da642c27794123c66ec5b84175ec54d1bb661d39b0acf0fc339f3` | Deterministic `path<TAB>sha256<LF>` aggregate from the commit tree. |
| Previously verified local ordered 70 list | `460a612152d74db3ca7c9737bdc6a66823a628e2ab88d78c7232891464d4a03e` | Same aggregate form, recorded in the prior 68/70 reconciliation. |
| Current release manifest | `d689df6ccbd5b3cbb79b73dad5215443f54c2302426d270c0eebf88ab6bacafd` | Count/latest declaration only; not a membership or acceptance record. |

## Exact Git-source comparison

The commit tree has 68 ordered `prisma/migrations/*/migration.sql` paths. The first 68 local path/SHA-256 pairs match it exactly in membership, lexical order and raw-file SHA-256; there are no Git-only paths and no changed shared files.

The current local 70-item list adds exactly these two paths after the historical 68:

| Local-only path | SHA-256 |
| --- | --- |
| `prisma/migrations/20261206153000_add_order_submit_match_outcome/migration.sql` | `30e11c74d0ffb9627176cd49b145f5af7d0193900da0d4382d540ca7e81908c9` |
| `prisma/migrations/20261208182000_add_pilot_support_case/migration.sql` | `071aa4a86d836c6660e70d86bd5917e85cdcd7fb63342afabb227e4abc7a86c4` |

The historical last entry is `20261126120000_add_custom_intake_forms_and_order_line_items/migration.sql`, SHA-256 `d9c8f047f8ccd2f571239dde7cdad352229a5c0d5eccc4317e25c7ed1cf3e77c`, which matches the manifest's stated latest ID. This proves a **Git-source** delta only.

## Acceptance/deployment linkage check

No local non-private release/control record explicitly links this commit, its 68-member list, or its aggregate digest to an accepted predecessor or deployed schema. The manifest itself states `migrationCount: 68` and that its check asserts count/latest; it has no member digest, deployment identity, acceptance decision, or artifact/schema linkage. Git ancestry/branch containment is historical topology, not deployment or acceptance evidence.

## Required next evidence

The release owner must supply a local or externally authorized immutable record that explicitly maps this exact commit or 68-item aggregate to the accepted predecessor artifact and its deployed migration state. Schema compatibility/recovery evidence remains a separate future requirement.

**Verdict:** the Git source delta is statically established; deployed/accepted schema status and compatibility remain unverified. AA5 and AA2 remain `HELD`.
