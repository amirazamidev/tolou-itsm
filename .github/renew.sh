#!/bin/bash
set -euo pipefail
host=support.example.org
serial(){
  openssl s_client -connect "$host:443" -servername "$host" -verify_hostname "$host" -verify_return_error </dev/null 2>/dev/null | openssl x509 -serial -noout
}
test "$(curl -sS -o /dev/null -w '%{http_code} %{redirect_url}' http://$host/up)" = "308 https://$host/up"
first=$(serial)
echo "Initial certificate: $first"
sudo /opt/tolou-itsm/manage.sh restart
test "$(serial)" = "$first"
echo 'Certificate persisted across restart'
for i in {1..45}; do
  sleep 10
  next=$(serial)
  if [[ "$next" != "$first" ]]; then
    echo "Renewed certificate: $next"
    curl -fsS "https://$host/up" >/dev/null
    exit 0
  fi
done
exit 1
