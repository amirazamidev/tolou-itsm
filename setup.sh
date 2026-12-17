#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=$(mktemp -d)
trap 'rm -rf -- "$dir"' EXIT
cd "$dir"
file=Tolou-ITSM-Ubuntu.run
curl -fSL --retry 3 -o "$file" "https://github.com/amirazamidev/tolou-itsm/releases/download/v0.1.1/$file"
echo "cf2ecc6b5931fc094d8796f4fd1604b16dd8866f6929ea311b7308b5d5caca2d  $file" | sha256sum -c -
if [[ ${1:-} == --check || $EUID == 0 ]]; then
  bash "$file" "$@"
else
  sudo bash "$file" "$@"
fi
