#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
cd "$(dirname "$(readlink -f "$0")")"
fail(){ echo "ERROR: $*" >&2; exit 1; }
valid_domain(){
  local re='^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
  [[ ${#1} -le 253 && $1 =~ $re ]]
}
domain=""
case "${1:-}" in
  --help|-h) echo 'sudo bash install.sh [--private | --domain support.example.com | --upgrade | --check | --resume]'; exit 0 ;;
  --domain) [[ $# == 2 ]] && valid_domain "$2" || fail 'Use a lowercase DNS name without protocol, path or port.'; domain=$2 ;;
  --private|--upgrade|--resume|--check|'') [[ $# -le 1 ]] || fail 'Unexpected arguments.' ;;
  *) fail 'Unknown option. See --help.' ;;
esac
sha256sum --quiet -c SHA256SUMS || fail 'Damaged or incomplete bundle.'
if [[ ${1:-} == --check ]]; then
  bash -n install.sh; bash -n manage.sh
  echo 'Bundle integrity and shell syntax OK.'
  exit 0
fi
[[ $EUID -eq 0 ]] || fail 'Run with sudo.'
. /etc/os-release
[[ $ID == ubuntu && $VERSION_ID =~ ^(22\.04|24\.04|26\.04)$ ]] || fail 'Ubuntu Server 22.04, 24.04 or 26.04 LTS required.'
[[ $(uname -m) == x86_64 ]] || fail 'This package targets x86_64.'
dest=/opt/tolou-itsm
if [[ ${1:-} == --upgrade ]]; then
  [[ -f $dest/.env && -f $dest/.migrated && -f $dest/manage.sh && -f $dest/mode ]] || fail 'Complete the original installation first.'
  unset DOCKER_HOST DOCKER_CONTEXT COMPOSE_FILE COMPOSE_PROJECT_NAME
  exec 9>"$dest/.install.lock"
  flock -n 9 || fail 'Another installer is running.'
  mode=$(<"$dest/mode")
  [[ $mode == private || $mode == public ]] || fail 'Invalid mode'
  dc(){ (cd "$dest"; docker compose --ansi never --progress plain -p tolou-itsm --env-file .env -f compose.yaml -f "$mode.yaml" "$@"); }
  [[ -n $(dc ps -q db) && -n $(dc ps -q app) ]] || fail 'Start Tolou before upgrading.'
  current=$(docker inspect --format '{{.Image}}' "$(dc ps -q app)")
  docker build --progress plain -t tolou-itsm:directory .
  bash "$dest/manage.sh" backup
  snapshot=$(mktemp -d "$dest/backups/pre-directory.XXXXXXXX")
  cp -a "$dest/app" "$dest/db" "$dest/manage.sh" "$snapshot/"
  docker tag "$current" tolou-itsm:before-directory
  docker tag tolou-itsm:directory tolou-itsm:phase1
  rollback(){
    trap - ERR
    docker tag "$current" tolou-itsm:phase1
    dc up -d --no-build --no-deps --force-recreate app || true
    dc restart edge || true
    echo "Upgrade failed. Previous application image restored. Snapshot: $snapshot" >&2
    exit 1
  }
  trap rollback ERR
  dc run --rm -T --no-deps admin migrate --force
  dc up -d --no-build --no-deps --force-recreate app
  dc restart edge
  bash "$dest/manage.sh" status
  trap - ERR
  cp -R app db "$dest/"
  install -m 0700 manage.sh "$dest/manage.sh"
  chmod -R a+rX "$dest/app/public" "$dest/app/resources/views"
  echo "Upgrade complete. Snapshot: $snapshot"
  exit 0
fi

if [[ ${1:-} == --resume ]]; then
  [[ -f $dest/.env && -f $dest/manage.sh ]] || fail 'No installation to resume.'
  exec bash "$dest/manage.sh" initialize
fi
[[ ! -e $dest && ! -L $dest ]] || fail "Existing $dest preserved. Use --resume for an interrupted installation."
if [[ $# == 0 ]]; then
  read -rp 'Domain (e.g. support.example.com), or press Enter for private access: ' domain || fail 'Interactive input required. Use --private or --domain HOST.'
  if [[ -n $domain ]]; then valid_domain "$domain" || fail 'Invalid domain.'; fi
fi
domain=${domain:-}
mode=private
url=http://127.0.0.1:8080
secure=false
if [[ -n $domain ]]; then mode=public; url=https://$domain; secure=true; fi
echo "Tolou ITSM  |  $mode  |  $url"
echo 'The first build needs internet for container images. Recommended: 4 CPUs, 8 GB RAM, 20 GB free.'
if command -v ss >/dev/null; then
  if [[ $mode == public ]]; then ports='( sport = :80 or sport = :443 )'; else ports='sport = :8080'; fi
  [[ -z $(ss -H -ltn "$ports") ]] || fail 'Required port in use. No services were stopped.'
fi
unset DOCKER_HOST DOCKER_CONTEXT COMPOSE_FILE COMPOSE_PROJECT_NAME
export DEBIAN_FRONTEND=noninteractive
export LC_ALL=C.UTF-8
if ! command -v docker >/dev/null; then
  echo "Installing Docker and Compose..."
  apt-get update
  apt-get install -y ca-certificates curl openssl
  install -d -m 0755 /etc/apt/keyrings
  if [[ ! -s /etc/apt/keyrings/docker.asc ]]; then
    curl -fsSL --retry 3 https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod 0644 /etc/apt/keyrings/docker.asc
  fi
  if ! grep -qs 'download.docker.com/linux/ubuntu' /etc/apt/sources.list /etc/apt/sources.list.d/*.list /etc/apt/sources.list.d/*.sources; then
    echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $VERSION_CODENAME stable" > /etc/apt/sources.list.d/tolou-docker.list
    chmod 0644 /etc/apt/sources.list.d/tolou-docker.list
  fi
  apt-get update
  apt-get install -y --no-remove docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
else
  if ! command -v curl >/dev/null || ! command -v openssl >/dev/null; then apt-get update; apt-get install -y ca-certificates curl openssl; fi
  if ! docker compose version >/dev/null 2>&1; then
    apt-get update
    if dpkg-query -W docker.io >/dev/null 2>&1; then apt-get install -y --no-remove docker-compose-v2; else apt-get install -y --no-remove docker-compose-plugin; fi
  fi
fi
docker info >/dev/null || fail 'Docker daemon unavailable.'
docker compose version
[[ $(docker version --format '{{.Server.Version}}' | cut -d. -f1) -ge 28 ]] || fail 'Upgrade Docker Engine to 28+ before installation.'
[[ -z $(docker volume ls -q --filter name='^tolou-itsm_') && -z $(docker ps -aq --filter label=com.docker.compose.project=tolou-itsm) ]] || fail 'Existing Tolou volumes or containers detected. Refusing to replace them.'
install -d -m 0700 "$dest"
cp -R app db compose.yaml private.yaml public.yaml Dockerfile .dockerignore crates.tar.gz manage.sh README-FA.md "$dest/"
cd "$dest"
chmod 0700 manage.sh
chmod -R a+rX app/public app/resources/views
printf '%s\n' "$mode" > mode
{
  echo "SITE_URL=$url"
  echo "SECURE=$secure"
  key=$(openssl rand -base64 32)
  echo "APP_KEY=base64:$key"
  for role in ROOT WEB MIGRATE; do
    secret=$(openssl rand -hex 32)
    echo "DB_$role=$secret"
  done
  echo 'JOBS=2'
  echo 'MAIL_MAILER=log'
  echo 'MAIL_FROM_ADDRESS=no-reply@example.invalid'
  echo 'RESEND_API_KEY='
} > .env.tmp
chmod 0600 .env.tmp
mv .env.tmp .env
cat > Caddyfile <<EOF
$url {
    encode gzip
    header {
        X-Content-Type-Options nosniff
        Referrer-Policy no-referrer
    }
    reverse_proxy app:8000
}
EOF
echo "If interrupted, run: sudo /opt/tolou-itsm/manage.sh initialize"
exec bash ./manage.sh initialize
