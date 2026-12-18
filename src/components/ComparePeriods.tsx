import { fmtRange, num } from '../lib/format';
import { useStored } from './ui';
import type { Run } from '../types';

type Kind = 'rate' | 'number';
type Value = number | null | undefined;

type Group = 'Sales' | 'Project delivery' | 'People';
const GROUPS: Group[] = ['Sales', 'Project delivery', 'People'];

interface Kpi {
  group: Group;
  label: string;
  get: (r: Run) => Value;
  kind: Kind;
  /** Whether a rise in this figure is good news. */
  riseIsGood: boolean;
}

const KPIS: Kpi[] = [
  { group: 'Sales', label: 'Win rate', get: (r) => r.metrics.sales.win_rate, kind: 'rate', riseIsGood: true },
  { group: 'Sales', label: 'Revenue won', get: (r) => r.metrics.sales.revenue_won, kind: 'number', riseIsGood: true },
  { group: 'Sales', label: 'Pipeline value', get: (r) => r.metrics.sales.pipeline_value, kind: 'number', riseIsGood: true },
  { group: 'Sales', label: 'Cost per lead', get: (r) => r.metrics.sales.cost_per_lead, kind: 'number', riseIsGood: false },
  { group: 'Project delivery', label: 'On-time delivery', get: (r) => r.metrics.delivery.on_time_completion_rate, kind: 'rate', riseIsGood: true },
  { group: 'Project delivery', label: 'Budget variance', get: (r) => r.metrics.delivery.budget_variance, kind: 'number', riseIsGood: false },
  { group: 'Project delivery', label: 'Completed projects', get: (r) => r.metrics.delivery.completed_projects, kind: 'number', riseIsGood: true },
  { group: 'People', label: 'Attrition rate', get: (r) => r.metrics.people_ops.attrition_rate, kind: 'rate', riseIsGood: false },
  { group: 'People', label: 'Headcount', get: (r) => r.metrics.people_ops.active_headcount, kind: 'number', riseIsGood: true },
];

const has = (v: Value): v is number => typeof v === 'number' && Number.isFinite(v);
const show = (v: Value, kind: Kind) => (!has(v) ? 'n/a' : kind === 'rate' ? `${num(v * 100)}%` : num(v));
const keyOf = (r: Run) => `${r.period_start}_${r.period_end}`;

/** "Q2 2025" for a whole calendar quarter, otherwise the dates. */
function periodName(r: Run): string {
  const year = r.period_start.slice(0, 4);
  const quarters = [['01-01', '03-31'], ['04-01', '06-30'], ['07-01', '09-30'], ['10-01', '12-31']];
  const q = quarters.findIndex(([s, e]) => r.period_start === `${year}-${s}` && r.period_end === `${year}-${e}`);
  return q >= 0 ? `Q${q + 1} ${year}` : fmtRange(r.period_start, r.period_end);
}

const length = (r: Run) => (Date.parse(r.period_end) - Date.parse(r.period_start)) / 86_400_000 + 1;

/** Difference in the unit that is shown, rounded so tiny floating-point noise reads as no change. */
function difference(now: Value, before: Value, kind: Kind): number | null {
  if (!has(now) || !has(before)) return null;
  return Math.round((now - before) * (kind === 'rate' ? 100 : 1) * 100) / 100;
}

function sentence(run: Run, other: Run): string {
  const now = run.metrics.sales.win_rate;
  const before = other.metrics.sales.win_rate;
  const name = periodName(other);
  const d = difference(now, before, 'rate');
  if (d === null) return `Win rate cannot be compared with ${name} because a figure is missing.`;
  if (d === 0) return `Win rate was unchanged at ${show(now, 'rate')} compared with ${name}.`;
  return `Win rate ${d > 0 ? 'improved' : 'fell'} from ${show(before, 'rate')} to ${show(now, 'rate')} compared with ${name}.`;
}

/** Bar length in percent. Rates use a 0–100 scale; other figures are scaled to the larger of the two. */
function width(v: Value, other: Value, kind: Kind): number {
  if (!has(v)) return 0;
  if (kind === 'rate') return Math.min(Math.abs(v) * 100, 100);
  const max = Math.max(Math.abs(v), has(other) ? Math.abs(other) : 0);
  return max === 0 ? 0 : (Math.abs(v) / max) * 100;
}

function compareKpi(k: Kpi, run: Run, other: Run) {
  const now = k.get(run);
  const before = k.get(other);
  const d = difference(now, before, k.kind);
  const tone = d === null ? 'none' : d === 0 ? 'same' : d > 0 === k.riseIsGood ? 'good' : 'bad';
  return { ...k, now, before, d, tone };
}

type Row = ReturnType<typeof compareKpi>;

function Change({ row }: { row: Row }) {
  if (row.d === null) return null;
  return (
    <span className={`vs-chip ${row.tone}`}>
      {row.d === 0 ? (
        'No change'
      ) : (
        <>
          <span aria-hidden="true">{row.d > 0 ? '▲' : '▼'}</span>
          <span className="sr-only">{row.d > 0 ? 'Up' : 'Down'}</span> {num(Math.abs(row.d))}
          {row.kind === 'rate' && (Math.abs(row.d) === 1 ? ' point' : ' points')}
        </>
      )}
    </span>
  );
}

function Bar({ name, value, other, kind, past }: { name: string; value: Value; other: Value; kind: Kind; past?: boolean }) {
  return (
    <div className={`vs-bar${past ? ' past' : ''}`}>
      <span className="vs-bar-name">{name}</span>
      <span className="vs-track">
        <span style={{ width: `${width(value, other, kind)}%` }} />
      </span>
      <span className="vs-bar-value">{show(value, kind)}</span>
    </div>
  );
}

export function ComparePeriods({ run, runs }: { run: Run; runs: Run[] }) {
  const [chosen, setChosen] = useStored<string>('ops-compare', '');

  // One entry per period (the newest report), leaving out the period on screen.
  const options = new Map<string, Run>();
  for (const r of [...runs].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    if (keyOf(r) !== keyOf(run) && !options.has(keyOf(r))) options.set(keyOf(r), r);
  }
  const list = [...options.values()].sort((a, b) => b.period_end.localeCompare(a.period_end) || b.period_start.localeCompare(a.period_start));
  const other = options.get(chosen);
  const rows = other ? KPIS.map((k) => compareKpi(k, run, other)) : [];
  const count = (tone: string) => rows.filter((r) => r.tone === tone).length;

  return (
    <>
      <section className="card vs">
        <label className="vs-pick">
          Compare with
          <select value={other ? chosen : ''} onChange={(e) => setChosen(e.target.value)} disabled={list.length === 0}>
            <option value="">{list.length === 0 ? 'No other saved reports' : 'None'}</option>
            {list.map((r) => (
              <option key={keyOf(r)} value={keyOf(r)}>
                {r.period_label}: {fmtRange(r.period_start, r.period_end)}
              </option>
            ))}
          </select>
        </label>

        {other ? (
          <>
            <p className="vs-sentence" aria-live="polite">{sentence(run, other)}</p>
            <p className="vs-tally">
              <span className="vs-chip good">{count('good')} better</span>
              <span className="vs-chip bad">{count('bad')} worse</span>
              <span className="vs-chip same">{count('same')} unchanged</span>
              {count('none') > 0 && <span className="vs-chip none">{count('none')} n/a</span>}
            </p>
            {length(run) !== length(other) && (
              <p className="muted small">
                These periods are different lengths ({length(run)} and {length(other)} days), so totals are not like for like.
              </p>
            )}
          </>
        ) : (
          <p className="muted">
            {list.length === 0
              ? 'Generate a report for another period to compare it with this one.'
              : 'Choose a saved report to see what changed.'}
          </p>
        )}
      </section>

      {other && (
        <div className="vs-groups">
          {GROUPS.map((g) => (
            <section key={g} className="card">
              <h2>{g}</h2>
              <ul className="vs-rows">
                {rows
                  .filter((r) => r.group === g)
                  .map((r) => (
                    <li key={r.label}>
                      <p className="vs-row-head">
                        <strong>{r.label}</strong>
                        <Change row={r} />
                      </p>
                      <Bar name="Now" value={r.now} other={r.before} kind={r.kind} />
                      <Bar name="Before" value={r.before} other={r.now} kind={r.kind} past />
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
