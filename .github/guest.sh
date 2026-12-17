#!/bin/bash
set -euo pipefail
test -c /dev/kvm
sudo apt-get update -qq
sudo apt-get install -y --no-install-recommends qemu-system-x86 qemu-utils cloud-image-utils
cd "$RUNNER_TEMP"
base=https://cloud-images.ubuntu.com/noble/current
img=noble-server-cloudimg-amd64.img
curl -fsS --retry 4 "$base/SHA256SUMS" -o sums
curl -fsS --retry 4 "$base/$img" -o "$img"
grep -F " *$img" sums | sha256sum --strict -c -
ssh-keygen -q -N '' -t ed25519 -f vmkey
cat > user-data <<EOF
#cloud-config
ssh_authorized_keys:
  - $(cat vmkey.pub)
ssh_pwauth: false
EOF
cloud-localds seed.img user-data
qemu-img resize "$img" 32G
sudo qemu-system-x86_64 -enable-kvm -cpu host -smp 4 -m 8192 -display none -daemonize \
  -drive file="$img",if=virtio,format=qcow2 -drive file=seed.img,if=virtio,format=raw \
  -nic user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:2222-:22 -serial file:boot.log
cat > ssh.conf <<EOF
Host fresh
    HostName 127.0.0.1
    Port 2222
    User ubuntu
    IdentityFile $PWD/vmkey
    StrictHostKeyChecking accept-new
    UserKnownHostsFile $PWD/known_hosts
    ConnectTimeout 5
    BatchMode yes
EOF
for i in {1..50}; do
  if ssh -F ssh.conf fresh true 2>/dev/null; then break; fi
  sleep 3
done
ssh -F ssh.conf fresh 'cloud-init status --wait; set -e; cat /etc/os-release; test ! -e /opt/tolou-itsm; if command -v docker; then exit 1; fi; command -v curl; df -h /'
scp -F ssh.conf "$GITHUB_WORKSPACE/README.md" "$GITHUB_WORKSPACE/.github/smoke.py" "$GITHUB_WORKSPACE/.github/acme.sh" "$GITHUB_WORKSPACE/.github/renew.sh" fresh:
ssh -F ssh.conf fresh 'sudo apt-get update -qq && sudo apt-get install -y python3-pexpect'
if [[ ${UPGRADE:-false} == true ]]; then
  ssh -F ssh.conf fresh 'python3 -u smoke.py --upgrade && sudo /opt/tolou-itsm/manage.sh status'
  exit
fi
if [[ ${LAB_TLS:-false} == true ]]; then
  ssh -F ssh.conf fresh 'python3 -u smoke.py --tls && bash renew.sh'
  exit
fi
ssh -F ssh.conf fresh 'python3 -u smoke.py && sudo /opt/tolou-itsm/manage.sh backup && sudo /opt/tolou-itsm/manage.sh restart && sudo /opt/tolou-itsm/manage.sh status'
