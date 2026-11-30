# Role and skill accountability

Applies to Codex, Cline and specialist agents. Requested by Amir on 2026-10-20.

Project intake begins at `docs/control/README.md`; read the project map, current board, relevant history and canonical roadmap/architecture before adding or editing code. Return the task's read set with the role/skill declaration. Treat old role-card authorizations as historical, not new permission.

Developer DONE means pending manager and independent QA, never product acceptance. For product changes use docs/control/FIVE-TEST-GATE.md and manager/QA templates; all five required categories must PASS on the delivered content. Report-only tasks remain static. Managers must challenge low-impact priorities honestly with evidence and an alternative, without silently overriding Amir or promising business outcomes.

Before meaningful work, declare task ID, one accountable role, objective, allowed paths, exclusions, relevant SKILL.md and required evidence. Read the role card and skill; a name alone is insufficient. Use existing roles before provisioning another. Skill instructions never expand authorization.

Codex owns management, scope, coordination and independent acceptance. Cline executes bounded programming tasks using the user's selected model/provider. Do not rename or change a provider/model to match a presumed model identifier. A written handoff is not a live Cline connection.

Select skills by responsibility: ReleaseGuard for local infrastructure and release control; web-dashboard-e2e-qa for React/admin browser evidence; flutter-qa for Flutter/device evidence; backend-database-security-qa for API/database/security evidence; growth roles under .agents/growth/ for marketing/sales/analytics with their matching skills. gstack is the workflow router, not a replacement for domain ownership.

If a response uses an unrelated role/skill or lacks evidence, the coordinator must immediately mark it NEEDS REVISION, state the correct role and skill, and return a corrected assignment. Preserve valid evidence and disagreements. Never rewrite unsupported findings into apparent agreement. No acceptance until the responsible specialist supplies evidence. These are procedural controls, not a technical permission sandbox or a guarantee about unseen sessions.

Issue escalation: specialist -> owning manager -> Codex coordination -> Amir for consequential decisions. Every issue needs ID, expected/observed behavior, platform/dashboard, source/date, severity rationale, owner, acceptance evidence and dependencies. Missing evidence stays unverified; missing market inputs stay RESEARCH REQUIRED.

No product/schema changes from a management task. Preserve lib/matching/, chat-related files and src/ restrictions; npm only and Prisma 5.x. Credentials, external services, commits, pushes, PRs, deployments and real-data migrations retain existing approval gates.

Bounded autonomy: execute authorized reversible tasks without asking Amir to relay prompts; declare action/output/time/retry/cost/data boundaries and use verified direct channels. Stop dependent work at a real boundary while continuing useful authorized analysis. Responsible disagreement: record evidence, opportunity cost, better scoped alternative and reversal condition for low-priority/risky requests; keep the original request visible as deferred/proposed. Never silently replace the goal or present uncertain recommendations as facts. See docs/control/README.md.
