# DEVOPS-AA5-RECOVERY-001 — local backend release recovery

Owner: DevOps / ReleaseGuard. Independent reviewer: QA Acceptance. Backend Contracts owns reconstruction separately. Authorization: Amir requested a DevOps prompt and follow-up every 30 minutes until completion.

Start at Company Gateway, ENVIRONMENTS and Five-Test Gate. Read only latest AA5 release/rollback evidence, BOOKING scoped evidence, and REDIS-RESILIENCE-001. Do not duplicate backend reconstruction or past proofs.

1. Identify and verify a fixed, locally retrievable backend candidate and the last independently accepted prior release image. Record exact source/image digest, provenance, retrieval path and expected ordered migration history. Distinguish source tar/patch, locally listed image, and verified retrievable rollback image.
2. Verify schema compatibility. If a required identifier, artifact, linked migration lineage or permission is absent, report only that missing prerequisite and the smallest next safe action. No runtime rollback unless both artifacts and disposable preflight are verified and the existing authorization covers that run.
3. Verify Redis failover and backup/restore plan against existing evidence, separately from release gating. A static plan is not a failover pass. Redis runtime/session track on hold.
4. Report artifacts/hashes, test status, teardown if applicable, and QA handoff. Keep context short. Do not touch live/shared, production config, secrets, Stripe, protected product code, commit, push or deploy.

For coordination: no duplicate prompt while work is accepted/running; send next ready bounded task only after evidence or a genuinely new actionable transition.
