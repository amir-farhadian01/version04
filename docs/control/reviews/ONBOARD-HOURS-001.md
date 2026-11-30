# ONBOARD-HOURS-001 — Executor report
2026-10-28; Cline/DashboardProbe. NOTE: the original executor handoff was not persisted (HISTORY 2026-10-28 records "report file absent"). This file is reconstructed from the independent manager QA record (ONBOARD-HOURS-001-MANAGER-QA.md) and coordination history. No Hours product rework was performed while writing it.

## Scope
Opening-hours persistence through the existing BusinessPortfolio contract plus wizard control accessibility/layout, within the allowed files OnboardingWizard.tsx and its focused wizard tests only.

## Changes delivered
- saveHours now PUTs /companies/:id/portfolio with camelCase { businessHours } (7-day open/close/isOpen retained); the generic PUT /companies/:id with unknown business_hours (500) is gone.
- Redundant wizard-owned local BottomNav removed; viewport bottom inset reserved (final frozen 104px) so the shared AppShell nav no longer obstructs Next/Back.
- Navigation/action controls converted to semantic type=button with disabled-while-saving; day open/closed toggles are keyboard-operable switches with day name + checked state.

## Verification (bounded; executor-run checks re-verified independently by manager)
- frontend typecheck and production build clean; focused wizard tests PASS (hours 4 + payment 21 = 25, labelled mocks, no endpoint mocked as always-OK).
- Manager QA: real UI PUT 200 with disposable PG55440 confirming businessHours all 7 days (Monday 08:30 changed value persists); Next hit-tested by pointer at 1440x1100 and keyboard at 390x844; anonymous portfolio PUT 401 and unrelated customer 403 unchanged; payment denial/race cases retained.
- Final 104px revision replayed on desktop and mobile after a queued stale edit reverted 96→104: PASS again; SHA256 fingerprints for the three touched files recorded in the manager QA doc. Mobile error/keyboard case (Space toggle, 403 fault injection, input preservation, retry enabled) PASS.

## Status
Hours case PASS (bounded). Whole product remains NOT accepted by design; successors are ONBOARD-CATALOG-001 and SHELL-NAV-001 (shared-nav lower-edge polish).
`nManager clarification: independent manager execution was focused25tests + actualHTTP/browser/DB cases detailed in signedQAform; Hours productionbuild/typecheck was executor-run, not independently rerun for that slice. Existing hours unit PUT stub accepts anyURL then asserts exact endpoint; wrongendpoint fails the assertion. Full-productacceptance remains pending.
