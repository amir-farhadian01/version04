# BACKEND-PILOT-021: current backend regression baseline

2026-12-07. Executor T1 baseline on the present backend candidate, not
final acceptance. Base e859e93e094a77a69ba95c912267b334c24cd63c. Before
and after manifests identical for lib and routes TypeScript sources,
Vitest backend config, Prisma schema and package lock, SHA-256
81f560c4005add9d1156f5ec5d828068ebd3e01639ae74bebeb6862c4ebf0002.

- npm exec --offline -- vitest run --config vitest.backend.config.ts
  --mode test --maxWorkers=2: 593 pass, 2 opt-in DB checks skipped,
  59 files passed and 1 skipped. No claim that this suite used real DB.
- npm run typecheck and git diff --check: exit 0. Tests and typecheck
  had a stripped environment, dotenv read guard and loopback-only network.
- npm run lint: exit 0, zero errors and one warning in protected chat
  code (unused role). No app code changes.

Evidence: /tmp/neighborly-backend-current-021-xPl8BKlt, with input
manifests, runner, result.json and command logs. Bounded real PostgreSQL
and cold Redis-down integration evidence is separate (019 and 020).
Re-run affected evidence after any accepted implementation change.
Quote policy and independent acceptance remain open; no deployment.
