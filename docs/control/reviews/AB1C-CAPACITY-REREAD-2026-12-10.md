# AB1c capacity-response reread — offline preview slice

Date: 2026-12-10. Lane AB / AB1c. Executor: **MobileGate**. Skill read and
applied: `neighborly-quality` 0.1.0, SHA-256
`83fa7a33af345ee9e5c6e437a9ea7e8c185f1f0780fb012dd91d69b16247ae8d`.
Role card: `.agents/flutter-qa.md`, SHA-256
`60800ca33c130ab42b311f0f8930ad593cc800ad1119886170793b0f07d5e2b7`.

## Scope and decision

AB1c already independently accepted the disconnected waiting → capacity refusal
→ intentional alternate → fixture confirmation path. It had no independent
state for a failed current-status reread after the capacity response. Lane AB
permits this opt-in offline preview and focused widget evidence; it does not
permit normal routing, API wiring, AA2 work, or a booking decision.

Added `BookingPreviewCapacityReadUncertain`: it says only that availability
could not be refreshed and exposes `Refresh status`. It renders no offer
selection control and no booking/open-order conclusion. The callback is the
existing read-only preview refresh callback; the widget cannot resend a prior
selection.

## Exact inputs and evidence

| Path | SHA-256 after this slice |
| --- | --- |
| `flutter_project/lib/preview/customer_booking_preview.dart` | `0517f90c4fc7853d09a42d96aa28b2a730d979ea3f90ac82c0e1002c001b5470` |
| `flutter_project/test/customer_booking_preview_test.dart` | `984a7d647bb63bee595ca156746877c1633d2dd895fe8d293e6c8069415c9b1d` |

Actual offline command, from `flutter_project`:

```text
flutter test test/customer_booking_preview_test.dart
```

Result: exit 0, **6/6** widget tests. The new test proves the uncertain text,
no `FilledButton`, no `Booking confirmed`, exactly one refresh callback, and
zero selection callbacks. It uses no service, API, normal route, Docker, DB,
Stripe, live environment, build, or deployment.

## Status and independent-QA handoff

Executor verdict: **PASS (bounded offline T1 only)**. It is not browser/native,
integration, durability, or release acceptance. Existing AB1c contrast and
fixture evidence remain preserved, not repeated.

Independent QA should inspect only the two hashes above, rerun the exact test
offline if its cached Flutter environment is available, and confirm: (1) the
uncertain state makes no booking/open-order assertion, (2) retry reaches only
`onRefresh`, and (3) no offer-selection control is rendered. If that exact
environment is unavailable, record **BLOCKED/UNVERIFIED**, not PASS.

Open blocker / next owner: real capacity-response reread semantics and any
network retry ownership remain blocked on the separately accepted backend
contract plus an authorized disposable integration task. **MobileGate** owns a
future preview-only follow-up; APIShield/ReleaseGuard own the contract and
environment gates. AA2 remains held.
