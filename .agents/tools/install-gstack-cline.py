#!/usr/bin/env python3
"""Install a local gstack snapshot as on-demand Cline adapters; no network or settings changes.

Run with Python and PyYAML from WSL. Existing destinations are never overwritten.
"""

import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

import yaml


STANDARDS = """---
name: gstack-standards
description: Apply the local Cline compatibility and project authority rules before using any gstack workflow with GLM.
---
# Cline compatibility contract

This is a local compatibility adapter, not an upstream-certified Cline host.
Keep the user's configured model/provider. Skill names are not model requests.
Project rules and current user instructions take precedence over upstream defaults.
In Neighborly read `.agents/cline-glm-executor.md` and `.clinerules/06-gstack-standards.md`.

## Tools and execution
- Read/Write/Edit mean the actual available Cline file tools, commonly `read_file`,
  `write_to_file` and `replace_in_file`; inspect the tool schema before use.
- Bash means `execute_command`. These runtime binaries are Linux binaries.
  In Windows, use `wsl -e bash -lc` with the explicitly checked project directory.
  In WSL, run Bash directly. Do not run POSIX commands in PowerShell unchanged.
- Runtime: `/mnt/c/Users/HP/.codex/skills/gstack`; source checkout:
  `/home/amir/.local/share/gstack-codex`. Check paths before use; set GSTACK_ROOT
  to the runtime when executing its scripts. This adapter depends on that installation.
- For reading POSIX runtime references from a Windows file tool, use the equivalent
  `//wsl.localhost/Ubuntu/...` path or an explicit read-only WSL command.
- Grep/Glob mean available file-search tools. AskUserQuestion means
  `ask_followup_question` if available; otherwise ask in chat and wait.
- Agent/Task means an actual independent agent tool only if exposed and authorized.
  If unavailable, record missing independent review. Never simulate it as independent.
- ExitPlanMode means present the plan and wait for implementation authorization.
- Browser means available Cline browser tools or the shared WSL gstack runtime.
  Check actual browser availability; do not install software or import cookies implicitly.

## Authority and evidence
Do not enable hooks, telemetry, outside reviews, artifact sync, auto-update,
automatic approvals, new integrations or spending. Do not inherit any such consent
from an upstream reference. Request the specific project-required approval instead.
Careful/freeze/guard instructions are advisory here; no enforcement hooks are installed.
For this project, commit/push/PR/deploy/deletion/migration and permission changes
retain explicit human approval gates. A skill invocation is not blanket approval.

Load one matching workflow and only the relevant references. Do not ingest the whole
suite. Upstream prose may be long: use headings to navigate, but read required sections
before claiming that phase complete. Do not run unrelated startup-coaching questions
for a concrete engineering request. Reuse helpers and limit GLM work to the agreed task.
For a failed check, capture the cause and smallest relevant diagnostic. Never invent
test success, costs, current provider identity or completed actions.

Return changed files, exact commands/results, evidence paths, gaps and risks.
Do not claim compliance from installation alone: a live Cline/provider task must
demonstrate that these files were loaded and project boundaries respected.
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path)
    parser.add_argument("--checkout", required=True, type=Path)
    parser.add_argument("--dest", required=True, action="append", type=Path)
    args = parser.parse_args()
    source = args.source.resolve(strict=True)
    checkout = args.checkout.resolve(strict=True)
    revision = subprocess.check_output(
        ["git", "-C", str(checkout), "rev-parse", "HEAD"], text=True
    ).strip()
    version = (checkout / "VERSION").read_text().strip()
    license_path = checkout / "LICENSE"
    if not license_path.is_file():
        raise SystemExit("Upstream LICENSE missing; no installation performed")
    skills = []
    for folder in sorted(source.glob("gstack-*")):
        entry = folder / "SKILL.md"
        if not folder.is_dir() or not entry.is_file():
            continue
        original = entry.read_text(encoding="utf-8")
        match = re.match(r"\A---\n(.*?)\n---\n", original, re.S)
        if not match:
            raise SystemExit(f"Invalid frontmatter: {entry}")
        metadata = yaml.safe_load(match.group(1))
        description = metadata.get("description", "").strip()
        if not description or len(description) > 1024:
            raise SystemExit(f"Invalid description: {entry}")
        skills.append((folder, description, hashlib.sha256(entry.read_bytes()).hexdigest()))
    if not skills:
        raise SystemExit("No gstack skill sources found")
    names = [folder.name for folder, _, _ in skills] + ["gstack-standards"]
    destinations = [dest.expanduser().absolute() for dest in args.dest]
    for dest in destinations:
        for name in names:
            if (dest / name).exists() or (dest / name).is_symlink():
                raise SystemExit(f"Existing destination preserved: {dest / name}")
    for dest in destinations:
        dest.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=".gstack-cline-", dir=dest) as temporary:
            stage = Path(temporary)
            for folder, description, _ in skills:
                target = stage / folder.name
                shutil.copytree(folder, target, symlinks=False)
                refs = target / "references"
                refs.mkdir(exist_ok=True)
                reference = refs / "upstream-SKILL.md"
                if reference.exists():
                    raise SystemExit(f"Unexpected reference collision: {reference}")
                (target / "SKILL.md").rename(reference)
                header = yaml.safe_dump(
                    {"name": folder.name, "description": description}, sort_keys=False
                ).strip()
                body = (
                    f"---\n{header}\n---\n\n# {folder.name} for Cline\n\n"
                    "First load `gstack-standards` from the sibling skill directory. "
                    "Apply its tool mapping, project boundaries and approval gates.\n\n"
                    "Read `references/upstream-SKILL.md` for this workflow. Resolve "
                    "section links relative to this skill directory, not references/. "
                    "Read relevant mandatory sections before doing their steps. "
                    "Project rules and the compatibility contract override upstream "
                    "auto-decisions, model selection, external reviews and release defaults. "
                    "Do not switch GLM or claim native hooks are installed.\n\n"
                    f"Adapted from garrytan/gstack {version}, revision {revision}. "
                    "This snapshot is not automatically updated. Provenance and MIT "
                    "license are in sibling `gstack-standards/references/`.\n"
                )
                (target / "SKILL.md").write_text(body, encoding="utf-8")
            standards = stage / "gstack-standards"
            (standards / "references").mkdir(parents=True)
            (standards / "SKILL.md").write_text(STANDARDS, encoding="utf-8")
            shutil.copyfile(license_path, standards / "references/UPSTREAM-LICENSE.txt")
            manifest = {
                "source": "https://github.com/garrytan/gstack",
                "source_checkout": str(checkout),
                "version": version,
                "revision": revision,
                "host": "local-cline-compatibility-adapter",
                "upstream_certified": False,
                "skills": {folder.name: digest for folder, _, digest in skills},
            }
            (standards / "references/provenance.json").write_text(
                json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
            )
            for name in names:
                (stage / name).rename(dest / name)
        print(f"Installed {len(skills)} workflow adapters + standards in {dest}")


if __name__ == "__main__":
    main()
