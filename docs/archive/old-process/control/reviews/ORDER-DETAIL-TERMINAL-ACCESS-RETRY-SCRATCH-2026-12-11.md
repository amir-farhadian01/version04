# Order-detail terminal-access Retry — scratch candidate

**Status:** `CANDIDATE ONLY — application to inherited files BLOCKED pending documented release`  
**Owner:** MobileGate  
**Scope:** V2/V7 scratch workflow only; no main-checkout application, API call, service, auth bypass, network or Git write.

## Provenance and isolation

The candidate was made in `/tmp/neighborly-order-detail-terminal-RcKfYO/flutter_project`, a temporary ordinary copy and **not** a Git worktree. It began from the following current original bytes:

| Original path | Pre-copy SHA-256 | Post-run SHA-256 |
| --- | --- | --- |
| `flutter_project/lib/screens/customer/order_detail_screen.dart` | `06faea10108cffadd424c3fce5fe5933f8d26352bdd0283ae97e90b749839af0` | `06faea10108cffadd424c3fce5fe5933f8d26352bdd0283ae97e90b749839af0` |
| `flutter_project/lib/l10n/order_localizations.dart` | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` |
| `flutter_project/test/customer_order_detail_test.dart` | `8db7160c6c781d19efd73ed88a6791cbe492c22fb3002d9610c2650f8b5d2d5a` | `8db7160c6c781d19efd73ed88a6791cbe492c22fb3002d9610c2650f8b5d2d5a` |

V2 records the prior copied-input, no-egress widget workflow; V7 records the current screen hash as its accepted candidate. Neither record grants application of this candidate to a dirty checkout. The test hash is current but is not V2's recorded test hash, so the candidate remains segregated pending current owner/release-scope proof.

## Proposed behavior

Only the terminal 401/403 branch loses its `Retry` button. The existing header Back remains. Generic detail-read failure retains its existing `Retry`; successful matching read with no accepted offers retains `Refresh order`. The localized unavailable strings are reused unchanged; no new state, API, write, booking, order-open, payment or contract claim is added.

Candidate hashes: screen `2459c03962e76ddeda17479645aff4a26baa66f7f6b22d0ed536cd5a05e145ae`; localization unchanged `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca`; test `ffc5db426a79266565652628148c12f95ae6fd7f5b9e7e3768f1aaec9a44be36`. The recoverable unified patch is [ORDER-DETAIL-TERMINAL-ACCESS-RETRY-SCRATCH-2026-12-11.patch](ORDER-DETAIL-TERMINAL-ACCESS-RETRY-SCRATCH-2026-12-11.patch).

## Narrow offline evidence

Command in the temporary copy: `flutter test --no-pub test/customer_order_detail_test.dart`.

Result: **PASS, 15/15**. The new fake-service test injects 403, runs at `320×568` with `TextScaler.linear(2)` for EN and `fr-CA`, confirms localized terminal-unavailable text and Back icon, confirms both EN/FR Retry labels absent, confirms exactly one `getOrderDetail` call, and checks no framework exception. This is offline widget evidence only; it makes no browser/native/assistive-technology/release claim.

## Required next action

Independent QA must verify this report and patch, rerun only the exact scratch candidate if it accepts the isolation, and rehash the three original checkout files. A documented current owner must separately release the named screen/test scope before any application to the inherited checkout; byte equality or an idle UI is not such release.
