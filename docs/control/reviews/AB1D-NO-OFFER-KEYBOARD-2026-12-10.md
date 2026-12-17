# AB1d — No-offer keyboard return

**Status:** `IMPLEMENTED_PENDING_QA — bounded offline widget T1 only`  
**Criterion owner:** Product & UX · **Executor:** MobileGate · **Skill:** `neighborly-quality` 0.1.0

## Product & UX criterion

At `320×568` and `TextScaler.linear(2)`, in EN and `fr-CA`, keyboard
traversal reaches the single Back to orders control after the terminal no-offer
heading/message. Focus is visibly indicated. Enter invokes
`onBackToOrders` exactly once and invokes no refresh, selection or confirmation
callback; no alternative action is focusable. This is fixture interaction
criteria only, not an authoritative order/API or legal claim.

## MobileGate result

The focused test revealed a real compact/2× defect: the lazy `ListView` did
not build the sole Back action in time for keyboard traversal. The preview
now uses an eagerly built `SingleChildScrollView` column. Only the preview and
its focused test changed; no AB1c capacity state, normal route or API changed.

| Input | SHA-256 |
| --- | --- |
| `flutter_project/lib/preview/customer_booking_preview.dart` | `d35b872cdb1249ca49d2f0ae186015160b4548db9137f07deed6e9dd6a3b7616` |
| `flutter_project/test/customer_booking_preview_test.dart` | `c319d09e557381da7e764f75dab99b2a67b90e5750aa5aecbbc44d14ef7a221f` |

The added EN/fr-CA checks at `320×568` and 2× text scaling assert Tab reaches
a visibly focused Back control and Enter produces exactly one back callback,
zero refreshes and zero selections.

```text
cd flutter_project && flutter test test/customer_booking_preview_test.dart
```

Executor result: exit 0; **11/11** focused offline widget tests passed.
This is not browser/native/assistive-technology, integration, normal route,
backend/API, security, performance, release or AA2 evidence. Independent QA
must check the exact hashes and may only rerun this focused offline command.
