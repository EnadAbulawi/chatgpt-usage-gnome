#!/usr/bin/env bash
set -euo pipefail
uuid='chatgpt-usage@athar.local'
gnome-extensions disable "$uuid" || true
gnome-extensions uninstall "$uuid"
echo 'Extension removed; Codex CLI and its login are unchanged.'
