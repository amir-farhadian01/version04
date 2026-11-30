# ROLE-CONTRACT-001 — Account-role vocabulary contract trace (static)
2026-10-26. Role: APIShield (backend/database/security QA) via Cline GLM 5.3 flash. Executor report — pending independent Codex acceptance; explicitly NOT a five-test-gate PASS. Scope honored: 8 allowlisted paths only, scoped greps inside them, hashes recorded, no runtime/network/DB/Vite/git-write/env/credentials; no code, auth-policy, or schema changes.

## Source integrity (sha256, captured before analysis)
- `prisma/schema.prisma` = 766e380b570b4700907d49c50822e7c9604c166966a67212dd3c46b41b112d6d
- `routes/auth.ts` = c1c948ef19f32a40fc569923b1c2a5f1bb86834cffa3498684e1ce6a57442217
- `lib/auth.middleware.ts` = e62ecaf5b77343a0a7d4ff16c076094b17fd5fa5ebd43b5c5bbdbbc049e60a74
- `frontend/src/store/authStore.ts` = 845f315f795db19e6f4085071b6ad7bf9598078d3fd623082e9044f514d3da92
- `frontend/admin/src/store/authStore.ts` = 09c523fcc9bef97975f9abeeeaa7d9760a2c4e8cf7accac1a8a86be6c3f66ce6
- `frontend/src/app/RequireAuth.tsx` = 29369b0f4c9b0cc1646ffc8523916a43b2a086eb8c432bcdaa2ae26643454dca
- `frontend/src/app/router.tsx` = e85697f88d80ae7b60859f2c56b5e9fc8a4c96107534e7c3011992462e76cd16
- `frontend/src/app/__tests__/RequireAuth.test.tsx` = ae8543d29819142163f911a8fe06c123425da9b1c5e17820646084ff7d318b66

## Vocabulary namespaces (same-named strings are NOT equated)
1. **Account role** — `UserRole` enum (schema.prisma:11-20): `owner|platform_admin|developer|support|finance|customer|provider|staff` (lowercase); `User.role UserRole @default(customer)` (:286). `StaffRole` enum (:22-30) on `User.staffRole` (:287); `finance` exists in BOTH enums — distinct namespaces.
2. **Workspace-member role** — `CompanyUser.role` free `String @default("member")` (:512, comment `'owner'|'admin'|'member'|'staff'|'client'`); `CompanyUser.staffRole` (:513, comment `'handyman'|'technician'|'specialist'|'apprentice'`) — this comment vocabulary diverges from the `StaffRole` enum and has no DB constraint.
3. **Client fallback token** — `'CUSTOMER'` (uppercase) in both stores is NOT a `UserRole` member.

## Contract trace (hop by hop, line-cited)
- **Auth response:** backend always emits singular `role`, never `roles[]` — register: create `role:'customer'` (auth.ts:221), response user incl. `role` (:247-258); login response (:306-317); `/auth/me` select `role` → flat response (:681-694); refresh returns `{accessToken}` only, role re-signed from DB (:653-655); WebAuthn verify-login (:1000, :1011). No handler emits a plural `roles` array.
- **JWT:** token payload carries `role: user.role` (auth.ts:232-237, :292-297, :1000).
- **Middleware:** `authenticate` re-reads DB role and overwrites the claim (auth.middleware.ts:27-37) → `req.user.role` is the live enum value, not the token claim.
- **Store:** `roles = backendUser.roles ?? (backendUser.role ? [backendUser.role] : ['CUSTOMER'])` (customer authStore.ts:65; admin authStore.ts:56). Given backend shape, the array holds exactly one account-enum value (or `'CUSTOMER'` fallback). Workspace roles never enter the store.
- **Client gate:** `RequireAuth` lowercases BOTH sides (RequireAuth.tsx:9-12) → case-INSENSITIVE matching; token check first (:7).
- **Router gates:** customer layout `['customer','provider']` (router.tsx:98); business layout `['BUSINESS_OWNER','SOLO_PROVIDER','EMPLOYEE','provider']` (:118); `/dashboard` adds `'owner','platform_admin'` (:139).
- **Backend guard:** `requireRole(...roles)` = exact `roles.includes(req.user.role)` — case-SENSITIVE, no normalization (auth.middleware.ts:54-66); `isAdmin = requireRole('owner','platform_admin','support','finance')` (:68) — 4 of 8 enum values (excludes developer/staff/customer/provider).

## Confirmed incompatible comparisons (vocabulary only — no exploit asserted)
- `BUSINESS_OWNER|SOLO_PROVIDER|EMPLOYEE` (router.tsx:118) match NO `UserRole` value and no documented `CompanyUser.role` value; since `user.roles` can only contain an account-enum value, the business layout is effectively gated to account role `provider` alone. Account `owner`/`platform_admin` are redirected from `/business/:workspaceId` yet admitted at `/dashboard` (:139) — a UI-visibility inconsistency, not a proven privilege boundary (backend data guards are outside cap).
- `'CUSTOMER'` fallback (stores) would fail any case-sensitive consumer of enum `customer`; it survives the client gate only because RequireAuth lowercases.
- Normalization asymmetry: client is case-insensitive, backend `requireRole` is case-sensitive over the same vocabulary — non-lowercase literals at any call site would 403 everyone (no such call site seen within cap).

## Distinguishment required by brief
Account role (`UserRole`; API authn/authz) ≠ workspace role (`CompanyUser.role`, per-company collaboration permissions) ≠ admin privilege set (`isAdmin`: owner|platform_admin|support|finance). `RequireAuth`+router are **UI visibility only**; enforcement is `requireRole`/`isAdmin` against the DB-derived role. Workspace roles never reach the backend through this chain (the auth stores carry no workspace role), so workspace permission checks must live in workspace-scoped endpoints — not evidenced here.

## Tests: mocked vs unknown
- `RequireAuth.test.tsx:6-7` mocks `useAuthStore` with a static object (no API, no JWT). Verified mechanics: deny unrelated/invalid roles (:19-24), case-variant accept `provider|PROVIDER|PrOvIdEr` (:25-29), anonymous redirect (:30-34), auth-only pass with `user:null` (:35-39).
- Unknown (not tested here): `'CUSTOMER'` fallback path, router gate role lists, admin store mapping, real JWT/DB enforcement. No runtime was executed (out of scope) — all backend behavior above is code-read, not runtime-proven.

## Unresolved within cap
- frontend/admin's own route guard and every `requireRole`/`isAdmin` call site live outside the 8 allowlisted paths — enforcement breadth unverified in this task.
- `CompanyUser.role`/`staffRole` free-string vocabularies are unconstrained and drift from `StaffRole` enum values.

## Smallest proposed decisions (mapping only — no implementation, no privilege expansion)
1. Declare `UserRole` the sole account-role vocabulary; router business/dashboard gates should name enum values explicitly (or gate on a per-workspace role fetched from a workspace endpoint). Vocabulary choice deferred to Codex/Amir.
2. Regression candidates: one test asserting router gate role lists ⊆ (UserRole ∪ documented workspace vocabulary); one asserting the store fallback value is an enum member.