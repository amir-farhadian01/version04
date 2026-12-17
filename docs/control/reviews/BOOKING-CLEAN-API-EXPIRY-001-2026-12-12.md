# BOOKING-CLEAN-API-EXPIRY-001 — 2026-12-12 UTC

Status: INDEPENDENT_BOUNDED_EXPIRY_SCENARIO_PASS / WINDOWS_WRAPPER_NOT_PASS / NOT_MERGED. One ordinary run. Reconstructed regular server.ts, verified owned disposable PostgreSQL app and media DBs and Redis, no external route, 69 known migration names, HTTP 200 readiness with required components up/optional NATS degraded.

Exactly one synthetic invitation deadline was aged. Late response returned 404 and left the same order matching/unbooked with positive time and unchanged second invitation. No job/accept/selection in intermediate SQL. The valid provider then accepted and booked on that same order with both fresh logins reopening the same job. Final SQL one job and selection, no payments/ledger. HTTP and SQL confirmed autoMatchExhausted can coexist with a valid invitation and positive time. Pre/post pin bytes matched, no remaining listeners.

Inner Linux assertions and disposal reported exit 0; outer Windows wrapper reported 1 without an independent outer status artifact. QA accepts the evidenced booking scenario only, not the wrapper or whole backend, and did not rerun. No live systems, payment, outage, release or push.

SHA-256 result 598ecd0ff8285493fe7b997fa4778ea79111d5bab6e66924dda7e71354a3b23a; both pin records 49321c8879ee993299e1db008712f10f299d0b0dc39ff057dc86024051efdbcd; migration-name digest c09147bd6054861db09a5b4b0c43c4cf6eb3a8579aa481ca4d0822ea3856c54d.
