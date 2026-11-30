# Manager → Developer → Independent QA → Acceptance

Requested by Amir, 2026-10-25. Coordinator role: .agents/qa-acceptance-coordinator.md. Existing roles and docs/TESTING.md remain inputs; this acceptance contract supersedes unsupported historical claims of complete coverage.

## State machine
PLANNED -> SECURITY_SCOPED -> DISPATCHED -> IMPLEMENTED_PENDING_QA -> READY_FOR_QA -> QA_RUNNING -> ACCEPTED_VERIFIED.

Developer DONE means IMPLEMENTED_PENDING_QA only. Manager checks actual scope/diff, security/privacy, revision, behavior, developer checks and rollback, then prepares a manager-to-QA review. NEEDS_REVISION returns to the owning developer; FAIL/BLOCKED/UNVERIFIED keep the task unaccepted. Manager remains accountable for follow-through rather than forwarding DONE to other teams.

## Five product gates

| ID | Owner | Required evidence |
| --- | --- | --- |
| T1 Unit/component | APIShield/DashboardProbe/MobileGate | meaningful logic/UI cases and boundary regressions; compile/type checks supplementary; mocks labelled |
| T2 Integration/contracts | APIShield | actual relevant middleware/API/data interaction, transaction/integrity and tenant checks with authorized isolated fixtures; mocked route tests are insufficient for live DB claims |
| T3 E2E/UI/platform | DashboardProbe/MobileGate | changed journey with positive/negative/error/loading/empty/session states, screenshot/trace, responsive/keyboard checks; native claims require actual native build/device |
| T4 Security/authorization | independent security reviewer | unauthenticated, cross-role/cross-tenant denial, relevant validation/session/upload/payment boundaries and scope/secret review |
| T5 Performance/reliability | .agents/performance-reliability-qa.md + ReleaseGuard | predeclared budget/baseline in named environment, relevant latency/resources/query/concurrency/idempotency/dependency-down checks; no invented targets |

For a product task all five must be PASS for the exact delivered content. If a category appears unrelated, define a meaningful bounded check; if unavailable mark BLOCKED, not PASS. Management/document-only deliverables use ACCEPTED_STATIC after appropriate static review and never masquerade as five-tested product work. Reuse existing tests; avoid low-value mirrored tests and broad repeated suites without cause.

## Revision and evidence protocol
Capture workspace, branch, HEAD, dirty-file content hashes or diff digest, fixture provenance, timestamps, test commands/results and artifact paths. Do not call HEAD alone the tested revision when files are dirty/untracked. Record test kind (static/mock/integration/browser/native). On later code changes invalidate affected gate evidence and retest affected plus necessary regressions. Review at exact consumed inputs, not a narrative or model agreement.

Templates: [manager review](templates/MANAGER-QA-REVIEW.md), [QA result](templates/QA-RESULT.md). Store instances under docs/control/reviews/. Board owner records final verdict and next dependency. No commit/release authority follows from PASS.

## Current evidence gaps, not executed tests
2026-10-25 council found: root npm test uses default jsdom while backend CI uses vitest.backend.config.ts/node; sampled route tests mock Prisma/auth/workspace access; Playwright config starts Vite; Flutter integration_test directory absent in narrow inventory; no dedicated performance runner found. docs/TESTING.md claims coverage thresholds that were not present in sampled configs. These require targeted inventory/correction, not new-stack installation or fake five-PASS certification.

Current no-runtime-start restriction remains: do not invoke test configs that auto-start services, seed data or call real accounts under a read-only brief. Existing-service non-mutating probes need their own narrow permitted scope; failure does not authorize restarting services.
