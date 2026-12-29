# BACKEND-PILOT-037: exact-current Flutter client and widget checks

2026-12-07 UTC. Bounded executor T3 evidence on the 034 order route.
No frontend, application code or runtime changes. Existing consumer
regression on real Chrome and private Auth/Order API with migrated
PostgreSQL: 1/1, ordinary scope denial and owner selection persisted;
separate SQL result contracted; exit 0 and both listeners closed.
Evidence is for flexible quote selection, not fixed-time conflict UI.

Existing Flutter customer order detail and refresh widget suites ran on
Chrome under separate private loopback. Seven passed, exit 0. These
render order detail, offer button/pending duplicate suppression, access
denial, French strings, list refresh/error retry and disposal behavior,
using fake API edges. They do not show the 409 fixed-time contract being
rendered against the real API, screenshot proof, native execution or an
independent verdict. Do not retry the 024 harness under this evidence.

Lesson: do not silently combine mocked UI and real HTTP results into
one end-to-end visual claim.

Base: e859e93e094a77a69ba95c912267b334c24cd63c

Evidence SHA-256:

```text
690d116cb304cd3677dbc869199c18f3c405072f5fac44817ea94f53ff53946f  /tmp/neighborly-flutter-http-037-rFWmvaAr/flutter-before.sha
0dd0eb9d70a5e08fb930bd56c0255ff27e4475f90e6c6ff1b5f889821abaab4e  /tmp/neighborly-flutter-http-037-rFWmvaAr/run.sh
bcb931690be097c3f8b9fe600f779e03e3b472af7896cd1f2ba0a59595225f52  /tmp/neighborly-flutter-http-037-rFWmvaAr/api.ts
605ee52028f2e7847752f15d8b02e1bd86e55cac0d39c001bc3e8b7d3cb4e342  /tmp/neighborly-flutter-http-037-rFWmvaAr/result.log
601632acab5fdc5447112ff559a6ca788301cadbef82866d47fc24d30afabe5e  /tmp/neighborly-flutter-http-037-rFWmvaAr/flutter.log
48f1a1cff9131e5158a47ae0346cdebf30f8828260a315465da41cab95bd3ada  /tmp/neighborly-flutter-http-037-rFWmvaAr/widget.log
82a8d2540cc15514523f270738eee404a62b1b4a40cfeaf3e808bd6222af9628  flutter_project/test/customer_order_detail_test.dart
71404e198428fa8ddad6e8835c80a5d870b9662789306aa5ef0abdac92926e26  flutter_project/test/customer_orders_refresh_test.dart
```
