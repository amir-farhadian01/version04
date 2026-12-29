# FUNCTIONAL-MENU-UX-001 — Role Review

- Date: 2026-11-04. Owner: Cline/ux-handoff-reviewer (static). Verdict: **STATIC_REVIEW — readiness FAIL** (business surface fails baseline operability); customer/owner classifications pending root's functional results.
- Evidence base: root-owned artifacts `/tmp/version04-functional-menu-audit/{customer,provider,owner}-initial.json` + screens; bounded source read `frontend/src/pages/business/BusinessDashboard.tsx`. Snapshots = observed browser inputs (untrusted content), no code changed during review.
- Sources counted: 11 (ledger shared with sibling reports).

## Findings (max 5, priority order)

**U1. Business workspace: sidebar + shortcut controls are pointer-only — keyboard/AT operability failure. HIGH.**
- Evidence: FACT — `provider-initial.json` sidebar navigation renders 10 entries as plain text (no button/link roles); shortcuts `My Clients/Finance/Staff`, `See all →`, `Manage →` likewise. FACT — source `BusinessDashboard.tsx` L229–237/264/313/361/430–436/471 use `div/span onClick`, no semantic controls.
- Severity: high. Actor: provider + all keyboard users. Impact: navigation, task completion, and recovery are mouse-gated across the entire workspace; violates baseline operability (focusable, labelled, activatable controls).
- Fix: convert to `<button>`/`<Link>` (+`aria-current`), visible focus ring, Enter/Space activation; visuals unchanged.
- Acceptance: (a) Tab order covers all 10 sidebar items + 3 shortcut cards + see-all/manage links; (b) Enter activates each; (c) AT role announcement correct; (d) root's `navigation-results.json` reconciles with zero pointer-only controls on `/business/*`. Owner: web business team. Keyboard classification pending root results — static expectation: fail.

**U2. Customer news cards: non-interactive CTA text — task-completion + a11y gap. MEDIUM-HIGH.**
- Evidence: FACT — `customer-initial.json`: 5 cards, each `- text: Tap to read more`, no control role; headings level 3 present.
- Severity: medium-high. Actor: customer. Impact: the primary content task ("read the community bulletin") has no keyboard path and ambiguous tap target.
- Fix: card CTA becomes link/button ("Read article") with accessible name; whole-card activation may remain as enhancement behind the real control.
- Acceptance: keyboard-only user completes read-a-bulletin task; focus visible on card CTA. Owner: web customer team.

**U3. Weather/error copy conflates empty and failure states on the homepage hero. MEDIUM.**
- Evidence: FACT — `/api/home/weather` 200 alongside literal `--° Weather unavailable` / `Hourly forecast unavailable` (`customer-initial.json`). Root cause UNVERIFIED (empty payload vs parse gap).
- Severity: medium. Actor: customer. Impact: recovery is impossible when the UI can't distinguish "nothing yet" from "broken" — no retry affordance observed for weather.
- Fix: state machine with three distinct UIs: loading / empty (neutral copy) / error (message + Retry button). Reuse existing retry pattern (see `BusinessDashboard.tsx` L144 Retry precedent).
- Acceptance: seeded 5xx → Retry visible and functional; 200-empty → neutral copy, no "unavailable" wording. Owner: web customer team.

**U4. Owner admin is the accessibility exemplar — preserve as the convention. LOW (positive finding + guardrail).**
- Evidence: FACT — `owner-initial.json`: full sidebar as real `<a href>` links (Dashboard…Settings, plus Back to Site), quick-action BUTTONs with descriptive text ("KYC Reviews — 2 pending identity verifications").
- Severity: low (informational). Actor: owner/admin. Impact: none today; this is the in-repo pattern U1/U2 fixes should copy.
- Acceptance/guardrail: any nav refactor adopts admin's link+aria pattern as reference; no regression on admin surface. Owner: root reconciles conventions.

**U5. Three surfaces, three nav idioms; error/empty states not yet exercised by functional pass. MEDIUM (consistency + verification gap).**
- Evidence: FACT — customer = bottom-nav buttons + footer links; provider = plain-text text nav; owner = link sidebar. FACT — `errors: []` in all three snapshots: no error path captured yet.
- Severity: medium. Actor: multi-role users (person may hold customer+provider+owner identities). Impact: role switching re-learns navigation; untested error surfaces leave recovery unknown rather than known-good.
- Fix: shared navigation conventions (semantic controls, focus management, aria-current) across React surfaces; Flutter already follows InkWell/semantics pattern from prior task (evidence: prior FLUTTER-PROFILE-SUPPORT-001 report).
- Acceptance: one keyboard-behavior spec applied to all React surfaces; root's functional results cover ≥1 error + ≥1 empty state per surface before readiness can be re-evaluated. **Not run ≠ PASS** — explicitly no certification of untested buttons.

## Explicitly blocked / unknowns
- `navigation-results.json` absent at write time: U1 keyboard verdict is static first-pass; root's actual navigation test supersedes.
- All findings are static analysis of observed artifacts + bounded source reads; no runtime was started, no code changed, no user research invented.
- Readiness: **FAIL for business surface operability (U1/U2 remediation required before any readiness claim); customer/owner pending root functional reconciliation.**