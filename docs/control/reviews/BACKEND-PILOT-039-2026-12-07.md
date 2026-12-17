# BACKEND-PILOT-039: Flutter recovers from capacity refusal

2026-12-07 UTC. Bounded executor T3 browser-widget evidence on the
exact 034 backend manifest and the Flutter input manifest from 037;
both verified before and after. Application and frontend files unchanged.

A single synthetic authenticated owner used the real API client and
customer order detail widget in Chrome, against real Auth and Order HTTP
routers with a fresh migrated no-egress PostgreSQL fixture. Two offers
were shown. Selecting the occupied provider received HTTP 409; the screen
rendered its existing generic unavailability message and both offers remained
selectable. Selecting the other provider received 200; the screen showed
CONTRACTED and hid the offers and error. SQL confirmed contracted. One
widget test passed, exit 0; both DB and API listeners closed. The API used
local cache fallback without a real Redis service in this runner.

This is a one-owner, two-offer recovery test, not a rerun of 024's
multi-persona harness. The first attempt reached real order/offers reads
but the temporary host lacked a Material ancestor. Its only fixture
correction wrapped the widget in Scaffold, as production's
ResponsiveScaffold does. The temporary test file was removed after each run.

The displayed copy does not distinguish full capacity from other reasons;
the API still returns the typed capacity code. No frontend edits authorized.
No screenshot, full navigation, responsive/keyboard, device or independent
verdict is claimed. Product/project acceptance remains open. No shared
runtime or release action taken.

Lesson: reproduce the production host's material boundary in a widget test,
and verify the actual HTTP result alongside the rendered recovery.

Evidence SHA-256:

~~~text
f4f2b8565280f305a2cc92b48d9c569174b1d6b9acf7e657f7e319e4675c0689  /tmp/neighborly-flutter-capacity-039b-gWgyaBGj/run.sh
8b1111e1cadc56ed9c9a54dd95ca0e8e63cb6ae690cf0652566cc514daac90b3  /tmp/neighborly-flutter-capacity-039b-gWgyaBGj/api.ts
179d09f08cad9c6a97c281d6940e3159b7453847de59d211bc4e7efafa253590  /tmp/neighborly-flutter-capacity-039b-gWgyaBGj/source.dart
988c6f76ffcc6d37b6a024368812c05996574efb17c761b6db3eb1b6d27f204c  /tmp/neighborly-flutter-capacity-039b-gWgyaBGj/flutter.log
319f56ee94fc066879d9819f183de74139727a8edbdd850ab1418fbf0f7d0821  /tmp/neighborly-flutter-capacity-039b-gWgyaBGj/selections.txt
bf238841b48e716a4399d44c879f509bd4a974af19836f33a551744b4c45c4d2  /tmp/neighborly-flutter-capacity-039b-gWgyaBGj/result.log
~~~
