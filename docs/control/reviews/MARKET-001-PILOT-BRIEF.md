# MARKET-001 — Internal pilot evidence brief

Date: 2026-10-26 | Owner: sales-supply + market-intelligence via Cline (glm5.3flash) | Manager: Codex | Final authority: Amir
Status: DRAFT_RESEARCH_REQUIRED — static internal brief only. NOT market validation, NOT five-gate QA PASS, NOT a market selection. Decision needed: whether/where to pilot; this brief organizes facts, hypotheses and missing evidence and does not decide.

## Repository facts (dated)
- 2026-08-11 ROADMAP: hyperlocal social marketplace; any-vertical services, Business Workspace, booking/orders/payments, reviews; Stripe approved; transport V2 starter code; MVP sign-off is HISTORICAL, fresh verification outstanding.
- 2026-08-26 PRODUCT.md: RESEARCH REQUIRED, live journeys unverified; ICP.md and POSITIONING.md: templates only; markets/ has no active micro-market.
- WEEKLY_SCORECARD: metric contract UNRESOLVED — candidate sets A/B differ on match eligibility, completion recognition, utilization, dispute denominators; no live values; gate HOLD — DATA REQUIRED.
- SALES-UX-001 (2026-10-25, static): S1–S4 journey hypotheses; "manual assisted pilot after scoped approval" named as alternative; launch verdict INSUFFICIENT EVIDENCE.

## Pilot options — HYPOTHESES ONLY (no demand/cost/market-size scores; nothing selected)
- A "appointment vertical": geography TBD × home/beauty-style appointment services. Tests S1–S3 flows; high trust burden expected; untested.
- B "high-frequency local": geography TBD × frequent low-ticket services (food/events-style). Faster repeat signal hypothesized; dispatch/economics unvalidated.
- C "supply-first": one category, recruit and verify a small provider pool before any demand push (roadmap growth order step 4). Value claim unproven.

## Manual-assisted (no-build) alternative
- With scoped approval: Amir/ops manually fulfil a handful of real customer↔provider matches (chat/manual coordination) and log failure reasons. Validates the value loop before any dashboard/feature work; consent + LEGAL gate required before any real contact.

## One value loop to test (fix geography × category before any test)
- Customer need → request → match to VERIFIED provider → accepted booking → completed transaction (canonical definition UNRESOLVED) → review → repeat/referral. Provider side: verified demand, paid work, reputation.
- Loop "works" only if ≥1 completed transaction AND ≥1 voluntary repeat occur within an agreed window (window UNRESOLVED).

## Metric candidates — denominators/windows UNRESOLVED (do not populate)
- Activation: customer = first eligible request submitted / new-customer cohort; provider = verified + first accepted request / onboarded-provider cohort.
- Completion: completed local transactions. Set A "paid/recognized under canonical definition" vs set B "eligible locally completed orders" — analytics owner must pick one; denominators differ.
- Repeat: customers (and providers) repeating within a defined window / eligible cohort. Window, exclusion and retry rules: RESEARCH REQUIRED.

## Evidence needed before choosing geography/category/customer/provider
- Geography: founder access, verifiable provider density, trust/regulatory burden — NONE gathered. Category: job frequency, urgency, current alternative, willingness to pay (ICP template fields unfilled).
- Customer/provider profiles: zero interviews or behavioral data recorded; instrumentation coverage unverified (scorecard DATA CONNECTION REQUIRED).

## Top 5 draft interview questions (non-leading intent; consent + wording review required before use)
1. Walk me through the last time you needed [job] done nearby — what did you do? 2. What was hardest about that? 3. How often does this come up, and how urgent is it usually? 4. What made you trust or distrust the person who did it? 5. What would make you switch from your current way?
- No hypothetical-pricing questions (intent ≠ behavior). Provider-side question set is a GAP. Answers must be de-identified; none exist yet.

## Legal / safety / consent constraints
- No outreach, messages, CRM use, recruitment or data collection without consent/CASL review and explicit approval. No public claims (positioning empty). KYC/verification gates provider eligibility. No real PII, raw sensitive data or secrets in repo artifacts. LEGAL/SAFETY/MONEY-ACTION gates apply to every external action.

## Gaps (exact)
- No candidate geography/category evidence; no ICP/positioning content; metric contract unresolved (A vs B); instrumentation unverified; provider-side interview guide missing; production availability unverified.

## Stop / continue signals and next owner
- STOP: any external contact without consent + approval; no personally-accessible geography exists; interview guide remains leading; metric contract still unresolved → keep HOLD.
- CONTINUE (only after Amir decides): Amir names ≤3 candidate geographies + approves the research plan → market-intelligence builds a dated evidence ledger → analytics resolves the metric contract → sales-supply drafts (never sends) provider outreach.
- Next owner: Amir (market choice + all approvals); Codex coordinates.

## Smallest research action (no feature-building)
- Amir approves 5 customer + 3 provider consented, non-leading conversations across ≤3 personally-accessible candidate geographies/categories; output is a dated evidence ledger feeding micro-market-selection with weights set before any scores.

## Gate status
LEGAL: internal-only, nothing sent/published. SAFETY: internal-only, no verification decisions. MONEY/ACTION: none — no spend, no sends, no external writes. Public launch verdict: INSUFFICIENT EVIDENCE.

## Read set (8 docs + 2 role cards + 2 skills; no repo-wide search, no source code)
docs/ROADMAP.md; marketing/context/{PRODUCT,ICP,POSITIONING}.md; marketing/markets/README.md; marketing/metrics/WEEKLY_SCORECARD.md; docs/control/tasks/{MARKET-001,SALES-UX-001}.md; docs/MARKETING-OPERATING-MODEL.md; .agents/growth/{README.md, sales-supply/AGENT.md, market-intelligence/AGENT.md}; skills: customer-research, micro-market-selection.
