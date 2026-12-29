# BACKEND-PILOT-023: current Flutter web HTTP consumer replay

2026-12-07. Current dirty candidate based on
e859e93e094a77a69ba95c912267b334c24cd63c. No application, client source,
protected files or release changed. Relevant input SHA-256:
routes/auth.ts bc1220edac17d632fb4a9a98c20cc977d05f6d211b6b84d1cef9f9c12f97dbb1;
routes/orders.ts 43fb85df123d3fc8c056489a69d9744f748a30700b908d04ea0d40487df205e2;
Flutter ApiService ccaff1e045d7a967a4d852c9395d7ee4946f1db62ef077b6c9e7ebe725f2b0c5;
existing browser test 78efa5daa71791607a77bfe16e1d30a007b23b7c1c9a3b0dbb53103639eb37c6.

Opt-in Flutter test ran in real Chrome via flutter test --no-pub
--platform chrome against the existing Auth and Orders routers with
actual middleware and Prisma. The preseeded matching order already had
one accepted offer. The owner logged in, read matching and its candidate;
a second synthetic customer received normal scope denial, the owner could
still read matching, then successfully selected. The Flutter client read
contracted, also confirmed separately via psql. 1/1 passed, exit 0.

Fresh fully migrated PostgreSQL 16.14 in a private loopback-only network,
PID/data directory/DB identity checked before fixture writes. Test API bound
to loopback and checked with a test-only marker. No existing backend started
or stopped, no project dotenv files read and no outbound route. Only synthetic
accounts/orders. Both API and disposable PG listeners cleared on exit.
Evidence: /tmp/neighborly-flutter-http-023-Wq4cMFi2 (run.sh, api.ts,
identity.txt, schema.log, flutter.log, api.log).

Bounded T3 consumer contract pass only: neither Flutter UI rendering, web
UI, a fresh action from provider inbox, native runtime, nor independent QA
is covered. Lesson: use the real client to pin the HTTP boundary independently
of app navigation, then verify visible behavior through a separate test.
