---
name: next-step
description: Do the next task from the plan with the team. Use when Amir says "قدم بعد", "شروع کن" or "ادامه بده" without naming a task.
---
1. `git status` must be clean. Then `git switch main` and `git pull --ff-only`. If either fails, stop and tell Amir.
2. Open `docs/PLAN.md` and take the first task marked NEXT. Do only that one.
3. Tell Amir in one line what starts and who does it. Do not ask whether to begin.
4. Make the branch named in the task. Send the work to the people named there, with the full task text, because they cannot see this chat. Follow the build, check and review steps of `new-task`.
5. When "done when" is met, mark the task IN REVIEW in `docs/PLAN.md`, commit, and push the branch. Never merge it.
6. Report in the format of `docs/TEAM.md`: what was done, what was checked, what is not finished. End with: «آماده بازبینی کاوه».

Stop and say so when a choice belongs to Amir (money, deleting, real data, contacting people, how the business works) or after two failed fix rounds.
