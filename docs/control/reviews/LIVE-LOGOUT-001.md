# LIVE-LOGOUT-001 — Logout revocation survives local Redis outage

Date: 2026-10-26 · Executor: Cline (APIShield + neighborly-quality) · Task: docs/control/tasks/LIVE-LOGOUT-001.md
Verdict: PASS after manager R1 correction (unit/operational-completion fix). Manager owns
independent live replay; executor performed no restart, no git actions.

## R1 correction implemented (same 2 source files)

- **Both outage directions** (`lib/tokenBlacklist.ts`): every `blacklistToken` call now
  mirrors the revocation into the existing `lib/cache.ts` TTL fallback BEFORE the Redis
  write, so a token stays denied until TTL whether the write fails or Redis goes offline
  after a successful write. Read path checks the mirror first and never requires Redis
  when a valid local revocation exists; `removeFromBlacklist` clears both stores.
- **Bounded, prefix-only reclamation**: cache.ts deletes expired keys only when read, so
  this module now reclaims its own `token_blacklist:*` expired keys during new writes —
  throttled (min 60s between sweeps via `Date.now()` memo) and bounded (max 64 keys per
  sweep), using only the existing cache `keys()`/`get()` API. No global cache edits, no
  per-token timers, no new deps. Best-effort; a reclamation error never fails a write.
- Unchanged: deny contract, TTL policy (`routes/auth.ts:669` 15*60), hashed SHA-256 keys,
  no raw tokens stored or logged, no policy/claims/roles/cookie changes, no new endpoints.

## Properties

- Hashed keys only (`token_blacklist:` + sha256 suffix); tests assert log lines and the
  Redis-set key argument exclude the raw token.
- No unbounded growth is now DEMONSTRATED, not just claimed: regression shows cache.ts
  alone never reclaims an expired key (post-TTL write leaves it), and a later write after
  the 60s throttle reclaims exactly the expired entry while keeping non-expired entries
  and non-blacklist keys untouched.
- Documented in-code: the process-local fallback is NOT cross-worker durable; every
  process mirrors only its own revocations; real multi-process readiness requires a
  healthy shared store.

## Evidence — ACTUAL runner exit codes (R1; vitest 3.2.7, node config, Node v22.14.0)

Exit codes below are captured as `$?` immediately after each command with output
redirected to a file (no pipe), unlike R0 where `vitest … | tail` echoed tail's status
and masked vitest's exit 1. That masking is acknowledged here; R0's "6/6 PASS" claim was
true for the R0 suite but its pipeline status line was not a reliable runner status.

1. Manager's independent review reproduced on the R0-delivered fix:
   `npx vitest run --config /tmp/run001-review.config.mjs`
   → **exit 1, 1 failed** (healthy write → outage permitted the token).
   Log: /tmp/run001-review-before.log.
2. New permanent suite on the R0 fix (regression-first): focused command
   `npx vitest run lib/tokenBlacklist.test.ts --config vitest.backend.config.ts`
   → **exit 1, 3 failed / 4 passed** (healthy-mirror, TRANSITION, reclamation failed
   as designed). Log: /tmp/logout-r1-before.log.
3. After correction — focused suite → **exit 0, 7 passed**. Log: /tmp/logout-r1-focused2.log.
   Cases: healthy path (hashed key + `'EX'` TTL asserted + local mirror), TRANSITION
   (healthy write → outage → recovery, all deny), outage write rejection, unrevoked,
   removal on both stores (healthy + failing), deterministic TTL expiry (fake time),
   bounded prefix-only reclamation (expired reclaimed by later writes; non-expired and
   foreign-namespace keys kept; cache.ts-alone-never-sweeps step included).
4. Manager's independent review after correction → **exit 0, 1 passed**.
   Log: /tmp/run001-review-after2.log.
5. `npm run typecheck` → **exit 0**. Log: /tmp/logout-r1-tsc2.log.
6. Scoped lint `npx eslint lib/tokenBlacklist.ts lib/tokenBlacklist.test.ts --ext .ts`
   → **exit 0**. Log: /tmp/logout-r1-lint2.log.
7. Determinism: TTL expiry and reclamation use `vi.useFakeTimers`/`setSystemTime` (cache.ts
   expiry math is `Date.now()`-based); per-test time bases are hours apart so the sweep
   throttle is order-independent. No real sleeps remain.

Honest note: the first post-fix focused run failed once — the test helper generated
colliding token names inside the reclamation case (runner showed `Array(1)`), a test
fixture bug fixed in `lib/tokenBlacklist.test.ts` only; no implementation change was
made for it.

## Scope boundaries honored

- Edits limited to `lib/tokenBlacklist.ts` (modified) + `lib/tokenBlacklist.test.ts`
  (new); `git status` confirms no other product file touched by this task. No commits.
- No installs, no .env/keys, no schema/policy/provider/permission changes, no external
  traffic. Fixtures (PG 127.0.0.1:55440, API 8080, admin 9090) left running, untouched.
- No restart performed; manager owns the live replay acceptance.

## Limits / handoff

- Unit-level evidence only; live replay (register→login→logout→revoked-me 401 with Redis
  stopped, then recovery) is Codex/manager's independent acceptance, not performed here.
- Known residual: the mirror is per-process. A second API worker that never recorded the
  revocation relies on Redis; if Redis is down it cannot see the revocation (documented;
  matches task scope — current process only).
- Do not accept product from this unit fix alone.