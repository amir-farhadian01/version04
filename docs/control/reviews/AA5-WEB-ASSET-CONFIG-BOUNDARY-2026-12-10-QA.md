# AA5 — QA Acceptance: web-only asset and configuration boundary

**Verdict:** `ACCEPTED_STATIC` — documentary static-boundary accuracy only. This is not web-only package approval, a build/release/runtime acceptance, or five-gate acceptance.

## Exact reviewed artifact and pinned basis

| Input | SHA-256 | Result |
| --- | --- | --- |
| `AA5-WEB-ASSET-CONFIG-BOUNDARY-2026-12-10.md` | `7c2677920621f19a21caca84664b3834eebe11496fe4430b694dc079ae92eafb` | Hash matched before review. |
| Web-count reconciliation | `ae5c84ab374c6e54cf325e9b45b9f3acb69530820494087ad74dc756ce10fc1c` | Hash matched; its reconciled web baseline is 92 entry-reachable records within 117 web rows (`92 + 25`). |
| QA of reconciliation | `33c6058f94c8d93c8a507836247d8976b4cf1b41d61752a0ba290e17958bfd53` | Hash matched; it accepts that arithmetic only as static documentary evidence. |

## Independent static checks

- `frontend/index.html` names `/src/main.tsx`; `frontend/src/main.tsx` imports the providers, app, and `index.css`. The CSS entry contains the Tailwind directives. The router uses literal `import()` specifiers in the inspected route table; this supports a finite static source boundary, not dependency or build closure.
- `frontend/postcss.config.js` declares Tailwind and Autoprefixer. `frontend/tsconfig.json`, `frontend/tsconfig.node.json`, and `frontend/vite.config.ts` support the stated source/config boundary. No TypeScript `baseUrl`/`paths`, Vite `resolve.alias`, `publicDir`, or custom `envPrefix` setting was present in the inspected configuration. The specified package metadata files are present.
- Only the public name `VITE_API_URL` was inspected in `frontend/src/lib/api.ts` and `frontend/src/store/authStore.ts`; no environment-file or value was read. The default `/api`, Vite `/api` and `/uploads` proxy configuration, browser credentials, remote Google Fonts import, browser capabilities, data-supplied media, data-supplied links, backend-supplied Stripe authorization URL, and constructed media host are correctly classified as runtime, external, or dynamic dependencies rather than web-only closure proof.
- `frontend/tailwind.config.ts` explicitly contains `./admin/src/**/*.{ts,tsx}` in its `content` list. The artifact accurately identifies this as an admin cross-boundary CSS scan and correctly refuses to call a web-only package closed from the 92 records.
- The document does not approve a web-only selection, build, release, CI, backend, admin, migration, database, Docker, rollback, Stripe flow, or runtime action. Its stated separation from AA2 remains intact.

## Limitations and handoff

Only the named documentary artifact, its non-sensitive pinned metadata, and the cited static web/config source metadata were inspected. No URL was opened and no network, environment value/secret, test, build, runtime, DB, Docker, Stripe, CI, or Git action occurred. T1–T5 are **not run / not applicable** to this documentation-only acceptance. Static inspection does not establish package, asset/font, dependency, output, API/media/payment, browser, or release closure.

**Next owner:** the named frontend packaging owner must decide the Tailwind/admin content boundary; Amir must select application scope and external-font policy. After those decisions, ReleaseGuard owns any separately authorized isolated web-build and packaging evidence. AA2 remains held; no QA verdict here clears its API-contract or other gates.
