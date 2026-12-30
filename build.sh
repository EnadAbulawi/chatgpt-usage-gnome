#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
glib-compile-schemas --strict extension/schemas
archive="chatgpt-usage@athar.local.shell-extension.zip"
rm -f -- "$archive"
(cd extension && zip -q -r "../$archive" metadata.json extension.js prefs.js stylesheet.css format.js usage.py schemas icons)
unzip -t "$archive"
