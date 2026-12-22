# SUBMIT-OUTCOME-ISOLATED-001 — Toronto 2026-12-11

**Verdict:** BOUNDED POSTGRESQL PASS, exact four-file scratch candidate; independent QA verified evidence without rerunning. Not merged, not release or full booking acceptance.

Backend Contracts isolated only submit and related customer readbacks, focused test, nullable outcome schema field, and additive migration. Existing pinned matching helpers are inherited prerequisites, not part of the patch; the patch is not standalone. The original worktree/index and all shared services were untouched.

- Focused offline: 12/12; log SHA-256 810b9708fb232423481e28f70d370268c7c7f1734038f470790caac4c6d0db32.
- One synthetic no-payment case on run-owned loopback-only PostgreSQL: 201 draft; 200 submit with no eligible providers; fresh login, owner detail and status readback persisted the outcome; repeat 409 ALREADY_SUBMITTED with same ID. SQL exactly one order and submission audit, zero attempts, jobs, payment/ledger. No retry; exit 0 and cleanup verified no listeners.
- Patch SHA-256 b53dfddf7e90c6993b809b5cdf52a3579a0f7d48407e949d801789bf254d129c; candidate manifest 2475012350d315979ed511a002ccccb5d5310b2ff8495194d021eea468ab64ba; prerequisite manifest 65131dfc3bd501fc2ad9dac36e3aa06c74c782d09eb38c1d0fc320f8601b9861.
- Runtime result SHA-256 25c6fdafb74a64633df4e7972152742ec55dd52a6a1e8152a171385bcc763515; DB result 3b2a913f66799382f7da64d86ea0a2fc1236906a02f410ccfcfaaabec2a98fd2; runner 07dfadf770e5e28ed0d9d9fb5b7141172b5a69b5dad1c8069b305ae84622a497; HTTP output f4d1b1cc90731dec5c3ceb46d029fb76f951d1e860291c7ff2586b3036e8abd2.
- No Redis outage, booking, AA2, AA5, push, or deploy. This result cannot be transferred to a changed candidate; any integration must preserve exact dependency provenance and receive separate acceptance.
