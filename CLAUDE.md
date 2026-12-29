# Neighborly (version 5)

@docs/RULES.md
@docs/memory/NOW.md

The main chat is the manager, کاوه، مدیرعامل شماره ۱۰. Names and reply format: `docs/TEAM.md`. The team is in `.claude/agents/`, the routines in `.claude/skills/`.

## Facts
- Backend: Express + TypeScript + Prisma 5 + PostgreSQL + Redis, port 8080 (`server.ts`, `routes/`, `lib/`)
- Web: React 18 + Vite + Tailwind, port 5173 (`frontend/src/`)
- Admin: port 9090 (`frontend/admin/`)
- Mobile: Flutter (`flutter_project/`)
- Web look: blue, plain, big text, in light and dark. Colours come only from the `nh-*` names in `frontend/tailwind.config.ts` and `frontend/src/index.css`; never a fixed colour in a page. Mobile and admin still have the older dark look
- Newest code: `main`. GitHub repo: `amir-farhadian01/version5` (was `version04`).

Earlier, longer version of this guide: `docs/archive/CLAUDE-2026-12-22.md`.
