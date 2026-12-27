# Migration 20261228000000_add_user_sessions: verification

Date: 2026-12-27. Tested commit: `4e200dae183b55a0617653aeebd081e713b4404c`.
Environment: a cloud development container, Node 22.24.0, npm 10.9.9, Prisma 5.22.0 and a disposable PostgreSQL 16.16. CI pins other versions.

This is a rehearsal. It is not a staging run: nothing was deployed and no image was built.

## Migration

It adds the table `user_sessions`, copies the running session of each person into it as a hash, and empties `User.refreshToken`. The column stays, unused.

| Database | Check | Result |
|---|---|---|
| Empty | `npx prisma migrate deploy`, then `prisma migrate diff` against `prisma/schema.prisma` | 73 migrations finished, no difference |
| Copy of the local sample database at 72 migrations | `npx prisma migrate deploy` | 73 migrations finished |
| Copy | users, orders and businesses before and after | unchanged: 31, 123 and 12 |
| Copy | running sessions | 16 before, 16 rows after, 0 tokens left in `User` |

The copy also holds the table `media_assets`, which belongs to the separate media database.

## Tests of this commit

| Command | Result |
|---|---|
| `npx vitest run --config vitest.backend.config.ts` | 973 passed, 82 skipped (the PostgreSQL tests are opt-in) |
| The opt-in PostgreSQL files in `routes/__tests__/` with `RUN_POSTGRES_ORDER_SELECTION=1` | 79 passed, 3 skipped |

## Not covered

- The migration was not applied to staging or production.
- No rollback was rehearsed. The older code starts, but everybody has to sign in again.
