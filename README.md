# ChatGPT Usage for GNOME

See your Codex account limits in the GNOME top bar without opening ChatGPT or a terminal. The menu shows remaining quota, reset times and reported token activity. It refreshes automatically (60 seconds by default) and can notify you at 80%, 90% and 100% used.

[العربية](README.ar.md) · [Releases](https://github.com/EnadAbulawi/chatgpt-usage-gnome/releases)

![Dashboard mockup with example data](docs/preview.png)

*Mockup, not a live screenshot.*

## Requirements

- GNOME Shell 48–51 (declared compatibility).
- Python 3 at `/usr/bin/python3`; no pip dependencies.
- [Codex CLI](https://developers.openai.com/codex/cli/) with a ChatGPT login and internet access.

The initial version was tried on Fedora with GNOME 51.2 and Wayland. The updated code has automated tests, but has not been tested in a graphical GNOME session. Other distributions, GNOME versions and X11 remain untested. This is not an extension for KDE or other desktops.

## Install

Download the ZIP and **SHA256SUMS** for the same version from [GitHub Releases](https://github.com/EnadAbulawi/chatgpt-usage-gnome/releases). In the folder containing both files:

```sh
sha256sum -c SHA256SUMS
gnome-extensions install chatgpt-usage@athar.local.shell-extension.zip
```

Stop if verification fails. The historical v1.1.0 release manifest uses a `dist/` prefix; for that release only, place the ZIP in a directory named `dist` next to SHA256SUMS and run the check from its parent, then install from `dist/`. New builds use the ZIP filename alone. A checksum detects corruption; it is not a signature.

On Wayland, log out and back in, then enable the extension:

```sh
gnome-extensions enable chatgpt-usage@athar.local
```

For updates, use `gnome-extensions install --force` with the verified new ZIP, then log out and back in. The extension keeps its UUID and GSettings preferences.

### Build from source

On Fedora, install the build tools if needed:

```sh
sudo dnf install glib2 zip unzip
git clone https://github.com/EnadAbulawi/chatgpt-usage-gnome.git
cd chatgpt-usage-gnome
bash install.sh
```

The script builds the current source and validates the checksum before installing. Use `bash install.sh --force` to update. Do not run the script as root.

## Usage and troubleshooting

Run `codex login status` to check the CLI account. If needed, run `codex login`. Open settings with:

```sh
gnome-extensions prefs chatgpt-usage@athar.local
```

If GNOME cannot find Codex, set the absolute path to your trusted Codex executable in Preferences. If the extension is missing, check `gnome-extensions info chatgpt-usage@athar.local` after logging back in. Report your distribution, Shell version, session type and Codex version in [Issues](https://github.com/EnadAbulawi/chatgpt-usage-gnome/issues). Redact private usage data and credentials.

To remove it:

```sh
gnome-extensions disable chatgpt-usage@athar.local
gnome-extensions uninstall chatgpt-usage@athar.local
```

Your Codex installation and login are left intact.

## Data and privacy

The helper launches `codex app-server` and reads account quota and usage through its local JSON-RPC connection. It does not read authentication files, store usage history, send prompts or directly make network requests. Codex itself handles authentication and network access using its existing configuration. Only Codex's reported aggregate values are displayed; notifications can show quota percentages on your desktop.

Daily and seven-day token totals are based on the returned date buckets, interpreted as UTC. Missing days are marked as incomplete. Quota percentages are separate from token counts and do not guarantee access. Some plans or CLI versions may not return usage history or all quota windows.

## Development

```sh
python3 -m unittest discover -s tests -v
node tests/test-format.mjs
for file in extension/*.js; do node --input-type=module --check < "$file"; done
for file in build.sh install.sh uninstall.sh; do bash -n "$file" || exit 1; done
bash build.sh
(cd dist && sha256sum -c SHA256SUMS)
python3 tests/check-package.py dist/*.shell-extension.zip
```

CI builds and checks fresh packages. Generated files stay out of Git. GitHub Releases is the download location for published versions.

## Project and license

Maintained by [Enad Abulawi](https://github.com/EnadAbulawi), with AI-assisted implementation and documentation. It is an independent project, not an official OpenAI or GNOME product.

The repository currently has no explicit project license. Public visibility does not grant a general license to redistribute or modify the code. The maintainer has yet to select a license. Runtime dependencies are installed separately; see [dependency notes](DEPENDENCIES.md).
