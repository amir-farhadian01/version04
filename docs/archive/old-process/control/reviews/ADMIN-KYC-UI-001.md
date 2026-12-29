# ADMIN-KYC-UI-001 — personal KYC review controls (implementation evidence)

Date: 2026-11-03. Executor: Cline (bounded executor) as DashboardProbe role per `.agents/web-dashboard-e2e-qa.md`. Manager owns runtime and independent QA. Verdict: **IMPLEMENTED — DONE pending independent browser/API/security QA.** No runtime start, no real data, no release actions.

## Scope executed

- Read set: task brief, `docs/control/README.md`, `.agents/AGENTS.md`, `.agents/web-dashboard-e2e-qa.md`, `docs/control/reviews/ADMIN-FEATURE-INVENTORY-2026-10-30.md`, `routes/adminKyc.ts` (personal endpoints only), `frontend/admin/src/pages/Kyc.tsx` (complete), `frontend/admin/src/lib/api.ts`, `frontend/admin/src/pages/Kyc.contract.test.ts`, `prisma/schema.prisma` (`KycPersonalSubmission` model via grep), `frontend/package.json` scripts. Within the 8-source-path bound for code paths.
- pwd confirmed `/home/amir/version04`, branch `chore/issue-4-visual-sync` with pre-existing unrelated modifications preserved untouched.

## Changed files

1. `frontend/admin/src/pages/Kyc.tsx` — personal review UI only.
2. `frontend/admin/src/pages/Kyc.personal.test.ts` — new focused contract tests.
3. `docs/control/reviews/ADMIN-KYC-UI-001.md` — this report.

No other files changed. `routes/adminKyc.ts` and all backend/policy code untouched (an accidental editor call against it failed with "text not found" and made no change; not retried).

## Implementation (uses existing endpoints only)

- Exported pure helpers: `PERSONAL_REVIEW_ACTIONS`, `buildPersonalReviewRequest(id, action, note)` → `POST /admin/kyc/personal/:id/review` with `{action, note: trimmed || undefined}`; `validatePersonalReviewNote(action, note)` returns a required-reason error for `reject`/`request_resubmit` with blank note, `null` for `approve`.
- Personal table rows (existing `renderCommonTable`, used only by the personal tab) gained an Actions column with a "Review" button opening `GET /admin/kyc/personal/:id` (encodeURIComponent id).
- Personal detail modal: status badge, identity fields (declared legal name, ID type/number, declared address, phone, submitted), AI recommendation (only when the API returns a string), current review note/last reviewed, and audit history list from `auditHistory` (empty state: "No review history yet").
- Private documents: reuse of the existing `openDocumentPreview` helper (`GET /kyc/v2/documents/:id/access` flow) for `ID front`/`ID back`/`Selfie`, buttons rendered only for `kyc-document://` references; otherwise "No private document reference".
- Decision controls: Approve / Reject / Request Resubmit; note textarea; negative decisions require a non-blank reason (hint shown, confirm button disabled); all decision buttons disabled while a review request is in flight; server errors are shown inside the modal and preserve the selected record and typed note; on success the decision form resets, the detail (status + audit trail) is re-fetched and the list refreshes via existing `fetchKyc`.
- Business and Level 0 tabs, business review modal, trust-score modal, filters, and all shared rendering are unchanged. No client-side revocation policy was invented for previously approved users; backend policy unchanged.

## Verification (Node 22 at /home/amir/.nvm/versions/node/v22.14.0/bin, no npx, no service start)

| Check | Command | Result |
| --- | --- | --- |
| Focused Vitest | `cd frontend && PATH=<node22>:$PATH ./node_modules/.bin/vitest run --config admin/vitest.config.ts src/pages/Kyc.personal.test.ts src/pages/Kyc.contract.test.ts` | 2 files, **5 tests passed** (3 new personal + 2 existing business contract), `VITEST_EXIT:0` |
| Admin typecheck | `cd frontend/admin && PATH=<node22>:$PATH ../node_modules/.bin/tsc --noEmit` | no output, `TSC_EXIT:0` |
| Admin build | `cd frontend/admin && PATH=<node22>:$PATH ../node_modules/.bin/vite build` | `✓ built in 1.88s`, `BUILD_EXIT:0`, `dist/assets/Kyc-C-5XPGfi.js 40.94 kB` |

New tests assert: exact backend action set; endpoint/payload shape (blank approve note omitted; trimmed note sent for negative actions); mandatory non-blank reason for reject/request_resubmit only.

## Manager checkpoint re-verification (2026-11-03, same scope, no new edits)

Patch confirmed intact: `git diff --stat` still 334 insertions / 0 deletions on `Kyc.tsx`; both new files present; `renderPersonalDetailModal` defined and mounted (2 refs); zero `__PERSONAL_MODAL` scaffold markers remaining. Re-run with Node22, no npx, no service start:

| Check | Result |
| --- | --- |
| Focused Vitest (personal + business contract files) | 2 files, **5 tests passed**, `VITEST_EXIT:0` |
| Admin `tsc --noEmit` | no output, `TSC_EXIT:0` |
| Admin `vite build` | `✓ built in 2.79s`, `BUILD_EXIT:0` |

## R1 correction (2026-11-04, per ADMIN-KYC-UI-001-MANAGER-R1.md — same task/ledger)

Manager R1 independent browser QA had passed the core flows (blank-reason guard, injected-500 retention, resubmit→approve persistence, 2 audits). Bounded corrections implemented in `frontend/admin/src/pages/Kyc.tsx` (personal modal only; business modal, policy, API, runtime untouched):

1. **Accessibility:** inner card now `role="dialog" aria-modal="true" aria-labelledby={useId()}` (sr-only title present in loading/error branches so the name always resolves); note label associated via `htmlFor`+`id` (`useId`); both error surfaces have `role="alert"`; loading state has `role="status"` with sr-only text; the icon-only X close has `aria-label="Close personal review"`; loading/error branches expose a named Close so a hanging detail load is dismissible.
2. **Pending closure:** all personal-modal close controls (X and Close) are disabled while a review POST is pending; the note textarea is disabled while pending. Close remains enabled during a detail GET (cancellation path — staleness handled by the guard below).
3. **Stale detail response guard:** `personalDetailSeqRef` request sequence — incremented on every open and on close; success, failure, and loading-clear results are ignored when superseded, so a late detail GET can neither reopen a closed modal nor replace a newer selected record.
4. **Component regression (new `Kyc.personal.component.test.tsx`, jsdom via per-file pragma, no config change):** (a) injected server failure → `role=alert` shown, typed note and dialog preserved, POST payload asserted, textarea + named close disabled while pending, dialog name/label association asserted; (b) deferred detail promises → close during pending GET keeps the modal closed after a late response; late stale response cannot replace the currently open record B with A (asserted inside the dialog).

R1 focused checks (Node22, no npx, no service start): focused Vitest `Kyc.personal.component.test.tsx` + `Kyc.personal.test.ts` + `Kyc.contract.test.ts` → **3 files, 7 tests passed, exit 0**; admin `tsc --noEmit` → exit 0; admin `vite build` → `✓ built in 2.86s`, exit 0. Test-side note: two selector fixes were needed in the new component test (RTL exact-text matching against duplicate row text and the combined header string); product code was green on first run.

## Limits / not covered (for independent QA)

- Static + unit evidence only. No browser run, no live API call, no screenshot: services (PG55440/API8080/admin9090/frontend5173) are manager-owned and were not started or used; no real documents or inquiry requests touched.
- Document preview depends on `kyc-document://` references stored in `idFrontUrl`/`idBackUrl`/`selfieUrl` (per `routes/kycDocuments.ts`); rows with other URL shapes show "No private document reference" instead of an error.
- Previously-approved-user rejection remains allowed end-to-end exactly as the backend behaves; no product decision on revocation policy was made here.
