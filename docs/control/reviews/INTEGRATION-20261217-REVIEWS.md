# INTEGRATION-20261217 — independent reviews and gate status

Branch: `integration/booking-auth-20261217` (local only, not pushed), base `release/staging-20261130` @ e859e93.
Reviews were static, read-only, run as five separate reviewer seats on 2026-12-17. Fixes landed in 724e6f1.

## Commits on the branch

| Commit | Content |
|---|---|
| 0c37a50 | docs(control): governance, BOARD, ADR-0086/0087, review records |
| 825f5b9 | feat(booking): matching capacity, submit outcome, pilot support, Redis slot fix, 2 migrations |
| 51fa231 | feat(crm): workspace CRM scoping |
| 316880c | feat(flutter): customer orders and order detail |
| daca44e | feat(auth): email, Google and Apple sign-in (backend, web, Flutter) |
| 57eb75e | docs(control): AUTH-SIGNIN-001 brief, BOARD rows, protected-path decision request |
| 724e6f1 | fix(auth): review findings |

## Opinions and what was done

### Security (T4, static) — sign-in: FAIL → partly fixed
| Finding | Severity | Outcome |
|---|---|---|
| Social sign-in linked to an existing email+password account (pre-account hijack) | High | **Fixed**: refuse with 409 `PASSWORD_ACCOUNT_EXISTS`; test added |
| `update-profile` sets `isVerified: true` for any caller; `/me/email` keeps `isVerified` | High | **Open**: pre-existing code outside this task; needs an owner decision |
| Login timing reveals which accounts exist | Medium | **Fixed**: always one bcrypt compare |
| `/refresh` not rate limited, no rotation, drops `username` claim | Medium | Open (pre-existing) |
| No `trust proxy`; `getRequestIp` trusts client `X-Forwarded-For` | Medium | Open, unverified; depends on deploy topology |
| Apple token not bound to a nonce | Medium | Open; follow-up |
| reset-password / me-password lack type and length checks | Low | Open (pre-existing) |
| Apple key refetch on unknown `kid` | Low | Open |
| `err.message` returned in some 400/500 responses | Low | Open (pre-existing) |
| `safeNextPath` allowed `/\evil.com` and control characters | Low | **Fixed**; tests added |
| Access token in localStorage / SharedPreferences | Low | Open (pre-existing) |

### APIShield — booking 825f5b9: PASS_WITH_FINDINGS (T1); CRM 51fa231: FAIL
Not changed by this integration: these are the owner's in-flight changes and the findings touch
business rules or the protected `lib/matching` path.
- High: CRM routes still allow any workspace member, including `client`, through `assertWorkspaceMember`. Needs a role gate and tests.
- High (governance): `lib/matching/*` edited without authorization; also an unannounced behaviour change — workspaces without coordinates are now dropped from all matching (`eligibility.ts` ~223).
- Medium: eligibility-loss rule only partly applied in select-provider; quote acceptance, rebook and custom orders bypass the capacity lock.
- Low: mixed capacity/unavailable result recorded as `match_error`; day window uses server timezone.
- Migrations are additive and safe; no down scripts.

### MobileGate — Flutter: PASS_WITH_FINDINGS (T1), T3 readiness FAIL
| Finding | Outcome |
|---|---|
| Release manifest lacked `INTERNET` permission | **Fixed** |
| iOS Google treated as configured without the iOS client ID | **Fixed** |
| Sign-out did not clear the cached Google account after restart | **Fixed** |
| `setState` without `mounted` check; developer wording shown to users | **Fixed** |
| Password toggles had no tooltip | **Fixed** |
| `tryRestoreSession` logs out on any network error | Open (pre-existing) |
| Auth screen not localized EN/FR; some order labels hard-coded | Open |
| Native setup missing: iOS `GIDClientID` + URL scheme, `Runner.entitlements`, Android OAuth client with SHA-1 | Open; needs real client IDs |

### Web UX — PASS_WITH_FINDINGS (static)
| Finding | Outcome |
|---|---|
| Order flow sends `?returnTo=` but Login read only `?next` | **Fixed**: both honoured, Register too |
| Admins redirected to `/admin`, which this app does not serve | **Fixed**: admins land on `/dashboard` |
| `RequireAuth` dropped the return path | **Fixed** |
| `employee` / `owner` landed on a page they cannot open | **Fixed** |
| Register button disabled with no reason; no name errors | **Fixed**: validates on submit |
| Muted text below 4.5:1 contrast | **Fixed** on auth pages |
| Field errors not announced | **Fixed**: `role="alert"` |
| `needsOnboarding` ignored after social sign-in | Open |
| CLAUDE.md theme hex values differ from `nh-*` tokens | Open; owner to decide which is canonical |

### Architecture and QA — NOT ACCEPTED, NEEDS_REVISION
- Booking commit mixes three concerns; recommended split: (a) matching + submit outcome, (b) Redis slot fix, (c) pilot support + its migration. Not done: it rewrites history and needs owner approval.
- Redis Lua script still runs `KEYS` per namespace (O(keyspace), not cluster-safe) — T5 item.
- Pilot support adds production DDL for a test-only feature.
- Merge target `release/staging-20261130`; order docs → CRM → booking → Flutter → auth → docs.

## Gate status (at 724e6f1)

| Test | Status | Evidence |
|---|---|---|
| T1 unit | **PASS** (mocked) | backend 61 files / 633 passed, 2 skipped; web 41 files / 244 passed; Flutter 97 passed; `flutter analyze` 2 infos in a booking test |
| Typecheck | **2 errors, environment** | `routes/orders.ts` uses `lastSubmitMatchOutcome`; the shared generated Prisma client predates the schema change. Needs `prisma generate` (writes to the shared `node_modules`) |
| Lint | Clean on changed code | backend 1 pre-existing warning in protected `routes/chat.ts`; web 2 pre-existing warnings |
| T2 integration (real DB) | **BLOCKED** | needs an approved disposable PostgreSQL and the two migrations |
| T3 end-to-end / UI / native | **PARTIAL** | auth page screenshots only; live API, Google/Apple keys and devices needed |
| T4 security | **FAIL → partly fixed** | static review above; open items listed |
| T5 performance / reliability | **BLOCKED** | no runner or environment |

## Needs owner approval
1. Amir: allow or reject the `lib/matching` edits (one-time, file-bounded exception via ADR) and the coordinate behaviour change.
2. Disposable database plus the two migrations, for T2.
3. Running `prisma generate` against the shared `node_modules`.
4. Splitting the booking commit (history rewrite).
5. Push and PR to `release/staging-20261130`.
6. Google and Apple client IDs, Apple entitlements; an email transport for password reset.
7. Rotating the leaked keys.
