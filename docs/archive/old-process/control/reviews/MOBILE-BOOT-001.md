# MOBILE-BOOT-001 — Flutter initial-loading source trace (R03)
| Field | Value |
|---|---|
| Task / role | MOBILE-BOOT-001 (executes R03 backlog); MobileGate per .agents/flutter-qa.md; Cline glm-5.3-flash, unchanged |
| Date / mode | 2026-10-26; static read-only. Zero runtime: no app/Docker/DB/Vite/emulator/build/flutter pub/network. No code changes |
| Budget | 7 distinct source paths + 1 scoped textual grep (ledger clarified in Rev 2); 20 min / 3 attempts — attempt 1 of 3. Output: only this file |
| Rev 2 (2026-10-26) | Manager-review correction, same report only; no new source reads/tests/runtime/code. Manager independently inspected `api_service.dart:104-170` (get/post await http directly, no explicit timeout) and `auth_screen.dart:160-218` (`_handleLogin` catches ApiException AND generic errors, resets `_isLoading=false` in both; `_navigateAfterLogin` → `/onboarding` if required else `/home`). Effects: H1 downgraded, H3 closed, wording corrected below |
| Symptom addressed | Possible persistent initial loading (R01/R03 context; R01 was backend/DB-port scope, distinct) |

## 1. Entry → initialization → auth/network → loading → first screen (line evidence)
- `main()` is synchronous: `runApp(MultiProvider([ThemeProvider, CacheProvider]))` — `flutter_project/lib/main.dart:31-41`. No `await`, no `WidgetsFlutterBinding.ensureInitialized()`; no splash/loading widget.
- Route entry: `initialRoute: '/auth'` — `main.dart:55`; static route table `/home`→legacy `HomeScreen` (`main.dart:58`) vs `/new-home`→`home_new.FlutterHomeScreen` (`main.dart:72-73`).
- First screen `AuthScreen.initState` does only `TabController` setup — `flutter_project/lib/screens/auth_screen.dart:45-56`; no async, no network; `_isLoading=false` at rest (`:34`); spinner appears only inside the submit button (`:709-717`).
- Submit path: singleton `AuthService` (`auth_screen.dart:40`) → `login` POST `/auth/login`, on `accessToken` sets token + persists to shared_preferences — `flutter_project/lib/services/auth_service.dart:19-32,165-171` via `ApiService.post`.
- Network: singleton `ApiService`, `baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:8080/api')` — `flutter_project/lib/services/api_service.dart:34-42`; multipart upload awaits `request.send()` with no timeout (`:708-709`).
- Root build watches only `ThemeProvider` (`main.dart:48`), so `CacheProvider` (DiskCache + ConnectivityService + janitor.start, `flutter_project/lib/providers/cache_provider.dart:21-32`) initializes lazily on first consumer, not at boot.

## 2. await / timeouts / error handling / recovery
- Grep (1 scoped textual search, `flutter_project/lib --include=*.dart`, exit 0): **zero `.timeout(` matches**. Manager inspection (`api_service.dart:104-170`) confirms get/post helpers directly `await` http get/post with no explicit timeout. Scope caveat: absence of `.timeout(` does not exclude alternate deadlines (client/proxy/OS-level); the gap applies to hang-class futures only, not error-class failures.
- `tryRestoreSession` (`auth_service.dart:125-139`): token → GET `/auth/me` → any error clears auth, returns false (conservative recovery). **No callers found in the scoped textual search** (definitions only, `:125,142`); dynamic/other invocation unverified — "dead code" is not claimed. `hasSavedSession` (`:142-145`) likewise has no found callers.
- Therefore boot performs no auth/network await: pre-login persistent loading cannot originate from the traced entry path at source level.

## 3. baseURL platform assumptions
- Default `http://localhost:8080/api` (`api_service.dart:37-40`); doc comment expects `--dart-define=API_BASE_URL` for deployed web/device builds. On Android emulator/device, localhost is the device itself (host reachable via 10.0.2.2 mapping only); on iOS device, localhost is the device. Whether any build actually passes `API_BASE_URL` is unknown (env/build configs not read).

## 4. Ranked source hypotheses (static; no runtime cause claimed)
- **H1 (revised: unverified environment hypothesis; was High).** Without an observed `API_BASE_URL` dart-define, device/emulator builds would target the device's own `localhost:8080` (`api_service.dart:37-40`). No device/build config observed and no runtime cause established — source-level possibility only. Manager inspection (`auth_screen.dart:160-218`): `_handleLogin` catches ApiException AND generic errors and resets `_isLoading=false` in both, so a connection failure does not itself prove spinner persistence; persistence would require a genuinely unresolved (hang-class) future.
- **H2 (Medium, hang-class only): no explicit request timeout.** Grep (0 matches) + manager inspection of get/post (`api_service.dart:104-170`) show no explicit timeout; alternate client/proxy deadlines not excluded by grep alone. A hung, never-erroring request could keep an awaited spinner indefinitely; error-class failures are caught in the login path.
- **H3 (CLOSED by manager-supplied evidence).** `_navigateAfterLogin` routes to `/onboarding` if required else `/home` (`auth_screen.dart:160-218`) — post-auth first screen is deterministic: legacy `HomeScreen` (`main.dart:58`) or onboarding. Residual (Low): post-login destination is the legacy home while a newer `/new-home` route exists (`main.dart:72-73`, body unread) — divergence risk only, no target ambiguity.
- **H4 (Low-Med): session-restore implemented but no callers found** (`auth_service.dart:125-145`; scoped textual search only — dynamic invocation unverified) → every boot lands on login; not itself a loading cause, but the auto-login/recovery path is not wired, so "existing app booted" evidence covers only the manual-login flow.
- **H5 (Low): lazy `CacheProvider`/DiskCache/ConnectivityService boot-blocking unknown** (`cache_provider.dart:21-32`; cache/ and `services/connectivity_service.dart` unread) — first consumer could stall on native platform-plugin init; unverified, flagged as gap.

## 5. Implemented vs historical vs unknown
- Implemented: sync `main`, static routes, singleton ApiService/AuthService, token persistence, restore path present but with no callers found in scoped textual search, no explicit request timeouts, localhost default.
- Historical: R01 backend P1000/P1001 startup incidents (backend scope — not the Flutter client); "loading" reports predate this trace.
- Unknown: bodies of ApiService get/post helpers (file middle truncated), AuthScreen login/navigation handlers (middle truncated), ConnectivityService behavior, cache/ drift init, post-login navigation target, any dart-define usage in build config.

## 6. Tests / config coverage (2 of the 8 paths)
- `flutter_project/test/widget_test.dart`: API contract asserts the **localhost default is expected** (`:74-80`) — i.e., the device-hostile default is locked in by a test; covers draft paths, PostCard callbacks, KYC journey (DI pattern `api:` param, `:290-342`). No boot, timeout, session-restore, or loading-state tests.
- `flutter_project/pubspec.yaml`: `http ^1.2.0`, `shared_preferences`, `connectivity_plus ^6.0.0`, `drift ^2.21.0`, `google_sign_in`, `sign_in_with_apple`; no flutter_native_splash; only other test is `test/disk_cache_test.dart` (filename-only, cache scope).

## 7. Opened paths and why (7 source paths + 1 scoped grep)
Ledger (manager-clarified: counts distinct source PATHS, not the grep command): **7 explicit paths** — 1. `flutter_project/lib/main.dart` (entry/routes) 2. `screens/auth_screen.dart` (first screen/loading) 3. `services/api_service.dart` (baseURL/defaults) 4. `services/auth_service.dart` (auth/recovery) 5. `providers/cache_provider.dart` (startup provider) 6. `pubspec.yaml` (config) 7. `test/widget_test.dart` (coverage). Plus **1 scoped textual grep** (`tryRestoreSession|hasSavedSession|.timeout(` over `flutter_project/lib --include=*.dart`): matched files = `services/auth_service.dart` only (`:125,:142`); output head limit (40) not reached, so the match list is complete; `.timeout(` had zero matches. The grep pattern-scanned all `*.dart` under the Flutter lib (including chat-adjacent screens) — no claim is made that chat files were untouched by the scan itself; no chat or other file was opened for analysis beyond the 7 paths; backend `src/` and `lib/matching/` were not in scope. Context docs read: control README, PROJECT-MAP, BOARD (MOBILE-BOOT-001/R03 rows), R01 audit, flutter-qa role card. No env/logs read.

## 8. Gaps / limitations
- Rev 2: error-handling branches and post-login navigation were closed by manager-supplied inspection (`api_service.dart:104-170`, `auth_screen.dart:160-218`), not executor reads — executor knowledge of those ranges is second-hand; treat as manager-attested.
- No runtime evidence possible under current scope; hypotheses are source-ranked, environment causes unverified. This is a truthful bounded account, not a completeness claim. Admin auth finding remains separately recorded/security-scoped (AUTH-SESSION-001) — not touched here.

## 9. Next bounded follow-up (no-start authority)
1. Optional static completion (~10 min, 2 paths, needs approval as new reads): `api_service.dart:105-260` residual helper bodies and `auth_screen.dart:104-260` remainder — mostly superseded by manager inspection; only residual branch paths remain.
2. Proposed test — **PROPOSAL ONLY, implementation NOT authorized here** (would require a new code-change authorization): follow the existing DI seam (`KycVerificationScreen(api:)` pattern, `test/widget_test.dart:290-307`) to inject `AuthService` into `AuthScreen`, then widget-test: submit → connection-error future → assert `_isLoading` resets and error is visible; plus a no-caller-found restore-wiring check. Sizes the hang-class spinner risk without touching product code.
3. Runtime-dependent diagnosis (device boot with/without `--dart-define=API_BASE_URL`, backend up) is **BLOCKED** pending renewed user scope — per board RUN-001 restriction; this report is not runtime certification.

## 10. Verdict
Rev 2 correction note (2026-10-26, manager review): H1 High → **unverified environment hypothesis** (no observed device/build config or cause; error-class failures are caught in the login path, so connection failure alone does not prove spinner persistence); H3 navigation ambiguity **CLOSED** via manager-supplied evidence; "dead code" reworded to "no callers found in scoped textual search (dynamic/other invocation unverified)"; grep scope qualified (alternate client/proxy deadlines not excluded; chat-adjacent files within scan scope, none opened); ledger corrected to **7 distinct source paths + 1 scoped grep** with complete match list. Budget: 7 distinct source paths, 1 scoped textual grep, 0 runtime actions, 0 code changes, attempts 1/3; Rev 2 added no new reads/tests/runtime/code. Findings are ranked source hypotheses, not root causes. Runtime cause unresolved → status **BLOCKED (runtime-dependent)**, not PASS; pending manager acceptance; not five-test-gate PASS.
