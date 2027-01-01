#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
for exe in glib-compile-schemas zip unzip sha256sum; do
    command -v "$exe" >/dev/null || { echo "Missing build dependency: $exe" >&2; exit 1; }
done
archive=chatgpt-usage@athar.local.shell-extension.zip
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir -p "$stage/schemas" "$stage/icons" dist
cp extension/{metadata.json,extension.js,prefs.js,stylesheet.css,format.js,usage.py} "$stage/"
cp extension/schemas/*.gschema.xml "$stage/schemas/"
cp extension/icons/usage-symbolic.svg "$stage/icons/"
glib-compile-schemas --strict "$stage/schemas"
(cd "$stage" && zip -X -q -r "$archive" metadata.json extension.js prefs.js stylesheet.css format.js usage.py schemas icons)
unzip -t "$stage/$archive"
(cd "$stage" && sha256sum "$archive" > SHA256SUMS && sha256sum -c SHA256SUMS)
mv -- "$stage/$archive" "$stage/SHA256SUMS" dist/
