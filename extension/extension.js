import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {compactCount, exactCount, quotaPercent, quotaColor, resetDetails} from './format.js';

const ERRORS = {
    'codex-not-found': 'Codex not found. Set its executable in Preferences.',
    'invalid-path': 'Codex executable path is invalid.',
    'unsupported': 'Not supported by this Codex version.',
    'request-failed': 'Unavailable. Check Codex login and connection.',
    'timeout': 'Codex did not respond in time.',
    'server-exited': 'Codex app-server exited.',
    'server-failed': 'Could not start Codex app-server.',
    'invalid-response': 'Unexpected Codex response.',
    'helper-failed': 'Usage helper could not run.',
};
const explain = code => ERRORS[code] ?? 'Usage unavailable.';
const durationName = m => m === 300 ? '5-hour limit' : m === 10080 ? 'Weekly limit'
    : m === 1440 ? '24-hour limit' : m ? `${m} min limit` : 'Account limit';
const shortName = m => m === 300 ? '5h' : m === 10080 ? '7d' : m === 1440 ? '24h' : m ? `${m}m` : 'Limit';

function label(text, css = '') {
    return new St.Label({text, style_class: css, y_align: Clutter.ActorAlign.CENTER});
}

function column(css = '', expand = false) {
    return new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL,
        style_class: css, x_expand: expand});
}

function icon(name, css = 'cu-small-icon') {
    return new St.Icon({icon_name: name, style_class: css});
}

function message(text, css = 'cu-secondary') {
    const actor = label(text, css);
    actor.clutter_text.line_wrap = true;
    return actor;
}

function drawRing(area, fraction, used, light) {
    const [width, height] = area.get_surface_size();
    const cr = area.get_context();
    try {
        const stroke = Math.max(3, Math.min(width, height) * 0.10);
        const radius = Math.max(0, (Math.min(width, height) - stroke) / 2 - 2);
        if (!radius)
            return;
        const cx = width / 2;
        const cy = height / 2;
        cr.setLineWidth(stroke);
        cr.setLineCap(Cairo.LineCap.ROUND);
        cr.setSourceRGBA(...(light ? [0.15, 0.18, 0.20, 0.13] : [1, 1, 1, 0.12]));
        cr.arc(cx, cy, radius, 0, 2 * Math.PI);
        cr.stroke();
        if (fraction > 0) {
            cr.setSourceRGB(...quotaColor(used));
            cr.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * fraction);
            cr.stroke();
        }
    } finally {
        cr.$dispose();
    }
}

const UsageIndicator = GObject.registerClass(
class UsageIndicator extends PanelMenu.Button {
    _init(extension) {
        super._init(0.0, 'ChatGPT Usage');
        this.extension = extension;
        this.settings = extension.getSettings();
        this.dead = false;
        this.process = null;
        this.refreshPending = false;
        this.timer = 0;
        this.ticker = 0;
        this.data = null;
        this.warned = new Map();
        this.rings = [];
        this.animation = 0;
        this.previousFractions = new Map();
        this.light = false;

        const panel = new St.BoxLayout({style_class: 'panel-status-menu-box cu-panel-layout'});
        const gauge = Gio.FileIcon.new(Gio.File.new_for_path(
            GLib.build_filenamev([extension.path, 'icons', 'usage-symbolic.svg'])));
        panel.add_child(new St.Icon({gicon: gauge, style_class: 'system-status-icon cu-gauge'}));
        this.panelLabel = label('…', 'cu-panel');
        panel.add_child(this.panelLabel);
        this.add_child(panel);

        // A native container (not an insensitive PopupBaseMenuItem). This keeps
        // the dashboard readable and its icon buttons focusable in Shell.
        this.body = column('cu-body', true);
        this.menu.box.add_child(this.body);

        this.themeSignal = this.menu.box.connect('style-changed', () => this.syncTheme());

        this.settingsSignal = this.settings.connect('changed', (_settings, key) => {
            if (key === 'refresh-seconds')
                this.schedule();
            else if (key === 'codex-path') {
                this.data = null;
                this.warned.clear();
                if (this.process) {
                    this.refreshPending = true;
                    this.cancel();
                    this.render();
                } else {
                    this.refresh();
                }
            } else {
                this.render();
            }
        });
        this.schedule();
        this.ticker = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 30, () => {
            if (this.menu.isOpen)
                this.updateResets();
            return GLib.SOURCE_CONTINUE;
        });
        this.menu.connect('open-state-changed', (_menu, open) => {
            if (open) {
                this.syncTheme();
                this.updateResets();
            }
        });
        this.render();
        this.refresh();
    }

    schedule() {
        if (this.timer)
            GLib.source_remove(this.timer);
        this.timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT,
            this.settings.get_int('refresh-seconds'), () => {
                this.refresh();
                return GLib.SOURCE_CONTINUE;
            });
    }

    cancel() {
        if (this.process) {
            // Let the helper clean up its app-server before starting another.
            try { this.process.send_signal(15); } catch (_) {}
        }
    }

    refresh() {
        if (this.dead || this.process)
            return;
        const argv = ['/usr/bin/python3', GLib.build_filenamev([this.extension.path, 'usage.py']),
            this.settings.get_string('codex-path')];
        let child;
        try {
            child = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        } catch (_) {
            this.data = {error: 'helper-failed'};
            this.render();
            return;
        }
        this.process = child;
        this.render();
        child.communicate_utf8_async(null, null, (proc, result) => {
            if (this.dead || this.process !== proc) {
                try { proc.communicate_utf8_finish(result); } catch (_) {}
                return;
            }
            this.process = null;
            if (this.refreshPending) {
                this.refreshPending = false;
                try { proc.communicate_utf8_finish(result); } catch (_) {}
                this.refresh();
                return;
            }
            try {
                const [ok, stdout] = proc.communicate_utf8_finish(result);
                if (!ok || !proc.get_successful())
                    throw new Error('helper failed');
                this.data = JSON.parse(stdout);
                if (!this.data || typeof this.data !== 'object')
                    throw new Error('invalid response');
                this.checkWarnings();
            } catch (_) {
                this.data = {error: 'helper-failed'};
            }
            this.render();
        });
    }

    checkWarnings() {
        if (!this.settings.get_boolean('notifications'))
            return;
        const windows = this.data?.limits?.windows ?? [];
        for (const w of windows) {
            // Skip expired snapshots; never infer reset or restored access.
            if (w.reset && w.reset <= Date.now() / 1000)
                continue;
            const tier = w.used >= 100 ? 100 : w.used >= 90 ? 90 : w.used >= 80 ? 80 : 0;
            const key = w.minutes ?? 'unknown';
            const past = this.warned.get(key);
            const previous = past && past.reset === w.reset ? past.tier : 0;
            if (tier > previous) {
                Main.notify('ChatGPT Usage', `${durationName(w.minutes)}: ${w.used}% used.`);
                this.warned.set(key, {reset: w.reset, tier});
            } else if (!past || past.reset !== w.reset || tier === 0) {
                this.warned.set(key, {reset: w.reset, tier});
            }
        }
    }

    syncTheme() {
        if (this.dead || !this.menu.box.get_stage())
            return;
        const color = this.menu.box.get_theme_node().get_foreground_color();
        const light = (color.red * 0.2126 + color.green * 0.7152 + color.blue * 0.0722) < 128;
        this.light = light;
        if (light)
            this.body.add_style_class_name('cu-light');
        else
            this.body.remove_style_class_name('cu-light');
        for (const ring of this.rings)
            ring.actor.queue_repaint();
    }

    action(iconName, name, callback, enabled = true) {
        const button = new St.Button({
            style_class: 'cu-icon-button',
            child: icon(iconName, 'cu-action-icon'),
            reactive: enabled, can_focus: enabled, track_hover: enabled,
            accessible_name: name,
        });
        button.connect('clicked', callback);
        return button;
    }

    addHeader(data) {
        const header = new St.BoxLayout({style_class: 'cu-header'});
        const text = column('cu-heading', true);
        text.add_child(label('ChatGPT Usage', 'cu-title'));
        const plan = data?.limits?.plan;
        const planText = plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : 'Codex account';
        text.add_child(label(plan ? `${planText} subscription` : planText, 'cu-secondary'));
        header.add_child(text);
        header.add_child(this.action('view-refresh-symbolic', 'Refresh now',
            () => this.refresh(), !this.process));
        header.add_child(this.action('emblem-system-symbolic', 'Preferences', () => {
            this.menu.close();
            this.extension.openPreferences();
        }));
        this.body.add_child(header);
    }

    updateResets() {
        for (const row of this.resetLabels ?? []) {
            const details = resetDetails(row.reset);
            row.relative.text = details.relative;
            row.date.text = details.date;
            row.date.visible = Boolean(details.date);
        }
    }

    stopAnimation() {
        if (this.animation) {
            GLib.source_remove(this.animation);
            this.animation = 0;
        }
    }

    animateRings() {
        // Honor Shell's accessibility settings, including the new GNOME 51 flag.
        let animate = this.menu.isOpen;
        try {
            const settings = St.Settings.get();
            if (settings.enable_animations === false ||
                (St.ReducedMotion && settings.reducedMotion === St.ReducedMotion.REDUCE))
                animate = false;
        } catch (_) {}
        if (!animate || !this.rings.some(r => r.from !== r.to)) {
            for (const r of this.rings) {
                r.value = r.to;
                r.actor.queue_repaint();
            }
            return;
        }
        const started = GLib.get_monotonic_time();
        this.animation = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 16, () => {
            const progress = Math.min(1, (GLib.get_monotonic_time() - started) / 220000);
            const eased = 1 - (1 - progress) ** 3;
            for (const r of this.rings) {
                r.value = r.from + (r.to - r.from) * eased;
                r.actor.queue_repaint();
            }
            if (progress < 1)
                return GLib.SOURCE_CONTINUE;
            this.animation = 0;
            return GLib.SOURCE_REMOVE;
        });
    }

    addWindow(window, index) {
        const group = column('cu-card');
        const remaining = this.settings.get_boolean('show-remaining');
        const percentage = quotaPercent(window.used, remaining);
        const summary = new St.BoxLayout({style_class: 'cu-summary'});
        const left = column('cu-window-info', true);
        left.add_child(label(durationName(window.minutes), 'cu-secondary'));
        const valueRow = new St.BoxLayout({style_class: 'cu-value-row'});
        valueRow.add_child(label(`${percentage}%`, 'cu-quota-value'));
        valueRow.add_child(label(remaining ? 'remaining' : 'used', 'cu-secondary'));
        left.add_child(valueRow);
        summary.add_child(left);

        const ring = new St.DrawingArea({style_class: 'cu-ring',
            y_align: Clutter.ActorAlign.CENTER});
        const key = `${window.minutes ?? 'unknown'}:${index}`;
        const target = percentage / 100;
        const r = {actor: ring, from: this.previousFractions.get(key) ?? target,
            to: target, used: window.used, value: target};
        this.previousFractions.set(key, target);
        this.rings.push(r);
        ring.connect('repaint', a => drawRing(a, r.value, r.used, this.light));
        summary.add_child(ring);
        group.add_child(summary);
        const meta = new St.BoxLayout({style_class: 'cu-meta'});
        meta.add_child(icon('alarm-symbolic'));
        const details = resetDetails(window.reset);
        const relative = label(details.relative, 'cu-meta-text');
        relative.x_expand = true;
        meta.add_child(relative);
        meta.add_child(label(remaining ? `${window.used}% used` : `${100 - window.used}% left`, 'cu-secondary'));
        group.add_child(meta);
        const date = label(details.date, 'cu-date');
        date.visible = Boolean(details.date);
        group.add_child(date);
        this.resetLabels.push({relative, date, reset: window.reset});
        this.body.add_child(group);
    }

    addActivity(data) {
        const activity = data.activity;
        this.body.add_child(label('Token activity', 'cu-section'));
        const row = new St.BoxLayout({style_class: 'cu-stat-row'});
        const stats = [['Today', activity?.today], ['Last 7 days', activity?.sevenDays]];
        for (const [heading, value] of stats) {
            const stat = column('cu-stat cu-card', true);
            stat.add_child(label(heading, 'cu-secondary'));
            stat.add_child(label(compactCount(value), 'cu-stat-value'));
            // Keep the unrounded value available for accessibility and exact reading.
            stat.add_child(label(exactCount(value), 'cu-date'));
            row.add_child(stat);
        }
        this.body.add_child(row);
        const coverage = activity && activity.daysAvailable < 7
            ? `UTC · ${activity.daysAvailable}/7 reported days` : 'UTC · Tokens';
        this.body.add_child(label(coverage, 'cu-date'));
        if (data.activityError)
            this.body.add_child(message(explain(data.activityError)));
    }

    addFooter(data) {
        const footer = new St.BoxLayout({style_class: 'cu-footer'});
        const status = this.process ? 'Refreshing…'
            : data?.error || data?.limitsError || data?.activityError ? 'Some data unavailable'
            : data?.fetchedAt ? `Synced ${new Date(data.fetchedAt * 1000).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`
            : 'Connecting…';
        footer.add_child(icon(this.process ? 'view-refresh-symbolic' :
            status === 'Some data unavailable' ? 'dialog-warning-symbolic' :
            'emblem-ok-symbolic'));
        const caption = label(status, 'cu-secondary');
        caption.x_expand = true;
        footer.add_child(caption);
        footer.add_child(this.action('web-browser-symbolic', 'Open ChatGPT', () => {
            this.menu.close();
            try {
                Gio.AppInfo.launch_default_for_uri('https://chatgpt.com/', null);
            } catch (_) {
                Main.notify('ChatGPT Usage', 'Could not open ChatGPT.');
            }
        }));
        this.body.add_child(footer);
    }

    render() {
        this.stopAnimation();
        this.body.destroy_all_children();
        this.resetLabels = [];
        this.rings = [];
        const data = this.data;
        const windows = data?.limits?.windows ?? [];
        const ringKeys = new Set(windows.map((w, i) => `${w.minutes ?? 'unknown'}:${i}`));
        for (const key of this.previousFractions.keys())
            if (!ringKeys.has(key))
                this.previousFractions.delete(key);
        const remaining = this.settings.get_boolean('show-remaining');
        this.panelLabel.text = windows.length
            ? windows.map(w => `${shortName(w.minutes)} ${quotaPercent(w.used, remaining)}%`).join(' · ')
            : this.process ? '…' : '—';
        this.addHeader(data);
        if (!data) {
            const empty = column('cu-card');
            empty.add_child(message('Connecting to Codex…'));
            this.body.add_child(empty);
        } else if (data.error) {
            const error = column('cu-card');
            error.add_child(label('Connection unavailable', 'cu-section'));
            error.add_child(message(explain(data.error)));
            this.body.add_child(error);
        } else {
            if (windows.length)
                windows.forEach((w, i) => this.addWindow(w, i));
            else {
                const empty = column('cu-card');
                empty.add_child(message(data.limitsError ? explain(data.limitsError) : 'No rolling limits returned.'));
                this.body.add_child(empty);
            }
            this.addActivity(data);
        }
        this.addFooter(data);
        this.syncTheme();
        this.animateRings();
    }

    destroy() {
        this.dead = true;
        this.stopAnimation();
        this.menu.box.disconnect(this.themeSignal);
        this.cancel();
        if (this.timer)
            GLib.source_remove(this.timer);
        if (this.ticker)
            GLib.source_remove(this.ticker);
        this.settings.disconnect(this.settingsSignal);
        super.destroy();
    }
});

export default class ChatGPTUsage extends Extension {
    enable() {
        this.indicator = new UsageIndicator(this);
        Main.panel.addToStatusArea(this.uuid, this.indicator, 0, 'right');
    }

    disable() {
        this.indicator?.destroy();
        this.indicator = null;
    }
}
