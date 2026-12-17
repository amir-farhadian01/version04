# BACKEND-PILOT-043: specialist validation and execution queue

**Status: internal preparation can proceed; whole backend and launch not accepted.**
Owner requested dedicated role execution, internal marketing/sales plans,
and a test-driven backlog for executors. Product Mandate C remains narrower
than the long-term product. No send, publication, production/CRM action,
spend, new runtime framework, policy change or deployment. No frontend edits.

## Dispatch and evidence

Reused four circles / nine canonical seats, with individual task executors:
Company Orchestrator coordinated; separate APIShield, MobileGate, QA
Acceptance, ReleaseGuard, Product & UX, Tooling R&D, Market Strategy and
Growth Operations sessions were dispatched. Sales/Supply was also staffed
separately inside Growth Operations, not a new permanent seat. Execution
was bounded in parallel waves; a role is not a permanent process. The
unseeded lifecycle test was handed to a separate execution session.

Exact 034 candidate head e859e93e094a77a69ba95c912267b334c24cd63c.
The independent QA execution verified the 224-file manifest and recorded
artifact checksums for 034–042, then replayed 25 existing Vitest cases
(13 capacity, 12 submit outcome) in no-egress scratch, all passed.
The separate APIShield reviewer verified 16/16 router/auth tests (mock
Prisma) and reviewed real PostgreSQL artifacts. The 596-test full suite
was an earlier executor run; two opt-in PostgreSQL cases were skipped by
that suite. Do not add focused counts to full-suite counts.

| Gate | Bounded finding | Remaining |
| --- | --- | --- |
| T1 | Independent focused subset and executor full suite passed | Extend manifest to all loaded migration/runtime inputs for final acceptance. |
| T2 | Real fixed capacity and bounded cross-writer persistence; evidence checked by an independent peer | Actual new request through eligible provider acceptance and owner selection with bilateral reopen passed separately in 044 and independently evidence-reviewed; do not count 042 seeded setup as intake. |
| T3 | Independent MobileGate confirmed exact 039–042 visual/log evidence; built web one-owner recovery passes | Native target/device not verified; keyboard/wider view and customer-visible fields/wording below. No frontend implementation. |
| T4 | Separate APIShield scoped review and router/auth regression pass | Not full access/role/CRM, notification delivery or release-wide clearance. |
| T5 | Bounded concurrent outcomes 036/038 | ReleaseGuard independently replayed exact 034 with NATS absent: 40 warm reads at c4, no failed HTTP reads, p95 21.52 ms against <200 ms, p99 30.86 ms, one durable flexible-quote contract, and clean teardown. Larger load, Redis outage and real event delivery remain open. |

Evidence log SHA-256: independent QA result
`932ad9e183f58c39065c0c32de850813aaf70ec0da0535db56c2c5b81b89b7b3`;
APIShield result `05f687cb3730dd660c0b701c7c80574dd7196dca398cec816f1cbcbd7219e8d5`.
ReleaseGuard result `361958b6f6a8babc19604a8e86fd689d6be936acfa5ce1c2a8bb2f2c26487f49`.
See [042](BACKEND-PILOT-042-2026-12-07.md) for screenshots and SQL.
Product & UX separately confirmed missing fields/wording from the
frontend contract, not a reason to invent pricing or relax access.

## Marketing and Sales plan (draft, do not send)

- **Day 0, Market Strategy:** validate one contiguous service zone and one
  category. Vaughan × standard residential cleaning is a hypothesis, not a
  selection; compare against non-structural maintenance. Draft positioning:
  submit one scoped request, compare available provider offers, choose.
  Do not promise guaranteed availability, arrival, payment or completion.
  Draft a bilingual landing/FAQ and two organic messages for the one existing
  account. No paid spend, posting or outreach.
- **Day 1, Sales/Supply:** run the internal provider trial: service area,
  category, verified usable slots and backup → ordinary synthetic new
  request → provider inbox → accept → customer selects → both reopen and
  see the same booking. Repeat a stalled case, verify support and record
  the owner/next action. Tutorials and billing links are not approval to
  transact; no new verification or payment policy.
- **Day 2, Growth Operations and QA:** rehearse eligibility, real receipt,
  status, no-offer/full-capacity/timeout, support, and EN/FR inside the
  isolated pilot. Gate real demand on confirmed supply, support and
  approval. Draft a pause rule for no capacity, missed receipts,
  double bookings, safety issues or support outage.
- **Days 3–7, conditional only:** if separately approved and gates pass,
  use one capped opt-in cohort, bounded by verified capacity with reserve.
  Reconcile deduped eligible submitted orders → durable contracted orders
  → verified completed orders. Track P50/P90 time-to-contract, cancellation,
  capacity refusals, completion and support load. No signup-only target,
  fake baseline, automatic expansion or revenue claims.

## Owner-to-executor queue

| ID / priority | Action and owner | Pass condition / current state |
| --- | --- | --- |
| PILOT-LIFECYCLE / P0 | APIShield executor, separate QA Acceptance | Ordinary new authenticated draft → submit → correct eligible workspace gets one invitation → accepts once → customer selects → both parties reopen same persisted result. One job and audit. Show inactive/out-of-area/no eligible cases separately. **Executor pass; [044 evidence](BACKEND-PILOT-044-2026-12-07.md), independent evidence review passed.** |
| PILOT-T5 / P0 | ReleaseGuard, QA Acceptance reviews | Repeat existing declared warm 40 reads/c4, all 200 and p95 <200ms, against exact isolated candidate with NATS absent and one durable confirmation. Redis fallback, notification delivery and larger workloads are separate checks. **Bounded replay passed.** |
| PILOT-SUPPORT / P0 before real cohort | Product & UX defines expected journey; APIShield + DashboardProbe validate; ReleaseGuard locates restricted operator route | Unready/inactive provider remains ineligible; missing or stalled offer shows honest status, usable support entry and restricted case access; named owner/next action; no actual contacts. **DashboardProbe verified Contact is informational, no order-linked case routing/guaranteed named operator is evidenced. Do not use ticket route as pilot fallback before defensive permission review. APIShield read-only review confirmed ticket-level authorization/role checks must be made consistent before use.** |
| PILOT-TRUTH / P1, review before external pilot | Product & UX, then MobileGate + APIShield | 042 showed CAD 100 in offer but $0 and no provider/service after contract. Source supplies nested summary, client uses flat fields. Confirm authoritative quote vs payment/balance and map the selected provider/service without guessing. Preserve typed capacity code and localize guidance for selecting another offer. **Observed; frontend change not authorized.** |
| PILOT-SCORECARD / P1 | Market Strategy + Growth Operations, APIShield validates durable outcomes | Synthetic retry/refusal + alternate counts one eligible submission and one durable contract; completed only after terminal verified completion. Use PII-free aggregation and separate failure reasons; no market assumption or metric target reported as validated. **Draft.** |
| PILOT-HARDEN / P1/P2 before broader rollout | APIShield + ReleaseGuard | Confirm package availability/capacity policy during concurrent package changes, broader calendar/timezone and slot behavior, and post-loss retry. Existing archival and walk-in timing observations are not a confirmed narrow-034 defect; no policy or schema change now. |

Skill improvement: add a production-shaped synthetic submit fixture, verify
each ordinary handoff against durable records, and distinguish role-dispatch
receipts, actual test execution, review and release acceptance. Published
agent frameworks do not add evidence to this candidate. Keep current tools
until a measured queue/receipt gap demonstrates a need. Tooling R&D
compared [OpenAI Agents SDK JS](https://github.com/openai/openai-agents-js)
and [LangGraph JS](https://github.com/langchain-ai/langgraphjs); both
deferred because native dispatch already meets the current handoff need.
No dependency, role definition or app installation changes.


### P0 support permission boundary

APIShield delivered a distinct defensive static review. Preserve the
existing creator and expressly permitted support roles rather than widening
them to generic admin/finance or inventing recipient access. Route to
APIShield for a fail-closed permission change only when the ticket role
and status rules are confirmed; send to separate QA on the repaired
candidate. Keep the support fallback out of cohort testing until this
boundary and durable case ownership are both verified. No vulnerability
reproduction or application changes in this review.
