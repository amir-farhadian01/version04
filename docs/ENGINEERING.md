# ENGINEERING: coding rules on one page

Read this before changing code. It applies to new code and to lines you change. Older code does not follow all of it yet: do not rewrite it along the way, note it instead. `STANDARDS.md` wins if they disagree.

## Ports
1. The only list of port numbers is `config/ports.env` (explained in `docs/PORTS.md`). Never write a new port anywhere else first.
2. On the laptop: site 5173, admin 9091 (dev) or 9090 (built), API 8080, Flutter web 7357. The version 5 databases there use 55452 (main), 55453 (media), 56381 (Redis) and 54223 (NATS), set by a local file outside the repository. That is intended: do not "correct" them.
3. If a port is busy, find out what uses it. Do not pick another number or stop a program you did not start. 55444 and 55449 are reserved by Amir.
4. Docker Compose always runs with `--env-file config/ports.env`.
5. On a server only the web entry (80/443) is public. PostgreSQL, Redis, NATS, MinIO, Portainer, Metabase and the logs are never open to the internet.

## Databases
6. The app reaches PostgreSQL only from the backend. Web, admin and mobile use the API, never the database.
7. Main database: the shared client in `lib/db.ts`. Media database: `lib/mediaDb.ts`. Do not open another connection in a route.
8. Queries go through Prisma. Raw SQL needs a reason and must use parameters, never text joined with user input.
9. A change to the structure is a new migration. Never edit an old one, never `db push` or `migrate reset`. Do not drop a column that holds data; archive it.
10. Development, tests and staging each have their own database. Tests never touch the one Amir uses. Nobody connects to production by hand.
11. Before a migration on a database that matters: `backup-db`, then Amir's OK.
12. Things that must succeed together (order and payment, booking and slot) go in one transaction.

## Who may see what
13. Every private route uses `authenticate`. Admin routes add `isAdmin` or `requireRole`.
14. Business data is always limited to the caller's workspace, with the helpers in `lib/workspaceAccess.ts`. Never trust a workspace, user, role or price sent by the browser.
15. Return only the fields the screen needs. No password, token or private contact detail in an answer or a log.

## API and code
16. Check every input with Zod. Answer the way the neighbouring routes do, with the right status code; never show an internal error to the user.
17. TypeScript without `any`. Use `unknown` and narrow it.
18. New money fields are whole cents (integer), never decimals. Some old tables still use `Float`: check the unit before you calculate.
19. Store times in UTC. Show them in the user's or the business's time zone.
20. Write code, comments and commits in English. Text that users see must be ready for English and French.
21. No `console.log` left behind. No new package if an existing one does the job.

## Secrets
22. Secrets live only in `.env` files or the server's secret store. A new one gets its name, without a value, in `.env.example`.
23. A secret that reached Git, a log or a chat counts as leaked and is replaced.
