# FIX-001 Manager QA review — revision required
Date: 2026-10-25. Owner: Codex; independent static reviewer: qa_council. Role/skill: neighborly-ceo-review, existing QA coordinator. Scope: wizard payment contract and regression, no backend policy/runtime.
Consumed wizard SHA256: D430FC86453AA7546E536BF7F1F84CEAAEED621A75E7305FD99EBC1463AD7FBB
Consumed test SHA256: 37DC364846E9ACD2916A10A01D83C57DEC7C4DB01F3BB3D686228A84C57F69CD
Independent execution: npm exec --offline --no -- vitest run src/pages/business/__tests__/OnboardingWizard.payment.test.tsx src/pages/business/__tests__/DashboardRecovery.test.tsx --reporter=dot in frontend via existing WSL Node22 runtime. Exit0:2files15tests PASS,5.04s; mocked component evidence only.

Manager verdict NEEDS_REVISION, independently corroborated by qa_council: no explicit later status recheck; immediate check cannot observe completed setup later; unconfirmed/error state hidden and promise of automatic confirmation unsupported. Missing effect cleanup and unguarded late connect POST permit stale workspace/unmount side effects. Existing unmount test asserts no result, so proves no guard. Developer RED counts contradict themselves. Precise correction sent directly to same Cline task, same3files,15minute cap, no service/install/backend/policy/provider/commit changes.

T1: existing15cases pass but required edge coverage incomplete. T2: envelope statically checked only, real integration UNVERIFIED. T3: actual browser/screenshot UNVERIFIED, no startup. T4: static stale-workspace concern FAIL pending correction, actual auth-boundary tests UNVERIFIED. T5: reliability edge gap FAIL; measured baseline UNVERIFIED. No ACCEPTED_VERIFIED.

Rollback: only task-owned wizard/test hunks after review; preserve other dirty changes. Next owner Cline, then independent manager/QA review at corrected hashes. No release/credential/data authority follows.

Independent qa_council corroborated NEEDS_REVISION at wizard D430FC86453AA7546E536BF7F1F84CEAAEED621A75E7305FD99EBC1463AD7FBB/test37DC364846E9ACD2916A10A01D83C57DEC7C4DB01F3BB3D686228A84C57F69CD. Cline visible Thinking/Cancel confirms corrective task received; no duplicate task sent. Existing15case result remains evidence for pre-correction content only and will not be reused after code changes.

## 2026-10-26 Revision2 independent check
Wizard D5121A9FF931B385B90EC2EE661906E85ED798B4754BCB128BAC1540A63D8FE2; test 0D2FD4FE161930E99DB8FF66187182C13A8FE293B58CFCE8F71C3F282C918CFB. Same focused+adjacent command independently exit0:2files19tests PASS,4.87s. Manual recheck, popup-blocked branch and lifecycle cleanup added. Still NEEDS_REVISION: connecting not reset across workspace; stale POST catch/finally state writes unguarded; keyed router test forces remount and does not verify same-instance parameter change; recheck ignores authoritative false and initial status errors swallowed; automatic-confirmation copy retained. Third and final bounded correction sent to Cline, same3files10minutes; no fourth automatic fix loop. T2–T5 product gates remain unverified; no runtime start.

## 2026-10-26 Revision3 independent disposition
Consumed wizard SHA256 B75761E5D38CA3E7031DE9D5741D1ED353F5677C1650BC27364D586484DA47EC; test C4C79C77AC2182DAA2230A564D2A903B330BE4D3CEFA57ED59E859414487EFC3.
Manager source review plus independent qa_council cleared the previously requested isolation/recovery corrections: connecting reset, guarded connect catch/finally, false status handling, same-instance navigation tests, truthful manual copy and corrected report.
Independent checks via existing WSL Node22 frontend environment:
- npm exec --offline --no -- vitest run src/pages/business/__tests__/OnboardingWizard.payment.test.tsx src/pages/business/__tests__/DashboardRecovery.test.tsx --reporter=dot: exit0,2files23tests PASS,5.01s.
- npm exec --offline --no -- vitest run --reporter=dot: exit0,16files131tests PASS,13.07s. Existing tests printed ECONNREFUSED127.0.0.1:3000 stderr; overall runner PASS is not live network proof. No app/service was started.
- npm run typecheck: exit0.
- npm run lint: exit0,0errors,1warning in unchanged BusinessMessages.tsx:212 missing useEffect dependency.
- git diff --check for wizard: exit0,CRLF conversion warning only.

Remaining finding FIX-001-QA-002/P2: connected -> manual refresh rejects sets statusError but banner is gated by !stripeLinked; failure is invisible while previous connected badge remains unqualified. Last-confirmed state may be retained only with visible failure/stale qualification. This scenario is absent from current tests. Independent qa_council corroborates. Three correction cycles exhausted; no fourth automatic edit/dispatch initiated. Record in board for separately scoped disposition.

Gate disposition at these hashes: T1 existing suites PASS but newly found case untested; T2 real isolated integration UNVERIFIED; T3 actual browser/screenshots UNVERIFIED; T4 source isolation reviewed, live auth/tenant negative checks UNVERIFIED; T5 deterministic edge tests exist but measured reliability/performance gate UNVERIFIED. No ACCEPTED_VERIFIED. Manager status BLOCKED_FOR_FINAL_ACCEPTANCE with one known P2 and remaining live gates; original requested corrections cleared, not a new claim of full product DONE. No commit/deploy/backend policy change.
