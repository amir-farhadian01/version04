# HOME-TRUTH-001 independent review — 2026-11-04

Read-only static review of actual NeighbourhoodBanner.tsx diff, new two-case test, weather endpoint contract and release-ledger.json evidencePath correction. No runtime requests, source edits or independent test reruns. Manager reports focused tests/build passing; not independently re-executed here.

## Finding

P2 accessibility: frontend/src/components/home/NeighbourhoodBanner.tsx outer container now has role=button and aria-label while containing the entire expanded information panel. Button descendants are exposed as presentational, so headings for Weather & Alerts / Active Alerts lose heading semantics; the explicit accessible name also omits current weather/alert details. Use a dedicated native disclosure button with aria-expanded (and ideally aria-controls), keeping the expanded information in a separate region outside the button role. Verify keyboard expansion plus heading/alert text accessibility, rather than only attribute toggles.

## Verified observations and limits

Fabricated +1h/+2h/+3h values are removed and hourly unavailability is explicit. Enter/Space handling matches the focused test's transitions. Disabled temperature/condition are hidden; existing disabled-weather endpoint also returns humidity/wind null. No functional blocker found in this narrowly reviewed data-honesty change. Existing layout and weather icon mapping were not changed or broadly audited.

Ledger correction resolves to existing docs/launch/evidence/2026-10-06-g009-staging/e2e-20261006-023252.md. Artifact identifies historical staging revision f7d31bad65ae0db0da3812e6dae66effa4afdb24 and payment BLOCKED-BY-CONFIG. Change only repairs the path: candidate status, historical revision context, null deploy/image fields and payment limitations are retained. It provides no present-revision or production acceptance upgrade.

## Correction re-review — 2026-11-04

Original P2 heading/expanded-content semantics finding is CLOSED_STATIC: outer button role/click handler removed; native disclosure button has aria-expanded and useId-based aria-controls; details heading is a sibling outside the button. New focused assertion checks heading role. Tests/build and real keyboard interaction remain manager-owned evidence, not independently rerun here.

Remaining small accessibility correction: visible Show details / Hide details text is overridden by aria-label Weather and alerts for {area}; include visible label phrase in accessible name to support label-in-name/voice interaction. Also rename current test description or add actual keyboard simulation: it currently uses fireEvent.click despite saying keyboard. No runtime requests made.
Manager follow-through: corrected label-in-name (visible Show/Hide details now included in aria-label), renamed click-only unit test honestly, final2focusedtests PASS and realmobile Enter/Space PASS on final source; screenshot /tmp/run001-home-truth-mobile.png. No remaining finding from this peer review is claimed as full-product acceptance.

Final static follow-up: Show/Hide details phrase is now included in aria-label and unit title accurately describes native disclosure behavior. Remaining label/test-description comments CLOSED_STATIC. No HTTP or independent runtime test performed.
