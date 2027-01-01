"""Validate the exact distribution layout, not a cached ZIP."""
import json
import sys
import zipfile

expected = {
    'metadata.json', 'extension.js', 'prefs.js', 'stylesheet.css',
    'format.js', 'usage.py', 'icons/usage-symbolic.svg',
    'schemas/org.gnome.shell.extensions.chatgpt-usage.gschema.xml',
    'schemas/gschemas.compiled',
}
with zipfile.ZipFile(sys.argv[1]) as archive:
    names = [item.filename for item in archive.infolist() if not item.is_dir()]
    assert len(names) == len(expected) and set(names) == expected, names
    assert archive.testzip() is None
    metadata = json.loads(archive.read('metadata.json'))
    assert metadata['uuid'] == 'chatgpt-usage@athar.local'
    assert metadata['settings-schema'] == 'org.gnome.shell.extensions.chatgpt-usage'
print('Package layout and identity verified.')
