# FIX-001 — Developer Report (OnboardingWizard Stripe truth)

- **Task:** FIX-001 (`docs/control/tasks/FIX-001.md`)
- **Executor role:** Cline / GLM executor (per `.agents/cline-glm-executor.md`)
- **Status:** IMPLEMENTED_PENDING_QA — Revision 3 applied in response to QA NEEDS_REVISION (connect lifecycle guards extended to catch/finally, deterministic same-instance route-param navigation tests, authoritative-false application + initial-failure surfacing, pending-copy instruction, report accuracy corrections); pending independent acceptance / QA-BASE evidence
- **Date:** 2026-10-25

## Objective

OnboardingWizard's payment step must derive Stripe state **only** from the authoritative
nested `data.authorizeUrl` / `data.connected` envelope keys (the Axios client does not
unwrap the envelope), must never mark the workspace connected as a side effect of opening
setup or skipping the tutorial, and the fix must be proven by a RED→GREEN regression test.

## Root cause

`frontend/src/pages/business/OnboardingWizard.tsx` read the wrong envelope keys at two
call sites:

1. **Mount status check** (was ~line 625): `if (res.data?.connected) setStripeLinked(true)` —
   the payload lives at `res.data.data.connected`; `res.data.connected` is always
   `undefined`, so a truly-connected workspace rendered as unconnected.
2. **Connect handler** (was `connectStripe`): `window.open(res.data?.url, '_blank')` read a
   non-existent `url` key (the provider returns `data.authorizeUrl`), then unconditionally
   called `setStripeLinked(true)` — i.e. connected was inferred from *opening* setup, not
   from Stripe reporting it.

## Changed files (exactly 3, per task constraints)

1. `frontend/src/pages/business/__tests__/OnboardingWizard.payment.test.tsx` (new) — 18 regression tests (10 initial + 4 added in Revision 2, + 4 added in Revision 3; the vacuous unmount test was replaced).
2. `frontend/src/pages/business/OnboardingWizard.tsx` (modified) — original fix plus Revision 2/3 lifecycle guards; cumulative diff vs HEAD: 159 insertions(+), 10 deletions(−).
3. `docs/control/reviews/FIX-001-DEVELOPER-REPORT.md` (this file).

No backend, root-lib, dependency, or config changes. No installs, commits, or pushes.

## Fix summary (OnboardingWizard.tsx)

- Added module helper `stripeConnected(res)`: returns `true` **only** for
  `res.data.data.connected === true` (strict); anything else → not connected.
- Mount `useEffect`: request-id guard via `statusReqRef` (`useRef`) — stale/late responses
  (unmount, workspace change, superseded recheck) are discarded; result derived through
  `stripeConnected`. A `false` payload now also *resets* stale local state.
- `connectStripe()`: early-return on `connecting` (duplicate-click guard); reads nested
  `res.data.data.authorizeUrl`; missing URL → recoverable error, **no** state change;
  `window.open(url, '_blank')`; popup-blocked → recoverable error, no state change;
  then one bounded authoritative status recheck whose success alone may set
  `stripeLinked` (guarded by request id); failed recheck → stays unknown, never success.
- New `stripePending` state rendered as a "Waiting for Stripe…" pending card in
  `PaymentStep` (prop threaded through; signature updated).
- Skip/Finish path untouched: it only finishes the tutorial and never POSTs
  `stripe-connect` nor marks connected (covered by test).

### Revision 2 additions (2026-10-25 — QA acceptance gaps)

- **Explicit refresh action (gap 1):** new `recheckStripeStatus()` is shared by the post-setup
  recheck and an accessible `<button type="button">Check connection status</button>` in
  `PaymentStep` — a user who completes Stripe setup later can refresh **without** re-opening
  Connect. A `false` recheck no longer clears the pending card: the workspace stays explicitly
  **unconfirmed** ("Waiting for Stripe…" card + refresh button) until an authoritative status
  check returns `true`. Promise-based auto-confirmation is *implemented and tested* (bounded
  recheck + delayed-completion tests), not relied on implicitly.
- **Distinct UI states (gap 1):** `statusChecking` → button reads "Checking…" and is disabled;
  `statusError` → "Couldn't verify your Stripe connection status. Please try again." note with
  retry; unconfirmed → pending card. Connected is still derived **only** from
  `data.data.connected === true`.
- **Real lifecycle invalidation (gap 2):** the mount effect now has a **cleanup** that bumps both
  `statusReqRef` and the new `connectReqRef` on unmount *and* workspace switch;
  `connectStripe()` captures a connect request id and returns **before** `window.open` or any
  state write when invalidated — a late POST can no longer open a popup or write state. The
  mount effect also resets connected/pending/checking/error immediately on workspace change.
- **Meaningful lifecycle/refresh tests (gap 3):** the assertion-less unmount test was replaced
  by: late connect POST after unmount (no popup, no recheck), deferred workspace-switch (prior
  workspace's late status discarded), manual refresh delayed completion ("Checking…" →
  connected), failed manual check → error → recovery on retry, and popup-blocked (recoverable
  error, no recheck fired, retry works).

### Revision 3 additions (2026-10-25 — QA Rev2 NEEDS_REVISION gaps)

- **Connect lifecycle fully guarded (gap 1):** the mount effect now also resets `connecting`
  when the workspace changes (a connect still in flight for the previous workspace can no
  longer leave the new one stuck on "Connecting…"), and `connectStripe()` guards **both** the
  `catch` and the `finally` writes with the captured connect request id — not just the success
  path. A stale rejection can no longer surface its error on the current workspace, and a
  stale `finally` can no longer clear a *newer* request's connecting state (previously a
  pending old POST could interact badly with the new workspace's in-flight connect).
- **Deterministic same-instance navigation tests (gap 2):** new tests render the wizard in a
  **non-keyed** MemoryRouter and drive real route-param changes through a `useNavigate` button
  (`renderSameInstanceWizard` + `<NavTo />`). The same wizard instance stays mounted (asserted:
  the payment step survives the navigation), ws-1's connect POST is left pending, ws-2 can
  start its own connect before A settles, and then (a) A **resolving** late opens no popup,
  writes no state, and does not clear ws-2's pending connect; (b) A **rejecting** late surfaces
  no old error and does not clear ws-2's pending connect. **Report correction:** the Revision 2
  keyed-MemoryRouter workspace-switch test proves only *unmount-and-remount* invalidation — it
  does **not** exercise a real route-param update; that gap is what these new tests close.
- **Authoritative false is applied; initial failure surfaces (gap 3):** `recheckStripeStatus()`
  now applies the authoritative result in **both** directions — `true` confirms, `false`
  actively clears any stale "Stripe Connected" badge (the pending card is still only cleared by
  a confirmed `true`). To make a false recheck reachable at all, the "Check connection status"
  button now renders in every state (previously hidden while connected, which made a false
  application impossible to exercise). A failed **initial** status GET now sets the recoverable
  `statusError` ("Couldn't verify your Stripe connection status…") instead of silently
  presenting the workspace as unconnected.
- **Pending copy (gap 4):** the "Waiting for Stripe…" card now instructs: *Finish the Stripe
  setup in the window that opened, then select "Check connection status" below to confirm your
  connection.* (It no longer promises automatic confirmation.)
- **Report accuracy (gap 5):** the original assertion-less unmount test is removed from any
  claim of proven guards (see RED section) and test counts/scope below reflect the real suite.

## RED→GREEN evidence

Commands (run in `/home/amir/version04/frontend`, local vitest only):

```
npx vitest run src/pages/business/__tests__/OnboardingWizard.payment.test.tsx
npx vitest run src/pages/business/__tests__/OnboardingWizard.payment.test.tsx --reporter=verbose
npm run typecheck
npx eslint src/pages/business/OnboardingWizard.tsx src/pages/business/__tests__/OnboardingWizard.payment.test.tsx --ext .ts,.tsx
npx vitest run src/pages/business/__tests__/DashboardRecovery.test.tsx
```

**RED (before fix):** the retained evidence log records `Tests  7 failed | 3 passed (10)` — the 7
payment-truth failures failed for the expected reasons ("Stripe Connected" never shown from
authoritative status; false success after opening setup — button hidden, `window.open` called with
`undefined`; no error on missing `authorizeUrl`; no pending state; no duplicate guard; failed
recheck not surfaced). **Correction (Rev3):** of the 3 passing tests only 2 — server-error path and
skip-never-connects — were substantive regression guards; the third was the original
**assertion-less** unmount test, which passed vacuously and was replaced in Revision 2. It proved
nothing and must not be counted among proven guards. An earlier RED run reported
`9 failed | 1 passed`; that variance came from a test-helper defect (the walk helper filled
textboxes before the service step rendered), was fixed, and is superseded by the retained log
cited below.
Full log: `/tmp/cline/proceed-while-running-1792985910511-8u1na88.log`.

**RED (Revision 3 additions):** `Tests  4 failed | 14 passed (18)` — exactly the 4 new tests
failed; all 14 pre-existing tests kept passing. Retained output shows the stale-reject
navigation test failing at `getByText('Connect Stripe')` after the same-instance switch
(connecting was never reset, so the button still read "Connecting…"); the remaining three
failed on their new RED assertions (un-reset connecting state / connected badge never cleared /
no status error surfaced), consistent with the gaps under test.

**GREEN (after Revision 3):** exit 0, all 18 pass:

```
✓ marks Stripe connected only from the authoritative nested status payload
✓ opens the returned authorizeUrl and stays unconfirmed when the recheck says not connected
✓ marks connected when the bounded recheck after setup confirms true
✓ reports a recoverable error and never fakes success when no authorizeUrl is returned
✓ shows the server error and stays unconnected when the connect call fails
✓ shows a pending state after opening setup and only confirms on a fresh authoritative status
✓ treats a failed status recheck as unknown and never as success
✓ an authoritative false from a manual status check clears a previously connected badge (Rev3)
✓ a failed initial status check surfaces a recoverable error instead of silently showing unconnected (Rev3)
✓ ignores duplicate Connect Stripe activation while a connect is pending
✓ skip finishes the tutorial only and never marks payment as connected
✓ a connect POST that resolves after unmount must not open a popup or recheck status
✓ a deferred workspace switch discards the previous workspace's late status response (keyed remount — unmount semantics only)
✓ manual "Check connection status" shows Checking… then confirms a later Stripe completion
✓ a failed manual status check shows an error and recovers on the next check
✓ a popup-blocked setup window is a recoverable error that fires no recheck and allows retry
✓ a pending connect POST is invalidated by a same-instance switch; the new workspace can connect before the old POST settles (Rev3)
✓ a stale connect rejection after a same-instance switch must not surface an error or clear the new workspace's pending connect (Rev3)
```

**Verification (Revision 3):** payment suite → 18/18 pass, exit 0 (three consecutive runs,
including one mid-revision); `npx tsc --noEmit` → exit 0; `npm run lint` → exit 0 (0 errors;
1 pre-existing warning in unrelated `BusinessMessages.tsx`); adjacent
`DashboardRecovery.test.tsx` → 5/5 pass, exit 0. No TODO/FIXME/PLACEHOLDER markers in the
changed sources. **STATE_TOKEN never renders** is asserted in test 2.

## Mock envelope shapes (matches Axios non-unwrapping client)

- `POST /workspace/:id/finance/stripe-connect` → `{ data: { data: { stateToken, authorizeUrl } } }`
- `GET  /workspace/:id/finance/stripe-status` → `{ data: { data: { connected, accountId, chargesEnabled, payoutsEnabled } } }`

## Limitations / notes for QA

1. **Single-shot auto recheck + explicit manual refresh (by design, per QA direction):** the
   automatic recheck after opening setup is one bounded attempt; ongoing refresh is the explicit
   "Check connection status" action. No background polling loop was added (QA gap 1 offered the
   explicit-action option; that is what was implemented and tested).
2. **Step-entry does not refresh Stripe status:** the mount effect depends only on `workspaceId`,
   so navigating wizard steps does not re-fetch status — refresh happens on mount/workspace
   change or via the explicit refresh button. (An earlier revision of this report implied a
   "next mount/step entry" refresh; that wording was incorrect and is corrected here.)
3. Backend routes (`routes/workspaceFinance.ts`) untouched and **out of scope** per task;
   QA should independently verify server payloads nest under `data.data` through the Axios
   client (`frontend/src/lib/api.ts` unwraps nothing).
4. Tests exercise the real wizard flow (Hours → Service → Package → Staff skip → Payment)
   via MemoryRouter + Routes. **Scope note (corrected in Rev3):** the keyed-MemoryRouter
   workspace-switch test proves **unmount-and-remount** invalidation only — it does not
   exercise a real route-param update on a mounted instance. Same-instance route-param
   navigation (no remount) is covered by the two Revision 3 `useNavigate` tests.
5. The "Check connection status" refresh button now renders in **every** state (Rev3) so an
   authoritative `false` can be applied to a previously connected workspace; QA should note
   this small UI surface change on the payment step.
6. **Remaining gap for QA:** independent verification of the live server payload shapes through
   `frontend/src/lib/api.ts` (see 3). Optional: a polling variant if product later wants
   automatic confirmation without the manual button.
7. **Not a FIVE-TEST-GATE claim:** this report is developer evidence only; product acceptance
   remains with manager/QA per `docs/control/FIVE-TEST-GATE.md`.
