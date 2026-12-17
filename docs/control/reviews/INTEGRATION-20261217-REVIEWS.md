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

## Gate status (updated 2026-12-17 after approval)

Setareh approved the lib/matching exception, a disposable database with both migrations, `prisma generate`,
the booking split, push and a draft PR (see decision history). The booking commit is now three commits:
`fix(redis)`, `feat(booking)` and `feat(pilot)`; the resulting tree is byte-identical to before the split.
The CRM finding is fixed (`assertWorkspaceCrmAccess`, client role refused).

| Test | Status | Evidence |
|---|---|---|
| T1 unit | **PASS** (mocked) | backend 62 files / 639 passed (5 opt-in skipped); web 41 files / 244 passed; Flutter 97 passed |
| Typecheck / lint | **PASS** | backend `tsc` 0 errors after `prisma generate`; lint clean on changed files (pre-existing warnings only) |
| T2 integration (real DB) | **PASS** | throwaway `postgres:16.8-alpine` on 127.0.0.1 (not staging): all 70 migrations applied, `prisma migrate diff` no drift; `orders.persistence.postgres` 2/2; new `integration.t2.postgres` 3/3 (CRM owner/staff 200, client/outsider 403; register, case-insensitive login, Google refused on password account, new Google account; pilot support raw SQL open/repeat/advance) |
| T3 end-to-end / UI / native | **PARTIAL** | auth page screenshots only; live Google/Apple keys and devices still needed |
| T4 security | **PARTIAL** | high findings fixed (social linking, CRM client role); open items listed above |
| T5 performance / reliability | **PARTIAL, one FAIL-risk** | throwaway Redis 7.4.2 + DB, `scripts/integrationT5.ts`: capacity race 5/50 with cap 5 PASS; same-slot race 1/50 PASS; login timing parity ratio 1.10 PASS. **Risk:** `reserveSlotAtomic` p50 0.4 ms → 87 ms with 200k unrelated keys, because the Lua script runs `KEYS` (blocks Redis). Needs a key-set or counter design before scale. Redis-down fallback not measured. |

## Still needs owner action
1. Merge, deploy, and applying the migrations to staging (not approved).
2. Redesign of the Redis slot count (`KEYS` in Lua) before real load.
3. Google and Apple client IDs, Apple entitlements; an email transport for password reset.
4. Revoking the leaked AWS key in the AWS console; rotating the leaked Postgres credential.

## T4 re-review (2026-12-17, independent security seat)

Verdict on arrival: **FAIL** — CRM data was still reachable by `client` members through invoices, finance and dashboard routes. Auth changes held up.

| Finding | Severity | Outcome |
|---|---|---|
| Client members read invoices/finance/dashboard data | High | **Fixed**: CRM role gate on all three route files; T2 test proves 403 |
| Unknown role strings treated as `member` | Medium | **Fixed**: treated as `client`; staff routes validate roles |
| `update-profile` sets `isVerified: true` | Medium | **Open, owner decision** (AUTH-VERIFY-001): matching eligibility reads `isVerified` |
| Invoice create accepted any customer/order | Medium | **Fixed**: scoped to this workspace |
| Passkey login skipped suspension and rate limit | Medium | **Fixed**; `login-options` still answers 404 for unknown emails (enumeration, open) |
| `/me/email` and `/google/link` need no re-authentication | Low | Open |
| No refresh reuse detection; single refresh slot per user | Low | Open |
| `X-Forwarded-For` trusted for recorded IP; `trust proxy` unknown | Low | Open (AUTH-PROXY-001) |
| `reserveSlot` (unused) not atomic | Low | Open; no production caller |

After fixes: backend 644 passed; T2 14/14 on a throwaway PostgreSQL. A fresh independent re-review is still required before T4 can be marked PASS.

## T4 confirmation review (second independent pass)

Verdict on arrival: **FAIL** — the same data was still served under `/api/workspaces/:id` (finance, dashboard overview, offer inbox with customer contact details), and `POST /api/workspace/:id/invoices` plus the invoice PDF accepted another workspace's customer or order.

| Finding | Outcome |
|---|---|
| `/api/workspaces/:id/finance`, `/dashboard/overview`, inbox list/detail/accept/decline/acknowledge/lost-feedback open to client members | **Fixed**: CRM role gate; T2 proves 403 |
| `invoices.ts` create accepted foreign customer/order; PDF rendered foreign order | **Fixed**: shared `assertInvoiceTargetsInWorkspace`; PDF renders order details only for this workspace's order |
| Passkey checks | Confirmed fixed |
| Unknown-role normalization | Confirmed safe; run a one-off check for non-standard role values before release |
| Order, quote, chat, contract and payment routes show the order's customer to any member | **Open, owner decision**: may client members see orders? |
| `customOrdersAndForms.ts` lines 168, 430, 516 have no role check | Open, same decision |
| `login-options` reveals whether an email has an account | Open (Low) |

After fixes: backend full suite passing; T2 14/14 on a throwaway PostgreSQL. T4 status: **PASS_WITH_FINDINGS pending a third independent confirmation**; remaining items are owner decisions or Low.
