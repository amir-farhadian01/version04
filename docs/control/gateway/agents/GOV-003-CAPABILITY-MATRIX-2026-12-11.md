# GOV-003 capability matrix and circular map

**Receipt:** owner-approved documentation extension, Amir, 2026-12-11 15:54
Toronto. **Scope:** maps capabilities to the approved four peer circles and
nine standing seats; it does not staff them, activate operations, approve a
payment/legal/release action, or add a seat. The canonical structure is
[Operating Structure](OPERATING-STRUCTURE.md).

## Reading rules

- Every **operator/person/backup is UNASSIGNED**. A seat is accountability,
  not a person, team, vendor, permission, or staffed function.
- Every capability below is **DEFINED / NOT RUN** unless a later task records
  separate observed evidence. “Pilot” is a planning milestone, never a claim
  that it is live; “Later” requires a separately approved task.
- The reviewer is distinct from the accountable seat and reviews exact task
  artifacts; it does not confer production, counsel, payment, or operational
  authority. Counsel approval remains required where noted.
- An on-demand specialty route is a reusable procedure under an existing
  seat/circle, **not a hire or tenth seat**. No capability implies Stripe,
  carrier tracking, public contact, runtime access, or automatic action.

## Circular map

```mermaid
flowchart TB
  PC[Product & Coordination\nCompany Orchestrator · Product & UX]
  EN[Engineering\nAPIShield · MobileGate]
  QO[Quality & Operations\nQA Acceptance · ReleaseGuard · Tooling R&D]
  GM[Growth & Market\nMarket Strategy · Growth Operations]
  PC -->|bounded journey & handoff| EN
  EN -->|artifact / contract evidence| QO
  QO -->|independent verdict / provenance| PC
  GM -->|market, supply & lifecycle evidence| PC
  GM -->|approved hypotheses only| EN
  QO -->|risk / recovery evidence| GM
```

**Phone route:** Product & Coordination defines the bounded outcome →
Engineering owns the scoped product/contract work → Quality & Operations
checks independent evidence and recovery boundaries → Product & Coordination
keeps the receipt. Growth & Market supplies approved market/supply/lifecycle
evidence and never auto-launches. All arrows are documentation handoffs, not
operational integrations.

## Capability matrix

In each row, **Allocation** is “contributors / on-demand route”; **Evidence**
is the measurable acceptance artifact required in a future approved task.
All row operators and backups are **UNASSIGNED**; all row work is **NOT RUN**.

| Capability | Accountable existing seat | Allocation / on-demand route | Independent reviewer | Measurable acceptance evidence | Status | Milestone |
| --- | --- | --- | --- | --- | --- | --- |
| Order-linked support intake | Product & UX | APIShield contract route; order-linked support template | QA Acceptance | Versioned template links one synthetic order reference, category and consent-minimal intake fields | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Support primary/backup ownership | Company Orchestrator | Product & UX; escalation handoff | QA Acceptance | Named task receipt records primary and backup **seat** routes; real people remain UNASSIGNED | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Support escalation | Product & UX | QA Acceptance; APIShield/MobileGate by defect | QA Acceptance | Escalation matrix separates product, technical, privacy/trust and payment questions with an accountable seat | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Customer updates | Product & UX | Company Orchestrator communication route; counsel if required | QA Acceptance | Approved template distinguishes status update from promise, legal advice, refund or booking action | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Booking-to-Support journey | APIShield | Product & UX; QA Acceptance; ReleaseGuard | QA Acceptance | Separate future exercise record: linked case ID, intake-to-triage time, escalation category, seat acknowledgement and evidence completeness | DEFINED; **NOT RUN**; operator/backup UNASSIGNED | Pilot |
| Observability | ReleaseGuard | APIShield; Tooling R&D for a demonstrated tooling gap | QA Acceptance | Future inventory pins signal, owner seat, retention decision and missing-coverage report | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Reliability and performance | ReleaseGuard | APIShield/MobileGate; performance/reliability QA route | QA Acceptance | Approved scenario/result record with target, observed evidence, failure boundary and revision | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| On-call routing | ReleaseGuard | Company Orchestrator; incident route | QA Acceptance | Documentation roster maps severity to a seat and escalation route; human rota remains UNASSIGNED | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Incident coordination | ReleaseGuard | Company Orchestrator; QA Acceptance | QA Acceptance | Incident record template separates coordination, evidence, decision owner and next review | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Incident remediation | APIShield | MobileGate when client-scoped; ReleaseGuard evidence route | QA Acceptance | Scoped defect handoff identifies only affected component, acceptance check and rollback boundary | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Incident communication | Company Orchestrator | Product & UX; counsel where required | QA Acceptance | Approved audience/status template and decision log; no external send implied | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Release provenance | ReleaseGuard | APIShield/MobileGate artifact inputs | QA Acceptance | Exact source/artifact fingerprint, environment identity and approval-boundary receipt | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Rollback exercise | ReleaseGuard | APIShield/MobileGate; Company Orchestrator | QA Acceptance | Pre-approved exercise plan records stop criteria, prior identity, compatibility evidence and sanitized result | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Continuity and recovery | ReleaseGuard | QA Acceptance; APIShield | QA Acceptance | Recovery-plan artifact states dependency, owner seat, recovery evidence required and unverified assumptions | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Security intake | APIShield | trust-safety-verification route; QA Acceptance | QA Acceptance | Controlled intake references permitted evidence, threat/risk classification and authorized human decision requirement | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Privacy intake | Product & UX | QA Acceptance; Ontario Legal & Compliance/counsel | QA Acceptance | Data-purpose/minimization question log and counsel-required flag; no legal conclusion | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Abuse reporting and moderation | QA Acceptance | APIShield; trust-safety-verification route; counsel as applicable | Product & UX | Reviewable report/appeal/escalation template with no automatic suspension or finding | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Retention and deletion | APIShield | Product & UX; ReleaseGuard; counsel/compliance | QA Acceptance | Approved policy-decision record maps data class, authority, retention/deletion question and evidence gap | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Counsel and compliance | Company Orchestrator | Ontario Legal & Compliance route; Product & UX/APIShield inputs | QA Acceptance | Counsel-review request/response reference and explicit non-approval until licensed counsel responds | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Provider supply | Growth Operations | Market Strategy; trust-safety-verification route | QA Acceptance | Approved supply hypothesis, consent boundary, source/date and outcome report | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Provider onboarding | Growth Operations | APIShield for separately scoped eligibility contract; trust/safety route | QA Acceptance | Controlled checklist records status/reference only, human eligibility gate and missing evidence | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Sales | Growth Operations | Market Strategy; Product & UX | QA Acceptance | Owner-approved sales experiment brief with audience, consent, metric and stop condition | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Growth and market validation | Market Strategy | Growth Operations; Product & UX | QA Acceptance | Source-dated hypothesis, metric, uncertainty and owner decision record | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Unit economics | Market Strategy | Growth Operations; Company Orchestrator for owner decisions | QA Acceptance | Assumption ledger identifies cost/revenue inputs, source, sensitivity and UNKNOWN values | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Lifecycle | Growth Operations | CRM/lifecycle route; Market Strategy | QA Acceptance | Eligible-audience, consent, trigger, metric and approval record | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Financial ownership | Company Orchestrator | Market Strategy; ReleaseGuard provenance route | QA Acceptance | Owner-decision record separates financial policy from technical evidence and names no operator | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Payments, fees and settlement | APIShield | Company Orchestrator; counsel/compliance | QA Acceptance | Future contract/policy checklist explicitly requires owner and counsel approval; no Stripe/payment activation | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Refunds and disputes | Product & UX | trust-safety route; APIShield; counsel as required | QA Acceptance | Triage template separates evidence, authorized human decision and appeal; no refund promise/action | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Operating costs | Company Orchestrator | Market Strategy; ReleaseGuard | QA Acceptance | Owner-decision ledger records cost category, source, ceiling/UNKNOWN and approval boundary | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Enterprise procurement/contracts/SLA | Company Orchestrator | Product & UX; APIShield; counsel/compliance | QA Acceptance | Procurement/contract issue list with authorized signatory and counsel-review gates; no contract approval | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Customer success | Product & UX | Growth Operations; Company Orchestrator | QA Acceptance | Success-plan template states eligible audience, outcome measure, escalation and approval boundary | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| SSO, provisioning and access lifecycle | APIShield | Product & UX; QA Acceptance | QA Acceptance | Future access contract defines eligible business-only role, lifecycle event, least-privilege check and audit requirement | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Tenant isolation | APIShield | security/authorization review route; QA Acceptance | QA Acceptance | Isolation decision record identifies data boundary, negative-case evidence required and unresolved risks | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Audit logs and reporting | ReleaseGuard | APIShield; Product & UX | QA Acceptance | Evidence plan pins event fields, access boundary, retention decision and review path | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Backup and restore | ReleaseGuard | APIShield; QA Acceptance | QA Acceptance | Future recovery evidence specifies backup identity, restore scope, compatibility and stop criteria | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Customer security/risk reviews | QA Acceptance | APIShield; ReleaseGuard; counsel/compliance as needed | Product & UX | Scoped questionnaire/evidence index separates observed facts, UNKNOWNs and approval owner | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |
| Eligible-business-only CRM | APIShield | Product & UX; Growth Operations lifecycle route | QA Acceptance | Access-flow criteria restrict CRM to eligible business owners, solo sellers and authorized business staff/members; Booking remains separate | DEFINED; NOT RUN; operator/backup UNASSIGNED | Pilot |
| Social | Product & UX | Market Strategy; Growth Operations; Engineering only when separately scoped | QA Acceptance | Evidence-backed flow/hypothesis brief states user outcome, source and launch gate | DEFINED; NOT RUN; operator/backup UNASSIGNED | Later |

## Boundaries retained from the base model

- **Booking remains separate from CRM.** CRM serves only eligible business
  owners, solo sellers and authorized business staff/members. It is not a
  Booking route or permission to expose order/customer data.
- **Stripe and carrier tracking are later work.** No row starts, configures,
  connects, tests, or approves either.
- **Accessibility and teardown evidence remain limited adaptations.**
  MobileGate uses the documentation-only TalkBack/VoiceOver checklist; before
  a separately approved teardown, ReleaseGuard records a contemporaneous
  environment/DB marker and sanitized evidence. Neither is device evidence,
  environment authority, or an instruction to access secrets.
- **Support/incident division is intentional.** Case triage/escalation,
  incident coordination, technical remediation, stakeholder communication and
  rollback exercise are separate accountable tasks. A support report or an
  incident record neither approves remediation nor authorizes communication,
  rollback, payment, disclosure or legal action.
- **Trust/safety/privacy is human- and counsel-gated.** The reusable
  trust-safety route may classify and preserve permitted evidence but cannot
  auto-approve eligibility, suspend an account, decide a refund, or issue a
  legal conclusion. Privacy, policy, regulated-category and legal questions
  require qualified counsel approval before any consequential decision.

## Static evidence boundary

This document is a governance map only. It supplies neither runtime evidence
nor a release verdict. The first Booking-to-Support end-to-end exercise, all
on-call/recovery/enterprise capabilities, payments, and legal/counsel work
remain **NOT RUN** or awaiting separately authorized evidence. Historical
hierarchy wording elsewhere is historical context and does not replace the
four peer circles.
