# HOME-DISCOVERY-001 — Independent Market Strategy review

**Reviewer:** Market Strategy (Analytics & Experiments), independent of Local Discovery & Home Growth  
**Skills applied:** `content-strategy` (claim/source discipline) and `experiment-design` (hypothesis and measurement boundaries)  
**Review scope:** static review of `HOME-DISCOVERY-001-BRIEF-2026-12-10.md` only; SHA-256 input `2ac230c41bd5f1a5627a1170d9572828316824ce3d8666668a856a037ab59a0c`. No product, Board, code, API, tracking, publication, or live-user action.

## Verdict: ACCEPTED_STATIC

The brief is fit to remain a docs-only candidate: it keeps the Vaughan area a candidate rather than a launch decision, distinguishes the guest-value **hypothesis** from inventory facts, and does not make partner, insurance, API, availability, or measurement claims. This is not acceptance of a preview, experiment, source feed, or release.

## Evidence and boundary checks

| Check | Independent result |
|---|---|
| Source currency and limits | Brief labels both source types as retrieved 2026-12-10, gives URLs, and keeps reuse rights, SLA/freshness, per-item free basis, cancellation and capacity as `RESEARCH REQUIRED`. Independent HTTP retrieval on 2026-12-10 reached Vaughan Public Libraries (`200`); both City of Vaughan URLs returned `403`, so their current event contents and any `Last-Modified` value remain **UNVERIFIED**. No source content was used to support a product claim. |
| Guest flow | Manual neighbourhood selection → verified-free card → Save → signup prompt / Not now is clear. It preserves guest browsing and says no GPS, reservation, reminder, or resubmission. |
| Content states | Empty, stale, inaccurate, cancelled and unreachable/unknown sources are each fail-closed; stale/unreachable content is not presented as eligible. |
| Accessibility and locale | Screen-reader-readable source/date text, named controls, focus order and touch target are identified; EN/fr-CA locale/date behavior is explicitly still `RESEARCH REQUIRED`, not claimed complete. |
| Claims and gates | No false partner/API/insurance/tracking claim found. Rights, maintenance ownership, privacy/consent and cost block publishing or activation; insurance/price comparison remain out of scope. |
| Measurement | Primary denominator is explicitly first-time eligible guest sessions; 7-day signup is numerator. Baseline, target, sample size, assignment, consent and retention policy remain `RESEARCH REQUIRED`, so no experiment is authorized. |

## Required handoff before any preview or experiment

1. **Growth Operations:** obtain source-specific reuse rights, a reachable/reviewable event record, freshness/cancellation SLA, and ownership/cadence; reject cards missing the stated metadata.
2. **Market Strategy:** establish baseline, eligible-session definition/exclusions, consent basis, assignment integrity and sample/duration decision rule before registering any test.
3. **Product & UX / MobileGate:** only after a separately authorized preview task, validate the stated offline UX/a11y/localization behavior. This review performed no UI or widget test.

**Actual verification:** 1 static SHA-256 integrity check; 3 read-only HTTP availability checks; **product/runtime tests: 0**.  
**Skill lesson:** a dated URL establishes provenance, not current editorial eligibility; inaccessible source content must remain fail-closed rather than being inferred as an event feed.
