# Current coordination board

Updated: 2026-10-25. Status words: READY, IN_PROGRESS, NEEDS_REVISION, BLOCKED, ACCEPTED_STATIC, ACCEPTED_VERIFIED. No task becomes verified from a narrative alone.

| ID | State | Owner | Outcome / dependency |
| --- | --- | --- | --- |
| GOV-001 | ACCEPTED_STATIC | Codex coordinator | central/project operating entry, map, roster and history created; procedural controls, not enforcement |
| GOV-002 | IN_PROGRESS | Company Gateway peer owners | [Local governance and tool rollout](gateway/IMPLEMENTATION.md); Gateway static checks, isolated fixture and runtime safety review tracked separately. |
| GOV-002-CRM | ACCEPTED_STATIC | Codex Desktop executor; Dot independent reviewer | [Executor record](gateway/CRM-PILOT-2026-12-06.md) and [independent review](reviews/GOV-002-CRM-2026-12-06.md); CRM policy reconciled, runtime unverified. |
| GOV-003 | ACCEPTED_STATIC | Company Orchestrator executor; Dot independent reviewer | [Four circles and nine seats](gateway/agents/OPERATING-STRUCTURE.md); [independent review](reviews/GOV-003-2026-12-06.md). No runtime activation. |
| GOV-003-HANDOFF | ACCEPTED_STATIC | Dot author; Codex Desktop independent reviewer | [Handoff map](gateway/agents/HANDOFF-MAP.md); existing 4 circles and 9 seats preserved, ownership, on-demand routes and approval boundaries checked. No automation or app test. |
| APP-ORDERS-REFRESH | BOUNDED_WIDGET_PASS | MobileGate / Codex Desktop; independent Dot | [Local review](reviews/APP-ORDERS-REFRESH-2026-12-06.md): 7/7 synthetic widget tests, device and E2E unverified. |
| APP-ANDROID-BUILD-001 | BOUNDED_DEBUG_BUILD_PASS | MobileGate / Codex Desktop; independent Dot | [Offline APK evidence](reviews/APP-ANDROID-BUILD-001-2026-12-06.md); device and backend target unverified. |
| BACKEND-PILOT-001 | BOUNDED_CONTRACT_TEST_PASS | APIShield / Codex Desktop; independent Dot | [Independent review](reviews/BACKEND-PILOT-001-2026-12-06.md): 110/110 focused checks, approved isolated PostgreSQL and native evidence pending. |
| BACKEND-PILOT-PG-001 | BOUNDED_POSTGRES_PASS | APIShield + ReleaseGuard / Codex Desktop; independent Dot evidence review | [Evidence review](reviews/BACKEND-PILOT-PG-001-2026-12-06.md): 2/2, persisted selection and both API reads verified; request creation, eligibility and native pending. |
| BACKEND-PILOT-004 | BOUNDED_BACKEND_PASS | Dot implementation; independent API/data and consumer design reviews | [Outcome contract and checks](reviews/BACKEND-PILOT-004-2026-12-06.md); 143 focused tests and isolated migration smoke passed. Client UI and deployment pending. |
| BACKEND-PILOT-005 | BOUNDED_BACKEND_PASS | Dot implementation; API/data design review | [Capacity and retry](reviews/BACKEND-PILOT-005-2026-12-06.md); 145 focused tests and isolated Prisma concurrency proof. Client support pending. |
| BACKEND-PILOT-006 | BOUNDED_BACKEND_PASS | API/data | [Capacity eligibility and real DB replay](reviews/BACKEND-PILOT-006-2026-12-06.md); 146 focused + 2 PostgreSQL tests passed; slot concurrency, CRM and release pending. |
| BACKEND-PILOT-007 | FAIL_LAST_SLOT_GATE | API/data and Product/QA review | [Concurrent capacity report](reviews/BACKEND-PILOT-007-2026-12-06.md): 2 matched orders, 1 reservation; block scheduled direct booking launch. |
| BACKEND-PILOT-008 | BOUNDED_DIRECT_LAST_SLOT_PASS | APIShield / distinct API data and Product UX static review | [Evidence](reviews/BACKEND-PILOT-008-2026-12-06.md): one 200, one saved 409, durable owner reads and retry. CRM/privacy, other booking writers, contention and frontend/release acceptance remain open. |
| BACKEND-PILOT-009 | BOUNDED_CRM_WORKSPACE_PASS | APIShield / independent static peer | [CRM boundary evidence](reviews/BACKEND-PILOT-009-2026-12-06.md): scoped customer contact/history and notes; synthetic PostgreSQL 4/4. Existing role rules and manual billing remain separate. |
| BACKEND-PILOT-010 | BOUNDED_REDIS_SLOT_PASS | APIShield | [Evidence](reviews/BACKEND-PILOT-010-2026-12-06.md): namespace repair and 4/4 isolated Redis/PostgreSQL tests. Shared capacity, legacy rollout and release checks remain open. |
| BACKEND-PILOT-011 | BOUNDED_SELECTION_RACE_PASS | APIShield / independent static peer | [Evidence](reviews/BACKEND-PILOT-011-2026-12-06.md): two simultaneous owner choices, one selection/audit/event and one 409; all-writer lifecycle work remains open. |
| BACKEND-PILOT-012 | IMPLEMENTED_PENDING_QA | APIShield executor | [Evidence](reviews/BACKEND-PILOT-012-2026-12-06.md): one provider reply/audit/event; 593 backend and 6 isolated tests passed; independent and cross-writer gates open. |
| BACKEND-PILOT-013 | IMPLEMENTED_PENDING_QA | APIShield executor | [Evidence](reviews/BACKEND-PILOT-013-2026-12-06.md): workspace and order invite writers preserve one reply; 9 isolated tests; independent acceptance open. |
| BACKEND-PILOT-014 | IMPLEMENTED_PENDING_QA | APIShield executor | [Evidence](reviews/BACKEND-PILOT-014-2026-12-06.md): matched inbox order and attempt stay coherent under concurrent replies; 10 isolated checks; independent acceptance open. |
| BACKEND-PILOT-015 | BOUNDED_MIGRATED_API_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-015-2026-12-06.md): full clean migration replay, no Prisma schema drift, 10 isolated API tests; independent acceptance open. |
| BACKEND-PILOT-016 | IMPLEMENTED_PENDING_QA | APIShield executor | [Evidence](reviews/BACKEND-PILOT-016-2026-12-06.md): walk-in and direct share a daily guard; 11 isolated checks passed, quote policy and independent review open. |
| BACKEND-PILOT-017 | BLOCKED_PARTIAL | Gateway coordinator | [Gate handoff](reviews/BACKEND-PILOT-017-2026-12-06.md): quote policy requires owner decision; continue CRM and isolated reliability checks. |
| BACKEND-PILOT-018 | BOUNDED_QUERY_PLAN_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-018-2026-12-06.md): scoped synthetic capacity query comparison supports index review; no migration or independent T5 acceptance. |
| BACKEND-PILOT-019 | BOUNDED_CURRENT_CRM_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-019-2026-12-06.md): 4/4 current CRM HTTP/Prisma regressions on clean migrated PostgreSQL; independent gates remain open. |
| BACKEND-PILOT-020 | BOUNDED_REDIS_UNAVAILABLE_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-020-2026-12-07.md): one persisted confirmation across direct/walk-in with cold Redis absent; independent T5 and other failure modes remain open. |
| BACKEND-PILOT-021 | BOUNDED_CURRENT_T1_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-021-2026-12-07.md): 593 backend tests passed, 2 skipped, typecheck/lint exit 0; exact current fingerprint, not release acceptance. |
| BACKEND-PILOT-022 | BOUNDED_READINESS_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-022-2026-12-07.md): correct readiness for absent, empty and migrated PostgreSQL; independent and client gates remain open. |
| BACKEND-PILOT-023 | BOUNDED_CURRENT_FLUTTER_HTTP_PASS | MobileGate / APIShield executor | [Evidence](reviews/BACKEND-PILOT-023-2026-12-07.md): real Flutter HTTP client login, scoped read and durable selection in isolated Chrome/API/PostgreSQL; UI and independent QA not accepted. |
| BACKEND-PILOT-024 | BLOCKED_TEST_HARNESS | MobileGate / APIShield executor | [Evidence](reviews/BACKEND-PILOT-024-2026-12-07.md): browser harness reused the singleton token across personas; current T3 visual gate remains open. |
| BACKEND-PILOT-025 | BOUNDED_NATS_UNAVAILABLE_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-025-2026-12-07.md): real provider reply and customer selection persisted without NATS; 40 warm reads passed; independent T5 remains open. |
| BACKEND-PILOT-026 | BOUNDED_UNPAID_CANCEL_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-026-2026-12-07.md): owner cancel persists, sequential retry rejected, one audit and no ledger rows. Independent review open. |
| BACKEND-PILOT-027 | BOUNDED_CANCEL_RELEASE_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-027-2026-12-07.md): cancellation released the Redis slot and a later walk-in persisted on the same daily cap. Independent review open. |
| BACKEND-PILOT-028 | IMPLEMENTED_PENDING_QA | APIShield executor | [Evidence](reviews/BACKEND-PILOT-028-2026-12-07.md): guarded unpaid cancellation, one focused mocked conflict and two disposable positive replays; 594 backend checks passed. |
| BACKEND-PILOT-029 | BOUNDED_CANCEL_CONTRACT_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-029-2026-12-07.md): unpaid cancellation superseded the current contract version, cleared its pointer, and made no ledger entry. |
| BACKEND-PILOT-030 | BOUNDED_READINESS_RECOVERY_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-030-2026-12-07.md): initial PostgreSQL readiness recovered in the same API process after schema migration; independent acceptance open. |
| BACKEND-PILOT-031 | BLOCKED_PARTIAL | Gateway coordinator | [Independent QA handoff](reviews/BACKEND-PILOT-031-2026-12-07.md): current backend test fingerprint confirmed; exact client, independent verification and fixed-time quote policy remain open. |
| BACKEND-PILOT-032 | BOUNDED_CURRENT_NATS_UNAVAILABLE_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-032-2026-12-07.md): current offer selection persisted with NATS absent; 40 warm reads passed at p95 16.89 ms. Independent acceptance open. |
| BACKEND-PILOT-033 | BOUNDED_CURRENT_FLUTTER_HTTP_PASS | MobileGate / APIShield executor | [Evidence](reviews/BACKEND-PILOT-033-2026-12-07.md): real Flutter HTTP consumer verified on current order route; visual and independent gates remain open. |
| BACKEND-PILOT-034 | IMPLEMENTED_PENDING_QA | APIShield executor | [Evidence](reviews/BACKEND-PILOT-034-2026-12-07.md): owner-approved fixed-time quote capacity guard, 596 backend tests and isolated durable 409/200; independent QA open. |
| BACKEND-PILOT-035 | BOUNDED_QUOTE_DAILY_CAP_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-035-2026-12-07.md): a free minute on a full provider day returned 409 and left quote/order open. |
| BACKEND-PILOT-036 | BOUNDED_MIXED_QUOTE_WALK_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-036-2026-12-07.md): concurrent fixed quote and walk-in used only one daily place in the observed ordering. |
| BACKEND-PILOT-037 | BOUNDED_CURRENT_FLUTTER_PASS | MobileGate / APIShield executor | [Evidence](reviews/BACKEND-PILOT-037-2026-12-07.md): exact-current real HTTP test and seven browser widget tests with mocked API; integrated visual and independent gates open. |
| BACKEND-PILOT-038 | BOUNDED_DIRECT_FIXED_QUOTE_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-038-2026-12-07.md): 2/2 isolated HTTP cases, one durable confirmation each; quote-first parallel and direct-first ordered outcomes. Integrated client 409 and independent gate remain open. |
| BACKEND-PILOT-039 | BOUNDED_FLUTTER_CAPACITY_RECOVERY_PASS | MobileGate / APIShield executor | [Evidence](reviews/BACKEND-PILOT-039-2026-12-07.md): real HTTP 409 shown in Chrome widget; both offers remained selectable; alternative 200 and contracted SQL. No screenshot/native or independent verdict. |
| BACKEND-PILOT-040 | BOUNDED_CURRENT_WEB_BUILD_PASS | MobileGate executor | [Evidence](reviews/BACKEND-PILOT-040-2026-12-07.md): current Flutter web app compiled with a disposable loopback target; packaged browser/runtime and independent acceptance still open. |
| BACKEND-PILOT-041 | PACKAGED_LOGIN_PASS_ORDERS_UNVERIFIED | MobileGate executor | [Evidence](reviews/BACKEND-PILOT-041-2026-12-07.md): compiled web client logged in and rendered Orders loading; two list reads 200, but navigation harness never opened detail. Independent review remains open. |
| BACKEND-PILOT-042 | BOUNDED_PACKAGED_VISUAL_RECOVERY_PASS | MobileGate / APIShield executor | [Evidence](reviews/BACKEND-PILOT-042-2026-12-07.md): compiled web login/Orders/detail, 409 visible, alternate 200 and contracted SQL. Mobile viewport screenshots; native and independent gates remain open. |
| BACKEND-PILOT-043 | SPECIALIST_QA_BOUNDED / EXECUTION_OPEN | Company Orchestrator and separate peer roles | [Plans, results and executor queue](reviews/BACKEND-PILOT-043-2026-12-07.md): independent focused passes, internal growth/sales plans, lifecycle and reliability handed off; no release. |
| BACKEND-PILOT-044 | BOUNDED_FRESH_INTAKE_PASS | APIShield lifecycle executor | [Evidence](reviews/BACKEND-PILOT-044-2026-12-07.md): actual draft-to-provider-to-fixed selection, bilateral reopen, no eligible path; distinct QA reviewed hashes and normal workflow evidence. |
| BACKEND-PILOT-045 | BOUNDED_REDIS_DOWN_INTAKE_PASS | APIShield executor | [Evidence](reviews/BACKEND-PILOT-045-2026-12-07.md): real draft, invite, select and bilateral persistence with Redis absent. No midflight outage, release or support acceptance. |
| R01 | ACCEPTED_STATIC | ReleaseGuard; Codex reviewed | docs/R01-STATIC-STARTUP-AUDIT.md with coordinator clarifications; runtime cause unresolved |
| R02 | ACCEPTED_STATIC | DashboardProbe | complete per-role route/API/action/permission inventory; no app launch required |
| R03 | ACCEPTED_STATIC | MobileGate | inspect Flutter bootstrap/config and document loading hypotheses; no runtime execution authorized |
| R04 | ACCEPTED_STATIC | APIShield | map UI roles to backend guards/models; static mismatch is not automatically a vulnerability |
| R05 | BLOCKED for market execution | GTM/Analytics | active market and metric contract unresolved; research brief allowed |
| RUN-001 | BLOCKED by current scope | ReleaseGuard | future runtime checks require renewed authorization; don't start DB/app implicitly |
| PLATFORM-001 | NEEDS_DECISION | Amir + architect | Windows native and admin mobile/native vs web; impact and alternatives before ADR |
| CONNECT-001 | PARTIAL | integration coordinator | Cline CLI smoke and native Antigravity ENG-001 submission verified; VSCode standalone and Google AI execution not verified |
| QA-ORG-001 | ACCEPTED_STATIC | Codex QA coordinator | dedicated role, five-gate workflow and manager/QA forms created; no product test PASS claimed |
| ENG-001 | ACCEPTED_STATIC | engineering manager -> Antigravity Cline -> independent Codex QA | three report corrections independently verified; 18/15 source-path budget exception retained; no product changes or five-test PASS |
| QA-BASE-001 | ACCEPTED_STATIC | QA Coordinator | inventory existing tests by five categories and mock/live; depends on dashboard contracts; no runtime launch |
| DATA-001 | BLOCKED_METRIC_DECISION | APIShield + Analytics | UI/API/entity/role and metric contracts; report-only until precise implementation scope |
| MARKET-001 | ACCEPTED_STATIC | GTM/market intelligence | candidate-market/ICP research brief; no invented scores or outreach |
| QA-BASE-T1 | PASS_BOUNDED_SAMPLE | independent Codex tester | RequireAuth component test1file11cases PASS, mock auth store; T2–T5 UNVERIFIED, product acceptance blocked; reviews/QA-BASE-T1-RESULT.md |

2026-10-25 council update: CONNECT-001 native Antigravity task delivery is now verified (new ENG-001 task and Thinking observed), not merely read access. VS Code standalone and Google AI execution remain unverified. Non-mutating Windows probes to 8080 health/ready, 5173, 9090/login and 7357 timed out/unreachable; no inference about every environment or root cause, no startup performed.

## Entry template
ID / requested by / date / objective / owner / skill / workspace+revision / read set / allowed paths / exclusions / acceptance evidence / authorized actions / dependencies / execution result / reviewer verdict / next owner.

No automatic execution is implied by READY. Consult the current user scope and separate approval gates. Do not create new sidebar chats without Amir requesting them; use bounded subagents when authorized rather than filling the sidebar with implementation subtasks.

| SALES-UX-001 | ACCEPTED_STATIC | sales-supply -> UX reviewer -> Codex manager | sales and UX drafts delivered/reviewed; independent challenge applied; no launch or implementation acceptance |

SALES-UX-001 closure: ACCEPTED_STATIC for internal preparation. UX-001 received and manager reviewed; independent redteam brief conditions applied. Next owner APIShield for authoritative state/role contracts; Sales for pilot evidence. No product code/release dispatched. See reviews/SALES-UX-001-MANAGER-REVIEW.md.


| FIX-001 | BLOCKED_FOR_FINAL_ACCEPTANCE | Codex -> Antigravity Cline | user explicitly authorized execution; bounded wizard payment-envelope/state fix + regression; no backend policy/runtime start; native new task + Thinking/Cancel confirmed |




FIX-001 Rev3: original corrections cleared;131frontend tests PASS. Final acceptance blocked: remaining FIX-001-QA-002(P2 connected-refresh failure invisible), live T2–T5 unverified. Three-cycle cap reached; no fourth automatic fix.
| FIX-001-QA-002 | OPEN | Codex manager -> scoped frontend task | show failed refresh even after prior connected state; preserve truth of last-known status; add regression before next authorized edit cycle |

| FIX-002 | QA_PENDING_LIVE_GATES | Codex -> Antigravity Cline | new user-authorized issue scope FIX-001-QA-002;3files regression+visible stale/error;20min15source paths3attempts; no runtime/start/policy changes |



QA-BASE-001 closed: ACCEPTED_STATIC report-only5gate inventory in fresh Cline task; no overlapping wizard edits. FIX002 bounded unit check24PASS; no full product acceptance.




QA-BASE-001 R1 ACCEPTED_STATIC with explicit budget/partial-inventory limitations. Next QA-CONTRACT-001 prepared for dispatch;6allowed source files,no product edits/no-start.

| QA-CONTRACT-001 | ACCEPTED_STATIC | Codex/APIShield -> Cline |6source-file report-only connected-vs-eligibility trace; native new task Thinking/Cancel confirmed; no startup/code/policy scope |


| FIX-003 | QA_PENDING_LIVE_GATES | Codex -> Cline | truthful linkage-only wizard wording+regression,3files10minutes; native Thinking/Cancel receipt verified,no backend/policy/startup scope |


| AUTH-CONTRACT-001 | ACCEPTED_STATIC | Codex/APIShield -> Cline | admin login/refresh/logout cookie-body contract static trace;8source paths20minutes,no code/securitypolicy/runtime changes,native receipt confirmed |


| AUTH-SESSION-001 | NEEDS_SECURITY_SCOPE | Codex/APIShield | static refresh no-op/logout revocation risks; no auth behavior changes authorized, runtime unverified |

| MOBILE-BOOT-001 | ACCEPTED_STATIC | Codex/MobileGate -> Cline | existing R03Flutter bootstrap/loading source trace,8source paths20minutes,report-only;native receipt confirmed |





| WORKSPACE-CONTRACT-001 | ACCEPTED_STATIC | Codex/APIShield -> Cline | existing R04overview/membership static trace,8source cap20min,no tests/code/authpolicy/runtime changes,native receipt confirmed |


| ROLE-CONTRACT-001 | ACCEPTED_STATIC | Codex/APIShield -> Cline | remaining R04account-role mapping,8exact source paths20minutes,report-only,no auth/code/runtime scope,native receipt confirmed |


## Current execution boundary — 2026-10-26T07:04Z
Cline idle; scoped FIX001/002/003 implementation reviewed with current134frontend tests PASS, product live gates pending. Static R02/R03/R04 and sales pilot/QA inventories delivered. No additional bounded implementation task authorized beyond current wizard fixes. Next consequential work: renewed local-runtime/test-fixture scope(RUN001), explicit auth/role-change scope(AUTHSESSION001), pilot/metric decisions. Do not manufacture more reports or rerun passing suites merely to fill5minute ticks. Continue quiet monitoring for actual new scope/state/rate limits; independent authorized work resumes when available.

## Operational completion goal — 2026-10-26
User explicitly requested continuous completion to a usable, presentation-ready app. RUN-001 local isolated runtime scope is now authorized; the07:04Z no-start boundary above is historical for this new scope. Product business/security/payment policy and release gates remain. RUN-001A dispatched to same native Antigravity Cline; task title and Thinking/Cancel independently observed. Existing PostgreSQL16 binaries available; main cluster stopped, Docker daemon unavailable, so prefer disposable native test cluster without installation or existing DB writes. Codex owns independent build/lint/type checks. One runtime executor, no duplicate dispatch.
| RUN-001A | IN_PROGRESS | Cline runtime + Codex independent QA | disposable local fixture/app startup;20min15sourcepaths3attempts; no production/external/payment operations |
| RUN-001A | ACCEPTED_BOUNDED_RUNTIME | Cline + independent Codex | disposable nativePG55440+API8080/admin9090 running;67migrations,health200;optionalRedis/NATSdown;no product5gate acceptance |
| LIVE-LOGOUT-001 | READY | same Cline/APIShield | real logout access-token nonrevocation under Redis outage;2source-path repair+regression preserving existing denial policy |
| LIVE-WORKSPACE-ROUTES-001 | READY_AFTER_LOGOUT | same Cline/APIShield | actual wizard stripe-status404 caused by duplicated workspace router mount prefixes;guard-preserving routing fix |
| FLUTTER-FONT-001 | READY_AFTER_RUNTIME_FIXES | same Cline/MobileGate | readable local font fallback;current web text disappears when third-party font download denied |
| LIVE-LOGOUT-001 | VERIFIED_API_CASE_QA_PENDING_CALLER | Cline/Codex | R1independent7+1testsPASS;realrawlogoutrevokes401;UIcallerBearerbugremains;aggregateFAIL |
| AUTH-SESSION-001 | READY_TRANSPORT_REPAIR | sameCline | actualadminSignOut401+oldtoken200;captureBearerbeforelocalclear,noauth/rolepolicychange |
| ONBOARD-HOURS-001 | READY_AFTER_ROUTES | sameCline | actualunknownbusiness_hours500+duplicatebottomnavcoversNext;existingportfoliohourscontract+keyboardcontrols |
| ONBOARD-CATALOG-001 | READY_AFTER_HOURS | sameCline | missingcataloglist404,Service-vs-CatalogIDs/envelope/bookingModecontractgap |
| WEB-REGISTER-001 | READY_AFTER_CRITICAL_FIXES | sameCline | exposeexistingcustomerregistrationstore/APIthroughReactwebUI;nonewauthpolicy |
| AUTH-SESSION-001 | R1_BROWSER_CASE_PASS_PERMANENT_TEST_PENDING | sameCline/Codex | Profile SPA navigation real500msdelay logout200/old401/refresh401; permanent test token capture needs awaited response; isolated fixture corrected, unknownDBMCP rejected |
| AUTH-SESSION-001 | VERIFIED_BOUNDED_LOGOUT_CASE | Codex independent QA | desktop+mobile permanent2PASS, real500msdispatch200/401/401, adminUIverified, clientbuild0; product gates pending |
| LIVE-WORKSPACE-ROUTES-001 | DISPATCHED | same native Cline | four mount lines+explicit local regression; manager owns runtime restart;404 baseline confirmed |
| LIVE-WORKSPACE-ROUTES-001 | VERIFIED_ROUTING_CASE | Codex independent QA | provider200x5/customer403x5;5realmobilepages noAPI/pageerrors; typecheck0; Finance false-positive follow-up rejected |
| ONBOARD-HOURS-001 | DISPATCHED | same native Cline | canonical portfolio hours endpoint+semanticcontrols+remove wizard duplicatebar;20min8paths3attempts; runtime manager-owned |
| ONBOARD-HOURS-001 | VERIFIED_HOURS_CASE | Codex independent QA | actualPUT200/DB7daysMonday08:30; desktoppointer/mobilekeyboard+pendingdisabled1write;25testsPASS; sharednavpolish remains SHELL-NAV001 |
| ONBOARD-CATALOG-001 | DISPATCHED | same native Cline | publiccataloglist+realcatalogselection/bookingMode;20min12paths3attempts; manager-ownedruntime;syntheticpositive/negativecatalogfixtures ready |
| ONBOARD-CATALOG-001 | VERIFIED_FUNCTIONAL_CASE_FINAL_GATES_PENDING | Codex independent QA | 2026-10-29 fresh35focusedPASS/typecheck/build0; realcatalog200/package201/readback; unrelated403; actualmobilefullwizard→packagevisible; T5unverified |
| ADMIN-CONTENT-001 | READY_CONCRETE_REPRO | same Cline/APIShield+DashboardProbe | 2026-10-30 admin date400 + inactive/future/expired publicdetail200; linkCRUD works; scopedexistingcontractrepair |
| LEGAL-PAGES-001 | IN_PROGRESS | Codex/DashboardProbe+APIShield | existingPageCMS publicpublishedwhitelist+admineditor/footer; Terms/Contactdraft pendingrealidentity/contact; disjointClinefiles |
| ADMIN-CONTENT-001 | IN_PROGRESS_NATIVE_CONFIRMED | same Cline | 2026-10-30 actual Thinking/Cancel confirmed; backend news publication + admin date/subtitle regressions; manager waits for final handoff before restart |
| ADMIN-KYC-UI-001 | DISPATCHED_NATIVE_CONFIRMED | same Cline | 2026-11-03 prompt + Thinking/Cancel observed; personal detail/review using existing APIs; manager owns runtime/QA |
| LAUNCH-CANDIDATE-2026-11-03 | IN_PROGRESS | Codex + same Cline | all three local dashboard browser sessions open; backend525/client148 PASS, clientbuild0, manifest fixed to existing historical evidence; final KYC/admin build and full release gates pending |
| ADMIN-KYC-UI-001 | NEEDS_REVISION_R1 | same Cline | 2026-11-04 initial28admin tests/build PASS; real mobile resubmit/approve/audit PASS; returned concrete modal accessibility + stale detail/pending closure defects on same task ledger |
| WEB-REGISTER-001 | VERIFIED_BOUNDED_CASE_FINAL_GATES_PENDING | Codex + independent peer | 2026-11-04 existingcustomerregistration exposed;3componenttests/buildPASS; actualbuiltpreview keyboard201/customer/admin403/relogin/duplicate409PASS; no authpolicy change |
| DOCKER-RUNTIME-FILES-001 | FIXED_STATIC_IMAGE_BUILD_UNVERIFIED | Codex/ReleaseGuard + independent peer | scripts + manifest COPY omission fixed; runtime relativeimportclosure158files no missing; full container not built |
| ADMIN-KYC-UI-001 | VERIFIED_BOUNDED_CASE_FINAL_GATES_PENDING | Cline + independent Codex | R1 final30admin tests/buildPASS; real mobile pending-close/note protection, server500retention, resubmit/approve/audit2, closeA/openB/lateAignoredPASS; policy unchanged |
| SHELL-NAV-001 | SUBMITTED_RECEIPT_PENDING | same Cline | 2026-11-04 fresh bounded task after KYC ownership released; AppShell/BottomNav only, manager owns runtime and other files |
| SHELL-NAV-001 | IN_PROGRESS_NATIVE_CONFIRMED | same Cline | fresh task title Thinking/Cancel observed; installed gstack adapters named; no overlap with rootFlutter/font/registration ownership |
| FLUTTER-FONT-001 | IN_PROGRESS | Codex/MobileGate | cached localRoboto assets/license only, no install/download; analyzer/widgets/webbuild then actualblocked-network screenshots; source disjoint Cline |
| FLUTTER-FONT-001 | VERIFIED_WEB_READABILITY_CASE | Codex/MobileGate + independent peer | finalRoboto manifest/webbuild0,analyze0,14testsPASS existingSQLitepath; blocked-networkmobile/desktop textreadable,no gstatic requests; native unverified |
| FLUTTER-CATEGORIES-001 | IN_PROGRESS | Codex/MobileGate | actuallogin200 then onboardingbarearray Map-cast failure; scopedcategorytransport only, shared/chat handler excluded |

| FLUTTER-CATEGORIES-001 | VERIFIED_WEB_CONTRACT_CASE | Codex | baretree+real3interestsonboarding200; shared/chatresponsehandler untouched |
| FLUTTER-ONBOARDING-STATE-001 | VERIFIED_WEB_CASE_NATIVE_UNVERIFIED | Codex | parentstate updates,manualaddressclearinvalidates/nofakecoords;analyze0,17existing+1newPASS,webbuild0;foregroundnativeXML/pliststatic |
| FLUTTER-HOME-TRUTH-001 | READY_AFTER_NAV | same Cline | actual /home legacy fakeAmir/weather/news/score; reuseexistingCMS implementation within8paths |

| SHELL-NAV-001 | R2_NATIVE_RECEIPT_CONFIRMED | same Cline | recovered savedR1task; actual /app/home activeFAIL; final same-taskattempt3 withaliases+regression Thinking/Cancel observed |

| SHELL-NAV-001 | VERIFIED_BOUNDED_NAV_AND_HOURS_CASE | Cline + independent Codex | finalsameattempt3;21independenttestsPASS;built5180mobile+desktoponebar/activealiases/Space;HoursNext hit/pending1PUT200;product5gatepending |

| FLUTTER-HOME-TRUTH-001 | DISPATCHED_NATIVE_CONFIRMED | same Cline | newdistincttaskprompt+Thinking/Cancel observed; boundedexistingAPIhome/defaultlegacytruth correction; manager owns7357 |

| AUTH-ONBOARDING-CONTRACT-001 | VERIFIED_API_STATE_CONTRACT_FLUTTER_E2E_PENDING | Codex/APIShield | passwordlogin+me exposeownexistingcompletion;8securitytests/typecheck0;realcompleted/new200/nullcases+anon401;threedashboardsfreshloginUP |

| FLUTTER-SESSION-RESTORE-001 | READY_AFTER_HOME_OWNERSHIP_RELEASE | Codex/MobileGate | realcoldreload /services savedtokenpresent butorders/me401x2; existingtryRestore nevercalled; wirevalidatedstartup, noauthpolicy |

| FLUTTER-HOME-TRUTH-001 | NEEDS_REVISION_R2_FINAL | same Cline | actualCMSnewsvisible butnavno-op(sharedcallbackmissing)/profilelost; copyfailurehandling pending; sameledgerR0/R1/R2 final3, explicitR2briefqueued |

| FLUTTER-CUSTOMER-ERROR-001 | IMPLEMENTED_2_WIDGET_TESTS_PASS_FINAL_BUILD_PENDING | Codex | independentfileowner dashboardonly; APIerror/401 nofakezero,Retry/Signin;2focusedtestsPASS;finalassemblybuild afterCline |

| FLUTTER-HOME-TRUTH-001 | DELIVERED_R2_3_OF_3_MANAGER_QA_RUNNING | Cline → Codex | nativeexplicitownershiprelease observed;30FluttertestsPASS/build0;actualCMSpositive/errorretry verifiedpriornavfinal;finalbrowserpending |
| FLUTTER-SESSION-RESTORE-001 | IMPLEMENTED_FINAL_ASSEMBLY_CHECKS | Codex | afterexplicitMainrelease wiredexistingservervalidatedsavedtokenrestore,timeout10s+freshidentitycache,rootanonymousdefaultauth;no roles/schema changes |

| FLUTTER-HOME-TRUTH-001 | VERIFIED_WEB_CMS_NAV_ERROR_CASES_3CAP_CLOSED | Cline + independent Codex | realCMS/fullplaintextbody/profile/explorer/home/localLinkdetail/noAPIfailures;news500Retry200;nativeclipboardnotexercised |
| FLUTTER-SESSION-RESTORE-001 | VERIFIED_COLD_SESSION_CASES | Codex | validcoldme/orders200;invalidme/orders401+tokenremoved+Signin;notauthpolicychange |
| FLUTTER-CUSTOMER-ERROR-001 | VERIFIED_ERROR_RETRY_WEB_CASES | Codex | actual401sessionexpired/500errornotfakezero,Retry200;2widgettestsPASS |
| FLUTTER-LINK-A11Y-001 | VERIFIED_LABEL_CASE | Codex | actualbrowserWebaddressURLlabel;final10home tests/analyze/buildPASS;initialtesthandlecleanupfaultfixed |
| FLUTTER-BUSINESS-OVERVIEW-001 | READY_EXACT_CONTRACT | same Cline | distinctdefaultFlutterbusinessscreenstillmock; existingauthorizedworkspaces/overviewAPI; no billing/schema |

| FLUTTER-BUSINESS-OVERVIEW-001 | SUBMITTED_RECEIPT_PENDING | same Cline | preciseDashboard/API-BUSINESS-only scope,existingmebarearray/overviewmap;10source20min3attempt;no newpayment/schema |

| FLUTTER-BUSINESS-OVERVIEW-001 | DISPATCHED_NATIVE_CONFIRMED | same Cline | freshscope+Thinking/Cancel+exact8sourceinputsobserved; existingAPIproviderme/overview200,customer403,anon401; managerT5localserialp95=42.62ms onlyPARTIAL |

| LEGAL-PAGES-001 | CONTACT_FACTS_LOCAL_VERIFIED_TERMS_DRAFT | Codex | ownemailresolvedviaexistingGmailselfprofile,userbrand/street;admin/public200,mobile/desktopvisible;noexternaldeploy;Termspoliciesstillpending |

| FLUTTER-BUSINESS-OVERVIEW-001 | INDEPENDENT_BOUNDED_QA_VERIFIED_PRODUCT_PENDING | Cline + Codex | provider200/customer403/anon401; actual UI positive/error500/malformed200/403/401+Retry200; fullfinal40 Flutter testsPASS/analyze0; T5localserialPARTIAL |
| FLUTTER-CUSTOMER-ERROR-001 | R1_FINAL40_PASS_MALFORMED200_BROWSER_VERIFIED | Codex | missing/invalid totals nofalsezero; business numericcount boundary hardened; final candidate fingerprint and preview ZIP recorded |
| LAUNCH-CANDIDATE-2026-11-04 | LOCAL_PREVIEWS_AVAILABLE_PUBLIC_NO_GO | Codex | all3 built archives present; final local review supersedes earlier stale pending-home/email snapshots; native/fullT5/legal/billing dependencies remain |

| FLUTTER-PROFILE-SUPPORT-001 | SUBMITTED_RECEIPT_PENDING | same Cline/MobileGate | distinctProfile silentmenus/fake notification3 +missing CMS support;20min10sources3attempts;no Main/API/backend/payment/authpolicy edits;brief tasks/FLUTTER-PROFILE-SUPPORT-001.md |

| FLUTTER-PROFILE-SUPPORT-001 | DISPATCHED_NATIVE_CONFIRMED | same Cline/MobileGate | submittedmessage+Thinking/Cancel observed;manager owns runtime/browser evidence, no duplicate executor |

| FLUTTER-PROFILE-SUPPORT-001 | BOUNDED_BROWSER_VERIFIED_FINAL_ATTEMPT3_CLOSED | Cline + Codex | full48FlutterPASS,analyze0/build0;actualContact200accessible/Terms404/About500Retry200/Settings+Notifications explanations;T5PARTIAL/publicacceptancepending |

| FLUTTER-OFFLINE-PERSIAN-FONT-001 | VISUALLY_VERIFIED_WEB_FALLBACK | Codex/MobileGate | locallicensedDejaVu fallback;finalContactbrandreadable;8postfonttestsPASS/analyze0/webbuild0;no downloads/deps |
| ANDROID-DEBUG-BUILD-2026-11-04 | OFFLINE_BUILD_VERIFIED_DEVICE_PENDING | Codex/ReleaseGuard | finalassembleDebugSUCCESS48s;APK+manifest delivered;no device/iOS/store/publicreleaseclaim;3freshdashboardsUP |

| FUNCTIONAL-MENU-AUDIT-001 | FAIL_CONFIRMED_FUNCTIONAL_DEFECTS | Codex/DashboardProbe | 115coverage rows inclNOT_RUN;Activitydemo React+Flutter,6ReactProfilenoops,2Biznoops+keyboard,AdminDisputes→KYC;actualsearch/news/forms/navpartialPASS;no universalbuttonPASS |
| FUNCTIONAL-MENU-ROLE-REVIEW-001 | ACCEPTED_STATIC_RECONCILED | Cline marketing/sales/UX + Codex | threeboundedrole reports;realruntimeQA rootowned;independentsubagentsquota-blocked;no fakeuserresearch;managerfindingssupersedeinitialsnapshotassumptions |

| ACTIVITY-LIVE-001 | READY_AFTER_FUNCTIONAL_AUDIT | React+Flutter UI / managerQA | exactexistingownnotificationsAPI200[]/anon401;bounded12source20min3attempt brief prepared;not falselydispatched orimplemented |

| ACTIVITY-LIVE-001 | DISPATCHED_NATIVE_CONFIRMED | same Cline React+Flutter UI | newcontext exactbrief+6taskqueue sentdirectly; actualThinking/Cancel observed; onlyActivityactive;remaining5queued,managerQA before nextdispatch |
| CLINE-FUNCTIONAL-REPAIR-QUEUE-001 | ORDERED_QUEUE_DELIVERED | Codex→Cline | Activity→ReactProfile→Businessmenus→Admintruth→Homea11y→Adminlabels; exactscopes/tests/bounds;not6simultaneousrunningtasks |

| ACTIVITY-LIVE-001 | INDEPENDENT_COMPONENT_AND_EMPTY_BROWSER_PASS | Codex | Cline delivery inspected. React 7 and Flutter 7 independently passed. React 5180 and rebuilt Flutter 7357 received live notifications HTTP 200 and showed the empty state. Positive data browser and remaining acceptance gates pending. Next queued: WEB-PROFILE-OPERABILITY-001. |

| WEB-PROFILE-OPERABILITY-001 | DISPATCHED_NATIVE_CONFIRMED | Cline | 2026-11-05. Direct assignment acknowledged in Antigravity. Activity passed the independent component and empty-browser checks. Profile is active and tasks 3–6 await sequential handoff. |

| WEB-PROFILE-OPERABILITY-001 | INDEPENDENT_BROWSER_REPLAY_PASS | Cline + Codex | 390px and 1440px. Four pending actions explain themselves via Space. Notifications opens Activity via Enter and Help opens published Contact. Four underlying capabilities remain pending. |
| BIZ-MENU-OPERABILITY-001 | DISPATCHED_NATIVE_CONFIRMED | Cline | Direct handoff after Profile replay. Thinking and Cancel observed. |

| BIZ-MENU-OPERABILITY-001 | NEEDS_REVISION_R1 | same Cline | Actual 390px replay confirmed focus stays outside modal on open. Returned same scope with focus entry, trapping and restoration regression. Attempt 2 of 3. |

| BIZ-MENU-OPERABILITY-001 | R1_INDEPENDENT_BROWSER_PASS | Cline + Codex | 390px focus entry and 16 Tab/Shift+Tab presses stay in drawer; Escape restores toggle. 390px/1440px verified 8 links, 2 pending notices and staff keyboard navigation. |
| ADMIN-DASHBOARD-TRUTH-001 | DISPATCHED_NATIVE_CONFIRMED | Cline | Direct handoff after business replay. Thinking and Cancel observed. |

| ADMIN-DASHBOARD-TRUTH-001 | INDEPENDENT_SCOPED_PASS | Codex | Cline wrote changes and tests before provider stopped. Three tests passed, TypeScript and admin build passed, and actual browser verified that Users, KYC and Orders still open correctly and misleading Disputes controls are absent. Real dispute screen remains pending. |
| CLINE-FUNCTIONAL-REPAIR-QUEUE-001 | PAUSED_INSUFFICIENT_CREDITS | Cline | Native provider reported insufficient_credits with current_balance=0 and no reset time. No retry. HOME-CONTROL-A11Y-001 and ADMIN-ACTION-LABELS-001 remain queued. |

| HOME-CONTROL-A11Y-001 | INDEPENDENT_SCOPED_PASS | Codex | Existing news component now uses links with keyboard focus. Category and search controls expose pressed state. Real browser verified keyboard article navigation and availability toggle. |
| ADMIN-ACTION-LABELS-001 | INDEPENDENT_SCOPED_PASS | Codex | Named user detail and contextual content actions. Real browser opened user detail and content edit by keyboard. React 187 and admin 33 tests passed. Both web builds and preview packages completed. |

| ACTIVITY-LIVE-001 | POSITIVE_BROWSER_AND_ISOLATION_VERIFIED | Codex | Isolated synthetic notification rendered on React and Flutter. Provider account could not see it. Anonymous 401. Fixture cleanup verified. Flutter full 55 tests and analyze passed. |
| HOME-CMS-BANNER-WEB-001 | SCOPED_LIVE_FLOW_VERIFIED | Codex | Connected existing public banner hook to React home. Admin API create 201, update 200, archive 200 all reflected in browser. Unsafe URI cases rejected and safe link keyboard activation verified. React build passed. Flutter banner parity remains open. |
| RUN001-READ-SMOKE-2026-11-05 | BOUNDED_PASS | Codex | Four parallel reads in four rounds per endpoint. Banner p95 12.02 ms and notifications p95 12.59 ms. All 32 responses HTTP 200. Full T5 remains open. |
| LOCAL-CANDIDATE-2026-11-05 | PACKAGED_TEST_BUILDS | Codex | Updated React client and business, admin, Flutter web and offline debug APK. Android device and iOS testing remain open. |

## V1 release sequence — 2026-11-06

Release verdict: BLOCKED pending verification on one release candidate. Roles below are assignments for the work queue. Product go/no-go remains with Amir.

| Order | Owner | Work and exit evidence |
| --- | --- | --- |
| P0 | Admin engineering / UX | Home Content promotional banners and links. A first-time authorized editor can create, edit, deactivate and archive both through the dashboard. Verify invalid URLs, failed saves, keyboard operation and public visibility after refresh. QA runs the workflow with synthetic data. |
| P0 | Security / QA | Exercise CMS writes as anonymous, ordinary customer, business and authorized admin. Verify permitted and denied writes at the API, tenant isolation, rejected unsafe URLs and redacted operational logs. Separately verify KYC access and session expiry. |
| P0 | Client and Business engineering / QA | Replay discovery, request, provider handoff, status and support with isolated data. Verify React, Flutter web and intended native targets. Fix reproduced defects in bounded batches with focused regressions. |
| P0 | DevOps / QA | Build and fingerprint artifacts from one candidate. Verify readiness, error monitoring, restore/rollback and representative load against agreed targets. Attach all five gate results and stop on unverified security, data integrity or critical journeys. |
| P1 | Engineering | Continue structural cleanup in modules touched by verified defects. Prioritize responsibilities, duplicate contracts and failure handling over file length alone. Keep each rewrite independently testable. |
| Parallel | Sales / Product | Select one area and service category after interviews. Qualify provider capacity and service coverage first, then recruit a small opt-in customer cohort from the same area. Track request-to-confirmed and completion with actual denominators. Stop invitations if verified capacity or support falls behind. |

### Sales handoff to engineering

Reuse the existing customer, workspace and admin flows before adding infrastructure. For the pilot, engineering must verify one clear entry point with service and area eligibility, request confirmation and status, a business-side queue with a supported next action, and a visible support path. Give operations a manual, restricted way to track provider readiness and failed requests using existing capabilities. Map request, confirmation, completion and support events to authoritative outcomes and exclude unnecessary personal data. See [SALES-UX-001](tasks/SALES-UX-001.md) for existing contracts and discovery gaps.

Market, provider capacity and customer demand are research required. The pilot plan is a hypothesis. Paid advertising, real outreach, legal approvals and public release require separate decisions. In-app promotional banners use the existing CMS workflow.

| 2026-11-11 V1 Admin Home Content | SCOPED_BROWSER_AND_API_PASS | Codex | Banner and link create/edit/deactivate/archive, keyboard, invalid URL recovery, public visibility via API and three denied roles verified in RUN001. Unsafe URL create fixed. Extended unsafe update and legacy click browser replay still open. |

| V1 launch queue | CMS CLOSEOUT VERIFIED | Codex | [Sequential assignments](tasks/V1-LAUNCH-QUEUE.md). Both CMS PUT requests rejected credential-bearing URLs with 400. Built React browser replay intercepted synthetic legacy and valid links and verified no open for javascript and an HTTPS open request for the valid link. Cline dispatch unavailable because both native control entry points failed to initialize. Next assignment is Customer and Business journey. |

| INITIAL-DELIVERY-CYCLE-2026-11-23 | BOUNDED_WEB_API_REPLAY_PASS | Codex / ReleaseGuard / APIShield | Follow-up used a new loopback-only disposable PostgreSQL cluster and only synthetic accounts. Real login: provider accept 200; owner candidates 200; unrelated customer candidates/selection/order 403; existing Playwright browser selected the accepted offer (200) and showed Contracted; provider then read contracted order 200. URL policy self-review and focused regressions retain pre-track/pre-open unsafe suppression. T5, independent review, Flutter parity and release acceptance remain pending; no commit/push/deploy. Review: `reviews/INITIAL-DELIVERY-CYCLE-2026-11-23.md`. |

| CYCLE-3-2026-11-23 | FLUTTER_WIDGET_PARITY_PASS_PLATFORM_PENDING | Codex + separate read-only reviewer | Flutter order slice has real API wiring, owner offer UI, pending duplicate-submit guard, generic 401/403 state and English/French UI-owned labels; 3 new widget tests/analyze PASS. Separate reviewer confirmed URL pre-track/pre-open checks and recorded that permanent backend 403 regression is still missing; utility unsafe URL regression expanded to 5 PASS. Full Flutter suite blocked by existing libsqlite3.so, web build unconfirmed, Android/iOS/live Flutter runtime NOT RUN. Growth brief is internal/DO NOT SEND; no market selected. Review: `reviews/CYCLE-3-2026-11-23.md`. |
| CYCLE-4-2026-11-23 | BOUNDED_LOCAL_VERIFICATION_REVIEWED | Codex + separate read-only reviewer | Checkpoint: C4 authorization + Flutter native-test recovery + research evidence. Task files: `routes/__tests__/orders.authorization.integration.test.ts`; `flutter_project/test/disk_cache_test.dart`, `pubspec.yaml`, lock; `marketing/research/2026-11-23-cycle-3-vaughan-category-validation.md`; `reviews/CYCLE-4-2026-11-23.md`. New permanent synthetic router/middleware authorization regression: unauth 401, Customer A 200, Customer B candidate/select 403 with no transaction, invited provider 200 and unrelated provider 404 per invitation contract; focused test 4/4 PASS. Independent review PASS with explicit mock-persistence/positive-selection/portable-Linux gaps. Linux SQLite runtime-only diagnostic/test bootstrap made disk-cache 1/1 and full Flutter 58-test suite PASS; analyze PASS. Android offline build reached assemble task but no exit/APK within bounded window, so NOT CONFIRMED; web/device/iOS NOT RUN. EN/FR order localization fallback/user-content boundary reviewed. Vaughan research expanded with alternatives/downsides/hypothetical thresholds; DO NOT SEND. Revision `d453f136834515f2b9b0786e7e56e5a5e837b24f`, inherited dirty scope preserved; dependency/identity details in `reviews/CYCLE-4-2026-11-23.md`; all work uncommitted. |
| CYCLE-5-2026-11-23 | BOUNDED_CHECKPOINT_PASS | APIShield / MobileGate / ReleaseGuard, Codex executor | Product mandate/coverage map reconciled without creating a parallel framework. SQLite fallback independently reviewed PASS. Android debug build offline replay PASS (exit 0) with APK SHA-256 recorded; Flutter web compilation PASS (exit 0, 89.6s); browser replay, device and iOS remain NOT RUN. A durable, opt-in PostgreSQL actual router/auth/Prisma regression PASS (1/1) on fresh loopback-only synthetic cluster: owner 200, non-owner 403 unchanged, contracted provider/package/workspace/job persisted, attempts matched/superseded, audit persisted, repeat 400 per existing contract. The test only permits an explicit loopback `cycle*` target; fixture cleanup passed, cluster stopped and moved to trash. Release/device acceptance remains open. Review: `reviews/CYCLE-5-2026-11-23.md`. |
| CYCLE-6-2026-11-23 | BOUNDED_FLUTTER_WEB_API_PASS | MobileGate / APIShield / DashboardProbe, Codex executor | Existing React Playwright/API selection evidence was reconciled and not repeated. New browser-only, opt-in Flutter `ApiService` test passed against real loopback auth/orders routers and PostgreSQL: owner login/offers, non-owner 403 unchanged, owner selection and re-read `contracted`. Default run skips without explicit synthetic loopback defines; analyzer PASS. This is not live Flutter UI, device, iOS or release acceptance. A redacted P0 local process-argument credential-exposure risk is recorded; no external process or credential changed. Review: `reviews/CYCLE-6-2026-11-23.md`. |
| CYCLE-7-2026-11-23 | BOUNDED_FLUTTER_VISUAL_PASS | MobileGate / DashboardProbe / APIShield, Codex executor | Synthetic Flutter-web visual replay PASS at 390×844 using temporary outside-repo entrypoint and real loopback auth/orders/Prisma: offer card shown, actual POST visually held at `Selecting…`, then `CONTRACTED` with offers removed; real DB confirmed contracted. Unrelated account visually received only unavailable/retry, no details/offers. Screenshot fingerprints recorded; harness/cluster stopped and moved to trash. Canvas semantics were not queryable, so this is visual—not accessibility/device/release—evidence. Review: `reviews/CYCLE-7-2026-11-23.md`. |
| CYCLE-8-2026-11-23 | P0_PARTIAL_MITIGATION_ROTATION_BLOCKED | ReleaseGuard / APIShield, Codex executor | Exact user-owned PostgreSQL-MCP child trees with redacted URI credentials in argv were stopped; final check found zero running Node children. They had respawned once through the shared VS Code Server extension host. No editable active config source or running DB target was found, so durable disablement and credential rotation are BLOCKED pending the precise Cline/VS Code UI removal + Reload Window and database-owner rotation. No value recorded. Native device evidence is also blocked: no adb/emulator, only Linux/Chrome reported. Review: `reviews/CYCLE-8-2026-11-23.md`. |
| CYCLE-9-2026-11-23 | FOCUSED_FLUTTER_FRESHNESS_PASS | MobileGate / neighborly-quality, Codex executor | Current dirty order slice was checked without repeating historical browser/API replay: `flutter test test/customer_order_detail_test.dart` PASS 3/3 (owner pending guard, 403 concealment, FR UI labels) and `flutter analyze --no-pub` PASS 0 issues. Cycle 7 lacks source hashes, so its browser/API proof is not claimed fresh for this fingerprint. Native remains blocked: no adb/emulator/device. Review: `reviews/CYCLE-9-2026-11-23.md`. |
| CYCLE-10-2026-11-23 | FOCUSED_FLUTTER_WEB_BUILD_PASS | MobileGate / neighborly-quality, Codex executor | Current dirty Flutter source compiled with `flutter build web --no-pub`: exit 0, 99.6s, generated ignored web artifact hashes recorded. This is compilation evidence only; browser/API replay remains historical and native remains blocked without adb/emulator/device. Review: `reviews/CYCLE-10-2026-11-23.md`. |
| TEAM-SKILL-READINESS-2026-11-23 | PASS_BOUNDED_LOCAL | Codex coordinator | Acceptance criterion added to product mandate. 27 canonical local SKILL files passed structural YAML/name/description validation. Actual current-session catalog visibly exposed and successfully loaded development (`skill-creator`), QA (`neighborly-quality`) and growth (`neighborly-growth` → `market-research`) representatives. No duplicate skill, MCP/plugin install, connection or reload claim; external executor discovery remains UNKNOWN. Evidence: `reviews/CYCLE-5-2026-11-23.md`. |

| Flutter V1 customer offer selection | SCOPED_BROWSER_PASS | Codex GPT-6.1 Sol + independent Codex replay | Real synthetic order opened from Flutter Orders, selected accepted offer and refreshed to Contracted. Targeted analysis, three existing tests and Flutter web build passed. Native device checks pending. |

| V1 local candidate 2026-11-11 | PACKAGED_FOR_TEST | Codex | React and admin builds, Flutter web and Android offline debug build. Backend 550, admin 33, Flutter 55 and React suite passed. Browser CMS and synthetic customer-to-business offer selection verified across React and Flutter web. SHA-256 manifest stored with local artifacts. Device, iOS and full release gates pending. |

| V1 load and device checks 2026-11-12 | COLD FAIL / WARM LOCAL READ PASS | Codex | 50 simultaneous requests per wave over 30 seconds. Cold 500/500 HTTP 200 with p95 up to 257.72 ms. Warm 500/500 HTTP 200 with p95 up to 181.70 ms. APK v2 signature verified. ADB saw no device, no installed emulator/AVD in the local SDK, and Xcode unavailable. Native and full release acceptance remain open. |

| SPECIALIST-CYCLE-001 | IN_PROGRESS | Orchestrator → Advertising/Product Marketing/Sales → Backend/UX/Flutter → independent QA | [Round-one specialist routing and receipts](tasks/SPECIALIST-CYCLE-001.md). Repeat from validated gaps; scoped Flutter change and test acceptance tracked independently. |

| SPECIALIST-CYCLE-001 C | BOUNDED_EXPIRY_READ_PASS | Backend Contracts; independent Acceptance QA | [Scoped evidence](tasks/SPECIALIST-CYCLE-001.md#lane-c--expiry-hourly-2026-12-07-2243z): ordinary read expired the aged synthetic invitation without booking; scheduler and customer UI still unverified. |

| SPECIALIST-CYCLE-001 D | BOUNDED_WARM_CACHE_INTERRUPTION_PASS | Backend Contracts; independent Acceptance QA | [Scoped evidence](tasks/SPECIALIST-CYCLE-001.md#lane-d--warm-redis-interruption-hourly-2343z): real fixed-time selection and bilateral reopen after disposable Redis stopped between requests. |

| SPECIALIST-CYCLE-001 E | BOUNDED_REPLACEMENT_PASS | Backend Contracts; independent Acceptance QA | [Scoped evidence](tasks/SPECIALIST-CYCLE-001.md#lane-e--replacement-invite-after-normal-decline-hourly-0043z): normal decline produced one eligible replacement in supported one-at-a-time test config. |

| SPECIALIST-CYCLE-001 F | STATIC_CONFIRMED / RUNTIME_BLOCKED | Backend Contracts; independent Acceptance QA | [Scoped evidence](tasks/SPECIALIST-CYCLE-001.md#lane-f--completion-evidence-hourly-0143z): current completion requires valid paid progression; no approved no-payment run. |

| SPECIALIST-CYCLE-001 G | ACCEPTED_STATIC / PILOT_SUPPORT_BLOCKED | Backend Contracts; independent Acceptance QA | [Decision handoff](tasks/SPECIALIST-CYCLE-001.md#lane-g--stalled-order-support-decision-hourly-0243z): proposed support owner and permission policy ready for owner decision. No runtime or pilot approval. |

| SPECIALIST-CYCLE-001 H | ACCEPTED_STATIC / PROVENANCE_PARTIAL | Backend Contracts; independent Acceptance QA | [Evidence freshness](tasks/SPECIALIST-CYCLE-001.md#lane-h--backend-evidence-freshness-hourly-0343z): all 224 listed backend inputs match; migration and runtime provenance remain partial. |

| SPECIALIST-CYCLE-001 I | BOUNDED_PINNED_CAPACITY_PASS | Backend Contracts; independent Acceptance QA | [Fresh capacity evidence](tasks/SPECIALIST-CYCLE-001.md#lane-i--current-capacity-regression-with-pinned-inputs-hourly-0443z): current isolated 409 preserves order and offer; distinct free control works. Exact migration/current input evidence, not pilot acceptance. |

| SPECIALIST-CYCLE-001 J | BOUNDED_FIXED_QUOTE_CANCEL_RECOVERY_PASS | Backend Contracts; independent Acceptance QA | [Evidence](tasks/SPECIALIST-CYCLE-001.md#lane-j--fixed-quote-capacity-after-ordinary-unpaid-cancellation): after an unpaid cancellation, the previously blocked order booked the same provider/minute exactly once. No paid or live testing. |

| SPECIALIST-CYCLE-001 K | STATIC_CONFIRMED / PAYMENT_RUNTIME_BLOCKED | APIShield; independent Acceptance QA | [Payment readiness](tasks/SPECIALIST-CYCLE-001.md#lane-k--payment-test-readiness-read-only): no approved current sandbox recorded; no offline ordinary provider or runtime proof. |

| SPECIALIST-CYCLE-001 L/M | LIMITED_OWNER_APPROVAL / EXECUTION_BLOCKED | Backend Contracts / APIShield; independent Acceptance QA | [Support](tasks/SPECIALIST-CYCLE-001.md#lane-l--owner-approved-limited-support-visibility): own status only, designated operator status changes only. [Payment](tasks/SPECIALIST-CYCLE-001.md#lane-m--stripe-test-only-owner-approval-identity-pending): test-only approval, environment identity pending. Neither lane authorizes activation or production. |

| SPECIALIST-CYCLE-001 N/O | BOUNDED_POLICY_T1_PASS / STRIPE_SIGN_IN_NEEDED | Backend Contracts; independent Acceptance QA; coordinator | [Support scope](tasks/SPECIALIST-CYCLE-001.md#lane-n--local-pilot-support-policy-component) passed focused tests; storage and route integration are open. [Stripe access](tasks/SPECIALIST-CYCLE-001.md#lane-o--stripe-sandbox-access-only) awaiting sign-in. |

| SPECIALIST-CYCLE-001 P | ACCEPTED_STATIC / SUPPORT_STORAGE_HELD | Backend Contracts; independent Acceptance QA | [Support persistence fit](tasks/SPECIALIST-CYCLE-001.md#lane-p--support-persistence-fit-hourly-0643z): separate order-linked case recommended; no legacy ticket or dispute changes. Intake, duplicate/reopening and assignment policy still open. |

| SPECIALIST-CYCLE-001 Q | BOUNDED_GRACEFUL_RESTART_PASS | Backend Contracts; independent Acceptance QA | [API restart proof](tasks/SPECIALIST-CYCLE-001.md#lane-q--booking-durability-through-clean-api-restart-hourly-0743z): independent evidence confirms booking persisted across a graceful isolated process restart. |

| SPECIALIST-CYCLE-001 R | ACCEPTED_STATIC / IN_APP_RECEIPT_UNIMPLEMENTED | APIShield; independent Acceptance QA | [Receipt dependency](tasks/SPECIALIST-CYCLE-001.md#lane-r--local-in-app-booking-notification-dependency-hourly-0843z): booking is durable, but selection has no in-app receipt consumer. No product change. |

| SPECIALIST-CYCLE-001 S | BOUNDED_T2_BOOKING_VS_CONTRACT_PASS | Backend Contracts; independent Acceptance QA | [Booking and formal contract](tasks/SPECIALIST-CYCLE-001.md#lane-s--booked-order-versus-formal-contract-version-hourly-0943z): selection confirms booking/job; no formal contract/version automatically created. |

| SPECIALIST-CYCLE-001 T | BOUNDED_MANUAL_CONTRACT_T2_PASS | Backend Contracts; independent Acceptance QA | [Manual contract proof](tasks/SPECIALIST-CYCLE-001.md#lane-t--ordinary-manual-contract-sequence-hourly-1043z): provider drafted/sent, customer approved, both reopened same version. No payments or external delivery. |

| SPECIALIST-CYCLE-001 U | HISTORICAL_T2_CRM_EVIDENCE_REVIEWED | independent Acceptance QA | [CRM evidence](tasks/SPECIALIST-CYCLE-001.md#lane-u--independent-crm-evidence-freshness-hourly-1143z): independent review confirms 019 bounded isolation evidence for four matching inputs; no rerun or broader clearance. |

| SPECIALIST-CYCLE-001 V | V1_STATIC_V2_V4_T1_V3_SCRATCH_V5_T3_PASS_V6_V7_T1_PASS_V8_T3_PASS | Product Marketing; Flutter; Backend Contracts; independent Acceptance QA | [Non-payment round](tasks/SPECIALIST-CYCLE-001.md#lane-v--non-payment-completion-round-owner-2026-12-08): approved bounded evidence; order detail and list packaged check passed; contrast and packaged keyboard checks independently verified; not release acceptance. |

| SPECIALIST-CYCLE-001 W | HISTORICAL_BOUNDED_CAPACITY_EVIDENCE_REVIEWED | independent Acceptance QA | [Scoped evidence](tasks/SPECIALIST-CYCLE-001.md#lane-w--evidence-reconciliation-for-the-approved-daily-capacity-rule-1543z): daily cap at a vacant minute and quote-winning mixed-writer evidence reconciled; no rerun or broader acceptance. |

| SPECIALIST-CYCLE-001 X | BOUNDED_NORMAL_SELECTION_RETRY_T2_PASS | Backend Contracts; independent Acceptance QA | [Scoped evidence](tasks/SPECIALIST-CYCLE-001.md#lane-x--normal-selection-retry-after-confirmation-1643z): retry did not duplicate a successful booking; both parties reopened the same result, retry response 400. |

| SPECIALIST-CYCLE-001 Y | BOUNDED_INDEPENDENT_BROAD_T1_PASS | independent Acceptance QA | [Scoped evidence](tasks/SPECIALIST-CYCLE-001.md#lane-y--current-independent-full-backend-unit-gate-1743z): 555 passed, 2 opt-in skipped, 8 files excluded; not unrestricted or release acceptance. |

| SPECIALIST-CYCLE-001 Z | ACCEPTED_STATIC_BACKEND_COUNCIL | Company Orchestrator; specialist team leads; distinct Acceptance QA | [Priorities and handoff](tasks/SPECIALIST-CYCLE-001.md#lane-z--cross-team-backend-council-owner-2026-12-08): unpaid booking contract first; real-cohort support/supply and paid-only Stripe separately gated. No frontend start or readiness claim. |

| SPECIALIST-CYCLE-001 AA | PARTIAL_LOCAL_SUPPORT_T2 / STATIC_UX / ELIGIBILITY_DECISION_PENDING | Backend Contracts, APIShield, Product/UX, MobileGate, ReleaseGuard, independent Acceptance QA | [Non-Stripe work and parallel UX](tasks/SPECIALIST-CYCLE-001.md#lane-aa--non-stripe-backend-completion-and-parallel-ux-concept-owner-2026-12-08): bounded test-only support evidence and delivered mockup; eligibility, live support and rollback gates open. No Stripe or frontend implementation. |

| SPECIALIST-CYCLE-001 AB | BOUNDED_T1_T3_PREVIEW_AND_CONTRAST_PASS / BACKEND_HOLDS | MobileGate/DashboardProbe, ReleaseGuard, distinct Acceptance QA | [Parallel tracks](tasks/SPECIALIST-CYCLE-001.md#lane-ab--parallel-frontend-preview-and-backend-recovery-preflight): independently reviewed compact preview and warning contrast passed; real connection follows backend acceptance; no Stripe. |

| SPECIALIST-CYCLE-001 AC | ACCEPTED_STATIC_PLAN_ONLY / LEGAL_AND_AA2_HELD | Company Orchestrator → Ontario Legal & Compliance, APIShield, Product & UX, QA Acceptance | [2026-12-08 Lane AC](tasks/SPECIALIST-CYCLE-001.md#lane-ac--planning-legal-gate--research-intake-2026-12-08): review fixes applied (`19cc8e80...` & `70682a61...`); 3 independent static re-reviews passed **`ACCEPTED_STATIC`** (`Product & UX`, `APIShield`, `QA Acceptance`; **0 tests executed**); legal gate (owner facts + licensed Ontario lawyer) & `AA2` code/test execution remain **OPEN / BLOCKED**; E2EE/Matrix/Passkey/PQC research-only; no code/DB/Stripe/service/push changes. Bounded current §8 amendment independently accepted static (95855b2a); API and counsel still open. |

| HOME-DISCOVERY-001 | SOURCE-RECORD COMPLETE / CARD BLOCKED | Growth Operations (`content-seo`); independent Market Strategy | [Task and VPL evidence](tasks/HOME-DISCOVERY-001.md): brief and one responding official VPL source record are complete; the sole sample card is not eligible because rights, maintenance cadence, and required source metadata remain absent. Docs only; no publication, API, preview, or implementation; not on tonight's release path. |

| REDIS-RESILIENCE-001 | ACCEPTED_STATIC_PLAN / RUNTIME_HELD | DevOps (ReleaseGuard); Backend/APIShield if needed; independent QA Acceptance | [Failover and restore plan](reviews/REDIS-RESILIENCE-001-FAILOVER-RESTORE-PLAN-2026-12-11.md) accepted statically; no runtime, deployment or current service changes. |

| BACKEND-EVENING-2026-12-11 | ROUND_COMPLETE / BACKEND_BLOCKED | Backend Contracts; ReleaseGuard; independent QA Acceptance | [Gateway receipt](gateway/memory/BACKEND-EVENING-2026-12-11-RECEIPT.md) and [independent QA](reviews/BACKEND-EVENING-2026-12-11-INDEPENDENT-QA.md). Next: freeze a narrow route/test manifest with captured output before separate isolated acceptance. |

| SUBMIT-OUTCOME-ISOLATED-001 | BOUNDED_POSTGRESQL_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/SUBMIT-OUTCOME-ISOLATED-001-2026-12-11.md). Persisted no-eligible result without duplicate order; full booking and publication not accepted. |

| BOOKING-POSITIVE-ISOLATED-001 | BOUNDED_POSTGRESQL_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-POSITIVE-ISOLATED-001-2026-12-11.md). Ordinary non-payment booking and bilateral reopen; no capacity/failover acceptance. |

| BOOKING-SCENARIO-MATRIX-001 | BOUNDED_2_CASE_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-SCENARIO-MATRIX-001-2026-12-11.md). Quote choice, retry and direct capacity; quote-refusal recovery and cancellation still open. |

| BOOKING-RECOVERY-ISOLATED-001 | BOUNDED_RECOVERY_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-RECOVERY-ISOLATED-001-2026-12-11.md). Quote capacity refusal, alternative, and same-slot recovery after unpaid cancellation. No release acceptance. |

| BOOKING-SAME-MINUTE-ISOLATED-001 | BOUNDED_CONCURRENT_HTTP_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-SAME-MINUTE-ISOLATED-001-2026-12-12.md). One booking from two overlapping HTTP requests for the same provider and minute; losing order retained both offers. |

| BOOKING-INVITATION-EXPIRY-ISOLATED-001 | BOUNDED_EXPIRY_RECOVERY_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-INVITATION-EXPIRY-ISOLATED-001-2026-12-12.md). Expired invite rejected without closing order; valid option booked. Exhaustion flag alone is not terminal. |

| BOOKING-LAST-DAILY-SLOT-ISOLATED-001 | BOUNDED_DAILY_CAP_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-LAST-DAILY-SLOT-ISOLATED-001-2026-12-12.md). Two different vacant times contested the last daily place; exactly one new booking, losing order stays open. |

| BOOKING-MIXED-LAST-SLOT-ISOLATED-001 | BOUNDED_MIXED_CAPACITY_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-MIXED-LAST-SLOT-ISOLATED-001-2026-12-12.md). Fixed quote won the shared slot; direct submit saved capacity refusal without a duplicate booking. |

| DEVOPS-AA5-RECOVERY-001 | ASSIGNED / LOCAL_ONLY | DevOps / ReleaseGuard; independent QA Acceptance | [Scope and prompt](tasks/DEVOPS-AA5-RECOVERY-001.md). Fixed local artifact and rollback proof; Redis runtime separately held. |

| BOOKING-REPRODUCIBLE-SOURCE-001 | INDEPENDENT_SOURCE_RECONSTRUCTION_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-REPRODUCIBLE-SOURCE-001-2026-12-12.md). Tested unpaid booking source reconstructed from exact pinned base; executable and rollback not established by this proof. |

| DEVOPS-AA5-RECOVERY-001 | LOCAL_CACHE_CONFIRMED / ROLLBACK_HELD | DevOps / ReleaseGuard | [Local provenance](reviews/DEVOPS-AA5-RECOVERY-001-LOCAL-PROVENANCE-2026-12-12.md). Historical image cached; accepted release and migration lineage not bound. |

| BOOKING-CLEAN-API-ENTRYPOINT-001 | BOUNDED_REGULAR_ENTRYPOINT_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-ENTRYPOINT-001-2026-12-12.md). Clean offline install, real API and ordinary unpaid booking passed; full exact-artifact gates and rollback remain open. |

| DEVOPS-AA5-RECOVERY-001 | FIRST_BASELINE_OPTION_DOCUMENTED / ROLLBACK_HELD | DevOps / ReleaseGuard | [Option](reviews/DEVOPS-AA5-RECOVERY-001-BASELINE-OPTION-2026-12-12.md). Ordered migration bytes verified; immutable local API package and independent acceptance still separate. |

| BOOKING-INVITATION-EXPIRY-UI | STATIC_HANDOFF_ONLY | MobileGate | [Evidence](reviews/BOOKING-INVITATION-EXPIRY-UI-STATIC-2026-12-12.md). Current detail does not use the flag as terminal; exact future client test recorded. |

| BOOKING-CLEAN-API-CAPACITY-RECOVERY-001 | INDEPENDENT_BOUNDED_CAPACITY_RECOVERY_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-CAPACITY-RECOVERY-001-2026-12-12.md). Clean regular API refused full slot, preserved original order and booked the alternate. |

| BOOKING-CLEAN-API-EXPIRY-001 | INDEPENDENT_BOUNDED_EXPIRY_SCENARIO_PASS / WRAPPER_NOT_PASS | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-EXPIRY-001-2026-12-12.md). Regular API preserved valid alternative despite one expired invite; Windows wrapper status remains separate. |

| BOOKING-CLEAN-API-NO-ELIGIBLE-001 | INDEPENDENT_BOUNDED_NO_ELIGIBLE_PASS / NOT_MERGED | Backend specialist; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-NO-ELIGIBLE-001-2026-12-12.md). Normal API saved the no-provider outcome and rejected repeat without duplication. |

| BOOKING-CLEAN-API-CANCELLATION-001 | INDEPENDENT_BOUNDED_T2_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-CANCELLATION-001-2026-12-12.md). Unpaid cancellation freed the same time for the original waiting order; no duplicate or payment. |

| BOOKING-CLEAN-API-LAST-DAILY-001 | INDEPENDENT_BOUNDED_T2_PASS / NOT_MERGED | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-LAST-DAILY-001-2026-12-12.md). One booking at the last daily place; losing order and both offers stayed open. |

| BOOKING-CLEAN-API-MIXED-LAST-SLOT-001 | INDEPENDENT_BOUNDED_T2_PASS / QUOTE_WINS_ONLY | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-MIXED-LAST-SLOT-001-2026-12-12.md). One quote booking; direct capacity refusal kept the saved order. |

| BOOKING-CLEAN-API-DIRECT-OCCUPIES-001 | INDEPENDENT_BOUNDED_T2_PASS / SEQUENTIAL_ONLY | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-DIRECT-OCCUPIES-001-2026-12-12.md). Direct match used the slot; quote refused without losing the order or options. |

| BOOKING-CLEAN-API-READINESS-MAP-001 | INDEPENDENT_STATIC_GAP_MAP / NOT_RELEASE_READY | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-READINESS-MAP-001-2026-12-12.md). Bounded integration evidence mapped to exact remaining acceptance; no runtime or release claim. |

| BOOKING-CLEAN-API-SOLE-DECLINE-001 | INDEPENDENT_BOUNDED_T2_PASS / OPEN_WINDOW_ONLY | Backend Contracts; independent QA Acceptance | [Evidence](reviews/BOOKING-CLEAN-API-SOLE-DECLINE-001-2026-12-12.md). Sole provider declined; same order remained open, with no candidate, booking or payment. |

| AUTH-SIGNIN-001 | IMPLEMENTED_PENDING_QA | APIShield; executor Claude; independent QA Acceptance, security (T4), MobileGate, DashboardProbe | [Task brief](tasks/AUTH-SIGNIN-001.md). Email, Google and Apple sign-in on backend, web and Flutter. Outside current release scope; no schema change. Google/Apple client IDs and a reset-email transport are owner actions. 2026-12-17: five independent static reviews recorded in [INTEGRATION-20261217-REVIEWS](reviews/INTEGRATION-20261217-REVIEWS.md); auth findings fixed in 724e6f1; T1 PASS (mocked), T2/T5 BLOCKED, T3 partial, T4 open items remain. |

| INTEGRATION-20261217 | LOCAL_ONLY / PENDING_OWNER_APPROVAL | Company Orchestrator; ReleaseGuard | Local branch `integration/booking-auth-20261217` preserves the previously uncommitted booking, CRM, Flutter orders and documentation work as separate commits, plus AUTH-SIGNIN-001. Not pushed or merged. `lib/matching` changes await Amir's confirmation; two migrations not applied. Architecture/QA verdict NEEDS_REVISION; CRM commit FAIL (client members not denied). See [reviews](reviews/INTEGRATION-20261217-REVIEWS.md). |
| REDIS-SLOT-002 | IMPLEMENTED_PENDING_QA | APIShield; reviewer QA Acceptance (performance) | Slot reservations counted from a per-provider-day sorted set instead of `KEYS`. Throwaway-Redis T5: p50 0.3 ms with 200k keys; races pass. [Meeting](gateway/memory/TEAM-MEETING-2026-12-17.md). |
| AUTH-HARDEN-002 | IMPLEMENTED_PENDING_QA | APIShield; reviewer security (T4) | `/refresh` rate limit + rotation, password checks, email change clears verification, no auto-link by email, generic 500s. |
| AUTH-KEYS-001 | READY_FOR_KEYS | ReleaseGuard; reviewer APIShield | [AUTH-T3-SETUP-001](tasks/AUTH-T3-SETUP-001.md): where each Google/Apple client ID goes. |
| AUTH-MAIL-001 | IMPLEMENTED_PENDING_QA / PENDING_OWNER_DECISION | APIShield; reviewer QA Acceptance | Invoice and password-reset email built on Postmark ([ADR-0088](../adr/ADR-0088-shared-email-sender.md)); owner still to confirm the provider and add its settings. No real email sent. |
