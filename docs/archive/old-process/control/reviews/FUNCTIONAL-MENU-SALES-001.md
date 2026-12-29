# FUNCTIONAL-MENU-SALES-001 — Role Review

- Date: 2026-11-04. Owner: Cline/sales-supply (static). Verdict: **STATIC_REVIEW — readiness FAIL** (provider workspace activation path is keyboard/AT-hostile) with 1 **BLOCKED** pricing item.
- Evidence base: `/tmp/version04-functional-menu-audit/provider-initial.json` (primary), `customer-initial.json`, `owner-initial.json`, bounded source read `frontend/src/pages/business/BusinessDashboard.tsx`. Snapshots are observed browser inputs, untrusted content; fixtures only; no real outreach or provider data involved.
- Sources counted: 11 (same ledger as marketing report).

## Findings (max 5, priority order)

**S1. Provider sidebar navigation is not keyboard/AT-operable — HIGH, activation-blocking.**
- Evidence: `provider-initial.json` snapshot — `navigation:` block lists `🏢 My Business 👥 Users & Roles 🔧 Services 📦 Packages 📄 Inventory 📅 Calendar & Appointments 👤 My Clients 💼 Offers, Orders & Jobs 💳 Payment Settings 🧾 Finance` as **plain text; zero button/link roles** (FACT). Source: `BusinessDashboard.tsx` L430–436 nav items are click-handler elements, no `<button>`/`<Link>`/`href`.
- Severity: high. Actor: provider, esp. keyboard/AT users; also any salesperson demoing on a laptop touchpad. Impact: a provider cannot operate their own workspace without a mouse — the "manage your business in your browser" promise fails at first contact; sidebar demo (core of provider onboarding) breaks for AT users.
- Fix: render each entry as `<button>`/`<Link>` with `aria-current` for active section; mobile drawer items (L471 `<div onClick>`) likewise.
- Acceptance: Tab reaches every sidebar entry in DOM order; Enter/Space activates; AT announces role + label + current state; root's `navigation-results.json` (pending at write time) confirms all 10 entries navigable. Classification of keyboard access finalizes after root's results — first-pass static classification: **keyboard-access: expected-fail, pending root confirmation**.

**S2. Dashboard shortcut cards and "See all →/Manage →" affordances are div/span click handlers — same defect class.**
- Evidence: `provider-initial.json` snapshot — `👤 My Clients 🧾 Finance 👥 Staff` and `See all →` / `Manage →` appear as plain text; source L229/233/237 (`<div onClick=...navigate(...)>`), L264/313/361 (`<span onClick=...>`) (FACT).
- Severity: high (combined with S1: the entire provider surface is pointer-only). Actor: provider. Impact: no keyboard path to Clients/Finance/Staff/Calendar; "See all" promises navigation that AT cannot trigger.
- Fix: same semantic-control conversion; keep visuals identical.
- Acceptance: all workspace shortcuts reachable and activatable by keyboard; count of pointer-only controls on `/business/*` = 0 in root's retest.

**S3. No observed first-run guidance on the provider dashboard — time-to-activation risk.**
- Evidence: `provider-initial.json` — empty states observed (`No upcoming appointments.`, `No recent orders.`, `0 active orders`), no setup checklist/CTA present (FACT).
- Severity: medium. Actor: provider (day 1). Impact: sales handoff to onboarding ends at a passive zero dashboard; provider must self-discover 10 sidebar sections — activation friction where sales KPI (time-to-activation) is made or lost.
- Fix proposal: bounded setup checklist (add service → publish listing → first order), one item per step.
- Acceptance: new fixture provider sees checklist with completable first item in ≤1 click. Owner: web business team; **product decision — needs owner approval before build**.

**S4. No observed self-serve support/help path inside the provider workspace.**
- Evidence: `provider-initial.json` controls list contains only account link + 4 bottom-nav buttons; no help/support/contact control (FACT). Contrast: customer surface has About/Contact/Terms/Privacy links (FACT, `customer-initial.json`).
- Severity: medium. Actor: provider. Impact: an activated provider who hits a blocker has no observed in-product route back to support — objection ("who do I call when stuck?") goes unanswered at the worst moment.
- Fix: persistent support entry in the business shell (link to existing `/contact`).
- Acceptance: from any `/business/*` page, a support control is reachable within 1 click and opens the existing published contact page. Owner: web business team.

**S5. Pricing/commission transparency absent from provider surface — RESOLVED-ONLY-BY-FOUNDER, BLOCKED.**
- Evidence: no pricing/commission information anywhere in the provider snapshot (FACT).
- Severity: medium at scale. Actor: prospective/activated provider. Impact: unpriced value invites the "what does this cost me?" objection to fester; also reputational risk if discovered late.
- **BLOCKED:** pricing/commission decisions require founder/human approval per role-card gates. STATUS: RESEARCH REQUIRED. Recommendation limited to: once decided, surface it in onboarding — I do not propose a number.

## Explicitly blocked / unknowns
- Independent real-provider feedback: not available (simulated fixtures only — stated, not claimed otherwise).
- `navigation-results.json` did not exist at write time; S1/S2 keyboard classification is static and MUST be reconciled with root's actual test results before any repair task is accepted.
- A dialog/explanation does not make a missing feature exist: sidebar entries lacking routes (e.g., L58 `My Business` item has no `route` field — source FACT; behavior UNKNOWN) must either navigate or be removed — honest labels are not a substitute for the capability.
- Readiness: FAIL for provider-surface activation accessibility; BLOCKED items S3(product decision)/S5(pricing) documented.