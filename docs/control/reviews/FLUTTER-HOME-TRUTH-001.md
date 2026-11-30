# FLUTTER-HOME-TRUTH-001 — executor handoff ledger (Cline/MobileGate)

Task: `FLUTTER-HOME-TRUTH-001` (+ manager notes R1/R2). Role: MobileGate per
`.agents/flutter-qa.md` via `.agents/cline-glm-executor.md`; gstack-standards/QA
adapters loaded. Executor: Cline/GLM session, cwd `/home/amir/version04`,
branch `chore/issue-4-visual-sync`. All commands run with
`LD_LIBRARY_PATH=/tmp/version04-run001-libs`, `--no-pub` everywhere.
No installs/dependencies/runtime starts/commits performed. Nothing staged.

## Attempt ledger (manager counting: R0 initial, R1 utility note, R2 final)

### R0 — initial delivery (attempt 1)
Source inputs read: `docs/control/tasks/FLUTTER-HOME-TRUTH-001.md`,
`routes/homeContent.ts` (contract source), `prisma/schema.prisma`
(HomeNewsArticle/UtilityLink), `lib/services/api_service.dart` (HOME methods),
`lib/main.dart`, `lib/screens/home_screen.dart` (legacy), `lib/screens/home/home_screen.dart`,
`lib/widgets/flutter_app_scaffold.dart`, existing tests. 5 of 8 source paths edited.

- `lib/screens/home_screen.dart`: 712-line legacy fabricated home (Amir/13C
  Sunny/Vaughan news/2840) replaced with 55-line role-aware thin wrapper around
  API-backed `FlutterHomeScreen` in shared `FlutterAppScaffold`; provider-only
  check preserved verbatim (`role != null && role.toLowerCase() == 'provider'`),
  now failure-safe with mounted guard.
- `lib/main.dart`: `/home` route only — redundant `ResponsiveScaffold` removed
  (wrapper owns chrome; FlutterAppScaffold includes ResponsiveScaffold).
- `lib/screens/home/home_screen.dart`: removed invented `_forecastStrip`/
  `_forecastItem` (25° Now/+1h/+2h/+3h fabrication); server-truth weather icon;
  honest home error card + Retry (news failure fatal, weather/alerts degrade);
  utility loading/error/stale-sequence guard; news tap → read-only delivered-
  content dialog; `_bannerExpandedNotifier` disposed.
- `test/home_truth_test.dart` (NEW): fake API server on ephemeral port +
  `HttpOverrides` proxy to existing `ApiService.baseUrl` — no api_service.dart
  change, no test hooks in app code, no backend runtime.
- `api_service.dart` NOT edited: `{data:[...]}` / `{data:{enabled:false,temp:null,
  condition:'Unavailable',icon:'❓',...}}` contract verified against
  `routes/homeContent.ts`; existing HOME parsing already correct → no defect.

Errors hit and fixed (R0):
1. Editor head-only replace left ~680 lines of legacy body orphaned → 164
   analyzer errors; truncated file to wrapper (55 lines). Fixed.
2. `.then((r) => news = r)` assignment-as-expression made catchError handlers
   non-void → 3 `body_might_complete_normally_catch_error` warnings; block
   bodies. Fixed.
3. First test run: pumpAndSettle timeouts + 2 wrong expectations (summary on
   card+dialog; banner absent under full-tab error card). Added loop-pump
   settle helper + proxy-mechanics unit test; expectations corrected. Fixed.

R0 verification (actual): `flutter analyze --no-pub` → "No issues found!";
`flutter test` → "+23 All tests passed!" (18 pre-existing + 5);
`flutter build web --no-pub --no-web-resources-cdn --no-wasm-dry-run` →
"✓ Built build/web".

### R1 — manager utility-clarification note (attempt 2)
- `_utilityLinkTile` `// Open URL` no-op → read-only link detail: validated
  http/https (`Uri.tryParse` + scheme + host) `SelectableText` URL + explicit
  `Copy link` via SDK `Clipboard` (`package:flutter/services.dart`, same pattern
  as `profile_screen.dart:1134`); honest disclaimer "Opening external sites is
  not available in this build…"; no pretend-open. NO url_launcher; grep
  confirmed absent in pubspec.yaml/lock.
- Fixtures aligned to manager PG55440: news `Synthetic Flutter CMS bulletin`
  with literal body `<script>not executable</script>`; banks link
  `Synthetic Flutter local information` → `http://127.0.0.1:5173/about`.
- Tests: literal script renders as plain text (never executed); valid-URL
  dialog with mocked `SystemChannels.platform` copy; invalid-URL honest
  non-openable (no Copy affordance). 1 fix: dialog Close scoped to
  AlertDialog (expanded panel also shows a panel "Close" label).

R1 verification (actual): analyze → "No issues found!"; `flutter test` →
"+25 All tests passed!"; build → "✓ Built build/web".

### R2 — manager final correction round (attempt 3, FINAL)
Manager regressions on built candidate: (1) shared FlutterAppScaffold passed no
`onItemTap` to BottomNav → all visible nav taps dead (Home tap sent no
request/retry); (2) thin wrapper lost accessible /profile entry; (3) Copy link
awaited Clipboard without catch. R2 adds `lib/widgets/flutter_app_scaffold.dart`
as an allowed edit path.

- `lib/widgets/flutter_app_scaffold.dart`: `_navRoutes` map (home→/home,
  explorer→/feed, activity→/activity, biz→/dashboard, profile→/profile) +
  `_handleNavItemTap(BuildContext, String)` — active-tab tap is a no-op (no
  duplicate push), unknown ids ignored, `Navigator.pushNamed` for the rest;
  callback passed to existing `BottomNav.onItemTap`. Restored Profile item
  (all roles — no role expansion). Biz filtering untouched (BottomNav filters
  `isBiz` by `showBizTab`).
- `lib/screens/home/home_screen.dart`: article dialog prefers
  `(article['body'] ?? article['summary'])`; Copy link wrapped in try/catch —
  success pops dialog + "Link copied" snackbar; failure keeps dialog with
  selectable address + visible "Couldn't copy the link. Select the address
  above and copy it manually." snackbar; never a false copy claim.
- `test/home_truth_test.dart`: `_RouteProbeObserver` (records
  `route.settings.name` on didPush) + named-route probe stubs — navigation
  tests assert real `Navigator.pushNamed`, not labels. New: nav destinations
  (/feed,/activity,/profile pushed; Profile entry present; Business hidden for
  anonymous; active-Home tap pushes nothing and never pushes '/home');
  provider role (`auth_user_data` json role=provider) sees Business → /dashboard
  probe; clipboard-failure (handler throws PlatformException) → visible error,
  dialog retained, no "Link copied". Fixture gains summary to prove body-over-
  summary preference (dialog shows literal script body; card keeps summary).

Errors hit and fixed (R2):
1. Compile error: `_handleNavItemTap` referenced `context` outside `build` in a
   StatelessWidget ("The getter 'context' isn't defined…") — test file failed
   to LOAD (`loading … [E]`, "Compilation failed"). Fixed by passing
   `BuildContext` explicitly and closing over it at the call site. (My earlier
   `tail -4` on analyze had truncated this error line — full output checked
   afterwards.)
2. `use_null_aware_elements` info in test helper → `[?navObserver]`. Fixed.
3. 1st full-suite run also surfaced a NEW `test/customer_dashboard_error_test.dart`
   in the tree (another owner, session/bootstrap follow-up work — 2 info-level
   lints). NOT in my allowed paths; untouched; remaining info is in that file.

R2 verification (actual, final):
- `flutter analyze --no-pub` → "1 issue found" — info
  `curly_braces_in_flow_control_structures` at
  `test/customer_dashboard_error_test.dart:20:17` (other owner's file; my
  paths clean).
- `flutter test` → "+30 All tests passed!" (20 pre-existing incl. the other
  owner's new file + 10 in home_truth_test).
- `flutter build web --no-pub --no-web-resources-cdn --no-wasm-dry-run` →
  "✓ Built build/web" (45.1s).

## Changed files (cumulative, all my edits)
- `flutter_project/lib/screens/home_screen.dart` (legacy → 55-line wrapper)
- `flutter_project/lib/screens/home/home_screen.dart`
- `flutter_project/lib/main.dart` (one route line)
- `flutter_project/lib/widgets/flutter_app_scaffold.dart` (R2 nav wiring + profile item)
- `flutter_project/test/home_truth_test.dart` (NEW, 10 tests)

Not touched: `api_service.dart`, MyPostsTab, auth service, categories,
onboarding, fonts, chat, backend, `src/`, `lib/matching`, pubspec (no
dependencies added; `M` flags on pubspec/api_service pre-date this task).

## Ownership stop / handoff
- Manager owns 7357 runtime, independent browser QA of CMS
  rendering/error/retry (PG55440) and the separate session-bootstrap task
  AFTER main.dart release — bootstrap NOT implemented here per brief.
- No all-five-gates claim; developer DONE pending manager + independent QA.
- No installs, no provider/permission changes, no commits/pushes/releases.
- Release file ownership back to manager with this ledger as the evidence of
  record. Executor stops here (FINAL attempt 3/3 delivered, no repeated
  failure class across rounds; every failure above is recorded with its fix).
