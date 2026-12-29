# Initial delivery cycle — 2026-11-23

Scope: the two approved local slices only: CMS public-link safety and the web customer offer-selection contract. No commit, push, deployment, migration, payment, real data, external call, protected-path edit, or role/policy change occurred.

## Workspace and ownership

- Workspace: `/home/amir/version04`; branch `chore/issue-4-visual-sync`; HEAD `d453f136834515f2b9b0786e7e56e5a5e837b24f`.
- Baseline was already dirty (62 modified and 54 untracked entries at cycle start); unrelated work was preserved.
- New cycle-owned files: `frontend/src/components/home/UtilityIconsRow.test.tsx` and `frontend/src/pages/order/__tests__/OrderDetail.selection.test.tsx`. The pre-existing URL validators in `routes/adminHomeContent.ts` and `UtilityIconsRow.tsx` were minimally rewritten from control-character regex literals to equivalent character-code checks after lint identified the literals as errors; protocol, credential and unsafe-character policy is unchanged.
- Existing role cards already define coordinator, API/security, web E2E, code-quality and release responsibilities with scope, handoff, verification and stop conditions; no parallel team or role-card rewrite was needed.
- Runtime status: Cline availability was not used or claimed. Codex performed the bounded local work; independent review remains pending.

## CMS public-link safety

- Existing backend schema rejects non-HTTP(S), whitespace/control-character, and credential-bearing URLs. Existing UI refuses unsafe legacy values before tracking or `window.open`.
- Added two focused component regressions: `javascript:` neither tracks nor opens; a valid credential-free HTTPS URL tracks and opens with `noopener,noreferrer`.
- Existing adjacent checks passed: `routes/homeContent.test.ts` 9/9; admin `HomeContent.test.ts` 18/18.

## Customer-to-business offer selection

- Existing web `OrderDetail` calls the customer-owned candidates endpoint only for a matching order belonging to the signed-in customer, submits the selected `attemptId`, then refetches order and candidates.
- Added focused regressions for the exact selection payload/refresh and for suppressing candidate requests/UI when the viewer does not own the order.
- Existing backend order regressions passed: `routes/orders.test.ts`, `routes/orders.status.test.ts`, `routes/__tests__/orders.draft.test.ts` — 98/98.

## Follow-up disposable runtime replay

- A new loopback-only PostgreSQL 16 cluster was initialized under a unique `/tmp/version04-cycle2-*` directory on port 55442, with fresh `version04_cycle2` and `version04_cycle2_media` databases. `pg_isready` passed and 67 copied Prisma migrations applied to the new application database. No Docker, volume, install, `.env` value, external service, production/development database, or real account was used.
- Three synthetic users authenticated through `POST /api/auth/login`: Customer A (the order owner), Customer B (unrelated), and the provider/business owner. Fixture writes used Prisma only against the new database; generated test secrets were not reported.
- API vertical slice PASS: provider invitation acceptance 200; Customer B candidates 403; Customer B selection 403; Customer A candidates 200 with exactly one accepted offer.
- Browser vertical slice PASS using the existing local Playwright Chromium cache and a loopback Vite proxy whose environment directory was empty: Customer A signed in, selected the offer (POST 200), and observed `Contracted`. Post-selection API replay independently confirmed Customer A order 200/`contracted`, provider order 200/`contracted`, and Customer B order 403.
- The backend ran with local Redis/NATS endpoints deliberately unavailable; their in-memory/non-fatal fallbacks were logged. No queue, chat, matching, payment, or completion behavior was changed or asserted beyond the selection transaction.
- Review of the URL validator rewrite: backend `publicHttpUrl` and `UtilityIconsRow` retain the same three gates—HTTP(S) protocol, no whitespace/control/backslash characters, and no credentials. The UI checks all gates before both analytics tracking and `window.open`; safe HTTPS remains allowed. This is self-review only; independent review remains pending.

## Verification and limits

| Gate | Evidence | Verdict |
| --- | --- | --- |
| T1 | New frontend regressions: 4/4; adjacent home/admin checks: 27/27; order backend checks: 98/98 | PASS (scoped/mock) |
| T2 | New disposable loopback PostgreSQL; real synthetic login and API journey: provider accept 200, owner candidates 200, unrelated candidates/selection 403, contracted state/visibility verified | PASS (bounded slice) |
| T3 | Existing Playwright browser: Customer A login, offer selection 200, Contracted UI; previous web typecheck/build passed | PASS (web bounded slice) |
| T4 | Cross-account candidate, selection and order visibility each denied with 403; URL tracking/open suppression regression remains covered | PASS (bounded isolation) |
| T5 | No reliable API process available for the named environment; no performance claim | BLOCKED |

Commands with exit 0: `npm run lint` (zero errors; one pre-existing protected-chat warning); `cd frontend && npm run lint` (zero errors; one pre-existing BusinessMessages warning); `cd frontend && npm exec vitest run -- src/components/home/UtilityIconsRow.test.tsx src/pages/order/__tests__/OrderDetail.selection.test.tsx`; `cd frontend && npm run typecheck`; `cd frontend && npm run build`; `npm exec vitest run -- routes/homeContent.test.ts routes/orders.test.ts routes/orders.status.test.ts routes/__tests__/orders.draft.test.ts` (107/107); `cd frontend && npm run test:admin -- src/pages/HomeContent.test.ts` (18/18).

Rollback: remove the two cycle-owned test files and restore the prior equivalent URL-validator expressions from the captured worktree diff. No API contract or product policy was changed.

Aggregate verdict: the bounded customer-to-business and URL-safety slice PASS; five-gate/release acceptance remains BLOCKED (T5 not exercised, no independent review, Flutter parity and broader security/payment coverage out of scope). Next owner: independent API/web reviewer for this exact revision, then Flutter parity only after the web contract remains stable.
