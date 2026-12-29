# NPB-RD-001 scratch candidate — independent static QA

**Verdict:** `BLOCKED` (static QA only; no runtime authority)

**Reviewed candidate:** `/tmp/neighborly-npb-rd-candidate-c49wlm/` against
`BACKEND-PILOT-NPB-RD-SCRATCH-CANDIDATE-2026-12-11.md`. QA did not invoke
Docker, a network, a build, a test, a service, or a database.

## Exact static evidence

- The five listed artifact hashes match the candidate report exactly:
  `README.md bf4dc36405c6f9fd9ad4aaf132ccc71a971aab300993853bc0f7d1bafb31d551`,
  `compose.npb-rd.yml 85b11d47ed783cf986e6f0e1d77b1f2e38d543488ec39ce133f3d449ba30e5dc`,
  `harness/npb-rd.redis-outage.integration.test.ts 1b555f9601e8e6cc29fa0cc0f04fd07f55ec9ef58f91c2c6b40b4b8a6374ba60`,
  `source-inputs.sha256 8409f0a3e55232829c0c9319b8eff9ff40ea227c1cd418bdbd7d5bafcbe4c4fd`, and
  `migrations-70.sha256 dbd411602937cf56cdb159dbff46010e272b225e617488d3062ad0ab480c2617`.
- `sha256sum -c` accepts all 15 source-input and all 70 ordered migration
  entries. The copied migration set is 70/70, has no missing or extra listed
  path, and every pinned input and migration also matches the current local
  file named by its pinned path.
- There is no `.git` directory or symlink in the candidate. Static Compose
  inspection finds no published `ports`, bind mount, Docker socket, `env_file`,
  external network, host network, normal-stack name, or host alias. Its only
  volumes are fresh named PostgreSQL/Redis volumes; the one network is marked
  `internal: true`.
- The README and candidate report retain `PREPARED / NOT AUTHORIZED TO RUN` and
  explicitly deny a deployed/accepted schema inference. The candidate has no
  runtime proof of isolation/no-egress, runner provenance, clean 70-migration
  basis, or synthetic secret-injector approval.

## Blocking discrepancy and disposition

The report's aggregate file-list digest is `8648e97ca6a3d674e4aa36869904ef3b535b41775969233c4682031e903adac3`,
but independent deterministic recomputation over every regular candidate file
(`find . -type f -printf '%P\\n' | sort | xargs sha256sum | sha256sum`) is
`aaed68481502343b416977485f3bab7d1efa0053af9d318a66efca8c0eb4236a`.
Individual contents are intact, but the asserted aggregate identity is not.

**Required next action:** Backend Contracts/ReleaseGuard must correct or
explain and re-pin that aggregate digest, then independently obtain positive
runtime DPF `REV/schema`, `TARGET/DB/NET/PORT`, and `FIXTURE/SECRETS` evidence.
Until then, Docker resource creation, Redis stop, migration, harness, and the
single booking test remain stopped. This review neither approves NPB-RD-001
nor establishes release or AA2 readiness.

## Addendum — corrected candidate report recheck

QA re-read report SHA-256
`8919343f2afaa062cb16f84b5fcd6f29f8e3c049f0e915b6a70d154a15f97018`.
It now pins aggregate `aaed68481502343b416977485f3bab7d1efa0053af9d318a66efca8c0eb4236a`,
which equals the same independent sorted-relative-regular-file recomputation.
The former aggregate-identity discrepancy is resolved; the report explicitly
marks `8648e97c…` superseded and none of the five individual artifact hashes
changed.

**Verdict remains `BLOCKED`:** the correction is static metadata only. Positive
runtime evidence for DPF `REV/schema`, `TARGET/DB/NET/PORT`, and
`FIXTURE/SECRETS` is still absent, so no Docker resource, migration, Redis
outage, harness, or booking test may start.
