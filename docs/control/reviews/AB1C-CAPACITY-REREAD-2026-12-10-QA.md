# AB1c capacity reread — independent QA

Date: 2026-12-10. Lane AB / AB1c. Reviewer: **QA Acceptance** (independent
of MobileGate executor). Skill: `neighborly-quality` 0.1.0; role:
`.agents/qa-acceptance-coordinator.md`. Environment: existing local Flutter
cache only; no service, API, Docker, DB, Stripe, emulator, browser, live
environment, build, route, manifest, commit, push, or deploy was used.

## Exact reviewed inputs

| Input | SHA-256 | Result |
| --- | --- | --- |
| Executor report `AB1C-CAPACITY-REREAD-2026-12-10.md` | `29499e39be78eca251a74b9c5717293a9b2330c44d9805d24e94b57ad75862cd` | matched |
| `flutter_project/lib/preview/customer_booking_preview.dart` | `0517f90c4fc7853d09a42d96aa28b2a730d979ea3f90ac82c0e1002c001b5470` | matched |
| `flutter_project/test/customer_booking_preview_test.dart` | `984a7d647bb63bee595ca156746877c1633d2dd895fe8d293e6c8069415c9b1d` | matched |

Both consumed Flutter inputs are untracked/new in this dirty checkout. The
separately untracked preview entry `flutter_project/tool/booking_preview_main.dart`
is outside this reread slice and matches its already-recorded AB1 hash
`784b82a331b53960553251b90e52e51292c166687be61dc304711caddd19871a`.
Thus the current AB1c delivery inputs are limited to the two allowed
source/test paths above; no tracked implementation file was altered by this
slice.

## Independent checks

Static inspection of `BookingPreviewCapacityReadUncertain` found that its sole
action is the existing `onRefresh` callback. That branch renders no offers or
`FilledButton`, invokes no `onSelectOffer`, and states neither “Booking
confirmed” nor an open-order conclusion. The focused test asserts the same:
one refresh, zero selection callbacks, no filled selection control and no
confirmation text.

Executed once, using the existing offline cache:

```text
cd flutter_project && flutter test test/customer_booking_preview_test.dart
```

Result: exit 0; **6/6 passed**. This is a mock/widget T1 check only. It
includes the uncertain reread scenario; it does not establish API semantics,
durability, browser/native behavior, accessibility beyond the widget checks,
or release readiness.

## Gate and handoff

**Verdict: PASS — bounded T1 evidence only.** This accepts the exact offline
preview behavior at the hashes above, not AA2, real capacity handling, normal
routing, integration, or a full product acceptance.

T2–T5: **NOT RUN / out of this intake**. Do not infer them as pass. The open
blocker is the real capacity-response reread contract and authorized disposable
integration environment. Next owners: **APIShield/ReleaseGuard** for that
contract/environment gate; **MobileGate** only after that gate permits a
separate preview/integration handoff.

Skill improvement note: for retry-state QA, continue testing the action
boundary explicitly (read retry versus selection retry), rather than treating
the presence of a retry label as sufficient evidence.
