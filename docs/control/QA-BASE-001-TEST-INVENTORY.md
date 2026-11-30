# QA-BASE-001 — Executable Five-Gate Test Inventory

- **Task ID:** QA-BASE-001 (read-only inventory, report-only)
- **Status:** DELIVERED — PENDING MANAGER STATIC REVIEW. Never ACCEPTED_VERIFIED.
- **Revision:** R1 (2026-10-26) — manager NEEDS_REVISION verdict applied: (1) grep-touched paths beyond the 15-path ledger recorded with explicit budget exception (§0/§1/§8); (2) backend CI wiring corrected per manager-supplied rg evidence (§3/§4/§7/§10); (3) FIX002 file pair corrected with manager-supplied command (§5); (4) mock/offline/harness-absence claims downgraded to UNKNOWN / partial-inventory-scoped (§3/§4/§9). No new source reads, tests, services, or git actions.
- **Executor:** Cline (existing user-configured model/provider; glm-5.3-flash — preserved, not changed)
- **Role:** QA acceptance support under `.agents/qa-acceptance-coordinator.md`
- **Skill:** `gstack-qa-only` (report-only; loaded with `gstack-standards` compatibility adapter). No fixes performed.
- **Date:** 2026-10-26
- **Coordinator:** Codex QA coordinator; final authority: Amir.

## 0. Scope compliance (runtime restrictions honored; path accounting corrected — see §1 exception)

No tests, services, app, DB, Docker, Vite, or emulator started. No installs, network/Stripe calls, credentials, logs, commits, or git mutations. No code/backend/policy/UI changes. No protected paths (`lib/matching/`, chat files, `src/`) touched. No existing file modified. This report is the only output. **R1 correction:** the earlier blanket "all honored" framing is withdrawn — grep output additionally exposed source **content** from paths beyond the 15-path ledger; the exact accounting is recorded in §1. Memory-file updates (decision-history/goal-log) were **skipped** because the task restricts output to this file — flagged as a deviation from default OS logging rules, resolved in favor of the task brief.

## 1. Read budget ledger (hard cap 15 source/config paths; stop before cap)

| # | Path | Outcome |
|---|---|---|
| 1 | docs/control/tasks/QA-BASE-001.md | Task brief |
| 2 | docs/control/README.md | Entry protocol, runtime restriction |
| 3 | docs/control/FIVE-TEST-GATE.md | Gate contract + prior council findings |
| 4 | .agents/qa-acceptance-coordinator.md | QA role/authority/handoff |
| 5 | docs/TESTING.md | Documented strategy (contains stale claims — §7) |
| 6 | package.json (root) | Scripts/deps |
| 7 | docs/control/PROJECT-MAP.md | Ownership/layout |
| 8 | vitest.config.ts (root) | jsdom default config |
| 9 | vitest.backend.config.ts | node backend config |
| 10 | frontend/package.json | Frontend scripts/deps |
| 11 | frontend/vite.config.ts | Frontend test config |
| 12 | frontend/playwright.config.ts | E2E config — auto-starts Vite |
| 13 | routes/workspaceFinance.ts (lines 415–448 only) | stripe-status contract |
| 14 | NEGATIVE: playwright.config.ts (root) | ENOENT — does not exist |
| 15 | NEGATIVE: .github/workflows/test.yml | ENOENT — does not exist |

**Grep reads: 2** — (a) one codebase search `chargesEnabled|payoutsEnabled|ready to receive payments` (38 matches over 903 files; middle of output truncated); (b) one command pipeline (`git ls-files | grep` test inventory + flutter dir checks). **Attempts used: 0 of 3** (2 ENOENT negatives were informative findings, not retries). Time: within 20 minutes.

**Budget exception (R1):** the 15-path ledger governed deliberate file reads only — it did **not** cover paths whose content was exposed by grep output, so the ledger cannot be claimed to cover all reads. Minimum distinct paths known consumed via retained grep output beyond the ledger: `routes/adminPayments.ts`, `lib/stripeService.ts`, `docs/DECISIONS.md`, `FIX-001-DEVELOPER-REPORT.md` (all four cited in §8). Exact count **unknown due to truncation** — grep (a) reported 38 matches over 903 files with the middle of its output truncated, so additional paths may have been exposed but are not retained or verifiable; only the four above are affirmatively known. Grep (b) exposed only file/directory **names** (git ls-files + existence checks), not content.

## 2. Fresh revision fingerprint (no secrets)

- **HEAD:** `d453f136834515f2b9b0786e7e56e5a5e837b24f`
- **Branch:** `chore/issue-4-visual-sync` (no upstream divergence check performed)
- **Dirty state:** 20 porcelain entries; **41 untracked files**. Tracked modified: `AGENTS.md`, `docs/memory/{decision-history,goal-log,lessons-learned,qa-evidence-ledger}.md`, `frontend/src/pages/business/OnboardingWizard.tsx` (180-line delta per diffstat).
- **Diff digest (sha256 of `git diff`, first 16 hex):** `fe5807d5290e28f1`
- **Key untracked files:** `frontend/src/pages/business/__tests__/OnboardingWizard.payment.test.tsx`, `docs/control/` (incl. this report), `.agents/{qa-acceptance-coordinator,performance-reliability-qa,company-orchestrator}.md`.
- Per FIVE-TEST-GATE protocol, HEAD alone is **not** the tested revision: the workspace is dirty and untracked; any FIX002 rerun evidence binds only to its recorded fingerprint, which was not re-derivable here (per-file hashes of untracked files not captured within the path budget — gap noted).

## 3. Gate-by-gate inventory

Row fields: exact existing command/config · what it actually proves · mock/live boundary · fixtures · auto-start side effects · authority needed · artifact & owning role.

### T1 — Unit/component (owners: APIShield/DashboardProbe/MobileGate)

| Suite | Exact command/config | Proves | Mock/live | Fixtures | Auto-start side effects | Authority | Artifact / owner |
|---|---|---|---|---|---|---|---|
| Root vitest suite | `npm test` → `vitest run` against **root `vitest.config.ts`** (environment **jsdom**, 15s timeouts, pool forks; include `src/**`, `routes/**`, `lib/**`, `scripts/**` test files; **no coverage block**) | Logic/component cases **under jsdom** — including backend `routes/**`+`lib/**` tests that CI runs for node (see backend row) | Presumed mock-based (msw ^2.7.0 + supertest in root deps) — dependency presence does **not** prove per-suite mocking; side effects/fixtures UNKNOWN | None configured in the read config | None per config — per-suite UNKNOWN until inspected | Assumed offline-safe from config only; per-suite inspection required before any run; execution forbidden in this task | Console/coverage output; APIShield |
| Backend-config suite | `vitest.backend.config.ts` exists: environment **node**, include `routes/**/*.test.ts`, `lib/**/*.test.ts`. **No npm script wires it; CI wiring per manager-supplied rg evidence (R1):** `.github/workflows/ci.yml:51` and `.github/workflows/release-to-neighborly.yml:75` both invoke `npx vitest run --config vitest.backend.config.ts`. (`.github/workflows/test.yml` referenced by TESTING.md remains absent — docs drift, **not** missing CI.) | Same tests under the node environment CI runs (manager evidence) | Presumed mock-based (2026-10-25 council: sampled route tests mock Prisma/auth/workspace — historical finding, not re-verified; per-suite side effects UNKNOWN) | None configured | None per config — per-suite UNKNOWN until inspected | Wired in CI per manager evidence; owner APIShield | APIShield |
| Frontend unit suite | `cd frontend && npm test` → `vitest run --coverage` with `frontend/vite.config.ts` (jsdom, globals, setupFiles `src/test-setup.ts` + `test-cleanup.ts`, excludes `e2e`/`admin`; **no coverage thresholds configured**) | React component/hook/unit behavior; coverage collected but **unenforced** | Presumed mocked (Testing Library + jsdom config); per-suite side effects UNKNOWN | The two setupFiles (contents not read — budget) | None per config — per-suite UNKNOWN | Assumed offline-safe from config only; not executed in this task | `frontend/src/**/__tests__` (~15 tracked files) + **untracked** `OnboardingWizard.payment.test.tsx`; DashboardProbe |
| Admin contract suite | `cd frontend && npm run test:admin` → `npx vitest run --config admin/vitest.config.ts` | Admin-surface unit/contract tests (`frontend/admin/src/pages/Kyc.contract.test.ts` observed) | Presumed mock-based (config not read — budget); per-suite UNKNOWN | Unknown (config not read — budget) | Unknown (config not read) | Assumed offline-safe; inspect before run | DashboardProbe + Security QA |
| Supplementary static checks | Root `npm run lint` (`eslint routes/ lib/`), `npm run typecheck` (`tsc --noEmit`); frontend has its own `lint`/`typecheck` | Compile/type/lint hygiene only — **supplementary, not gate evidence** | n/a | n/a | None | Assumed offline-safe; inspect before run | ReleaseGuard/APIShield |

### T2 — Integration/contracts (owner: APIShield)

| Suite | Exact command/config | Proves | Mock/live | Fixtures | Auto-start | Authority | Artifact / owner |
|---|---|---|---|---|---|---|---|
| Route/service tests (supertest present) | Via root or backend vitest configs above | HTTP-handler-level interaction with **mocked** Prisma/auth/workspace per council finding | Presumed mock-only per council sampling — per-suite UNKNOWN; **no live-DB integration runner found within the partial inventory** | None found; TESTING.md references `prisma/seed.ts` as seed data (not read; seeding is a runtime mutation — out of scope) | None per config — per-suite UNKNOWN | Live-DB checks need a separately authorized isolated DB/fixtures scope | APIShield |
| Smoke scripts | `npm run sanity:order-phase`, `npm run smoke:round-robin` (tsx scripts; script bodies not read — budget) | Unknown until read/run; by name imply service/DB dependence | Presumed live-dependent | Unknown | Unknown (not read) | Do **not** run under no-start scope | ReleaseGuard |

### T3 — E2E/UI/platform (owners: DashboardProbe/MobileGate)

| Suite | Exact command/config | Proves | Mock/live | Fixtures | Auto-start side effects | Authority | Artifact / owner |
|---|---|---|---|---|---|---|---|
| Web E2E | `cd frontend && npx playwright test` with `frontend/playwright.config.ts`: testDir `./e2e` (**21 tracked specs** incl. auth, customer, business, admin-separation, order-wizard), workers 1, projects `chromium` + `mobile-chrome` (Pixel 5), baseURL `http://localhost:5173` | Real-browser journey evidence **if runtime is authorized** | Live against dev server; `frontend/vite.config.ts` proxies `/api` → `http://localhost:8080`, so specs also need the backend API (and transitively DB) running | Spec-internal (not inspected) | **`webServer.command: 'npm run dev -- --port 5173'` auto-starts Vite** (council finding verified); backend :8080 is NOT auto-started by the config | Blocked under current no-start restriction; needs renewed user runtime scope | Playwright HTML report `playwright-report/`; DashboardProbe |
| Flutter widget/unit | `flutter test` (standard tool; `flutter_project/test/` contains `widget_test.dart`, `disk_cache_test.dart`) | Widget-level behavior on the Flutter side | Presumed mocked/in-process — per-suite UNKNOWN | Spec-internal | Unknown until suite inspection; also a test execution (forbidden here) | MobileGate | MobileGate |
| Flutter integration/on-device | **`flutter_project/integration_test/` ABSENT** (verified via filesystem check) | Nothing — no on-device suite exists; native claims currently **unprovable** | n/a | n/a | n/a | Creating one is a product decision needing ADR per control entry | MobileGate |
| Flutter e2e harness | `flutter_project/playwright.flutter.config.ts` + `flutter_project/e2e/flutter-profile.spec.ts`; 9 `scripts/flutter-*.mjs` harness scripts observed (behavior not read — budget) | Unknown; by shape implies flutter-web build/server dependence | Presumed live | Unknown | Presumed (build/server) | Not executable under no-start scope | MobileGate |

### T4 — Security/authorization (owner: independent security reviewer)

| Suite | Exact command/config | Proves | Mock/live | Fixtures | Auto-start | Authority | Artifact / owner |
|---|---|---|---|---|---|---|---|
| Security-adjacent unit tests | Same vitest suites as T1 (e.g. `lib/corsOrigin.test.ts`, `lib/jwt.test.ts`, `lib/kycCanada.test.ts`, `lib/kycVerification.test.ts`, `admin Kyc.contract.test.ts`) | Isolated logic of security primitives only | Presumed mock-based (same per-suite UNKNOWNs as T1) | None found | None per config — per-suite UNKNOWN | Assumed offline-safe; inspect before run | APIShield/Security |
| Cross-role/cross-tenant denial e2e | Only via `frontend/e2e/admin-separation.spec.ts` etc. — requires T3 runtime | Actual denial behavior in browser | Live | Spec-internal | Starts Vite (see T3) | Blocked: runtime + independent reviewer dispatch | Security QA |
| Dedicated security harness | **Not found within the partial inventory** (15 paths + 2 greps); global absence NOT established | — | — | — | — | No harness surfaced in the partial inventory; global absence not established; FIVE-TEST-GATE owner is an independent security reviewer by role, not by tooling | Security Team |

### T5 — Performance/reliability (owners: `.agents/performance-reliability-qa.md` + ReleaseGuard)

| Suite | Exact command/config | Proves | Mock/live | Fixtures | Auto-start | Authority | Artifact / owner |
|---|---|---|---|---|---|---|---|
| Dedicated performance runner | **Not found within the partial inventory** (15 paths + 2 greps; council finding 2026-10-25) — global absence NOT established | Nothing surfaced within the partial inventory — no predeclared budget/baseline or named environment found there | n/a | n/a | n/a | Requires role card (exists, untracked) + authorized environment + declared budgets before any run | performance-reliability-qa + ReleaseGuard |

## 4. Runnable-offline vs blocked-live separation

**Presumed offline-safe from config-level inspection only — per-suite side effects/fixtures are UNKNOWN and must be inspected before any run; none were executed in this task:** root vitest suite (jsdom), `vitest.backend.config.ts` suite (node), frontend unit suite incl. admin config, lint/typecheck at root and frontend, `flutter test` widget suite.

**Blocked under no-start scope (with precise dependencies):**
- Web E2E (T3): Vite auto-start (:5173) + backend API (:8080) + DB — needs renewed runtime authorization; browser-binary availability unverified (checking would require npx — forbidden).
- Live-DB integration (T2): authorized isolated fixtures/DB scope; presumed mock-only per council sampling — per-suite UNKNOWN.
- Flutter on-device/native claims (T3): `integration_test/` absent; needs product decision + ADR, build tooling/device evidence per PROJECT-MAP.
- Flutter web e2e harness: presumed build/server start (config not read).
- Security runtime denials (T4): depends on T3 runtime + independent reviewer.
- Performance (T5): nothing surfaced in the partial inventory; needs declared budgets/environment first.
- CI (R1 correction, manager-supplied evidence): TESTING.md's `.github/workflows/test.yml` reference is **docs drift** — the file is absent, but the backend node config **is** wired in CI: `.github/workflows/ci.yml:51` and `.github/workflows/release-to-neighborly.yml:75` both invoke `npx vitest run --config vitest.backend.config.ts` (manager rg; not independently read by this task). Full workflow inventory still not performed here.

## 5. Supplied historical evidence (NOT this task's execution)

- **FIX002 (R1 correction — manager-supplied command and result):** `npm exec --offline --no -- vitest run src/pages/business/__tests__/OnboardingWizard.payment.test.tsx src/pages/business/__tests__/DashboardRecovery.test.tsx --reporter=dot` → **2 files / 24 tests PASS**. The pair is the payment **test file** + `DashboardRecovery.test.tsx` — both are test files, NOT the wizard source file. The R0 file-pair inference (wizard source + payment test, derived from git status) was incorrect and is withdrawn. Supplied historical evidence; I executed nothing.
- **FIX001:** prior full frontend run of **131 tests** belonged to the FIX001 revision — superseded context, not current certification.
- Per user instruction: **remaining gates are not certified.** No PASS is invented anywhere in this report.

## 6. Deduplication notes

This inventory does not propose a new roadmap or stack. It consolidates: FIVE-TEST-GATE council findings (2026-10-25), TESTING.md command tables, and actual config contents. Overlaps were merged; contradictions are itemized in §7 rather than duplicated.

## 7. TESTING.md vs actual configs (contradictions — record, don't silently copy)

1. TESTING.md §1.2 claims coverage thresholds (75% branches / 80% functions-lines-statements) "enforced in CI" via `vitest.config.ts` and `frontend/vite.config.ts` — **both read files contain no coverage configuration**; frontend collects coverage (`--coverage`) but enforces nothing. Claim unbacked.
2. TESTING.md claims Jest for backend unit — actual: vitest everywhere.
3. TESTING.md lists `npx playwright test` at **root** — root `playwright.config.ts` **does not exist**; the real config is `frontend/playwright.config.ts`.
4. TESTING.md lists `.github/workflows/test.yml` as CI test workflow — **file absent** (docs drift; actual backend CI wiring exists per manager evidence — §3/§4).
5. Root `npm test` runs backend (`routes/`, `lib/`) tests under **jsdom** while the backend config uses **node** — environment divergence between default and CI-intended runs (council finding verified in both configs).

## 8. Payment static-contract trace (question-only; no policy/UI change)

Verified from source: `routes/workspaceFinance.ts:420–444` via ledger read #13; the following four via **retained grep output** (budget exception — see §1 R1): `lib/stripeService.ts:447–450`, `routes/adminPayments.ts:400–404`, `docs/DECISIONS.md` ADR context, `FIX-001-DEVELOPER-REPORT.md` contract note:

- **DB flags:** `Company.stripeAccountId`, `stripeEnabled`, `stripeChargesEnabled`, `stripePayoutsEnabled`.
- **Sync:** `lib/stripeService.ts` writes `stripeChargesEnabled = account.charges_enabled`, `stripePayoutsEnabled = account.payouts_enabled` from Stripe.
- **Read contract:** `GET /workspace/:id/finance/stripe-status` returns `{ connected, accountId, chargesEnabled, payoutsEnabled }` where **`connected = !!(workspace.stripeAccountId && workspace.stripeEnabled)`** — i.e. `connected` means "account linked/enabled flag set" and is **independent of** `chargesEnabled`/`payoutsEnabled`, which default to `false` when null.
- **Static contract question (open):** any UI wording like "ready to receive payments" driven by `connected` alone would overstate capability; true receive-readiness requires `chargesEnabled` (and `payoutsEnabled` for transfers). The grep returned 38 matches but its middle section (where frontend matches would appear) was truncated; the exact UI text/location is **UNVERIFIED within budget**. Candidate file: `frontend/src/pages/business/OnboardingWizard.tsx` — flagged in R0 from git-status inference only; the R0 "in FIX002 scope" linkage is withdrawn because the corrected FIX002 scope is the two test files (§5 R1). No backend policy or UI change made — routed to manager as a contract question.

## 9. Gaps / unverified (explicitly not fabricated)

- `admin/vitest.config.ts` contents, test setup-file contents, smoke-script behavior, flutter harness behavior, full untracked-file hashes, other `.github/workflows/*` — not read (budget).
- Whether `routes/workspaceFinance.ts` has a dedicated route test — not observed in the first 60 tracked test paths (listing truncated), unconfirmed.
- Fixtures/provenance for e2e specs — spec bodies not read.
- Node module installation state — unverifiable without running commands (forbidden).
- **Per-suite side effects and fixtures (network calls, timers, process spawn, DB touch, console writes) are UNKNOWN for every suite** — configs and dependency lists do not prove mocking or offline safety; inspect each suite before any run (R1).
- Harness-absence statements (T4/T5) hold **only within the partial inventory** (15 paths + 2 greps); global absence is not established (R1).
- `.github/workflows/` full inventory not performed by this task; the two CI invocations recorded in §3/§4 are manager-supplied rg evidence (ci.yml:51, release-to-neighborly.yml:75), not independently read here (R1).

## 10. Next smallest bounded task (within no-start scope)

**Proposal QA-CONTRACT-001 — stripe-status consumer contract verification (static, offline):**
- Objective: close the §8 open question — enumerate frontend consumers of `stripe-status` / `chargesEnabled` / `payoutsEnabled` / the "ready to receive payments" wording; determine which field gates payment-readiness UI; output a static contract finding (mismatch → defect proposal to manager; **no code change by QA**).
- Budget: ≤6 source paths + ≤2 greps; 20 minutes; report-only output under `docs/control/reviews/` per manager template; status never ACCEPTED_VERIFIED.
- Optional add-on (R1, narrowed): the CI-wiring question is answered by manager-supplied evidence (ci.yml:51, release-to-neighborly.yml:75); remaining optional items are a full `.github/workflows/` inventory if the manager wants it, and routing the §7 docs-drift items to the doc owner.
- Dependencies to unlock unavailable gates (for the record, none executed): T3-web/T2-live/T4-runtime need renewed user runtime scope (Vite :5173 + API :8080 + DB + fixtures authority); T3-native needs integration_test decision + ADR + build/device evidence; T5 needs declared budgets + named environment; CI gap needs ReleaseGuard inventory. No installs/credentials/spend.

---
*Prepared by Cline under QA-BASE-001. Static inventory only; every claim above cites a read path or is marked unverified. Awaiting Codex manager static review.*
