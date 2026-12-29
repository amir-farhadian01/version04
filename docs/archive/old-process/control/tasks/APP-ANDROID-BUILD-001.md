# APP-ANDROID-BUILD-001: bounded offline Android build evidence

Goal: establish whether the current local Flutter checkout, including the
accepted orders refresh, can produce an Android debug APK using the existing
offline cache. This is a build check, not a platform choice, app publication,
real-device test, or end-to-end acceptance.

Accountable and execution role: MobileGate, using Codex Desktop, in the
existing Version-4 checkout. Use the ReleaseGuard role card for artifact
identity, environment and release boundaries, not as claim of a separate
running agent. Independent review: Dot under the QA Acceptance criteria;
executor must not accept its own result.

Required inputs: root AGENTS.md, the Product Mandate Section C, the Gateway
handoff map and environment guide, and the APP-ORDERS-REFRESH review. Read
and hash .agents/flutter-qa.md, .agents/devops-release-agent.md and
.agents/qa-acceptance-coordinator.md, and the installed neighborly-quality
0.1.0 SKILL.md. Before work, state actual role/skill paths, version, an
applied instruction and its observable effect, branch and revision. If a
required role or skill is missing, report BLOCKED; do not guess or replace it.

Allowed: local inspection and one offline debug build using the existing
WSL Flutter/Android configuration and verified Gradle wrapper/cache. The
previous bounded command was
timeout 180s ./gradlew --offline --no-daemon --console=plain assembleDebug
from flutter_project/android. Verify the wrapper distribution and relevant
existing inputs first. Do not run a build if it would need downloads,
sign-in or non-debug signing. Record the source/test hashes, exact command,
exit, and freshly produced APK path and SHA-256, or the first blocker. Do
not treat an old APK as new evidence.

Forbidden: source/config edits, dependency changes or downloads, installing
or launching on a device/emulator, starting services, Docker, credentials,
staging/live targets, publishing, commit, push or release. Legacy working
changes are not owned by this task. Missing prerequisites stop the build.
