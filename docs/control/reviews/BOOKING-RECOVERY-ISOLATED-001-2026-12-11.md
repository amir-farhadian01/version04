# BOOKING-RECOVERY-ISOLATED-001 — Toronto 2026-12-11

Independent QA PASS for exact composed scratch candidate and one ordinary no-payment multi-order workflow. Existing fixed-quote selection and unpaid cancellation guards were composed onto the previous isolated submit candidate without changing original product files. Exact runtime input prerequisites remain mandatory. Typecheck passed.

- Full slot returned typed 409, kept the same order waiting with both accepted offers and no booking. The alternate booked on that order and both actors freshly reopened it.
- Unpaid cancellation freed the same slot. A waiting customer then selected their original offer on the same order and both actors freshly reopened it.
- SQL: three historical jobs/selections, two active contracted jobs and one cancelled, zero formal contracts, payments or ledger entries. Fresh named PostgreSQL and healthy owned Redis/API were isolated to a loopback-only namespace; no listeners after teardown, exit 0.
- No new release/AA2/Stripe/Redis-outage evidence and no push or deploy. Earlier duplicate-after-success evidence belongs to its prior candidate; this run demonstrates an ordinary post-cancellation retry, not a duplicate-success retest.

SHA-256: composed patch 8a9e790c7d55e01981c402479c43042c45b0f720fb3576662f66e16168fe79d1; route 1d7bb9b0069d9ced41ded6137a360f5a19b95197a04d03d63eb7b0d12e558ead; manifest 184c28882a297a43c2141b6cf3eec304c3273d0786d6d281159c7ba14c5bdc22; source a5bd7e175185079f54baecbab65813d3e58d22ab133d954e1ea1622777e5da2d; result aa3b52d7719419c7e500bc0455ee443a5aacb478ffc7ae17701ac26d6534ea8a; SQL 81089f074eddfa77fac4d73a8e8fd136379e02333811d4ec303bd5498a5f5dd5; HTTP assertions 22089cf41a4d8d1c965badec43c60339514538671146cbdfc1d60a1cacb92a50; runner e85991df2ff5000ad28c3dd96f2ba57995f7fad4e1535475a80f577dd407a817; typecheck 72655a397c8dd5597be213be0f0e93aa991320f9782854c6ac3d3d42cee9f107.
