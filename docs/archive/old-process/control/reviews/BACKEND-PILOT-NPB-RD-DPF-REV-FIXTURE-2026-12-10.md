# Backend pilot — NPB-RD DPF-REV / DPF-FIXTURE evidence preparation

**Status:** `PARTIAL DOCUMENTARY INPUT / BLOCKED`  
**Owners:** ReleaseGuard + Backend Contracts · **Skill:** `neighborly-quality` 0.1.0

This adds evidence preparation to the already-pinned NPB-RD plan; it does not
repeat its behavioral plan or authorize Redis interruption, Docker, a DB,
service, network or test execution.

## DPF-REV-001: bounded current-input fingerprint

Current base is `e859e93e094a77a69ba95c912267b334c24cd63c`; the worktree is
dirty and therefore not an immutable candidate. The following non-sensitive
inputs are candidate consumed inputs, not a complete revision freeze:

| Path | SHA-256 |
| --- | --- |
| `routes/__tests__/orders.persistence.postgres.integration.test.ts` | `3c01dfb6de1c077bf0018aeb9a2a2fe33a0c87ab9d75c2517a02152efb8ba397` |
| `routes/orders.ts` | `761e2834fd7f8c8ce876cd42101972931ff77e846a2902e556292410d6c4a2e1` |
| `prisma/schema.prisma` | `a9cbfe9c0ba72b0cc9f8b3d4e866b1df97a8eda2486152c3f146a22f442391b2` |
| `prisma/migrations/20261206153000_add_order_submit_match_outcome/migration.sql` | `30e11c74d0ffb9627176cd49b145f5af7d0193900da0d4382d540ca7e81908c9` |
| `prisma/migrations/20261208182000_add_pilot_support_case/migration.sql` | `071aa4a86d836c6660e70d86bd5917e85cdcd7fb63342afabb227e4abc7a86c4` |
| `lib/redis.ts` / `lib/db.ts` / `lib/bus.ts` / `lib/jwt.ts` | `2d6d0bb9c6818e402da82fdb2c4f7679871e4dd4aef60eea7c37cbdeb3cfea2d` / `5d0120afa197f0acd60505b1b44776360b6980f1e80eb94d55c0920f7ca8c12b` / `aea7a22b530b9ef791d62af71bdc7d7f08ceb0c2e52f159439498a9f3c3eb962` / `e19b3f0f0db8a0b25747d5a77ae4b7bd197ec58cb9958a88bfb9ccac375638ed` |
| `vitest.config.ts` / `package.json` / `package-lock.json` | `61a619eede40d3b238bafe46043161171ca932e4c958447097582e30ef894861` / `9b9a1d0bc4a7cd100d98cbd03039dbac071e82a8e833a000ab8951d6be12540b` / `2f79e56838765745e720ade0d92757d7353bd21f98686913487799f79d9ddc0b` |

**Still missing:** an authorized complete consumed-input manifest, generated
Prisma-client provenance, and exact applied-migration state. `DPF-REV-001`
therefore remains **BLOCKED**.

## DPF-FIXTURE-001: existing harness and proposed synthetic fixture

The existing opt-in harness is
`routes/__tests__/orders.persistence.postgres.integration.test.ts`. It requires
`RUN_POSTGRES_ORDER_SELECTION=1`, loopback `DATABASE_URL`, a database name
starting `cycle`, and synthetic `example.invalid` users. Its fixture pattern
already covers customer/non-owner, local/unrelated providers, workspace,
catalog/package, order/attempt, provider acceptance, customer selection and
bilateral reread. Its `afterAll` deletes recorded fixture rows and disconnects
Prisma.

Proposed NPB-RD fixture (not created): unique run ID; four synthetic accounts;
one local eligible provider/package plus unrelated provider; one fixed-time
order/accepted attempt; a persistent test-only DB marker; all IDs recorded
before mutation; verified private Redis interruption only after preflight;
then selection, bilateral rereads, SQL state/count assertions, row cleanup and
named project/network/volume teardown. Proposed teardown owner is the
APIShield runtime executor; ReleaseGuard must independently verify the named
project/network/volumes/loopback bindings before completion.

The existing harness does not prove private Redis identity, runtime/project
teardown, network isolation or volume disposal. `DPF-FIXTURE-001` remains
**BLOCKED** until an authorized executor owns those actions.

## Other DPF evidence: exact request, no inferred PASS

| ID | Concrete disposable proposal / required evidence | State |
| --- | --- | --- |
| `DPF-TARGET-001` | name new `neighborly_npb_rd_<run-id>` project with separate API/Postgres/Redis/storage identities and loopback URL | BLOCKED; development compose is not a disposable target |
| `DPF-DB-001` | name `cycle_npb_rd_<run-id>`, persist test-only marker, prove no development/staging/live association | BLOCKED |
| `DPF-NET-001` | fresh named bridge plus demonstrated denial to staging/live/Stripe/mail/webhooks | BLOCKED; a new network alone is insufficient |
| `DPF-PORT-001` | owner-reserved unused loopback ports after collision check | BLOCKED; `config/ports.env` (`048229e2…67ae6`) is not a reservation |
| `DPF-SECRETS-001` | approved separate secret-source identity, without values or `.env` loading | BLOCKED |
| `DPF-AUTH-001` | fresh approval naming project, NPB-RD test, private Redis interruption and teardown | BLOCKED |

No next runtime step is ready. AA2, counsel/API approval, Stripe and shared
environments are unaffected.
