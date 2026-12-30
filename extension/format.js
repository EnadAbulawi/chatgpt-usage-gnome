// Pure presentation helpers, shared with the unit tests.
export function exactCount(value) {
    return Number.isSafeInteger(value) && value >= 0
        ? new Intl.NumberFormat('en-US').format(value) : '—';
}

export function compactCount(value) {
    if (!Number.isSafeInteger(value) || value < 0)
        return '—';
    if (value < 1000)
        return exactCount(value);
    return new Intl.NumberFormat('en-US', {
        notation: 'compact', maximumFractionDigits: 1,
    }).format(value);
}

export function quotaPercent(used, remaining) {
    return remaining ? 100 - used : used;
}

export function quotaColor(used) {
    if (used >= 90)
        return [0.89, 0.32, 0.32];
    if (used >= 80)
        return [0.87, 0.59, 0.19];
    return [0.22, 0.67, 0.47];
}

export function resetDetails(reset, now = Math.floor(Date.now() / 1000)) {
    if (!reset)
        return {relative: 'Reset unavailable', date: ''};
    const seconds = reset - now;
    const minutes = Math.ceil(Math.max(0, seconds) / 60);
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor(minutes % 1440 / 60);
    const rest = minutes % 60;
    const relative = seconds <= 0 ? 'Reset due · awaiting server'
        : days ? `Resets in ${days}d ${hours}h`
        : hours ? `Resets in ${hours}h ${rest}m`
        : `Resets in ${rest}m`;
    const date = new Date(reset * 1000).toLocaleString([], {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
    return {relative, date};
}
