# QA-BASE-T1 — Independent component baseline

Date: 2026-10-25 America/Toronto. Tester: Codex coordinator, not the original RequireAuth implementation executor. Separate from ENG-001 developer's report-only scope. User's current request authorizes relevant testing; this single isolated component test starts no app/DB/service and installs nothing.

Workspace: /home/amir/version04/frontend. Branch: chore/issue-4-visual-sync. Existing dirty/untracked work preserved. This is a sampled baseline, not a changed product delivery or full role/tenant security acceptance.

Exact command (WSL Ubuntu, Node22.14.0 PATH):
`npm exec --offline --no -- vitest run src/app/__tests__/RequireAuth.test.tsx --reporter=dot`

Actual result: exit0; Vitest4.1.0;1test file PASS;11tests PASS;1.90seconds;22:33:19 local runner time. Cases cover invalid/missing/unrelated roles, provider case variants, anonymous redirect and authentication-only route. Auth store is mocked. No live authentication, database integration, backend security, real browser/device or load test was exercised. Jest DOM assertions are used inside Vitest, not evidence of Jest runner.

| Gate | Actual coverage | Verdict |
| --- | --- | --- |
| T1 Unit/component | RequireAuth existing fixture/mock cases,11/11 | PASS for this bounded sample only |
| T2 Integration/contracts | NOT RUN; actual auth/DB contract not exercised | UNVERIFIED |
| T3 E2E/UI/platform | NOT RUN; no browser/native journey | UNVERIFIED |
| T4 Security/authorization | component denial examples only; no backend/tenant test | UNVERIFIED |
| T5 Performance/reliability | suite duration is not a product baseline/load measurement | UNVERIFIED |

Aggregate product acceptance: BLOCKED / NOT ACCEPTED_VERIFIED. No claim of complete dashboard readiness. Next: manager must issue exact authorized fixture/runtime/test scope for remaining gates; retain current no-runtime-start restriction. No code change or fix was made by this baseline test.

## Consumed input SHA256
frontend/src/app/RequireAuth.tsx : 29369B0F4C9B0CC1646FFC8523916A43B2A086EB8C432BCDAA2AE26643454DCA
frontend/src/app/__tests__/RequireAuth.test.tsx : AE8543D29819142163F911A8FE06C123425DA9B1C5E17820646084FF7D318B66
frontend/vite.config.ts : 392D9A44C7E0C2E6DA5CC6F274FD7BEA700E71113E2FCE13F291F30638B4E9A2