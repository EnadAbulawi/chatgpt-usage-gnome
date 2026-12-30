import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class UsagePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({title: 'Usage', icon_name: 'utilities-system-monitor-symbolic'});
        const display = new Adw.PreferencesGroup({title: 'Display and updates'});
        page.add(display);
        const interval = new Adw.SpinRow({
            title: 'Refresh interval', subtitle: 'Seconds between account reads (60–900)',
            adjustment: new Gtk.Adjustment({lower: 60, upper: 900, step_increment: 30, page_increment: 60}),
        });
        interval.value = settings.get_int('refresh-seconds');
        interval.connect('notify::value', () => settings.set_int('refresh-seconds', Math.round(interval.value)));
        display.add(interval);
        const remaining = new Adw.SwitchRow({title: 'Show remaining quota', subtitle: 'Otherwise show used percentage in the panel'});
        settings.bind('show-remaining', remaining, 'active', Gio.SettingsBindFlags.DEFAULT);
        display.add(remaining);
        const notifications = new Adw.SwitchRow({title: 'Quota notifications', subtitle: 'Notify at 80%, 90% and 100% used'});
        settings.bind('notifications', notifications, 'active', Gio.SettingsBindFlags.DEFAULT);
        display.add(notifications);
        const connection = new Adw.PreferencesGroup({title: 'Codex connection', description: 'Uses your existing Codex CLI login. No token or password is stored by this extension.'});
        page.add(connection);
        const executable = new Adw.EntryRow({title: 'Codex executable path', show_apply_button: true});
        executable.set_text(settings.get_string('codex-path'));
        executable.connect('apply', () => settings.set_string('codex-path', executable.get_text().trim()));
        connection.add(executable);
        connection.add(new Adw.ActionRow({title: 'Automatic detection', subtitle: 'Leave the executable path empty to search standard locations.'}));
        window.add(page);
    }
}
