# The test site on one server

For Amir and a few invited people, not for real customers. Needs Ubuntu 24.04 with 8 GB of memory, Git, and Docker with the Compose plugin.

| Command | What it does |
|---|---|
| `deploy/site.sh start` | First time: makes `deploy/.env` with new secrets. Then builds the code of this commit, copies the data, updates the database and starts. |
| `deploy/site.sh start example.ca` | The same, first time only, with a domain. `example.ca` and `admin.example.ca` must point to the server. |
| `deploy/site.sh sample` | Adds the made-up businesses and people, into an empty database only. Their password is `SAMPLE_PASSWORD` in `deploy/.env`. The two that open the admin panel have their own, `SAMPLE_ADMIN_PASSWORD`: never give it to a guest. |
| `deploy/site.sh backup` | Copies both databases and the uploaded files to `deploy/backups/`; copies older than 14 days are deleted. |
| `deploy/site.sh restore <copy>` | Puts such a copy back, see below. |
| `deploy/site.sh status`, `logs`, `stop` | See and stop the site. |

Without a domain the address is made from the number of the server: `https://203-0-113-7.sslip.io`, and `https://admin.203-0-113-7.sslip.io` for the admin panel.

## On a new server
1. Sign in with a key, then switch off sign-in with a password. The firewall lets in only 22, 80 and 443. Docker opens its published ports past the firewall, which is why `compose.yml` publishes 80 and 443 only.
2. Clone the repository, `deploy/site.sh start`, `deploy/site.sh sample`.
3. A daily copy: `crontab -e`, `15 8 * * * /path/to/deploy/site.sh backup`.

## Update
`git pull --ff-only`, then `deploy/site.sh start`.

## Go back
A failed update of the database, or lost data: check out the commit that worked, `deploy/site.sh restore <copy>`, then `deploy/site.sh start`. `<copy>` is the first part of a file name in `deploy/backups/`, for example `20261228T022130Z`. The present data is copied first; everything written to the database after `<copy>` is no longer in the site. Files uploaded later stay on the disk.

## Rules
- No real identity documents on the test site.
- Secrets stay in `deploy/.env` on the server. Never in Git, chat or a report.
- The copies are on the same server: they help after a mistake, not after the loss of the server.
- Email and SMS start when the Postmark and Twilio lines in `deploy/.env` are filled and `start` has run again.
