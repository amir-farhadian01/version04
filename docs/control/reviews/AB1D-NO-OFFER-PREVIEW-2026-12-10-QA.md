# AB1d no-offer preview — independent QA

Date: 2026-12-10. Lane AB / AB1d. Reviewer: **QA Acceptance** (independent
of the Flutter executor). Role: `.agents/flutter-qa.md` / QA Acceptance.
Skill: `neighborly-quality` 0.1.0.

## Exact reviewed inputs

| Input | SHA-256 | Result |
| --- | --- | --- |
| `flutter_project/lib/preview/customer_booking_preview.dart` | `1e0fc57360c76399992628c8882c78bb3421305a4e3bb0da024ce48157b21905` | matched before and after test |
| `flutter_project/test/customer_booking_preview_test.dart` | `32cc6d59f4323cfda423b6f6a13573e4a4677b4c054db219d6f4f4b9b4b95ce8` | matched before and after test |

Only those two current, untracked Flutter inputs were inspected and tested.
No normal route, preview tool entry, API, build, service, DB, Docker, Stripe,
network, external data, emulator, browser, or other source was used.

## Independent checks

`BookingPreviewNoOffer` is distinct from AB1c's
`BookingPreviewCapacityReadUncertain` and its recoverable capacity-refusal
state. The former renders the terminal fixture copy “The search ended without
an offer” and “No booking was made,” then exposes only `onBackToOrders`; the
latter retains the separate reread copy and `onRefresh` action. The state
switch maps them to different render branches.

The no-offer widget test asserts no `FilledButton`, no “Booking confirmed,”
and no “Refresh status.” After tapping “Back to orders,” it records exactly one
orders callback, zero refreshes, and zero selections. Thus this bounded
fixture adds no selection, refresh, or confirmation behavior.

Executed exactly once using the existing local Flutter cache:

```text
cd flutter_project && flutter test test/customer_booking_preview_test.dart
```

Result: exit 0; **7/7 passed**. The run includes the new no-offer callback
boundary and the separate AB1c capacity-reread check; it is offline mock/widget
T1 evidence only.

## Verdict and limits

**Verdict: PASS — bounded independent T1 evidence only.** The exact pinned
preview inputs correctly keep the terminal no-offer fixture separate from the
AB1c capacity-reread/refusal recovery path and return only to orders.

T2–T5: **NOT RUN / out of scope.** This is not evidence of a normal route,
backend contract, persistence, real capacity semantics, browser/native or
assistive-technology behavior, integration, security/authorization,
performance, release readiness, or Stripe behavior. Any live/disposable
integration remains gated by the applicable backend contract and separate
authorization.

Skill improvement note: terminal no-result states should continue to assert
the absence of every incompatible action callback, not merely their visible
labels.
