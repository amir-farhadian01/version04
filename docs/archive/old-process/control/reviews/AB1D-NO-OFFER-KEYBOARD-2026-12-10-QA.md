# AB1d no-offer keyboard — independent QA

Date: 2026-12-10. Lane AB / AB1d. Reviewer: **QA Acceptance**, independent of
the Flutter executor. Roles read: `.agents/flutter-qa.md` and
`.agents/qa-acceptance-coordinator.md`. Procedure: `neighborly-quality` 0.1.0;
Five-Test Gate applied as a bounded fixture review.

## Exact reviewed inputs

| Input | SHA-256 | Before/after focused test |
| --- | --- | --- |
| `flutter_project/lib/preview/customer_booking_preview.dart` | `d35b872cdb1249ca49d2f0ae186015160b4548db9137f07deed6e9dd6a3b7616` | matched |
| `flutter_project/test/customer_booking_preview_test.dart` | `c319d09e557381da7e764f75dab99b2a67b90e5750aa5aecbbc44d14ef7a221f` | matched |

Static inspection confines this review to `BookingPreviewNoOffer`: it presents
the terminal heading/message and one translated `OutlinedButton` invoking
`onBackToOrders`. It is distinct from AB1c's
`BookingPreviewCapacityReadUncertain` refresh branch. The reviewed inputs add
no normal route, API/client contract, service, selection, confirmation, or
refresh behavior.

## Product & UX criterion and evidence

At 320x568 with `TextScaler.linear(2)`, the focused EN and `fr-CA` widget
cases tab to the only Back-to-orders control, verify its 2px solid visible
focus border, then send Enter. Each case asserts exactly one
`onBackToOrders` callback, zero refresh callbacks, and zero selections; it
also asserts no `FilledButton` and no translated refresh action. This meets
the supplied fixture-only Product & UX criterion. It does not establish an
authoritative order state or legal/API semantics.

Executed once, offline, using the existing local Flutter cache:

```text
cd /home/amir/version04/flutter_project
flutter test test/customer_booking_preview_test.dart
```

Result: exit 0; **11/11 passed**. The two required no-offer keyboard cases
passed at the stated viewport and text scale (EN and `fr-CA`).

## Bounded verdict

**PASS — independent AB1d offline widget T1 keyboard evidence only.** The
exact pinned inputs satisfy the requested compact EN/fr-CA keyboard return
criterion while preserving the no-offer-only action boundary.

T2 integration/contracts, T3 browser/native/assistive technology, T4
security/authorization, and T5 performance/reliability are **NOT RUN / out of
scope**. No build, browser, API, service, DB, Docker, network, Stripe, normal
route, AB1c replay, release, or deployment was run or claimed.
