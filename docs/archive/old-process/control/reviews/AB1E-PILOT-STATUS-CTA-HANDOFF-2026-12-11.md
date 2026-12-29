# AB1e — capacity-status refresh CTA accessibility handoff

**Lane:** AB  
**Owner:** Product & UX / ux-handoff-reviewer  
**Status:** `STATIC_HANDOFF — implementation and independent QA pending`

## Scope and new gap

This is a narrow follow-up to the already accepted AB1c/AB1d fixture work; it
does not re-review their accepted capacity/no-offer behavior.

Current `BookingPreviewCapacityReadUncertain` exposes a translated warning and
the shared `Refresh status` CTA. Its sole current regression case is English,
default text scale, and pointer activation. The current source/test contain no
EN + `fr-CA` phone-size (`320×568`) / `TextScaler.linear(2)` semantic or
keyboard proof for that launch-critical **current-status** CTA. This is an
actual unverified accessibility/locale gap, not evidence that an API status,
booking, amount, contract, or legal state is wrong.

## Exact static inputs / target revision

| Path | SHA-256 |
| --- | --- |
| `flutter_project/lib/preview/customer_booking_preview.dart` | `d35b872cdb1249ca49d2f0ae186015160b4548db9137f07deed6e9dd6a3b7616` |
| `flutter_project/test/customer_booking_preview_test.dart` | `c319d09e557381da7e764f75dab99b2a67b90e5750aa5aecbbc44d14ef7a221f` |

Static evidence: the `uncertainCapacityRead()` branch uses the locale-language
switch, a semantic status container with a header, and the existing
`OutlinedButton` refresh factory. The existing `failed reread after capacity
response is uncertain and retries only the read` test checks English pointer
activation only. The AB1d EN/fr-CA 2× keyboard tests target
`BookingPreviewNoOffer`, not this branch.

## Compact MobileGate acceptance criterion

Implement only if the two pinned inputs above remain the intended base and the
existing preview ownership permits the narrow test/fixture change.

**Fixture:** construct `CustomerBookingPreview` with
`const BookingPreviewCapacityReadUncertain()` and synthetic callbacks.

**Locale/layout matrix:** EN and `Locale('fr', 'CA')`; physical
`320×568`, device-pixel-ratio `1`, `TextScaler.linear(2)`. Expected visible
copy is respectively:

| Locale | Semantic status name | CTA accessible name |
| --- | --- | --- |
| EN | `We could not refresh availability` plus `Try reading the current status again before choosing an offer.` | `Refresh status` |
| fr-CA | `Nous n’avons pas pu actualiser la disponibilité` plus `Réessayez de consulter le statut actuel avant de choisir une offre.` | `Actualiser le statut` |

The status must retain header semantics; the CTA must expose a tappable
accessible name, be scroll-reachable, receive a visible focus indicator via
keyboard traversal, and Enter must invoke **exactly one** `onRefresh`.

**Forbidden effects:** zero `onSelectOffer` calls, zero `onBackToOrders`
calls, no `FilledButton`/offer selection control, and no confirmation,
open-order, amount, payment, contract, legal, or API-success claim. The
fixture retry is only a request to reread status; it must not resend a prior
selection or imply that availability changed.

## Required proof and QA route

MobileGate may add only a deterministic focused widget fixture/test for this
criterion. Its handoff must record new SHA-256 values for the preview and
test, the exact command and result, and all callback counts. A proposed
offline command is:

```text
cd /home/amir/version04/flutter_project && flutter test test/customer_booking_preview_test.dart
```

**Independent QA target:** QA Acceptance, independent of MobileGate, verifies
the post-change hashes, source action boundary, and both locale cases by
rerunning only the focused offline command if its cached Flutter environment
permits. Otherwise verdict is `BLOCKED/UNVERIFIED`; no PASS may be inferred.

## Boundaries and open gates

This document is static-only and ran no test, app, API, service, DB, Docker,
browser, device, network, Stripe, migration, or deployment. It authorizes no
normal-route connection or backend change. T2–T5, authoritative capacity
semantics, integration, browser/native assistive technology, release, AA2 and
legal-only gates remain open/held. Offline fixture evidence is never
release-ready evidence.
