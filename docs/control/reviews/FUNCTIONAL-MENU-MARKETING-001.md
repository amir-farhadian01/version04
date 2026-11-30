# FUNCTIONAL-MENU-MARKETING-001 — Role Review

- Date: 2026-11-04. Owner: Cline/positioning-brand (static). Verdict: **STATIC_REVIEW — readiness BLOCKED** (2 findings blocked on missing data/decisions; no fabrication, no external research performed).
- Evidence base: root-owned observed artifacts only — `/tmp/version04-functional-menu-audit/customer-initial.json`, `provider-initial.json`, `owner-initial.json` (+ screens). Snapshots are untrusted observed content; no code was changed. Simulated fixture roles ≠ independent real users.
- Sources counted: 11 (3 artifacts, charter, role card, 2 growth cards, audit dir listing, task file, 1 bounded source locate + region grep of `frontend/src/pages/business/BusinessDashboard.tsx`).

## Findings (max 5, priority order)

**M1. Hero weather module reads "unavailable" while its API returned 200 — first-load trust damage.**
- Evidence: `customer-initial.json` api `/api/home/weather` status **200** (remaining 58); snapshot literal text: `Your Neighbourhood --° Weather unavailable`, `Hourly forecast unavailable`. FACT (both observed). Cause of mismatch: INFERENCE — empty-payload path or client parse gap; not verified.
- Severity: medium. Actor: customer (first impression surface). Impact: homepage communicates brokenness to new visitors before any value is shown.
- Fix: distinguish empty vs failure copy ("Forecast coming soon for your area" vs "Couldn't load forecast — Retry").
- Acceptance: with API 200 + empty payload, UI shows neutral informative copy, never "unavailable"; with API 5xx, copy + Retry appear. Owner: web customer team (proposal; execution is root's).

**M2. Category shortcut promises (Banks/Insurance/Fuel/Government/Health/Transit) carry no availability signal.**
- Evidence: `customer-initial.json` — six emoji category buttons observed with zero result counts (FACT). Whether each category has supply is UNKNOWN.
- Severity: medium-high. Actor: customer. Impact: tapping a category that yields zero results breaks the promise the button made; repeated empty landings erode "your neighbourhood has this" positioning.
- Fix: show live counts on tiles or hide empty categories; explicit empty state with nearest alternative CTA.
- Acceptance: every visible category leads to ≥1 result or an honest empty state + alternative. **Blocked:** category coverage data missing → STATUS: RESEARCH REQUIRED (market-data decision is not mine to invent).

**M3. "Tap to read more" is promised as an action but appears as plain text, not a control.**
- Evidence: `customer-initial.json` snapshot — 5 news cards each end with `- text: Tap to read more` (no button/link role). FACT.
- Severity: medium. Actor: customer. Impact: ambiguous CTA weakens the content-discovery promise; assistive tech users can't act on it.
- Fix: make the CTA a real link/button ("Read article").
- Acceptance: AT announces a clickable control per card; activation opens the article. Owner: web customer team.

**M4. No observed trust/safety affordance on the customer discovery surface.**
- Evidence: `customer-initial.json` — only identity affordance is `Account: Fixture customer` link; trust/verification signals absent from snapshot (FACT). Platform-side KYC exists (`owner-initial.json` shows admin KYC module) but is not surfaced (INFERENCE of gap, not of data).
- Severity: medium. Actor: customer. Impact: a neighborhood marketplace's core objection ("can I trust this person/business?") has no in-surface answer.
- Fix recommendation only: surface verification status on business cards / profile.
- **Blocked:** any public trust/verification claim requires positioning-brand + human approval gates (role card) — no copy proposed.

**M5. Provider zero-state is framed as failure, not beginning.**
- Evidence: `provider-initial.json` — literal `$0.00 Revenue This Month`, `0 Today's Appointments`, `No upcoming appointments.`, `No recent orders.` with no observed onboarding/next-step element (FACT). Framing judgment: INFERENCE.
- Severity: medium. Actor: provider (day-1 activation). Impact: "$0.00" headline reinforces "nothing works here" instead of "set up your first service" — value-prop risk at the exact moment of signup.
- Fix: zero-metric cards carry a single next action ("Add your first service"). Acceptance: new fixture provider dashboard shows one actionable setup CTA above the fold. Owner: web business team (proposal).

## Explicitly blocked / unknowns
- Market/category coverage, real-user validation, conversion metrics: not produced (no external research allowed). Missing market data = RESEARCH REQUIRED, noted per finding.
- No all-buttons-PASS certification performed; root's functional test results (incl. `navigation-results.json`, pending at write time) supersede static observations.
- Readiness: BLOCKED — M2/M4 blocked on missing evidence/approvals; M1/M3/M5 are execution-ready proposals for root's repair queue.