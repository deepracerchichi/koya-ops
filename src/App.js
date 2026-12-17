import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { configured, fetchRuns } from './supabase';
import { fmtDate, fmtDateTime, fmtRange } from './format';
import { DeliveryPage, Overview, PeoplePage, QualityPage, SalesPage } from './pages';
import { ExplainContext, Icon, useMedia, useStored, useTheme } from './ui';
import { PrintReport } from './PrintReport';
// Source data and project statuses are anchored to this reference date.
const REFERENCE_DATE = '2026-06-30';
// The source data runs from the start of 2025 to the reference date.
const DATA_MIN = '2025-01-01';
const DATA_MAX = REFERENCE_DATE;
const PRESETS = [
    { label: 'Last 30 days', start: '2026-05-31', end: '2026-06-30' },
    { label: 'Last 90 days', start: '2026-04-01', end: '2026-06-30' },
    { label: 'Year to date', start: '2026-01-01', end: '2026-06-30' },
];
const PAGES = [
    { id: 'overview', label: 'Overview', short: 'Overview', icon: 'grid' },
    { id: 'sales', label: 'Sales', short: 'Sales', icon: 'trend' },
    { id: 'delivery', label: 'Project delivery', short: 'Delivery', icon: 'layers' },
    { id: 'people', label: 'People operations', short: 'People', icon: 'users' },
    { id: 'quality', label: 'Data quality', short: 'Quality', icon: 'shield' },
];
// Optional: lets the dashboard ask the n8n workflow to build a report for a range that has none yet.
const WEBHOOK = import.meta.env.VITE_N8N_WEBHOOK_URL;
const WEBHOOK_TOKEN = import.meta.env.VITE_N8N_WEBHOOK_TOKEN;
const sameRange = (a, b) => a.start === b.start && a.end === b.end;
const presetFor = (r) => PRESETS.find((p) => sameRange(p, r));
const rangeKey = (r) => `${r.start}_${r.end}`;
const hashOf = (page, r) => `#/${page}/${rangeKey(r)}`;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
// The address holds the page and the date range, so a link opens exactly what was on screen.
function parseHash() {
    const h = window.location.hash.slice(1);
    const m = h.match(/^\/(overview|sales|delivery|people|quality)\/(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/);
    if (m)
        return { page: m[1], range: { start: m[2], end: m[3] } };
    const legacy = h.match(/^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/);
    if (legacy)
        return { page: 'overview', range: { start: legacy[1], end: legacy[2] } };
    return { page: 'overview', range: { start: PRESETS[0].start, end: PRESETS[0].end } };
}
function validate(r) {
    if (!r.start || !r.end)
        return 'Choose both a start and an end date.';
    if (r.start > r.end)
        return 'The start date must be on or before the end date.';
    if (r.start < DATA_MIN || r.end > DATA_MAX)
        return `The source data covers ${fmtDate(DATA_MIN)} to ${fmtDate(DATA_MAX)}. Choose dates inside that range.`;
    return null;
}
export default function App() {
    const [load, setLoad] = useState({ status: 'loading' });
    const [route, setRoute] = useState(parseHash);
    const [open, setOpen] = useState(null);
    const [gen, setGen] = useState({ status: 'idle' });
    const [side, setSide] = useStored('ops-side', 'open');
    const [explain, setExplain] = useStored('ops-explain', 'off');
    const [theme, setTheme] = useTheme();
    const [printing, setPrinting] = useState(false);
    const mobile = useMedia('(max-width: 960px)');
    const alive = useRef(true);
    const view = route.range;
    const page = route.page;
    const collapsed = side === 'closed';
    const refresh = useCallback(async () => {
        const runs = await fetchRuns();
        if (alive.current)
            setLoad({ status: 'ready', runs });
        return runs;
    }, []);
    useEffect(() => {
        alive.current = true;
        if (!configured) {
            setLoad({
                status: 'error',
                message: 'The Supabase address and public key are not set. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see README).',
            });
        }
        else {
            refresh().catch((e) => alive.current && setLoad({ status: 'error', message: e.message }));
        }
        const onHash = () => setRoute(parseHash());
        window.addEventListener('hashchange', onHash);
        return () => {
            alive.current = false;
            window.removeEventListener('hashchange', onHash);
        };
    }, [refresh]);
    const runs = load.status === 'ready' ? load.runs : [];
    const run = useMemo(() => {
        const matches = runs.filter((r) => r.period_start === view.start && r.period_end === view.end);
        return matches.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    }, [runs, view]);
    const recent = useMemo(() => {
        const seen = new Map();
        for (const r of [...runs].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
            const rg = { start: r.period_start, end: r.period_end };
            if (!presetFor(rg) && !seen.has(rangeKey(rg)))
                seen.set(rangeKey(rg), rg);
        }
        return [...seen.values()].slice(0, 6);
    }, [runs]);
    const navigate = (p, r) => {
        window.location.hash = hashOf(p, r);
        setRoute({ page: p, range: r });
    };
    const choose = (r) => {
        navigate(page, r);
        setGen({ status: 'idle' });
        setOpen(null);
    };
    const go = (p) => {
        navigate(p, view);
        setOpen(null);
    };
    // Each tab is its own page, so start at the top when switching.
    useEffect(() => {
        window.scrollTo(0, 0);
        document.title = `${PAGES.find((p) => p.id === page)?.label ?? 'Report'}, Operations report`;
    }, [page]);
    useEffect(() => {
        if (!mobile)
            return;
        // a sheet opened on a phone should not survive a rotate to desktop width
        return () => setOpen(null);
    }, [mobile]);
    const generate = async (r) => {
        if (!WEBHOOK)
            return;
        const known = new Set(runs.filter((x) => x.period_start === r.start && x.period_end === r.end).map((x) => x.id));
        setGen({ status: 'running' });
        try {
            const u = new URL(WEBHOOK);
            u.searchParams.set('start', r.start);
            u.searchParams.set('end', r.end);
            u.searchParams.set('label', presetFor(r)?.label ?? 'Custom range');
            if (WEBHOOK_TOKEN)
                u.searchParams.set('token', WEBHOOK_TOKEN);
            // no-cors: the request is sent, and completion is detected by watching Supabase for the new report.
            await fetch(u.toString(), { mode: 'no-cors' });
        }
        catch {
            setGen({ status: 'failed', message: 'Could not reach the workflow. Check the webhook address.' });
            return;
        }
        const deadline = Date.now() + 150_000;
        while (alive.current && Date.now() < deadline) {
            await sleep(4000);
            try {
                const fresh = await refresh();
                if (fresh.some((x) => x.period_start === r.start && x.period_end === r.end && !known.has(x.id))) {
                    if (alive.current)
                        setGen({ status: 'idle' });
                    return;
                }
            }
            catch {
                /* keep polling */
            }
        }
        if (alive.current)
            setGen({
                status: 'failed',
                message: 'The report did not appear within 2.5 minutes. Check the workflow run in n8n, then reload.',
            });
    };
    const activePreset = presetFor(view);
    const noteTotal = run ? run.data_quality.sales.length + run.data_quality.delivery.length + run.data_quality.people_ops.length : 0;
    const pageLabel = PAGES.find((p) => p.id === page)?.label ?? '';
    useEffect(() => {
        if (!printing)
            return;
        document.documentElement.classList.add('printing');
        const done = () => setPrinting(false);
        window.addEventListener('afterprint', done);
        // Give the charts a moment to draw at print width before the dialog opens.
        const t = window.setTimeout(() => window.print(), 900);
        return () => {
            window.clearTimeout(t);
            window.removeEventListener('afterprint', done);
            document.documentElement.classList.remove('printing');
        };
    }, [printing]);
    const startPrint = () => {
        setOpen(null);
        setPrinting(true);
    };
    return (_jsxs(ExplainContext.Provider, { value: explain === 'on', children: [printing && run && _jsx(PrintReport, { run: run }), _jsxs("div", { className: `shell${collapsed && !mobile ? ' is-collapsed' : ''}`, children: [!mobile && (_jsxs("aside", { className: "side", "aria-label": "Report navigation", children: [_jsxs("div", { className: "side-brand", children: [_jsx("span", { className: "logo", "aria-hidden": "true", children: _jsx(Icon, { name: "chart", size: 20 }) }), _jsxs("div", { className: "side-title", children: [_jsx("p", { className: "side-name", children: "Operations report" }), _jsx("p", { className: "side-sub", children: "Koya Talent" })] }), _jsx("button", { type: "button", className: "icon-btn side-toggle", "aria-label": collapsed ? 'Expand sidebar' : 'Collapse sidebar', "aria-expanded": !collapsed, onClick: () => setSide(collapsed ? 'open' : 'closed'), children: _jsx(Icon, { name: collapsed ? 'right' : 'left', size: 18 }) })] }), _jsxs("nav", { className: "side-nav", "aria-label": "Pages", children: [_jsx("p", { className: "side-group", children: "Report" }), _jsx("ul", { children: PAGES.map((n) => (_jsx("li", { children: _jsxs("a", { className: "nav-item", href: hashOf(n.id, view), title: collapsed ? n.label : undefined, "aria-label": collapsed ? n.label : undefined, "aria-current": page === n.id ? 'page' : undefined, onClick: (e) => {
                                                    e.preventDefault();
                                                    go(n.id);
                                                }, children: [_jsx(Icon, { name: n.icon }), _jsx("span", { className: "nav-text", children: n.label }), n.id === 'quality' && run && noteTotal > 0 && _jsx("span", { className: "badge", children: noteTotal })] }) }, n.id))) })] }), _jsxs("div", { className: "side-foot", children: [_jsxs("div", { className: "run-card", children: [_jsx("p", { className: "run-title", children: "Showing" }), _jsx("p", { className: "run-period", children: run ? run.period_label : 'No report' }), _jsx("p", { className: "run-range", children: fmtRange(view.start, view.end) }), run && (_jsxs("dl", { className: "run-meta", children: [_jsxs("div", { children: [_jsx("dt", { children: "Report run" }), _jsx("dd", { children: fmtDateTime(run.created_at) })] }), _jsxs("div", { children: [_jsx("dt", { children: "Written by" }), _jsx("dd", { children: run.model ?? 'AI model' })] })] }))] }), _jsxs("p", { className: "side-note", children: ["Source data covers ", fmtDate(DATA_MIN), " to ", fmtDate(DATA_MAX), "."] })] })] })), _jsxs("div", { className: "content", children: [_jsx("header", { className: mobile ? 'mbar' : 'topbar', children: _jsxs("div", { className: "bar-row", children: [mobile ? (_jsx("h1", { className: "bar-title", children: PAGES.find((p) => p.id === page)?.short })) : (_jsxs("p", { className: "crumb", children: ["Report ", _jsx("span", { "aria-hidden": "true", children: "/" }), " ", _jsx("strong", { children: pageLabel })] })), _jsxs("div", { className: "bar-actions", children: [_jsx(PeriodMenu, { view: view, activeLabel: activePreset?.label, recent: recent, open: open === 'period', mobile: mobile, setOpen: (o) => setOpen(o ? 'period' : null), onChoose: choose }), !mobile && (_jsxs("button", { type: "button", className: "print-btn", disabled: !run || printing, onClick: startPrint, children: [_jsx(Icon, { name: "print", size: 16 }), "Print"] })), _jsx(SettingsMenu, { open: open === 'settings', mobile: mobile, setOpen: (o) => setOpen(o ? 'settings' : null), theme: theme, setTheme: setTheme, explain: explain === 'on', setExplain: (v) => setExplain(v ? 'on' : 'off'), canPrint: Boolean(run) && !printing, onPrint: startPrint })] })] }) }), _jsxs("main", { className: "main", children: [load.status === 'loading' && _jsx("p", { className: "status", children: "Loading reports\u2026" }), load.status === 'error' && (_jsxs("div", { className: "status card", role: "alert", children: [_jsx("h1", { children: "Reports could not be loaded" }), _jsx("p", { children: load.message }), _jsx("p", { className: "muted", children: "Check that the project URL and public key are correct, and that the read-only policy on report_runs is in place." })] })), load.status === 'ready' && run && (_jsxs(_Fragment, { children: [page === 'overview' && _jsx(Overview, { run: run, go: go }), page === 'sales' && _jsx(SalesPage, { run: run }), page === 'delivery' && _jsx(DeliveryPage, { run: run }), page === 'people' && _jsx(PeoplePage, { run: run }), page === 'quality' && _jsx(QualityPage, { run: run }), _jsx("footer", { className: "foot", children: _jsxs("p", { children: ["Figures are calculated in the workflow from the source data. The summary, risks and actions were written by ", run.model ?? 'an AI model', " from those figures. Report run ", fmtDateTime(run.created_at), "."] }) })] })), load.status === 'ready' && !run && (_jsx(Empty, { range: view, gen: gen, canGenerate: Boolean(WEBHOOK), onGenerate: () => generate(view) }))] })] }), mobile && (_jsx("nav", { className: "tabbar", "aria-label": "Pages", children: PAGES.map((n) => (_jsxs("button", { type: "button", "aria-current": page === n.id ? 'page' : undefined, onClick: () => go(n.id), children: [_jsx(Icon, { name: n.icon }), _jsx("span", { children: n.short })] }, n.id))) }))] })] }));
}
/** A dropdown on desktop, a bottom sheet on phones. */
function Popover({ open, onClose, mobile, title, align = 'left', trigger, children, }) {
    const ref = useRef(null);
    useEffect(() => {
        if (!open || mobile)
            return;
        const down = (e) => {
            if (ref.current && !ref.current.contains(e.target))
                onClose();
        };
        document.addEventListener('mousedown', down);
        return () => document.removeEventListener('mousedown', down);
    }, [open, mobile, onClose]);
    useEffect(() => {
        if (!open)
            return;
        const key = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [open, onClose]);
    useEffect(() => {
        if (!open || !mobile)
            return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, [open, mobile]);
    return (_jsxs("div", { className: "menu-wrap", ref: ref, children: [trigger, open && !mobile && (_jsx("div", { className: `pop pop-${align}`, role: "dialog", "aria-label": title, children: children })), open && mobile &&
                createPortal(_jsx("div", { className: "drawer-back", onMouseDown: onClose, children: _jsxs("div", { className: "drawer", role: "dialog", "aria-modal": "true", "aria-label": title, onMouseDown: (e) => e.stopPropagation(), children: [_jsx("span", { className: "drawer-grip", "aria-hidden": "true" }), _jsxs("div", { className: "drawer-head", children: [_jsx("h2", { children: title }), _jsx("button", { type: "button", className: "icon-btn", "aria-label": "Close", onClick: onClose, children: _jsx(Icon, { name: "x", size: 18 }) })] }), children] }) }), document.body)] }));
}
function PeriodMenu({ view, activeLabel, recent, open, mobile, setOpen, onChoose, }) {
    return (_jsxs(Popover, { open: open, onClose: () => setOpen(false), mobile: mobile, title: "Reporting period", trigger: _jsxs("button", { type: "button", className: "period-btn", "aria-haspopup": "dialog", "aria-expanded": open, onClick: () => setOpen(!open), children: [_jsx(Icon, { name: "calendar", size: 16 }), _jsxs("span", { className: "period-text", children: [_jsx("strong", { children: activeLabel ?? 'Custom range' }), _jsx("span", { className: "period-range", children: fmtRange(view.start, view.end) })] }), _jsx(Icon, { name: "chevron", size: 16 })] }), children: [_jsx("div", { className: "opts", role: "radiogroup", "aria-label": "Quick ranges", children: PRESETS.map((p) => (_jsxs("button", { type: "button", role: "radio", "aria-checked": activeLabel === p.label, className: "opt", onClick: () => onChoose(p), children: [_jsxs("span", { className: "opt-main", children: [_jsx("strong", { children: p.label }), _jsx("span", { className: "muted small", children: fmtRange(p.start, p.end) })] }), activeLabel === p.label && _jsx(Icon, { name: "check", size: 18 })] }, p.label))) }), _jsx("p", { className: "pop-h", children: "Custom range" }), _jsx(CustomRange, { initial: view, recent: recent, onShow: onChoose }, rangeKey(view))] }));
}
function SettingsMenu({ open, mobile, setOpen, theme, setTheme, explain, setExplain, canPrint, onPrint, }) {
    const themes = [
        { id: 'system', label: 'Auto', icon: 'monitor' },
        { id: 'light', label: 'Light', icon: 'sun' },
        { id: 'dark', label: 'Dark', icon: 'moon' },
    ];
    return (_jsxs(Popover, { open: open, onClose: () => setOpen(false), mobile: mobile, title: "View options", align: "right", trigger: _jsx("button", { type: "button", className: "icon-btn tall", "aria-label": "View options", "aria-haspopup": "dialog", "aria-expanded": open, title: "View options", onClick: () => setOpen(!open), children: _jsx(Icon, { name: "sliders", size: 19 }) }), children: [_jsx("p", { className: "pop-h", children: "Appearance" }), _jsx("div", { className: "theme-seg", role: "group", "aria-label": "Colour theme", children: themes.map((o) => (_jsxs("button", { type: "button", "aria-pressed": theme === o.id, onClick: () => setTheme(o.id), children: [_jsx(Icon, { name: o.icon, size: 17 }), o.label] }, o.id))) }), _jsx("p", { className: "pop-h", children: "Reading" }), _jsxs("button", { type: "button", role: "switch", "aria-checked": explain, className: "opt row-switch", onClick: () => setExplain(!explain), children: [_jsxs("span", { className: "opt-main", children: [_jsx("strong", { children: "Plain English" }), _jsx("span", { className: "muted small", children: "Explain every figure in simple words" })] }), _jsx("span", { className: "switch-track", children: _jsx("span", { className: "switch-dot" }) })] }), mobile && (_jsxs(_Fragment, { children: [_jsx("p", { className: "pop-h", children: "Share" }), _jsxs("button", { type: "button", className: "opt", disabled: !canPrint, onClick: onPrint, children: [_jsxs("span", { className: "opt-main", children: [_jsx("strong", { children: "Print report" }), _jsx("span", { className: "muted small", children: "Print or save every page as a PDF" })] }), _jsx(Icon, { name: "print", size: 18 })] })] }))] }));
}
function CustomRange({ initial, recent, onShow }) {
    const [start, setStart] = useState(initial.start);
    const [end, setEnd] = useState(initial.end);
    const [error, setError] = useState(null);
    const submit = (e) => {
        e.preventDefault();
        const err = validate({ start, end });
        setError(err);
        if (!err)
            onShow({ start, end });
    };
    return (_jsxs("form", { className: "range-form", onSubmit: submit, noValidate: true, children: [_jsxs("div", { className: "range-fields", children: [_jsxs("label", { className: "field", children: ["From", _jsx("input", { type: "date", value: start, min: DATA_MIN, max: DATA_MAX, onChange: (e) => setStart(e.target.value) })] }), _jsxs("label", { className: "field", children: ["To", _jsx("input", { type: "date", value: end, min: DATA_MIN, max: DATA_MAX, onChange: (e) => setEnd(e.target.value) })] })] }), error && _jsx("p", { className: "form-error", role: "alert", children: error }), _jsx("button", { type: "submit", className: "btn block", children: "Apply range" }), recent.length > 0 && (_jsxs("div", { className: "recent", children: [_jsx("span", { className: "muted small", children: "Already generated" }), _jsx("ul", { children: recent.map((r) => (_jsx("li", { children: _jsx("button", { type: "button", className: "chip", onClick: () => onShow(r), children: fmtRange(r.start, r.end) }) }, rangeKey(r)))) })] }))] }));
}
function Empty({ range, gen, canGenerate, onGenerate, }) {
    const err = validate(range);
    return (_jsxs("section", { className: "status empty card", "aria-live": "polite", children: [_jsx("h1", { children: "No report for this period yet" }), _jsx("p", { className: "range", children: fmtRange(range.start, range.end) }), err ? (_jsx("p", { className: "form-error", children: err })) : gen.status === 'running' ? (_jsxs(_Fragment, { children: [_jsx("div", { className: "progress", role: "progressbar", "aria-label": "Generating report", children: _jsx("span", {}) }), _jsx("p", { children: "Building the report. This usually takes under a minute, and the page updates when it is ready." })] })) : canGenerate ? (_jsxs(_Fragment, { children: [_jsx("p", { children: "Generating it runs the workflow once, including one AI call." }), _jsx("button", { type: "button", className: "btn", onClick: onGenerate, children: "Generate report" }), gen.status === 'failed' && (_jsx("p", { className: "form-error", role: "alert", children: gen.message }))] })) : (_jsxs("p", { children: ["Run the n8n workflow with start ", _jsx("strong", { children: range.start }), " and end ", _jsx("strong", { children: range.end }), ", then reload this page."] }))] }));
}
