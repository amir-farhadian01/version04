# AB1d — No-offer preview accessibility slice

**Status:** `IMPLEMENTED_PENDING_QA — bounded offline widget T1 only`  
**Owner:** MobileGate · **Skill:** `neighborly-quality` 0.1.0

This is limited to the AB1d terminal no-offer fixture; it does not recheck the
AB1c capacity/refusal state or wire a normal route/API.

| Input | SHA-256 |
| --- | --- |
| Preview source | `1e0fc57360c76399992628c8882c78bb3421305a4e3bb0da024ce48157b21905` |
| Focused widget test | `d3f22d0d47128ccb8e2cbae588ef073d2efb53eb6491e00734b956f4dc1aa7a8` |

Only the test changed. It adds EN and `fr-CA` no-offer checks at `320×568` and
text scale `2.0`: heading/message are readable, the Back control is
scroll-reachable, header semantic name is present, and the action has a
tappable accessible name. No capacity branch, selection/refresh/confirmation
boundary, preview source, API, normal route or legal text changed.

Executor command:

```text
cd flutter_project && flutter test test/customer_booking_preview_test.dart
```

Result: exit 0; **9/9** focused offline widget tests passed. This is not
browser/native/assistive-technology, authoritative API state, integration,
release or AA2 evidence. Independent QA must verify the exact hashes and may
rerun only this focused offline command.
