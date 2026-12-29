# BACKEND-PILOT-029: unpaid cancellation with a current contract

2026-12-07 UTC. Bounded T2 executor replay on the unchanged 028 source
fingerprint. Dirty base e859e93e094a77a69ba95c912267b334c24cd63c.
No app source, client or shared runtime changed.

A synthetic provider accepted an invite and its owner selected it through
the real API. A synthetic current contract version in sent status was seeded
using Prisma. The order API exposed it on the contracted order. The owner
cancelled once (200) and a new GET showed cancelled with no current contract
version. Sequential cancellation returned 400 with no change to the first
cancel timestamp or reason. Separate direct database reads verified that
the previous contract version was still retained but marked superseded,
the shell's current pointer was cleared, one cancellation audit existed,
and no ledger row existed.

Actual Express/Auth/Orders/Prisma with fresh fully migrated PostgreSQL 16.14
and test Redis. Verified database and API identities before use; loopback
only in a namespace without an external route. NATS absent; no real refund
or delivery. The runner exited 0, verified cleanup, and left no listeners.
Evidence: /tmp/neighborly-cancel-contract-029-NkrJtMTQ.

This covers the successful prior-version cleanup branch of the guarded
cancellation. It does not independently accept 028, test a real stale-state
conflict or paid cancellation, or close visual and quote-policy gates.
Lesson: assert both the version lifecycle and current pointer directly;
the order status alone cannot show that contract cleanup completed.
