# BOOKING-SCENARIO-MATRIX-001 — Toronto 2026-12-11

Independent QA verified 2/2 ordinary scenarios on frozen source 6684d4572e299083880e3674bca8f18be2aa573578440f237752cd55cf596c6e. Fresh synthetic loopback-only PostgreSQL, healthy owned services, clean teardown, no retries or production changes.

1. Two eligible quotes: the customer chose the second; repeating selection was refused without a second job; new customer and provider sessions read the same result. SQL one matched and one superseded offer, one job and one selection audit.
2. Daily direct-booking capacity full: the second request returned 409 CAPACITY_EXCEEDED and retained its order. Result persisted on detail and status after fresh login; no attempt/job/selection for the refused order.

Not run: fixed-time quote capacity refusal, alternate selection after that refusal, and cancellation release. The scratch submit patch excludes the historical approved 034 quote guard. Backend Contracts owns isolated composition of the approved guard before any such acceptance. No payment, Stripe, Redis outage, commit, push or deploy.

Evidence SHA-256: result bf59280a339167f16a13817ca113c1319a27e7c67e63541ebcea05fb925d90d4; SQL 33fd7b27f174e697902efde56dcb1034175af97404bb5c5422d74a879702441a; HTTP assertions a2efeb0deb76ae925a4c6eda00f1c6abc8b456005c6b608275150260f5977b10; runner ecd7ea00cf5f1697db425487c5f0b9de1850668adbe0a1b721bad18ef442037b.
