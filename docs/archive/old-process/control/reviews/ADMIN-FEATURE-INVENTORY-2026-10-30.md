# Admin feature inventory — 2026-10-30

Reviewer: admin_feature_audit / APIShield + DashboardProbe; static source audit only. No product edits, runtime start, DB writes, credentials, live KYC documents, payments or external calls. Verdict: **BLOCKED for complete requested admin acceptance**, with concrete existing capabilities and defects below. Static inspection is not PASS/live QA.

## Actual feature matrix

| Requested capability | Existing UI / API | Static conclusion / remaining live check |
| --- | --- | --- |
| Edit news | `/admin/home-content`, News tab; admin9090 `GET/POST /api/admin/home/news`, `PUT/DELETE /news/:id` | CRUD exists. Dates currently sent raw from datetime-local controls while Zod expects ISO datetime: likely400 when filled. Need real create/edit/read-public and archive invisibility cases |
| Edit links | `/admin/home-content`, Utility tab; `/api/admin/home/utility-links` CRUD on shared `UtilityLink` model | Reachable existing UI, do not rebuild another links page. Separate `UtilityLinks.tsx` uses `/api/admin/utility-links` archive/restore but is not imported/routed/sidebar-linked |
| Edit banners/home content | Same page: banners, alerts, weather, traffic; `/api/admin/home/*` | Banner create sends `subtitle:null` but create schema only optional string (not nullable): likely400 with blank subtitle. Dates have same datetime-local mismatch. Weather/traffic can carry credentials; exclude from response dumps/screenshots |
| Edit subscriptions | No Subscription/plan/billing model, API, admin page or navigation found by targeted source search | Missing actual feature, Payments page is transactions/refund/payout, not subscription editing. Need explicit plan model/entitlements/pricing/currency/billing/cancellation contract; never enable real recurring Stripe merely from this UI request |
| Check business KYC | `/admin/kyc`, Level3 Business; `/api/admin/kyc/business`, `/:id`, `/:id/review`, `/:id/components/:component/review` | UI supports separate registration/insurance approval and overall approve/reject/resubmit; overall approve disabled until both components approved. Verify same rule server-side, audit and role denials with synthetic fixtures |
| Check personal KYC | `/admin/kyc`, Level2 Identity; `/api/admin/kyc/personal`, `/:id`, `/:id/review` | Table lists records only; renderCommonTable has no document/detail/review controls although backend review exists. This is a functional UI gap, not a completed KYC workflow |
| Basic verification | Level1 Email & Phone (internal tab key level0); `/api/admin/kyc/level0`, POST `/:userId/acknowledge` | UI displays email/phone/address and acknowledgement; acknowledgement is not identity/business approval |
| Private document access | `/api/kyc/v2/documents/:id/access` then signed content URL | Mounted on admin9090. UI accepts only `kyc-document://` references. Backend permits document owner or owner/platform_admin/support, signature expires300seconds. Finance is in generic isAdmin but not document-access adminRoles: respect existing distinction, do not broaden permissions |

## High-priority defects / safety issues

1. **Admin date contract:** `frontend/admin/src/pages/HomeContent.tsx:357–430` sends banner `startDate/endDate` and news `publishedAt/scheduledAt/expiresAt` as raw local strings. `routes/adminHomeContent.ts:15–64` uses `z.string().datetime()`. A selection such as `2026-10-30T12:30` has no timezone and is rejected by that contract. Edit prefills `.slice(0,16)` on UTC values without converting to local time, also risking timezone shifts. Minimal repair: shared tested local-input↔ISO serializer, nullable fields matching actual schemas, no backend policy changes; independently verify browser and stored timestamp.
2. **Blank banner subtitle:** create payload always includes `subtitle: bannerForm.subtitle || null`, while banner create validator does not accept null; update validator does. Confirm with one safe synthetic POST before fixing payload to omit optional subtitle or using an explicitly reviewed matching contract.
3. **News detail publication leak:** list `GET /api/home/news` filters active/nonarchived, publishedAt<=now, expiry. Detail `GET /api/home/news/:id` currently checks only missing/archived. A known draft/inactive/future/expired article ID may be returned publicly. Reproduce using synthetic IDs, then use the same publication predicate on list and detail. No real unpublished content inspection needed.
4. **Settings credentials exposure path:** source of `/api/admin/config` returns flattened Stripe secret/webhook fields and integrations; Settings.tsx stores/renders the returned fields. Do not dump endpoint bodies or screenshots, do not fetch real settings during this audit. Report field-presence/role denial with dummy synthetic data only; credential policy changes require separate reviewed scope.
5. **No actual subscription product contract:** missing feature must remain visible in launch board. A plan-card content editor and a recurring billing implementation are separate deliverables; do not label informational editing as live subscriptions.

## Exact minimal implementation scopes for coordinator

- **ADMIN-CONTENT-CONTRACT-001:** `frontend/admin/src/pages/HomeContent.tsx`, small adjacent serializer helper + focused tests; optional existing contract tests. Fix only local/ISO dates and blank optional fields, show errors, keep form values; no credential settings/roles/schema changes. Add regression for create+edit, timezone round trip, empty date, blank subtitle, server rejection.
- **NEWS-PUBLIC-VISIBILITY-001:** `routes/homeContent.ts` plus focused test; public detail publication predicate consistent with existing list; tests active-now200, inactive/draft/future/expired/archived404. This preserves existing publication intent; no new authentication policy or schema.
- **ADMIN-KYC-PERSONAL-001:** `frontend/admin/src/pages/Kyc.tsx` and focused tests; reuse existing personal detail/review endpoints, preserve business logic/components and private-reference handling, require notes for reject/resubmit per server. No actual KYC data use, no role broadening, no backend approval policy changes.
- **ADMIN-SUBSCRIPTIONS-001:** remains contract decision pending; document plans/entitlements and define whether user means editable plan content or active customer subscriptions before schema/payment changes. Existing `/admin/payments` is not sufficient evidence of this capability.

## Existing test surface and appropriate commands (not executed by this reviewer)

From repository root, installed Node22/npm only:
`./node_modules/.bin/vitest run --config vitest.backend.config.ts routes/admin.security.test.ts routes/kycBusiness.test.ts routes/kycDocuments.test.ts`
From `frontend/`:
`./node_modules/.bin/vitest run --config admin/vitest.config.ts src/pages/Kyc.contract.test.ts`
`npm run build:admin`
Kyc.contract currently has only2 pure helper/status tests, not live business approval, private document access or personal-review UI tests. kycDocuments.test covers signature helper only. No existing focused adminHomeContent route/UI tests discovered in narrow inventory.

Parent-owned live QA should target isolated fixtures, admin9090 and publicAPI8080: owner login, create/edit safe example.invalid link, create/edit published synthetic news with valid ISO dates, verify public appearance, test400 invalid input, verify customer/provider403 and anonymous401, synthetic business KYC component ordering + review audit, personal listing/detail/review UI, denied/expired private document reference. Do not exercise refunds/payout/real subscription charges or export actual KYC PII. Admin API rate limit30/min: serial bounded probes, no rapid whole-dashboard sweep.

## Sources inspected

`frontend/admin/src/router.tsx`, `components/AdminLayout.tsx`, `pages/{HomeContent,UtilityLinks,Kyc,Kyc.contract.test,Settings,Payments}.tsx` (test extension `.ts`), `lib/api.ts`; `routes/{adminHomeContent,adminUtilityLinks,adminKyc,adminPayments,homeContent,utilityLinks,kycDocuments,admin}.ts`; relevant `server.ts` mounts, schema model/search results, `lib/auth.middleware.ts`, current role cards/control/skill. Generic isAdmin = owner/platform_admin/support/finance; standalone utility router = platform_admin only. No authorization change is inferred from UI visibility.

## Coordinator follow-up: exact synthetic KYC and legal reuse contracts

Personal KYC list defaults status=pending; use status=all for all fixture states (actual enum: draft, pending, approved, rejected, resubmit_requested; submitted is not valid). Response `{page,pageSize,total,rows}`, with submission fields and nested user{id,email,displayName,phone,isVerified}. GET personal/:id returns row plus auditHistory. POST personal/:id/review body action approve|reject|request_resubmit and optional note; reject/resubmit require nonblank note400. Success `{success:true,submission}`; approve additionally sets user.isVerified=true, mirrors legacy KYC and writes audit+notification. Do not infer that rejecting a previously approved record resets user.isVerified: current function only explicitly updates it on approve; this requires policy/security review if retesting prior approvals, not an automatic scope expansion.

Safe parent-owned disposableDB fixture: KycPersonalSubmission required userId,declaredLegalName,idDocumentType,idFrontUrl,selfieUrl; use synthetic references and pending status, never real document/ID numbers. BusinessKycSubmission required userId,schemaVersion,answers JSON,uploads JSON; companyId optional but needed to verify company status; set pending,submittedAt and synthetic company. Actual table component columns must exist. Overall business approve409 until registrationReviewStatus AND insuranceReviewStatus bothapproved. ComponentPOST business/:id/components/registration|insurance/review uses action approve|reject and note forreject. Never invoke run-inquiries during offline QA; it may use external providers.

Legal reuse: routes/admin.ts475–497 contains only admin GET/POST `/api/admin/legal-policies`; POST body{title,content,version?}, model{id,title,content,version?,updatedAt}. No update endpoint, public consumer, slug/type/status/effective/published fields found. Separate admin GET/POST `/api/admin/pages` stores slug/content/status(defaultdraft), also no discovered public consumer. Existing storage is not a functioning public Terms/About/Contact feature. Never expose arbitrary draft policy rows as published legal terms. Parent/legal team should choose explicit published content contract or bounded static public pages with truthful company/contact details; publication approval and legal content version need visible provenance.

## Independent follow-up: public information implementation and real synthetic KYC HTTP

Checked 2026-10-30T04:19:56Z. Checkout HEAD d453f136834515f2b9b0786e7e56e5a5e837b24f plus in-progress uncommitted implementation; this is not a release revision acceptance. No product source edits by this reviewer.

### Public information static review

Read routes/publicPages.ts, its server.ts public mount, frontend InformationPage/PublicInfoLinks, router aliases, SimpleLayout footer and HomePage placement, admin PublicPages.tsx and completed router/AdminLayout wiring. Public GET /api/pages/:slug restricts to about/contact/terms/privacy and status=published; selects only title/slug/content/lastEdit. Unknown or unpublished pages404. React renders content as escaped plain text; no raw HTML path was found. Public aliases are unauthenticated under SimpleLayout. Admin editor is reachable at /admin/pages and sidebar Public Pages. Loading/retry/stale-request behavior is covered in implementation. These are STATIC observations; this reviewer did not run legal/browser tests. Parent owns independent legal test/build evidence.

Concrete limitation: placeholder publication validation is client-side in PublicPages.tsx; existing admin Page POST/PUT endpoints do not enforce equivalent server content/status validation. A direct authorized API request can publish placeholder/whitespace text. If publication-readiness enforcement is a requirement, enforce it server-side and test directAPI publication rejection. This is not an unauthenticated privilege bypass. No structured legal version/effective-date/acceptance capture exists; UI accurately discloses publication does not record consent. Legal text and operator details still require business/legal approval; do not label publication as legally accepted.

### Actual KYC HTTP and persistence results

Targets were already running isolated API8080/admin9090 and explicit disposable PostgreSQL127.0.0.1:55440/neighborly_run001. Read only synthetic credentials from /tmp/run001-fixtures.json in memory; no tokens/passwords printed. Created separate synthetic user/company/personal/business submissions with no real documents, ID numbers or uploaded files. No restart, inquiry provider, Settings fetch, payment call or installation. Synthetic rows retained as evidence; no cleanup/deletion performed.

14 admin HTTP requests and four persistence/assertion checks PASS:

| Check | Actual |
|---|---|
| Anonymous personal list / authenticated customer list | 401 / 403 |
| Owner personal list scoped to synthetic user | 200; fixture row present |
| Personal invalid action / reject without note / resubmit blank note | 400 / 400 / 400 |
| Personal request_resubmit then approve | 200 / 200; synthetic user.isVerified=true |
| Business overall approve with no approved components | 409 |
| Registration component approve then overall approve | 200 then409 while insurance pending |
| Insurance component reject with blank note | 400 |
| Insurance component approve then overall approve | 200 / 200; synthetic company.kycStatus=verified |
| Audit persistence | five review audit records |

Synthetic IDs: user cmvugrax20000vjlp8dgkxsaj; company cmvugraxi0002vjlpkdhgpckv; personal cmvugraxr0004vjlpil2av8ab; business cmvugray70006vjlpp08q5pk3. Credential-free exact response-code evidence copied beside this report as ADMIN-KYC-HTTP-2026-10-30.json. Reproduction script is temporary /tmp/admin-kyc-http-2026-10-30.cjs; rerunning creates new synthetic rows, so avoid unnecessary reruns. Initial login attempt returned400 because reviewer sent email instead of existing login property; corrected before fixture creation, not an application defect.

Limits: API workflow guards/persistence verified, not actual identity/document authenticity, document download/privacy, expiration behavior, real business inquiries, personal review UI, all role combinations, or production behavior. Existing personal UI lacks review controls. Previously-approved rejection flag policy remains untested/undecided. Synthetic approval proves API transitions, not KYC adequacy. No five-gate or ACCEPTED_VERIFIED product verdict is implied.
