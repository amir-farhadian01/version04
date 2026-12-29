# ADMIN-CONTENT-001 — Report (executor: Cline/GLM, 2026-10-30)

**Scope honored:** only `routes/homeContent.ts`, `frontend/admin/src/pages/HomeContent.tsx` edited; new tests `routes/homeContent.test.ts`, `frontend/admin/src/pages/HomeContent.test.ts`; this report. No restart/install/.env/secrets/commit. Runtime untouched: API 8080, admin 9090, PG 55440 still manager-owned.

## Backend fix — news publication boundary (privacy gap)
- `GET /api/home/news/:id` used `findUnique` + archived-only check → unpublished/inactive/future/expired returned 200.
- Added shared exported predicate `publishedNewsWhere(now)` (isActive, archivedAt:null, publishedAt<=now, non-expired) in `routes/homeContent.ts`; list spreads it (identical prior behavior) and detail does `findFirst({ where: { id, ...publishedNewsWhere(new Date()) } })` → 404 otherwise. No schema/permission/role change.

## Frontend fix — transport + contracts (HomeContent.tsx)
- Exported pure helpers: `convertLocalDateInput` (datetime-local → ISO; blank → null; invalid → ok:false+field label), `isoToLocalInput` (persisted ISO → local datetime-local, not naive UTC slice), `buildBannerPayload`/`buildNewsPayload`/`buildAlertPayload`, `isInvalidLocalDateInput`.
- Handlers banner/news/alert: build+validate BEFORE any POST — invalid date sets `setError` (role="alert"), modal stays open, inputs preserved, zero network call. Reused existing `getApiError` from `lib/api.ts` so server `data.error`/`data.message` errors are preserved verbatim.
- Blank banner subtitle: create omits the key (non-nullable create schema); update sends null (nullable clear contract). Dates normalized for banner(start,end), news(published,scheduled,expires), alert(expires).
- Edit population: naive `.slice(0,16)` UTC replaced with `isoToLocalInput` (banner x2, news x3, alert x1) — roundtrips same instant in viewer TZ.
- Accessibility: `role="alert"` on error banner; `aria-invalid` on all 5 datetime-local inputs.

## Verification evidence (Node 22 v22.14.0, local deps only)
- `npx vitest run routes/homeContent.test.ts` → **9/9 passed**: predicate unit cases; detail 200 published; 404 missing/unpublished/inactive/future/expired/archived; list returns only published + passes shared where (mock prisma implements Prisma where-semantics, so old findUnique wiring would fail).
- `npx vitest run --config admin/vitest.config.ts` (frontend/) → **4 files, 25/25 passed** (incl. 3 pre-existing admin suites — no regression): exact news body deep-equal (datetime-local→`2026-10-30T12:00:00.000Z`), TZ-pinned roundtrip UTC + America/New_York, blank-subtitle omit-on-create / null-on-update, invalid-date aborts, getApiError server-error precedence.
- `npx tsc --noEmit` root → exit 0; `frontend/admin` tsc → exit 0; `npx eslint routes/homeContent.ts routes/homeContent.test.ts` → exit 0 (pre-existing TS-version warning only); `npx vite build` (admin) → built OK.
- Baseline gaps each covered by a named failing-if-reverted assertion: newsDatetimeLocal 400, bannerBlankSubtitle 400, detail 200 privacy gap.

## Limits / pending (DONE is pending manager QA)
- Runtime NOT restarted → live API 8080 still runs pre-fix code; live replay (raw datetime-local POST → 201, blank-subtitle banner POST → 201, non-published detail → 404) must be replayed by manager after diff review + restart. Endpoint strings unchanged (`POST/PUT /admin/home/news|banners|safety-alerts` via axios base `/api`), verified by diff, exercised live only after restart.
- JS Date engine leniency (e.g. `2026-02-30` → Mar 2) is undetectable; browser datetime-local cannot emit such values — noted, no guard added.
- No admin Settings/config/secret touched; no weather/config API-key changes; synthetic-only, no ledger reset, no KYC touched.
