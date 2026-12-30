#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
uuid='chatgpt-usage@athar.local'
archive="$uuid.shell-extension.zip"
if [[ ! -f "$archive" ]]; then
    archive="dist/$uuid.shell-extension.zip"
fi
if [[ ! -f "$archive" ]]; then
    echo "Installation package missing. Run bash build.sh or download from Releases." >&2
    exit 1
fi
if [[ "$(id -u)" == "0" ]]; then
    echo "Run as your normal desktop user, not root." >&2
    exit 1
fi
for exe in gnome-extensions python3; do
    command -v "$exe" >/dev/null || { echo "Missing dependency: $exe" >&2; exit 1; }
done
args=()
if [[ "${1:-}" == "--force" ]]; then
    args+=(--force)
elif [[ $# -ne 0 ]]; then
    echo "Usage: ./install.sh [--force]" >&2
    exit 2
fi
gnome-extensions install "${args[@]}" "$archive"
if gnome-extensions enable "$uuid"; then
    echo "ChatGPT Usage enabled."
else
    echo "Installed. Log out and back in, then run:"
    echo "gnome-extensions enable $uuid"
fi
