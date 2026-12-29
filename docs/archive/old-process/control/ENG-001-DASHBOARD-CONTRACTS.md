# ENG-001 — Three-Dashboard Capability & Permission Contract Report

- **Task ID:** ENG-001 (board item R02, analysis only)
- **Manager:** Codex engineering council · **Executor:** Cline (glm-5.3-flash provider, unchanged)
- **Accountable role:** DashboardProbe (`.agents/web-dashboard-e2e-qa.md`) · Backend questions deferred to APIShield (not executed here)
- **Procedure loaded:** `gstack-qa-only` (report-only; no fixes applied) + `gstack-standards`
- **Date:** 2026-10-25 · **Workspace:** `/home/amir/version04` · **Branch:** `chore/issue-4-visual-sync`
- **Evidence kind key:** [S] static presence only · [V] static contract verified by direct source read (still not runtime-verified) · [M] test exists but is mock/fixture-based · [U] unknown/unverified
- **Status:** `REPORT_DELIVERED_PENDING_MANAGER_REVIEW` — this is a read-only audit, NOT product-done, NOT five-gate-passed.

> **Correction note (2026-10-25):** Revised per ENG-001 manager + independent QA verdict `NEEDS_REVISION` (report-only). Changes: (1) T1 test-scope authorization corrected — this task authorizes no tests; (2) audit trail now records **18 source paths inspected**, a declared budget exception to the 15-file limit (grep reads counted, not exempted); (3) role-vocabulary claim reworded as non-blocking. Static/unknown labels and all source evidence unchanged.

All claims below cite file + line from the repo at current dirty working tree (uncommitted). No application, test, DB, or service was started. No protected path (`src/`, `lib/matching/`, chat files, `.env`, logs, credentials, uploads) was read.

---

## 1. Shared auth backbone (applies to all three dashboards)

### 1.1 Login endpoint — `POST /api/auth/login`
- **Handler:** `routes/auth.ts:266-321` [V]. Accepts `login` (email OR normalized username OR phone, lines 271-279), bcrypt compare (285), rejects `suspended` accounts (290), issues token pair from **scalar** `user.role` (292-297), stores refresh token on user row (298), sets refresh token as **httpOnly cookie** `refreshToken` (301-304), responds `{ accessToken, user: { id, email, displayName, username, role, companyId, avatarUrl } }` (306-317). Rate-limited by `authLimiter` (266). Error codes: `USER_NOT_FOUND` (282), `INVALID_PASSWORD` (287), 403 suspended (290), 500 raw error message (319 — see Findings F6).
- **Model/data owner:** `prisma.user` (single User row owns role scalar + companyId). [V at handler level; Prisma enum values not read — see U1 in §5]

### 1.2 Server auth middleware — `lib/auth.middleware.ts` [V]
- `authenticate` (lines 10-52): Bearer-token only (12-15), verifies JWT, then **re-validates role from DB** (`prisma.user.findUnique select { role }`, lines 27-37) — JWT role claim is overwritten with DB value. Blacklist check via Redis-safe helper (43-49).
- `requireRole(...roles)` (54-66): 401 if no `req.user`, 403 on role mismatch. Exact string equality, **no case normalization**.
- `isAdmin = requireRole('owner', 'platform_admin', 'support', 'finance')` (line 68). All four role strings are lowercase — the role vocabulary question is deferred to APIShield (F3).

### 1.3 Client auth store (customer app) — `frontend/src/store/authStore.ts` [V]
- `login` POSTs `/auth/login` with `{ login: email, password }` (95-106), stores `accessToken` as `token` (110), maps scalar `role` → `roles: [role]` with default `'CUSTOMER'` (`mapBackendUser`, line 65).
- `refresh()` uses the **httpOnly cookie** with `credentials: 'include'`, body carries no token (158-180) — matches server cookie contract (auth.ts:301).
- Persisted to localStorage key `neighborly-auth` (line 211).

### 1.4 Route registration — `server.ts` [V]
- Main API (`/api`): customer/business mounts lines 104-161 — notably `/api/auth` (105), `/api/companies` (115), `/api/orders` (119), `/api/workspaces` (125-127), `/api/workspace` dashboard (159).
- Admin API is a **separate Express app** (`mountAdminApiRoutes`, lines 168-190) exposing only `/api/auth`, `/api/kyc/v2/documents`, and `/api/admin*` mounts. Admin SPA dev proxy targets `http://localhost:9090` (`frontend/admin/vite.config.ts:15`, pattern-grep only) — consistent with the two-app split. [V static; runtime split not exercised]

---

## 2. Customer dashboard journey (client web)

| Element | Evidence |
| --- | --- |
| Actor/platform | Authenticated Client ("customer"/"provider") on React web `frontend/src` |
| Client route/action | `/app/orders` → `CustomerDashboard` (`frontend/src/app/router.tsx:102`); guarded block lines 96-114 also serves `/app/home`, `/app/activity`, `/app/profile`, `/profile/kyc` etc. |
| Client gate | `RequireAuth roles={['customer','provider']}` (router.tsx:98); gate logic `frontend/src/app/RequireAuth.tsx:5-17`: no token → redirect `/auth/login` (line 7); role list compared lowercase (9-13), mismatch → redirect `/` (13) |
| API | **[U] Not traced.** Pattern grep for `api.get/api.post` in `frontend/src/pages/customer/Dashboard.tsx` returned zero hits — data likely flows through hooks/stores not audited (file budget). |
| Server guard | **[U]** Orders mount exists (`server.ts:119`) but per-route guard for `/api/orders` not read. Only login/auth handlers verified. |
| Model/data owner | `prisma.user` for identity [V]; order model owner unverified [U] |
| Workspace-membership check | N/A for customer journey (no workspace param). |
| States | Login loading/error in store (`isLoading`, `error`, authStore.ts:93, 115-119); route-level error boundary `router.tsx:40-62`. Page-level loading/empty/error states unverified [U]. |
| Tests | `frontend/src/app/__tests__/RequireAuth.test.tsx` [M — store is `vi.mock`ed]: denies invalid/empty/mismatched roles incl. `[null]` and non-array (19-24), accepts case variants (25-29), anonymous redirect (30-34), auth-only routes pass (35-39). `frontend/src/pages/customer/__tests__/Dashboard.test.tsx` exists [S], not read. |

## 3. Business workspace dashboard journey (client web, same app)

| Element | Evidence |
| --- | --- |
| Actor/platform | BUSINESS_OWNER / SOLO_PROVIDER / EMPLOYEE on React web, workspace-scoped |
| Client route/action | `/business/:workspaceId` → `BusinessLayout` + `BusinessDashboard` (router.tsx:117-134; child routes staff/calendar/clients/finance/invoices/services/packages/inventory/onboarding); Flutter-compat alias `/dashboard` → same layout (136-144) with extended role list incl. `owner`, `platform_admin` |
| Client gate | `RequireAuth roles={['BUSINESS_OWNER','SOLO_PROVIDER','EMPLOYEE','provider']}` (router.tsx:118) — role vocabulary from server is a scalar (`user.role`), so `user.roles` is a 1-element array; whether actual DB enum values match these literals is **[U]** (F3 — not a defect claim, per brief) |
| API | `BusinessDashboard.tsx:126` (pattern-grep, 1 line): `api.get(workspaceId ? '/workspaces/${workspaceId}/dashboard/overview' : '/workspaces/me')`. Mounted at `/api/workspaces` (`server.ts:125`). Guard for this specific route **[U]** (`routes/workspaces.ts` not read). |
| Server guard (verified analogue) | `routes/companies.ts` [V]: `PUT /:id` allows company `ownerId` match or `['owner','platform_admin']` role (157-171); `POST /:id/members` and `DELETE /:id/members/:userId` enforce `canManageMembers(...)` → 403 `FORBIDDEN` "Not authorized to manage workspace members" (188-195, 205-209); owner-removal blocked 409 `OWNER_MEMBERSHIP_REQUIRED` (210-213); live-driver-work block 409 (214-223) |
| Model/data owner | `prisma.company` (has `ownerId`), `prisma.companyUser` (compound key `companyId_userId`), `prisma.user.companyId`, `prisma.deliveryAssignment` (companies.ts:159, 196-197, 210, 224-225) [V] |
| Workspace-membership check | Present and inline in companies routes [V]; for the actual `/api/workspaces/:id/dashboard/overview` route **[U]** |
| States | Client: lazy pages with route error boundary (router.tsx:40-62); dedicated recovery test exists [S below]. Server: 403/404/409/500 shapes above [V]. |
| Tests | `frontend/src/pages/business/__tests__/DashboardRecovery.test.tsx`, `frontend/src/components/layout/__tests__/BusinessLayout.test.tsx` exist [S], not read. |

---

## 4. Admin dashboard journey (separate SPA, port 9090 dev)

| Element | Evidence |
| --- | --- |
| Actor/platform | Internal staff (`owner`, `platform_admin`, `support`, `finance` per `isAdmin`) on separate React SPA `frontend/admin` |
| Client route/action | `/admin`, `/admin/users`, `/admin/kyc`, `/admin/orders`, `/admin/payments`, `/admin/media`, `/admin/moderation`, `/admin/analytics`, etc. (`frontend/admin/src/router.tsx:39-57`) |
| Client gate | `RequireAuth` checks **token only, no role check** (`admin/src/router.tsx:27-31`) — any authenticated non-admin token reaches the admin shell; enforcement is server-side. Denied/non-member UX: 403 responses do NOT trigger the 401 redirect (see `admin/src/lib/api.ts:44-47`) — pages must render their own error state [U whether they do] |
| API client | `admin/src/lib/api.ts` [V]: axios `baseURL: '/api'`, `withCredentials: true` (10-16), Bearer token read from localStorage `neighborly-admin-auth` (19-33), 401 → clear store + `window.location.href='/login'`, with auth-endpoint exclusion to avoid redirect loop (35-50) |
| API (dashboard data) | `GET /api/admin/stats` (`routes/admin.ts:402`), `GET /api/admin/stats/orders-trend` (389) backing `computeAdminOverviewStats` (`lib/adminOverviewStats.ts` imported at admin.ts:15) [V at route level] |
| Server guard | `router.use(authenticate, isAdmin)` applies to **every** admin route (`routes/admin.ts:18`) [V]; step-up guard `requireRole('owner','platform_admin')` on `DELETE /users/:id` (300) [V] |
| Model/data owner | `prisma.user`, `prisma.auditLog` (admin.ts:28-37) [V]; stats owner via `lib/adminOverviewStats.ts` [S only] |
| States | Suspense fallback "Loading..." (`admin/src/router.tsx:23-25`); login loading/error in admin authStore (80-104); session-expiry redirect (lib/api.ts:44-47). Page-level empty/denied states [U]. |
| Tests | `admin/src/pages/Kyc.contract.test.ts` exists [S]. Route-level: `routes/admin.security.test.ts` [M — vitest, mocked]: "admin password-reset logging / does not expose the reset token, URL, or email in logs or audit metadata" (33-41). `routes/auth.security.test.ts` [M]: registration never assigns client-supplied privileged role (98), Google-identity email confusion guard (109), WebAuthn session binding + challenge single-use + cross-user credential rejection (121-169), no reset-token logging (177). |

### 4.1 Admin refresh-token contract divergence — verify before any change
- Admin store `refresh()` POSTs `{ refreshToken }` in the **body** (`admin/src/store/authStore.ts:106-125`).
- Customer store `refresh()` sends an **empty body** and relies on the httpOnly cookie (`authStore.ts:158-180`), which matches the login handler's cookie behavior (`routes/auth.ts:301-304`).
- The `/auth/refresh` handler was **not read** — which contract it actually honors is [U] (F5). Both stores share the same login endpoint and response shape (`accessToken` + scalar `role`).

### 4.2 Duplicate login client in customer app — static divergence
- `frontend/src/services/auth.ts:7-10` [V] expects `{ token, refreshToken }` in the login response and POSTs the raw payload — the server returns `{ accessToken, ... }` with **no** `refreshToken` body field (`routes/auth.ts:306-317`). If this service is used anywhere, its `data.token` would be `undefined`. Usage not traced (budget). Static presence of two divergent login clients is a finding (F1), not yet a defect.

## 5. Findings register (static evidence; per brief, none is auto-classified as defect/vulnerability)

| ID | Finding | Kind | Evidence |
| --- | --- | --- | --- |
| F1 | Two divergent login clients in `frontend/src` (`store/authStore.ts` vs `services/auth.ts`); the latter expects a response shape the server does not send | [V static] | §4.2 |
| F2 | Admin SPA client gate has no role check; denied-state UX for a non-admin token is undefined at route level (403 does not redirect) | [V static] | `admin/src/router.tsx:27-31`, `admin/src/lib/api.ts:44-47` |
| F3 | Role vocabulary unresolved: client literals (`BUSINESS_OWNER`, `SOLO_PROVIDER`, `customer`, `provider`…) vs server scalar role with lowercase `isAdmin` set; `requireRole` uses exact equality, no normalization. Actual Prisma enum values unread. | [U → APIShield] | `auth.middleware.ts:54-68`, `auth.ts:292-297`, `router.tsx:98,118,139` |
| F4 | Business dashboard API guard (`/api/workspaces/:id/dashboard/overview`) and orders guards unverified in this audit (file budget) | [U] | §3, §2 |
| F5 | Admin store refresh contract (body token) vs server cookie contract may be inconsistent; refresh handler unread | [U] | §4.1 |
| F6 | Login/registration handlers return raw `err.message` on 500 (`auth.ts:319`, 343-344) — internal detail leakage risk for T4 review | [V static] | §1.1 |
| F7 | Customer dashboard page data-fetch path untraced (no direct API calls found by pattern grep) | [U] | §2 |

## 6. Five-gate acceptance cases T1–T5 — smallest next implementation candidate

**Candidate chosen:** *Business workspace dashboard permission contract* (`/business/:workspaceId` → `GET /api/workspaces/:workspaceId/dashboard/overview`), because it has a verified client gate + verified membership-check analogue and an unverified server guard (F4). This mapping question (F3) informs the next contract-verification task but does not block unrelated existing unit/security planning.

These are **planned acceptance cases, not results**. No test was executed.

- **T1 Unit/component (owner: DashboardProbe):** RequireAuth matrix for business roles (accepted/rejected/case-variant/null/`[null]`/non-array, extending the existing mocked pattern in `frontend/src/app/__tests__/RequireAuth.test.tsx`) + BusinessDashboard loading/error/empty states for `workspaceId` present vs absent (`/workspaces/me` fallback branch). Mocks labelled as mocks.
- **T2 Integration/contracts (owner: APIShield):** Against isolated DB fixtures (not mocked Prisma): owner → 200; same-company member (CompanyUser row) → 200; authenticated non-member → 403; unauthenticated → 401; nonexistent workspace → 404. Reconcile DB `role` enum values with client literals and with `isAdmin`'s lowercase set; reconcile companies.ts membership logic with workspaces.ts guard.
- **T3 E2E/UI/platform (owner: DashboardProbe):** Playwright: login → `/business/:id` renders dashboard with real API (screenshot + trace + clean console/network); non-member denial path renders a defined state (not blank); responsive + keyboard smoke. **Requires renewed runtime authorization** (see dependencies).
- **T4 Security/authorization (owner: independent security reviewer):** cross-tenant denial (workspaceId of another company); role re-validation downgrade (DB role changed after JWT issuance — `auth.middleware.ts:27-37` should deny); token-blacklist rejection; review F6 error-message leakage; confirm no workspace-id enumeration via 404 vs 403 differentiation.
- **T5 Performance/reliability (owner: performance reviewer + ReleaseGuard):** predeclared, written budget for the overview endpoint (latency/query-count/concurrency) in a named environment **before** running; Redis-down behavior of the blacklist check (middleware claims safe degradation — `auth.middleware.ts:43-49`) demonstrated, not asserted. No invented targets.

**Manager must verify independently:** (1) F1 — whether `services/auth.ts` is imported anywhere (dead code vs live break); (2) F3 — actual Prisma `role` enum values vs every client role literal and `isAdmin`; (3) F4 — guard existence on `routes/workspaces.ts` overview route; (4) F5 — `/auth/refresh` accepted contract; (5) that no finding is treated as fixed until re-tested at the exact delivered diff.

**Dependencies:** T2/T3/T5 require DB fixtures and runtime start — **blocked by the current no-runtime-start restriction**; future T1 execution requires a separately authorized test scope; this task authorizes no tests. Manager-to-QA handoff per `docs/control/templates/MANAGER-QA-REVIEW.md` when a real implementation task is prepared.

**Protected-scope limits carried forward:** no edits/read of `lib/matching/`, chat files, root `src/`; Prisma 5.x; npm only; no commits/push/deploy/migration from this task.

## 7. Audit trail

**Git status at start:** branch `chore/issue-4-visual-sync`; modified: `AGENTS.md`, `docs/memory/{decision-history,goal-log,lessons-learned,qa-evidence-ledger}.md`; untracked: `.agents/{company-orchestrator,integration-skill-routing,qa-acceptance-coordinator}.md`, `.agents/tools/`, `.clinerules/{06,07}*.md`, `docs/{LOCAL-LAUNCH-AND-MANAGEMENT-2026-10-20,MANAGEMENT-CONTINUATION-2026-10-25,R01-STATIC-STARTUP-AUDIT}.md`, `docs/control/`, `docs/memory/evidence/`. Output file was confirmed absent before creation. No pre-existing work touched.

**Source paths inspected: 18 total — a declared budget exception to the 15-file limit.** Items 1-15 were read in full or via narrow line windows; items 16-18 were inspected via narrow pattern greps of source files. Grep reads are counted, not exempted:
1. `frontend/src/app/router.tsx` (full, 145 ln)
2. `frontend/src/app/RequireAuth.tsx` (full, 17 ln)
3. `frontend/src/store/authStore.ts` (full, 213 ln)
4. `frontend/src/services/auth.ts` (full, 25 ln)
5. `frontend/admin/src/router.tsx` (full, 59 ln)
6. `frontend/admin/src/lib/api.ts` (full, 52 ln)
7. `frontend/admin/src/store/authStore.ts` (full, 157 ln)
8. `lib/auth.middleware.ts` (full, 68 ln)
9. `server.ts` (window 147-200 of 504)
10. `routes/auth.ts` (window 266-345 of 1021)
11. `routes/companies.ts` (window 150-235 of 322)
12. `routes/admin.ts` (window 1-40 of 699 + route-path grep)
13. `frontend/src/app/__tests__/RequireAuth.test.tsx` (full, 40 ln)
14. `routes/admin.security.test.ts` (assertion grep only)
15. `routes/auth.security.test.ts` (assertion grep only)

16. `frontend/src/pages/business/BusinessDashboard.tsx` (pattern-grep: 1 line excerpt at :126)
17. `frontend/admin/vite.config.ts` (pattern-grep: 2 lines at :13-15)
18. `frontend/src/pages/customer/Dashboard.tsx` (pattern-grep: 0 hits — inspected for API-call patterns only)

**Docs read:** `docs/control/tasks/ENG-001.md`, `docs/control/README.md`, `docs/control/BOARD.md`, `docs/control/FIVE-TEST-GATE.md`, `docs/ROADMAP.md`, root `AGENTS.md`, `.agents/AGENTS.md`, `.agents/cline-glm-executor.md`, `.agents/web-dashboard-e2e-qa.md`; `.clinerules/01-07` (governance set); skills `gstack-standards`, `gstack-qa-only`.

**Commands run (all read-only, exit 0):** `git status --short --branch`; `ls` inventories (`.agents/`, `.clinerules/`, `docs/control/`, `lib/`, `routes/`); `test -f <report>` (absence check); `find` (FIVE-TEST-GATE, router/auth source locations, test inventory); `wc -l` (12 candidate files); `grep -n` extractions listed in this section and above.

**Limitations:**
- Static audit only — nothing here is runtime-verified; [M] tests are mock-based per FIVE-TEST-GATE's 2026-10-25 gap note.
- Budget exception: 18 source paths inspected against a 15-file limit (items 16-18 via narrow pattern greps) — not compliant with the original cap; recorded here as declared. Listed [U] items are the honest gaps, not omissions of effort.
- Not read: `prisma/schema.prisma`, `routes/workspaces.ts`, `routes/orders.ts`, the `/auth/refresh` handler, admin `Login.tsx`, any customer dashboard page body — explicitly out of budget, handed to manager/APIShield.
- No app/test/build/install commands, no DB/service connections, no commits, no external calls, no provider/model changes. Auto-approval settings untouched.

**Smallest suggested next fix scope (for manager decision, not started):** trace + verify the `routes/workspaces.ts` overview guard and role-enum reconciliation (F3/F4) as one bounded read+test task owned by APIShield, with DashboardProbe consuming its verdict for T1-T4 case design.
