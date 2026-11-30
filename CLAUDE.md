> Follow platform instructions and applicable AGENTS guidance first. Then follow
> the shared entry sequence in `docs/control/README.md`. Foundational understanding
> of the product from the canonical vision in `docs/control/PRODUCT-MANDATE-2026-11-23.md`
> is required before beginning work on any task across the project, not only for
> tasks titled product or architecture. Then read the active task brief and relevant
> BOARD entry. Read `docs/AGENTS.md`, `docs/ROADMAP.md` and `docs/FEATURES.md`
> only when they are relevant to the task. This compatibility guide does not
> grant authority or override safeguards.

> ⚠️ Backend runs on port **8080** locally. Port 8077 is legacy — do not use.

# Neighborly 2.0 — Claude/Cursor Agent Guide

Use the project entry flow above. Select the relevant role/skill and technical
files after the control entry and task scope; do not treat historical reports
or named tools as current authority, connection or acceptance.

## Quick commands (only when the current task explicitly permits them)
- Start backend (port 8080): npm run dev
- Start frontend (port 5173): cd frontend && npm run dev
- Run all tests: npm test && cd frontend && npm test
- Docker up: docker compose up -d
- Prisma migrate: npx prisma migrate dev

## Architecture
- **Backend**: Node.js + Express + TypeScript + Prisma + PostgreSQL (port 8080)
- **Frontend (new)**: React 18 + Vite + TailwindCSS + Zustand (port 5173, in `frontend/`)
- **Frontend (old)**: React 18 + Vite (served by backend on port 8080, in `src/`)
- **Mobile**: Flutter (in `flutter_project/`)
- **Infrastructure**: Docker + Redis + NATS

## UI Reference
The reference UI is served on port 8080 (old `src/` frontend). It uses a dark theme:
- Background: `#0d0f1a`, Cards: `#1e2235`, Borders: `#2a2f4a`
- Primary: `#2b6eff` (blue), Business: `#ff7a2b` (orange), Success: `#0FC98A` (green)
- Text: white, `#8b90b0` (muted), `#4a4f70` (dim)
- The new `frontend/` must match this dark theme exactly.

## Phase Plan
See `docs/ROADMAP.md` for the full phased execution plan.
