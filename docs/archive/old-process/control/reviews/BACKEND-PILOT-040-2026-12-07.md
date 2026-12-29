# BACKEND-PILOT-040: exact-current Flutter web compile

2026-12-07 UTC. Bounded T3 compilation evidence only. The 034 backend and
037 Flutter manifests verified before the run. All app lib/web/assets files,
dependency lock/spec, analysis options and project metadata were hashed at
the source, copied to a new scratch project, and checked there before and
after compile. Source hashes still matched afterward. Base
e859e93e094a77a69ba95c912267b334c24cd63c, existing dirty state preserved.

Flutter 3.41.6 / Dart 3.11.4. Cached dependency resolution enforced the
unchanged lockfile. Build ran in a no-egress namespace with the client
configured only for a private loopback API and browser assets packaged
locally. Exit 0, 60.7 seconds in the compile step; output stays in scratch.
No application source changes, service startup, commit, push or deploy.
The Wasm dry run is not a Wasm browser test.

This verifies buildability, not screenshots, actual browser reuse of this
artifact, native/device readiness, or an independent verdict. Lesson: use
a build whose endpoint cannot accidentally reach a live deployment, and
check the copied input and resulting files rather than only tool output.

Evidence SHA-256:

~~~text
c4d36c60a251ea875482b8075d06778860fc21e09d173465c5de2750d58f0df9  /tmp/neighborly-pilot-web-040-1NfgB4Lo/run.sh
d5d14e2cf3ed178b506444ae08a885f017fddb32b8fa1bafed4411440a155b0f  /tmp/neighborly-pilot-web-040-1NfgB4Lo/result.log
25c374469c6d3cb098a574927d31e2b60aba1efbc76909dc101966af3f9dd16d  /tmp/neighborly-pilot-web-040-1NfgB4Lo/inputs.sha
58920074c363c8b801350155377e8a0cb458258e13cf320d06a583eff5f3e7ac  /tmp/neighborly-pilot-web-040-1NfgB4Lo/artifacts.sha
a7742560db4e66ef9b549c4af4955112e491063b01219f9bd70fb84dcea53bb9  /tmp/neighborly-pilot-web-040-1NfgB4Lo/app/build/web/index.html
ebd000cfe3f181748faa32c454eb574561b4246171f97467ab274e85fcf026b4  /tmp/neighborly-pilot-web-040-1NfgB4Lo/app/build/web/main.dart.js
780e223fa668d5eca3441786a983f7406155c431f1fa026436bc7dc219b9a9e0  /tmp/neighborly-pilot-web-040-1NfgB4Lo/app/build/web/flutter_bootstrap.js
~~~

Verified at 2026-12-07T18:19:30Z.
