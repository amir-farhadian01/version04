# BACKEND-PILOT-019: current CRM API regression

2026-12-06 Toronto / 2026-12-07 UTC. Replayed 009 after workspace route
changes. Mandate C and the existing CRM workspace policy unchanged.
Executor evidence only, not independent acceptance. Branch
release/staging-20261130, HEAD e859e93e094a77a69ba95c912267b334c24cd63c;
dirty source SHA-256 matched 017 on both CRM routers, workspaceAccess.ts
and Prisma schema before and after replay.

Fresh PostgreSQL 16.14 (cycle_backend_pilot_019, loopback 25698) in a
loopback-only namespace, disposable directory and verified owned listener
and DB identity; full Prisma migrations applied first. No project env files,
real data or external outputs. npm exec --offline -- vitest run used the
019 config; Express routers, token verification, workspace access and Prisma
were real. Outbound bus and token blacklist stubbed. Test result 4/4:
- Both CRM lists scope customers to the active workspace.
- Each owner sees only their order for a shared synthetic customer.
- Authorized note creation, editing, listing and archival remain separate,
  including persisted archive timestamp and unchanged second workspace.
- Existing 401, ordinary-user 403 and missing-record 404 contracts hold.

Prisma logs the expected missing-row update internally; the HTTP contract
remains 404. No deployment, shared services, migrations on real data,
schema edits, or app edits. Command exited 0; isolated service shut down
and port cleared. Evidence in /tmp/neighborly-crm-current-019-IbTJoyGR
(run.sh, crm.test.ts, identity.txt, tests.log and result.json).

T2 current bounded CRM regression passes; invoice totals, role matrix,
blacklist, browser and independent T4 remain outside this replay. Continue
dependency-down reliability and final candidate gates. Lesson: rerun
cross-router contract tests on current hashes even when related edits appear
to touch only order handling.
