#!/usr/bin/env bash
set -euo pipefail
if [[ "$(id -u)" == "0" ]]; then
    echo "Run as your normal desktop user, not root." >&2
    exit 1
fi
uuid='chatgpt-usage@athar.local'
gnome-extensions disable "$uuid" || true
gnome-extensions uninstall "$uuid"
echo 'Extension removed; Codex CLI and its login are unchanged.'
