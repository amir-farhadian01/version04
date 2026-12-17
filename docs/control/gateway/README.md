# Neighborly Company Gateway

GOV-002 | 2026-12-06 | v0.1 local documentation baseline. This is the portable entry point for the AI-operated company, not an MCP server, a production control plane, or a second product roadmap.

**Mandatory for every task (owner decision, 2026-12-07):** Use the Company Gateway before dispatch or execution and again at acceptance. This includes research, advertising, marketing, sales, design, engineering, QA, and all subtasks and follow-ups. Record scope, specialist and skill, environment and approvals, acceptance checks, evidence, separate reviewer, and handoff in the existing task/board workflow. Hold only the affected task when a required standard or approval is unresolved; do not bypass the gate or claim acceptance. This is a documented workflow requirement, not automatic enforcement.

1. Load [governance and standards](standards/README.md) and the relevant [environment guide](ENVIRONMENTS.md).
2. Load the current vision and select a minimal handoff using [memory and token management](memory/README.md).
3. Select owners and reviewers using the [agent registry](agents/README.md) and [skills index](skills/README.md).
4. Resolve authorized capabilities through [MCPs](mcp/README.md) and [plugins and tools](plugins/README.md). Discovery is not authentication, approval or activation.
5. Record decisions in the existing [decision history](../../memory/decision-history.md) and tasks in the [board](../BOARD.md). Do not maintain parallel copies.

Stable references: [Product Mandate](../PRODUCT-MANDATE-2026-11-23.md), [roadmap](../../ROADMAP.md), [architecture](../../ARCHITECTURE.md), [Five-Test Gate](../FIVE-TEST-GATE.md), [port registry](../../../config/ports.env). Resolve contrary instructions before affecting that scope; later owner decisions about governance do not broaden deployment permissions. No code, infrastructure, permissions, or runtime changes are part of GOV-002.
