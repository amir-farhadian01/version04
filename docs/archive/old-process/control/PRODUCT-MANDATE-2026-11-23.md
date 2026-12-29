# Product mandate and execution coverage — 2026-11-23

Owner: Amir. Operational coordinator: Codex. This is the canonical product
vision and control map. Code and current evidence outrank historical reports.

---

## A. Owner-confirmed vision and requirements

### Product purpose

A local social platform and business-operations environment.

People must be able to:
- Consume content passively or publish their own (text, photos, video,
  comments and social interactions).
- See news, events, concerts, sports and trends relevant to their city and
  neighbourhood.
- Find, compare and choose the right provider of a product or service.
- Get the information needed to select, request, book or buy — with as little
  forced contact or conversation as possible.

Businesses — from a solo freelancer to a large operation — must be able to:
- Offer services, sell products, or combine both.
- Publish and promote business content.
- Manage customer relationships (CRM).
- Handle requests, quotes, orders, bookings and related operations as
  appropriate for their business type.
- Receive payment at the right stage.
- Access useful reports and analytics about their own business.

Owner examples (illustrative, not exhaustive): hairdresser, ceramic tiler,
auto repair shop that also sells parts, parts-only retailer, snow removal,
local discovery and comparison. These examples must not constrain the
architecture to a single trade. Regulated categories such as insurance
require separate specialist review.

### AI and integration path

From the start, the design must account for API/SDK/connector paths for
various AI assistants — not just an in-app chatbot. Full connector
implementation is not required in the first release. AI access to operations
must be scoped, consented and audit-ready.

### Core focus

Smooth experience, local connection, trust, social value and real business
results. The product is NOT only: a service finder, a news reader, a store,
a deals/coupon app, or a copy of Instagram/X. Competitor comparisons are
research or explanation tools, not the product definition. Groupon,
deals and group buying are NOT owner-confirmed pillars.

### Confirmed constraints

- version04 is the main project.
- Existing code and infrastructure is the foundation; rewrite from zero is
  prohibited unless a compelling reason is documented and approved.
- Android and iOS are both targets.
- English and French are required.
- PostgreSQL and the existing Docker/WSL local infrastructure must be used
  and evaluated.
- Budget is limited.

---

### CRM eligibility — owner decision, 2026-12-06

CRM access is limited to people who add their own business account, solo
sellers of their own products or services, and authorized staff or members
of another business. An ordinary user without a qualifying business role
has no CRM access. Staff and member permissions are restricted to their
authorized role within that business.

This decision supersedes the earlier interpretation of personal CRM for
every user. The exact account, membership and workspace model remains open.
Current release scope is governed by Section C.

Documentation execution and pending review are recorded in the
[CRM pilot](gateway/CRM-PILOT-2026-12-06.md).

---

## B. Proposals and open decisions (NOT to treat as confirmed)

The following items have been proposed or discussed but are NOT owner-decided:
- Final product name.
- Launch geography and starting category.
- Exact personal/business account model, membership and workspace design.
- Feature scheduling and revenue model.
- LocalPulse, Vaughan × cleaning, one-account-business-upgrade are proposals,
  not owner decisions.

Research and drafts do not authorize launch, contact, payment, publishing,
or provider activation. Product research must genuinely evaluate competitor
strengths and weaknesses and make evidence-based recommendations — not declare
a historical comparison as final.

---

## C. Current release scope

Prove the existing customer → provider offer-selection journey, its
authorization/persistence boundaries, Flutter parity/build evidence, and
trustworthy failure states. This is NOT a whole-product or launch-ready
assertion.

Owner decision, 2026-12-07 (pilot): when capacity is full for a selected
fixed-time quote, do not book it. Keep the order and offers open so the
customer can choose another option. See [034](reviews/BACKEND-PILOT-034-2026-12-07.md)
for implementation scope and outstanding verification.

Vision, release scope, implementation status and test evidence are four
separate things. Do not delete long-term goals because the first release is
small. Do not present future capabilities as already existing.

---

## D. Implementation and verification status

### Team coverage and runtime truth

| Responsibility | Existing owner / skill | Runtime | Current deliverable / boundary |
| --- | --- | --- | --- |
| Delivery/backlog | Company Orchestrator | Codex active | BOARD and bounded checkpoints; no parallel control system |
| Product/research | existing growth skills | ON DEMAND | internal evidence only; no outreach/selection |
| Backend/data/auth | APIShield + neighborly-quality | Codex active | P1 PostgreSQL-backed selection regression; disposable synthetic DB only |
| Web/admin journey | DashboardProbe | ON DEMAND | actual browser proof when a scoped web slice is selected |
| Flutter/platform | MobileGate | Codex active | suite evidence; Android cache blocker; device/iOS separate |
| Quality/release | QA coordinator + ReleaseGuard | Codex active | PASS/FAIL/BLOCKED evidence; no commit/push/deploy |
| Security/abuse, media, geo, connectors, analytics, SRE, sales/content/legal | existing roles/skills where present | DEFINED / ON DEMAND | require a concrete task and applicable approval |
| Cline / external executor | role cards only | UNKNOWN | no current authenticated/active executor evidence; do not treat cards as agents |

Responsibility areas (not claims of 50 active agents):
management/product, research, design, web/Flutter/backend/admin development,
database, security and testing, DevOps and capacity/monitoring, dependency
management, analytics and Metabase, sales, advertising, content,
local news/events/sports, personalization, moderation, trust, policies
and support.

### Skill-readiness acceptance criterion

Before a release checkpoint can describe the AI delivery team as operationally
ready, it must record all of: (1) a task-to-existing-skill mapping, (2) valid
SKILL.md frontmatter, (3) discovery evidence for the actual Codex
session/plugin catalog, and (4) three representative non-destructive skill uses
spanning development, QA and research/growth. A file on disk is not enough;
report **file present**, **runtime catalog visible**, and **selected/read
successfully** separately. If the catalog cannot be observed, use UNKNOWN;
do not infer installation, authentication, MCP access or reload requirements.

Current readiness evidence (2026-11-23): 27 canonical
.agents/skills/*/SKILL.md files have a closing YAML fence plus required

name and description; no content correction was warranted. This session's
actual catalog exposed skill-creator, neighborly-quality, and
neighborly-growth; all three were selected/read non-destructively. The
research route additionally loaded
.agents/skills/market-research/SKILL.md. Development skill selection
validated the existing skill contract without creating a skill; QA selection
supplied the test/evidence procedure; growth selection routed to the canonical
research procedure. Runtime visibility and successful read do not prove MCP
installation, external connection, or another session's reload state. No
reload is indicated by current evidence, so no UI action is prescribed.

### Requirements coverage

| Owner requirement | Reference / owner | Evidence state | Gap / next decision |
| --- | --- | --- | --- |
| Local social + discovery | ROADMAP; Product/UX | PARTIAL / historical implementation claims | validate actual resident journeys when P1 flow is stable |
| Customer-to-provider request | `routes/orders.ts`; APIShield | bounded API/browser history; mock-router regression PASS | durable PostgreSQL selection persistence regression is active |
| Product AND service sales (combined) | architecture/ROADMAP | PARTIAL | no broad role-model decision implied |
| Business workspace distinct from platform admin | architecture/route guards; DashboardProbe/APIShield | PARTIAL | no broad role-model decision implied |
| EN/FR and Flutter | Flutter/MobileGate | bounded order UI; French AI draft | Android build cache blocker; device/iOS NOT RUN |
| Trust/security/data protection | APIShield/ReleaseGuard | local guards and scoped tests only | no release/security certification |
| Local news/events/sports/personalization | ROADMAP | PARTIAL / historical claims | concrete journey evidence needed |
| AI connector path (scoped, consented, auditable) | architecture | DESIGN ONLY | implementation not required for first release |
| CRM for businesses | ROADMAP | PARTIAL / historical claims | validate when business workspace is scoped |
| Market/category/brand/monetization | growth briefs | RESEARCH REQUIRED | Amir decision only after evidence and review |

### Active next checkpoint

CYCLE-10-2026-11-23: the current dirty Flutter order slice passed its focused
widget checks (owner pending guard, 403 concealment and French UI labels),
`flutter analyze --no-pub` with zero issues, and `flutter build web --no-pub`
with exit 0. Browser/API replay remains historical because Cycle 7 did not
record source hashes; it is not claimed fresh for this fingerprint. The next
product-facing evidence is native-device validation only if a device/emulator
becomes available. Android tooling is not present in this environment, so no
native replay is currently authorized or runnable. The P0 local
credential-process risk received a bounded child-process stop, but durable
disablement and credential rotation remain blocked on the active IDE
configuration and database-owner path. See
reviews/CYCLE-10-2026-11-23.md.

LOCAL CHANGES ONLY — NOT COMMITTED / NOT PUSHED.
