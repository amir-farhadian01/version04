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
  cat > .env.partial <<EOF
SITE_HOST=$host
ADMIN_HOST=admin.$host
DB_PASSWORD=$(secret)
JWT_SECRET=$(secret)
JWT_REFRESH_SECRET=$(secret)
KYC_DOCUMENT_SIGNING_SECRET=$(secret)
METRICS_TOKEN=$(secret)
SAMPLE_PASSWORD=$(openssl rand -hex 12)
SAMPLE_ADMIN_PASSWORD=$(secret)
POSTMARK_SERVER_TOKEN=
POSTMARK_FROM_EMAIL=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VERIFY_SERVICE_SID=
EOF
  mv .env.partial .env
  echo "Settings with new secrets are in deploy/.env. Keep that file on this server."
}

database_exists() { [[ -n $(compose exec -T db psql -U neighborly -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname = '$1'") ]]; }

start_databases() {
  compose up -d --wait db
  for name in neighborly neighborly_media; do
    database_exists "$name" || compose exec -T db createdb -U neighborly "$name"
  done
}

# Reads or writes the uploaded files without the app, which may be the broken part.
files_tar() {
  docker run --rm -i -v neighborly_site_uploads:/files/uploads -v neighborly_site_private-uploads:/files/private-uploads \
    postgres:16.8-alpine tar -C /files "$@"
}

case "${1:-}" in
  start)
    first_settings "${2:-}"
    [[ -z $(git status --porcelain --untracked-files=no) ]] || { echo "This copy has changed files; the site runs committed code only." >&2; exit 1; }
    compose build
    # A copy before the database changes shape. There is nothing to copy on the first day.
    if docker volume inspect neighborly_site_db > /dev/null 2>&1; then ./site.sh backup; fi
    start_databases
    compose up -d --wait --wait-timeout 300 api web
    # Images of earlier commits would fill the disk. Going back builds them again.
    docker images --format '{{.Repository}}:{{.Tag}}' | grep -E '^neighborly-(api|web):' | grep -v ":$(git rev-parse HEAD)$" | xargs -r docker rmi > /dev/null || true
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
    rm -f backups/*.partial
    start_databases
    file="backups/$(date -u +%Y%m%dT%H%M%SZ)"
    for name in neighborly neighborly_media; do
      compose exec -T db pg_dump -U neighborly -Fc "$name" > "$file.$name.partial"
      mv "$file.$name.partial" "$file.$name.dump"
    done
    files_tar -cf - uploads private-uploads > "$file.files.partial"
    mv "$file.files.partial" "$file.files.tar"
    find backups -type f -mtime +14 -delete
    echo "Saved deploy/$file.*"
    ;;
  restore)
    from="backups/${2:?Which copy? The part of the file name before the first dot, see deploy/backups/}"
    for part in neighborly.dump neighborly_media.dump files.tar; do
      [[ -s $from.$part ]] || { echo "deploy/$from.$part is missing." >&2; exit 1; }
    done
    # A damaged copy must be found before anything is dropped.
    start_databases
    for name in neighborly neighborly_media; do
      compose exec -T db pg_restore --list < "$from.$name.dump" > /dev/null
    done
    tar -tf "$from.files.tar" > /dev/null
    touch "$from".* # so that the new copy does not count this one as too old and delete it
    compose stop api web
    ./site.sh backup
    for name in neighborly neighborly_media; do
      compose exec -T db dropdb -U neighborly --force "$name"
      compose exec -T db createdb -U neighborly "$name"
      compose exec -T db pg_restore -U neighborly -d "$name" --exit-on-error < "$from.$name.dump"
    done
    files_tar -xf - < "$from.files.tar"
    echo "The data of deploy/$from.* is back. Now run: deploy/site.sh start"
    ;;
  status) compose ps ;;
  logs) compose logs --tail 100 "${@:2}" ;;
  stop) compose stop ;;
  *) echo "Use: deploy/site.sh start [host] | sample | backup | restore <copy> | status | logs [service] | stop" >&2; exit 2 ;;
esac
