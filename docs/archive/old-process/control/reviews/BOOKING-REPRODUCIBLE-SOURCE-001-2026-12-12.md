# BOOKING-REPRODUCIBLE-SOURCE-001 — 2026-12-12 UTC

Status: INDEPENDENT_SOURCE_RECONSTRUCTION_PASS / NOT_MERGED / NOT_RELEASE_ARTIFACT.

Backend Contracts delivered the owner-local WSL archive `~/version04-artifacts/unpaid-booking-2026-12-12-ccWDcT/neighborly-unpaid-booking-reproducible.tar.gz`, SHA-256 `811500fdb332ed273b06f4a1dfce4855c93924b4212d99ec1e8040f557a1373a`, with adjacent checksums and instructions. QA independently verified safe extraction, pinned base `e859e93e094a77a69ba95c912267b334c24cd63c`, two accepted patches, exactly three pinned prerequisites, and byte-identical reconstruction of the accepted complete composed tree excluding the dependency symlink. Seven paths differ from the Git base. No environment config, dependency binaries, database data or credentials are part of the archive. Requires the pinned Git base object; standalone runnable artifact not claimed.

The manifest's 86 migration-related files are 69 SQL files, 16 JSON metadata files and one lock file. The exact historical composed runtime log confirms 69 applied SQL migrations. The separate earlier 70 count is not transferable; no migration or runtime test was repeated on the reconstructed source.

Build/immutable runtime artifact and rollback compatibility remain separate. Original product tree/index untouched; nothing pushed or deployed.
