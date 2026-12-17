#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=$(mktemp -d)
trap 'rm -rf -- "$dir"' EXIT
cd "$dir"
file=Tolou-ITSM-Ubuntu.run
curl -fSL --retry 3 -o "$file" "https://github.com/amirazamidev/tolou-itsm/releases/download/v0.1.2/$file"
echo "ad9845930ce56f9283841280149b0b36aaaed4bd9cda626b4e137b579a0e6036  $file" | sha256sum -c -
if [[ ${1:-} == --check || $EUID == 0 ]]; then
  bash "$file" "$@"
else
  sudo bash "$file" "$@"
fi
