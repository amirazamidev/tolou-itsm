#!/bin/bash
# Test-only fixture, run inside a disposable Ubuntu guest.
set -euo pipefail
cd /opt/tolou-itsm
test "$(cat mode)" = public
grep -qx 'SITE_URL=https://support.example.org' .env
image=$(awk '/image: caddy:/{print $2}' compose.yaml)
docker network create acme-lab
cat > issuer.conf <<'EOF'
https://issuer.test {
    tls internal
    acme_server {
        lifetime 6m
        challenges http-01
    }
}
EOF
docker run -d --name issuer --network acme-lab --network-alias issuer.test -v "$PWD/issuer.conf:/etc/caddy/Caddyfile:ro" "$image"
for i in {1..30}; do
  if docker cp issuer:/data/caddy/pki/authorities/local/root.crt lab.crt 2>/dev/null; then break; fi
  sleep 1
done
test -s lab.crt || { docker logs issuer; exit 1; }
chmod 644 lab.crt
cp lab.crt /usr/local/share/ca-certificates/acme-lab.crt
update-ca-certificates
echo '127.0.0.1 support.example.org' >> /etc/hosts
cat >> public.yaml <<'EOF'
    networks:
      front: {}
      acme-lab:
        aliases: [support.example.org]
    volumes:
      - ./lab.crt:/etc/caddy/lab.crt:ro
networks:
  acme-lab:
    external: true
EOF
cat > lab-options <<'EOF'
{
    acme_ca https://issuer.test/acme/local/directory
    acme_ca_root /etc/caddy/lab.crt
    renew_interval 10s
}
EOF
cat lab-options Caddyfile > lab-site
mv lab-site Caddyfile
