#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=$(mktemp -d)
trap 'rm -rf -- "$dir"' EXIT
cd "$dir"
file=Tolou-ITSM-Ubuntu.run
curl -fSL --retry 3 -o "$file" "https://github.com/amirazamidev/tolou-itsm/releases/download/v0.1.0/$file"
echo "0a0a6a43a1a0b3b3a770bd9397b7b9b6d772a8f356937dabfa9095ebe38d1e33  $file" | sha256sum -c -
if [[ ${1:-} == --check || $EUID == 0 ]]; then
  bash "$file" "$@"
else
  sudo bash "$file" "$@"
fi
