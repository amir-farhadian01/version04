# AUTH-T3-SETUP-001 | Sign-in keys and T3 device runs | 2026-12-17

Status: READY_FOR_KEYS. Accountable: ReleaseGuard (config). Executor: Claude. Independent reviewers: MobileGate (native), DashboardProbe (web), QA Acceptance (evidence).

## Where each value goes
All values below are **public client IDs**. This sign-in flow verifies ID tokens; it needs no Google client secret and no Apple `.p8` private key. Never paste a secret or `.p8` file in chat.

| Value | Backend `.env` (local, not committed) | Flutter `flutter_project/dart_defines.json` (local, not committed) |
|---|---|---|
| Google Web client ID | `GOOGLE_WEB_CLIENT_ID`, and first item of `GOOGLE_CLIENT_IDS` | `GOOGLE_SERVER_CLIENT_ID` (Android/iOS), `GOOGLE_CLIENT_ID` on web builds |
| Google iOS client ID | add to `GOOGLE_CLIENT_IDS` | `GOOGLE_CLIENT_ID` on iOS builds |
| Google Android client ID | add to `GOOGLE_CLIENT_IDS` | none (matched by package name + SHA-1) |
| Apple bundle ID `com.neighborly.neighborlyApp` | in `APPLE_CLIENT_IDS` (already filled) | none |
| Apple Services ID (web) | `APPLE_WEB_CLIENT_ID`, and add to `APPLE_CLIENT_IDS` | none |
| Apple return URL | `APPLE_WEB_REDIRECT_URI` | none |

Staging uses its own env file; changing it needs separate approval.

## Console settings the IDs depend on
- Google Web client: Authorized JavaScript origins must include the web app origin (e.g. `http://localhost:5173`).
- Google Android client: package `com.neighborly.neighborly_app`, SHA-1 of the debug, release and Play signing keys.
- Google iOS client: bundle `com.neighborly.neighborlyApp`; its reversed client ID goes into `ios/Runner/Info.plist` `CFBundleURLSchemes` (MobileGate task once the ID exists).
- Apple: enable "Sign in with Apple" for the App ID; add `ios/Runner/Runner.entitlements` with `com.apple.developer.applesignin = [Default]`; Services ID with the web domain and return URL.

## Running
- Backend reads `.env` on start. Web needs no rebuild (`GET /api/auth/providers`).
- Flutter: `cp dart_defines.example.json dart_defines.json`, fill in, then `flutter run --dart-define-from-file=dart_defines.json`.

## T3 journeys to record
Email sign-up / login / reset (needs mail transport), Google on web, Google on Android, Google and Apple on iOS, cancel paths, guest order then login return, expired session. Screenshots or traces per journey, tied to the commit.
