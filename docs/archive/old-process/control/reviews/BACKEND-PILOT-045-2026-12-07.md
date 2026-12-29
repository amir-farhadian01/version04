# BACKEND-PILOT-045: ordinary intake with Redis unavailable

2026-12-07 UTC. Executor bounded dependency-down evidence for the exact
034 backend and 044 extra inputs. Both fingerprints matched before and
after, and copied migration/schema input matched the checkout. Fresh
no-egress namespace, verified disposable PostgreSQL and real routers.
No Redis process started; the configured port had no listener before
the API and after the workflow. NATS also had no listener.

The existing ordinary 044 flow still passed: real synthetic orders
started from drafts, eligible workspace inbox got one invite while the
distant and inactive comparisons got none, provider accepted, owner
selected a fixed-time offer, and both reloaded contracted. An out-of-area
request saved and reloaded no eligible providers. Separate DB checks
verified the selected order, one matched attempt, one job and expected
audits; no out-of-area attempt. Exit 0; private listeners were removed.

This covers initial Redis unavailability, not losing Redis midflight,
multi-instance fallback behavior, actual notification delivery,
performance at load or release acceptance. Redis behavior for auth
revocation and other features is not inferred. No application change,
live operation or external send. Lesson: retain PostgreSQL as the
asserted booking source and verify listener absence, not a stub switch.

Evidence SHA-256:

~~~text
b065c6d32246e2d9e86bf270c551d7164fc8916298ff0d6e51787a389c62a0f1  /tmp/neighborly-intake-redis-down-045-F837y3dA/run.sh
3c9168f767a44467691350e47ee029d4ee599a987e018ae5adadfb02e47799e0  /tmp/neighborly-intake-redis-down-045-F837y3dA/api.ts
c8b6b069bf6ccdca4b84ce7839e21f082bbd6a4b119acbbe9aed10e840feab65  /tmp/neighborly-intake-redis-down-045-F837y3dA/check.mjs
87a5c55f99a3b49d0168f449c252179ec70d095137781d71465535ed3f25975b  /tmp/neighborly-intake-redis-down-045-F837y3dA/db.mjs
05b98641c44302013cea3222191362a170294e2b97ea209ae946b34ca52423f5  /tmp/neighborly-intake-redis-down-045-F837y3dA/result.log
d046d31edb69a44d3821e661b0eefa02a76b9abd77661381733e014ae932bdc2  /tmp/neighborly-intake-redis-down-045-F837y3dA/db-result.log
f6c80bc3c3e09bb3a6522b8ef13135947d988548964f01d2a3d32851ab9f68c5  /tmp/neighborly-intake-redis-down-045-F837y3dA/migration-parity.log
~~~
