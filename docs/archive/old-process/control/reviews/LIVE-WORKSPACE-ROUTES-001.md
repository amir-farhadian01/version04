# LIVE-WORKSPACE-ROUTES-001 — Execution Review

- **Date:** 2026-10-28
- **Executor:** Cline (APIShield / Neighborly Quality), per `docs/control/tasks/LIVE-WORKSPACE-ROUTES-001.md`
- **Scope honored:** server.ts four workspace mount prefixes only; opt-in local regression script; this review. No restart/stop of manager-owned runtimes (API 8080 / admin 9090); no git actions; no .env, keys, external traffic, schema, chat/matching, or business-logic edits. Payment coverage limited to GET stripe-status.

## Root cause

Each workspace router's handlers already own their sub-path segment. server.ts mounted them under an additional duplicate segment, producing URLs no client calls:

| Router | Handler paths (verified) | Old mount → effective URL | Fixed mount |
|---|---|---|---|
| workspaceCrm | `/:workspaceId/crm/customers...` | `/api/workspace/crm` → `.../crm/:id/crm/customers` | `/api/workspace` |
| invoices | `/:workspaceId/invoices...` | `/api/workspace/invoices` → `.../invoices/:id/invoices` | `/api/workspace` |
| workspaceFinance | `/:workspaceId/finance/stripe-status` etc. | `/api/workspace/finance` → `.../finance/:id/finance/stripe-status` | `/api/workspace` |
| workspaceSocial | `/social/posts...` (workspaceId via query) | `/api/workspace/social` → `.../social/social/posts` | `/api/workspace` |

Not all four share the same relative prefix (social mounts directly at `/social/...`; the others at `/:workspaceId/<segment>/...`), but every handler already carries its own segment, so the single correct mount for each is `/api/workspace`. Path sets of the four routers are disjoint; `workspaceDashboardRoutes` remains mounted after them at `/api/workspace`, so registration order and all path guards (`authenticate`, `assertWorkspaceMember` → 403) are unchanged. No other file mounts these routers (verified by grep across server.ts and admin/).

## Change

`server.ts` lines 155–158 only (4 mounts + 1 comment):
`/api/workspace/crm|invoices|finance|social` → `/api/workspace` for the four routers.

## New regression script

`scripts/verify-workspace-routes.mjs` — explicit opt-in LOCAL black-box check:

- Opt-in required: `RUN001_VERIFY_ROUTES=1` (or `--enable`); otherwise exits 2 without any network call.
- Loopback-only guard: accepts only `http://127.0.0.1|localhost|[::1]`; refuses others (exit 2, pre-network).
- Reads only the manager-created synthetic fixture (default `/tmp/run001-fixtures.json`, overridable); never reads `.env`.
- Logs provider+customer in memory; never prints tokens, passwords, or response bodies.
- Provider expects 200 on: finance/stripe-status, finance/summary, crm/customers, invoices, social/posts. Customer expects 401/403 on the same routes (membership-denial contract).
- Payment coverage is GET stripe-status only; never stripe-connect, never external services.
- Exit 0 all-pass / 1 mismatch / 2 config refusal.

## Verification evidence (actual runs)

| Check | Command | Result |
|---|---|---|
| Manager baseline (original live code) | `node /tmp/run001-workspace-routes-review.cjs` | 404 on all 10 probes (5 routes × provider/customer) |
| Root typecheck | `npm run typecheck` (tsc --noEmit) | PASS, no errors |
| Scoped lint | `npx eslint server.ts scripts/verify-workspace-routes.mjs` | 0 errors; only pre-existing warning `server.ts:5 createViteServer unused`; `.mjs` ignored by project eslint scope |
| Opt-in gate | `node scripts/verify-workspace-routes.mjs` | exit 2, refused |
| Loopback guard | `RUN001_VERIFY_ROUTES=1 ... --base=https://example.invalid` | exit 2, refused pre-network |
| Failure state, original code | `RUN001_VERIFY_ROUTES=1 node scripts/verify-workspace-routes.mjs` (live, pre-restart) | FAIL 10/10 with 404 → exit 1 (expected pre-restart; live process still runs pre-fix code) |

## Out-of-scope finding (recorded, not edited)

`frontend/src/pages/business/Finance.tsx:78` calls `GET /workspace/:id/finance` (no sub-segment). No such handler exists in `routes/workspaceFinance.ts` (handlers are `/finance/transactions|summary|settings|stripe-status|stripe-connect`), so this specific call stays 404 after the mount repair. Client files are read-only in this task; recommend a follow-up task (client URL correction or matching handler decision). Manager baseline probes do not include this URL, so handoff checks are unaffected.

## Handoff to manager (owner of runtimes — restart intentionally NOT performed here)

1. Restart only the owned API (8080) with the sanitized env / fresh test secrets per RUN-001A practice. Do not touch admin 9090 run state beyond the normal launcher.
2. Re-run `RUN001_VERIFY_ROUTES=1 node scripts/verify-workspace-routes.mjs` — expected PASS 10/10 (provider 200 ×5, customer 401/403 ×5), exit 0.
3. Re-run `node /tmp/run001-workspace-routes-review.cjs` — expected provider 200 ×5; customer 401/403 ×5 (no 404s).
4. Independently repeat browser checks: provider onboarding wizard stripe-status non-404; CRM/invoices/social pages load; customer membership denial 401/403.
5. Keep fresh DB/API state for QA; no five-gate product acceptance from this routing fix alone.

2026-10-28 independent follow-through: manager reviewed exact four mount changes, restarted only verified owned API node2767 using existing env-i sanitized launcher/fresh synthetic secrets (new foreground session40526,node13274; PG55440 untouched). Permanent verify-workspace-routes script10/10PASS: provider200x5, unrelatedcustomer403x5. Independent root npm run typecheck exit0. Actual mobile browser provider clients/invoices/social/finance/onboarding fivepages load, no pageerror or failedAPIresponse; screenshot /tmp/run001-workspace-routes-mobile.png. First manager browser wait incorrectly expected customer /app/home for provider; actual intended business redirect observed, test wait corrected without product change.
Executor's proposed Finance follow-up is a false positive: existing routes/workspaceDashboard.ts:287 handles /:workspaceId/finance, response shape matches current client and actualFinanceUI renders correctly. No extra Finance task needed. Shared duplicate bottom navigation remains visible and is already scoped in ONBOARD-HOURS/SHELL-NAV tasks. Routing case verified, not whole-product acceptance.
\\wsl.localhost\Ubuntu\home\amir\version04\server.ts SHA256 80113C268EECA0B40D24EA5C1FA3E0C127F9CA6DC080BFDA2DFBB3112929F23B
\\wsl.localhost\Ubuntu\home\amir\version04\scripts\verify-workspace-routes.mjs SHA256 0A407C46858145C4FDF704A756083FD7A80733762CA8428DD7B86A938B19FA73
