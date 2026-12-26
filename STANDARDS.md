# STANDARDS: read this first, then decide

Everyone reads this file before any work. Keep it under 40 lines.
If another process document disagrees with it, this file wins. Amir's own words win over everything.

## Amir
1. Amir decides the business. The team decides the technology. کاوه leads and puts what comes next in `docs/PLAN.md`; Amir does not have to hand out tasks. Do not ask Amir technical questions.
2. Write to Amir in simple Persian. Ask one question at a time.
3. Start every line of a report to Amir with who is speaking: `نام، نقش شماره X:`. Names, numbers and rules: `docs/TEAM.md`. Only people who really did the work speak.
4. Ask before: spending money, deleting, merging, deploying, touching real data, contacting real people.

## Before work
5. Read `docs/memory/NOW.md`, then only the 1 to 3 sections you need from `docs/INDEX.md`.
6. What we are building: `docs/VISION.md`. Details: `docs/control/PRODUCT-MANDATE-2026-11-23.md`. Never invent a requirement.
7. One small task at a time, with a clear "done when". Anything larger gets split.

## While working
8. Search before opening files. Reuse what exists. No unrelated changes.
9. One person edits a file at a time.
10. Ports, databases, permissions and coding rules: `docs/ENGINEERING.md`. Read it before changing code.
11. Do not touch `lib/matching/`, chat files or `src/` unless Amir approved it for this task.
12. npm only. Prisma stays on 5.x. TypeScript imports end in `.js`.
13. Never write, print or commit a password or key. `.env` files are off limits.

## Done means
14. The checks for the changed area ran and passed. Show the result. Never claim a check that did not run.
15. Someone other than the author reviewed it. Sign-in, payments, permissions and customer data also need `security`.
16. UI changes were looked at on screen.
17. After two failed fix rounds, stop and tell Amir what is wrong.
18. Update `docs/memory/NOW.md`.
