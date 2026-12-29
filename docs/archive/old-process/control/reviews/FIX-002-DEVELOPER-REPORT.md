# FIX-002 — Developer Report (visible failure when refreshing a previously linked account)

- **Task:** FIX-002 (`docs/control/tasks/FIX-002.md`)
- **Executor role:** Cline / GLM executor (per `.agents/cline-glm-executor.md`)
- **Status:** IMPLEMENTED_PENDING_QA — pending independent review/acceptance by manager Codex / QA (NOT five-gate acceptance)
- **Date:** 2026-10-26
- **Attempts used:** 1 of 3 (stopped before cap). FIX-002 is a new bounded issue, not a FIX-001 revision; the FIX-001 three-cycle cap is recorded and not extended by this task.

## Objective

When the last-known Stripe state is **connected** and the user's explicit
"Check connection status" refresh **fails** (network/transport error), the failure must be
visible and accessible, the connected card must be qualified as **last-confirmed/stale**
rather than presented as an unqualified success, and the error must **never** be
interpreted as disconnection or an eligibility change. A subsequent authoritative
`true` restores fresh success; a `false` still clears the linked badge.

## Root cause

`PaymentStep` gated the status-error note behind the *unlinked* state:

```tsx
{!stripeLinked && statusError && (<div>Couldn&apos;t verify your Stripe connection status…</div>)}
```

`recheckStripeStatus()`'s catch path correctly preserves `stripeLinked` on a failed check
(a transport error never infers disconnection — kept as-is), but for a workspace whose
last-known state is connected the rendered result was: **no error note at all** and the
plain "✅ Stripe Connected / Your business is ready to receive payments." card. Since
Rev3 made the refresh button render in every state, this path is reachable: connected →
manual check rejects → silent unqualified success.

## Changed files (exactly 3, per task constraints)

1. `frontend/src/pages/business/OnboardingWizard.tsx` (modified) — render-only fix in
   `PaymentStep` (2 hunks). Cumulative diff vs HEAD (includes FIX-001 Rev3, file was
   already dirty at task start): **170 insertions(+), 10 deletions(−)**; FIX-002
   increment: +11 lines, all inside `PaymentStep`'s JSX. No state, effect, handler, or
   request-guard logic was touched — `recheckStripeStatus()`, `connectStripe()`, the
   mount effect, and all `reqId` guards are byte-identical to the FIX-001 Rev3 state.
2. `frontend/src/pages/business/__tests__/OnboardingWizard.payment.test.tsx` (modified,
   still untracked from FIX-001) — +1 regression test (19 total, was 18).
3. `docs/control/reviews/FIX-002-DEVELOPER-REPORT.md` (this file, new).

No backend, root-lib, dependency, config, or unrelated-file changes. No installs,
commits, pushes, app/DB/Docker/Vite startups, or live Stripe/network tests. Pre-existing
dirty files (`AGENTS.md`, `docs/memory/*`, untracked `.agents/`, `docs/` etc.) were left
untouched; `git status` before and after shows no new modifications outside the 3 files.

## Fix summary (PaymentStep, OnboardingWizard.tsx)

- **Error note always surfaces:** gate changed from `!stripeLinked && statusError` to
  `statusError`. Copy varies by state:
  - linked: "Couldn't verify your Stripe connection status — **showing your last
    confirmed connection**. Please try again."
  - unlinked: "Couldn't verify your Stripe connection status. Please try again."
    (unchanged wording, so all existing unlinked-error tests still pass).
- **Accessible:** the note now carries `role="alert"` in both variants (screen readers
  announce the failure; the only `role="alert"` element in the wizard, so tests can
  assert it unambiguously via `getByRole('alert')`).
- **Stale qualification on the connected card:** when `stripeLinked && statusError`, the
  green card additionally shows "⚠️ Showing your last confirmed connection — a fresh
  check just failed." — the success card is never unqualified while stale. The
  eligibility line is untouched (a network error neither confirms nor revokes it).
- **Truth semantics unchanged (by design):** reject → `stripeLinked` preserved (last-known
  truth, labelled stale); authoritative `true` → fresh success, error/stale cleared
  (cleared at the start of each check, per existing behavior); authoritative `false` →
  linked badge cleared (Rev3 behavior, regression-covered). Bounded: one status GET per
  click, `statusChecking` guard prevents overlap — no polling added.

## RED → GREEN evidence

New regression test (payment suite): *a failed manual refresh on a connected workspace
shows an accessible stale-status error and never infers disconnection*. Deterministic
status-call script: mount → `connected:true`; manual check → reject; retry → `true`;
later check → `false`. Asserts: visible `role="alert"` containing "Couldn't verify your
Stripe connection status" **and** "last confirmed"; stale card line visible; "Stripe
Connected" still present; connect card NOT present (no disconnection inferred); exactly
2 stripe-status GETs after the failed click and re-enabled button; after retry-`true`:
no alert, no stale line, fresh "Stripe Connected", 3 GETs; after later `false`: badge
cleared, connect card shown (Rev3 behavior preserved).

Commands (run in `/home/amir/version04/frontend`, local vitest only):

| Command | Result |
|---|---|
| `npx vitest run src/pages/business/__tests__/OnboardingWizard.payment.test.tsx` (test added, fix NOT yet applied) | **RED: 1 failed \| 18 passed** — the new test only, timing out on `findByRole('alert')` (alert suppressed by the old `!stripeLinked` gate) |
| same command (fix applied) | **GREEN: 19 passed (19)** — run twice consecutively, both green |
| `npx vitest run src/pages/business/__tests__/DashboardRecovery.test.tsx` (adjacent) | 5 passed (5) |
| `npm run typecheck` (`tsc --noEmit`) | exit 0 |
| `npx eslint src/pages/business/OnboardingWizard.tsx src/pages/business/__tests__/OnboardingWizard.payment.test.tsx --ext .ts,.tsx` | exit 0, zero findings |
| `grep -n 'TODO\|FIXME\|PLACEHOLDER'` (both changed sources) | no matches |

Existing suites that already covered adjacent behavior and still pass unchanged: failed
manual check while unlinked (error shown), authoritative `false` clearing a connected
badge, failed initial status GET recoverable error, and the full connect/reqId guard
suite (the other 14 tests).

## Test inventory (19)

All 18 FIX-001 Rev3 tests unchanged and passing, plus the FIX-002 regression listed above.

## Mock envelope shapes (unchanged, matches Axios non-unwrapping client)

- `GET /workspace/:id/finance/stripe-status` → `{ data: { data: { connected, accountId, chargesEnabled, payoutsEnabled } } }`
- Rejection simulated via `Promise.reject(new Error(...))` (transport failure, no response body)

## Limitations / notes for QA

1. **Not a FIVE-TEST-GATE claim:** developer evidence only. T1 component mocks are not
   T2 live backend, T3 browser E2E, T4 authorization, or T5 performance PASS. Manager/QA
   independently review before acceptance.
2. **Backend payload shapes remain outstanding (pre-existing from FIX-001):** independent
   verification of live server `data.data` nesting via `frontend/src/lib/api.ts` —
   backend explicitly out of scope here.
3. **UI surface change:** the status-error note now renders while connected too (orange
   note + ⚠️ stale line inside the green card). QA should eyeball this state in a browser
   (T3) if desired; no visual-design review was in scope.
4. **Stale eligibility line kept:** while stale, "Your business is ready to receive
   payments." remains (it reflects last-confirmed truth, now explicitly labelled by the
   ⚠️ line and the alert). If product prefers swapping that line for the stale text while
   stale, it is a one-line copy change — flagged for decision, not implemented.
5. `role="alert"` is asserted by the regression; the button remains the retry affordance
   (existing pattern). No new abstractions or dependencies were added.
6. **No commits made** — committing remains out of scope unless instructed.
