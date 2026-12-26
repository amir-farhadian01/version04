---
name: run-checks
description: The right test, type and lint commands for each part of Neighborly. Use after changing code or when asked whether something works.
---
Run only the rows for what changed. Start with the related test file, then the row.

| Changed | Commands |
|---|---|
| `routes/`, `lib/`, `server.ts` | `npm run lint` · `npm run typecheck` · `npx vitest run --config vitest.backend.config.ts` |
| `prisma/` | `npx prisma validate` · `npx prisma generate` · then the backend row |
| `frontend/src/` | in `frontend/`: `npm run lint` · `npm run typecheck` · `npm run test` |
| `frontend/admin/` | in `frontend/`: `npm run test:admin` · `npm run build:admin` |
| `flutter_project/` | in `flutter_project/`: `flutter analyze` · `flutter test` |
| only documents | no code checks |

- First time on a machine: `npm ci`, `npx prisma generate`, and `npm ci` in `frontend/`.
- Plain `npm test` uses the wrong environment for the backend. Use the config above.
- Backend unit tests use mocks. They do not prove that a real database works; say so.
- Never start a migration, or connect to staging or production, for a check.
