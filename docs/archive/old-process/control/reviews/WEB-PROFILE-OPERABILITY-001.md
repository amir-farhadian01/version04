# WEB-PROFILE-OPERABILITY-001 — Delivery report (handoff for independent manager QA)

- Task: WEB-PROFILE-OPERABILITY-001 (queue #2 of CLINE-FUNCTIONAL-REPAIR-QUEUE-001)
- Executor: Cline (GLM), role React customer-UI executor, attempt 1 of 3 (no cap resets)
- Status: DELIVERED — all executor checks PASS; product acceptance NOT claimed (manager owns browser replay per queue §2)
- Date: 2026-11-05
- Budget used: 1 of 3 attempts; well under 20 min; 2 source paths touched (Profile.tsx + new focused test)

## Defect addressed (F02, P1 — FUNCTIONAL-MENU-AUDIT-001-MANAGER.md)

Six React profile menu rows (My Appointments / Saved Businesses / Payments & Wallet /
Notifications / Help & Support / Settings) were non-semantic `<div onClick>` elements
with empty `() => {/* navigate */}` handlers: same content/URL, no API request, no
keyboard focus. A fabricated red badge `3` was hardcoded on Notifications with no
loaded data behind it.

## Read set (read-only, per queue authorization)

- `docs/control/tasks/CLINE-FUNCTIONAL-REPAIR-QUEUE-001.md` §2 + execution-control footer
- F02 row of `docs/control/reviews/FUNCTIONAL-MENU-AUDIT-001-MANAGER.md`
- `frontend/src/app/router.tsx` (verified routes)
- `frontend/src/pages/customer/Activity.tsx` (verified notification contract from task #1)
- `frontend/src/pages/customer/Profile.tsx` (target)
- Existing test patterns: `Activity.test.tsx`, `RequireAuth.test.tsx` (mock conventions only)
- Note: `customer-profile-controls.json` referenced by F02 does not exist anywhere under `docs/`; the F02 table row itself was used as the defect evidence.

## Changed files (exact)

1. `frontend/src/pages/customer/Profile.tsx` — 4 edits, 43 insertions / 17 deletions:
   - Import: added `Link` to the existing `react-router-dom` import.
   - `MenuItem` widget rewritten in place (small menu widget, allowed by queue):
     - `to` prop → renders a real `<Link>` (semantic anchor, native href, keyboard
       reachable) for established routes.
     - `onClick` prop → renders a real `<button type="button">` (same handler) for
       in-page actions.
     - `pending` prop → renders an `aria-disabled="true"` button with a visible
       "Coming soon" chip (`bg-nh-border/50 text-nh-text-muted`), dimmed
       (`opacity-60 cursor-not-allowed`), no chevron (does not imply a destination).
       Activation (click / Enter / Space) shows an honest snack:
       `"<Title> is not available yet — it is planned for a future release."`
     - The `badge` prop was REMOVED from the widget contract so a fabricated badge is
       structurally impossible here. No unread-count endpoint exists beyond
       `GET /api/notifications` (`read` field); that list is not loaded in Profile, so
       per "use actual count only if loaded" no badge is rendered at all.
     - Row styling preserved (same padding/gap/hover/active classes); `w-full text-left
       bg-transparent border-0` added so `<button>`/`<Link>` visually match the old div.
   - Six rows rewired:
     | Row | Before | After |
     |---|---|---|
     | My Appointments | silent noop div | pending button (aria-disabled + "Coming soon" + explanation snack) |
     | Saved Businesses | silent noop div | pending button (same pattern) |
     | Payments & Wallet | silent noop div | pending button (same pattern) |
     | Notifications | silent noop div + fake badge "3" | `<Link to="/app/activity">` — verified Activity page (task #1 independently passed) |
     | Help & Support | silent noop div | `<Link to="/contact">` — published Contact (`InformationPage slug="contact"`, router.tsx:95) |
     | Settings | silent noop div | pending button (same pattern) |
2. `frontend/src/pages/customer/Profile.test.tsx` — NEW focused vitest (6 tests), same
   conventions as `Activity.test.tsx` (vitest + RTL + MemoryRouter, mocked
   `lib/api.js` + `store/authStore.js`):
   - Notifications/Help are real links with exact hrefs `/app/activity` and `/contact`.
   - The four unsupported rows are buttons with `aria-disabled="true"` and visible
     "Coming soon" text.
   - No fabricated "3" badge anywhere.
   - Activating pending rows produces the honest "…is not available yet" explanation.
   - Pending rows stay keyboard focusable (`document.activeElement` check).
   - Working actions preserved: My Addresses / My Cars / Clear Cache buttons present;
     Clear Cache still opens its dialog; My Addresses still loads `/user-addresses`
     and shows the real empty state.

## Behavior preserved (untouched code paths)

Avatar upload, Edit profile modal, Share dialog/QR, My Addresses & My Cars CRUD +
accordions, Clear Cache dialog + localStorage handling (auth keys kept), logout
(`logout(); navigate('/auth/login', { replace: true })`), bottom nav, auth-gated
layout. No backend/billing/schema/auth-policy change; no installs; `lib/matching/`,
chat files, and root `src/` untouched.

## Checks run (exact commands and results)

| Command | Result |
|---|---|
| `cd frontend && npx vitest run src/pages/customer/Profile.test.tsx` | PASS — 1 file, 6/6 tests (exit 0) |
| `cd frontend && npm run lint` | PASS — 0 errors; 1 pre-existing warning in `pages/business/BusinessMessages.tsx` (untouched file, not introduced by this task) |
| `cd frontend && npm run build` | PASS — `tsc && vite build` succeeded; `Profile-D1KcPqbm.js` rebuilt (56.89 kB / 13.52 kB gzip) |
| `cd frontend && npm test` | PASS — 25 test files, 179/179 tests (includes the 6 new) |

Known benign stderr in jsdom: React "tag `<path>` is unrecognized" warning from the
pre-existing inline SVG icons — pre-existing noise, unchanged by this task.

## Decisions recorded for manager review

1. **Badge removed entirely, not conditionally rendered.** No notifications fetch
   exists in Profile and no unread-count endpoint exists beyond the list contract, so
   "actual count only if loaded" resolves to: no badge. Reintroduce only with real
   loaded data.
2. **My Appointments NOT mapped to `/app/orders`.** Orders ≠ appointments semantically;
   queue names only Help→Contact and Notifications→Activity as established wirings, so
   appointments is pending, not silently relabeled.
3. **Pending rows are focusable, aria-disabled buttons that explain on activation** —
   satisfies "explicit pending state" + "no silent noop" + keyboard access without
   pretending to navigate.

## Remaining for independent verification (manager)

- Browser replay (desktop + mobile viewport): all six rows yield verified destination
  or visible pending state; keyboard Tab/Enter/Space on each; focus rings native.
- No migration, commit, push, or deploy was performed or is requested in this handoff.

Ownership of WEB-PROFILE-OPERABILITY-001 is released to the manager for replay and
dispatch of queue item #3.
