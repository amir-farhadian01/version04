# BOOKING-LAST-DAILY-SLOT-ISOLATED-001 — 2026-12-12 UTC

Status: BOUNDED_DAILY_CAP_PASS / NOT_MERGED. Backend Contracts executed the ordinary fixed-quote selection case once; independent QA Acceptance verified hashes, isolation, HTTP and SQL without rerunning it.

- Composed source SHA-256: a5bd7e175185079f54baecbab65813d3e58d22ab133d954e1ea1622777e5da2d.
- One prior confirmed booking, cap two, two vacant non-overlapping times on the same Toronto day. Two eligible customers selected the same provider at those different times; HTTP requests overlapped at the client. One succeeded; one returned typed 409 CAPACITY_EXCEEDED.
- Fresh customer/provider reads confirmed the winner's booking. The losing order stayed matching and unbooked with both original accepted offers. SQL confirmed two total jobs (one new), no losing selection audit, and no payments. Fresh private loopback test environment shut down with no listeners remaining.
- Same quote-selection writer only; not a mixed-writer, server-side timing, cancellation, load or release assertion. No original product changes or push.

Evidence SHA-256:
- Result: c5813188b7c7905c14313a884cba77bbbac494958edcb2cb09414b3443fd8f97
- Precondition SQL: db1fd43499e670540c348b4fe5f6ae1d765f890bdf6c832d47c00bae79a632cf
- Final SQL: 3890f1f292a82c8ab7042c2d2f31d43c70d8866aba6a06f0500b05c93ca5ef30
- HTTP: 30ee56831c821af669857ca52421877188bc99662ff55f9362e3a2aafc38bc21
- Runner: d98bd9e7c8d65ae54aa1b9e3799a07b959db85ed7e8c3cc715f3df26e5c55eb7
