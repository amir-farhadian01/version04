# AA5 — Recoverable-version metadata check

**Status:** `HELD / BLOCKED`  
**Specialist:** ReleaseGuard · **Skill:** `neighborly-quality` 0.1.0  
**Scope:** local, non-sensitive metadata only. No archive contents, registry,
network, Docker, DB, service, build, test, rollback or Git write was used.

## Checked local evidence

| Evidence | Exact local result | Why it is insufficient |
| --- | --- | --- |
| `HEAD` | `e859e93e094a77a69ba95c912267b334c24cd63c` resolves | Git revision is not an API/frontend package, retrieval location or recovery proof. |
| `rollback*` tags | none exists locally; `rollback-20261130` does not resolve | no local tag artifact identity exists. |
| `docker-compose.rollback.override.yml` | regular local file, SHA-256 `6f7049a8869c06b50819cf05d0d734a7f81e62a45352a3fb15682af5f7e474a4` | names mutable `rollback-20261130` image tags only; no OCI digest or canonical location. |
| `release-manifest.json` | regular local file, SHA-256 `d689df6ccbd5b3cbb79b73dad5215443f54c2302426d270c0eebf88ab6bacafd` | records 68 migrations and latest `20261126120000…`; no API/frontend artifact path or immutable digest. |
| migration `20261126120000…/migration.sql` | tracked regular file, SHA-256 `d9c8f047f8ccd2f571239dde7cdad352229a5c0d5eccc4317e25c7ed1cf3e77c` | proves source-file existence only, not prior-artifact schema compatibility or recovery. |
| local archives/artifacts | private archive contents were not opened; metadata discovery yielded no API/frontend recovery package | archive presence/name does not establish accepted package bytes or retrievability. |

The checkout has 70 local migration SQL files while the manifest records 68;
this check makes no membership decision. No newly discovered local evidence
proves a recoverable API or frontend package, an immutable digest, a repeatable
recovery method, or compatibility with migration `20261126120000`.

## Required evidence before AA5 can move

1. Accepted API and frontend package paths, each with immutable OCI/package
   digest.
2. Canonical retrievable location and separately authorized read-only
   retrieval result.
3. Frozen candidate input/output provenance, including dirty/untracked
   disposition.
4. Owner-approved prior-schema → candidate-schema compatibility/recovery map
   covering `20261126120000` and preservation of booked tuple, job and audit.

Until all four exist and independent QA can inspect their exact identities,
AA5 remains **HELD**. This is not a rollback approval and does not alter AA2.
