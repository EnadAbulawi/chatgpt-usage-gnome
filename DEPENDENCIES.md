# Dependencies and licensing

This repository does not currently specify a license for its own code or artwork. A project license must be selected by the rights holder; do not infer it from the dependencies.

The ZIP contains only the project's GJS, Python, CSS, metadata, icon and GSettings schema. It does not bundle a Codex binary, Python interpreter, GNOME library, Node.js, build utility or third-party package. The preview is not included in the ZIP.

| Dependency | Role | Upstream licensing |
| --- | --- | --- |
| [Codex CLI](https://github.com/openai/codex/blob/main/LICENSE) | External app-server process | Apache-2.0 |
| [GNOME Shell](https://gitlab.gnome.org/GNOME/gnome-shell) / [GJS](https://gitlab.gnome.org/GNOME/gjs) | Shell runtime | GPL-family / multiple upstream notices; consult the installed versions |
| [Python](https://docs.python.org/3/license.html) | Standard-library helper | Python Software Foundation license and incorporated notices |
| GLib, zip/unzip, GNU coreutils, Bash, Node.js | System build/check utilities | Their respective distribution licenses; not bundled |

This is a dependency inventory, not a legal compatibility determination or a full transitive audit. Distribution of GNOME Shell extensions may have additional licensing requirements; confirm these and the project's rights before choosing a license or submitting to an extension store.
