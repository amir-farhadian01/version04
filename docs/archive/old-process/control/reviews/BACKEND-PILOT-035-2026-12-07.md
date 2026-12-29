# BACKEND-PILOT-035: full provider day preserves fixed-time quote

2026-12-07 UTC. Bounded executor T2, no code changes. Exact backend input
manifest unchanged from 034. Actual Auth/Orders HTTP, migrated isolated
PostgreSQL and Redis, verified loopback and fresh test identity. No shared
runtime, real accounts or outbound network.

With provider cap two, one existing booking occupied 15:00. The 15:00
quote returned 409 and remained matching; a 16:00 quote returned 200
and consumed the remaining daily capacity. At the unoccupied 17:00 minute,
selection then returned 409 CAPACITY_EXCEEDED and remained open. Both
offers linked to rejected selections stayed accepted. A separate SQL
read found exactly the expected two contracted orders and only the
successful selection's one job and one audit. Runner exit 0; listeners
closed. This is a serial daily-cap check, not mixed-writer concurrency
or independent gate acceptance.

Lesson: test the full day with the requested minute still vacant; otherwise
a minute conflict can make a daily-cap check appear to pass.

UTC: 2026-12-07T15:30:58Z
Base: e859e93e094a77a69ba95c912267b334c24cd63c

Evidence SHA-256:

```text
2168c9e0e679bdf5818ebd85f0d997ce5d0419b98756287c5e47683d69608e9a  /tmp/neighborly-fixed-quotes-034-GVMfpGci/after
63b66ea3f2611ec3c407e565d5fcd17b75b3d2c2e6aa7cf8500ca72aa44c1310  /tmp/neighborly-fixed-daily-035-giii2prP/run.sh
ed7612749e95af0d54b83ec2cac7799228817f58c9dd7e9d0b9447c54a8f7c87  /tmp/neighborly-fixed-daily-035-giii2prP/api.ts
814eb7b9de06383d39a2b1bb8d5739f7a18458ce9e57bb2ad6ce85fab7c52cae  /tmp/neighborly-fixed-daily-035-giii2prP/check.mjs
0cfc0811810db56445b4fc9b698d6f910e8dae10317c40ee8237be71ac96fa1b  /tmp/neighborly-fixed-daily-035-giii2prP/result.log
b115fd94811796e64cd9a29b84817477bb5fb35f1cd5043da5e33fe7ed2996f7  /tmp/neighborly-fixed-daily-035-giii2prP/db-assertions.log
```
