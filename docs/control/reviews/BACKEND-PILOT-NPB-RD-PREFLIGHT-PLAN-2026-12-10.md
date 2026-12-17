# Backend pilot — NPB-RD disposable preflight and next-test plan

**Status:** `BLOCKED — preflight evidence absent; no execution authorized`  
**Lane:** AB · **Specialist:** Backend Contracts / APIShield · **Skill:** `neighborly-quality` 0.1.0

## Bounded selection

The next independent non-payment booking-path check is **`NPB-RD-001` — Redis
loss between provider acceptance and fixed-time selection**. It is deliberately
outside AA2/eligibility-loss and legal-message work. It does not repeat
`BACKEND-PILOT-034` (capacity-full/free-minute selection) or
`BACKEND-PILOT-045` (Redis absent before ordinary intake).

## Required disposable preflight evidence

| ID | Required proof before any runtime/test action |
| --- | --- |
| `DPF-REV-001` | exact dirty-input/revision manifest, including schema and migration hashes |
| `DPF-TARGET-001` | new disposable project ID; named runtime/Compose-or-host project, target URL, storage and service identities |
| `DPF-DB-001` | disposable database name and test-only identity marker; proof it is not development, staging or live |
| `DPF-NET-001` | dedicated network and verified denial of staging/live/Stripe/email/webhook egress |
| `DPF-PORT-001` | owner-reserved loopback ports and collision check |
| `DPF-FIXTURE-001` | synthetic fixture manifest and named teardown owner |
| `DPF-SECRETS-001` | separate secret-source identity only; no values and no `.env` loading |
| `DPF-AUTH-001` | explicit approval for this bounded disposable runtime/test run |

None of these IDs is currently evidenced. Historic 034/045 receipts do not
identify a current disposable target; `docs/control/gateway/ENVIRONMENTS.md`
requires all of them before a runtime change or test. Therefore this plan is
not a permission to start a service, DB, Docker, runner or network probe.

## Future behavioral plan (only after every DPF item is accepted)

1. **Preflight:** record the DPF evidence, verify identity marker, endpoint and
   network ownership, loopback bindings and external-output denial.
2. **T2 — `NPB-RD-001`:** with synthetic eligible customer/provider, accept an
   offer, stop only the verified private Redis instance, select a free
   fixed-time offer, then verify real HTTP, PostgreSQL/SQL and normal customer/
   provider rereads: `200`, one durable selection/job/audit, order `contracted`
   and accepted attempt `matched`; no capacity conflict, duplicate booking,
   payment or external delivery.
3. **T4 — `NPB-RD-SEC-001`:** an unrelated customer/provider cannot select or
   read that order; state counts remain unchanged.
4. **T5 — `NPB-RD-REL-001`:** use a separately approved runner, workload and
   resource/latency budget; otherwise record `BLOCKED`, never PASS.
5. **T1:** add or retain only the targeted state-transition regression proven
   by T2. **T3:** separate frontend task and `BLOCKED` here.

AA2, its API-contract decision and counsel review remain held and unrelated.
No source change, test, service, Docker, DB, network, Stripe, real data or
secret read occurred.
