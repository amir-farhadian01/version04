# Local bounded reliability check

Environment: isolated RUN001 API on loopback 8080 and PostgreSQL on 55440. Test the home banner and authenticated notifications reads in four rounds of four parallel requests per endpoint. Compare p95 to the 200 ms reference in docs/TESTING.md and expect zero failed responses. Stop on HTTP 429 or unexpected status. This is a bounded smoke test and does not fulfill the 50-user load gate.

Observed results: 16 HTTP 200 responses per endpoint. Banner p95 12.02 ms. Notifications p95 12.59 ms. Raw timing in run001-read-smoke-1105.json in the local artifact folder. The full load gate remains open.
