# ChatGPT Usage for GNOME

A lightweight, read-only GNOME Shell extension for monitoring your ChatGPT/Codex account quota and token activity directly from the top bar.

[العربية](README.ar.md) · [Download extension](https://github.com/EnadAbulawi/chatgpt-usage-gnome/raw/main/dist/chatgpt-usage%40athar.local.shell-extension.zip)

![Illustrative dashboard preview with synthetic usage values; not a live account screenshot](docs/preview.png)

*Illustrative preview using fictional usage data. The native GNOME presentation can vary with your Shell theme.*

## Features

- Remaining or used percentages in the GNOME top bar.
- Quota windows and reset countdowns, based on the durations reported by Codex (including five-hour and weekly limits when available).
- Native circular progress indicators, compact token counts, and full numbers.
- Token activity for today and the last seven calendar days (UTC). Missing daily data is marked as incomplete rather than interpreted as zero.
- Automatic refresh (60 seconds by default, configurable between 60 and 900 seconds).
- Optional alerts at 80%, 90%, and 100% used.
- Native preferences, high-contrast cards, and light/dark theme handling.
- Read-only, local integration with the official `codex app-server` protocol. No third-party API key or cloud service required.

## Compatibility

| Platform / desktop | Status |
| --- | --- |
| Fedora, GNOME Shell 51.2, Wayland | v1.0 tested by the developer; v1.1 targets this environment, graphical verification pending |
| GNOME Shell 48, 49, 50, 51 | Declared compatibility; other versions have not been runtime-tested |
| Ubuntu, Debian, Arch Linux, openSUSE with compatible GNOME Shell | Expected to work if all requirements are present; not tested |
| X11 GNOME sessions | No Wayland-specific dependencies; not tested |
| KDE Plasma, Cinnamon, XFCE, COSMIC, Windows, macOS | Not supported by this GNOME Shell extension |

Check your Shell version and session:

```bash
gnome-shell --version
echo "$XDG_SESSION_TYPE"
```

## Requirements

- GNOME Shell 48–51, including its normal GJS, St, Clutter, Cairo, GTK4 and libadwaita runtime.
- Python 3 (the helper uses only the standard library; no pip packages).
- A current [Codex CLI](https://developers.openai.com/codex/cli/) with the account quota RPCs. An account signed in using ChatGPT is recommended and required for the intended ChatGPT account experience.
- Internet access to the Codex service.
- The `gnome-extensions` command (normally included with GNOME Shell). No root privileges are needed to install the extension.

On Fedora GNOME, Python and the GNOME runtime normally come installed. If Python 3 is missing:

```bash
sudo dnf install python3
```

Install or update the Codex CLI using the [official instructions](https://developers.openai.com/codex/cli/), then verify your account:

```bash
codex --version
codex login status
# If needed:
codex login
```

If you use an API-key-only login, token history or quota may not be available. Not all plans return all quota windows or daily buckets.

## Installation

### Install the prebuilt package

Download [the extension ZIP](https://github.com/EnadAbulawi/chatgpt-usage-gnome/raw/main/dist/chatgpt-usage%40athar.local.shell-extension.zip) from this repository.

```bash
cd ~/Downloads
gnome-extensions install chatgpt-usage@athar.local.shell-extension.zip
```

On Wayland, **log out and log back in** so GNOME discovers or reloads the extension. Then enable it:

```bash
gnome-extensions enable chatgpt-usage@athar.local
gnome-extensions prefs chatgpt-usage@athar.local
```

### Clone or build from source

```bash
git clone https://github.com/EnadAbulawi/chatgpt-usage-gnome.git
cd chatgpt-usage-gnome
bash install.sh
```

The install script uses the included prebuilt ZIP when no local build exists. To rebuild on Fedora, install the build utilities if needed:

```bash
sudo dnf install glib2 zip unzip
bash build.sh
bash install.sh --force
```

Node.js is optional and used only to run presentation unit tests.

## Updating

Download the new ZIP, then:

```bash
gnome-extensions disable chatgpt-usage@athar.local
gnome-extensions install --force chatgpt-usage@athar.local.shell-extension.zip
```

Log out and back in, then run:

```bash
gnome-extensions enable chatgpt-usage@athar.local
```

The UUID and local preferences are preserved. You do not need to sign out of Codex.

## Uninstalling

```bash
gnome-extensions disable chatgpt-usage@athar.local
gnome-extensions uninstall chatgpt-usage@athar.local
```

This does not remove Codex or its account data.

## Troubleshooting

If the indicator is missing:

```bash
gnome-extensions info chatgpt-usage@athar.local
```

If usage cannot be loaded, verify that the CLI can run and that you are signed in:

```bash
command -v codex
codex login status
python3 ~/.local/share/gnome-shell/extensions/chatgpt-usage@athar.local/usage.py
```

If Codex was installed using a version manager and is not available to GNOME Shell, set its absolute executable path in Preferences. Ensure that any required runtime is available to the GNOME session. To diagnose Shell errors:

```bash
journalctl --user -b -o cat | grep -Ei 'chatgpt-usage|gnome-shell'
```

Do not share credentials, account tokens, or private usage information when reporting bugs.

## Privacy and implementation

The Python helper talks to the official Codex app-server over local stdin/stdout. It performs the initialization handshake and read-only `account/rateLimits/read` and `account/usage/read` requests. The extension does not directly read authentication files or browser cookies, start model conversations, consume reset credits, or persist usage data to disk. The Codex CLI manages its own sign-in and network configuration. Local extension preferences are stored in GSettings.

Quota percentages are not token counts, costs, or a guarantee of access. Reported token activity is limited to the data supplied by Codex; it may not cover every ChatGPT action.

## Development

```bash
python3 -m unittest discover -s tests -v
node tests/test-format.mjs
node --input-type=module --check < extension/extension.js
node --input-type=module --check < extension/prefs.js
bash build.sh
```

The tests cover protocol handling, missing usage fields, compact formatting, quota display and reset calculations. A graphical GNOME session is still needed for runtime UI testing.

Report issues via GitHub Issues, including your GNOME Shell version, distribution, session type, and Codex CLI version.

## Credits

Developed by [Enad Abulawi](https://github.com/EnadAbulawi). An independent community project, not an official OpenAI or GNOME product.

- [Codex app-server documentation](https://learn.chatgpt.com/docs/app-server)
- [GNOME Shell extension development](https://gjs.guide/extensions/)

## Package integrity

The SHA-256 digest of the distributed extension is listed in [SHA256SUMS](SHA256SUMS). From the repository root:

```bash
sha256sum -c SHA256SUMS
```
