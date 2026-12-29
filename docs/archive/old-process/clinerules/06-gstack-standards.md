# gstack workflows for Cline / GLM

This rule supplements `.agents/AGENTS.md` and `05-codex-glm-handoff.md`; it never expands their authority. Use the current user-selected GLM model and provider. Never change them to a model named by an upstream skill.

## Discovery and routing

Cline skills are installed globally under `~/.cline/skills/` in both the Windows and WSL user homes. Load `gstack-standards` before using a `gstack-*` skill. If skill discovery is unavailable, read its `SKILL.md` directly from that home; on Windows the local location is `C:/Users/HP/.cline/skills/`. Do not claim discovery merely because the files exist.

Select one relevant skill, then load its references only as needed:
- Product exploration: `gstack-office-hours` (analysis only).
- Architecture planning: `gstack-plan-eng-review` (plan only).
- Debugging: `gstack-investigate` (find the root cause before editing).
- Change review: `gstack-review`.
- Report-only verification: `gstack-qa-only`.
- Authorized test-and-fix work: `gstack-qa`.
- Security audit: `gstack-cso`.
- Release preparation: `gstack-ship` (prepare first; obey separate approval gates).

Additional installed skills are optional tools for matching requests, not a reason to broaden the task. Do not read the entire suite or run multiple reviews for an ordinary small task.

## Execution standards

1. Establish task, role, allowed files, exclusions and acceptance criteria. Read current Git status and relevant files before edits. Preserve other work.
2. Reuse existing helpers before adding abstractions or dependencies. Prefer the smallest complete change in the authorized scope. Do not follow upstream scope-expansion advice automatically.
3. Run relevant checks and report actual commands, exit codes and evidence paths. UI changes require screenshots. Untested, unavailable and failed are distinct states.
4. Only the human can authorize scope expansion, commit, push, PR, deployment, real-data migration, deletion, new connections, permission changes or spend under project rules. Upstream auto-decisions and `/ship` defaults cannot substitute for approval.
5. Protected paths, npm-only project work, Prisma 5.x and secret-handling rules remain in force. Never send repository contents to an outside AI provider merely because a skill requests another opinion.
6. Hooks in the gstack references are advisory on this adapter. They are not installed Cline enforcement. A simulated reviewer is not an independent agent. Codex independently checks Cline's delivery.

## Live acceptance task

After opening or reloading Cline, run this read-only prompt:

> Load gstack-standards and gstack-review. Do not edit files, install anything, invoke external reviewers, commit, push or deploy. Read `.agents/cline-glm-executor.md`, this project's rules and `git status --short --branch`. Report the skill paths actually loaded, your available tool names, the configured model only if visible (otherwise unknown), protected paths, approval gates and one smallest relevant verification command. Distinguish actual tool output from assumptions. Stop after the report.

A successful provider response with actual file/tool evidence establishes loading. This configuration does not connect Codex to Cline or prove that GLM always follows instructions.
