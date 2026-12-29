# NPB-RD-001 — Docker runtime-attempt gate

**Verdict:** `BLOCKED BEFORE RESOURCE CREATION`  
**Lane:** AB · **Executor:** Backend Contracts/APIShield + ReleaseGuard  
**Authority:** Amir's 2026-12-11 09:51 Toronto approval permits one synthetic,
isolated no-payment NPB-RD run only after all isolation gates are positive, and
teardown only of resources created for it. It does not waive the DPF gates.

## Pinned candidate and read-only runtime evidence

| Item | Evidence | Result |
| --- | --- | --- |
| Environment candidate | `BACKEND-PILOT-NPB-RD-ISOLATED-ENV-CANDIDATE-2026-12-11.md` SHA-256 `751bbcf8ea1056a0ff3bed015b53d6b01dc24837c9703424f5929f81e02c7570` | Candidate remains a non-running design. |
| Docker | client/server `29.4.0`, context `default` | Responds to read-only metadata queries. |
| Cached PostgreSQL | `postgres:16-alpine` `sha256:20edbde7749f822887a1a022ad526fde0a47d6b2be9a8364433605cf65099416` | Present; no pull. |
| Cached Redis | `redis:7-alpine` `sha256:8b81dd37ff027bec4e516d41acfbe9fe2460070dc6d4a4570a2ac5b9d59df065` | Present; no pull. |
| Possible runner | `neighborly-backend-test-web-app:latest` `sha256:45a9d39e1e18d3536eed293e6b3572b976aa18e9f639abf6aec8ee7d1f7a3b56`, created 2026-04-18 | **Not usable:** metadata has only generic Compose labels; it does not prove relation to the frozen current source, and its observed existing network is not internal. |
| Existing environments | `version04`, `neighborly_staging`, and their containers/networks | Observed only; off limits and untouched. |

## Frozen inputs and gate outcome

Read-only hashes: schema `a9cbfe9c…`, orders route `761e2834…`, Redis
`2d6d0bb9…`, PostgreSQL test `3c01dfb6…`, local migration additions
`30e11c74…` and `071aa4a8…`. The Git base has 68 tracked `migration.sql`
paths while the local inventory has 70; no applied-schema provenance is proven.
The current opt-in PostgreSQL test contains ordinary selection cases only, not
the authorized fixed-time/private-Redis-interruption NPB-RD harness.

| DPF | Status |
| --- | --- |
| `DPF-AUTH-001` | Satisfied by the named owner authorization. |
| `DPF-REV-001` | `BLOCKED`: dirty source, 68/70 migration gap, no runner-to-revision provenance. |
| `DPF-TARGET/DB/NET/PORT/FIXTURE/SECRETS-001` | `BLOCKED`: no positive isolated target, synthetic fixture/secret-injector identity, enforceable internal/no-egress topology, or fresh schema proof. |

## Non-actions and required decision

No Docker project, network, volume, container, database, Redis instance, port
binding, fixture, migration, application process, test, pull, install, or
teardown was created or run. Existing stacks remain running and untouched.

**Next owner decision:** provide an independently reviewable, digest-pinned
runner/harness that is attributable to a complete frozen revision and migration
basis; approve the synthetic fixture and ephemeral secret-injector identities;
and approve a demonstrably internal, no-egress topology. Re-run the bounded
preflight only after those inputs are available; do not infer readiness from
cached PostgreSQL/Redis images.
