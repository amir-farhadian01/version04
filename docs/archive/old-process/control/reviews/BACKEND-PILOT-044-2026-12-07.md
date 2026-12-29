# BACKEND-PILOT-044: ordinary intake and provider lifecycle

2026-12-07 UTC. APIShield execution in a separate session from the earlier
reviewer, against exact 034 current backend. Fresh migrated PostgreSQL and
local Redis; no egress, no NATS and no shared data. The runner seeded only
synthetic users, workspaces, catalog, and packages. It asserted zero
starting orders and attempts.

- Real customer draft 201 and submit 200; matching receipt and exactly one
  invite were created. Eligible business inbox 200 had one invite; a
  distant active comparison and a nearby inactive comparison saw no
  invitations in their own inboxes.
- Eligible provider accepted 200. The owner saw exactly one candidate and
  booked the fixed-time offer 200. Both parties reloaded the same contracted
  order and the provider inbox flagged it matched.
- A separate out-of-area customer received a durable submitted receipt
  with no eligible providers, no attempt. It reloaded unchanged.
- Separate DB read verified one matched attempt, one job, one relevant
  audit per transition, job phase and selected provider/workspace/package.
  Runner exit 0 and private listeners closed. No app/repo edits by executor.

This covers normal eligibility, new intake, handoff, acceptance and
durable selection, not real notice delivery, workload-wide reliability,
support, real participants, native or release. Independent QA Acceptance evidentiary review: bounded T2 PASS. It verified the exact 224-file candidate, the additional input manifest, actual router use, the zero-order starting assertion, and matched HTTP/DB and teardown records. It did not independently rerun this runner. The 409 case was separately proven, not part of 044.

Evidence SHA-256:

~~~text
569e3eb2374203c272cf40f69f820bf2d31a63dceb352b2e4fe227b5e76e9048  /tmp/neighborly-intake-p0-044-NvtM7bpd/run.sh
037a0356d3d9de64b3afe0a59831260638cf4f4aa94bdaff73456eb248c4982e  /tmp/neighborly-intake-p0-044-NvtM7bpd/result.log
d046d31edb69a44d3821e661b0eefa02a76b9abd77661381733e014ae932bdc2  /tmp/neighborly-intake-p0-044-NvtM7bpd/db-result.log
~~~
