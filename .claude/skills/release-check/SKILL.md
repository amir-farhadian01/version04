---
name: release-check
description: Check that a version is ready before it goes online. Checks only, never deploys. Use when Amir asks "آماده انتشار هست؟".
---
1. All GitHub checks on that exact commit are green. A red check is a stop, also when it is old.
2. `npm run release:manifest-check` passes. Rules: `docs/launch/release-runbook.md`.
3. A fresh `backup-db` exists, and new migrations were tried on a copy.
4. `security` has looked at changes to sign-in, payments, permissions or customer data.
5. Sign up, order and booking were tried on screen, on web and mobile.
6. The way back to the previous version is written down.

Report each line as passed, failed or not run. Deploying is a separate step that needs Amir's OK.
