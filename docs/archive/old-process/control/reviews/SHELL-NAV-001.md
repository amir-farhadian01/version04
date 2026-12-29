# SHELL-NAV-001 — Execution evidence (native Cline / GLM)

- **Executed:** 2026-11-04, workspace `/home/amir/version04` (branch `chore/issue-4-visual-sync`), per `docs/control/tasks/SHELL-NAV-001.md` incl. 2026-11-04 scope update.
- **Role:** Cline bounded executor (gstack-standards + gstack-qa loaded via project adapter). Codex manager owns runtime checks and independent QA. No commit/push/release performed.

## Duplication confirmed before patch (grep evidence, 2026-11-04)

- `AppShell.tsx` rendered the persistent floating `BottomNav` (shell-owned copy).
- 12 pages still rendered their own `<BottomNav>`: `BusinessDashboard`, `MyServicesPage`, `SocialMediaManager`, `ClientDetail`, `Clients`, `InventoryPage`, `BusinessMessages`, `MyPackagesPage`, `Finance` (business), `HomeScreen` (public), `UpgradeToBusiness`, `MyPostsPage` — all mounted under `PublicLayout`/`CustomerLayout`/`BusinessLayout`, all of which wrap `AppShell` → two overlapping bars.
- `OnboardingWizard` duplicate already removed by the Hours fix; only the measured **104px inset** comment remains — **retained, untouched**.
- `Profile.tsx` imports `NavIcons` only (no page nav). `SimpleLayout` (standalone routes) explicitly has no nav.

## Changes (only allowed files)

1. `frontend/src/components/ui/phone/BottomNav.tsx`
   - Small ownership contract: `ShellNavOwnershipContext` (default `false`) + exported `ShellNavOwnershipProvider` + optional `isShellOwned` prop. Page-rendered copies inside the shell render `null`; standalone usage renders normally. No DOM mutation, no global CSS hiding.
   - Items converted from `div onClick` to semantic `<button type="button">` inside `<nav aria-label="Main">`; visible `focus-visible` outline; explicit single-activation Enter/Space handler (`preventDefault` avoids native double-fire); appearance, labels, callbacks, icon fills and `aria-current` preserved. Destinations and business-role visibility rules unchanged.
2. `frontend/src/components/layout/AppShell.tsx`
   - Shell subtree wrapped in `ShellNavOwnershipProvider`; its nav marked `isShellOwned`.
   - `aria-hidden` **104px spacer** added after `<Outlet />` (scroll-end reservation for the one floating bar so footer actions are pointer-reachable). Deliberately a spacer sibling, **not** container padding, so the wizard's `height:100%` root and its calibrated 104px inset keep their size.
3. `frontend/src/components/layout/__tests__/AppShell.nav.test.tsx` (new, 8 focused cases): one-nav regression with legacy page duplicate; 104px reservation; standalone nav; semantic buttons + labeled nav + focus; keyboard Enter→`/` and Space→`/explorer` via real routes; customer/provider visibility fixtures (existing grants only, real store via `setState`, no new grants).

## Verification (Node v22.14.0 at `/home/amir/.nvm/versions/node/v22.14.0/bin`)

| Check | Command (cwd `frontend`) | Result |
| --- | --- | --- |
| Scoped tests | `npx vitest run src/components/layout/__tests__/AppShell.nav.test.tsx src/components/ui/phone/__tests__/BottomNav.test.tsx src/components/layout/__tests__/{CustomerLayout,BusinessLayout,PublicLayout}.test.tsx` | `Test Files 5 passed (5)`, `Tests 23 passed (23)`, exit 0 |
| Typecheck | `npm run typecheck` | no errors, exit 0 |
| Full regression (once, plus one identical evidence-capture run — both exit 0) | `npm test` | `Test Files 23 passed (23)`, `Tests 161 passed (161)`, exit 0 |
| Build | `npm run build` (tsc && vite build) | `✓ built in 3.22s`, exit 0 |

Intermediate (attempt 1): new test file had a wrong relative import (`../../../../store/authStore` → fixed to `../../../store/authStore`); typecheck flagged missing `id` on two test fixtures → added `id` to fixtures. Both fixed on first iteration; all checks then green.

## Boundaries respected

- No edits outside `AppShell.tsx`, `BottomNav.tsx`, the new test file and this report. No auth/backend/schema/payment/provider changes. No install, no new dependency (`user-event` absent — keyboard handled in-component and tested with `fireEvent`).
- No service restarts; runtime manager-owned. No commit/push/PR/deploy. No five-test-gate product claim from unit/layout tests.

## R1 (2026-11-04, manager review round 1) — active route indication defect fixed

- **Defect (manager):** AppShell supplied no `active` flags; suppressing page bars lost selected-route indication — the one shell bar never showed the active destination.
- **Fix:** `AppShell.tsx` only (`BottomNav.tsx` untouched in R1). Derives active state from `useLocation().pathname` for the four existing destination families — `/` (exact), `/explorer(/…)`, `/app/activity(/…)`, `/business(/…)` — and passes `active` into its items. `aria-current="page"` and the pre-existing active icon/label styling (`var(--nh-primary)` fill, `text-nh-primary`) now flow through the unchanged BottomNav contract. Standalone explicit `active`/callback behavior, destinations, and role filtering untouched.
- **Tests added (same focused file, 4 cases + 2 assertions extended):** Home active on `/` only (incl. active `svg fill` appearance evidence, customer hides Business); Explorer active on `/explorer`; Activity active on `/app/activity`; Business active on `/business/company-1` for provider fixture; no false active on non-destination legacy route; active state follows keyboard-Enter navigation to `/`.
- **Verification (Node v22.14.0, cwd `frontend`):**

| Check | Command | Result |
| --- | --- | --- |
| Scoped tests | `npx vitest run` (same 5 files as R0) | `Test Files 5 passed (5)`, `Tests 27 passed (27)` (12 focused incl. 4 new route-active), exit 0 — green first run |
| Typecheck | `npm run typecheck` | clean, exit 0 |
| Build | `npm run build` | `✓ built in 2.07s`, exit 0 |
| Full regression | `npm test` — run **exactly once** in R1 per instruction | `Test Files 23 passed (23)`, `Tests 165 passed (165)`, exit 0 |

- **Scope:** no service/permission/source-scope expansion; still only `AppShell.tsx`, `BottomNav.tsx` (R0), `AppShell.nav.test.tsx`, this report. No commit/release.
- **Attempt ledger:** R0 attempt 1 (1 fix iteration); R1 attempt 2 of 3 (0 fix iterations, all checks green first run).

## R2 (2026-11-04, manager review round 2 — final attempt 3/3) — router alias coverage

- **Native ack:** recovered R2 prompt received and executed (prior R2 was lost to an extension-host disconnect; same saved task, no reset).
- **Defect (manager, port 5180):** no active item at `/app/home` after R1 — R1 matchers covered only canonical paths.
- **Router evidence read:** `frontend/src/app/router.tsx` — `HomePage` at `/`, `/home`, `/app/home`; `Explore` at `/explore`, `/social`, `/app/social`, `/explorer`, `/explorer/general`, `/explorer/business`; `Activity` at `/activity`, `/app/activity`; business family `/business/:workspaceId` + children (staff/calendar/clients/finance/invoices/social/messages/services/packages/inventory/onboarding).
- **Fix (`AppShell.tsx` only; `BottomNav.tsx` untouched since R0):** explicit exported `NAV_ACTIVE_ROUTE_ALIASES` table + `matchesNavRouteFamily` — home exact `/`,`/home`,`/app/home`; social exact `/explore`,`/social`,`/app/social` + prefix `/explorer` (covers `/explorer/general`, `/explorer/business`); activity exact `/activity`,`/app/activity`; biz prefix `/business` (existing family). Destinations, role filtering, callbacks unchanged.
- **Regression added:** table-driven test renders the shell at all 12 alias forms derived from the exported table (3 home + 3 social exact + 2 explorer prefix forms + 2 activity + 2 biz) and asserts exactly the matching item carries `aria-current="page"` with no cross-activation; provider fixture only.
- **Verification (Node v22.14.0, cwd `frontend`) — each run once, no full-suite repetition per instruction:**

| Check | Command | Result |
| --- | --- | --- |
| Scoped tests | `npx vitest run` (same 5 files) | `Test Files 5 passed (5)`, `Tests 28 passed (28)` (13 focused incl. alias table), exit 0 — green first run |
| Typecheck | `npm run typecheck` | clean, exit 0 |
| Build | `npm run build` | `✓ built in 1.78s`, exit 0 |
| Full suite | **not run** (R2 instruction: no whole-suite repeat; R1 full run remains last) | n/a |

- **Scope:** still only `AppShell.tsx`, `BottomNav.tsx` (R0 state), `AppShell.nav.test.tsx`, this report. No install/runtime/other-file changes. No commit/release.
- **Attempt ledger:** attempt 3 of 3 — FINAL. One self-correction to the new test (invalid third `getByRole` argument) made before any test run; 0 fix iterations after runs.
- **Observation (recorded, not changed):** the Flutter-compatible `/dashboard` route also mounts BusinessLayout/AppShell but was not in the manager-specified Business family; it therefore renders the shell bar without an active Business item. Left as-is per "existing family"; manager may extend the table later if desired.

**Status: STOPPED for independent manager runtime QA** (port 5180: `/app/home` and all alias paths show exactly one active item; one bar; footer hit-targets; wizard 104px layout unchanged).

## Pending (manager-owned)

- Real-runtime mobile 390×844 + desktop 1440×1100 checks: exactly one bar on Profile / provider dashboard / Hours; footer hit-targets; wizard layout unchanged (104px inset retained). Independent Codex QA verdict.
