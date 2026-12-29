# AA5 — Web-only asset and configuration boundary

**Status:** `DOCUMENTARY ONLY / PROPOSAL_ONLY / BLOCKED`  
**Lane:** AB · **Specialist:** DashboardProbe · **Skill:** `neighborly-quality` 0.1.0

## Scope and pinned basis

This is a static boundary map for the **92 web entry-reachable** records already
identified in the accepted count reconciliation. It does not repeat that
reconciliation, select a web-only package, or establish a successful build.
It excludes admin, backend, migrations, rollback, values of environment
variables, secrets, and opening any URL.

| Pinned input | SHA-256 |
| --- | --- |
| Web-count reconciliation | `ae5c84ab374c6e54cf325e9b45b9f3acb69530820494087ad74dc756ce10fc1c` |
| QA of reconciliation | `33c6058f94c8d93c8a507836247d8976b4cf1b41d61752a0ba290e17958bfd53` |

## Statistically provable inputs

| Class | Path or name | Static evidence | Boundary result |
| --- | --- | --- | --- |
| HTML entry | `frontend/index.html` | module entry `/src/main.tsx` | required build input |
| Source/CSS entry | `frontend/src/main.tsx`, `frontend/src/index.css` | `main.tsx:3-5` imports Providers, App and CSS; CSS has Tailwind directives | required build input |
| Route chunks | `frontend/src/app/router.tsx` | literal `import()` specifiers at lines 10-40; no variable module-name import found | finite static source inputs, subject to package closure |
| CSS transform | `frontend/postcss.config.js`, `frontend/tailwind.config.ts` | PostCSS requires Tailwind and Autoprefixer; Tailwind supplies content/theme | required build configuration |
| Type/Vite configuration | `frontend/tsconfig.json`, `frontend/tsconfig.node.json`, `frontend/vite.config.ts` | `src` and `vite.config.ts` inclusion; Vite uses React plugin | required build configuration |
| Package metadata | `frontend/package.json`, `frontend/package-lock.json` | both regular local files exist | required metadata; compatibility/provenance unverified |
| Public environment name | `VITE_API_URL` | `frontend/src/lib/api.ts:5`; `frontend/src/store/authStore.ts:165` | optional public build/runtime name only; value deliberately not read |

No TypeScript `baseUrl`/paths, Vite `resolve.alias`, `publicDir`, custom
`envPrefix`, entry-reachable local image/font import, or `new URL(...,
import.meta.url)` reference was found in the inspected static surface. No
`frontend/public/` asset file was found. These observations do **not** prove
asset or package closure.

## Runtime and external boundary

| Class | Static evidence | Result |
| --- | --- | --- |
| API/browser session | default same-origin `/api` or optional `VITE_API_URL`; browser credentials in API client; Vite dev proxy for `/api` and `/uploads` at `frontend/vite.config.ts:8-16` | runtime dependency; no endpoint contacted |
| Browser/platform functions | reachable code uses geolocation, clipboard/share and popup windows | runtime/browser capability dependency |
| Remote fonts | `frontend/src/index.css:1` imports Google Fonts | external runtime dependency; URL not opened |
| Data-supplied media | social/profile/business/service/order/home render image/media URLs from application data | dynamic/external; host, integrity and availability unknown |
| External links and payment | `UtilityIconsRow.tsx` opens data-supplied links; `OnboardingWizard.tsx:940-955` opens a backend-supplied Stripe authorization URL | outside web-only non-payment option; not approved or verified |
| Constructed media location | `CreatePostModal.tsx:51` constructs a media host URL | dynamic/external availability unknown |

## Blocking cross-boundary condition and exact prerequisites

`frontend/tailwind.config.ts` scans `./admin/src/**/*.{ts,tsx}`. Therefore the
web root CSS scan still crosses into admin; a web-only package cannot be called
closed from the 92 reachable records alone.

| Unknown | Exact prerequisite to resolve it |
| --- | --- |
| Web-only CSS content closure | named frontend packaging owner decides whether the admin Tailwind scan is retained or replaces it with an approved web-only configuration; this note makes no configuration change |
| Package/build closure | separately authorized isolated web build using the exact lockfile after the input boundary is approved |
| Font/asset closure | owner decision: permit the external font dependency or provide approved pinned/local font assets |
| API, media and Stripe reachability | separately authorized runtime evidence; API/AA2 gates remain independent and held |

## Decision separation and handoff

The **web-only package is an option only**, not a build/release approval. The
required owner decisions are: (1) select web-only versus other application
scope, (2) name the frontend packaging owner for the Tailwind/admin boundary,
and (3) decide external-font policy. No independent executable task remains in
this narrow static scope until one of those decisions is made. AA2 remains
held. No test, build, runtime, Docker, DB, Stripe, network, CI or Git action
occurred.
