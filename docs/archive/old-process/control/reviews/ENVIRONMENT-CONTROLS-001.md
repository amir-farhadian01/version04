# ENVIRONMENT-CONTROLS-001 — local control boundary

Status: implemented locally; API start remains BLOCKED.

The common control entry is `run-project.sh`. It provides read-only Doctor/Status,
safe Stop and Logs for launcher-owned state, and explicitly blocked Start/Restart.
It does not read or create `.env`, persist secrets, install packages, pull/build
images, migrate/seed/reset data, change Docker context, or kill by port.

Ownership requires all of: state root fingerprint, live PID, matching process
start ticks, and matching command fingerprint. Missing or stale state is a refusal
to stop, rather than an ownership claim. State is accepted only from a non-symlink,
owner-only (0700) runtime directory; logs must be regular files below its separate,
owner-only (0700) log directory.

The legacy `scripts/start-all.sh` preserves its `--check` diagnostic route and
explicitly blocks the historical broad/interactive start routes; no argument is
silently mapped to a startup action.

IDE note: the workspace declares Doctor with `runOn: folderOpen`, which the
installed Antigravity runtime recognizes syntactically. Automatic execution still
depends on the opened WSL workspace and IDE automatic-task policy; it is not
claimed as observed evidence here.

Logs are bounded to a verified launcher-owned file. Bounded output is not a
guarantee that every application secret has been redacted.

## Phase-two safe-startup finding

No safe API startup mode exists in the current startup path. After Prisma connects,
startup pings Redis; starts the location flusher (which batch-writes dirty locations
every five minutes); connects to NATS and registers notification consumers; and calls
`ensureMediaSchema()` (a media-DB schema-ensuring action). It then binds the API/admin
ports. `autoReleaseEscrow()` runs immediately and every ten minutes, updating eligible
payment records and attempting a NATS `escrow.released` publish; `expireMatchingWindows()`
runs immediately and every five minutes, updating eligible orders to expired. No webhook
registration action was found in startup itself; payment and webhook routes are mounted
capabilities, so the isolated mode must still make their provider/outbound path unavailable.
An isolated database alone does not make startup safe if inherited environment values or
reachable external endpoints remain possible.

Minimum next proposal: add an explicit, test-covered isolated-runtime contract in
the startup composition layer, not merely a launcher flag. It must require a
sanitized environment plus an explicit disposable DB identity; disable startup
cron jobs, location flusher, media-schema ensure and NATS consumers/publishing by
default in that mode; disable payment provider and webhook outbound capability;
retain normal behavior by default; and make `/api/ready` report the mode and disabled
components without exposing secrets. Required tests: normal-mode preservation,
isolated-mode no cron/flusher/media-schema invocation, no NATS connection/publish,
payment provider disabled, rejected non-disposable DB, and readiness mode disclosure.
`server.ts` and product logic are untouched in this phase.
