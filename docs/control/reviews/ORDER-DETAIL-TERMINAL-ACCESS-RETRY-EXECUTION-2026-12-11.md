# Order-detail terminal-access Retry — bounded execution evidence

**Status:** `T1 CANDIDATE EXECUTED; INDEPENDENT QA PENDING`  
**Owner:** MobileGate (single explicit execution authorization)  
**Scope:** only the accepted scratch patch, applied exactly to the current `order_detail_screen.dart` and `customer_order_detail_test.dart` after hash recheck; no staging, commit, push, deployment, API/service/DB/network activity or localization edit.

## Exact inputs and outputs

| Path | Pre SHA-256 | Post SHA-256 | Result |
| --- | --- | --- | --- |
| `flutter_project/lib/screens/customer/order_detail_screen.dart` | `06faea10108cffadd424c3fce5fe5933f8d26352bdd0283ae97e90b749839af0` | `2459c03962e76ddeda17479645aff4a26baa66f7f6b22d0ed536cd5a05e145ae` | terminal 401/403 branch only: removed its Retry CTA |
| `flutter_project/test/customer_order_detail_test.dart` | `8db7160c6c781d19efd73ed88a6791cbe492c22fb3002d9610c2650f8b5d2d5a` | `ffc5db426a79266565652628148c12f95ae6fd7f5b9e7e3768f1aaec9a44be36` | fake-service count plus compact EN/fr-CA 2× terminal-state test |
| `flutter_project/lib/l10n/order_localizations.dart` | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` | not edited |

The applied content matches recoverable patch [ORDER-DETAIL-TERMINAL-ACCESS-RETRY-SCRATCH-2026-12-11.patch](ORDER-DETAIL-TERMINAL-ACCESS-RETRY-SCRATCH-2026-12-11.patch), SHA-256 `c82a661148a5a31b142ab36a08ad7791ae9b81dcab69db7d622c6845639fbb00`; it was applied with explicit hunks only, without fuzz or three-way merge.

## Focused offline result

Command: `flutter test --no-pub test/customer_order_detail_test.dart` from `flutter_project/`.

Result: **PASS, 15/15**. The new fake-service test injects 403 at `320×568` and `TextScaler.linear(2)` in EN and `fr-CA`; it finds the localized unavailable text and Back icon, finds no Retry in either locale, observes exactly one detail read, and observes no framework exception. It proves only offline widget behavior, not browser/native/assistive technology or release readiness.

Static recheck of unchanged neighboring branches confirms generic read failure still renders `couldNotLoadOrder` with Retry, and successful matching read with no offers still renders `noAcceptedOffers` with Refresh order. The patch does not change those branches or the Back control.

## Handoff

Independent QA must rehash these exact post-execution inputs, inspect the two-file diff against the patch, and independently rerun only this offline command before any acceptance claim. AA2, legal and release holds are unaffected.
