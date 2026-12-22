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

## Owner and agent team
The owner (Amir) speaks colloquial Persian and gives the business decision.
The agent team owns the technical method. Do not ask the owner technical
questions he has said he does not know (95% of the tech side).

## Token rule — start of every task
Do NOT read `docs/AGENTS.md`, `docs/FEATURES.md` or `docs/ROADMAP.md` in full.
1. Read this file, then the entry sequence above.
2. Use `docs/INDEX.md` to find the 1–3 sections relevant to this task and
   read only those sections.
3. Search the codebase before opening files. Open only files you will edit
   or that prove how the existing pattern works.
4. Keep context small: summarize findings in the task note instead of
   re-reading large docs in the next session.

## How a task runs
1. Restate the owner's decision in one plain Persian sentence.
2. Research the current, standard method (official docs first) when the
   method is not already settled in the project. Compare like a CEO:
   cost, risk, maintenance, marketing/UX impact — then choose.
3. If the owner's suggested method is wrong for this project, do not follow
   it blindly: use the correct method and explain why in plain Persian in
   the final report.
4. Stay in scope. No unrelated refactors, no new environments, no new
   branches unless the task truly needs one. Main path:
   main -> visual-sync -> staging -> integration (current tip).
5. Implement, then verify: typecheck, relevant tests, and for UI work
   actually look at the screen (Playwright/screenshot) before reporting.
6. Report in plain Persian: what changed, how it was verified, what it
   costs, and the one next step if any.

## Ask the owner only when
- Money will be spent, or a paid service/plan is chosen.
- The action is irreversible (delete data/branches, merge to main,
  publish, send anything to real users).
- It is a business choice (pricing, target customer, feature priority).

Everything else: decide, do, report.

## Hard rules
- Never delete or rewrite project documents; they are the project's law.
  Move superseded docs to `docs/archive/` with a dated note instead.
- Never commit secrets. Never invent credentials, prices, or user data.
- One task, one small change set. If a task grows, stop and split it.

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
