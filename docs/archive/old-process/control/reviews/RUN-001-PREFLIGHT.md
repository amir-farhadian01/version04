# RUN-001 — Independent preflight evidence

2026-10-26; checkout /home/amir/version04, branch chore/issue-4-visual-sync, HEAD d453f13; dirty working tree, no commit created. Earlier FIX003 frontend134test evidence retained; no source changes since that evidence observed in this preflight. Runtime owned by Cline RUN001A, not yet accepted.

Installed Node22.14.0 used for frontend build/admin build/lint. Root typecheck completed exit0 (initial shell PATH export emitted quoting errors before npm; this is not a compiler failure; corrected fixed PATH used for later commands).

- npm run typecheck (root): exit0.
- npm run lint (root): exit0;1 existing unused role warning in protected chat path, not changed.
- npm run build (frontend): exit0;1668modules, Vite8.2.2,2.38s bundling. Compilation/build evidence only.
- npm run build:admin (root): exit0;2541modules,1.68s bundling.
- npm run lint (frontend): exit0;1existing BusinessMessages hook dependency warning; protected chat-related path, not changed.
- frontend local vitest run --config admin/vitest.config.ts: exit0;1file2tests PASS; contract fixture unit tests, not live admin acceptance.

T2–T5 pending runtime fixture and actual independent checks. No product acceptance or release implied. No installs/provider changes/real-data writes. Built dist files are local generated artifacts.
\\wsl.localhost\Ubuntu\home\amir\version04\frontend\src\pages\business\OnboardingWizard.tsx FF5F8A5863842BCAE11FDC404C6BA8F516565280802DCFA2DDCE3D939F5B9371
\\wsl.localhost\Ubuntu\home\amir\version04\frontend\src\pages\business\__tests__\OnboardingWizard.payment.test.tsx B4C7952A09109F597A1F4A0B3045C24ED25EBE1A73997E25B5DC7621E01816C1

Flutter installed locally; flutter_project flutter analyze --no-pub exit0, zero analyzer issues. Initial flutter test --no-pub:13passed1failed, missing dynamic-library alias libsqlite3.so. ldconfig confirms existing libsqlite3.so.0. No package installed: scoped /tmp/version04-run001-libs/libsqlite3.so symlink to system library, LD_LIBRARY_PATH only for test command. Focused disk_cache_test rerun1PASS. Full suite under corrected environment and web build now running. This is environment correction, not a product-source fix.

Frontend explicit typecheck exit0. Flutter corrected full suite14PASS; flutter build web --no-pub --no-web-resources-cdn exit0,144.7s;Wasm dry-run succeeded. Codex starts its built static Flutter web fixture on loopback7357 for browser verification; Cline owns PostgreSQL/API only. No native/device acceptance inferred from web build.

Browser preflight: built Flutter web served locally7357; mobile390x844+desktop1440x900 screenshot capture, no pageerror, flutter-view present. Third-party requests blocked by test harness: fonts.gstatic.com and accounts.google.com. Visual inspection found missing text when Google font fallback unavailable; not accepted UI. FontManifest only icon fonts; theme references DM Sans/Space Grotesk without bundled fonts. Follow-up bounded offline-font packaging candidate after runtime task, not yet dispatched. React login smoke on5173: visible login form, no horizontal overflow390px, unauthenticated /app/home redirects to login, no pageerror; desktop/mobile screenshots captured. Initial smoke script strict selector matched two headings; corrected selector, not a product defect. Evidence screenshots currently /tmp/run001-{flutter,react}-auth-{mobile,desktop}.png. No live login acceptance yet.

RUN001 manager live checks: two synthetic users registered only in disposable DB, via POST auth/register; Cline notified to avoid attributing these rows to startup seeds. Login/profile/orders browser journey passed with no API4xx/5xx or pageerror in tested routes. API logout revocation failed under Redis-down; fix brief LIVE-LOGOUT001 prepared. Fixtures must remain running for independent verification. No production acceptance claimed.

Additional independent evidence2026-10-26: backend auth/security/JWT/CORS/location degradation subset4files30tests PASS (mock/fixture,not liveDB blanket). Expected negative production-origin validation stderr belongs to passing tests. Actual admin API9090 /api/admin/users denies customer403 and provider403,owner200. Actual workspace overview /api/workspaces/<id>/dashboard/overview returns provider-member200,unrelatedcustomer403,unrelatedglobalowner403. Synthetic fixtures manager-created only in disposable DB;full generated secret values never recorded. Security revocation case remains FAIL until LIVELOGOUT fix+fresh live replay.

Broad local UI navigation sweep23routes completed:10admin pages all loaded,no pageerror/no failed API;provider overview/services/staff/calendar loaded;provider packages GET service-catalog404;CRM/invoices/social404 confirmed duplicated mounts. Final customer activity/order navigation hit application API limiter429 after rapid sweep,not model/provider quota;no repeated HTTP retries performed and no security/rate-limit policy changed. Do not treat rate-limited routes as productPASS or an executor429. JSON evidence evidence/RUN-001/surface-sweep-before.json. Scoped retest only after observed limit window or owned backend restart for source fix.

T5 local original-runtime baseline per predeclared workload:10health p95=4.85ms,10authenticatedme p95=12.61ms,all200;single-user fixture only,not50concurrent30s/production load. Candidate comparison waits exact source acceptance+ownedrestart. Rawdurations evidence/RUN-001/t5-baseline.json. Screenshot artifact paths preserved in evidence/RUN-001/.500backendtests baseline passed50files;not evidence that real mount contracts or Redis-down logout passed.
