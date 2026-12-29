# AUTH-SESSION-001 Review — Send existing access token on UI logout

Date: 2026-10-26. Executor: Cline (NeighborlyQuality; APIShield+DashboardProbe scope). R1: same executor. Coordinator acceptance: pending (Codex). Manager browser replays (delayed dispatch): PASS (R0 and R1).

## Change (allowed edits only)
- `frontend/src/store/authStore.ts` — `logout()` captures `get().token` BEFORE `set()` clears state, then fires the existing best-effort `POST /auth/logout` with explicit `Authorization: Bearer <token>` when a token exists; creator destructure `(set)` → `(set, get)`. Public signature `logout: () => void` and callers unchanged.
- `frontend/admin/src/store/authStore.ts` — same capture-before-clear + explicit header (already had `get`).
- New focused tests beside stores: `frontend/src/store/authStore.test.ts`, `frontend/admin/src/store/authStore.test.ts`.

## R1 correction (customer Profile hard-navigation)
- Finding: `frontend/src/pages/customer/Profile.tsx` Logout used `logout(); window.location.href = '/auth/login'` — hard unload destroyed the page before the async POST settled; revoke never landed (old access stayed 200, refresh stayed 200). Admin side was already clean.
- Fix (3 scoped edits, nothing else touched): import `useNavigate` (react-router-dom, same pattern as `Login.tsx`/`BottomNav.tsx`), `const navigate = useNavigate()` beside `useAuthStore()`, handler → `logout(); navigate('/auth/login', { replace: true })`. No store signature/policy changes; bottom-nav hard nav (~line 636) untouched (out of scope, separate cosmetic finding).
- Manager repro `/tmp/run001-customer-delayed-logout.cjs` (customer UI login → profile → 500ms-delayed logout dispatch): PRE-fix `{responses:[],oldTokenStatus:200,refreshStatus:200}`; POST-fix executor replay and independent manager replay both `{delayedDispatchMs:500,responses:[200],cancelled:false,oldTokenStatus:401,refreshStatus:401,url:.../auth/login}`.

## Permanent regression
- New `frontend/e2e/auth-session-logout.spec.ts` (chromium; disposable seed `customer@neighborly.local` only): UI login → `/app/profile` → route delays logout dispatch 500ms → click Logout → assert the in-flight POST survives SPA navigation and returns 200 (a hard unload would abort it) → `GET /auth/me` with captured bearer → 401 → page-cookie `POST /auth/refresh` → 401.
- Bearer captured via explicit awaited `waitForResponse` + awaited `response.json()` (manager review replaced an unawaited fire-and-forget listener race); 401 assertions unchanged. No tokens logged.
- Result: **1 passed (4.6s)** against running runtime (dev server 5173, API PID 2767, disposable PG 127.0.0.1:55440/neighborly_run001 reused; no restarts).

## Behavior (unchanged from R0)
- Local UI/persisted state clears synchronously before the network settles; request failure never blocks the clear (best-effort preserved). Explicit header survives interceptors; no api.ts changes; no token logging; no new credential storage; no blocking promise; no 401 retry loop.

## Verification (npm only; Node v22.14.0)
- R0: client store suite 3/3, admin store suite 3/3 (RED first: 2 failed/1 passed each pre-fix); `frontend/src/lib/api.test.ts` 4/4 (anti-recursion); `npm run typecheck` clean; `npm run build` ✓ 1.31s; `npm run build:admin` ✓ 1.38s.
- R1: `npm run typecheck` clean after Profile.tsx edits; manager harness PASS (above); new e2e spec PASS; store suites/bundles not re-run in R1 (stores untouched this round; R0 evidence stands).
- Fixture note (manager-clarified): first spec attempt failed pre-seed with login 401 "Account not found" — missing disposable-DB fixture, not frontend; manager seeded the alias account. Postgres MCP was NOT used (unverified target); no DB diagnosis performed by executor.

## Not done (out of scope, per brief)
- No backend/schema/cookie/role/session-policy changes; `lib/tokenBlacklist.ts`, `routes/auth.ts`, both `lib/api.ts` untouched. No admin auto-refresh. No git/commit/push; runtime untouched.

## Handoff
1. R1 fix + harness + permanent e2e are executor-verified; awaiting Codex independent acceptance of this report.
2. Product acceptance of the new regression suite addition per `docs/control/FIVE-TEST-GATE.md` remains with manager/Amir.
