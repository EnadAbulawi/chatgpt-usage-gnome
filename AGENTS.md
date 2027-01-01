# GNOME extension conventions

- Preserve UUID `chatgpt-usage@athar.local`, GSettings schema ID and existing keys unless a migration is explicitly approved.
- Use GJS ES modules and the Python standard library. Only read-only Codex app-server requests; do not log raw RPCs, credentials or account data. Bound subprocess I/O, polling and cleanup.
- Run the README development commands: Python tests, Node formatting tests and GJS syntax checks, Bash syntax, fresh package build, ZIP layout and SHA-256 verification.
- Keep `dist/`, compiled schemas, ZIPs and checksum manifests out of Git. Source installs rebuild; CI builds and verifies fresh artifacts. Publish downloadable ZIP and basename-only SHA256SUMS together on GitHub Releases, only with approval.
- Test enable/disable, preferences, refresh, notifications, theme, logout/login and updates in real GNOME/Wayland before claiming runtime compatibility. Distinguish declared support from observed tests.
- Preserve prior public releases and do not change project licensing without the maintainer's approval.
