# ONBOARD-HOURS-001 — Persist opening hours through existing contract

2026-10-26; operational-completion goal. Same Cline/DashboardProbe after workspace-route fix;20minutes<=8sourcepaths3attempts. No dispatch yet.

Observed: wizard saveHours PUT /api/companies/<workspaceId> body {business_hours:hours}; real disposable API returns500,Prisma unknown argument business_hours. Company has no such scalar. Existing PUT /api/companies/:id/portfolio explicitly accepts businessHours and persists BusinessPortfolio.businessHours JSON;public BusinessPage reads that same JSON. This is opening-hours display content,not authorization to implement booking availability/BusinessHours schema writes.

Allowed edits frontend/src/pages/business/OnboardingWizard.tsx, existing relevant wizard test file or new focused onboarding-hours test in same test directory; evidence docs/control/reviews/ONBOARD-HOURS-001.md. Read exact these files plus routes/companies.ts,routes/businessPage.ts,prisma/schema.prisma,frontend/src/pages/public/BusinessPage.tsx (<=8distinct sourcepaths including test files). No backend/schema/policy edits;do not callgenericcompanywrite with unknownfield.

Use existing portfolio endpoint and canonical camelCase businessHours wrapper,retain seven days/open/close/isOpen content. Advance only on successful persistence;on403/500 stay onHours and show error. No mocks that accept every URL/body. Add regression asserts actual endpoint+payload and error behavior. Existing payment flow regressions must retain valid coverage.

Wizard Next/Back/Skip/Save controls implemented as div onClick are not keyboard-operable and do not expose button role;manager browser getByRole could not activateHoursNext. Convert existing navigation/action controls in this same wizard to semantic type=button with disabled saving state while preserving layout and preventing duplicate submissions;leave actualdecorativeDIVs unchanged. Meaningful keyboard regression,not snapshots. No stylingredesign.

Checks localNode22 frontend typecheck,focusedwizardtests,build. Manager independently uses real provider fixture /tmp/run001-fixtures.json on API8080/Vite5173,clicksHoursNext bybuttonrole,then confirms BusinessPortfolio.businessHours through disposableDB or canonical publicread. No paymentconnect/external/authbehavior/rolegrants/install/git actions. Preserve fixtures and previous source work.


Manager visual refinement before dispatch: screenshot /tmp/run001-wizard-hours-layout.png (1440x1100) proves TWO floating bottom navs overlap the HoursNext action at y841;both mouse attempts timed out because CTA was obstructed. This is a real layout defect,not only a test selector issue. AppShell already owns sharedBottomNav;wizard renders a second absoluteBottomNav. Read frontend/src/components/layout/AppShell.tsx as an extra exact input (still<=8paths). In allowed wizard file remove its redundant localBottomNav and reserve sufficient scrollable bottom safe area for the sharedshell nav;do not edit globalAppShell or redesignotherpages in this task. Ensure Next/Back/Finish visible/clickable with pointer AND keyboard at390x844 and1440x1100;manager will verify real screenshots/elementhit-test. Preservepaymentracefixtures. Existing actual PUT unknownbusiness_hours500 reproduced directly;openinghours persistence correction remains required.

Hours-task accessibility input: dayopen/closedtogglesarealsointeractivecontrols;makekeyboard-operablebutton/switchwithdayname+checkedstateinallowedwizardfile,preserveexistingdayvalues/visualdesign. No newbookingavailabilitylogic.
