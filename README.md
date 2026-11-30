# Neighborly 2.0

A local social platform and business-operations environment. For the full
owner-confirmed product vision, open decisions and current scope see
[docs/control/PRODUCT-MANDATE-2026-11-23.md](docs/control/PRODUCT-MANDATE-2026-11-23.md).
Foundational understanding of the product from the mandate is required before
beginning work on any task across the project.

> **Historical note:** Earlier descriptions compared the product to
> "Instagram + TaskRabbit + Groupon". That tagline was a rough analogy,
> not the confirmed product definition. The canonical vision is in the
> product mandate linked above.

## Stack
- Backend: Express + TypeScript (PORT 8080)
- Frontend: React + Vite + TailwindCSS + shadcn/ui (/frontend/)
- Mobile: Flutter (/flutter_project/)
- Database: PostgreSQL via Prisma 5.x
- Admin API: PORT 9090

## Getting Started
```bash
npm install && npm run dev               # backend on :8080
cd frontend && npm install && npm run dev # frontend on :5173
```

## Documentation
- [Project Entry & Sequence](docs/control/README.md) -- shared starting reading sequence for all tasks
- [Product Vision](docs/control/PRODUCT-MANDATE-2026-11-23.md) -- owner-confirmed vision, open decisions and scope (required for all tasks)
- [ROADMAP.md](docs/ROADMAP.md) -- master feature roadmap
- [FEATURES.md](docs/FEATURES.md) -- detailed feature specs
- [AGENTS.md](docs/AGENTS.md) -- agent/contributor instructions
