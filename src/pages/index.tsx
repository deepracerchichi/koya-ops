import { useMemo, useState, type ReactNode } from 'react';
import { days, fmtDate, fmtRange, num, pct, signed, splitNote, splitSummary, tagItem, type DeptKey } from '../lib/format';
import { Donut, Gauge, HBars, PALETTE, StackedRows, TeamColumns, type Seg } from '../components/charts';
import { Icon, Label, Meter, Split, Stat, Tile, useStored } from '../components/ui';
import type { Run } from '../types';
import { ComparePeriods } from '../components/ComparePeriods';
import { ExitsByDepartment, OwnerLoad } from '../components/TrendPanels';
import { WinRateChange } from '../components/WinRateChange';
import { changeText, winRateChange, type Compare } from '../lib/compare';

export const REFERENCE_DATE = '2026-06-30';

export type Page = 'overview' | 'sales' | 'delivery' | 'people' | 'quality';

const DEPT_ICON: Record<DeptKey, string> = { Sales: 'trend', Delivery: 'layers', People: 'users' };
export const DEPT_NAME: Record<DeptKey, string> = { Sales: 'Sales', Delivery: 'Project delivery', People: 'People operations' };
const DEPT_PAGE: Record<DeptKey, Page> = { Sales: 'sales', Delivery: 'delivery', People: 'people' };

const isNone = (t: string) => /^none( reported)?\.?$/i.test(t.trim());

function Head({ title, run }: { title: string; run: Run }) {
  return (
    <header className="masthead">
      <h1>{title}</h1>
      <p className="range">
        {run.period_label}, {fmtRange(run.period_start, run.period_end)}
      </p>
    </header>
  );
}

function List({ items, tone, empty }: { items: string[]; tone: 'risk' | 'action' | 'warn'; empty: string }) {
  const tagged = (items ?? []).map(tagItem).filter((t) => !isNone(t.text));
  if (tagged.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className={`list ${tone}`}>
      {tagged.map(({ dept, text }, i) => (
        <li key={i}>
          {dept && <span className="pill">{DEPT_NAME[dept]}</span>}
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

/* =========================== Overview =========================== */

export function Overview({ run, go, compare, runs }: { run: Run; go: (p: Page) => void; compare?: Compare; runs?: Run[] }) {
  const [tab, setTab] = useStored<'summary' | 'compare'>('ops-overview-tab', 'summary');
  const points = winRateChange(run, compare?.run);
  const { sales, delivery, people_ops: people } = run.metrics;
  const { insights } = run;
  const summary = splitSummary(insights.executive_summary);
  const text = (d: DeptKey) => summary?.parts.find((p) => p.dept === d)?.text;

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
    const count = (list: string[], field: 'risks' | 'actions' | 'warnings') => {
      for (const it of list ?? []) {
        const t = tagItem(it);
        if (isNone(t.text)) continue;
        const row = rows.find((r) => r.key === (t.dept ?? 'General'));
        if (row) row[field] += 1;
      }
    };
    count(insights.risks_and_anomalies, 'risks');
    count(insights.recommended_actions, 'actions');
    count(insights.data_quality_warnings, 'warnings');
    return rows.filter((r) => r.key !== 'General' || r.risks + r.actions + r.warnings > 0);
  }, [insights]);

  const card = (dept: DeptKey, body: ReactNode) => (
    <div className="score" key={dept}>
      <div className="score-head">
        <p className="dept-head">
          <span className="dept-ico">
            <Icon name={DEPT_ICON[dept]} size={16} />
          </span>
          {DEPT_NAME[dept]}
        </p>
        <button type="button" className="link" onClick={() => go(DEPT_PAGE[dept])}>
          Open page <Icon name="arrow" size={15} />
        </button>
      </div>
      {body}
      {text(dept) && (
        <details className="ai">
          <summary>Read the AI summary</summary>
          <p>{text(dept)}</p>
        </details>
      )}
    </div>
  );

  return (
    <div className="page">
      <header className="masthead">
        <h1>{run.period_label}</h1>
        <p className="range">{fmtRange(run.period_start, run.period_end)}</p>
      </header>

      {runs && (
        <div className="seg vs-tabs" role="group" aria-label="Overview view">
          <button type="button" aria-pressed={tab === 'summary'} onClick={() => setTab('summary')}>
            Summary
          </button>
          <button type="button" aria-pressed={tab === 'compare'} onClick={() => setTab('compare')}>
            Compare periods
          </button>
        </div>
      )}

      {runs && tab === 'compare' ? (
        <ComparePeriods run={run} runs={runs} />
      ) : (
        <>
      <div className="kpis">
        <div className="kpi kpi-hero">
          <p className="kpi-label">
            <Label k="revenue_won" />
          </p>
          <p className="kpi-value">{num(sales.revenue_won)}</p>
          <p className="kpi-sub">
            {num(sales.closed_won)} won, {num(sales.closed_lost)} lost
          </p>
        </div>
        <div className="kpi">
          <p className="kpi-label">
            <Label k="win_rate" />
          </p>
          <p className="kpi-value">{pct(sales.win_rate)}</p>
          <Meter value={sales.win_rate} label="Win rate" />
          {points !== null && (
            <p className={`change-note${points > 0 ? ' up' : points < 0 ? ' down' : ''}`}>
              {changeText(points)} from the previous period
            </p>
          )}
        </div>
        <div className="kpi">
          <p className="kpi-label">
            <Label k="on_time" />
          </p>
          <p className="kpi-value">{pct(delivery.on_time_completion_rate)}</p>
          <Meter value={delivery.on_time_completion_rate} label="On-time completion" />
        </div>
        <div className="kpi">
          <p className="kpi-label">
            <Label k="attrition" />
          </p>
          <p className="kpi-value">{pct(people.attrition_rate, 2)}</p>
          <p className="kpi-sub">
            {num(people.exits)} {people.exits === 1 ? 'exit' : 'exits'}
          </p>
        </div>
      </div>

      <section className="card" aria-labelledby="snap-h">
        <h2 id="snap-h">
          <Label k="summary">Department snapshot</Label>
        </h2>
        {summary?.intro && <p className="lead">{summary.intro}</p>}
        <div className="scores">
          {card(
            'Sales',
            <>
              <dl className="mini">
                <div>
                  <dt>
                    <Label k="revenue_won" />
                  </dt>
                  <dd>{num(sales.revenue_won)}</dd>
                </div>
                <div>
                  <dt>
                    <Label k="win_rate" />
                  </dt>
                  <dd>{pct(sales.win_rate)}</dd>
                </div>
                <div>
                  <dt>
                    <Label k="pipeline" />
                  </dt>
                  <dd>{num(sales.pipeline_value)}</dd>
                </div>
              </dl>
              <Split
                items={[
                  { label: 'Won', value: won, color: 'var(--c1)' },
                  { label: 'Lost', value: lost, color: 'var(--risk)' },
                  { label: 'Open', value: open, color: 'var(--c3)' },
                ]}
              />
            </>,
          )}
          {card(
            'Delivery',
            <>
              <dl className="mini">
                <div>
                  <dt>
                    <Label k="active_projects" />
                  </dt>
                  <dd>{num(delivery.active_projects)}</dd>
                </div>
                <div>
                  <dt>
                    <Label k="on_time" />
                  </dt>
                  <dd>{pct(delivery.on_time_completion_rate)}</dd>
                </div>
                <div>
                  <dt>
                    <Label k="budget_variance" />
                  </dt>
                  <dd>{signed(delivery.budget_variance)}</dd>
                </div>
              </dl>
              <Split
                items={[
                  { label: 'In progress', value: active - blocked, color: 'var(--c1)' },
                  { label: 'Blocked', value: blocked, color: 'var(--risk)' },
                ]}
              />
            </>,
          )}
          {card(
            'People',
            <>
              <dl className="mini">
                <div>
                  <dt>
                    <Label k="headcount" />
                  </dt>
                  <dd>{num(people.active_headcount)}</dd>
                </div>
                <div>
                  <dt>
                    <Label k="time_to_hire" />
                  </dt>
                  <dd>{days(people.time_to_hire_days)}</dd>
                </div>
                <div>
                  <dt>
                    <Label k="attrition" />
                  </dt>
                  <dd>{pct(people.attrition_rate, 2)}</dd>
                </div>
              </dl>
              <Split
                items={[
                  { label: 'Joined', value: people.new_hires ?? 0, color: 'var(--c1)' },
                  { label: 'Left', value: people.exits ?? 0, color: 'var(--risk)' },
                ]}
              />
            </>,
          )}
        </div>
        {!summary && (
          <details className="ai">
            <summary>Read the AI summary</summary>
            <p>{insights.executive_summary}</p>
          </details>
        )}
      </section>

      <section className="card" aria-labelledby="find-h">
        <h2 id="find-h">
          <Label k="findings" />
        </h2>
        <StackedRows
          rows={findings}
          height={findings.length * 46 + 12}
          series={[
            { key: 'risks', label: 'Risks', color: 'var(--risk)' },
            { key: 'actions', label: 'Suggested actions', color: 'var(--c1)' },
            { key: 'warnings', label: 'Data warnings', color: 'var(--warn)' },
          ]}
        />
        <p className="legend chart-legend">
          <span>
            <i className="swatch swatch-risk" /> Risks
          </span>
          <span>
            <i className="swatch swatch-active" /> Suggested actions
          </span>
          <span>
            <i className="swatch swatch-warn" /> Data warnings
          </span>
        </p>
      </section>

      <div className="twin">
        <section className="card" aria-labelledby="risk-h">
          <h2 id="risk-h">Risks and anomalies</h2>
          <List items={insights.risks_and_anomalies} tone="risk" empty="Nothing stood out in this period." />
        </section>
        <section className="card" aria-labelledby="act-h">
          <h2 id="act-h">Recommended actions</h2>
          <List items={insights.recommended_actions} tone="action" empty="No actions suggested for this period." />
        </section>
      </div>
        </>
      )}
    </div>
  );
}

/* =========================== Sales =========================== */

export function SalesPage({ run, compare }: { run: Run; compare?: Compare }) {
  const { sales } = run.metrics;
  const won = sales.closed_won ?? 0;
  const lost = sales.closed_lost ?? 0;
  const open = (sales.total_leads ?? 0) - won - lost;
  const leadSegs: Seg[] | null =
    sales.total_leads !== null && open >= 0
      ? [
          { label: 'Won', value: won, color: 'var(--c1)' },
          { label: 'Lost', value: lost, color: 'var(--risk)' },
          { label: 'Open', value: open, color: 'var(--c3)' },
        ]
      : null;
  const sourceSegs: Seg[] = Object.entries(sales.revenue_by_lead_source ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], i) => ({ label, value, color: PALETTE[i % PALETTE.length] }));

  return (
    <div className="page">
      <Head title="Sales" run={run} />
      <div className="stats">
        <Stat k="revenue_won" value={num(sales.revenue_won)} sub={`${num(won)} won, ${num(lost)} lost`} />
        <Stat k="pipeline" value={num(sales.pipeline_value)} sub="open leads only" />
        <Stat k="total_leads" value={num(sales.total_leads)} sub="including closed" />
        <Stat k="cost_per_lead" value={num(sales.cost_per_lead)} sub={`${num(sales.marketing_spend)} marketing spend`} />
      </div>
      <div className="tiles tiles-2">
        <Tile k="win_rate">
          <Gauge
            value={sales.win_rate}
            caption={`${num(won)} of ${num(won + lost)} closed deals`}
            plain="Deals that are still open are not counted."
          />
        </Tile>
        {compare && <WinRateChange run={run} compare={compare} />}
        <Tile k="money_glance">
          <HBars
            items={[
              { label: 'Revenue won', value: sales.revenue_won, color: 'var(--c1)' },
              { label: 'Open pipeline', value: sales.pipeline_value, color: 'var(--c3)' },
              { label: 'Marketing spend', value: sales.marketing_spend, color: 'var(--c4)' },
            ]}
            plain={(l) =>
              l === 'Revenue won'
                ? 'Money from deals already won.'
                : l === 'Open pipeline'
                  ? 'Money that could still come in from open deals.'
                  : 'Marketing money spent in this period.'
            }
          />
        </Tile>
        {leadSegs && (
          <Tile k="lead_outcomes">
            <Donut
              segs={leadSegs}
              center={num(sales.total_leads)}
              caption="leads"
              plain={(s) =>
                s.label === 'Won'
                  ? 'Leads that became customers.'
                  : s.label === 'Lost'
                    ? 'Leads that said no.'
                    : 'Leads still being worked on.'
              }
            />
          </Tile>
        )}
        <Tile k="by_source">
          <Donut
            segs={sourceSegs}
            center={num(sales.revenue_won)}
            caption="revenue won"
            plain={(s) => `Money from won deals that came in through ${s.label}.`}
          />
        </Tile>
      </div>
    </div>
  );
}

/* =========================== Delivery =========================== */

export function DeliveryPage({ run }: { run: Run }) {
  const { delivery } = run.metrics;
  const active = delivery.active_projects ?? 0;
  const blocked = Math.min(delivery.blocked_projects ?? 0, active);
  const budgetSub =
    delivery.budget_variance === null
      ? undefined
      : delivery.budget_variance > 0
        ? 'over budget'
        : delivery.budget_variance < 0
          ? 'under budget'
          : 'on budget';
  const early = run.period_end < REFERENCE_DATE;

  return (
    <div className="page">
      <Head title="Project delivery" run={run} />
      <div className="stats">
        <Stat k="active_projects" value={num(delivery.active_projects)} sub={`${num(delivery.blocked_projects)} blocked`} />
        <Stat k="completed" value={num(delivery.completed_projects)} sub="in this period" />
        <Stat k="on_time" value={pct(delivery.on_time_completion_rate)} sub="of completed projects" />
        <Stat k="avg_delay" value={days(delivery.average_delay_days)} sub="late projects only" />
      </div>
      <div className="tiles tiles-3">
        <Tile k="on_time">
          <Gauge
            value={delivery.on_time_completion_rate}
            caption="of completed projects"
            plain="Finished on or before the due date. Projects with no due date are left out."
          />
        </Tile>
        <Tile k="state">
          {active === 0 ? (
            <p className="muted">No active projects.</p>
          ) : (
            <Donut
              segs={[
                { label: 'In progress', value: active - blocked, color: 'var(--c1)' },
                { label: 'Blocked', value: blocked, color: 'var(--risk)' },
              ]}
              center={num(active)}
              caption="active"
              plain={(s) => (s.label === 'Blocked' ? 'Stuck until something is resolved.' : 'Moving along.')}
            />
          )}
        </Tile>
        <Tile k="budget_variance" title="Budget">
          <div className="big">
            <p className="big-num">{signed(delivery.budget_variance)}</p>
            {budgetSub && <span className={`tag ${delivery.budget_variance! > 0 ? 'tag-risk' : 'tag-ok'}`}>{budgetSub}</span>}
          </div>
          <p className="big-sub">
            <Label k="over_budget">
              {num(delivery.over_budget_projects)} over-budget {delivery.over_budget_projects === 1 ? 'project' : 'projects'}
            </Label>
          </p>
          <div className="divider" />
          <p className="big-sub">
            <Label k="avg_delay" />
          </p>
          <p className="big-num">{days(delivery.average_delay_days)}</p>
          <p className="big-sub">late projects only</p>
        </Tile>
        <Tile k="overdue" title="Overdue active projects">
          {delivery.overdue_active_projects === undefined || delivery.overdue_active_projects === null ? (
            <p className="muted">Not in this report. Generate it again to include overdue projects.</p>
          ) : (
            <>
              <div className="big">
                <p className="big-num">
                  {num(delivery.overdue_active_projects)} <span className="of">of {num(active)}</span>
                </p>
                <span className={`tag ${delivery.overdue_active_projects > 0 ? 'tag-risk' : 'tag-ok'}`}>
                  {delivery.overdue_active_projects > 0 ? 'past due date' : 'none overdue'}
                </span>
              </div>
              <Split
                items={[
                  { label: 'Overdue', value: delivery.overdue_active_projects, color: 'var(--risk)' },
                  { label: 'Not yet due', value: Math.max(active - delivery.overdue_active_projects, 0), color: 'var(--c1)' },
                ]}
              />
              <p className="big-sub">
                {delivery.average_days_overdue === null || delivery.average_days_overdue === undefined
                  ? 'No overdue projects'
                  : `${days(delivery.average_days_overdue)} overdue on average`}
              </p>
            </>
          )}
        </Tile>
        <figure className="tile tile-span2">
          <figcaption>
            <Label k="team_load" />
          </figcaption>
          <TeamColumns data={delivery.delivery_load_by_team} />
        </figure>
        <OwnerLoad run={run} />
      </div>
      <details className="info">
        <summary>
          <span className="tag tag-info">{early ? 'Approximate' : 'Snapshot'}</span>
          <Label k="snapshot">Active and blocked counts are a status snapshot</Label>
        </summary>
        <p>
          {early
            ? `They use each project’s status as recorded at the ${fmtDate(REFERENCE_DATE)} reference date, so they are approximate for this earlier period.`
            : `They reflect each project’s status at the ${fmtDate(REFERENCE_DATE)} reference date.`}
        </p>
      </details>
    </div>
  );
}

/* =========================== People =========================== */

export function PeoplePage({ run }: { run: Run }) {
  const { people_ops: people } = run.metrics;
  const deptSegs: Seg[] = Object.entries(people.headcount_by_department ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], i) => ({ label, value, color: PALETTE[i % PALETTE.length] }));
  const net = (people.new_hires ?? 0) - (people.exits ?? 0);

  return (
    <div className="page">
      <Head title="People operations" run={run} />
      <div className="stats">
        <Stat k="headcount" value={num(people.active_headcount)} sub="at period end" />
        <Stat k="new_hires" value={num(people.new_hires)} sub={`${num(people.applications)} applications`} />
        <Stat k="exits" value={num(people.exits)} sub={`${pct(people.attrition_rate, 2)} attrition`} />
        <Stat k="offers_accepted" value={num(people.offers_accepted)} sub="in this period" />
      </div>
      <div className="tiles tiles-3">
        <Tile k="headcount_dept">
          <Donut
            segs={deptSegs}
            center={num(people.active_headcount)}
            caption="people"
            plain={(s) => `People working in ${s.label} at the end of the period.`}
          />
        </Tile>
        <Tile k="movement">
          <HBars
            items={[
              { label: 'New hires', value: people.new_hires, color: 'var(--c1)' },
              { label: 'Exits', value: people.exits, color: 'var(--risk)' },
            ]}
            plain={(l) => (l === 'Exits' ? 'People who left.' : 'People who started.')}
          />
          <p className="big-sub">
            Net change <strong>{signed(net)}</strong>
          </p>
        </Tile>
        <Tile k="hiring_speed" title="Hiring speed (days)">
          <HBars
            items={[
              { label: 'Time to hire', value: people.time_to_hire_days, color: 'var(--c1)' },
              { label: 'Offer acceptance', value: people.offer_acceptance_days, color: 'var(--c2)' },
            ]}
            unit=" days"
            plain={(l) =>
              l === 'Time to hire'
                ? 'Average days from application to first day.'
                : 'Average days from application to accepted offer.'
            }
          />
        </Tile>
        <ExitsByDepartment run={run} />
      </div>
      <div className="stats stats-2">
        <Stat k="time_to_hire" value={days(people.time_to_hire_days)} sub="application to start" />
        <Stat k="offer_acceptance" value={days(people.offer_acceptance_days)} sub="application to accepted offer" />
        <Stat k="attrition" value={pct(people.attrition_rate, 2)} sub={`${num(people.exits)} ${people.exits === 1 ? 'exit' : 'exits'}`} />
        <Stat k="applications" value={num(people.applications)} sub="in this period" />
      </div>
    </div>
  );
}

/* =========================== Data quality =========================== */

export function QualityPage({ run }: { run: Run }) {
  const { data_quality: dq, insights } = run;
  const all = useMemo(
    () => [
      ...dq.sales.map((n) => ({ dept: 'Sales', ...splitNote(n) })),
      ...dq.delivery.map((n) => ({ dept: 'Project delivery', ...splitNote(n) })),
      ...dq.people_ops.map((n) => ({ dept: 'People operations', ...splitNote(n) })),
    ],
    [dq],
  );
  const [filter, setFilter] = useState('All');
  const depts = ['All', 'Sales', 'Project delivery', 'People operations'];
  const shown = filter === 'All' ? all : all.filter((n) => n.dept === filter);

  return (
    <div className="page">
      <Head title="Data quality" run={run} />
      <div className="stats">
        <Stat k="dq_notes" label="Records with problems" value={num(all.length)} sub="in this period" />
        <Stat k="dq_notes" label="Sales" value={num(dq.sales.length)} />
        <Stat k="dq_notes" label="Project delivery" value={num(dq.delivery.length)} />
        <Stat k="dq_notes" label="People operations" value={num(dq.people_ops.length)} />
      </div>

      <section className="card" aria-labelledby="dqw-h">
        <h2 id="dqw-h">
          <Label k="dq_warnings" />
        </h2>
        <List items={insights.data_quality_warnings} tone="warn" empty="No data quality warnings from the AI review." />
      </section>

      <section className="card" aria-labelledby="dqn-h">
        <h2 id="dqn-h">
          <Label k="dq_notes">Record-level notes from the workflow</Label>
        </h2>
        {all.length === 0 ? (
          <p className="muted">No problem records were found in this period.</p>
        ) : (
          <>
            <StackedRows
              rows={[{ name: 'Notes', Sales: dq.sales.length, Delivery: dq.delivery.length, People: dq.people_ops.length }]}
              height={56}
              showLabels={false}
              series={[
                { key: 'Sales', label: 'Sales', color: 'var(--c1)' },
                { key: 'Delivery', label: 'Project delivery', color: 'var(--c5)' },
                { key: 'People', label: 'People operations', color: 'var(--c6)' },
              ]}
              onPick={(k) => setFilter(k === 'Sales' ? 'Sales' : k === 'Delivery' ? 'Project delivery' : 'People operations')}
            />
            <p className="legend chart-legend">
              <span>
                <i className="swatch" style={{ background: 'var(--c1)' }} /> Sales
              </span>
              <span>
                <i className="swatch" style={{ background: 'var(--c5)' }} /> Project delivery
              </span>
              <span>
                <i className="swatch" style={{ background: 'var(--c6)' }} /> People operations
              </span>
            </p>
            <div className="filters" role="group" aria-label="Filter notes by department">
              {depts.map((d) => (
                <button key={d} type="button" className="filter" aria-pressed={filter === d} onClick={() => setFilter(d)}>
                  {d}
                  <span>{d === 'All' ? all.length : all.filter((n) => n.dept === d).length}</span>
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <p className="muted">None in {filter}.</p>
            ) : (
              <ul className="notes">
                {shown.map((n, i) => (
                  <li key={i}>
                    <span className="pill">{n.dept}</span>
                    {n.id && <code>{n.id}</code>}
                    <span className="note-text">{n.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  );
}
