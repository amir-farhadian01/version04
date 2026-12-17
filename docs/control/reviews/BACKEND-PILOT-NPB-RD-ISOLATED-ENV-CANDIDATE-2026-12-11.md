# NPB-RD-001 — isolated local environment candidate

**Verdict:** `BLOCKED — static candidate only`  
**Lane:** AB · **Owner:** Backend Contracts/APIShield + ReleaseGuard · **Skill:** `neighborly-quality` 0.1.0  
**Scope:** a non-running, local-only design for a future disposable test environment. It is not a Compose file, runtime configuration, image pull, authorization, or test result.

## Boundary and exact inputs

This review follows the Company Gateway environment rule that a disposable target needs a new project, dedicated network/volumes, synthetic fixtures, and no access to staging/live, real CRM, Stripe, email, carriers, or external webhooks. It does not read current configuration, `.env`, databases, or secrets, and does not inherit the normal development stack.

| Input | SHA-256 / identity | Use |
| --- | --- | --- |
| repository base (Git commit identity, not SHA-256) | `e859e93e094a77a69ba95c912267b334c24cd63c` | identity only; dirty worktree prevents a frozen executable revision |
| `gateway/ENVIRONMENTS.md` | `e5f085e80fbde49e2e16dba6e0cf68fa1c8f01e0da360d0614618489cf5d2b3f` | isolation requirements |
| NPB-RD plan | `5a2a12c7120bf20c33f9cf751b36337ce79a9de12e349c3341e3b98b4c6ce2a3` | test intent and DPF gates |
| DPF revision/fixture preparation | `e430d4e5f0607643ec75cba2f0f19a874bc8bace6b90665af6521f29bc71f687` | existing harness limits |
| Dec. 11 preflight | `6c804c589b03e3469f688b20b299b3d81671c0b5e012c2dcb2f7fbd62e759483` | blocked prerequisites, not repeated here |
| independent preflight QA | `88221db503486739655feba74175e8c823504e87bac7116af715f9499968fdbe` | independent blocked verdict |
| Lane AB task record | `a2fdb2a90a9a69a0e8c8194295fb9ff5c303a30d524d7717ca8f1e5185a43431` | current routing context |

The Dec. 11 preflight did not start or inspect Docker; it established no usable local Redis provider or enforceable no-egress boundary. That blocks any service-start preflight and therefore prevents instantiating or validating this design under the recorded evidence. Docker was not needed for that blocked-preflight verdict and is not necessary for this static verdict: an equivalently isolated, separately approved local provider could be evaluated later if it proves every DPF requirement.

## Proposed scratch template — deliberately non-executable

Use a newly generated `<run-id>` only after a future authorization names it. The following is a review template, not a committed config and contains no credential value:

```yaml
identity:
  project: neighborly_npb_rd_<run-id>
  database: cycle_npb_rd_<run-id>
  marker: NPB_RD_SYNTHETIC_<run-id>
  fixture_namespace: npb-rd-<run-id>
runtime:
  postgres_image: <approved-digest-required>
  redis_image: <approved-digest-required>
  runner_image: <approved-digest-required>
network:
  name: neighborly_npb_rd_<run-id>_internal
  internal_only: true
  attached_networks: [neighborly_npb_rd_<run-id>_internal]
  external_routes: disabled
storage:
  postgres_volume: neighborly_npb_rd_<run-id>_pg
  redis_volume: neighborly_npb_rd_<run-id>_redis
  host_mounts: forbidden
  host_sockets: forbidden
ports:
  publish_to_host: false
  runner: internal-only
identities:
  database_user: synthetic_npb_rd_<run-id>
  redis_user: synthetic_npb_rd_<run-id>
secrets:
  source_identity: <separately-approved-ephemeral-injector-required>
  env_file_loading: forbidden
  committed_values: forbidden
fixtures:
  accounts: [synthetic_customer, synthetic_owner, synthetic_eligible_provider, synthetic_unrelated_provider]
  external_outputs: [disabled_or_stubbed]
```

Its required topology is an internal-only runner plus isolated PostgreSQL and Redis, all on the one newly named internal network. The runner reaches services by internal DNS only; no service publishes a host port. No normal Compose `extends`, profile, environment file, default network, host volume, Docker socket, host process, staging/live URL, Stripe/email/webhook route, or real identity is permitted. “Internal-only” is a requested property, not current proof of egress denial.

## What this candidate resolves—and does not

| DPF | Candidate disposition | Evidence status |
| --- | --- | --- |
| `DPF-REV-001` | Candidate consumes a future frozen manifest only. | `BLOCKED`: dirty base and no complete manifest/generated-client/applied-state provenance. |
| `DPF-TARGET-001` | Defines isolated names and service roles using `<run-id>`. | `BLOCKED`: no named approved runtime/project exists. |
| `DPF-DB-001` | Defines a unique `cycle_npb_rd_<run-id>` DB and synthetic marker. | `BLOCKED`: neither exists; no non-target proof. |
| `DPF-NET-001` | Requires one internal network and no external attachment/route. | `BLOCKED`: structural intent is not an enforceable, demonstrated egress denial. |
| `DPF-PORT-001` | Avoids host publishing when the runner remains internal. | `BLOCKED`: this is not a verified runtime topology; if any host port becomes necessary, fresh ownership reservation/collision proof is required first. |
| `DPF-FIXTURE-001` | Restricts inputs to four synthetic identities and named marker/namespace. | `BLOCKED`: no approved fixture manifest, executor, or teardown evidence. |
| `DPF-SECRETS-001` | Requires an approved ephemeral injector identity without values or `.env`. | `BLOCKED`: source, access boundary and approval absent. |
| `DPF-AUTH-001` | Requires a later authorization specifically naming runtime, Redis interruption, test and teardown. | `BLOCKED`: Dec. 11 authority was preflight only. |

## Missing immutable runtime inputs and required approval

Before any attempt to start anything, a future owner must supply and have independently accepted: exact approved PostgreSQL, Redis, and runner image/runtime identities pinned by digest (or a non-Docker equivalent); positive enforcement evidence for no staging/live/Stripe/mail/webhook egress; the complete revision manifest; synthetic fixture and teardown owner; secret-injector identity with no values exposed; and port evidence if the internal-only rule changes. Docker was not inspected and was not needed for this static `BLOCKED` verdict; this document does not prescribe installing, starting, or repairing it.

The future explicit authorization must be distinct from Dec. 11 preflight authority and must name the exact project/namespace, target revision, runtime provider, private Redis interruption, bounded NPB-RD test, and teardown. Legal-only/AA2, shared/live environments and Stripe remain held.

## Verification and QA handoff

**Actual checks:** documentary hash calculation and static cross-check only. No Docker/app/service/DB/Redis/network command, migration, reservation test, runtime test, package install/pull, current-config/secret read, Git write, or external call occurred.

**Independent QA target:** `docs/control/reviews/BACKEND-PILOT-NPB-RD-ISOLATED-ENV-CANDIDATE-2026-12-11.md`, exact final SHA-256 to be calculated independently after handoff. QA must verify the six SHA-256 input hashes and the separate 40-character Git base identity, confirm the candidate has no normal-stack inheritance, host mounts/sockets, published host port, secret value, or external route, and return only `PASS`, `FAIL`, or `BLOCKED`. A static review cannot accept runtime readiness or `NPB-RD-001`.

**Status:** ready for independent static QA of this candidate; blocked for configuration creation, environment execution, and every behavioural/release claim. Docker is **not required for this static verdict** and is currently unavailable for a Docker realization.
