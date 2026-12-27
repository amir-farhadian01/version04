# Migration 20261227090000_add_booking_time_proposals: verification

Date: 2026-12-27. Tested commit: `856476e9f8e85d18bb160f7fcc665ea297cfa209`.
Environment: a developer computer (WSL), Node 20.20.2, npm 10.8.2, Prisma 5.22.0 and a disposable PostgreSQL 16.14 cluster. CI pins other versions of Node and PostgreSQL.

This is a rehearsal on a developer computer. It is not a staging run: nothing was deployed and no image was built.

## Migration

The migration adds two enums and the table `booking_time_proposals`. It alters and drops nothing.

| Database | Command | Result |
|---|---|---|
| Empty | `npx prisma migrate deploy` | exit 0, 71 migrations finished |
| Empty | the same again | no pending migrations |
| Empty | `npx prisma migrate diff --exit-code` against `prisma/schema.prisma` | no difference |
| Restored copy of the local sample database (`pg_restore`, 70 migrations) | `npx prisma migrate deploy` | exit 0, 71 migrations finished |
| Restored copy | row counts before and after | unchanged: 93 tables, 636 rows |
| Restored copy | deploy again, then the same diff | no pending migrations, no difference |

## Tests of this commit

| Command | Result |
|---|---|
| `npx vitest run --config vitest.backend.config.ts` | 869 passed, 38 skipped (the PostgreSQL tests are opt-in) |
| The six opt-in PostgreSQL files in `routes/__tests__/` with `RUN_POSTGRES_ORDER_SELECTION=1` | 35 passed |

The full backend run was made just before the last change of one PostgreSQL test file, which that run skips; the 35 PostgreSQL tests ran after it.

## Not covered

- The migration was not applied to the running local sample database, to staging or to production.
- No rollback was rehearsed. The table is new, so the older code does not use it.
