# HOME-DISCOVERY-001 — Independent Market Strategy review of VPL source record

**Reviewer:** Market Strategy, independent of Growth Operations  
**Skill applied:** `content-strategy` (source, claim, and gate discipline)  
**Review target:** `HOME-DISCOVERY-001-VPL-SOURCE-2026-12-10.md`, SHA-256 `01df426db3f525d8194acfa9e418934fdfb0357c13ceeaedb95c71242192bb14`  
**Scope:** docs-only, static review of exactly one sample record. No Board, product, code, API, contact, personal-data, insurance, AA2, runtime, or publication action.

## Verdict: ACCEPTED_STATIC

The record is a sufficient fail-closed source-metadata handoff. This vote accepts neither a display card nor republication, freshness, or operational activation.

## Independent checks — 2026-12-10

| Check | Result |
|---|---|
| Official-source boundary | The cited VPL calendar, VPL *WHAT'S ON* PDF, and VPL Copyright Policy are all direct `vaughanpl.info` URLs and returned HTTP `200` in this review. No City of Vaughan source was accessed or retried. |
| Candidate fact | The calendar HTML identifies Pierre Berton Resource Library and lists `Study Hall` in “Ongoing Programs” for **December 3–17, 2026**. This supports existence/date/branch only. |
| One-card field discipline | The one candidate records cost and registration as **UNKNOWN**; time and neighbourhood remain **UNKNOWN** (only a date range and branch are evidenced); checked date is **2026-12-10**; cancellation/freshness and republication status remain **UNKNOWN / BLOCKED**; and the maintenance owner is explicitly proposed, not assigned. |
| No overclaim | The publication-level “free unless otherwise noted” wording is not treated as the candidate’s price. Neither calendar reachability nor PDF `Last-Modified` headers establish event freshness, cancellation, registration, display eligibility, or a republication permission. No rights conclusion is made. |
| Gates and outcome | The record keeps the candidate **BLOCKED / not eligible** and prohibits a card, feed, preview, tracking, or publication. It does not claim product or release acceptance. |

## Verification evidence and limits

- Calendar: <https://www.vaughanpl.info/events_calendars/calendar_printable/library/7/2026/december> — retrieved 2026-12-10; HTTP `200`; no `Last-Modified` header observed in this review.
- Publication condition: <https://www.vaughanpl.info/files/Whats_On_May-June_2026.pdf#page=22> — retrieved 2026-12-10; HTTP `200`; header `Last-Modified: 2026-05-11`; publication-level evidence only.
- Copyright-policy context: <https://www.vaughanpl.info/files/services/CopyrightPolicy.pdf#page=1> — retrieved 2026-12-10; HTTP `200`; header `Last-Modified: 2025-12-02`; no affirmative republication permission is asserted.

**Actual verification:** SHA-256 integrity check: 1; direct public read-only HTTP checks: 3; product/runtime/widget tests: **0**. No API, account, contact, personal data, or access-control bypass was used.

## Handoff

**Exact next owner:** Growth Operations — obtain an approved source-specific rights basis, an assigned maintenance owner/cadence, and source-backed cost, registration, time/neighbourhood, and cancellation/freshness metadata before asking for any new review. Until then, retain this sample as **BLOCKED**; Market Strategy has no experiment/preview action to perform.
