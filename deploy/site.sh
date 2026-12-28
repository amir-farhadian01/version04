#!/usr/bin/env bash
# The test site on this server. Explained in deploy/README.md.
set -euo pipefail
umask 077
cd "$(dirname "$0")"

secret() { openssl rand -hex 32; }
compose() { GIT_SHA=$(git rev-parse HEAD) docker compose -f compose.yml "$@"; }
setting() { sed -n "s/^$1=//p" .env; }

first_settings() {
  [[ -f .env ]] && return
  # Without a domain, sslip.io gives every address a name, so HTTPS works from the first day.
  local host=${1:-}
  [[ -n $host ]] || host="$(curl -fsS4 https://api.ipify.org | tr . -).sslip.io"
  cat > .env <<EOF
SITE_HOST=$host
ADMIN_HOST=admin.$host
DB_PASSWORD=$(secret)
JWT_SECRET=$(secret)
JWT_REFRESH_SECRET=$(secret)
KYC_DOCUMENT_SIGNING_SECRET=$(secret)
METRICS_TOKEN=$(secret)
SAMPLE_PASSWORD=$(openssl rand -hex 12)
POSTMARK_SERVER_TOKEN=
POSTMARK_FROM_EMAIL=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VERIFY_SERVICE_SID=
EOF
  echo "Settings with new secrets are in deploy/.env. Keep that file on this server."
}

case "${1:-}" in
  start)
    first_settings "${2:-}"
    [[ -z $(git status --porcelain --untracked-files=no) ]] || { echo "This copy has changed files; the site runs committed code only." >&2; exit 1; }
    compose build
    # A copy before the database changes shape. There is none on the first day.
    if [[ -n $(compose ps -aq db) ]]; then ./site.sh backup; fi
    compose up -d --wait --wait-timeout 300 api web
    echo "https://$(setting SITE_HOST)"
    echo "https://$(setting ADMIN_HOST)"
    ;;
  sample)
    # Made-up businesses and people, for a site without real ones.
    users=$(compose exec -T db psql -U neighborly -Atc 'SELECT count(*) FROM "User"')
    [[ $users == 0 ]] || { echo "There are people in the database already. Nothing was added." >&2; exit 1; }
    compose exec -T api npx tsx prisma/seed.ts
    ;;
  backup)
    mkdir -p backups
    compose up -d --wait db
    file="backups/$(date -u +%Y%m%dT%H%M%SZ)"
    for name in neighborly neighborly_media; do
      compose exec -T db pg_dump -U neighborly -Fc "$name" > "$file.$name.partial"
      mv "$file.$name.partial" "$file.$name.dump"
    done
    compose run --rm --no-deps -T --entrypoint tar api -C /app -cf - uploads private-uploads > "$file.files.partial"
    mv "$file.files.partial" "$file.files.tar"
    find backups -type f -mtime +14 -delete
    echo "Saved deploy/$file.*"
    ;;
  status) compose ps ;;
  logs) compose logs --tail 100 "${@:2}" ;;
  stop) compose stop ;;
  *) echo "Use: deploy/site.sh start [host] | sample | backup | status | logs [service] | stop" >&2; exit 2 ;;
esac
