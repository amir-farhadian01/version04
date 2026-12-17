# AA5 — Recoverable-version metadata QA

**Verdict:** `ACCEPTED_STATIC / HELD`  
**Release verdict:** `BLOCKED`  
**Reviewer:** independent QA Acceptance  
**Scope:** metadata-only review of `AA5-RECOVERABLE-VERSION-METADATA-2026-12-10.md` and its stated local Git/file metadata. No referenced file or archive contents were opened.

## Exact reviewed input

| Input | SHA-256 | Result |
| --- | --- | --- |
| `docs/control/reviews/AA5-RECOVERABLE-VERSION-METADATA-2026-12-10.md` | `0e8313036e9207374d42b00c7b5a12b0e50737a1500447ec9672bd56551ff155` | Exact requested hash matched. |

## Independent metadata checks

| Claim in reviewed report | QA result |
| --- | --- |
| `HEAD` `e859e93e094a77a69ba95c912267b334c24cd63c` resolves | Confirmed: current `HEAD` is that commit and the commit resolves. It remains a Git revision, not a package artifact or retrieval proof. |
| `rollback*` tag absence and `rollback-20261130` non-resolution | Confirmed: no local matching tag was listed and `rollback-20261130` does not resolve. |
| Rollback override is a regular file with stated SHA-256 | Confirmed: `docker-compose.rollback.override.yml` is a regular file; SHA-256 is `6f7049a8869c06b50819cf05d0d734a7f81e62a45352a3fb15682af5f7e474a4`. This metadata is not an OCI/package artifact. |
| Manifest is a regular file with stated SHA-256 | Confirmed: `release-manifest.json` is a regular file; SHA-256 is `d689df6ccbd5b3cbb79b73dad5215443f54c2302426d270c0eebf88ab6bacafd`. It was not treated as an API/frontend artifact. |
| `20261126120000.../migration.sql` is a tracked regular file with stated SHA-256 | Confirmed for `prisma/migrations/20261126120000_add_custom_intake_forms_and_order_line_items/migration.sql`; SHA-256 is `d9c8f047f8ccd2f571239dde7cdad352229a5c0d5eccc4317e25c7ed1cf3e77c`. It is source metadata, not schema-recovery proof. |
| Local migration count is 70 while the report describes a 68-migration manifest | Confirmed as metadata: 70 local `migration.sql` files exist. No membership or compatibility decision was made. |

## Acceptance finding

The reviewed report accurately keeps HEAD, missing/mutable rollback tag reference, override, manifest, and migration source distinct from accepted retrievable API/frontend packages. Its required missing evidence agrees with the AA5 preflight proposal: immutable accepted prior-artifact digests and retrievable locations, separately authorized retrieval proof, frozen candidate provenance, and an owner-approved schema compatibility/recovery map preserving booked tuple, job, and audit data.

None of those four prerequisites is supplied by the reviewed metadata. Therefore its conclusion that AA5 remains **HELD** is accurate. This is documentary acceptance only; it is neither rollback/recovery compatibility evidence nor release acceptance, and it does not alter AA2.

## Limits and non-actions

- No archive contents, override/manifest/migration contents, registry, network, Docker, DB, service, build, test, rollback, Git write, or secrets were used.
- This QA review did not establish OCI/package existence, canonical retrieval, artifact-to-schema linkage, schema compatibility, data preservation, or a recovery procedure.
- T1–T5 are not passed by this report; release remains `BLOCKED` pending the stated separate authorization and evidence.
