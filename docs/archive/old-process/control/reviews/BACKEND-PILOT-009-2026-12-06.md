# BACKEND-PILOT-009: CRM customer and note workspace boundary

Status: BOUNDED BACKEND PASS, not release acceptance. 2026-12-06.
Owner-approved tenant-boundary remediation, synthetic local testing only;
no role/capability, schema, billing policy, frontend or live change.
Accountable seat APIShield; Dot execution and independent API/data static
review. Read Product Mandate, AGENTS, Gateway standards/environment,
CRM pilot, workspace access/route contracts, Five-Test Gate and
neighborly-quality. Base e859e93e094a77a69ba95c912267b334c24cd63c with inherited dirty files.

- Both customer APIs now use the existing rule that a CRM customer has an
  order linked to the current workspace. Contact details are returned only
  after the scoped check. Order history stays scoped. The legacy customer
  detail does not return or total associated invoices outside the workspace.
- Notes are scoped to the associated customer and workspace. Note creation
  checks the customer in the same transaction. Edits/archives filter the
  active note at mutation time. Missing notes return 404; internal error
  details are not included in CRM responses.
- Verified app SHA-256: workspaceAccess.ts 92c80557bf44470cdb5a134ade942214ef3f509b319ec553a4a5c5123aeac7dc;
  workspaceCrm.ts 0d0829c65324aac8c4149cdb18adf218c6131e9e294ff95d240462307c77a213;
  workspaces.ts a39a003b4a9bb2f86b681f9dc547e2f577576e872b0e23dc415d91d2ce300b3f.
- T1: typecheck, diff whitespace and full backend replay (592 passed, 2 unrelated opt-in checks skipped) PASS. T2: 4/4 synthetic HTTP/Prisma
  tests on PostgreSQL 16 in the disposable cycle_crm_009 DB, ordinary
  signed credentials and synthetic accounts only. Two business owners saw
  only their workspace's lists, orders and notes, including one customer
  shared by both businesses. Authorized create/update/list/archive worked
  independently. Ports checked against Windows/WSL and registry, database
  identity verified. Loopback 127.0.0.1:55687 with no external network,
  outbound bus stub, no connection to staging/live. PostgreSQL stopped and
  test listener cleared. Harness and result: /tmp/neighborly-crm-boundary-009-to_inaom.
- T4 bounded: independent static PASS on final code, plus normal 401/403 and
  missing-record HTTP checks in the synthetic fixture. No live or unpatched
  vulnerability reproduction. T3/T5 not accepted; no browser or capacity
  test in this slice. No role matrix or manual-invoice endpoints validated.
- QA lesson: where multiple CRM routers expose similar records, verify
  the shared workspace predicate and persisted note lifecycle in both
  contracts. Use scoped misses as 404 without leaking internal errors.

No commit, push, deployment, or production data access.
