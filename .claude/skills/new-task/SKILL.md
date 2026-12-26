---
name: new-task
description: Take one request from Amir through plan, build, test and review. Use when Amir asks for a feature, fix or change to the app, for example "رزرو را تمام کن" or "این باگ را درست کن".
---
1. Say the goal in one plain Persian sentence, with "done when".
2. For a new feature, `product` writes the spec first. If the code location is unknown, send `scout`.
3. Write a plan of at most 5 small steps. Wait for Amir's OK when the plan changes what users see, the database or a protected path. Otherwise go on.
4. Give one step at a time to `backend`, `web` or `mobile`. Include the goal, the files, the limits and the "done when", because they cannot see this chat. A change of a few lines you do yourself.
5. `tester` runs the checks, then `reviewer` reads the diff. Add `security` for sign-in, payments, permissions, uploads or customer data.
6. Send problems back to the same developer, at most two rounds. Then stop and tell Amir.
7. Run save-progress. Report to Amir in the format of `docs/TEAM.md`, one line per person who worked: what changed, what was checked, what was not, and one next step.

Run people in parallel only when their files do not overlap. Each one uses Amir's limit.
