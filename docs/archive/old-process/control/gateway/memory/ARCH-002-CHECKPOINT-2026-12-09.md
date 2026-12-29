# ARCH-002 Gateway checkpoint — 2026-12-09

## Delivery

SystemMap, separate from ReleaseGuard, authored the short proposed ADR; a
separately dispatched QA reviewer checked its exact final bytes. This
checkpoint does not alter BOARD or any backend/frontend handoff.

| Item | Location | SHA-256 | Scope verdict |
| --- | --- | --- | --- |
| Proposed social-growth ADR plus addendum | [ADR-0087](../../../adr/ADR-0087-social-growth-architecture.md) | `4d49dbf269e45fde451e87e4a0d9b80d5b0fd825e57ba75d0b82e18c0e22735a` | modular monolith plus a future independent worker/outbox is the documented current choice; the addendum separately maps deployment, internal structure, interaction and read/write patterns; no implementation authorized |
| Independent static QA | [ARCH-002 QA](../../reviews/ARCH-002-SOCIAL-GROWTH-ARCHITECTURE-2026-12-09-QA.md) | `8d112225853662148d42d43f2ee290a428790711752aa471a4f6e272e9429de1` | `ACCEPTED_STATIC` for documentation accuracy only |
| Independent addendum QA | [ARCH-002 addendum QA](../../reviews/ARCH-002-ADDENDUM-2026-12-09-QA.md) | `b0daab394cc01249d70fd8ddde14d34a02d03be25bd80a0357e57436bb7c0dda` | separate `ACCEPTED_STATIC` for the addendum only; no prior QA verdict was transferred |

## Evidence and boundary

The ADR pins the social feed/geographic/follow, media, notification, Redis and
Core-NATS claims to current source hashes. JetStream API/configuration, a social
notification consumer, a video/transcode worker, object-storage wiring and all
runtime/capacity/recovery state remain `UNKNOWN` or absent from inspected
source. Core NATS is not treated as replayable delivery.

The ADR compares JetStream, RabbitMQ and Kafka using their linked official
documentation and makes no capacity claim. It asks future separation only for
measured p95/p99, backlog, saturation or retention/replay need; microservices
are not a default. No test, installation, broker/DB run, code/configuration,
payment, commit, push or deploy occurred. AA2 remains HELD.

## Next owner

Amir owns acceptance of the proposed direction. Any future outbox/worker,
JetStream, RabbitMQ, Kafka, media pipeline or cache action needs a separate
brief, environment authorization, owner and independent runtime evidence.
