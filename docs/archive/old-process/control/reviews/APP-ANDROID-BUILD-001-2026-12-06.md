# APP-ANDROID-BUILD-001: Android debug build unblock

2026-12-06 | base HEAD 74347a2 | local working tree | BOUNDED_DEBUG_BUILD_PASS.

Executor: Codex Desktop, MobileGate, using Neighborly Quality 0.1.0 and
ReleaseGuard boundaries. Dot inspected the actual tracked change and
independently ran the build. The [original task brief](../tasks/APP-ANDROID-BUILD-001.md)
recorded the baseline. Baseline failed with AGP's namespace validation.
Single-module fix exposed the same issue in jni. The follow-up inspected
the installed definitions and used an explicit allowlist of four projects
in flutter_project/android/build.gradle.kts. AGP finalizeDsl fills only
blank namespaces for those four modules with their upstream values. No
SDK, Android plugin or Flutter dependency version changed; no global
fallback or hand-edited dependency cache.

An executor attempt split the SDK-disable flag in PowerShell and did not
constitute build evidence. Dot's independent invocation, with that flag
quoted as a single argument, ran from flutter_project/android on WSL:

    env CI=true FLUTTER_SUPPRESS_ANALYTICS=true FLUTTER_SKIP_UPDATE_CHECK=true timeout 180s ./gradlew --offline --no-daemon --console=plain '-Pandroid.builder.sdkDownload=false' assembleDebug

Actual result: exit 0, BUILD SUCCESSFUL in 2m 16s, packageDebug executed.
Fresh APK: flutter_project/build/app/outputs/apk/debug/app-debug.apk;
176919343 bytes; SHA-256 3EE7D78B92363E15CA259C2E0309978EA1EA50AA71E6B143D52E73295C988F19. User-local copy checksum matched.
git diff --check passed. AGP deprecation warnings are follow-up, not a
failure of this build.

Device installation, runtime/backend binding, app journey E2E and release
signing/publication are not verified. No Docker operation, deployment, Git
staging, commit or push. Before device validation, verify the app is
targeting an approved isolated non-live environment.
