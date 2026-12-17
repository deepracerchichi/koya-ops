const DASH = '—';
export function num(n, maxDecimals = 2) {
    if (n === null || n === undefined || Number.isNaN(n))
        return DASH;
    return n.toLocaleString('en-GB', { maximumFractionDigits: maxDecimals });
}
export function pct(fraction, decimals = 0) {
    if (fraction === null || fraction === undefined || Number.isNaN(fraction))
        return DASH;
    return `${(fraction * 100).toLocaleString('en-GB', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    })}%`;
}
export function days(n) {
    if (n === null || n === undefined || Number.isNaN(n))
        return DASH;
    return `${num(n, 2)} days`;
}
export function signed(n) {
    if (n === null || n === undefined || Number.isNaN(n))
        return DASH;
    const s = num(Math.abs(n), 2);
    return n > 0 ? `+${s}` : n < 0 ? `−${s}` : s;
}
// 'YYYY-MM-DD' parsed as UTC so the shown day never shifts with the viewer's time zone.
export function fmtDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d)
        return iso;
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    });
}
export function fmtRange(start, end) {
    return `${fmtDate(start)} to ${fmtDate(end)}`;
}
export function fmtDateTime(iso) {
    const t = new Date(iso);
    if (Number.isNaN(t.getTime()))
        return iso;
    return t.toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}
export function periodKey(r) {
    return `${r.period_label}|${r.period_start}|${r.period_end}`;
}
const PRESET_ORDER = ['Last 30 days', 'Last 90 days', 'Year to date'];
// Latest run for each distinct period, presets first, then anything else newest first.
export function latestPerPeriod(runs) {
    const seen = new Map();
    for (const r of runs) {
        const k = periodKey(r);
        const prev = seen.get(k);
        if (!prev || r.created_at > prev.created_at)
            seen.set(k, r);
    }
    const all = [...seen.values()];
    const rank = (r) => {
        const i = PRESET_ORDER.indexOf(r.period_label);
        return i === -1 ? PRESET_ORDER.length : i;
    };
    return all.sort((a, b) => rank(a) - rank(b) || b.created_at.localeCompare(a.created_at));
}
// "LEAD-BAD-DATE: invalid date ..." -> { id: 'LEAD-BAD-DATE', text: 'invalid date ...' }
export function splitNote(note) {
    const m = note.match(/^([A-Z]+(?:-[A-Z0-9]+)+):\s*(.*)$/s);
    return m ? { id: m[1], text: m[2] } : { id: null, text: note };
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const toDept = (raw) => {
    const k = raw.toLowerCase();
    if (k === 'sales')
        return 'Sales';
    if (k === 'delivery')
        return 'Delivery';
    if (k.startsWith('people'))
        return 'People';
    return null;
};
export function splitSummary(text) {
    const bits = text.split(/\b(Sales|Delivery|People Ops|People operations|People):\s*/);
    const parts = [];
    for (let i = 1; i < bits.length; i += 2) {
        const dept = toDept(bits[i]);
        const body = (bits[i + 1] ?? '').trim();
        if (dept && body)
            parts.push({ dept, text: cap(body) });
    }
    return parts.length >= 2 ? { intro: bits[0].trim(), parts } : null;
}
export function tagItem(item) {
    const m = item.match(/^\s*(Sales|Delivery|People Ops|People operations|People):\s*([\s\S]*)$/);
    const dept = m ? toDept(m[1]) : null;
    return dept && m ? { dept, text: cap(m[2]) } : { dept: null, text: item };
}
