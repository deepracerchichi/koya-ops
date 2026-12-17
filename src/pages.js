import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { days, fmtDate, fmtRange, num, pct, signed, splitNote, splitSummary, tagItem } from './format';
import { Donut, Gauge, HBars, PALETTE, StackedRows, TeamColumns } from './charts';
import { Icon, Label, Meter, Split, Stat, Tile } from './ui';
export const REFERENCE_DATE = '2026-06-30';
const DEPT_ICON = { Sales: 'trend', Delivery: 'layers', People: 'users' };
export const DEPT_NAME = { Sales: 'Sales', Delivery: 'Project delivery', People: 'People operations' };
const DEPT_PAGE = { Sales: 'sales', Delivery: 'delivery', People: 'people' };
const isNone = (t) => /^none( reported)?\.?$/i.test(t.trim());
function Head({ title, run }) {
    return (_jsxs("header", { className: "masthead", children: [_jsx("h1", { children: title }), _jsxs("p", { className: "range", children: [run.period_label, ", ", fmtRange(run.period_start, run.period_end)] })] }));
}
function List({ items, tone, empty }) {
    const tagged = (items ?? []).map(tagItem).filter((t) => !isNone(t.text));
    if (tagged.length === 0)
        return _jsx("p", { className: "muted", children: empty });
    return (_jsx("ul", { className: `list ${tone}`, children: tagged.map(({ dept, text }, i) => (_jsxs("li", { children: [dept && _jsx("span", { className: "pill", children: DEPT_NAME[dept] }), _jsx("span", { children: text })] }, i))) }));
}
/* =========================== Overview =========================== */
export function Overview({ run, go }) {
    const { sales, delivery, people_ops: people } = run.metrics;
    const { insights } = run;
    const summary = splitSummary(insights.executive_summary);
    const text = (d) => summary?.parts.find((p) => p.dept === d)?.text;
    const won = sales.closed_won ?? 0;
    const lost = sales.closed_lost ?? 0;
    const open = Math.max(0, (sales.total_leads ?? 0) - won - lost);
    const active = delivery.active_projects ?? 0;
    const blocked = Math.min(delivery.blocked_projects ?? 0, active);
    const findings = useMemo(() => {
        const rows = [
            { key: 'Sales', name: 'Sales', risks: 0, actions: 0, warnings: 0 },
            { key: 'Delivery', name: 'Project delivery', risks: 0, actions: 0, warnings: 0 },
            { key: 'People', name: 'People operations', risks: 0, actions: 0, warnings: 0 },
            { key: 'General', name: 'General', risks: 0, actions: 0, warnings: 0 },
        ];
        const count = (list, field) => {
            for (const it of list ?? []) {
                const t = tagItem(it);
                if (isNone(t.text))
                    continue;
                const row = rows.find((r) => r.key === (t.dept ?? 'General'));
                if (row)
                    row[field] += 1;
            }
        };
        count(insights.risks_and_anomalies, 'risks');
        count(insights.recommended_actions, 'actions');
        count(insights.data_quality_warnings, 'warnings');
        return rows.filter((r) => r.key !== 'General' || r.risks + r.actions + r.warnings > 0);
    }, [insights]);
    const card = (dept, body) => (_jsxs("div", { className: "score", children: [_jsxs("div", { className: "score-head", children: [_jsxs("p", { className: "dept-head", children: [_jsx("span", { className: "dept-ico", children: _jsx(Icon, { name: DEPT_ICON[dept], size: 16 }) }), DEPT_NAME[dept]] }), _jsxs("button", { type: "button", className: "link", onClick: () => go(DEPT_PAGE[dept]), children: ["Open page ", _jsx(Icon, { name: "arrow", size: 15 })] })] }), body, text(dept) && (_jsxs("details", { className: "ai", children: [_jsx("summary", { children: "Read the AI summary" }), _jsx("p", { children: text(dept) })] }))] }, dept));
    return (_jsxs("div", { className: "page", children: [_jsxs("header", { className: "masthead", children: [_jsx("h1", { children: run.period_label }), _jsx("p", { className: "range", children: fmtRange(run.period_start, run.period_end) })] }), _jsxs("div", { className: "kpis", children: [_jsxs("div", { className: "kpi kpi-hero", children: [_jsx("p", { className: "kpi-label", children: _jsx(Label, { k: "revenue_won" }) }), _jsx("p", { className: "kpi-value", children: num(sales.revenue_won) }), _jsxs("p", { className: "kpi-sub", children: [num(sales.closed_won), " won, ", num(sales.closed_lost), " lost"] })] }), _jsxs("div", { className: "kpi", children: [_jsx("p", { className: "kpi-label", children: _jsx(Label, { k: "win_rate" }) }), _jsx("p", { className: "kpi-value", children: pct(sales.win_rate) }), _jsx(Meter, { value: sales.win_rate, label: "Win rate" })] }), _jsxs("div", { className: "kpi", children: [_jsx("p", { className: "kpi-label", children: _jsx(Label, { k: "on_time" }) }), _jsx("p", { className: "kpi-value", children: pct(delivery.on_time_completion_rate) }), _jsx(Meter, { value: delivery.on_time_completion_rate, label: "On-time completion" })] }), _jsxs("div", { className: "kpi", children: [_jsx("p", { className: "kpi-label", children: _jsx(Label, { k: "attrition" }) }), _jsx("p", { className: "kpi-value", children: pct(people.attrition_rate, 2) }), _jsxs("p", { className: "kpi-sub", children: [num(people.exits), " ", people.exits === 1 ? 'exit' : 'exits'] })] })] }), _jsxs("section", { className: "card", "aria-labelledby": "snap-h", children: [_jsx("h2", { id: "snap-h", children: _jsx(Label, { k: "summary", children: "Department snapshot" }) }), summary?.intro && _jsx("p", { className: "lead", children: summary.intro }), _jsxs("div", { className: "scores", children: [card('Sales', _jsxs(_Fragment, { children: [_jsxs("dl", { className: "mini", children: [_jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "revenue_won" }) }), _jsx("dd", { children: num(sales.revenue_won) })] }), _jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "win_rate" }) }), _jsx("dd", { children: pct(sales.win_rate) })] }), _jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "pipeline" }) }), _jsx("dd", { children: num(sales.pipeline_value) })] })] }), _jsx(Split, { items: [
                                            { label: 'Won', value: won, color: 'var(--c1)' },
                                            { label: 'Lost', value: lost, color: 'var(--risk)' },
                                            { label: 'Open', value: open, color: 'var(--c3)' },
                                        ] })] })), card('Delivery', _jsxs(_Fragment, { children: [_jsxs("dl", { className: "mini", children: [_jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "active_projects" }) }), _jsx("dd", { children: num(delivery.active_projects) })] }), _jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "on_time" }) }), _jsx("dd", { children: pct(delivery.on_time_completion_rate) })] }), _jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "budget_variance" }) }), _jsx("dd", { children: signed(delivery.budget_variance) })] })] }), _jsx(Split, { items: [
                                            { label: 'In progress', value: active - blocked, color: 'var(--c1)' },
                                            { label: 'Blocked', value: blocked, color: 'var(--risk)' },
                                        ] })] })), card('People', _jsxs(_Fragment, { children: [_jsxs("dl", { className: "mini", children: [_jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "headcount" }) }), _jsx("dd", { children: num(people.active_headcount) })] }), _jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "time_to_hire" }) }), _jsx("dd", { children: days(people.time_to_hire_days) })] }), _jsxs("div", { children: [_jsx("dt", { children: _jsx(Label, { k: "attrition" }) }), _jsx("dd", { children: pct(people.attrition_rate, 2) })] })] }), _jsx(Split, { items: [
                                            { label: 'Joined', value: people.new_hires ?? 0, color: 'var(--c1)' },
                                            { label: 'Left', value: people.exits ?? 0, color: 'var(--risk)' },
                                        ] })] }))] }), !summary && (_jsxs("details", { className: "ai", children: [_jsx("summary", { children: "Read the AI summary" }), _jsx("p", { children: insights.executive_summary })] }))] }), _jsxs("section", { className: "card", "aria-labelledby": "find-h", children: [_jsx("h2", { id: "find-h", children: _jsx(Label, { k: "findings" }) }), _jsx(StackedRows, { rows: findings, height: findings.length * 46 + 12, series: [
                            { key: 'risks', label: 'Risks', color: 'var(--risk)' },
                            { key: 'actions', label: 'Suggested actions', color: 'var(--c1)' },
                            { key: 'warnings', label: 'Data warnings', color: 'var(--warn)' },
                        ] }), _jsxs("p", { className: "legend chart-legend", children: [_jsxs("span", { children: [_jsx("i", { className: "swatch swatch-risk" }), " Risks"] }), _jsxs("span", { children: [_jsx("i", { className: "swatch swatch-active" }), " Suggested actions"] }), _jsxs("span", { children: [_jsx("i", { className: "swatch swatch-warn" }), " Data warnings"] })] })] }), _jsxs("div", { className: "twin", children: [_jsxs("section", { className: "card", "aria-labelledby": "risk-h", children: [_jsx("h2", { id: "risk-h", children: "Risks and anomalies" }), _jsx(List, { items: insights.risks_and_anomalies, tone: "risk", empty: "Nothing stood out in this period." })] }), _jsxs("section", { className: "card", "aria-labelledby": "act-h", children: [_jsx("h2", { id: "act-h", children: "Recommended actions" }), _jsx(List, { items: insights.recommended_actions, tone: "action", empty: "No actions suggested for this period." })] })] })] }));
}
/* =========================== Sales =========================== */
export function SalesPage({ run }) {
    const { sales } = run.metrics;
    const won = sales.closed_won ?? 0;
    const lost = sales.closed_lost ?? 0;
    const open = (sales.total_leads ?? 0) - won - lost;
    const leadSegs = sales.total_leads !== null && open >= 0
        ? [
            { label: 'Won', value: won, color: 'var(--c1)' },
            { label: 'Lost', value: lost, color: 'var(--risk)' },
            { label: 'Open', value: open, color: 'var(--c3)' },
        ]
        : null;
    const sourceSegs = Object.entries(sales.revenue_by_lead_source ?? {})
        .sort((a, b) => b[1] - a[1])
        .map(([label, value], i) => ({ label, value, color: PALETTE[i % PALETTE.length] }));
    return (_jsxs("div", { className: "page", children: [_jsx(Head, { title: "Sales", run: run }), _jsxs("div", { className: "stats", children: [_jsx(Stat, { k: "revenue_won", value: num(sales.revenue_won), sub: `${num(won)} won, ${num(lost)} lost` }), _jsx(Stat, { k: "pipeline", value: num(sales.pipeline_value), sub: "open leads only" }), _jsx(Stat, { k: "total_leads", value: num(sales.total_leads), sub: "including closed" }), _jsx(Stat, { k: "cost_per_lead", value: num(sales.cost_per_lead), sub: `${num(sales.marketing_spend)} marketing spend` })] }), _jsxs("div", { className: "tiles tiles-2", children: [_jsx(Tile, { k: "win_rate", children: _jsx(Gauge, { value: sales.win_rate, caption: `${num(won)} of ${num(won + lost)} closed deals`, plain: "Deals that are still open are not counted." }) }), _jsx(Tile, { k: "money_glance", children: _jsx(HBars, { items: [
                                { label: 'Revenue won', value: sales.revenue_won, color: 'var(--c1)' },
                                { label: 'Open pipeline', value: sales.pipeline_value, color: 'var(--c3)' },
                                { label: 'Marketing spend', value: sales.marketing_spend, color: 'var(--c4)' },
                            ], plain: (l) => l === 'Revenue won'
                                ? 'Money from deals already won.'
                                : l === 'Open pipeline'
                                    ? 'Money that could still come in from open deals.'
                                    : 'Marketing money spent in this period.' }) }), leadSegs && (_jsx(Tile, { k: "lead_outcomes", children: _jsx(Donut, { segs: leadSegs, center: num(sales.total_leads), caption: "leads", plain: (s) => s.label === 'Won'
                                ? 'Leads that became customers.'
                                : s.label === 'Lost'
                                    ? 'Leads that said no.'
                                    : 'Leads still being worked on.' }) })), _jsx(Tile, { k: "by_source", children: _jsx(Donut, { segs: sourceSegs, center: num(sales.revenue_won), caption: "revenue won", plain: (s) => `Money from won deals that came in through ${s.label}.` }) })] })] }));
}
/* =========================== Delivery =========================== */
export function DeliveryPage({ run }) {
    const { delivery } = run.metrics;
    const active = delivery.active_projects ?? 0;
    const blocked = Math.min(delivery.blocked_projects ?? 0, active);
    const budgetSub = delivery.budget_variance === null
        ? undefined
        : delivery.budget_variance > 0
            ? 'over budget'
            : delivery.budget_variance < 0
                ? 'under budget'
                : 'on budget';
    const early = run.period_end < REFERENCE_DATE;
    return (_jsxs("div", { className: "page", children: [_jsx(Head, { title: "Project delivery", run: run }), _jsxs("div", { className: "stats", children: [_jsx(Stat, { k: "active_projects", value: num(delivery.active_projects), sub: `${num(delivery.blocked_projects)} blocked` }), _jsx(Stat, { k: "completed", value: num(delivery.completed_projects), sub: "in this period" }), _jsx(Stat, { k: "on_time", value: pct(delivery.on_time_completion_rate), sub: "of completed projects" }), _jsx(Stat, { k: "avg_delay", value: days(delivery.average_delay_days), sub: "late projects only" })] }), _jsxs("div", { className: "tiles tiles-3", children: [_jsx(Tile, { k: "on_time", children: _jsx(Gauge, { value: delivery.on_time_completion_rate, caption: "of completed projects", plain: "Finished on or before the due date. Projects with no due date are left out." }) }), _jsx(Tile, { k: "state", children: active === 0 ? (_jsx("p", { className: "muted", children: "No active projects." })) : (_jsx(Donut, { segs: [
                                { label: 'In progress', value: active - blocked, color: 'var(--c1)' },
                                { label: 'Blocked', value: blocked, color: 'var(--risk)' },
                            ], center: num(active), caption: "active", plain: (s) => (s.label === 'Blocked' ? 'Stuck until something is resolved.' : 'Moving along.') })) }), _jsxs(Tile, { k: "budget_variance", title: "Budget", children: [_jsxs("div", { className: "big", children: [_jsx("p", { className: "big-num", children: signed(delivery.budget_variance) }), budgetSub && _jsx("span", { className: `tag ${delivery.budget_variance > 0 ? 'tag-risk' : 'tag-ok'}`, children: budgetSub })] }), _jsx("p", { className: "big-sub", children: _jsxs(Label, { k: "over_budget", children: [num(delivery.over_budget_projects), " over-budget ", delivery.over_budget_projects === 1 ? 'project' : 'projects'] }) }), _jsx("div", { className: "divider" }), _jsx("p", { className: "big-sub", children: _jsx(Label, { k: "avg_delay" }) }), _jsx("p", { className: "big-num", children: days(delivery.average_delay_days) }), _jsx("p", { className: "big-sub", children: "late projects only" })] }), _jsx(Tile, { k: "overdue", title: "Overdue active projects", children: delivery.overdue_active_projects === undefined || delivery.overdue_active_projects === null ? (_jsx("p", { className: "muted", children: "Not in this report. Generate it again to include overdue projects." })) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "big", children: [_jsxs("p", { className: "big-num", children: [num(delivery.overdue_active_projects), " ", _jsxs("span", { className: "of", children: ["of ", num(active)] })] }), _jsx("span", { className: `tag ${delivery.overdue_active_projects > 0 ? 'tag-risk' : 'tag-ok'}`, children: delivery.overdue_active_projects > 0 ? 'past due date' : 'none overdue' })] }), _jsx(Split, { items: [
                                        { label: 'Overdue', value: delivery.overdue_active_projects, color: 'var(--risk)' },
                                        { label: 'Not yet due', value: Math.max(active - delivery.overdue_active_projects, 0), color: 'var(--c1)' },
                                    ] }), _jsx("p", { className: "big-sub", children: delivery.average_days_overdue === null || delivery.average_days_overdue === undefined
                                        ? 'No overdue projects'
                                        : `${days(delivery.average_days_overdue)} overdue on average` })] })) }), _jsxs("figure", { className: "tile tile-span2", children: [_jsx("figcaption", { children: _jsx(Label, { k: "team_load" }) }), _jsx(TeamColumns, { data: delivery.delivery_load_by_team })] })] }), _jsxs("details", { className: "info", children: [_jsxs("summary", { children: [_jsx("span", { className: "tag tag-info", children: early ? 'Approximate' : 'Snapshot' }), _jsx(Label, { k: "snapshot", children: "Active and blocked counts are a status snapshot" })] }), _jsx("p", { children: early
                            ? `They use each project’s status as recorded at the ${fmtDate(REFERENCE_DATE)} reference date, so they are approximate for this earlier period.`
                            : `They reflect each project’s status at the ${fmtDate(REFERENCE_DATE)} reference date.` })] })] }));
}
/* =========================== People =========================== */
export function PeoplePage({ run }) {
    const { people_ops: people } = run.metrics;
    const deptSegs = Object.entries(people.headcount_by_department ?? {})
        .sort((a, b) => b[1] - a[1])
        .map(([label, value], i) => ({ label, value, color: PALETTE[i % PALETTE.length] }));
    const net = (people.new_hires ?? 0) - (people.exits ?? 0);
    return (_jsxs("div", { className: "page", children: [_jsx(Head, { title: "People operations", run: run }), _jsxs("div", { className: "stats", children: [_jsx(Stat, { k: "headcount", value: num(people.active_headcount), sub: "at period end" }), _jsx(Stat, { k: "new_hires", value: num(people.new_hires), sub: `${num(people.applications)} applications` }), _jsx(Stat, { k: "exits", value: num(people.exits), sub: `${pct(people.attrition_rate, 2)} attrition` }), _jsx(Stat, { k: "offers_accepted", value: num(people.offers_accepted), sub: "in this period" })] }), _jsxs("div", { className: "tiles tiles-3", children: [_jsx(Tile, { k: "headcount_dept", children: _jsx(Donut, { segs: deptSegs, center: num(people.active_headcount), caption: "people", plain: (s) => `People working in ${s.label} at the end of the period.` }) }), _jsxs(Tile, { k: "movement", children: [_jsx(HBars, { items: [
                                    { label: 'New hires', value: people.new_hires, color: 'var(--c1)' },
                                    { label: 'Exits', value: people.exits, color: 'var(--risk)' },
                                ], plain: (l) => (l === 'Exits' ? 'People who left.' : 'People who started.') }), _jsxs("p", { className: "big-sub", children: ["Net change ", _jsx("strong", { children: signed(net) })] })] }), _jsx(Tile, { k: "hiring_speed", title: "Hiring speed (days)", children: _jsx(HBars, { items: [
                                { label: 'Time to hire', value: people.time_to_hire_days, color: 'var(--c1)' },
                                { label: 'Offer acceptance', value: people.offer_acceptance_days, color: 'var(--c2)' },
                            ], unit: " days", plain: (l) => l === 'Time to hire'
                                ? 'Average days from application to first day.'
                                : 'Average days from application to accepted offer.' }) })] }), _jsxs("div", { className: "stats stats-2", children: [_jsx(Stat, { k: "time_to_hire", value: days(people.time_to_hire_days), sub: "application to start" }), _jsx(Stat, { k: "offer_acceptance", value: days(people.offer_acceptance_days), sub: "application to accepted offer" }), _jsx(Stat, { k: "attrition", value: pct(people.attrition_rate, 2), sub: `${num(people.exits)} ${people.exits === 1 ? 'exit' : 'exits'}` }), _jsx(Stat, { k: "applications", value: num(people.applications), sub: "in this period" })] })] }));
}
/* =========================== Data quality =========================== */
export function QualityPage({ run }) {
    const { data_quality: dq, insights } = run;
    const all = useMemo(() => [
        ...dq.sales.map((n) => ({ dept: 'Sales', ...splitNote(n) })),
        ...dq.delivery.map((n) => ({ dept: 'Project delivery', ...splitNote(n) })),
        ...dq.people_ops.map((n) => ({ dept: 'People operations', ...splitNote(n) })),
    ], [dq]);
    const [filter, setFilter] = useState('All');
    const depts = ['All', 'Sales', 'Project delivery', 'People operations'];
    const shown = filter === 'All' ? all : all.filter((n) => n.dept === filter);
    return (_jsxs("div", { className: "page", children: [_jsx(Head, { title: "Data quality", run: run }), _jsxs("div", { className: "stats", children: [_jsx(Stat, { k: "dq_notes", label: "Records with problems", value: num(all.length), sub: "in this period" }), _jsx(Stat, { k: "dq_notes", label: "Sales", value: num(dq.sales.length) }), _jsx(Stat, { k: "dq_notes", label: "Project delivery", value: num(dq.delivery.length) }), _jsx(Stat, { k: "dq_notes", label: "People operations", value: num(dq.people_ops.length) })] }), _jsxs("section", { className: "card", "aria-labelledby": "dqw-h", children: [_jsx("h2", { id: "dqw-h", children: _jsx(Label, { k: "dq_warnings" }) }), _jsx(List, { items: insights.data_quality_warnings, tone: "warn", empty: "No data quality warnings from the AI review." })] }), _jsxs("section", { className: "card", "aria-labelledby": "dqn-h", children: [_jsx("h2", { id: "dqn-h", children: _jsx(Label, { k: "dq_notes", children: "Record-level notes from the workflow" }) }), all.length === 0 ? (_jsx("p", { className: "muted", children: "No problem records were found in this period." })) : (_jsxs(_Fragment, { children: [_jsx(StackedRows, { rows: [{ name: 'Notes', Sales: dq.sales.length, Delivery: dq.delivery.length, People: dq.people_ops.length }], height: 56, showLabels: false, series: [
                                    { key: 'Sales', label: 'Sales', color: 'var(--c1)' },
                                    { key: 'Delivery', label: 'Project delivery', color: 'var(--c5)' },
                                    { key: 'People', label: 'People operations', color: 'var(--c6)' },
                                ], onPick: (k) => setFilter(k === 'Sales' ? 'Sales' : k === 'Delivery' ? 'Project delivery' : 'People operations') }), _jsxs("p", { className: "legend chart-legend", children: [_jsxs("span", { children: [_jsx("i", { className: "swatch", style: { background: 'var(--c1)' } }), " Sales"] }), _jsxs("span", { children: [_jsx("i", { className: "swatch", style: { background: 'var(--c5)' } }), " Project delivery"] }), _jsxs("span", { children: [_jsx("i", { className: "swatch", style: { background: 'var(--c6)' } }), " People operations"] })] }), _jsx("div", { className: "filters", role: "group", "aria-label": "Filter notes by department", children: depts.map((d) => (_jsxs("button", { type: "button", className: "filter", "aria-pressed": filter === d, onClick: () => setFilter(d), children: [d, _jsx("span", { children: d === 'All' ? all.length : all.filter((n) => n.dept === d).length })] }, d))) }), shown.length === 0 ? (_jsxs("p", { className: "muted", children: ["None in ", filter, "."] })) : (_jsx("ul", { className: "notes", children: shown.map((n, i) => (_jsxs("li", { children: [_jsx("span", { className: "pill", children: n.dept }), n.id && _jsx("code", { children: n.id }), _jsx("span", { className: "note-text", children: n.text })] }, i))) }))] }))] })] }));
}
