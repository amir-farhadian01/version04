# FIX-003 — Developer Report: Linkage-only payment setup copy

- **Status:** IMPLEMENTED_PENDING_QA — five gates NOT certified.
- **Date:** 2026-10-26. **Executor:** Cline frontend executor (glm-5.3-flash, existing provider unchanged).
- **Task:** `docs/control/tasks/FIX-003.md`. Basis: manager-accepted QA-CONTRACT-001 static finding (backend-security conclusions in that report remain unverified; nothing here certifies them).

## Files changed (exactly 3, no others)

1. `frontend/src/pages/business/OnboardingWizard.tsx` — copy only, 3 lines:
   - :552 subtitle `Connect Stripe to receive payments from customers` → `Link your Stripe account`
   - :613 `Your business is ready to receive payments.` → `Stripe account connection recorded. This does not confirm payment availability.`
   - :636 `Connect your Stripe account to start receiving payments from customers.` → `Link your Stripe account to continue payment setup.`
   - Badge `Stripe Connected`, pending/waiting, status-error, stale ("last confirmed connection"), retry button, skip note, and all API/state logic unchanged. No new components/state/packages. No policy/formula/eligibility/backend change; flags are still not read or rendered.
2. `frontend/src/pages/business/__tests__/OnboardingWizard.payment.test.tsx` — added describe `OnboardingWizard neutral linkage copy (FIX-003)` with 2 mock regressions; retargeted 3 existing unlinked-card assertions (240, 268, 281) from the generic `/connect|link your stripe account/i` regex to the card-unique `/continue payment setup/i` because the new subtitle also contains "Link your Stripe account" (see collision note below). Stale/error/retry and authoritative-false tests otherwise untouched.
3. `docs/control/reviews/FIX-003-DEVELOPER-REPORT.md` — this report.

## Regressions (mock fixtures, RED → GREEN)

- F1: status `{ connected: true, accountId: 'acct_test', chargesEnabled: false, payoutsEnabled: false }` → asserts neutral copy present, `/ready to receive payments/i` absent, subtitle `Link your Stripe account` present.
- F2: `statusBody(true)` (charges/payouts both true) → asserts the IDENTICAL neutral string — the UI cannot distinguish flag states in either direction. No future-activation promise asserted or implied.

## Commands and results (all offline; no services/app/DB/Docker/Vite server/emulator/live Stripe/network/install)

- RED (before wizard edit): `npx vitest run src/pages/business/__tests__/OnboardingWizard.payment.test.tsx` (in `frontend/`) → **4 failed | 17 passed**; failures were exactly the 2 new tests + the 2 wording-tracking assertions; all pre-existing behavior green.
- GREEN (after wizard edit): same file → new tests pass; 2 collisions fixed (below) → **Test Files 2 passed (2), Tests 26 passed (26)** for `src/pages/business/__tests__` (focused + adjacent `DashboardRecovery.test.tsx`), duration ~4.4s.
- `npm run typecheck` (repo root, `tsc --noEmit`) → **exit 0**.
- `grep -inE "ready to receive|receiving payments|Connect your Stripe account to start" OnboardingWizard.tsx` → **no matches** (exit 1): the readiness guarantee is fully removed from the wizard.

## Collision note (test-assertion retarget, no behavior change)

The new subtitle "Link your Stripe account" legitimately matches `/link your stripe account/i`, so the 3 legacy assertions about the *unlinked card* were retargeted to its unique phrase "continue payment setup". Original intent preserved: card present after authoritative false (:240), card absent while connected+stale (:268), card present after authoritative false in stale flow (:281). This was found via actual GREEN-run failure output (TestingLibraryElementError: Found multiple elements), not assumed.

## Constraints honored

No commits/pushes/git commands, no runtime/deploy/migrations, no credentials/provider/permission changes, no protected paths (`lib/matching/`, `src/` chat files untouched), Prisma/npm rules untouched. Budget: 8 source reads max (used 8 incl. greps), 3 attempts (one RED→GREEN cycle + one in-cycle assertion retarget), well under 10 min.

## Not certified (pending independent QA)

- Five-gate product acceptance NOT claimed. No browser/runtime UI evidence captured (not authorized for this task).
- Runtime behavior beyond jsdom mock fixtures, real Stripe eligibility semantics, and backend gating remain out of scope and unverified.
