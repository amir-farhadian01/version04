# Version-4 product and system map

Snapshot: 2026-10-25; static inventory, not runtime certification.

## Intended outcome
Neighborly is a location-aware social marketplace: local discovery and social content lead to service selection, booking/orders and business operations. Public visitors browse; customers participate and purchase; upgraded customers use a Business Workspace; internal staff operate a separate admin surface. Canonical detail: docs/ROADMAP.md.

Amir's target is Customer, Business and Admin dashboards accessible across iOS, Android and Windows. The current roadmap makes Business a workspace of the client and Admin web-only. Native Windows and native mobile admin are target questions awaiting decision, not silently approved architecture changes. Platform parity needs a capability-by-capability checklist, not only screen counts.

## Layout and ownership

| Area | Existing implementation/source | Responsible owner | Required acceptance |
| --- | --- | --- | --- |
| Customer/public web | frontend/src/app/router.tsx; /, /app/home, /app/orders, profile/services | DashboardProbe | public/auth flows, empty/error/loading, role isolation, responsive/browser evidence |
| Business workspace | /business/:workspaceId, /dashboard; staff/calendar/clients/finance/services/packages/inventory | DashboardProbe + APIShield | workspace membership, cross-tenant denial, data/action contracts |
| Internal admin | frontend/admin/; /admin and separate API listener | DashboardProbe + Security QA | privileged endpoints, denied access, audit and sensitive-action checks |
| Mobile/web client | flutter_project/lib/; customer and business dashboard screens | MobileGate | analyze/widget/journey evidence; actual platform builds/devices for native claims |
| API/business contracts | server.ts, routes/, non-protected lib/ | APIShield | validation, auth/RBAC, failure contracts, integration tests |
| Data | prisma/schema.prisma; User, Company, CompanyUser, Order, Service and related models | APIShield / database reviewer | ownership, integrity, value-preserving migration rehearsal before any approved migration |
| Infrastructure | compose, startup scripts, docs/PORTS.md | ReleaseGuard | readiness, process lifetime, topology and reproducible local diagnostics |
| Growth/sales | marketing/ and .agents/growth/ | GTM orchestrator + specialists | evidence/market/metric contracts; no invented scores or outreach without authority |

```mermaid
flowchart TD
  A[Amir: goals and decisions] --> C[Codex: plan and coordinate]
  C --> T[Bounded task and owner]
  T --> E[Cline or authorized executor]
  E --> Q[Evidence and independent review]
  Q --> C
  C --> D[Decision and history]
  U[Customer and Business: React or Flutter] --> API[Express API]
  AD[Separate Admin SPA] --> AA[Admin API listener]
  API --> DB[PostgreSQL / Prisma 5]
  AA --> DB
  API --> INF[Redis / NATS / Media DB / Storage]
```

## Delivery sequence and gates
1. Baseline: current map, contracts and blockers. R01 is a static report; no runtime recovery certified.
2. Controlled technical readiness: future separately authorized DB/API and Flutter diagnosis; verified readiness and visible UI before functional claims.
3. Dashboard contracts: role -> action -> API -> data -> permissions -> failure states. Inventory existing capabilities before building new functions/schema.
4. Small feature batches through Cline; independent QA of actual revision; update map and history.
5. Platform parity after explicit native/web decisions, required tooling and device evidence.
6. Release only with applicable lint/typecheck/test/build plus security/data review and explicit approval. Growth launch depends on defined market and metrics.

These are dependency gates, not dates or claims that all scope is approved. Missing Windows build tooling, iOS build host, accounts or devices must be reported with observed evidence before installation proposals.
