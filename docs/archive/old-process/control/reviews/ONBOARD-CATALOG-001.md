# ONBOARD-CATALOG-001 — Implementation Handoff (Cline → Codex/Amir)

**Status:** code complete + all scoped local checks green. NOT deployed, NOT committed, no runtime restart (agent did not touch historical PID 13274 (API port8080)).

## What shipped (5 files)
1. `routes/serviceCatalog.ts` — new public root `GET /api/service-catalog`: `findMany { isActive: true, archivedAt: null }`, `orderBy name asc`, minimal public select (`id,name,category,slug,categoryId,lockedBookingMode`), `{items}` envelope, 500 JSON errors. Placed before `/by-category/:categoryId`; `/` does not collide with `/by-category/:id` or `/:id/schema`.
2. `routes/__tests__/serviceCatalog.list.test.ts` (new) — 5 focused HTTP regressions: 200 `{items}` (no longer 404), visibility where-clause, global scope + name-asc ordering, field whitelist, 500 error shape. Labelled DB mock (`vi.mock('../../lib/db.js')`, default+named views) — no real DB.
3. `frontend/src/pages/business/OnboardingWizard.tsx` — package step now fetches real `GET /service-catalog` `{items}` envelope (legacy `GET /services` fetch removed); select lists only `ServiceCatalog.id` rows (disabled while loading/error/empty); honest loading/error/empty states; legacy `Service.id` auto-preselect after service creation REMOVED; submit guards (loading/error/empty-selection/non-catalog id); POST payload now carries explicit `bookingMode: 'inherit_from_catalog'` (fixes the 400).
4. `OnboardingWizard.payment.test.tsx` — both `GET /services` mocks replaced with `/service-catalog` `{items}` fixture; `walkToPayment` explicitly selects `cat-1` (old ServiceID shortcut impossible by design). **All 21 denial/race cases pass unchanged.**
5. `OnboardingWizard.catalog.test.tsx` (new) — 5 cases: catalog id + explicit `inherit_from_catalog` in POST body; NO legacy-id preselect; empty catalog blocks; failed catalog read blocks (data preserved); failed package POST keeps entered data on step.

## Evidence (actual commands/exit codes)
- Backend: `npx vitest run --config vitest.backend.config.ts routes/__tests__/serviceCatalog.list.test.ts` → 5/5 pass (stderr `Error: db down` is the route's own console.error on the 500-path test). `npm run typecheck` → 0. `npx eslint routes/serviceCatalog.ts routes/__tests__/serviceCatalog.list.test.ts` → 0.
- Frontend: 3 suites → **30/30 pass** (hours 4, catalog 5, payment 21). `npm run typecheck` → 0. eslint on 3 touched files → 0. `npm run build` → exit 0.
- Grep confirmed only these 3 test files render the touched components.

## Pending (needs manager/human, in order)
1. **Runtime verification:** manager restarts owned API on port8080, then `curl http://localhost:8080/api/service-catalog` → expect `{"items":[...]}` incl. synthetic `run001-synthetic-cleaning` (active, unarchived; inactive/archived fixtures excluded). Agent must NOT restart runtime.
2. **Real create-package flow:** new provider walk: hours → create service → package step shows real catalog names (not legacy service titles) → select catalog item → create succeeds (no 400) → package appears on MyPackagesPage.
3. **Browser verification:** Playwright pass on the wizard package step incl. empty-catalog and catalog-error visuals (guard messaging, disabled select).
4. Frozen Hours work untouched: `ONBOARD-HOURS-001.md` review doc unchanged; hours suite 4/4.

## Notes / risks
- Root route is public (no auth) — matches existing `/by-category` precedent; owner auth still enforced at `POST /workspaces/:id/service-packages` (`assertWorkspaceMember`). No schema/auth/Stripe changes; no installs; no commits.
- `walkToPayment`'s explicit `cat-1` selection makes the old ServiceID-shortcut regression structurally impossible in that suite.
