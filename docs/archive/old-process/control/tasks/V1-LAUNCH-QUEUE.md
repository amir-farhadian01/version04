# V1 launch queue

Owner: Codex, Neighborly release coordination. Executor: Cline in the existing Antigravity workspace when reachable. Run one assignment at a time. For each implementation batch allow about 20 minutes, at most 15 source paths and three attempts. Return the source fingerprint, commands, observed results, and open checks. QA reviews the actual changes and evidence before the next handoff.

1. Admin CMS closeout. Use the isolated RUN001 environment and existing /tmp/run001-cms-stage-v1.cjs. Verify PUT rejects unsafe banner and utility destinations and preserves the saved URL. In React web, verify a legacy unsafe utility destination cannot open and a normal HTTP(S) destination can. Limit fixes to routes/adminHomeContent.ts and frontend/src/components/home/UtilityIconsRow.tsx with focused regression coverage. Pace requests using observed local limiter responses. Report browser and API results separately.
2. Customer and Business journey. Replay discovery, request creation, provider receipt, status and support with synthetic accounts. Record the first reproducible failure, its exact source paths, expected contract and regression before fixing it. Verify cross-account access denial separately. Scope each defect as its own batch.
3. Release candidate. Build client, admin and Flutter for the supported test targets from the same candidate, fingerprint artifacts and run the five gates. Record platform coverage, realistic load and recovery evidence. Mark unresolved platform, legal, security or operational checks explicitly.
4. Sales and operations. Use SALES-UX-001 to select a service and area, verify provider coverage and prepare the assisted pilot. Require a tested request-to-confirmation path and a support owner before inviting customers.

Use synthetic data in RUN001. Preserve protected paths and existing payment and identity policies. Publishing, provider or credential changes, production data, paid activity, commits and pushes are outside these assignments.

## Next Cline assignment — customer request to Business Workspace

Use the running RUN001 fixture and built client. Inspect routes/orders.ts, the customer order wizard and detail, and the Business Workspace request list. Start on Explore, select an available synthetic service, submit a request through the ordinary customer UI, then open the matching request as the assigned synthetic business and verify customer status and Contact. Capture the order ID, actual status and browser/API evidence. Check that an unrelated account cannot read its status. Block external requests and use existing fixtures. If the journey stops, report the first failing action, HTTP status and exact file and propose a bounded correction. Perform a correction only inside the verified failing flow. Exit before initiating payment or changing matching, chat, auth policy or production data.

### Cline execution brief — confirm the accepted quote

Resume at synthetic order cmwd0azpp000c9eqo57a8mcb1 in RUN001. The web customer submitted it with HTTP 200 and status matching. The provider opened Business Workspace Messages and accepted the exact invitation with HTTP 200. The customer candidates endpoint returned one candidate. The unrelated fixture returned 403 for order status. Temporary fixture verification flags were restored.

1. Open the customer order detail in the built web app and select the accepted offer. Capture the exact browser action and POST /api/orders/:id/select-provider status. Verify the resulting order is contracted and persists after reload.
2. Open the same order as the provider and verify the scheduled/contracted state through the normal Business Workspace entry point. Verify the unrelated fixture still receives 403 and cannot select a candidate. Check that an attempt from a different order is rejected using a separate synthetic case if needed.
3. On failure, capture route, HTTP result and source location before editing. Keep corrections within the order detail or routes/orders.ts and focused tests. Run routes/orders.test.ts, routes/orders.status.test.ts and routes/__tests__/orders.draft.test.ts, build the affected web surface and replay the failure in the browser. Record revision and outcomes.
4. Stop before payment, job completion, or changes to matching and chat modules. Use the existing RUN001 fixture only. One owner, 20 minutes, at most 15 source paths, three attempts.

Dispatch state: waiting for native IDE access. Computer Use failed to initialize with OS error 3. No Cline receipt.

Preflight finding: searched React and Flutter source for /candidates and select-provider. Neither customer app currently calls those routes. In the web order-detail task, first confirm the accepted candidate is absent on the live customer screen. If reproduced, use the existing customer OrderDetail and API client to render the real accepted candidates, submit the chosen attemptId, handle empty/error/pending states and refresh status. Keep Flutter parity as its own task after the web contract is verified. Add a focused regression for select and refresh, with no payment action.
