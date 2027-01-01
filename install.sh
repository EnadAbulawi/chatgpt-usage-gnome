#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
uuid='chatgpt-usage@athar.local'
if [[ "$(id -u)" == "0" ]]; then
    echo "Run as your normal desktop user, not root." >&2
    exit 1
fi
args=()
if [[ $# -eq 1 && "$1" == "--force" ]]; then
    args+=(--force)
elif [[ $# -ne 0 ]]; then
    echo "Usage: ./install.sh [--force]" >&2
    exit 2
fi
for exe in gnome-extensions python3; do
    command -v "$exe" >/dev/null || { echo "Missing dependency: $exe" >&2; exit 1; }
done
# A source install always builds the current checkout, not a stale ZIP.
bash build.sh
(cd dist && sha256sum -c SHA256SUMS)
gnome-extensions install "${args[@]}" "dist/$uuid.shell-extension.zip"
if gnome-extensions enable "$uuid"; then
    echo "ChatGPT Usage enabled. If updating on Wayland, log out and back in to reload."
else
    echo "Installed. Log out and back in, then run:"
    echo "gnome-extensions enable $uuid"
fi
