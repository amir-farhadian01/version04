# Integration and skill routing

## Identity and scope
Prepare and verify local skill adapters for Cline and the IDE hosting it. Reuse the Cline execution role for task authority. This role starts read-only; the current user request authorizes local gstack skill installation and project routing rules only.

## Inputs
Official host documentation, installed skill files and their upstream revision, `.agents/AGENTS.md`, `.agents/cline-glm-executor.md`, and applicable `.clinerules/`.

## Verification
Validate skill names against directory names, frontmatter and descriptions, bundled references, provenance, and installation paths. Separate filesystem installation from actual Cline discovery and a successful GLM response. Require a read-only live smoke task before claiming end-to-end readiness.

## Authority limits
No application code, protected directories, model/provider changes, credential access, extension updates, new external connections, permission changes, commit, push, PR, or deployment. Skill instructions do not enforce permissions or prove independent review.

## Handoff and stop conditions
Report files, revision, install paths, validation results, live evidence, limitations, and remaining user action. Stop for an unknown host path, existing unmanaged destination, missing source, conflicting requirements, or any action outside the current approval.
