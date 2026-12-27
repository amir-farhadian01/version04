# Migration 20261227210000_add_order_agreed_price: verification

Date: 2026-12-27. Tested commit: `ee447fd4fd3b62f3454011c474c869470823a773`.
Environment: a cloud development container, Node 22.24.0, npm 10.9.9, Prisma 5.22.0 and a disposable PostgreSQL 16.16. CI pins other versions.

This is a rehearsal. It is not a staging run: nothing was deployed and no image was built.

## Migration

It adds two nullable columns to `Order` (`agreed_price`, `agreed_currency`) and drops nothing. It fills them for bookings that are already confirmed: with the amount of the approved contract, or else with the price the package has today.

| Database | Check | Result |
|---|---|---|
| Empty | `npx prisma migrate deploy` | 72 migrations finished |
| Empty | the same again, then `prisma migrate diff` against `prisma/schema.prisma` | no pending migrations, no difference |
| Copy of the sample database, put back to 71 migrations | `npx prisma migrate deploy` | 72 migrations finished |
| Copy | tables and rows before and after | unchanged: 95 tables, 861 rows |
| Copy | confirmed booking without a contract | the price of the package |
| Copy | confirmed booking with an approved contract of 61 USD | 61 USD |
| Copy | orders that are not confirmed | empty |

## Tests of this commit

| Command | Result |
|---|---|
| `npx vitest run --config vitest.backend.config.ts` | 901 passed, 72 skipped (the PostgreSQL tests are opt-in) |
| The opt-in PostgreSQL files in `routes/__tests__/` with `RUN_POSTGRES_ORDER_SELECTION=1` | 69 passed, 3 skipped |

## Not covered

- The migration was not applied to staging or production.
- No rollback was rehearsed. The older code does not use the columns. A booking that the older code confirms after the migration has no agreed price and follows the package.
- The update locks the confirmed rows of `Order` while it runs. The sample database is small.
