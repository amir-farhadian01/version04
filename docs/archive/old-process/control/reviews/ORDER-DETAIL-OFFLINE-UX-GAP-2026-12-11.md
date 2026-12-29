# Order-detail offline UX gap — access-denied retry

**Lane:** AB  
**Owner:** Product & UX / `ux-handoff-reviewer`  
**Verdict:** `STATIC GAP IDENTIFIED; IMPLEMENTATION/QA PENDING`  
**Release verdict:** `BLOCKED`

## Scope and evidence boundary

This is a read-only inspection of the actual `CustomerOrderDetailScreen`, not
the accepted AB1e disconnected booking preview.  It follows the current pilot
scope: truthful failure states in the existing customer-to-provider journey;
it creates no API contract, order status, amount, write retry, live request or
backend attachment.

Pinned source inputs:

| Input | SHA-256 | Static observation |
| --- | --- | --- |
| `flutter_project/lib/screens/customer/order_detail_screen.dart` | `06faea10108cffadd424c3fce5fe5933f8d26352bdd0283ae97e90b749839af0` | actual detail state branches and CTA wiring |
| `flutter_project/test/customer_order_detail_test.dart` | `8db7160c6c781d19efd73ed88a6791cbe492c22fb3002d9610c2650f8b5d2d5a` | fake-service boundary and current assertions |
| `flutter_project/lib/l10n/order_localizations.dart` | `ac57c9cca371d61432eae8cbab046d85056b0213166f1d8648547839ac9e62ca` | EN/fr-CA labels |

The inherited worktree is dirty.  This owner made no source or test edit and
did not run Flutter, services, Docker, DB, network or Git actions.

## Demonstrated gap

The screen separates the three relevant data outcomes in its actual code:

| Outcome | Current message / action | Assessment |
| --- | --- | --- |
| temporary order-detail fetch failure | `Could not load this order.` + `Retry` | correct retryable read-only recovery |
| known empty offers after a successful matching-order read | `No providers have accepted your request yet.` + `Refresh order` | distinct from a fetch failure; no offer is not mislabeled as error |
| 401/403 access denial | `This order is not available to this account.` + `Retry` | **gap:** a terminal authorization/unavailability message exposes a retry CTA wired to `_loadOrder` |

At `order_detail_screen.dart:205-214`, the access-denied branch has
`TextButton(onPressed: _loadOrder, child: Text(strings.retry))`.  The fake API
test at `customer_order_detail_test.dart:355-378` demonstrates the 403 message
and redaction but does not assert that Retry is absent, nor cover this state in
French at compact/large text.  This is objectively visible from the pinned
real-screen branch; it is not an inference about any backend result.

The shown Retry is misleading for the state the UI itself calls inaccessible:
retrying the same read cannot be represented as a recovery from a temporary
availability failure.  The already-present header Back control is the safe
non-write exit.  No claim is made that an authorized account can never later
gain access; the criterion only governs the current 401/403 rendering.

## Compact MobileGate acceptance criterion

Owner: **MobileGate**.  Permitted candidate scope, if its file ownership is
still unconflicted: the existing
`flutter_project/lib/screens/customer/order_detail_screen.dart` and
`flutter_project/test/customer_order_detail_test.dart` only.

1. On injected `ApiException` 401 or 403, retain the localized unavailable
   message and redaction of order/offer facts, but render **no Retry CTA** and
   make no second `getOrderDetail` call.  Preserve the existing Back control
   as the exit; do not add an API, status, route or write retry.
2. On a non-401/403 injected read failure, retain `couldNotLoadOrder` plus the
   existing read-only Retry behavior.  On a successful matching-order read
   with an empty candidate list, retain `noAcceptedOffers` plus `refreshOrder`;
   do not merge empty and failure copy.
3. Add narrow fake-service widget evidence for EN and `fr-CA`, at
   `320x568` and `TextScaler.linear(2)`: each terminal unavailable message and
   Back control must be discoverable without an overflow; Retry must be absent.
   The same fixture must separately prove the temporary failure Retry and
   known-empty Refresh labels/actions remain distinct.  No real API or backend
   is allowed.
4. Capture exact post-edit source/test hashes and a focused offline command
   result.  A separate QA owner must rerun the exact candidate.  This is at
   most bounded T1 widget evidence, never browser/native/AT, integration, or
   release readiness.

## Handoff and remaining gates

Product claim is limited to truthful read-state affordances.  No amount,
payment, booking, contract, selection or authorization policy changes are
approved.  AB1e remains accepted and is not re-reviewed.  Legal, AA2, live /
shared, Stripe, T2-T5 and release gates remain held or unverified.

**Next owner:** MobileGate for the bounded offline candidate, then independent
QA Acceptance.  If the specified files are now conflicted or the existing
fake-service harness cannot prove these exact states, stop and record
`BLOCKED`; do not create a preview or parallel surface.
