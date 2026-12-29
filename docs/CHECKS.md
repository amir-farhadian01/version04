# CHECKS: what "done" needs

Run only the rows for what changed. Show the result. Never claim a check that did not run.

| Changed | Commands |
|---|---|
| `routes/`, `lib/`, `server.ts` | `npm run lint` · `npm run typecheck` · `npx vitest run --config vitest.backend.config.ts` |
| `prisma/` | `npx prisma validate` · `npx prisma generate` · then the backend row |
| `frontend/src/` | in `frontend/`: `npm run lint` · `npm run typecheck` · `npm run test` |
| `frontend/admin/` | in `frontend/`: `npm run test:admin` · `npm run build:admin` |
| `flutter_project/` | in `flutter_project/`: `flutter analyze` · `flutter test` |
| documents only | no code checks |

- First time on a machine: `npm ci`, `npx prisma generate`, and `npm ci` in `frontend/`.
- Plain `npm test` uses the wrong environment for the backend. Use the config above.
- Backend unit tests use mocks. They do not prove that a real database works. Say so.
- Never run a migration, or connect to staging or production, just to check.

## Screen changes
Open the changed page in the running app, click the main actions, check a bad input and a good one, and look at a phone-width view. Take a screenshot. Check the browser console for errors. A check that only calls the API is not a screen check.

## Review
A reviewer who did not write the change reads it against the "done when". Security roles are added for sign-in, payments, permissions and customer data.

## Re-runs
After a failure, re-run only the failed tests while fixing. Run the whole set again before saying done.
