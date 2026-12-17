# AB1e — capacity-status reread accessibility fixture

**Lane:** AB  
**Owner:** MobileGate / Flutter QA  
**Status:** `EXECUTOR_EVIDENCE — independent QA pending`

## Scope and pinned inputs

This follows the Product & UX handoff
`AB1E-PILOT-STATUS-CTA-HANDOFF-2026-12-11.md`
(`c5c4cab85acf099ef877f451a0bda11c3878d65af4e2dd045ada376822dfef99`).
Only the disconnected `BookingPreviewCapacityReadUncertain` fixture and its
widget test were examined.  The preview source was already sufficient: it
uses a semantic status container/header and the shared outlined refresh CTA.
No preview-source edit was required.

| Path | SHA-256 | Result |
| --- | --- | --- |
| `flutter_project/lib/preview/customer_booking_preview.dart` | `d35b872cdb1249ca49d2f0ae186015160b4548db9137f07deed6e9dd6a3b7616` | unchanged; static semantic/header and CTA implementation |
| `flutter_project/test/customer_booking_preview_test.dart` | `c60c57612a9c676b879499db13963b2bfef2b7f1e342a4cbb5d049a763bc0074` | narrow AB1e fixture coverage added |

## Offline evidence

At physical `320×568`, DPR 1 and `TextScaler.linear(2)`, the new deterministic
cases cover English and `fr-CA` independently.  Each verifies the translated
status/body, header semantics, tappable accessible refresh name and a
scroll-reachable CTA.  Pointer and keyboard cases each prove exactly one
`onRefresh`, zero `onSelectOffer` and zero `onBackToOrders`; the keyboard case
also proves visible focus before Enter through the existing focused-outline
helper.  No `FilledButton` is exposed in the branch.

Command actually run after formatting:

```text
cd /home/amir/version04/flutter_project && flutter test test/customer_booking_preview_test.dart
```

Result: exit `0`, `15` tests passed, including four new AB1e cases (EN/fr-CA ×
pointer/keyboard).  This is offline widget evidence only.

## Boundary and QA target

The fixture does not state that an order is open, that a booking succeeded,
that capacity changed, or that an amount, contract or API result exists.  It
does not connect a route/API or resend a selection.  This evidence is not
browser/native assistive-technology, backend, AA2, legal, integration or
release readiness.

**Independent QA target:** review this document hash and both file hashes;
rerun only the command above in the cached offline Flutter environment; verify
the four locale/input cases and callback counts.  A blocked rerun is
`BLOCKED/UNVERIFIED`, never a pass.
