# AA5 — Web count reconciliation (117 / 118)

**Status:** `DOCUMENTARY RECONCILIATION ONLY`  
**Lane:** AB · **Specialist:** DashboardProbe · **Skill:** `neighborly-quality` 0.1.0  
**Scope:** pinned local metadata and static import traversal only. No code/config change, build, test, Docker, network, private-data read, Git action, CI, AA2 or owner decision.

## Exact inputs

| Input | SHA-256 |
| --- | --- |
| Local 384 classification | `5d041c6c41a09234d60d8fd11db673979e8d18939af4f14bd5c004a5fe5f8ee2` |
| Finite build proposal | `41844d97a7969a0ccaaf92bf8afefed96ce9ddbffa3a5a620ec33f20a12b1e83` |
| Preflight/rollback proposal that surfaced the discrepancy | `9414ffd8029d1d7a497e2d20ab522a59da868233b34e3b36067f7e93a5120b25` |

## Reconciliation

The apparent `117` versus `92 + 26 = 118` conflict is a **domain-mixing error**, not a missing or duplicate pinned row.

| Domain | Pinned IDs | Source count | Static entry reachable | tsconfig-only | Reconciled total |
| --- | --- | ---: | ---: | ---: | ---: |
| Web | `SRC-195..SRC-311` | 117 | 92 | 25 | `92 + 25 = 117` |
| Admin | `SRC-166..SRC-194` | 29 | 28 | 1 | `28 + 1 = 29` |
| Both applications | `SRC-166..SRC-311` | 146 | 120 | 26 | `120 + 26 = 146` |

The lone admin `tsconfig`-only row is **`SRC-189` — `frontend/admin/src/pages/UtilityLinks.tsx`**. It belongs to the 26 shared `tsconfig`-only records, not to the 117 web rows. Thus the earlier wording that paired `117 web` with `92 + 26` combined different scopes.

## Static evidence and limits

- `frontend/src/main.tsx:3-5`, with `.js` specifiers resolved only to colocated `.ts`/`.tsx`, reaches 92 of the 117 pinned web rows.
- `frontend/admin/src/main.tsx:3-4` reaches 28 of the 29 pinned admin rows.
- Each application's `tsconfig.json` includes its `src` tree. This supports the `tsconfig` membership count only; it does not prove a successful build, dependency closure, asset closure, runtime behavior or release readiness.

## Effect

The correct statement is: **web `92 + 25 = 117`; admin `28 + 1 = 29`; total `146`.** This note changes no accepted prior artifact and must not be used to approve a build, select web-only/web+admin, resolve admin package/lock provenance, or clear asset/config closure.

**No owner decision is required for this arithmetic reconciliation.** The remaining real blockers are unchanged: finite web asset/config closure, the missing admin package/lock if admin is selected, the owner-selected non-payment backend boundary, 68/70 migration membership, and artifact/schema recovery proof.
