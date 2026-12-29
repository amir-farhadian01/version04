# UX-001 — Minimal pilot flows and payment-state truth

Date: 2026-10-25. Owner: UX handoff reviewer; manager: Codex company-orchestrator.
Status: DRAFT_READY_FOR_MANAGER_STATIC_REVIEW. S0–S4 hypotheses only; not customer-validated, launch-approved, implemented or runtime-tested.

## 1. Scope and source accounting
Only this document may be written. No code, runtime, tests, DB, services, installs, credentials, provider/model changes, external sends, commits or release actions.
Five distinct source paths used for UX-001 (within the 12-path cap):
1. `.agents/ux-handoff-reviewer.md` — role read.
2. `docs/control/tasks/SALES-UX-001.md` — brief read; final S0 clarification supplied by manager.
3. `docs/control/ENG-001-DASHBOARD-CONTRACTS.md` — static sections 1–6 consulted.
4. `docs/ROADMAP.md` — vision/actors/platform sections read earlier in this council work.
5. `C:/Users/HP/.codex/skills/gstack-plan-design-review/SKILL.md` — relevant hierarchy, subtraction, state, responsive and accessibility checklist read earlier in council work.
This counts this assignment's source set, not every earlier council read. No full interactive design review or numeric score is claimed. Legacy `.agents/skills/ui-designer/SKILL.md` is absent; it was not loaded. Manager-supplied OnboardingWizard observations below were not independently re-read by this reviewer.

No selected market/category, interviews, demand, revenue or conversion target exists in the brief. E = existing static inventory; P = proposed UX; U = unknown requiring owner evidence. E is not a runtime PASS. Reuse existing design conventions after verification, not an invented redesign.

## 2. One candidate value journey and existing/proposed map
Customer discovers one service -> supported request/booking -> business sees/responds -> customer sees actual status -> admin inspects a narrow exception. Exact mode, actions and APIs stay U. Do not invent accept/payment/refund/KYC endpoints or policy. Business remains a workspace within client; Admin remains separate web per roadmap. Native scope is not expanded.

| Need | Existing anchor E | Minimum proposal P | Unknown/dependency U |
| --- | --- | --- | --- |
| S0 Payment-state truth | Manager-supplied OnboardingWizard evidence below | Separate provider handoff, actual connection and eligibility states | Authoritative status source, refresh/return behavior, backend policy |
| S1 Customer next step | Public discovery/detail routes; `/app/orders` customer dashboard | Service facts -> one supported CTA -> confirmation/status/next step | Category/area, request/booking fields, customer API/ownership untraced in ENG-001 |
| S2 Business readiness | `/business/:workspaceId/onboarding` | Required/optional checklist and truthful incomplete/readiness state | Supported save/resume and verification/payment contracts; no new KYC policy |
| S3 Incoming work | Business overview and `/workspaces/:id/dashboard/overview` or `/workspaces/me` | Workspace context -> queue -> detail -> supported next action | Actual overview guard, role mapping and state/action contract |
| S4 Support | Separate SPA `/admin/...`, backend authenticate/isAdmin in inspected routes | Redacted reason/status/owner -> inspect -> authorized handoff | Existing exception workflow and per-action permissions; no invented queue API |

## 3. S0 priority: business payment status
Manager-supplied static source: `frontend/src/pages/business/OnboardingWizard.tsx:745–759` opens onboarding URL then sets `stripeLinked` true around 753; mount status is 613–617; skip 762–770 completes tutorial. This is a static UI-state inconsistency, not proof of backend payment/eligibility bypass. Reconfirm source lines against implementation revision before coding.

| Proposed UX state, not backend enum | Evidence trigger | Draft copy / next action |
| --- | --- | --- |
| Not started | Authoritative status says unlinked | «اتصال پرداخت هنوز شروع نشده است.»; supported connect action |
| Checking/unknown | Initial or return status request pending | «در حال بررسی وضعیت اتصال پرداخت…»; no connected badge |
| Handoff/pending | Provider URL opened, completion unconfirmed | «صفحهٔ اتصال باز شد؛ تکمیل اتصال هنوز تأیید نشده است.»; return and supported status check |
| Pending requirements | Authoritative source reports incomplete steps | Show supported non-sensitive requirement summary and continuation |
| Server-confirmed linked | Backend/provider status confirms the defined connection condition | Show exact linked label; linking alone must NOT imply transaction/payment eligibility |
| Error/status unavailable | Status request or provider-open failed | «وضعیت اتصال قابل بررسی نیست؛ دوباره بررسی کنید.»; supported retry without fake success |
| Tutorial skipped/completed | Existing skip/completion action | Tutorial completion is separate from payment state; must not set linked or eligible merely from skip |

Payment owner/APIShield must define endpoint, workspace authorization, authoritative condition, return/focus refresh timing, retry bounds and eligibility policy. No new policy is authored here. Client click or opened URL is never sufficient evidence of linked status. Refresh on return is proposed only if the actual API supports it. Retry/opening must not duplicate side effects.

## 4. Minimal three-role flow and information hierarchy
| Role/step | First information and one primary action | Authority/recovery |
| --- | --- | --- |
| Customer discovery/detail | Service scope, area and supported price/availability wording -> next supported request/booking step | No guaranteed price/availability without authoritative fields; no results offers supported filter change |
| Customer review/submit | Safe summary and field validation -> submit once | Pending disables repeat activation; client guard is not server idempotency. Timeout means unknown outcome: check status before resubmit |
| Customer status | Authoritative status and next action | Customer-owned records only; no other customer's existence/details leaked |
| Business entry/setup | Authorized workspace identity, incomplete required vs optional checklist -> next supported setup step | No client privilege grant; save/resume only if supported; S0 state separate from tutorial |
| Business queue/detail | Actual work status/freshness -> inspect/respond with existing permitted action | Empty vs failed load distinct; role/tenant authority backend-owned; conflict requires refresh/review, not false success |
| Admin exception/detail | Reason/status/owner and minimum redacted evidence -> permitted inspect/handoff | Client token shell is not authorization. Support cannot be assumed to perform finance/owner actions; unsupported actions stop for contract |

## 5. Shared states, copy and recovery
| State | Required UX contract |
| --- | --- |
| Loading | Operation-specific progress, semantic announcement; no indefinite silent spinner |
| Empty/first use | Explain why and one supported next action; no fake activity or KPI values |
| Validation | Associated field error, retain safe input, correction text, not color-only |
| Offline/read timeout | Preserve safe context, distinguish unavailable read from no records, supported retry |
| Unknown write outcome | Do not claim «ارسال نشده» or blindly resubmit; authoritative status/next-step recovery |
| Session expired | «برای ادامه دوباره وارد شوید.»; preserve only safe recoverable context |
| Forbidden/wrong workspace | «به این فضای کاری یا عملیات دسترسی ندارید.»; only authorized navigation alternatives |
| Stale/conflict | Explain changed state; refresh/review before retrying consequential action |
| Success | Confirm authoritative outcome and next step; no success based only on click/provider URL |

## 6. Accessibility, responsive and data acceptance
Specify hierarchy and one primary action; reuse actual existing tokens/components after inspection. Semantic headings/labels, error association, keyboard path, visible focus, dialog focus return, meaningful non-repeating status announcements and no keyboard trap. Verify readable contrast, non-color status cues, touch targets, zoom/reflow, long names and wrapping on actual renders. Narrow mobile prioritizes action/context; desktop may show queue/detail together. Responsive web is not native device parity. If Persian/RTL is supported, check direction, mixed identifiers/numbers and reading order.
Display minimum required customer/request/workspace fields; never put real PII/keys in reports or fixtures. Instrumentation is a separate scoped proposal: outcome events, retry deduplication, actor/role, time window/denominator and privacy contract; no invented values or click-based eligibility/completion events.

## 7. Blocking questions before implementation
1. Which pilot category/area and real request/booking mode? Which service facts are authoritative?
2. What customer order ownership/action/status API and business membership/role contract apply? ENG-001 leaves these U.
3. Which authoritative payment status source defines linked versus eligible, and does skip affect only the tutorial?
4. Which admin exception workflow/roles/redaction rules exist? No new approval/refund/suspension capability implied.
5. What performance targets, test fixture/provider sandbox and supported platform environment will manager accept? No numbers invented.

## 8. Future five-test handoff — NONE EXECUTED
| Gate | Minimum acceptance cases | Owner/evidence |
| --- | --- | --- |
| T1 Unit/component | All shared states; submit pending; URL opened != linked; skipped tutorial != linked/eligible; server-confirmed status and error recovery; labels/copy | DashboardProbe; focused tests on actual revision; mocks labelled |
| T2 Integration/API/data | Customer ownership, authorized member/non-member, actual transition/conflict/retry and payment status contract | APIShield; isolated real API/DB or approved provider-test boundary, not mocked Prisma as live evidence |
| T3 E2E/UI/platform | Candidate role journey; approved sandbox handoff/return/pending/error; keyboard/focus/error announcements, narrow/desktop screenshots | DashboardProbe/MobileGate; native claims require actual build/device |
| T4 Security/privacy | Cross-workspace denial, customer/admin separation, expired session, restricted actions, provider return not authorization, no sensitive leakage | Security reviewer; negative cases and guards; no live payment/KYC mutation |
| T5 Performance/reliability | Queue/detail/status baseline, bounded polling/retries, latency/offline/open failure, no duplicate action or stale success | Reliability reviewer; manager-agreed environment/targets and observed measurements |

Missing permission/API/fixture/target/device is BLOCKED/UNVERIFIED, never PASS. Manager may accept this document statically; product completion requires the actual five-test gate.

## 9. Manager handoff
Recommend one candidate first slice: S0 truthful payment-link status, after APIShield confirms source/policy, while Sales researches one pilot. Then approve one bounded journey implementation; security/data review -> Antigravity/Cline delivery -> manager change-review form -> independent five-gate QA. No full app redesign or new CRM is commissioned. Ready for independent manager static review; demand, rendering, security and payment behavior remain unverified.