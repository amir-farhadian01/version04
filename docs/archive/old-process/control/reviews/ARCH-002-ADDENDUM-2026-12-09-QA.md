# ARCH-002 Addendum — independent static QA

Date: 2026-12-09  
Reviewer: independent QA reviewer  
Scope: only the **Addendum — 2026-12-09: تفکیک حوزه و سبک معماری** in
[`ADR-0087`](../../adr/ADR-0087-social-growth-architecture.md). This is a new
review of the pinned document, not a repetition, transfer, or extension of any
earlier QA verdict.

## Authority and method

- Allowed output: this review file only. No application/source/BOARD change,
  test, runtime start, install, build, broker connection, or deployment was
  performed.
- ADR SHA-256 inspected: `4d49dbf269e45fde451e87e4a0d9b80d5b0fd825e57ba75d0b82e18c0e22735a`.
- Source witnesses statically compared: `server.ts`
  `b2542ec9d375734a6001c853815656cbf4d8e8dad2b49684a781d52d84a83eca`,
  `routes/socialFeed.ts`
  `f73aa1053ee03cbb02acfd6d1cd2a93c21318250e19112b3f5cd1b4d567da045`,
  `routes/workspaceSocial.ts`
  `5b37a246dd173828c5c43daa68529e0804ceaf0b20b86a7401900ccee65eb018`,
  `routes/orders.ts`
  `761e2834fd7f8c8ce876cd42101972931ff77e846a2902e556292410d6c4a2e1`,
  `routes/workspaceCrm.ts`
  `0d0829c65324aac8c4149cdb18adf218c6131e9e294ff95d240462307c77a213`,
  `routes/workspaces.ts`
  `f57b6fccba41c1d1602957fc23ecc60a55b88df6030c6c967d7245e063f9ba31`, and
  `prisma/schema.prisma`
  `a9cbfe9c0ba72b0cc9f8b3d4e866b1df97a8eda2486152c3f146a22f442391b2`.

## Static findings

| Criterion | Evidence and result |
| --- | --- |
| Seven patterns and four axes | The Addendum distinguishes deployment (Monolith, Microservices, Serverless), internal structure (Layered, Hexagonal), interaction (Event-Driven), and read/write model (CQRS). It explicitly says these axes are not substitutes. **PASS (static).** |
| Social versus Services | It explicitly permits distinct internals while both domains remain layered, and separates today's single Express/codebase deployment from a future pair of independent deployments. **PASS (static).** |
| Social choice, ownership and contract | `server.ts` mounts social/workspace-social routes; `socialFeed.ts` reads `Follow` and `PostLocation`, writes/posts and publishes `social.*`; `workspaceSocial.ts` checks workspace membership/roles. The schema contains Post/Follow/media records. The Addendum accurately calls the database shared today, names future Social ownership, and limits the current NATS contract to best-effort. **PASS (static).** |
| Services choice, ownership and contract | `orders.ts` contains transactional order/selection paths and publishes after writes; `workspaceCrm.ts` applies authenticated workspace scope; `workspaces.ts` contains workspace inbox/attempt paths. The Addendum marks current shared Postgres and HTTP/event contracts, future Services ownership and durable cross-domain contract as unknown. **PASS (static).** |
| Examples, sequence, trigger and cost | Each domain has source examples, a worker-before-separate-deployment sequence, data/contract preconditions, and a stated operational/consistency risk. Triggers require observed p95/p99, saturation, backlog/delivery failure, replay/retention or lifecycle/ownership evidence; no capacity number is invented. **PASS (static).** |
| Runtime boundary | The Addendum preserves runtime, capacity, concurrency/RPS, latency, backlog and resource use as unmeasured and states that source/Compose/routes do not prove independent deployments or readiness. **PASS (static).** |

## Limitations and verdict

This review confirms documentation-to-source consistency only. It does not
prove that an outbox, worker, JetStream, media pipeline, independent deployment,
metrics, broker delivery semantics, or any social/service runtime behavior
exists or is ready.

**Verdict: `ACCEPTED_STATIC`** — solely for the ARCH-002 Addendum at the pinned
ADR SHA above. Product/runtime/release acceptance remains unverified.
