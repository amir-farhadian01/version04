# AB1d no-offer accessibility — independent QA

Date: 2026-12-10. Lane AB / AB1d. Reviewer: **QA Acceptance** (independent of
the Flutter executor). Role: `.agents/flutter-qa.md` and
`.agents/qa-acceptance-coordinator.md`. Skill: `neighborly-quality` 0.1.0.

## Exact reviewed inputs

| Input | SHA-256 | Result |
| --- | --- | --- |
| `flutter_project/lib/preview/customer_booking_preview.dart` | `1e0fc57360c76399992628c8882c78bb3421305a4e3bb0da024ce48157b21905` | matched before and after test |
| `flutter_project/test/customer_booking_preview_test.dart` | `d3f22d0d47128ccb8e2cbae588ef073d2efb53eb6491e00734b956f4dc1aa7a8` | matched before and after test |

Only these two preview inputs were reviewed and tested. `BookingPreviewNoOffer`
is a separate terminal fixture branch: it renders no offer-selection,
confirmation, or refresh action and its sole action is `onBackToOrders`.
Static review found no change to a normal route, API/client contract, or the
capacity reread branch.

## Accessibility evidence

The focused no-offer cases explicitly cover **EN** and **fr-CA** at **320×568**
with `TextScaler.linear(2)`. Each asserts the translated heading and body are
present, scrolls until the translated Back to orders action is reachable, and
checks a semantic header whose label contains the heading and message. The
Back to orders `OutlinedButton` has its translated accessible name and a tap
semantic action. The separate no-offer callback test confirms one back callback
and zero refresh or selection callbacks, with no `FilledButton`, booking
confirmation, or refresh label.

Executed exactly once using the existing local Flutter cache:

```text
cd /home/amir/version04/flutter_project
flutter test test/customer_booking_preview_test.dart
```

Result: exit 0; **9/9 passed**. This is offline widget/T1 evidence only.

## Verdict and limits

**Verdict: PASS — bounded AB1d offline accessibility T1 evidence only.** The
pinned fixture satisfies the requested EN/fr-CA readable-text, scroll-reachable
back action, semantic heading/name, and accessible tappable action checks at
320×568 and 2× text scaling. It preserves the no-offer action boundary without
altering capacity behavior, an API, or a normal route.

Not run / not claimed: browser, native device, assistive-technology, API,
service, integration, DB, Docker, network, Stripe, build, performance,
security/authorization, release readiness, or real authoritative no-offer
semantics. T2–T5 remain **NOT RUN / out of scope**.
