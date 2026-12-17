#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=$(mktemp -d)
trap 'rm -rf -- "$dir"' EXIT
cd "$dir"
file=Tolou-ITSM-Ubuntu.run
curl -fSL --retry 3 -o "$file" "https://github.com/amirazamidev/tolou-itsm/releases/download/v0.1.3/$file"
echo "c51c74d1116f09db937b2ee11c8e139d987cf28aa52c11f9d4f4538ccbb17040  $file" | sha256sum -c -
if [[ ${1:-} == --check || $EUID == 0 ]]; then
  bash "$file" "$@"
else
  sudo bash "$file" "$@"
fi
