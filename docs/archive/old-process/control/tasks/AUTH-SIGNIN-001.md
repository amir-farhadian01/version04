# AUTH-SIGNIN-001 | Email, Google and Apple sign-in | 2026-12-17

Status: IMPLEMENTED_PENDING_QA. Not accepted. Outside the current release scope (Mandate section C covers the booking journey only), so it ships separately and does not change pilot or release gates.

Requested by: Setareh, 2026-12-17 ("finish sign-up and login with email, Google and Apple on backend and frontend, with the best design").
Accountable seat: APIShield. Executor: Claude (thread session). Independent reviewers: QA Acceptance, security/authorization review (T4), MobileGate (Flutter), DashboardProbe + UX handoff reviewer (web). Executor self-review is not independent.

## Scope
- Backend `routes/auth.ts`, `lib/appleIdentityToken.ts`, `.env.example`: shared session issuing; Google ID/access tokens verified against our own client IDs; unverified emails never linked; usernames for social accounts; case-insensitive email; one generic login error; password 8–128; `GET /api/auth/providers` (public client IDs only).
- Web `frontend/`: new full-screen sign-in, sign-up, forgot-password and reset-password pages; Google (GIS token popup) and Apple (Sign in with Apple JS popup) buttons shown only when the server reports them configured.
- Flutter: `google_sign_in` / `sign_in_with_apple` wired; client IDs via `--dart-define`.
- No schema change, no migration, no new dependency, no external service connection.

## Allowed / not allowed
Allowed: code and tests in the integration worktree, local commits, disposable test runs. Not allowed without explicit owner approval: push, PR, merge, migration, staging/runtime changes, creating Google/Apple credentials, sending email.

## Acceptance checks (Five-Test Gate)
- T1 unit/component: backend auth tests, web auth page tests, Flutter analyze/tests.
- T2 integration: sign-up, login, refresh and logout against a disposable PostgreSQL (needs approval to create and migrate it).
- T3 E2E: browser journey against a running API; real Google/Apple popups need client IDs; native device sign-in needs a device.
- T4 security: independent review of token audience checks, account linking, enumeration, rate limits and cookie flags.
- T5 reliability: rate limiter behaviour and Google/Apple key-endpoint outage handling.

## Known gaps
- Password-reset email has no delivery transport; the token is created but never sent.
- Owner must create Google OAuth clients (Web, iOS, Android) and an Apple Services ID; see the thread report.
