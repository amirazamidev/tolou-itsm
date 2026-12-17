#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
cd "$(dirname "$(readlink -f "$0")")"
[[ $EUID == 0 ]] || { echo 'Run with sudo.' >&2; exit 1; }
unset DOCKER_HOST DOCKER_CONTEXT COMPOSE_FILE COMPOSE_PROJECT_NAME
mode=$(<mode)
[[ $mode == private || $mode == public ]]
field(){ sed -n "s/^$1=//p" .env; }
url=$(field SITE_URL)
[[ -n $url && -s .env && -s Caddyfile ]]
unset APP_KEY DB_ROOT DB_MIGRATE DB_WEB MAIL_FROM_ADDRESS MAIL_MAILER RESEND_API_KEY SITE_URL SECURE JOBS
dc(){ docker compose --ansi never --progress plain -p tolou-itsm --env-file .env -f compose.yaml -f "$mode.yaml" "$@"; }
sql(){ dc exec -T db psql -X -v ON_ERROR_STOP=1 -U postgres -d tolou "$@"; }
ready(){
  local i
  for i in {1..60}; do
    if dc exec -T db pg_isready -h 127.0.0.1 -U postgres -d tolou >/dev/null 2>&1; then return; fi
    sleep 2
  done
  echo 'Database startup timed out.' >&2; return 1
}
check(){
  local i host opts=()
  if [[ $mode == public ]]; then host=${url#https://}; opts=(--resolve "$host:443:127.0.0.1"); fi
  for i in {1..45}; do
    if curl --noproxy '*' "${opts[@]}" --max-time 5 -fs "$url/up" >/dev/null && curl --noproxy '*' "${opts[@]}" --max-time 5 -fs "$url/" | grep 'data-page' >/dev/null; then
      echo "Ready: $url"; return 0
    fi
    sleep 2
  done
  echo 'Health check failed. Check DNS, firewall and logs. Existing data was preserved.' >&2
  dc ps; return 1
}
backup(){
  local file="backups/tolou-$(date -u +%Y%m%dT%H%M%SZ).dump"
  mkdir -p backups
  dc exec -T db pg_dump -U postgres -d tolou -Fc > "$file.partial"
  dc exec -T db pg_restore --list < "$file.partial" >/dev/null
  mv "$file.partial" "$file"
  echo "DB backup: $PWD/$file"
  echo 'Keep a separate encrypted copy of .env (especially APP_KEY) and the storage volume.'
}
provision(){
  [[ -t 0 ]] || { echo 'Interactive terminal required.' >&2; return 1; }
  echo "Create a workspace. Password: 15 or more characters, up to 72 bytes."
  dc run --rm --no-deps admin tolou:provision
}
case "${1:-status}" in
  initialize)
    exec 9>.install.lock; flock -n 9 || exit 1
    dc config -q
    if [[ ! -f .built ]] || ! docker image inspect tolou-itsm:phase1 >/dev/null 2>&1; then
      echo "Building Tolou. The first Rust build can take several minutes."
      dc build app
      touch .built
    fi
    echo "Starting PostgreSQL..."
    dc up -d db
    ready
    if [[ ! -f .migrated ]]; then
      echo "Applying database migrations..."
      export MIGRATE_SECRET="$(field DB_MIGRATE)" WEB_SECRET="$(field DB_WEB)"
      [[ $MIGRATE_SECRET =~ ^[0-9a-f]{64}$ && $WEB_SECRET =~ ^[0-9a-f]{64}$ ]]
      dc exec -T -e MIGRATE_SECRET -e WEB_SECRET db psql -X -v ON_ERROR_STOP=1 -U postgres -d tolou < db/init.sql
      unset MIGRATE_SECRET WEB_SECRET
      dc run --rm -T --no-deps admin migrate --force
      sql < db/web.sql
      touch .migrated
    fi
    if [[ $(sql -Atc 'SELECT count(*) FROM users') == 0 ]]; then
      if [[ -t 0 ]]; then provision; fi
      if [[ $(sql -Atc 'SELECT count(*) FROM users') == 0 ]]; then
        echo 'No owner. Re-run install.sh --resume from an interactive SSH terminal.' >&2; exit 1
      fi
    fi
    echo "Starting web services..."
    dc up -d --no-build app edge
    check
    echo 'Administration: sudo /opt/tolou-itsm/manage.sh status'
    if [[ $mode == private ]]; then echo 'From your PC: ssh -L 8080:127.0.0.1:8080 USER@SERVER'; fi
    ;;
  status) dc ps; check ;;
  logs) dc logs --tail 80 app edge db ;;
  backup) backup ;;
  provision) provision ;;
  stop) dc stop edge app db ;;
  start|restart) dc up -d --no-build db; ready; dc up -d --no-build --force-recreate app edge; check ;;
  *) echo 'Usage: manage.sh status|logs|backup|provision|start|stop|restart' >&2; exit 2 ;;
esac
