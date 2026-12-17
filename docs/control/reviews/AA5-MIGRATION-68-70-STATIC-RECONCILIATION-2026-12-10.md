# AA5 — 68/70 migration static reconciliation

**Status:** `HELD / SOURCE-GAP-BLOCKED`  
**Lane:** AB · **Coordinator:** ReleaseGuard · **Specialist:** Prisma/schema  
**Scope:** local non-sensitive metadata only. No rollback-artifact search, build, test, runtime, DB/Docker, network, migration execution, Stripe, secret read, or Git action occurred.

## Short context pack — pinned inputs

| Input | SHA-256 | What it can establish |
| --- | --- | --- |
| `release-manifest.json` | `d689df6ccbd5b3cbb79b73dad5215443f54c2302426d270c0eebf88ab6bacafd` | Declared directory, count and latest migration only. |
| `docs/control/gateway/memory/AB-AA5-INPUTS-2026-12-09.json` | `0366141fd6cbf9345b04cfe71d4e8c6026b2e9a1dac543499917e30fba733ace` | Existing ordered local migration metadata. |
| `docs/control/reviews/AA5-LOCAL-384-CLASSIFICATION-2026-12-10.json` | `5d041c6c41a09234d60d8fd11db673979e8d18939af4f14bd5c004a5fe5f8ee2` | `MIG-001` through `MIG-070` classification. |
| `docs/control/reviews/AA5-FINITE-BUILD-PROPOSAL-2026-12-10.json` | `41844d97a7969a0ccaaf92bf8afefed96ce9ddbffa3a5a620ec33f20a12b1e83` | Documentary migration proposal, not an accepted migration manifest. |

## Exact static comparison

The local ordered sequence of 70 `prisma/migrations/*/migration.sql` paths and SHA-256 values has aggregate digest `460a612152d74db3ca7c9737bdc6a66823a628e2ab88d78c7232891464d4a03e`.

| Compared source | Membership | Order | Per-file SHA-256 | Result |
| --- | --- | --- | --- | --- |
| Local 70 vs. AA5 gateway input snapshot | 70/70 equal | Equal | Equal | `MATCH` |
| Local 70 vs. `MIG-001`–`MIG-070` classification | 70/70 equal | Equal | Equal | `MATCH` |
| Manifest’s stated 68 vs. local 70 | Not representable | Not representable | Not representable | `SOURCE GAP` |
| Finite proposal vs. a specific 68 set | Not supplied | Not supplied | Not supplied | `SOURCE GAP` |

The two later local entries are present in both 70-item sources: `MIG-069` `20261206153000_add_order_submit_match_outcome` (SHA-256 prefix `30e11c…`) and `MIG-070` `20261208182000_add_pilot_support_case` (prefix `071aa4…`). Their presence does **not** establish that they are the two entries absent from the historical 68: the manifest has no membership list to compare.

## Why the 68 side cannot be reconciled

`release-manifest.json.database` contains only `migrationsDirectory`, `migrationCount: 68`, and `latestMigration: 20261126120000_add_custom_intake_forms_and_order_line_items`. It contains no ordered migration paths, IDs, per-file hashes, or aggregate sequence digest. The finite proposal correctly leaves all 70 migrations unresolved and names the two local additions only as owner-decision items; it does not supply an accepted 68 membership, order, or hashes.

Therefore no named 68-vs-70 set difference, ordering conclusion, or compatibility conclusion is recoverable from these inputs. In particular, neither the count nor the `latestMigration` value proves that the two local later migrations are the historical delta.

## Required next evidence

The release/manifest owner must provide an accepted, ordered 68-migration membership record with a path/ID and SHA-256 for every member (or an equally immutable sequence digest plus retrievable member list). ReleaseGuard can then perform a new static comparison. The owner must separately decide whether a coherent 70-member candidate is intended; that decision and any schema compatibility/recovery proof remain outside this reconciliation.

**Verdict:** `HELD / SOURCE-GAP-BLOCKED`. This is documentary reconciliation only; it neither proves migration/schema compatibility nor unblocks AA5 or AA2.
