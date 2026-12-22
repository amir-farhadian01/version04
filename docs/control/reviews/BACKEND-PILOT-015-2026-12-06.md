# BACKEND-PILOT-015: full migration chain and migrated API

2026-12-06 (Toronto). Bounded executor evidence; not independent or
production acceptance. Mandate C, Gateway environment and Five-Test Gate
apply. Base e859e93e094a77a69ba95c912267b334c24cd63c; inherited dirty
checkout preserved, no code changes. Exact hashes (SHA-256):

- migration checksum inventory: afd420aa17d72fe8bf8318bae8c449e4c51db66e629af5fe95113b50e03dbe7b
- current Prisma schema: d735a28e73f74f56a06400f5e32e84b9720db94fc7ec4f0b11a8e0bd59998dbb
- routes/orders.ts: f59f95f35397276dc63c5b74fa251008508a02c17f5a84c3710331ae45454371
- routes/workspaces.ts: f57b6fccba41c1d1602957fc23ecc60a55b88df6030c6c967d7245e063f9ba31

T2/T5 bounded: CI-equivalent Prisma migrate deploy applied all 69
migrations to a blank PostgreSQL 16.14 database. Migrate status found
up to date; a second deploy had nothing pending. Prisma migrate diff
to the current schema returned 0, no difference detected. Order receipt
column was nullable text. This does not prove indexes/constraints that
Prisma's schema diff cannot represent, or an upgrade of real data.
Migration evidence: /tmp/neighborly-migration-015-UWsVJP9k.

A second independent database instance was also built only with the full
migration chain, not db push. Ten real API/PostgreSQL/Redis tests passed:
bilateral order flow, owner selection, appointment capacity, and provider
and workspace decision regressions. External publish mocked. Disposable
identities verified before setup, with loopback-only namespace and no
external routes. Ports 25693/26493 checked on Windows and WSL. Services
stopped and listener cleanup verified. Evidence: /tmp/neighborly-migrated-api-015-2RLDfhRc.

T3, wider T4/T5, shared booking capacity, protected expiry, and independent
acceptance are still open. Nothing applied to shared, staging or live
environments, and no commit or push. Skill improvement: use migrate deploy
rather than db push for the final integrated schema proof; track schema
drift separately from whether migration history applies cleanly.
