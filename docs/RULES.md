# RULES: how we work on Neighborly

Read this before any work. Amir's own words win over this file. Updated 2026-12-29.

## Amir decides
1. Amir decides the business. The team decides the technology. کاوه leads and writes the next steps in `docs/PLAN.md`.
2. Write to Amir in simple Persian, one question at a time. Start each report line with who is speaking: `نام، نقش شماره X:` (see `docs/TEAM.md`).
3. Ask Amir before: spending money, deleting, merging, deploying, touching real data, contacting real people, a database change, or any change to `lib/matching/`, chat files or `src/`.

## Before work
4. Read `docs/memory/NOW.md`, then the one part of `docs/PLAN.md` you need.
5. Write a one-line "done when" for the task. Split anything larger.
6. Search before opening files. Reuse what exists. No unrelated changes.

## Code
7. Ports: the only list is `config/ports.env` (see `docs/PORTS.md`). Do not write a new port anywhere else. Do not stop a program you did not start.
8. Database: the backend is the only thing that talks to PostgreSQL. Use Prisma. Change the structure only with a new migration; never edit an old one, never `db push` or `migrate reset`. Do not drop data; archive it.
9. Tests never touch the database Amir uses. Real data is off limits.
10. Every private route checks sign-in (`authenticate`). Business data stays inside the caller's workspace (`lib/workspaceAccess.ts`). Never trust a price, role or workspace sent by the browser.
11. Validate every input with Zod. Return only what the screen needs. No password, token or private contact in an answer or a log.
12. TypeScript: no `any`. Money is whole cents. Times are stored in UTC.
13. npm only. Prisma stays on 5.x. Imports end in `.js`. No new package if an existing one does the job.
14. No `console.log` left in code. Code, comments and commits in English.
15. Secrets live only in `.env` files or the server's secret store. Never write, print or commit a password or key. `.env` files are off limits. A secret that reached Git, a log or a chat counts as leaked and is replaced.

## Done means
16. The checks for the changed area ran and passed. Show the result. Never claim a check that did not run. See `docs/CHECKS.md`.
17. Someone other than the author reviewed it. Sign-in, payments, permissions and customer data also need the security role.
18. A screen change was looked at in the running app.
19. After two failed fix rounds, stop and tell Amir what is wrong.
20. Update `docs/memory/NOW.md` in the same turn. Replace old lines; do not add a diary.
