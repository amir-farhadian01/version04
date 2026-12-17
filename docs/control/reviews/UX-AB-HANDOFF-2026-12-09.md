# UX handoff — AB mobile and web order-to-booking slice

**2026-12-09 · Product & UX static handoff · not implementation or acceptance**

## Context pack and evidence boundary

This handoff consumes Lane AB / AB1c in
`docs/control/tasks/SPECIALIST-CYCLE-001.md` SHA-256
`ad9096f402003db22c2267b38c56d91333a2399c922a7fc296a3e00a7c5842c8`,
the AA4 concept SHA-256
`f9fd3ad68f337973e2cd11a2725db6b61d0c72fa029837f531a15e389951587f`,
and the bounded evidence receipts 039/044/045 (respectively
`8cce57b5…`, `132ecc34…`, `994bdf0b…`). AB1c independently checked an
offline, synthetic preview at 320×568, including contrast and keyboard
path; it did **not** establish a real API, native, release, legal, payment,
or accessibility acceptance. 044/045 are historical bounded backend
evidence for ordinary synthetic request → provider → selection; do not
substitute them for AA2.

AA2 is HELD: eligibility-loss behaviour, API-contract approval and Ontario
counsel review are separate gates. No customer-facing notice below decides
that policy or exposes a private eligibility reason. No payment, price,
agreement, support-case, or receipt value is invented.

## Mobile + web state handoff

| State / source of truth | EN / fr-CA presentation | Primary action | Status |
| --- | --- | --- | --- |
| Waiting — authorized current order read says matching; zero offers is not exhaustion | “We’re looking for offers. No booking yet.” / “Nous cherchons des offres. Aucune réservation pour le moment.” | Refresh status / Actualiser le statut | **Proposed**; AA4 design only. |
| No offer — authoritative exhaustion marker and no selectable offer | “The search ended without an offer. No booking was made.” / “La recherche s’est terminée sans offre. Aucune réservation n’a été faite.” | Back to orders / Retour aux commandes | **Proposed**; do not infer from an empty or stale list. |
| Capacity full — typed `CAPACITY_EXCEEDED`, then authorized re-read | “That offer is not available at that time.” / “Cette offre n’est pas disponible pour ce créneau.” | Show “Review another offer / Voir une autre offre” **only** if the re-read shows a selectable alternative; otherwise Refresh status | **Supported in bounded synthetic AB1/AB1c/039 only**; real integration not accepted. |
| Valid alternate — authorized re-read lists it | Keep refused offer unavailable; present only current selectable facts. | User deliberately selects one alternate; no automatic choice. | **Proposed integration rule**; synthetic alternate path was bounded evidence. |
| Confirmed booking / real receipt — authorized fresh read proves selected booking | “Booking confirmed” / “Réservation confirmée”; selected business/package only. | Back to orders / Retour aux commandes | **Proposed UI mapping**; not a payment, signature, completion, or formal-contract receipt. |
| Unknown / read failure / AA2 eligibility loss | Neutral, retryable unavailable result; do not state that order is open, booking failed, or why eligibility changed. | Read current authorized order/options; no automatic retry write. | **Unknown/held** pending AA2 contract, counsel and backend QA. |

## Interaction, language and accessibility constraints

- One column at 320–430 CSS px; at larger widths an adjacent summary may not
  change reading or Tab order. Keep state, next action, then offers/selected
  summary; translated or long names collapse to one column.
- Actions must have visible focus; Tab/reverse-Tab and Enter/Space equal the
  pointer path. After a refused selection, focus an actionable notice only
  when useful; announce asynchronous state once without stealing focus.
- Use actual foreground/background pairs at ≥4.5:1 for ordinary text. AB1c
  measured its synthetic refusal text at 7.04:1 light and 11.44:1 dark; this
  is not a whole-product, assistive-tech, or native claim.
- EN/fr-CA copy is draft UX content, not translation or legal approval. A
  fresh authoritative read, never the error alone, controls confirmation and
  alternate availability.

## Independent acceptance checklist and next owners

- MobileGate: preserve an opt-in fixture boundary; prove every displayed
  state against fixtures with no ordinary route/API/external request, then
  submit exact file hashes and focused-test evidence. Do not connect AA2.
- Web/Mobile QA: independently verify fixture sequence (waiting → capacity
  refusal → intentional valid alternate → confirmed fixture), EN/fr-CA,
  narrow layout, keyboard, focus and measured contrast; record skipped
  browser/native/AT checks as unverified.
- Backend Contracts + APIShield: before any real connection, supply the
  approved response/state matrix and authorized reread boundary. AA2,
  legal customer notice, API approval and disposable preflight remain
  blockers only for their dependent integration.
- Product/UX: reconcile copy after licensed Ontario counsel review; counsel
  questions are separate and no opinion is presumed here.

**Static verdict:** `HANDOFF_READY_FOR_FIXTURE_ONLY`; no release, real
booking, receipt, payment, API or legal acceptance is implied.
