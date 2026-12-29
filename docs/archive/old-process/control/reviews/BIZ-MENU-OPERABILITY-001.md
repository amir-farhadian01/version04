# BIZ-MENU-OPERABILITY-001 — Executor delivery report

- **Task ID:** BIZ-MENU-OPERABILITY-001 (section 3 of `docs/control/tasks/CLINE-FUNCTIONAL-REPAIR-QUEUE-001.md`)
- **Executor role:** React Business UI executor (web-dashboard surface, per `.clinerules/07-role-skill-accountability.md`)
- **Date:** 2026-11-05
- **Status:** DELIVERED — revision R1 applied — awaiting Codex independent acceptance (browser replay is Codex's per queue "Execution control")
- **Attempts:** R0 = 1 task-level attempt (3 intra-attempt test iterations, no scope change). R1 = attempt 2/3, focused tests passed on first run.

## Objective and scope

Make the business dashboard menu and shortcuts semantic and keyboard-operable; wire only established, authorized destinations; resolve the two proven no-ops (Offers/Orders/Jobs, Payment Settings) honestly without inventing capabilities; preserve the 7 working destinations and the active "My Business" current state; correct mobile drawer open/close/Escape behavior.

- **Allowed files:** `frontend/src/pages/business/BusinessDashboard.tsx`, one focused test, this report.
- **Read-only inputs (9 total, within the 12 cap):** repair queue §3; `frontend/src/pages/business/BusinessDashboard.tsx`; `frontend/src/app/router.tsx` (route truth); `docs/control/reviews/FUNCTIONAL-MENU-AUDIT-001-MANAGER.md` (F03/F04 only); `frontend/src/pages/business/__tests__/DashboardRecovery.test.tsx`; `frontend/src/pages/customer/Profile.tsx` (established conventions); `frontend/src/pages/customer/Profile.test.tsx`; `frontend/package.json`; `frontend/src/components/ui/phone/BottomNav.tsx` (focus-ring token).
- **Excluded (untouched):** router, API client, auth logic/policy, schema, billing, BottomNav/StatusBar shared components, all other pages, lib/matching/, chat, src/, server. No installs, commits, pushes, deploys.

## Changes (single owned file + focused test)

1. **Desktop sidebar + mobile drawer rows** now share one renderer (`renderMenuItems`):
   - 8 real `<Link>`s (My Business current page + 7 established routes) — natively keyboard-operable; visible `focus-visible` outline using the codebase's `--nh-primary` token (same pattern as `BottomNav.tsx`).
   - `aria-current="page"` on "My Business" — replaces the hardcoded "first item highlighted" index check; current state is now announced, not just colored.
   - "Offers, Orders & Jobs" and "Payment Settings" render as `type="button"` with `aria-disabled="true"`, muted styling, a visible **"Coming soon"** chip, and an activation explanation via `role="status"` ("…is not available yet — it is planned for a future release.") — exactly the manager-verified Profile.tsx pending-row convention. Never a silent no-op.
2. **Hamburger** is now a real `<button type="button">` with `aria-label="Open business menu"`, `aria-expanded`, `aria-controls="biz-mobile-menu"`, and focus ring.
3. **Mobile drawer** is a `role="dialog"` (`aria-modal`, labelled "Business menu"). Document-level Escape listener closes it and returns focus to the hamburger button. Backdrop click still closes (unchanged).
4. **Quick links (My Clients / Finance / Staff)**, **both "See all →"** (desktop + mobile), **"Manage →"** (staff — the audit-passing pointer shortcut, preserved), and **Top Customer cards** converted from pointer-only `div`/`span` to real `<Link>`s to the same verified destinations; ambiguous links carry explicit accessible names ("See all upcoming appointments", "Manage staff").
5. **Drawer "Settings"** — found to be an additional silent no-op (no settings route exists anywhere). Rendered honestly as `aria-disabled` + "Coming soon" + activation explanation; recorded below as BLOCKED capability rather than invented.
6. **Drawer "Logout"** — was a dead pointer-only div. Wired to the established, Profile-screen sign-out contract (`logout(); navigate('/auth/login', { replace: true })` via `useAuthStore`). This reuses an existing client capability; no auth policy or API change. Flagged for manager review as the one judgment call beyond the enumerated 10 entries — a disabled "Logout" would have been a misrepresentation (logout demonstrably exists).
7. `handleMenuClick`/`navigate`-based routing removed from menu paths (superseded by links); `navigate` retained only for logout.

## Acceptance mapping (F03/F04)

| Acceptance criterion | Evidence |
|---|---|
| Tab reaches all 10 entries | All are native `a[href]` / `button[type=button]` — no `tabIndex` overrides, no `div` handlers remain in nav paths (test 1) |
| Enter/Space works | Native link/button semantics (tests 1, 5, 6) |
| Working routes preserved | All 7 hrefs asserted equal to established routes (tests 1, 3) |
| My Business stays current, intended | `aria-current="page"` on link to dashboard index (test 1) |
| 2 no-ops resolved without misrepresentation | `aria-disabled` + visible "Coming soon" + `role="status"` explanation; no navigation, no invented API call (test 2) |
| Mobile menu open/close + Escape | `aria-expanded` toggle, dialog open/close, Escape closes and refocuses toggle (tests 4, 5) |
| Staff pointer shortcut keeps passing | Preserved as "Manage staff" + "Staff" links (test 3) |
| No billing/auth/backend creation | Diff limited to the one owned file; only client-side established contract reused |

## BLOCKED capabilities (recorded, not invented)

- **Offers, Orders & Jobs** — no business orders/offers route or list page exists in the readonly router; no authorized destination to wire. BLOCKED pending product decision.
- **Payment Settings** — no payments/settings route; billing surface does not exist. BLOCKED; any billing work is out of scope and approval-gated.
- **Drawer Settings** — no settings route exists for any role. BLOCKED, honestly marked.

## Verification evidence (executed, not assumed)

| Check | Command | Result |
|---|---|---|
| Focused tests (new + existing regression) | `npx vitest run src/pages/business/__tests__/BusinessMenuOperability.test.tsx src/pages/business/__tests__/DashboardRecovery.test.tsx` | **2 files, 11/11 passed** |
| Full frontend suite (regression) | `npx vitest run` | **26 files, 185/185 passed** |
| Production build (tsc + vite) | `npm run build` | **✓ built in 2.43s, 0 errors** |
| Scope check | `git diff --stat` | 1 file changed (117+/59−), 1 new test file; nothing else touched |

New test: `frontend/src/pages/business/__tests__/BusinessMenuOperability.test.tsx` — 6 cases covering the acceptance table above, mocking `lib/api` and `authStore` only.

## Boundaries honored

No API, auth, schema, billing, install, commit, push, deploy, or runtime/server changes. `src/` restrictions, `lib/matching/`, and chat files untouched. Provider/model settings unchanged. Nothing irreversible performed.

## Handoff / remaining risks

- **Not done by executor (by design):** actual mobile (390px) / desktop (1440px) browser replay and pointer-path verification are Codex's independent verification per the queue's execution-control rule ("Codex actualAPI/browserverify before nexttaskdispatch"). jsdom tests cover the state machine but not real rendering.
- Release ownership is hereby **released to the manager**. No commit made; working tree left for Codex diff review. Note: the branch already carried unrelated authorized work-in-progress from earlier tasks (e.g., OnboardingWizard files) — my diff is limited to the two files listed above.
- Visual delta risk: drawer rows gained `rounded-xl` (focus-ring affordance) and the two pending rows are visibly muted with a chip; otherwise pixel behavior is unchanged from the original layout values (paddings preserved per desktop/drawer variant).
- If the logout wiring is judged out of scope, revert is one button onClick in `BusinessDashboard.tsx` (renderMenuItems and all acceptance tests remain valid).

---

# Revision R1 — drawer focus trap (2026-11-05, attempt 2/3)

**Manager finding (R0 acceptance):** at 390px, opening the aria-modal "Business menu" with Enter left `document.activeElement` outside the dialog.

## R1 changes (same owned file only)

1. **Focus moves into the drawer on open** — the open effect focuses the first entry (My Business link); the dialog container carries `tabIndex={-1}` as a valid fallback target.
2. **Tab / Shift+Tab stay inside** — document-level keydown handler computes the drawer's focusables at event time (`a[href], button:not([disabled])`): wraps last→first on Tab and first→last on Shift+Tab, and recovers focus into the drawer (first/last per direction) if focus ever lands outside while open.
3. **Focus restore on every non-navigating close** — Escape (existing) and backdrop close now share `closeDrawer()`, which returns focus to the hamburger toggle. Backdrop carries `data-testid="biz-menu-backdrop"` for deterministic testing. Drawer link activation still closes via its own path and unmounts with navigation, so no focus restore is needed there.
4. **Route activation unchanged** — same `<Link>` destinations; no handler or href changed.
5. **Logout retained and explicitly tested** — per R1 instruction, the drawer Logout (established Profile sign-out contract) is kept and covered by the existing dedicated test ("signs out from the drawer using the established logout contract": asserts `logout()` called once and the sign-in screen rendered).

## R1 tests added (`BusinessMenuOperability.test.tsx`, now 8 cases)

- "moves focus into the drawer on open and keeps Tab and Shift+Tab cycling inside it" — asserts focus lands on the first entry after open, Shift+Tab from the first entry wraps to the last focusable (≥10 focusables asserted), and Tab from the last wraps back to the first.
- "restores focus to the toggle when the drawer is closed via the backdrop" — closes via backdrop, asserts dialog removed and focus back on the toggle.
- Pre-existing R0 tests unchanged and still passing, including Escape focus restore and route activation (drawer Finance click renders the sub page).

## R1 verification evidence (executed)

| Check | Command | Result |
|---|---|---|
| Focused tests (new + existing regression) | `npx vitest run src/pages/business/__tests__/BusinessMenuOperability.test.tsx src/pages/business/__tests__/DashboardRecovery.test.tsx` | **2 files, 13/13 passed** (8 new-file cases) |
| Full frontend suite (regression) | `npx vitest run` | **187/187 passed** |
| Production build (tsc + vite) | `npm run build` | **✓ built in 2.70s, 0 errors** |
| Scope check | `git diff --stat` | Still exactly 1 owned file changed (145+/59−) + 1 test file + this report |

## R1 remaining notes

- Actual 390px/1440px browser replay (focus visibly inside dialog, wrap cycling, Escape/backdrop restore) remains Codex's independent verification; jsdom covers the state machine and focus targets.
- Known subtlety for replay: the two "Coming soon" rows remain in the Tab cycle intentionally (focusable + aria-disabled + explains itself on activation, matching the Profile convention).
- No new scope, files, dependencies, commits, pushes, or deploys. Release ownership released to the manager.
