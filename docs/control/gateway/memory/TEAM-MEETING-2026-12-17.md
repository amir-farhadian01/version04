# Team meeting — 2026-12-17 (after draft PR #28)

Called by: Setareh ("as manager, meet with the team and start the tasks"). Chair: Company Orchestrator (Claude).
Inputs: [INTEGRATION-20261217 reviews](../../reviews/INTEGRATION-20261217-REVIEWS.md), draft PR #28, decision history 2026-12-17.
Seats present (roles from [OPERATING-STRUCTURE](../agents/OPERATING-STRUCTURE.md)): Company Orchestrator, Product & UX, APIShield, MobileGate, QA Acceptance, ReleaseGuard.
Executor for code tasks: Claude. Executor self-review never counts as the independent review.

## Task allocation

| ID | Task | Accountable seat | Independent reviewer | Status at close of meeting |
|---|---|---|---|---|
| REDIS-SLOT-002 | Remove `KEYS` from slot reservation (T5 risk) | APIShield | QA Acceptance (performance/reliability) | DONE in 7f46f95: p50 87 ms → 0.3 ms with 200k keys; races, release and rollout-window checks pass on throwaway Redis |
| AUTH-HARDEN-002 | Old auth items: `/refresh` limit + rotation, password checks, email change, error echo, no auto-link by email | APIShield | Security review (QA Acceptance on-demand) | DONE in 7ff2433; T4 re-review running |
| AUTH-T4-002 | Independent T4 review of all auth and CRM fixes | QA Acceptance | Company Orchestrator checks the receipt | IN PROGRESS |
| AUTH-KEYS-001 | One place for Google/Apple client IDs | ReleaseGuard | APIShield | DONE: local `.env` slots, `flutter_project/dart_defines.example.json`, [AUTH-T3-SETUP-001](../../tasks/AUTH-T3-SETUP-001.md). Waiting for IDs from Setareh |
| AUTH-T3-001 | Device and browser T3 runs | MobileGate (native), DashboardProbe (web) | QA Acceptance | BLOCKED on client IDs, iOS entitlements and devices |
| AUTH-MAIL-001 | Password-reset email delivery | APIShield | QA Acceptance; ReleaseGuard for the sending secret | BLOCKED on owner choice of provider (Resend, Postmark or SMTP) |
| AUTH-VERIFY-001 | `isVerified` means three things (provider email, profile completion, KYC/matching eligibility); `update-profile` sets it | Product & UX | APIShield | OPEN — owner decision. Not changed: matching reads `isVerified`, so removing it would hide new providers. Social sign-in no longer depends on it |
| AUTH-PROXY-001 | `trust proxy` and client IP for rate limits | ReleaseGuard | APIShield | OPEN — needs the real proxy hop count of staging/production |
| AUTH-APPLE-NONCE-001 | Bind Apple tokens to a nonce | APIShield | Security review | OPEN, low priority |
| CRM-ROLES-001 | Per-role CRM permissions beyond the client gate | APIShield | QA Acceptance | OPEN; client gate done in 7f4935a |
| BOOKING-ELIG-002 | Eligibility-loss rule gaps (select-provider, quotes, rebook paths) | APIShield | QA Acceptance | OPEN — touches booking rules; next engineering slot |

## Rules restated
- No merge, deploy, staging change or staging migration without owner approval.
- Client IDs are public and may be shared in chat; secrets, private keys and `.p8` files never go in chat — the owner places them in the local env file.
- `lib/matching` exception is limited to the three files already approved.
