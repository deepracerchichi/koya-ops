import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, } from 'recharts';
import { num, pct } from './format';
import { useMedia } from './ui';
export const PALETTE = ['var(--c1)', 'var(--c5)', 'var(--c2)', 'var(--c6)', 'var(--c3)', 'var(--c4)'];
const AXIS = { fill: 'var(--muted)', fontSize: 12.5 };
function useAnimate() {
    return !useMedia('(prefers-reduced-motion: reduce)');
}
function TipCard({ title, rows, plain }) {
    return (_jsxs("div", { className: "tip", children: [title && _jsx("p", { className: "tip-title", children: title }), rows.map((r) => (_jsxs("p", { className: "tip-row", children: [r.color && _jsx("i", { className: "swatch", style: { background: r.color } }), _jsx("span", { children: r.name }), _jsx("b", { children: r.value })] }, r.name))), plain && _jsx("p", { className: "tip-plain", children: plain })] }));
}
/* ---------- donut: hover a slice or a legend row to highlight, click a legend row to hide it ---------- */
export function Donut({ segs, center, caption, plain, }) {
    const animate = useAnimate();
    const [hidden, setHidden] = useState([]);
    const [hover, setHover] = useState(null);
    const shown = segs.filter((s) => s.value > 0 && !hidden.includes(s.label));
    const total = shown.reduce((a, s) => a + s.value, 0);
    if (segs.every((s) => s.value <= 0))
        return _jsx("p", { className: "muted", children: "No data for this period." });
    const toggle = (label) => setHidden((h) => (h.includes(label) ? h.filter((x) => x !== label) : h.length + 1 >= segs.length ? h : [...h, label]));
    return (_jsxs("div", { className: "donut", children: [_jsxs("div", { className: "donut-chart", children: [_jsx(ResponsiveContainer, { width: "100%", height: 190, children: _jsxs(PieChart, { children: [_jsx(Pie, { data: shown, dataKey: "value", nameKey: "label", innerRadius: "64%", outerRadius: "94%", paddingAngle: shown.length > 1 ? 2 : 0, stroke: "none", startAngle: 90, endAngle: -270, isAnimationActive: animate, animationDuration: 500, 
                                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                    onMouseEnter: (_, i) => setHover(shown[i]?.label ?? null), onMouseLeave: () => setHover(null), children: shown.map((s) => (_jsx(Cell, { fill: s.color, fillOpacity: hover && hover !== s.label ? 0.3 : 1 }, s.label))) }), _jsx(Tooltip
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                , { 
                                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                    content: ({ active, payload }) => {
                                        if (!active || !payload?.length)
                                            return null;
                                        const s = payload[0].payload;
                                        return (_jsx(TipCard, { rows: [
                                                { name: s.label, value: `${num(s.value)} (${Math.round((s.value / total) * 100)}%)`, color: s.color },
                                            ], plain: plain?.(s) }));
                                    } })] }) }), _jsxs("div", { className: "donut-center", "aria-hidden": "true", children: [_jsx("b", { children: hidden.length ? num(total) : center }), _jsx("span", { children: caption })] })] }), _jsx("ul", { className: "legend-list", children: segs.map((s) => {
                    const off = hidden.includes(s.label);
                    return (_jsx("li", { children: _jsxs("button", { type: "button", "aria-pressed": !off, title: off ? 'Click to show again' : 'Click to hide', onMouseEnter: () => setHover(s.label), onMouseLeave: () => setHover(null), onFocus: () => setHover(s.label), onBlur: () => setHover(null), onClick: () => toggle(s.label), children: [_jsx("i", { className: "swatch", style: { background: s.color } }), _jsx("span", { children: s.label }), _jsx("b", { children: num(s.value) }), _jsx("em", { children: off || total === 0 ? '' : `${Math.round((s.value / total) * 100)}%` })] }) }, s.label));
                }) })] }));
}
/* ---------- gauge ---------- */
export function Gauge({ value, caption, plain }) {
    const animate = useAnimate();
    const v = value === null || Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value)) * 100;
    return (_jsxs("div", { className: "gauge", children: [_jsxs("div", { className: "gauge-chart", children: [_jsx(ResponsiveContainer, { width: "100%", height: 140, children: _jsxs(RadialBarChart, { data: [{ name: caption, value: v }], startAngle: 180, endAngle: 0, cx: "50%", cy: 128, innerRadius: 96, outerRadius: 118, barSize: 22, children: [_jsx(PolarAngleAxis, { type: "number", domain: [0, 100], tick: false, angleAxisId: 0 }), _jsx(RadialBar, { dataKey: "value", angleAxisId: 0, cornerRadius: 9, fill: "var(--accent)", background: { fill: 'var(--track)' }, isAnimationActive: animate, animationDuration: 600 }), _jsx(Tooltip, { cursor: false, content: () => _jsx(TipCard, { title: caption, rows: [{ name: 'Value', value: pct(value, 1), color: 'var(--accent)' }], plain: plain }) })] }) }), _jsx("div", { className: "gauge-center", "aria-hidden": "true", children: _jsx("b", { children: pct(value) }) })] }), _jsx("p", { className: "big-sub", children: caption })] }));
}
/* ---------- horizontal bars ---------- */
export function HBars({ items, plain, unit = '', }) {
    const animate = useAnimate();
    const rows = items.filter((i) => i.value !== null && !Number.isNaN(i.value));
    if (rows.length === 0)
        return _jsx("p", { className: "muted", children: "No data for this period." });
    return (_jsx(ResponsiveContainer, { width: "100%", height: rows.length * 52 + 8, children: _jsxs(BarChart, { data: rows, layout: "vertical", margin: { top: 4, right: 64, bottom: 4, left: 0 }, children: [_jsx(XAxis, { type: "number", hide: true, domain: [0, 'dataMax'] }), _jsx(YAxis, { type: "category", dataKey: "label", width: 118, axisLine: false, tickLine: false, tick: AXIS }), _jsx(Tooltip, { cursor: { fill: 'var(--track)', opacity: 0.45 }, 
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    content: ({ active, payload }) => {
                        if (!active || !payload?.length)
                            return null;
                        const r = payload[0].payload;
                        return _jsx(TipCard, { rows: [{ name: r.label, value: `${num(r.value)}${unit}`, color: r.color }], plain: plain?.(r.label) });
                    } }), _jsxs(Bar, { dataKey: "value", barSize: 14, radius: 8, isAnimationActive: animate, animationDuration: 500, children: [rows.map((r) => (_jsx(Cell, { fill: r.color }, r.label))), _jsx(LabelList, { dataKey: "value", position: "right", 
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            formatter: (v) => num(Number(v)), style: { fill: 'var(--text)', fontSize: 13, fontWeight: 600 } })] })] }) }));
}
/* ---------- grouped columns (projects by team) ---------- */
export function TeamColumns({ data }) {
    const animate = useAnimate();
    const [off, setOff] = useState([]);
    const rows = Object.entries(data ?? {}).map(([team, v]) => ({ team, Active: v.active, Completed: v.completed }));
    if (rows.length === 0)
        return _jsx("p", { className: "muted", children: "No data for this period." });
    const series = [
        { key: 'Active', color: 'var(--c1)' },
        { key: 'Completed', color: 'var(--c4)' },
    ];
    const toggle = (k) => setOff((o) => (o.includes(k) ? o.filter((x) => x !== k) : o.length + 1 >= series.length ? o : [...o, k]));
    return (_jsxs("div", { children: [_jsx("p", { className: "legend", children: series.map((s) => (_jsxs("button", { type: "button", className: "legend-btn", "aria-pressed": !off.includes(s.key), onClick: () => toggle(s.key), children: [_jsx("i", { className: "swatch", style: { background: s.color } }), " ", s.key] }, s.key))) }), _jsx(ResponsiveContainer, { width: "100%", height: 230, children: _jsxs(BarChart, { data: rows, margin: { top: 8, right: 8, bottom: 0, left: -16 }, barGap: 4, children: [_jsx(CartesianGrid, { vertical: false, stroke: "var(--border)" }), _jsx(XAxis, { dataKey: "team", axisLine: false, tickLine: false, tick: AXIS }), _jsx(YAxis, { allowDecimals: false, axisLine: false, tickLine: false, tick: AXIS, width: 44 }), _jsx(Tooltip, { cursor: { fill: 'var(--track)', opacity: 0.45 }, 
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            content: ({ active, payload, label }) => active && payload?.length ? (_jsx(TipCard, { title: String(label), rows: payload.map((p) => ({
                                    name: p.name,
                                    value: num(p.value),
                                    color: p.color,
                                })) })) : null }), series.map((s) => (_jsx(Bar, { dataKey: s.key, fill: s.color, radius: [6, 6, 0, 0], maxBarSize: 34, hide: off.includes(s.key), isAnimationActive: animate, animationDuration: 500 }, s.key)))] }) })] }));
}
/* ---------- stacked rows (data-quality notes, findings) ---------- */
export function StackedRows({ rows, series, height, showLabels = true, onPick, }) {
    const animate = useAnimate();
    return (_jsx(ResponsiveContainer, { width: "100%", height: height, children: _jsxs(BarChart, { data: rows, layout: "vertical", margin: { top: 2, right: 8, bottom: 2, left: 0 }, barCategoryGap: showLabels ? '28%' : 0, children: [_jsx(XAxis, { type: "number", hide: true, allowDecimals: false }), _jsx(YAxis, { type: "category", dataKey: "name", hide: !showLabels, width: 140, axisLine: false, tickLine: false, tick: AXIS }), _jsx(Tooltip, { cursor: { fill: 'var(--track)', opacity: 0.35 }, 
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    content: ({ active, payload, label }) => active && payload?.length ? (_jsx(TipCard, { title: showLabels ? String(label) : undefined, rows: payload.map((p) => ({
                            name: series.find((s) => s.key === p.dataKey)?.label ?? p.dataKey,
                            value: num(p.value),
                            color: p.color,
                        })) })) : null }), series.map((s, i) => (_jsx(Bar, { dataKey: s.key, name: s.label, stackId: "a", fill: s.color, radius: i === series.length - 1 ? [0, 8, 8, 0] : 0, cursor: onPick ? 'pointer' : undefined, onClick: onPick ? () => onPick(s.key) : undefined, isAnimationActive: animate, animationDuration: 500 }, s.key)))] }) }));
}
