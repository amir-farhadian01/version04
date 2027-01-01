# ROLES: agents and routines

Executable copies live in `.claude/agents/` (roles) and `.claude/skills/` (routines). Names: `docs/TEAM.md`.

## Models
- Haiku: search and tests (`scout`, `tester`).
- Sonnet: building and writing (`product`, `backend`, `web`, `mobile`, `devops`, `reviewer`, `growth`, `content`, `sales`, `insight`).
- Opus: security and criticism (`security`, `critic`).

## Roles
| Role | Does | Does not |
|---|---|---|
| `scout` | finds files and explains existing code | change code |
| `product` | writes a short spec with "done when" | build |
| `backend` | one approved task in `routes/`, `lib/`, `prisma/` | change what users want |
| `web` | one approved task in `frontend/src/` or `frontend/admin/` | touch the backend |
| `mobile` | one approved task in `flutter_project/` | touch the backend |
| `devops` | Docker, checks, ports, backups, release prep | deploy |
| `tester` | runs checks, reports failures | edit code |
| `reviewer` | reads a finished change before it is called done | edit code |
| `security` | reviews sign-in, payments, permissions, uploads, customer data | edit code |
| `growth` | market and pricing research, launch plan | message people |
| `content` | drafts copy in English and French | touch app code |
| `sales` | finds and qualifies local businesses, drafts first messages | send messages |
| `insight` | finds what people really do and need, with evidence | assume a feature, contact people |
| `critic` | attacks an idea or plan before Amir sees it | review code |

## Routines
| Routine | Use it when |
|---|---|
| `new-task` | Amir asks for a feature, fix or change |
| `next-step` | Amir says "قدم بعد" or "شروع کن" without naming a task |
| `big-question` | Amir asks why the app should exist or why people would want it |
| `run-checks` | after a code change, or to ask whether something works |
| `start-app` | the laptop app must be started or is unhealthy |
| `save-progress` | end of a task, or before stopping |
| `release-check` | Amir asks if a version is ready. Checks only, never deploys |
| `backup-db` | before a migration or cleanup. Proves the backup can be read |

## Adding one
One file per role or routine, with a one-line description. Keep the body short. Record it in this file and in `docs/TEAM.md` in the same change.
