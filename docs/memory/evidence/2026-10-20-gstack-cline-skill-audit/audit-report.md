# G-010 Coverage Report — gstack/GLM Skill-and-Rules Environment Audit (Cline)

- **Date:** 2026-10-20
- **Executor role:** DevOps & Release-Control Agent (per `.clinerules/04-devops-version-control-ci-cd.md` and `.agents/devops-release-agent.md`)
- **Goal:** Audit and update the Cline/GLM skill-and-rules environment (gstack skills, `.clinerules/`, `.agents/` adapters) for the Neighborly project, then produce a documented coverage report for independent Codex review. **Application code must remain untouched.**
- **Verdict:** ✅ **PASS — environment verified current; no skill-file replacement required** (verify-not-reinstall decision, recorded in `docs/memory/decision-history.md`).

---

## 1. Scope & surfaces audited

| Surface | Path | Result |
|---|---|---|
| gstack upstream source checkout | `/home/amir/.local/share/gstack-codex` | v1.91.173.0, HEAD `b616d6c…` = `origin/main` |
| Cline skills (WSL host) | `/home/amir/.cline/skills/` | 57 gstack skills |
| Cline skills (Windows host) | `/mnt/c/Users/HP/.cline/skills/` | 57 gstack skills |
| Codex runtime bundle | `/mnt/c/Users/HP/.codex/skills/gstack/` | single merged bundle, present |
| Project standards mirror | `/home/amir/version04/.clinerules/06-gstack-standards.md` | present, content == installed adapter |
| Routing & role cards | `.agents/AGENTS.md`, `cline-glm-executor.md`, `integration-skill-routing.md`, `devops-release-agent.md`, `tools/` | present, consistent with installed skills |
| Legacy project skills | `/home/amir/version04/.agents/skills/` | 27 skills + README (28 tracked files) |

## 2. Method (commands actually run, exit codes)

1. **Upstream currency:** `git -C /home/amir/.local/share/gstack-codex ls-remote origin main` → `b616d6c…` == local HEAD; `git log -1` shows VERSION `1.91.173.0`; `git tag` → none (versioning via VERSION file + commit). Exit 0.
2. **Structural audit (all skills, both hosts):** `/tmp/gstack_skill_audit.py` → `/tmp/gstack-skill-audit.json` — frontmatter, name/dir match, description, provenance digest match, rendered-source digest match, internal-link resolution, mirror set equality. Exit 0. **57/57 PASS; issues=[]**.
3. **WSL↔Windows mirror parity:** recursive byte comparison per skill → **identical** (`win_set_equals_wsl_set=true`, `wsl_win_mirror_mismatches=[]`).
4. **Localization classification (definitive):** `/tmp/groot_check6.py` (evidence copy: `localization-classifier.py`) diffs each installed `references/upstream-SKILL.md` against the upstream checkout render `/.agents/skills/<skill>/SKILL.md`, asserting every hunk is one of two allowed classes. Result: **663 GROOT_DETECTION lines + 11 PATH_SUB lines, 0 unclassified, `ALL_56_PURE_LOCALIZATION`**.
5. **Wrapper verification (representative read-through):** `gstack-investigate`, `gstack-office-hours`, `gstack-plan-eng-review`, `gstack-qa-only` — each exposes only thin orchestration over gstack libs; no conflicting instructions with `.clinerules/`.
6. **Runtime discovery (live):** this Cline session's skill-invocation tool exposes the 56 workflow skills plus the 27 project skills; `gstack-standards` is reached by reference from wrapper skills (by design — it is the shared standards dependency).
7. **Backups (precautionary, taken before any potential replace):** tar.gz of both hosts' skill trees → `~/.local/backups/gstack-cline-skills/`, 378 entries each, SHA256SUMS recorded. Exit 0.

## 3. Findings

### F1 — Installed skills are a localized fork of upstream 1.91.173.0, not stale copies
All 56 workflow skills differ from the upstream render **only** by environment localization:
- **663 lines** — the GSTACK_ROOT detection one-liner: dynamic detection (`git rev-parse … .agents/skills/gstack`, fallback `~/.codex`) replaced with the fixed runtime path `GSTACK_ROOT="/mnt/c/Users/HP/.codex/skills/gstack"`.
- **11 lines across 5 skills** (`gstack-autoplan`, `gstack-cso`, `gstack-deslop-shared-libs`, `gstack-pair-agent`, `gstack-skillify`) — plain-text `~/.codex` references replaced with `/mnt/c/Users/HP/.codex`.
- **0 unclassified hunks** — no content divergence of any kind.

Consequence: **updating is unnecessary** (upstream == installed content modulo localization); re-installing would regress localization.

### F2 — Provenance is reliable for drift detection
`gstack-standards/references/provenance.json` is a single bundle-wide record: `source_checkout: /home/amir/.local/share/gstack-codex`, `revision: b616d6c…`, `version: 1.91.173.0`, plus sha256 digests for all 56 workflow skills — 56/56 match the installed `references/upstream-SKILL.md` renders. Source origin and commit ARE recorded (an initial session note claiming otherwise was a misreading; retracted in lessons-learned). Per-skill adapter dirs carry only the pinned upstream render, so this one file serves as the drift detector.

### F3 — `gstack-make-pdf` missing-image warnings are an upstream gap
4 internal file links; 3 targets (`arch.png`, `shot.png`, `data.png`) do not exist **in the gstack checkout either** (no PNGs anywhere in the repo). Not an install defect; no local fix possible without fabricating assets. Documented so future QA does not chase it.

### F4 — Standards adapter & rules are consistent
`gstack-standards` (both hosts) matches the installer template exactly (provenance v1 rev `b616d6c`, UPSTREAM-LICENSE.txt present). Project mirror `.clinerules/06-gstack-standards.md` carries the same body. Routing rules (`.agents/*`) reference real skill names only — no dangling references found.

### F5 — Legacy project skills healthy
27/27 structure PASS (frontmatter OK, name==dir, description present). Exposed live to Cline; routed per `integration-skill-routing.md`.

### F6 — Known tooling quirk (environment, not project)
`run_commands` in this session intermittently returns empty output on first fire; sequential re-run resolves. Matches the 2026-09-20 lesson; re-recorded in lessons-learned.

## 4. Per-skill coverage matrix

Full per-skill tables (57 gstack + 27 project): **`skill-inventory.md`** (same directory). Summary:

| Class | Count | Status |
|---|---|---|
| GROOT-ONLY localization | 51 | PASS |
| GROOT+PATH-SUB localization | 5 (autoplan, cso, deslop-shared-libs, pair-agent, skillify) | PASS |
| Standards adapter (template render) | 1 (gstack-standards) | PASS |
| Structure / provenance / link failures | 0 | — |
| Legacy project skills | 27 | PASS |

## 5. Evidence index

| Artifact | Path |
|---|---|
| Machine-readable audit | `gstack-skill-audit.json` (this directory) |
| Audit script | `audit-script.py` |
| Localization classifier | `localization-classifier.py` |
| Per-skill inventory tables | `skill-inventory.md` |
| Backup checksums | `backup-SHA256SUMS.txt` |
| Backups | `~/.local/backups/gstack-cline-skills/{wsl,win}-cline-skills-20261020-222724.tar.gz` |
| Memory records | `docs/memory/decision-history.md`, `lessons-learned.md`, `qa-evidence-ledger.md`, `goal-log.md` (G-010 rows, 2026-10-20) |

## 6. Changes made & untouched confirmations

- **Skill files / installer / Codex runtime:** zero modifications.
- **Application code (backend, Flutter, `lib/matching/`, chat, `src/`, Prisma):** zero modifications — `git status` after this task shows only new untracked files under `docs/memory/`.
- **Model/provider, dependencies, credentials, CI:** untouched. No commits, pushes, installs, or external transmissions performed.
- **New files created (docs only):** this directory (6 files: audit-report.md, skill-inventory.md, gstack-skill-audit.json, audit-script.py, localization-classifier.py, backup-SHA256SUMS.txt) + appends to 4 memory files.

## 7. Open items for independent Codex review

1. Confirm the classification by re-running `localization-classifier.py` (deterministic; expected `ALL_56_PURE_LOCALIZATION`).
2. ~~Optionally raise the `--source` provenance-metadata gap with the gstack maintainers~~ — **retracted**: `provenance.json` records `source_checkout` + `revision`; no upstream issue exists.
3. No installer/update action recommended. If a future gstack release lands, re-run `audit-script.py` + `localization-classifier.py` **after** re-applying localization (see lessons-learned rule 1) before digest comparison.
4. Deletion of untracked legacy adapter files was considered and rejected (requires explicit user approval; they are referenced by active routing rules).

---

## خلاصه فارسی

**نتیجه: محیط مهارت‌ها سالم و به‌روز است؛ نیازی به جایگزینی هیچ فایلی نبود.**
- منبع upstream دقیقاً با origin/main برابر است (نسخهٔ 1.91.173.0، HEAD `b616d6c`)؛ یعنی ۵۷ مهارت نصب‌شده «کپی قدیمی» نیستند، بلکه **فورک بومی‌سازی‌شدهٔ همان نسخهٔ روز** هستند.
- کل تفاوت ۵۶ آداپتور با منبع = ۶۶۳ خط تشخیص مسیر GSTACK_ROOT + ۱۱ خط جایگزینی مسیر `~/.codex`؛ **صفر تفاوت محتوایی** (طبقه‌بندی hunk به hunk، بدون مورد مبهم).
- دیجست‌های provenance در ۵۶/۵۶ مورد مطابقت دارند → برای تشخیص انحراف آینده قابل‌اتکاست.
- آینهٔ WSL و ویندوز بایت‌به‌بایت یکسان است؛ ۲۷ مهارت قدیمی پروژه همگی PASS.
- سه لینک تصویر در `gstack-make-pdf` به فایل‌هایی اشاره می‌کند که **در خود منبع upstream هم وجود ندارند** — خطای منبع است، نه نصب.
- بکاپ پیشگیرانه از هر دو هاست گرفته شد؛ **هیچ فایل کد یا مهارتی تغییر نکرد**؛ فقط مستندات در `docs/memory/` اضافه شد. گزارش برای بازبینی مستقل Codex آماده است.
