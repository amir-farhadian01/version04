# ACTIVITY-LIVE-001 — Delivery report (handoff for independent manager QA)

- Task: ACTIVITY-LIVE-001 (queue #1 of CLINE-FUNCTIONAL-REPAIR-QUEUE-001)
- Executor: Cline (GLM), role React+Flutter UI/MobileGate, attempt 1 of 3 (no cap resets)
- Status: DELIVERED — all executor checks PASS; product acceptance NOT claimed (Codex owns actual API/DB/browser positive+negative verification)
- Date: 2026-11-04

## Defect addressed

React `Activity.tsx` and Flutter `activity_screen.dart` both rendered a hardcoded
demo feed (Mike / Sarah / "$149.00 for Deep Cleaning" / CleanPro / FixIt / fake
"2 min ago" timestamps) while the real `GET /api/notifications` contract is:
authenticated own-userId bare JSON array, sorted createdAt desc, take 100, fields
`id,title,message,type,read,link?,createdAt,category`; 200 `[]` for a real
zero-notification account; 401 anonymous (routes/notifications.ts:8-26).

## Changed files (exact)

1. `frontend/src/pages/customer/Activity.tsx` — rewritten. Fetches via the existing
   authenticated `api` client (`GET /notifications`); exported strict
   `parseNotifications` (bare-array + required-field validation; malformed 200 →
   TypeError → error state, never fake-empty); exported `formatTimestamp` (renders
   actual server createdAt, raw-value fallback); states: honest loading (role=status),
   ready list (actual title/message/category/date, category→icon/color presentation
   only), honest "No notifications yet." empty, error + Retry, 401 → "Sign in" Link
   to `/auth/login`; mounted (`active`) + stale guards in useEffect keyed on attempt.
   All demo/staff/amount/fake-time content removed; header + bottom-nav shell
   preserved; `link` never rendered as navigation (no pretense).
2. `frontend/src/pages/customer/Activity.test.tsx` — NEW focused vitest (7 tests):
   contract validation (valid + malformed variants), positive fixture renders actual
   fields, honest empty, loading-not-fake-empty, 500 + Retry recovery (2 calls),
   401 sign-in link `/auth/login` without Retry, malformed 200 → error via both an
   object payload and a missing-title entry, demo-text absence asserted in every
   state.
3. `flutter_project/lib/services/api_service.dart` — ADD-ONLY: static
   `parseNotifications(List<dynamic>)` (FormatException on non-object entries,
   missing/wrong-typed id/title/message/type/read/createdAt/category, non-string
   link) and notification-only `getNotifications()` raw-array GET
   (`GET /notifications` answers a bare array the generic Map-casting
   `_handleResponse` cannot parse; non-2xx → ApiException; non-array 200 body →
   FormatException). Generic get/post/put/_delete, `_handleResponse`, headers, auth
   untouched.

4. `flutter_project/lib/screens/activity_screen.dart` — rewritten. Injectable
   `loadNotifications` (defaults to `_api.getNotifications()`); loading spinner,
   error + Retry, 401 → "Sign in" → `pushReplacementNamed('/auth')` (existing
   route), honest "No notifications yet." empty, server-driven rows
   (title/message/formatted createdAt/category label with category-derived
   icon/color); mounted + stale (`_requestSeq`) guards. Removed fake
   `StatusBar(title: '9:41', showNotifDot: true)` and its import (no fake clock,
   no fake unread dot); BottomNav + provider/owner/platform_admin role logic
   preserved.
5. `flutter_project/test/activity_screen_test.dart` — NEW focused Flutter test:
   parse-validation group (valid contract payload incl. optional link; malformed:
   non-map entries, missing fields, empty id, non-bool read, non-string
   createdAt, non-string link) + 5 widget tests (positive fixture incl. shared-nav
   presence and demo-text absence, honest empty, 500 + Retry recovery, 401 →
   Sign-in destination `/auth`, malformed 200 → error not fake-empty). Uses
   `SharedPreferences.setMockInitialValues` so the existing role check never hits
   a plugin.

Read-only inputs: 10 source paths (within 12 budget) — routes/notifications.ts,
frontend/src/lib/api.ts, frontend/src/app/router.tsx, Register.test.tsx
(conventions), api_service.dart, customer/dashboard_screen.dart (loader/401
pattern), auth_service.dart (scoped grep), flutter_app_scaffold.dart, plus the two
screens under repair and one existing Flutter test for conventions.

## Verification commands and results (actual)

- `flutter analyze` → `No issues found! (ran in 2.5s)` — PASS
- `LD_LIBRARY_PATH=/tmp/version04-run001-libs flutter test --no-pub
  test/activity_screen_test.dart` → `00:01 +7: All tests passed!` — PASS (7/7)
- `cd frontend && npx tsc --noEmit` → exit 0 (`TYPECHECK_OK`) — PASS
- `npx vitest run src/pages/customer/Activity.test.tsx` → `Tests 7 passed (7)` — PASS
- `npm run build` (root, tsc && vite build) → `✓ built in 1.70s` — PASS

Attempts: attempt 1. Two executor-test defects found and fixed during attempt 1
before delivery: (a) leftover demo `_activities` list in activity_screen.dart
surfaced as analyzer `unused_field` — removed; (b) test-only assertion bugs
(`getByRole` vs `queryByRole` in React; role-gated 'Business' nav assertion in
Flutter; `??`-defaults defeating explicit-undefined malformed fixtures in React)
— corrected. No product-code retry loop occurred. Demo-text grep of both product
files post-fix: 0 matches (Mike/Sarah/$149/CleanPro/FixIt).

## Boundaries honored

- No changes to: generic axios handler/interceptors/headers/auth store, Flutter
  generic get/post/put/headers/auth/Main/chat, backend routes/schema, Prisma.
- No send/mark-read/delete/payment actions wired; notifications are read-only
  display. Unsupported `link` values render no navigation.
- No installs (no `pub get` / no new deps; `--no-pub` used), no commits, no push,
  no deploy, no runtime/API/DB/browser runs (root owns those for independent QA).
- Existing uncommitted work in other files belongs to its authors; not staged,
  not modified.

## Residual risks / notes for QA

- React 401: the shared axios interceptor may already redirect to `/auth/login`
  on a dead refresh; the component's Sign-in state is the fallback surface for
  401s that reach the component. No handler change, per brief.
- Flutter positive-fixture date assertion uses a regex (`\w{3} \d{1,2}, \d{4}`)
  to stay timezone-stable; on-device formatting is `toLocal()`.
- Category chip/icon mapping is presentational only (payment/reminder/request/
  security/system with check_circle fallback); unknown categories fall back
  instead of inventing labels.
- Independent QA still required (FIVE-TEST-GATE): actual authenticated 200 `[]`,
  actual 401 anonymous, browser + device replay, before any release claim.
