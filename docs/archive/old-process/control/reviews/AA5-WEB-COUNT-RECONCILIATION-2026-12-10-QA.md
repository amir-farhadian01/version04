# AA5 — QA Acceptance: web count reconciliation

**Verdict:** `ACCEPTED_STATIC` — documentary arithmetic and scope accuracy only; this is not build, release, runtime, rollback or five-gate acceptance.

## Exact reviewed artifact

| Artifact | SHA-256 | Result |
| --- | --- | --- |
| `AA5-WEB-COUNT-RECONCILIATION-2026-12-10.md` | `ae5c84ab374c6e54cf325e9b45b9f3acb69530820494087ad74dc756ce10fc1c` | Hash matched before review. |
| Local 384 classification | `5d041c6c41a09234d60d8fd11db673979e8d18939af4f14bd5c004a5fe5f8ee2` | Pinned input re-counted. |
| Finite build proposal | `41844d97a7969a0ccaaf92bf8afefed96ce9ddbffa3a5a620ec33f20a12b1e83` | Static reachability totals matched. |
| Preflight/rollback proposal | `9414ffd8029d1d7a497e2d20ab522a59da868233b34e3b36067f7e93a5120b25` | Identified the original domain-mixing wording only. |

## Independent static checks

- The classification contains exactly 146 unique frontend IDs/paths: `SRC-166..SRC-194` is 29 admin rows and `SRC-195..SRC-311` is 117 web rows; no duplicate ID or path was found in that range.
- The finite proposal records 92 web-entry-reachable, 28 admin-entry-reachable and 26 `tsconfig`-included-but-not-entry-reachable rows. The corrected partition is therefore web `92 + 25 = 117`, admin `28 + 1 = 29`, total `146`.
- `SRC-189` is the lone admin `tsconfig`-only row, `frontend/admin/src/pages/UtilityLinks.tsx`. It is a regular local file, lies under the admin `src` inclusion boundary, and static import search found no reference to that page entry; the similarly named `pages/homeContent/UtilityLinks.js` is a distinct path. This supports the note's `28 + 1` split without treating static membership as build evidence.
- The reviewed note explicitly preserves prior acceptance boundaries and rejects using the reconciliation for build approval, application-scope selection, admin package/lock provenance or asset/config closure. It adds no `COPY`/`ADD` claim and transfers no historical acceptance.

## Scope and limitations

Only local metadata and source import text were read. No test, build, Docker, network, DB, migration, CI, rollback, Git action, secret/private-data read or AA2 action occurred. T1–T5 are **not run / not applicable to this documentation-only review**. The remaining blockers stay unchanged: finite asset/config closure; missing admin package/lock if admin is chosen; owner-selected non-payment boundary; 68/70 migration membership; and accepted-artifact/schema recovery evidence.

**QA handoff:** Coordinator may record this `ACCEPTED_STATIC` verdict in Lane AB. DashboardProbe's arithmetic correction does not make a candidate build-ready; the next action remains with the named owners recorded above, not QA.
