# AUTH-CONTRACT-001 — Admin login/refresh/logout cookie↔body contract (static review)
Date 2026-10-26. Executor: Cline (glm-5.3-flash, unchanged). Role: APIShield (`.agents/backend-database-security-qa.md`). Report-only posture per gstack-standards/gstack-qa-only. Manager: Codex. Task: `docs/control/tasks/AUTH-CONTRACT-001.md`. Attempt 1/3; single pass; inside 20-min budget.

## Scope compliance (NOT done)
No tests run, no app/DB/Docker/Vite/browser/network/services, no installs, no credentials/env/logs, no code/schema/auth-policy changes, no git actions, no permission changes, no repo-wide content search, no protected root-`src/`/`lib/matching/`/chat reads, no provider change. Static report only — NOT vulnerability proof, NOT five-gate PASS.

## Inputs
Docs: task file; `docs/control/README.md`; `.agents/backend-database-security-qa.md`; `docs/control/ENG-001-DASHBOARD-CONTRACTS.md` (F5 target); `docs/control/reviews/QA-CONTRACT-001.md` (format precedent). Filename-only listings: `.agents/`, `docs/control/{tasks,reviews}`, `frontend/admin/src/{store,lib,pages}`, `frontend/src/{store,services}`. Scoped greps: `routes/auth.ts` handler locator; `server.ts` cookieParser. No other content paths opened.

## Source paths (8/8 cap, all content reads)
1. `routes/auth.ts` — grep locator + windows 260-330 (login), 630-695 (refresh+logout)
2. `server.ts` — window 95-200 (mounts; cookieParser :6,:197)
3. `frontend/admin/src/store/authStore.ts` (full, 157 ln)
4. `frontend/admin/src/lib/api.ts` (full, 52 ln)
5. `frontend/admin/vite.config.ts` (full, 20 ln)
6. `frontend/admin/src/pages/Login.tsx` (full, 108 ln)
7. `frontend/src/store/authStore.ts` (window 85-213; customer comparator)
8. `frontend/src/services/auth.ts` (full, 25 ln; unused-alternative evidence)

## Mount/transport facts
- Same `authRoutes` instance serves BOTH apps: main `/api/auth` (server.ts:105) and admin-only app `/api/auth` (server.ts:171, `mountAdminApiRoutes`). cookieParser is global on both (server.ts:197 inside `createWebApp`).
- Admin dev: SPA :9091, `/api` proxied to :9090 (vite.config.ts:12-18) → browser sees same-origin → cookies flow without CORS. Prod topology [U].

## Contract matrix (admin SPA ↔ server)
| Leg | Client request | Server (routes/auth.ts) | Server response | Cookie action | Admin client storage |
| --- | --- | --- | --- | --- | --- |
| Login | axios POST /auth/login `{login: email, password}` (authStore:91; api.ts:11,15 withCredentials) | :266-321; 400/401/403; 500 leaks err.message (:319, known F6) | `{accessToken, user{…role scalar}}` (:306-317); NO refreshToken in body | set httpOnly `refreshToken`, sameSite lax, 7d (:301-304); DB `user.refreshToken` (:298) | `token=data.accessToken`; `refreshToken` stays null (:94-98); persist key `neighborly-admin-auth` (:155) |
| Refresh | fetch POST `${VITE_API_URL??'/api'}/auth/refresh`, body `{refreshToken}` (:110-116); `credentials` not set → fetch default `same-origin` | :644-659 reads ONLY `req.cookies?.refreshToken` (:645); absent → 401 'No refresh token' (:646); `verifyRefreshToken` + DB equality (:649-651) | `{accessToken}` only (:655) — no body token, no cookie re-set | none (no rotation) | expects `{accessToken, refreshToken}` (:119) → persists `refreshToken: undefined` (:120) |
| Logout | state cleared FIRST (:144-145), then best-effort axios POST /auth/logout (:147) | :662-678 requires `authenticate` (Bearer); blacklists access token 15m (:669), DB refreshToken=null (:672), clearCookie (:673) | `{success:true}`; 401 if no Bearer | clearCookie only if authenticated | errors swallowed (:147); interceptor reads now-null persisted token (api.ts:21-27) → no Bearer header |

## ENG001/F5 verdict — CONFIRMED (server cookie-only; admin store body-modeled), with three compounding static facts
- Server consumes cookie ONLY: `req.cookies?.refreshToken`, no `req.body.refreshToken` anywhere in `/auth/refresh` (auth.ts:644-659). The admin body `{refreshToken}` is inert.
- Facts the original concern understates:
  1. After login, admin store `refreshToken` is null (login never sets it; server sends none; Login.tsx uses `login()` not `setAuth` — Login.tsx:3,8,17) → `refresh()` bails at :108 returning false WITHOUT any request. Admin refresh is a silent no-op post-login.
  2. If a request ever fires and succeeds, the server returns no refreshToken (:655) → store persists `undefined` (:120) → every later `refresh()` bails on the falsy guard (:108). At most ONE refresh per login.
  3. Dev masking: same-origin proxy + fetch `same-origin` default sends the login cookie, so the cookie — never the body — is what would make refresh succeed. In a cross-origin `VITE_API_URL` deployment the cookie would be dropped (same-origin default + sameSite=lax) → refresh always 401.
- Customer store is the contract-correct comparator: `credentials:'include'`, no body, accessToken-only handling (frontend/src/store/authStore.ts:158-180) — matches the server exactly.

## Actual used vs unused alternatives (static)
- Admin actual store: `frontend/admin/src/store/authStore.ts` — only store file in admin; Login.tsx:3 imports it; key `neighborly-admin-auth`; axios client injects Bearer from that key (api.ts:19-33).
- Unused/broken alternative: `frontend/src/services/auth.ts` `login()` posts raw `{email,password}` (server requires `login` field → 400, auth.ts:268) and expects `{token, refreshToken}` response the server never sends — static divergence (ENG001 F1); usage untraced [U] (no repo-wide search).
- Customer store (key `neighborly-auth`) is separate; not used by the admin app.

## Callchain / UI recovery (static)
- Admin axios client has NO auto-refresh on 401: interceptor clears localStorage + `window.location.href='/login'` (api.ts:44-47), excluding `/auth/(login|register|refresh|logout)` (:43). Today's actual session-expiry recovery = forced re-login.
- No caller of admin store `refresh()` found within the 8 paths; beyond that [U].

## Evidence vs unknown
- [V static] every line-cited claim above from the 8 paths.
- [U] runtime behavior (no requests made); `setAuth`/`refresh()` callers outside the 8 files; `VITE_API_URL` value for admin builds (env not read); prod serving topology; whether any test elsewhere covers refresh (no repo-wide search).

## Role/session/security risks (static observations, no defect claim)
- R1 Logout non-revocation risk: if the no-Bearer logout inference holds at runtime, blacklist/DB-null/clearCookie never execute; httpOnly cookie + DB refresh token stay valid up to 7d while the UI shows logged-out. Code order [V]; runtime [U].
- R2 Same-host cookie collision: identical cookie name/path for customer and admin logins on one host (ports do not isolate cookies) — one app's login overwrites the other's refresh cookie. Contract-level [V]; deployment [U].
- R3 Refresh token never rotates (no re-set in refresh handler :649-655) and is compared plaintext-equal on the user row (:651) — single-session semantics, no reuse detection.
- R4 Non-admin tokens reach the admin shell client-side (ENG001 F2, unchanged here).

## Existing tests (inspected paths) & the missing case
- Mock-based suites per ENG001 §4 [S]: `routes/auth.security.test.ts` (registration role, WebAuthn binding), `routes/admin.security.test.ts` (reset logging). Neither covers the /auth/refresh cookie-vs-body contract or the logout Bearer requirement. Broader absence [U].
- Missing case precisely: store-level refresh test asserting (a) cookie-transport request shape, (b) accessToken-only response handling, (c) no undefined refreshToken persisted; plus a route test asserting cookie-only acceptance and missing-cookie 401.

## Proposed smallest next test/fix (proposal ONLY — not implemented, not authorized here)
- Fix (1 file): `frontend/admin/src/store/authStore.ts` — `refresh()`: POST with `credentials:'include'`, NO body; parse `{accessToken?: string}`; set token only; drop the `{refreshToken}` body and `data.refreshToken` expectation (:106-125). Login path unchanged (refreshToken stays null).
- Test (1 new file, mocked fetch, no network): `frontend/admin/src/store/__tests__/authStore.refresh.test.ts` — cases: null-state → returns false with zero fetch calls (pins current no-op); request carries `credentials:'include'` + empty body; `{accessToken}`-only response → token set, refreshToken untouched; non-ok → false, state unchanged.
- Optional server-side (APIShield, isolated DB fixture): POST /auth/refresh with valid cookie + junk body → 200 `{accessToken}` (pins cookie-only); no cookie → 401 'No refresh token'.
- Acceptance when authorized: `npm run typecheck` + focused vitest in frontend/admin; no runtime services under the current restriction.

## Verdict
Static contract evidence delivered for manager acceptance: ENG001/F5 CONFIRMED at contract level — server is cookie-only; admin store is body-modeled, null-guarded to a no-op post-login, one-shot at best, and persists an undefined refreshToken after any success. Not runtime-verified; not a vulnerability finding; NOT five-gate PASS; pending independent manager review. Attempt 1 of 3 used; no failures.
