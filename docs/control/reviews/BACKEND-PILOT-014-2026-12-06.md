# BACKEND-PILOT-014: one decision on the current matched inbox order

2026-12-06. IMPLEMENTED_PENDING_QA; bounded APIShield executor evidence,
not acceptance. Product Mandate C, Gateway standards, Five-Test Gate and
Neighborly Quality apply. Base e859e93e094a77a69ba95c912267b334c24cd63c,
inherited dirty changes preserved. routes/workspaces.ts SHA-256: f57b6fccba41c1d1602957fc23ecc60a55b88df6030c6c967d7245e063f9ba31.

For workspace acknowledge/decline of a matched attempt, claim the order
first only while it remains matched to that package/provider/workspace.
Claim the attempt in the same transaction, roll back on a failed claim,
and return 409 without audit, event or rematch by the losing request.
Success status, role checks and prior invite path are unchanged. This
guard does not allow a stale attempt to reopen an already-contracted order.
Revisit the distinct quote selection lifecycle if a customer-selected
agreement needs a later explicit provider action.

- T1: typecheck and whitespace check passed; 593 backend tests passed,
  2 PostgreSQL opt-in cases skipped in that suite and rerun separately.
- T2/T5 bounded: 10/10 real PostgreSQL/Redis isolated checks. One legitimate
  simultaneous acknowledgement and decline, both seeing the same matched
  state, yielded 200 + 409, coherent order/attempt, one audit and one
  mocked event. Invite, selection, last-slot and bilateral-read regressions
  passed. Loopback 25692/26492 checked on Windows/WSL; disposable fixture
  identity, network isolation and listener cleanup confirmed.
  Evidence /tmp/neighborly-matched-inbox-014-bqz4ibPD.
- T3, wider T4 and T5, and independent acceptance remain open. Shared
  booking capacity and protected expiry are separate open items. No
  protected file, frontend, shared environment or Git publication touched.

Skill lesson: for a two-record order decision, conditionally write the
parent first in the same order as other writers, then guard the attempt;
transaction rollback is necessary if the second claim no longer applies.
