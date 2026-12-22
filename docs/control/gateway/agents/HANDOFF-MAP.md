# Handoff map: who needs whom

2026-12-06. Operational routing companion to the approved
[Operating Structure](OPERATING-STRUCTURE.md), not a new org chart or a new
permission grant. Nine seats, four circles. Canonical role cards remain
skills and procedures, not independently running employees.

## Required roles and on-demand support

| Circle | Accountable seat | Use when | Default handoff and evidence |
| --- | --- | --- | --- |
| Product & Coordination | Company Orchestrator | Any new goal; owns intake and routing, not technical acceptance. | Bounded task brief to the owning seat; named reviewer and approval boundaries in BOARD. |
| Product & Coordination | Product & UX | User journey, customer problem or changed experience; use UX Handoff Reviewer and customer-research on demand. | Flow and acceptance examples to Engineering; risks and open decisions back to Amir. |
| Engineering | APIShield | Backend/data/API behavior; produces ownership, persistence and authorization contracts. | API contract and synthetic evidence to MobileGate and a separate QA reviewer; cannot approve own work. |
| Engineering | MobileGate | Flutter, device evidence or a UX change; use DashboardProbe for browser/admin and Cline only if live capability and exact authority are verified. | Fresh platform-specific and negative-case evidence to QA Acceptance; backend contract gaps back to APIShield. |
| Quality & Operations | QA Acceptance | Every acceptance decision; use Code Quality, authorization, performance or shared trust/safety specialists when relevant and independently assigned. | PASS/FAIL/BLOCKED per applicable gate and exact revision; failed checks back to executor, not a silent pass. |
| Quality & Operations | ReleaseGuard | Build, environment, rollback and release readiness. | Environment identity, rollback and provenance to QA and Amir; no release without applicable owner approval. |
| Quality & Operations | Tooling R&D | A demonstrated gap in skills/MCP/plugins; use Integration & Skill Routing and PluginCatalog. | Compared options, permissions and rollback to affected owner, independent reviewer and Amir for decisions outside existing scope; no auto-install. |
| Growth & Market | Market Strategy | Segmentation, competitors, positioning or experiment design. | Market evidence, hypothesis and success threshold to Product & UX or Growth Operations; no external action. |
| Growth & Market | Growth Operations | Approved supply, content, lifecycle or launch experiments. | Measured outcomes and risk signals back to Market Strategy and Product. External outreach/launch remains approval-gated. |

### On-demand specialist extensions (no new seat)
- **Ontario Legal & Compliance** ([`.agents/ontario-legal-compliance.md`](../../../../.agents/ontario-legal-compliance.md)): Read-only Ontario policy/disclosure mapping (About Us, FAQ, Privacy, Customer/Business Terms, and offer/cancel/refund/fee/settlement table). Reuses `casl-compliance`, `trust-safety-verification`, and `red-team-review`. Requires peer review (`Product & UX` / `APIShield` / `QA Acceptance`) and licensed Ontario counsel review before release; separate review for other provinces/countries. No hiring or external contact.

## Default paths through the circles

- **Product change:** Product & UX defines the flow and acceptance examples;
  Company Orchestrator names one owner and actual executor; APIShield and
  MobileGate align on the interface when both are needed; QA Acceptance
  routes independent review; ReleaseGuard checks release readiness; Amir
  approves release separately where required. Failed/rejected work goes
  directly back to the accountable owner, with evidence.
- **Growth experiment:** Market Strategy defines the hypothesis and metric;
  Growth Operations delivers within the approved scope and returns measured
  results to Market Strategy and Product & UX. ReleaseGuard and QA
  Acceptance join when there is software/release risk. No automatic outreach
  or publication.
- **Tooling change:** affected seat states the gap; Tooling R&D tests a narrow
  alternative in approved isolation; the affected seat and an independent
  reviewer assess impact; ReleaseGuard reviews deployment risk. No new
  privilege, installation or spend is inferred.

## Documentation-only journey routes

The following routes apply the Operating Structure's cross-circle model. They
retain the same four circles and nine seats. Each task has one accountable
existing seat; actual personnel, operator and backup are **UNASSIGNED**.

| Task | Accountable seat | Handoff route | Explicit limit |
| --- | --- | --- | --- |
| Booking-to-Support (pilot) | APIShield | Product & UX supplies order-linked intake/state criteria; APIShield supplies only a separately scoped contract; QA Acceptance independently reviews evidence; ReleaseGuard records approved provenance/recovery evidence; Company Orchestrator retains the receipt. | First end-to-end exercise is **NOT RUN**; no payment, runtime, support activation, or release. |
| CRM | APIShield | Product & UX supplies access-flow criteria; Growth Operations supplies approved lifecycle/process evidence; QA Acceptance independently checks access/privacy evidence. | Eligible business owners, solo sellers, and authorized business staff/members only; separate from Booking. Stripe and carrier tracking are later work. |
| Social | Product & UX | Market Strategy supplies evidence; Growth Operations operates only approved content/lifecycle work; Engineering participates only when separately scoped; QA Acceptance independently reviews acceptance evidence. | No launch, publication, outreach, or product-runtime authority. |

### Support, incident, and trust handoffs

- **Support:** Product & UX maintains the order-linked support template and
  triage/escalation states. Escalation goes to the accountable task seat and
  independent QA; it is not remediation or external communication authority.
- **Incident:** ReleaseGuard coordinates the approved incident/evidence
  record; APIShield or MobileGate remediates its scoped defect; Company
  Orchestrator coordinates approved communication; ReleaseGuard documents any
  rollback exercise. These are separate handoffs, and a rollback exercise is
  not a runtime request.
- **Trust, safety, and privacy:** QA Acceptance routes independent QA and
  requires counsel approval where policy, privacy, legal, or regulated
  questions arise. Intake does not authorize a safety decision, disclosure,
  suspension, or legal conclusion.

For the proposed first Booking-to-Support exercise, record only the proposed
metrics (order-linked case identifier, intake-to-triage time, escalation
reason/category, seat acknowledgement, and evidence completeness) and the
above escalation route. It remains **NOT RUN** and is neither a test command
nor an operational staffing request.

Role-guidance annotations are intentionally minimal: use the order-linked
support template for the pilot; include a TalkBack/VoiceOver checklist in a
MobileGate accessibility handoff; and have ReleaseGuard capture a
contemporaneous environment/DB marker plus sanitized pre-teardown evidence
before any separately approved teardown. None authorizes a new environment,
secrets access, teardown, or third-party import.

Legacy hierarchy wording in historical material is historical context only;
this companion preserves the four peer circles.

## Evidence before assigning, accepting or escalating

Use the [context pack](../memory/CONTEXT-PACK.md): one owner, one verified
executor, a different reviewer, exact revision, environment, artifacts and
stop conditions. Verify the role/skill on the actual executor for the task;
mark unsupported execution BLOCKED or UNKNOWN. Keep a named QA reviewer
outside the implementation for authentication, CRM access, location and
payments, and involve shared [Trust & Safety](../../../../.agents/skills/trust-safety-verification/SKILL.md)
where needed. The reviewer must link observed evidence and report FAIL or
BLOCKED if a required check is missing. This is a handoff rule, not
automated enforcement or a technical bypass.

For the current offer-selection slice: start with Product & UX for the
accepted user impact, MobileGate for the UI, APIShield for contract and
persistence review when in scope, and independent QA for the verdict.
ReleaseGuard is needed before any runtime or release action requiring it.
Growth is not on the engineering acceptance path. The
[bounded widget result](../../reviews/APP-ORDERS-REFRESH-2026-12-06.md)
does not establish device or app/backend end-to-end acceptance.

## Tooling alternatives reviewed, not adopted

GitHub metadata checked 2026-12-06: all three MIT, rounded stars at review.
- [gstack](https://github.com/garrytan/gstack), about 143k: existing
  installation includes relevant selective review/QA procedures. Reuse the
  applicable skill; don't import a second set of roles.
- [OpenAI Agents SDK](https://github.com/openai/openai-agents-python), about
  31k: useful handoffs and tracing for a new custom integration, but it would
  add a Python orchestration component and would not validate the existing IDE
  route by itself. Defer until repeated delivery/trace gaps are measured.
- [LangGraph](https://github.com/langchain-ai/langgraph), about 46k:
  graph-based orchestration and persistent workflow state may help if genuine
  checkpoint/resume needs emerge. Defer a second state store/routing layer;
  Board and task receipts already own these functions for the current pilot.
