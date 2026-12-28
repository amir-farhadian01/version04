---
name: start-app
description: Start Neighborly on Amir's laptop and check that it is healthy. Use when Amir says "روشنش کن", "بالا نمیاد" or after a restart.
---
1. In Ubuntu run `~/.local/state/neighborly/version05/start.sh`.
2. Check all three: http://localhost:5173 (site), http://localhost:9091 (admin) and the backend health address the script prints or uses.
3. If one fails, read its last log lines and find the cause. Do not delete volumes, reset the database or change ports to get around it.
4. Tell Amir which ones work, with the links.
5. In the project folder run `npm run status` and open http://localhost:9099 in the Windows browser: it shows which service is up, on which port.
