# BACKEND-PILOT-024: browser order-widget evidence blocked by test harness

2026-12-07 UTC. Current dirty checkout based on e859e93e094a77a69ba95c912267b334c24cd63c. Inputs unchanged versus 023: orders 43fb85df123d3fc8c056489a69d9744f748a30700b908d04ea0d40487df205e2, auth bc1220edac17d632fb4a9a98c20cc977d05f6d211b6b84d1cef9f9c12f97dbb1, Flutter API ccaff1e045d7a967a4d852c9395d7ee4946f1db62ef077b6c9e7ebe725f2b0c5; Flutter order detail screen 266312b412bb168035f063de1f703828df513bc6770aa2e5ed974ab66cc27061.

Attempted real Chrome widget coverage for no accepted offer, provider response, pending selection, persisted selection, denial and signed-out state. Each runtime attempt used its own loopback-only namespace, fresh fully migrated PostgreSQL and synthetic accounts; none touched existing systems. Final diagnostic attempt added isolated Redis and recorded only HTTP method, path and status. No application code changed. Temporary test inputs were removed from the checkout; listeners shut down.

- Attempt A: browser compiler could not import a test from the dot-prefixed Flutter tooling directory; no assertions executed.
- Attempt B: normal test path compiled; initial empty-state assertion failed.
- Attempt C: normal test path compiled; all three synthetic logins succeeded, but the first order GET returned 403 and the unavailable label was rendered. The test had just installed the provider token: ApiService is a singleton and the harness incorrectly assumed one independently authenticated client per persona. This is a harness defect, not a confirmed product defect or a valid denial gate.

T3 widget replay remains BLOCKED. The 023 real HTTP consumer evidence is still valid and narrower. Stop this automatic retry branch at three runtime attempts. For a reviewed replacement, switch the single active token immediately before each sequential persona transition, use a distinct widget key on session change and record the observed browser and HTTP states separately. Do not count this as exact-candidate independent review or visual screenshot proof.

Evidence directories: /tmp/neighborly-flutter-ui-024-W9bgd0xj, /tmp/neighborly-flutter-ui-024b-k9vo5urr and /tmp/neighborly-flutter-ui-024c-1UThli8a (synthetic logs and runners only). Lesson: public constructors are not evidence of authentication isolation; check the client identity and token storage model before a multi-persona test.
