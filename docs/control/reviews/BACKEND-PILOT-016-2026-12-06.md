# BACKEND-PILOT-016: shared daily limit for walk-in and scheduled direct booking

2026-12-06 Toronto. IMPLEMENTED_PENDING_QA; APIShield executor only.
Mandate C, Gateway environment and Five-Test Gate apply. WSL base
e859e93e094a77a69ba95c912267b334c24cd63c with unchanged inherited work.
routes/orders.ts SHA-256: 43fb85df123d3fc8c056489a69d9744f748a30700b908d04ea0d40487df205e2.

ADR-0065 already requires the provider's current-day cap for walk-in.
Keep the existing Redis precheck but make the final confirmed-order count
and insert atomic under the scheduled direct writer's same provider lock.
A walk-in is immediate; no new exact-minute rule was added. The shared count
uses the same local-day/status semantics as the existing direct path.
No role, product setting, protected module, frontend or migration changed.

T1 typecheck and whitespace passed. T2/T5 bounded: 11 checks passed against
a disposable PostgreSQL 16.14 instance built by the full migration chain
and isolated Redis. A legitimate walk-in and a scheduled order both passed
their initial capacity read before competing for the only daily place:
one persisted result, one 409, one success audit and one mocked confirmation;
a later walk-in also returned 409. Both hosts checked for ports 25694/26494;
test identity verified before writes, loopback only, no external outputs.
Both services stopped and listeners cleared. Evidence /tmp/neighborly-mixed-capacity-016-RdnzhsWU.

Does not settle scheduled quote-selection policy, cross-package cap
precedence, or legacy rollout and business-time-zone policy. T3, wider T4/T5
and independent review remain open. Skill lesson: when two existing writers
already share inventory, validate the mixed pair, not just duplicate calls
to each route. No release or shared-environment action.
