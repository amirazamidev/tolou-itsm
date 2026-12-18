#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=$(mktemp -d)
trap 'rm -rf -- "$dir"' EXIT
cd "$dir"
file=Tolou-ITSM-Ubuntu.run
curl -fSL --retry 3 -o "$file" "https://github.com/amirazamidev/tolou-itsm/releases/download/v0.1.4/$file"
echo "9050a54569b8c6ae8b40870a49ef5eb69ea6be158b551de2a51069cfb36dc011  $file" | sha256sum -c -
if [[ ${1:-} == --check || $EUID == 0 ]]; then
  bash "$file" "$@"
else
  sudo bash "$file" "$@"
fi
