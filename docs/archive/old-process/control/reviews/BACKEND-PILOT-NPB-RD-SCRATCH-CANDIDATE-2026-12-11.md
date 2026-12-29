# NPB-RD-001 recoverable offline scratch candidate

**Status:** `PREPARED / RUNTIME BLOCKED`  
**Lane:** AB · **Owners:** Backend Contracts + ReleaseGuard · **Authority:** Amir's
Dec. 11 authorization is one synthetic, no-payment run only after every DPF
gate is positive. It does not authorize a build, pull, start, migration or
test while a required proof is absent.

## Recoverable artifact

The candidate is an ordinary copy outside the worktree, not a Git worktree:
`/tmp/neighborly-npb-rd-candidate-c49wlm/`. Its aggregate file-list digest is
`aaed68481502343b416977485f3bab7d1efa0053af9d318a66efca8c0eb4236a`, computed
over sorted relative regular-file paths and their SHA-256 values. This corrects
the superseded pre-QA aggregate `8648e97ca6a3d674e4aa36869904ef3b535b41775969233c4682031e903adac3`;
the five artifact hashes below are unchanged.

| Candidate artifact | SHA-256 | Role |
| --- | --- | --- |
| `README.md` | `bf4dc36405c6f9fd9ad4aaf132ccc71a971aab300993853bc0f7d1bafb31d551` | scope, controller and stop conditions |
| `compose.npb-rd.yml` | `85b11d47ed783cf986e6f0e1d77b1f2e38d543488ec39ce133f3d449ba30e5dc` | new labeled internal network/volumes; no host port, bind mount, socket, `env_file` or external service |
| `harness/npb-rd.redis-outage.integration.test.ts` | `1b555f9601e8e6cc29fa0cc0f04fd07f55ec9ef58f91c2c6b40b4b8a6374ba60` | synthetic draft → submit → invite accept → controlled Redis stop → fixed-time select → bilateral reread |
| `provenance/source-inputs.sha256` | `8409f0a3e55232829c0c9319b8eff9ff40ea227c1cd418bdbd7d5bafcbe4c4fd` | 15 allowlisted current source/generated-runtime input hashes |
| `provenance/migrations-70.sha256` | `dbd411602937cf56cdb159dbff46010e272b225e617488d3062ad0ab480c2617` | ordered path/SHA list for 70 copied `migration.sql` files |

The harness is deliberately not in the repository and must be embedded in a
future approved runner image; it is never host-mounted. It has no Docker
socket. After it emits its private readiness marker, a host controller would
re-identify the fresh labeled Redis container, stop only that container, then
continue the runner through `docker exec`. This is a proposed controlled
sequence, not an executed outage or isolation proof.

## Current gates

The candidate distinguishes the current 70 migration source from the historic
68-member Git source; neither establishes a deployed or accepted schema. It
also pins only selected generated Prisma evidence, whose generated schema is
not equal to the current source schema. There is no cached Node 22 image
matching the project Dockerfile, no digest-pinned runner embedding a complete
frozen source/dependency/generated-client tree, and no approved ephemeral
secret-injector identity. Static Compose text cannot prove actual no-egress.

| DPF | Current result |
| --- | --- |
| AUTH | owner authorization recorded for one run only |
| REV / schema | `BLOCKED`: runner provenance and a clean 70-versus-68 migration decision absent |
| TARGET / DB / NET / PORT | `BLOCKED`: configuration is inspectable but no runtime namespace proves the topology or database marker |
| FIXTURE / SECRETS | `BLOCKED`: synthetic identities are in the harness, but injector approval and created-fixture/cleanup proof do not exist |

No Docker resource, build, pull, app, database, Redis, migration, harness or
test was executed. Existing stacks remain excluded. **One next requisite:**
Amir must approve an immutable current-runner artifact and explicit clean
70-migration basis (including the synthetic ephemeral-injection identity); only
then may a new preflight create the fresh namespace and verify runtime
isolation before deciding on the already-authorized one test.

## QA handoff

QA Acceptance must independently rehash the candidate, verify 70/70 copied
migration membership, confirm the config does not name host ports, mounts,
sockets, `env_file` or existing stacks, and retain `BLOCKED` until runtime
provenance and every DPF proof exist. Static acceptance is not permission to
run NPB-RD-001.
