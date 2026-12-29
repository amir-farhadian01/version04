# WORKSPACE-CONTRACT-001 — BusinessDashboard ownership contract (static trace)
- Date 2026-10-26 · Role APIShield (.agents/backend-database-security-qa.md) · Skill gstack-investigate (+gstack-standards per .clinerules/06)
- Executor Cline · model/provider untouched · Tree: chore/issue-4-visual-sync (dirty, unchanged)
- Status: STATIC REPORT ONLY — not 5-gate PASS, not runtime-verified, not exploit proof. Resolves the ENG001 unknowns statically.

## 1. Consumed source paths (8/8 cap) — sha256[:12] / git-blob[:12]
1  server.ts                                         3edde00d5c23 / 305d14b8a5cd
2  routes/workspaces.ts                              ceff0ba51a48 / 9008cab84301
3  routes/workspaceDashboard.ts                      fa45cfa1f770 / 806063c7d73b
4  lib/workspaceAccess.ts                            2c54beada4a6 / 17e0c9563453
5  lib/auth.middleware.ts                            e62ecaf5b773 / f23f2e3e904b  (.ts read; no .js variant needed)
6  frontend/src/pages/business/BusinessDashboard.tsx c8447cfe4d01 / a1d46ca07c94
7  frontend/src/app/router.tsx                       e85697f88d80 / efea4bb86678
8  routes/workspaceOverview.test.ts                  6a98bc9e8bb1 / d661230aa33e
Intake reads (outside source cap): task file, docs/control/README.md, docs/control/ENG-001-DASHBOARD-CONTRACTS.md, role card.

## 2. Actual trace (positive path)
1 URL /business/:workspaceId → index element BusinessDashboard (router.tsx:117-121); alt /dashboard route without param (router.tsx:138-143).
2 Fetch BusinessDashboard.tsx:126 `api.get(`/workspaces/${workspaceId}/dashboard/overview`)` when param present; else `/workspaces/me` (workspace-picker branch, :127-141).
3 Mount server.ts:125 `app.use("/api/workspaces", workspacesRoutes)` → effective `/api/workspaces/:id/dashboard/overview`. api.ts base prefix unread (U3).
4 Router middleware workspaces.ts:47 `router.use(authenticate)` → auth.middleware.ts:10-52: Bearer-or-401 (12-15), JWT-or-401 (20-24), DB role re-validation (29-37), blacklist-or-401 (45-49).
5 Handler workspaces.ts:266; first statement `assertWorkspaceMember(req.user!.userId, workspaceId)` (267-268).
6 Membership lib/workspaceAccess.ts:28-46: unknown company→404 (33-35); owner bypass→{role:'owner'} (36-38); CompanyUser by companyId_userId else→403 (39-44); role normalized {owner,admin,member,staff,client}, unknown→'member' (8-11).
7 Entity reads workspace-scoped: `order.count/findMany where matchedWorkspaceId=workspaceId` (289-303+), quote rows, companyUser staff rows; no unscoped predicate found in handler window.
8 Response: legacy 5-field (totalOrders,pendingOrders,completedOrders,totalEarnings,activeStaff) + rich contract (activeOrders,pendingQuotes,todayAppointments,revenueThisMonth,upcomingAppointments,recentOrders,staff,pipeline,topCustomers,recentActivity) — asserted test:145-162.
Legend: ws.ts=routes/workspaces.ts · wd.ts=routes/workspaceDashboard.ts · wsAccess=lib/workspaceAccess.ts.

## 3. Surface matrix (route · auth · membership · entity · role limit)
- `/api/workspaces/:id/dashboard/overview` · router.use authenticate ws.ts:47 · assertWorkspaceMember ws.ts:267 · matchedWorkspaceId + quote + companyUser · none beyond membership
- `/api/workspace/:workspaceId/dashboard` (singular) · per-route authenticate wd.ts:10 · assertWorkspaceMember wd.ts:17 → 403 wd.ts:20 · matchedWorkspaceId · none beyond membership
- `/api/workspace/:workspaceId/finance` · authenticate wd.ts:287 · assertWorkspaceMember wd.ts:294 · buildProviderWorkspaceFinance · none beyond membership
- requireRole/isAdmin (auth.middleware.ts:54-68, exact lowercase strings) is NOT applied to any dashboard route — membership is the only authorization boundary.

## 4. ENG001 resolution
- Overview guard [U→V]: enforced server-side per handler (ws.ts:267); frontend RequireAuth roles (router.tsx:118) is UI-only and NOT relied on for backend isolation (per contract).
- Singular/plural [U→resolved]: both mounts real and distinct — plural `/api/workspaces` (server.ts:125-127) serves the consumer overview; singular `/api/workspace` family (server.ts:155-159) serves the workspaceDashboard legacy surface (wd.ts:10). Vocabulary difference only; no path-mismatch evidence → no exploit claim.
- Negative chain [V-static]: 401 no/invalid/blacklisted token (auth.middleware 12-15,20-24,45-49); 404 unknown workspace (wsAccess 33-35); 403 valid-token non-member, incl. member-of-another-workspace (39-44); overview catch maps WorkspaceAccessError→err.statusCode, else 500 (ws.ts:515-519).

## 5. Test coverage actual [M-mock] + smallest missing check
- Only relevant test found (filename search): routes/workspaceOverview.test.ts — 2 positive tests; mounts router at /workspaces (:50), hits overview (:143), asserts legacy+rich shapes (:145-162) and empty-state arrays (:165-173).
- BUT it mocks prisma (:5-20), authenticate (:24-30) and `assertWorkspaceMember`→resolved (:34-38): the ownership guard is mocked out — the test proves response shape, not the gate.
- Smallest missing check (proposed, NOT started): unit tests for lib/workspaceAccess.assertWorkspaceMember with stubbed prisma.company/companyUser — cases: unknown company→404, no membership→403, owner bypass→{role:'owner'}, membership→normalized role. Runner-up: overview integration test without the workspaceAccess mock asserting 403/404 negative paths.

## 6. Unknowns (outside cap — remain unknown)
U1 DB user.role enum values (prisma/schema.prisma unread) vs lowercase requireRole strings (auth.middleware.ts:68) vs mixed-case frontend roles (router.tsx:118,139) — F3 role reconciliation unresolved.
U2 Runtime behavior: no tests run, no server started (per contract).
U3 frontend/src/lib/api.ts base URL/interceptors (assumed `/api` to match mounts).
U4 /me handler body (ws.ts) — consumer types its response as workspace list {id,name}[] (BusinessDashboard.tsx:119,127-141).
U5 RequireAuth.tsx role-matching semantics (outside cap; ENG-001 previously read it).
U6 Whether workspaceOverview.test.ts is picked up by the runner (npm test not run).

## 7. Audit trail
- Read-only commands: git status --short --branch; filename-only find ×2; ls inventories; read_files ×8 sources + 4 intake docs; scoped greps — server.ts mounts (9 hits), ws.ts 'dashboard/overview' (2), BusinessDashboard fetch (1), next-route scan (4 hits); sed windows on already-consumed files only (ws.ts 22-64, 264-312, 266-540 catch; BusinessDashboard 116-150); sha256sum + git hash-object ×8; test -f output → ABSENT before write.
- One grep failed (exit 2, unmatched paren on '/me' pattern) — no impact; fallback evidence taken from the BusinessDashboard window.
- Cap honored: 8 distinct source paths exactly; line windows confined to counted files; no repo-wide content grep; no env/credential/log/root-src/lib-matching/chat/schema reads; no runtime, network, git/config or settings writes; provider untouched.
- Follow-up ownership suggestion: §5 smallest check → APIShield; T-case design → DashboardProbe; independent acceptance → Codex handoff per docs/control/tasks/WORKSPACE-CONTRACT-001.md.
