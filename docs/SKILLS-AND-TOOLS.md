# Skills, agents, tools and docs: the one list

Updated: 2026-12-29. Read `STANDARDS.md` first. Where an older file disagrees with this list, `STANDARDS.md` and this list win. Amir's own words win over both.

## 1. Live: read and use

| What | Where |
|---|---|
| Rules (start here) | `STANDARDS.md`, then `docs/memory/NOW.md` |
| Project guide for Claude | `CLAUDE.md` |
| Ports, database, permissions, coding rules | `docs/ENGINEERING.md`, `docs/PORTS.md` |
| Team names and reply format | `docs/TEAM.md` |
| What we build | `docs/VISION.md`, `docs/control/PRODUCT-MANDATE-2026-11-23.md` |
| What the team does next | `docs/PLAN.md` |
| Roles (12) | `.claude/agents/*.md` (scout, product, backend, web, mobile, devops, tester, reviewer, security, growth, content, sales) |
| Routines (7) | `.claude/skills/*/SKILL.md` (new-task, next-step, run-checks, start-app, save-progress, release-check, backup-db) |
| Models | Haiku for search and tests; Sonnet for building and writing; Opus for security (set in each role file and `docs/TEAM.md`) |
| Map of all docs | `docs/INDEX.md` (to be updated to point here) |

## 2. Keep as reference (not rules)

- Decisions: `docs/DECISIONS.md`, `docs/adr/` (ADR-0078 to 0087), `docs/ADR-0063` to `0068` (older numbering). Check the number before citing.
- Specs: `docs/FEATURES.md`, `docs/ORDER_FLOW.md`, `docs/architecture/`, `docs/ARCHITECTURE.md`, `docs/GLOSSARY.md`.
- Operations: `docs/DEPLOYMENT.md`, `docs/DEVELOPMENT-ENVIRONMENT.md`, `docs/SECURITY.md`, `docs/TESTING.md`, `docs/devops/`, `docs/operations/`.
- Business: `docs/VISION.md`, `docs/GTM-STRATEGY.md`, `docs/launch/`, `docs/product/`, `docs/ui/`.
- Memory and state: `docs/memory/` (NOW, decision-history, lessons-learned, release-readiness, goal-log, qa-evidence-ledger).
- Permanent notes: `docs/permanent/`.

## 3. Old: do not follow for new work

These describe earlier teams and rules (Codex, Cline, Antigravity, mid-2026 and Oct to Nov 2026). Their rules conflict with `STANDARDS.md`.

| Where | Count | Why it is old |
|---|---|---|
| `AGENTS.md` (root) | 1 | Codex DevOps role; says Codex coordinates and accepts work |
| `docs/AGENTS.md` | 1 | Modes 1 to 5; Playwright 12-step rule; long and partly out of date |
| `.agents/` (AGENTS.md, role cards, `skills/` with 28 marketing skills) | ~50 | Second team and skill set; not used by `.claude/` |
| `.clinerules/` | 7 | Cline and Codex era (Oct 2026); Cline is not in use |
| `docs/control/` (BOARD, HISTORY, README, PROJECT-MAP, TEAM-AND-CONNECTIONS, gateway/, tasks/, reviews/) | ~320 | Coordination records of the Codex era; `reviews/` alone has 228 QA reports. Keep as history, not as rules. `docs/control/README.md` and `TEAM-AND-CONNECTIONS.md` still name the Codex roles |
| `docs/archive/`, `docs/archive/plans/` | 25 | Already archived |
| `docs/enterprise-ai/` | 4 | Earlier company-structure plan |
| `docs/IMPLEMENTATION_ROADMAP.md`, `docs/ROADMAP.md`, `docs/PLAN_STATUS.md`, `docs/MANAGEMENT-CONTINUATION-2026-10-25.md`, `docs/LOCAL-LAUNCH-AND-MANAGEMENT-2026-10-20.md`, `docs/R01-STATIC-STARTUP-AUDIT.md`, `docs/TEST_RESULTS.md`, `docs/ORDER_FLOW_GAP_ANALYSIS.md` | 8 | Dated plans and audits; `docs/PLAN.md` is the plan now |
| `docs/MARKETING-AGENTS.md`, `docs/MARKETING-OPERATING-MODEL.md`, `docs/MARKETING-MCP-ARCHITECTURE.md` | 3 | Growth-agent design from before the `growth` role in `.claude/agents/` |

## 4. Conflicts already settled by `STANDARDS.md`

- Who decides: Amir decides the business; کاوه leads and writes `docs/PLAN.md`. Old files that say Codex accepts or merges work do not apply.
- Merge, push, deploy, delete, spend, real data, contacting people: Amir decides each time (`STANDARDS.md` rule 4).
- Names: only the 13 names in `docs/TEAM.md`.
- Models: Haiku, Sonnet, Opus as in section 1.

## 5. Account skills (claude.ai, not in this repo)

Amir's business skills (nine plus four advisory) live on his claude.ai account. Their order and owners are in project memory (`skills-list.md`). Check the skill list before saying one is installed.

## 6. How to add or change one

1. Add it to section 1 with one line of purpose.
2. Put the body in its own file under `.claude/`. Keep it short.
3. When it replaces an old file, put a one-line "old, see docs/SKILLS-AND-TOOLS.md" note at the top of that file.
