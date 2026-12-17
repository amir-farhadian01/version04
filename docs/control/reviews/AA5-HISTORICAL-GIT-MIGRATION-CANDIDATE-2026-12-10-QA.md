# AA5 — Historical Git migration-source candidate QA

**Verdict:** `ACCEPTED_STATIC / HELD`  
**Deployment/compatibility verdict:** `UNVERIFIED / BLOCKED`  
**Reviewer:** independent QA Acceptance  
**Scope:** only the new Git-source comparison and non-private control-record lookup. No artifact/rollback search, backup read, build, test, runtime, DB/Docker, network, secret read, or Git action.

## Exact reviewed input

| Input | SHA-256 | Result |
| --- | --- | --- |
| `AA5-HISTORICAL-GIT-MIGRATION-CANDIDATE-2026-12-10.md` | `7e9382932f09b58f2b698ea2165a0699f58305387c8fc241474c02404a37702c` | Exact requested hash matched. |

## Independent findings

- Commit `7bd8871ba10d5429ed878c2094308762cac8396b`, its tree, parent and subject match the report.
- Direct Git-object reconstruction confirms 68 ordered path/SHA-256 pairs with aggregate `dd6b1b7cf48da642c27794123c66ec5b84175ec54d1bb661d39b0acf0fc339f3`.
- Direct local reconstruction confirms 70 pairs with aggregate `460a612152d74db3ca7c9737bdc6a66823a628e2ab88d78c7232891464d4a03e`. The only delta is the two appended paths and hashes stated in the report; all shared 68 pairs match.
- Current and historical `release-manifest.json` bytes match `d689df6ccbd5b3cbb79b73dad5215443f54c2302426d270c0eebf88ab6bacafd` and contain count/latest only.
- Targeted local non-private control-record lookup found no explicit mapping from that commit/aggregate to an accepted predecessor artifact or deployed schema.

## Acceptance finding

The report accurately establishes only a historical Git-source delta. Git ancestry and manifest count/latest do not establish artifact acceptance, deployment, schema compatibility, recovery behavior, or an AA5/AA2 gate change. Those matters remain `HELD` pending direct evidence.
