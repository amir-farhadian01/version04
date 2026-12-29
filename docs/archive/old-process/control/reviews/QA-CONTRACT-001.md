# QA-CONTRACT-001 — Payment connection vs eligibility (static contract review)

Date 2026-10-26 America/Toronto. Executor: Cline (glm-5.3-flash, unchanged). Role: APIShield (.agents/backend-database-security-qa.md). Skill: gstack-qa-only (report-only; gstack-standards loaded first). Manager: Codex. Report-only static trace per docs/control/tasks/QA-CONTRACT-001.md. 1 of 3 attempts; single pass, no failures; inside 20-min budget.

## Scope compliance (what was NOT done)
No tests, no app/DB/Docker/Vite/emulator start, no network/live Stripe, no installs, no credentials/env/log/protected-root/src/lib-matching/chat reads, no code/schema/git changes. Read-only greps only. `git status` inspected (branch chore/issue-4-visual-sync; pre-existing dirty/untracked work preserved, none added).

## Documents read
docs/control/tasks/QA-CONTRACT-001.md; docs/control/README.md; .agents/backend-database-security-qa.md; .agents/qa-acceptance-coordinator.md (APIShield reference hit); ~/.cline/skills/{gstack-standards,gstack-qa-only,gstack-investigate}/SKILL.md; docs/control/reviews/QA-BASE-T1-RESULT.md (format/budget precedent only).

## Source inputs (the 6 authorized paths, SHA256)
- routes/workspaceFinance.ts 88bf8c84f360e7069a4c102a43a3015115aa5474e00bf989c30911327acf69b9
- frontend/src/pages/business/OnboardingWizard.tsx 3acd934af2ed4438e6cf6307b2b226fd544ba0f02e2c157b41a16d1947dcd84f
- frontend/src/lib/api.ts 04e36f471fbfbb2fb94784bdf5de883fca0170913f63381b25518ba1d9853eaa
- lib/stripeService.ts 2c5fc79aaac4ff9b27ea5fdeaea3e80e54517452ed9f432aa718f8ba7dd29532
- routes/adminPayments.ts 3011cf226a8d2bbeb0bad813768418426e15345d4b1a9fe5a470ee3fddb8e097
- prisma/schema.prisma 766e380b570b4700907d49c50822e7c9604c166966a67212dd3c46b41b112d6d

## Grep honesty
`rg` unavailable (exit 127, zero output, nothing installed); `grep` substituted on the same 6 explicit paths; no repo-wide search. 4 greps total:
1. `grep -c -E 'chargesEnabled|payoutsEnabled|stripeCharges|stripePayouts'` (6 files): workspaceFinance 6, OnboardingWizard 0, api.ts 0, stripeService 2, adminPayments 4, schema 2.
2. `grep -n -E` same pattern: the 14 cited matrix lines.
3. `grep -n -i -E 'receive payments|ready to|connected|stripe-status|stripeLinked|stripePending|statusChecking|linkStripe|PaymentStep'` OnboardingWizard.
4. `grep -rn -l 'APIShield'` .agents/*.md.

## Flag matrix (line-cited; statically proved from allowed files only)
| Fact | Evidence |
| --- | --- |
| `connected` = `!!(stripeAccountId && stripeEnabled)` — linkage flag only, no capability meaning | workspaceFinance.ts:435, returned :437-444 |
| `chargesEnabled`/`payoutsEnabled` = DB `stripeChargesEnabled`/`stripePayoutsEnabled` `?? false` | workspaceFinance.ts:441-442; schema.prisma:497-498 (`Boolean? @default(false)`) |
| Only writer found in allowlist: `account.updated` webhook copies Stripe `account.charges_enabled`/`account.payouts_enabled`, keyed on `account.metadata?.workspaceId` | stripeService.ts:438-455 (448-449) |
| Connect OAuth `authorizeUrl` carries only `stateToken`; no metadata param visible in allowlist | workspaceFinance.ts:385-397 |
| Admin `/stripe-workspaces` filters `stripeEnabled && accountId not null`; exposes `chargesEnabled`/`payoutsEnabled` raw (nullable) | adminPayments.ts:351-411 (363-364, 402-403) |
| Client-writable PUT settings accepts `stripeEnabled`/`stripeAccountId` — `connected` can be self-set with no server Stripe verification in allowlist | workspaceFinance.ts:24-33 (PUT :317+, echo :349-356) |
| Payment-intent creation gates on nothing but `getStripe()`; admin payout gates on `stripePaymentIntentId` only — no eligibility-flag gate in allowlist | stripeService.ts:91-95; adminPayments.ts:585-602 |
| Wizard consumes ONLY `connected` (`payload?.connected === true`) from `/finance/stripe-status`; `chargesEnabled`/`payoutsEnabled` never read (grep 0 in wizard+api.ts) | OnboardingWizard.tsx:76-79, 703-705, 900-907 |

## Wizard wording trace
- :552 subtitle "Connect Stripe to receive payments from customers" — instructional; implies linking enables receiving.
- :597-614 badge renders iff `stripeLinked===true`: "Stripe Connected" (:611) + **"Your business is ready to receive payments." (:613)**.
- :634-638 unconnected card "Connect your Stripe account to start receiving payments…" + skip note; :557-564 "Waiting for Stripe…" pending card; :615-619 stale-qualified statusError variant.

## Precise overclaim (statically proved)
Line 613 renders iff server `connected===true` (76-79), which proves only `stripeAccountId` non-null + `stripeEnabled` (:435). It asserts payment readiness while `chargesEnabled`/`payoutsEnabled` are never consulted, are nullable webhook-populated defaults-false (schema :497-498), and `connected` is client-settable (:24-33). The backend itself gates no payment flow on these flags (matrix), so the claim matches neither data nor policy — and the inverse claim ("cannot receive payments") is equally unprovable from these flags. Both directions overclaim; linkage is the only provable fact.

## Statically proved vs inferred vs unknown
Proved: all matrix rows and wording lines. Inferred (marked): PUT echo path implies self-set linkage (body-update line truncated in read; schema+select prove acceptability). Unknown (not opened, outside allowlist): OAuth callback route and whether `workspaceId` reaches `account.metadata` (⇒ flags may never populate); `lib/stripe.ts` `getStripe()` config; any other flag writers; route registration.

## Mock fixtures needed (charges/payouts false cases; axios `api` mocked, no network)
- F1 status → `{data:{data:{connected:true,accountId:'acct_test',chargesEnabled:false,payoutsEnabled:false}}}` → badge allowed, readiness claim forbidden.
- F2 same with both flags `true` → identical neutral copy (pins "no formula branch"). Current UI cannot distinguish F1/F2 — that indistinguishability is the defect.
- F3 `{connected:false}` → unconnected card, no badge. F4 rejected promise after prior linked → :615-619 stale copy, no readiness claim.

## Risks / counterevidence
If copy later branches on `chargesEnabled`, webhook-only staleness (metadata keying unknown) could wrongly block active workspaces — keep copy linkage-scoped; do not invent an eligibility formula (per task). "Linked" rests on a self-settable flag: acceptable as wizard guidance, not as payment enforcement. Backend non-use of flags means no behavioral break from a copy-only change.

## Proposed bounded follow-up task (for manager; NOT executed here)
Backend untouched; frontend copy+test only, one file + one test file: (1) replace OnboardingWizard.tsx:613 with linkage-only wording, e.g. "Stripe account linked. We'll confirm payment activation once Stripe verifies your account." (asserts neither readiness nor failure); optional same-pass edit :552 → "Link your Stripe account — payment activation is confirmed by Stripe."; no other lines. (2) Vitest unit test on PaymentStep/OnboardingWizard with fixtures F1-F4 asserting the copy invariants above. Acceptance: npm run typecheck + focused vitest in frontend; browser evidence only if manager expands scope (currently restricted).

## Verdict
Static contract evidence delivered for manager acceptance. NOT a product PASS: five-test gates T1-T5 all UNVERIFIED (no runtime exercised, per task). Static-only review, same limitation class as accepted QA-BASE-T1 (budget and partial-inventory limitations apply).
