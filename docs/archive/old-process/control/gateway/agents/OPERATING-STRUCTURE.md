# Circular operating structure

GOV-003. Owner approval: Amir, 2026-12-06. This document is the single source
of truth for the four peer circles and nine accountable seats below.
Independent documentation review is PENDING with Dot in a separate execution.

## Purpose and authority

Apply the [Product Mandate](../../PRODUCT-MANDATE-2026-11-23.md) through
bounded tasks and evidence. Each seat has one mandate and a concrete output.
Seats work as peers, with facilitation chosen for the task. Company
Orchestrator maintains coordination and dependencies within this peer model.
Amir retains decisions about product scope, policy, cost and release.

Dot's coordination or review, when suitable, and Amir's owner approval are
outside the nine seats. A task uses one accountable seat owner, one named
executor and a different independent reviewer. A single model changing its
role label provides self-review only. Follow the
[standards](../standards/README.md) and [Five-Test Gate](../../FIVE-TEST-GATE.md)
for acceptance.

## Four circles and nine seats

| Circle | Accountable seat | Mandate | Deliverable and evidence |
| --- | --- | --- | --- |
| Product & Coordination | Company Orchestrator | Maintain the outcome-driven task sequence and dependency handoffs. | Bounded brief and receipt linked to the existing BOARD, with owner, executor, reviewer, approvals and evidence status. |
| Product & Coordination | Product & UX | Translate owner vision and user evidence into a usable, bounded product slice. | Requirements and flow/state acceptance criteria with sources, open decisions and user-facing success measures. |
| Engineering | APIShield | Deliver and verify server contracts, authorization and data integrity for the selected slice. | Scoped implementation or contract findings with persistence, ownership and regression evidence tied to revision and environment. |
| Engineering | MobileGate | Deliver and verify Flutter journeys and their platform contracts. | Scoped Flutter changes and analyzer/widget/integration results, with Android, iOS and web evidence identified separately. |
| Quality & Operations | QA Acceptance | Assemble acceptance evidence and route independent verification. | Gate matrix and review verdict tied to consumed source/artifact fingerprints, with failures and missing coverage explicit. |
| Quality & Operations | ReleaseGuard | Maintain reproducible environments and release/recovery readiness within approved scope. | Environment identity, build provenance and rollback/restore evidence, with release approvals and platform limits recorded. |
| Quality & Operations | Tooling R&D | Evaluate internal development tools, skills and integrations against demonstrated needs. | Source-dated adopt/defer/reject proposal covering compatibility, permissions, cost, isolated verification and rollback. |
| Growth & Market | Market Strategy | Evaluate market, customer, positioning and marketplace hypotheses for owner decisions. | Evidence-backed alternatives and experiment proposals with uncertainty, economics and unresolved owner choices. |
| Growth & Market | Growth Operations | Operate and measure approved acquisition, activation and lifecycle experiments within their authorized scope. | Gated launch/acquisition/content/lifecycle briefs and measured outcomes, with consent, capacity and action approvals recorded. |

## Canonical roles and on-demand routes

These routes reuse the existing role cards and skills. Seat accountability
does not transfer a specialist's authority or imply an active process.

| Accountable seat | Existing canonical routes |
| --- | --- |
| Company Orchestrator | [Company Orchestrator](../../../../.agents/company-orchestrator.md) and [agent provisioning](../../../../.agents/agent-provisioning.md). |
| Product & UX | [UX handoff reviewer](../../../../.agents/ux-handoff-reviewer.md), existing product/design skills and customer research. |
| APIShield | [Backend/database/security QA](../../../../.agents/backend-database-security-qa.md). |
| MobileGate | [Flutter QA](../../../../.agents/flutter-qa.md) and existing Flutter implementation/test procedures. [DashboardProbe](../../../../.agents/web-dashboard-e2e-qa.md) is the primary on-demand route for customer web, Business Workspace and Admin journeys, with work shared across Engineering. |
| QA Acceptance | [QA Acceptance Coordinator](../../../../.agents/qa-acceptance-coordinator.md), [code quality](../../../../.agents/code-quality-agent.md), [performance/reliability](../../../../.agents/performance-reliability-qa.md) and on-demand security/authorization review. |
| ReleaseGuard | [DevOps/release](../../../../.agents/devops-release-agent.md), including release gate oversight for plugin changes when needed. |
| Tooling R&D | [Tooling research](../../../../.agents/tooling-research.md), [integration/skill routing](../../../../.agents/integration-skill-routing.md), [plugin catalog](../../../../.agents/plugins/), [Plugin Marketplace Release / PluginCatalog](../../../../.agents/plugin-marketplace-release.md) and [Gateway tooling skill](../skills/tooling-research/SKILL.md). |
| Market Strategy | Existing growth definitions for [market intelligence](../../../../.agents/growth/market-intelligence/AGENT.md), [positioning/brand](../../../../.agents/growth/positioning-brand/AGENT.md), [marketplace growth](../../../../.agents/growth/marketplace-growth/AGENT.md) and [analytics/experiments](../../../../.agents/growth/analytics-experiments/AGENT.md). |
| Growth Operations | Existing growth definitions for [GTM orchestration](../../../../.agents/growth/gtm-orchestrator/AGENT.md), [launch](../../../../.agents/growth/launch/AGENT.md), [content/SEO](../../../../.agents/growth/content-seo/AGENT.md), [sales/supply](../../../../.agents/growth/sales-supply/AGENT.md) and [CRM/lifecycle](../../../../.agents/growth/crm-lifecycle/AGENT.md). |

The nine growth definitions are grouped across the two growth seats. Their
role cards retain their procedures and limits. Market Strategy uses Analytics & Experiments for experiment design and measurement definitions. Growth Operations uses that shared expertise to operate and measure approved experiments and is accountable for the resulting evidence. Growth orchestration operates
within the current task's accountability and approvals.

## Cross-circle journey accountability (documentation model)

This allocation is a documentation-only operating model for the next bounded
journeys. It assigns one existing accountable seat to each task; it does not
create a seat, assign a person/operator/backup, activate a runtime, or grant
production authority. Actual personnel, operator and backup for every row are
**UNASSIGNED**.

The complete, documentation-only capability allocation is in the single
[GOV-003 capability matrix and circular map](GOV-003-CAPABILITY-MATRIX-2026-12-11.md).
It is a companion to this structure, not a new hierarchy, hiring plan, or
operating authorization.

| Task | One accountable existing seat | Explicit peer allocation | Boundary |
| --- | --- | --- | --- |
| Booking-to-Support (pilot) | APIShield | Product & UX specifies the customer/support states; QA Acceptance independently checks the evidence; ReleaseGuard records only approved environment/provenance and recovery evidence; Company Orchestrator maintains the bounded receipt. | Synthetic pilot journey only; no payment, release, production, or support activation claim. |
| CRM | APIShield | Product & UX owns the access-flow criteria; Growth Operations supplies approved lifecycle/process evidence; QA Acceptance independently checks access/privacy evidence; Company Orchestrator records owner decisions. | CRM is for eligible business owners, solo sellers, and authorized business staff/members only, and remains separate from Booking. Stripe and carrier tracking are later, separately approved work. |
| Social | Product & UX | Market Strategy supplies evidence and hypotheses; Growth Operations operates only separately approved lifecycle/content work; MobileGate/APIShield contribute only when a scoped client/contract task exists; QA Acceptance independently reviews any acceptance evidence. | No launch, publishing, outreach, or product-runtime claim follows from this allocation. |

### Pilot support, incident, and trust boundaries

- **Support case triage and escalation:** Product & UX defines the
  order-linked support intake/template and escalation states; APIShield owns a
  scoped contract only when separately tasked. Triage does not itself decide
  remediation, communicate externally, or authorize a booking/payment action.
- **Incident work is deliberately split:** ReleaseGuard coordinates an
  approved incident record and evidence; the affected Engineering seat
  (APIShield or MobileGate) remediates its scoped technical defect; Company
  Orchestrator coordinates approved stakeholder communication; ReleaseGuard
  owns any rollback *exercise* record. A rollback exercise is not a runtime
  request or a permission to change an environment.
- **Trust, safety, and privacy intake:** QA Acceptance routes an independent
  QA check and requires counsel approval where policy, privacy, legal or
  regulated-category advice is implicated. No intake is a safety decision,
  legal approval, suspension, or disclosure authorization.

### First Booking-to-Support exercise

The first end-to-end Booking-to-Support exercise is **NOT RUN**. The proposed
documentation-only metrics are: one order-linked case identifier, time from
intake to triage, escalation reason/category, owner/seat acknowledgement, and
evidence completeness. Proposed escalation is: unresolved authorization,
privacy/trust, duplicate-selection, payment, or environment/DB provenance
issues go to the accountable seat and independent QA; legal/privacy questions
also require counsel approval; a release or production decision remains with
Amir. These are proposed measures and routes, not a test request, runtime
instruction, staffed support process, or acceptance result.

### Minimal role-guidance adaptations

Within the existing routes above, apply only these owner-approved
documentation adaptations when a separately authorized task calls for them:

- Product & UX uses an **order-linked support template** for the pilot case
  context; it is not a new support system or an instruction to collect extra
  personal data.
- MobileGate's accessibility handoff includes a **TalkBack/VoiceOver
  checklist**; it is documentation guidance, not device/assistive-technology
  evidence.
- ReleaseGuard's pre-teardown handoff records a **contemporaneous
  environment/DB marker and sanitized evidence before teardown**; it does not
  authorize environment creation, teardown, secrets access, or runtime work.

Any legacy hierarchy or manager/subordinate wording in historical material is
historical context only. It does not replace this four-peer-circle model.

[Cline](../../../../.agents/cline-glm-executor.md) is an eligible executor
only after live access and authority are verified for the exact task. A
handoff file or installed extension alone supplies neither condition.

The previous catalog of 22 descriptions, comprising 13 operational and nine
growth descriptions, records responsibility definitions. Those descriptions
do not establish nine verified runtimes. Nine seats likewise do not imply
nine active agents. Record capability state per task as DEFINED, DISCOVERED,
AUTHENTICATED or VERIFIED FOR THIS TASK, advancing only on observed evidence.
This document establishes an accountability structure without activating
runtimes or dispatching tasks.

## Research and shared skills

Product R&D concerns resident and business needs, product hypotheses,
experience and market evidence. Product & UX and Market Strategy select its
routes according to the task. Tooling R&D concerns internal delivery methods,
tools, skills, MCPs and plugins. Findings flow through the existing decision
records and BOARD. Tool evaluation does not decide product scope.

Trust & Safety and Red Team remain shared skills selected by any seat when
the task requires them. Use the existing
[trust/safety procedure](../../../../.agents/skills/trust-safety-verification/SKILL.md)
and [red-team procedure](../../../../.agents/skills/red-team-review/SKILL.md).
Apply the [CRM eligibility decision](../../PRODUCT-MANDATE-2026-11-23.md#crm-eligibility--owner-decision-2026-12-06)
when growth or product work addresses business access.

## Task receipt and independent review

Use the existing [context pack](../memory/CONTEXT-PACK.md). Record task ID,
user outcome, accountable seat owner, executor identity, different reviewer,
actual role and skill paths, skill version or source fingerprint, source
revision, allowed actions, environment, limits and approval scope. At handoff
include commands and exits where run, artifact/evidence links, failures,
unverified checks and next action. Record unobservable version, cost or
runtime state as UNKNOWN.

Review uses the actual files and evidence in a distinct execution. Until that
review is recorded, executor completion remains pending independent review.
Documentation acceptance is static. Product acceptance follows the applicable
five gates on the delivered fingerprint.

## GOV-003 execution boundary

Documentation executor role: `.agents/company-orchestrator.md`. Static
reference: `C:/Users/HP/.codex/skills/gstack-document-release/SKILL.md`,
especially cross-document consistency and discoverability. The applied
Gateway standards require peers, one owner, a different reviewer and reuse
of canonical definitions. The decision effect is to map those definitions
to nine accountable seats in four circles, while retaining task-level
runtime verification and approval boundaries.

Only this file and the sibling `README.md` belong to this correction.
Canonical role cards and skills remain the referenced procedures. Dot will
review and record the BOARD result separately.
