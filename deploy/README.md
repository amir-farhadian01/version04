# The test site on one server

For Amir and a few invited people, not for real customers. Needs Ubuntu 24.04 with 8 GB of memory, Git, and Docker with the Compose plugin.

| Command | What it does |
|---|---|
| `deploy/site.sh start` | First time: makes `deploy/.env` with new secrets. Then builds the code of this commit, copies the data, updates the database and starts. |
| `deploy/site.sh start example.ca` | The same, first time only, with a domain. `example.ca` and `admin.example.ca` must point to the server. |
| `deploy/site.sh sample` | Adds the made-up businesses and people, into an empty database only. Their password is `SAMPLE_PASSWORD` in `deploy/.env`. |
| `deploy/site.sh backup` | Copies both databases and the uploaded files to `deploy/backups/`; copies older than 14 days are deleted. |
| `deploy/site.sh status`, `logs`, `stop` | See and stop the site. |

Without a domain the address is made from the number of the server: `https://203-0-113-7.sslip.io`, and `https://admin.203-0-113-7.sslip.io` for the admin panel.

## On a new server
1. Sign in with a key, then switch off sign-in with a password. The firewall lets in only 22, 80 and 443. Docker opens its published ports past the firewall, which is why `compose.yml` publishes 80 and 443 only.
2. Clone the repository, `deploy/site.sh start`, `deploy/site.sh sample`.
3. A daily copy: `crontab -e`, `15 8 * * * /path/to/deploy/site.sh backup`.

## Update
`git pull --ff-only`, then `deploy/site.sh start`. To go back, check out the earlier commit and start again; the database keeps its newer shape, so restore the copy only when the old code does not work with it.

## Restore
Stop the app, then per database, for example `neighborly`:

    docker compose -f compose.yml stop api web
    docker compose -f compose.yml exec -T db pg_restore -U neighborly -d neighborly --clean --if-exists < backups/<time>.neighborly.dump

The files are in `<time>.files.tar`, to unpack in `/app` of the `api` container.

## Rules
- Secrets stay in `deploy/.env` on the server. Never in Git, chat or a report.
- The copies are on the same server: they help after a mistake, not after the loss of the server.
- Email and SMS start when the Postmark and Twilio lines in `deploy/.env` are filled and `start` has run again.
