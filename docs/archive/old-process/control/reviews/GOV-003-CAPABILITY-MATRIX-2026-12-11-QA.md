# GOV-003 capability matrix — independent static QA

**Scope:** owner-approved documentation extension only (2026-12-11 15:54
Toronto). Reviewer: QA Acceptance, independent of the documentation executor.
This receipt reviews exact final bytes; it is not a runtime, staffing, legal,
payment, release, or capability-validation result.

## Pinned artifacts

| Artifact | SHA-256 | Static result |
| --- | --- | --- |
| `docs/control/gateway/agents/OPERATING-STRUCTURE.md` | `5d3ba5eef03400d793801281a8e7e98b3b38b9f4c466aa8216455758e0059e71` | matches requested final bytes |
| `docs/control/gateway/agents/GOV-003-CAPABILITY-MATRIX-2026-12-11.md` | `292d95d86bfab50d8ece55c40458c3e3804660b263c59a38538c72abc485785f` | matches requested final bytes |

## Static checks

- The canonical structure links one complete companion containing a Mermaid
  peer-circle map and a phone-readable text route. The base remains four peer
  circles and nine standing seats; on-demand specialties remain routes under
  those seats, not hires or additional seats.
- Every capability row identifies an accountable existing seat, contributors
  or on-demand route, a distinct reviewer, measurable future evidence, status
  and pilot/later milestone. Operators and backups are `UNASSIGNED`; work is
  `DEFINED; NOT RUN`.
- The matrix covers all requested support; observability/reliability/on-call/
  incident/provenance/rollback/continuity; security/privacy/abuse/retention/
  counsel; supply/onboarding/sales/growth/unit economics/lifecycle; financial
  ownership and payment/dispute/cost; and enterprise contract/success/access/
  isolation/audit/restore/security-review capabilities.
- Booking-to-Support remains `NOT RUN`; CRM remains eligible-business-only and
  separate from Booking; Social remains separately scoped. Stripe and carrier
  tracking remain later work. The prior support-template, TalkBack/VoiceOver,
  and environment/DB-marker plus sanitized pre-teardown adaptations remain.
- No row claims a staffed operator, operational activation, payment/legal
  approval, release authority, or a change to the unrelated NPB-RD booking
  evidence.

## Verdict and boundary

**ACCEPTED_STATIC.** Both pinned artifacts satisfy this documentary scope.
No test, build, script (including `docs:check`), runtime, network, Docker,
Git write, or review rerun was performed by this reviewer. This verdict does
not validate any capability or grant operational authority.

**Scope deviations observed:** none in the reviewed artifacts. Existing
unrelated dirty changes and the completed NPB-RD booking attempt were outside
this review.
