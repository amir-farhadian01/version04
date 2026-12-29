# RUN001 T5 bounded workload
Declared2026-10-26 before measurement. Source budget reference docs/TESTING.md:253 p95<200ms under normal load;this is a narrow local single-user check,not production-load certification.
Baseline: currently running original API process25975 started before LIVELOGOUT edits,Node22.14.0/nativePG16 port55440,single process,synthetic provider fixture,Redis/NATS absent. 1login,1warmuphealth,10sequential health+10sequential authenticated me requests;no concurrency/externaltraffic. Cap22requests and15seconds;record all statuses,durations,p50,p95,max. No repeated rate-limit requests. Candidate repeat only after source passes independent review and manager restarts owned API on exact hashed revision. Redis-down logout deny regression is reliability requirement separately. No dependency shutdown,stressload or installs.

## V1 50-client local read workload — 2026-11-12

Run ten waves of 50 simultaneous loopback requests at three-second intervals over 30 seconds against RUN001. Use separate loopback source addresses to model the existing per-IP limiter without changing it. Rotate public catalog and banner, customer order list and notifications, and provider workspace overview. Authenticate the existing synthetic customer and provider before the timed window. Acceptance for this workload is zero failed responses and p95 under 200 ms for each route. Stop on a failed wave. This workload measures reads on a single local API instance with two synthetic authenticated identities. Production topology, writes, recovery and long-duration load require separate evidence.

Follow-up diagnostic. The first cold wave exceeded the target. Run the same 30-second workload after one explicit 50-request warm-up wave. Report both measurements separately.
