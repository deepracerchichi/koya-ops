import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { configured, fetchRuns } from './supabase';
import { fmtDate, fmtDateTime, fmtRange } from './format';
import { DeliveryPage, Overview, PeoplePage, QualityPage, SalesPage, type Page } from './pages';
import { ExplainContext, Icon, useMedia, useStored, useTheme, type ThemeMode } from './ui';
import { PrintReport } from './PrintReport';
import type { Run } from './types';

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

const PAGES: { id: Page; label: string; short: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', short: 'Overview', icon: 'grid' },
  { id: 'sales', label: 'Sales', short: 'Sales', icon: 'trend' },
  { id: 'delivery', label: 'Project delivery', short: 'Delivery', icon: 'layers' },
  { id: 'people', label: 'People operations', short: 'People', icon: 'users' },
  { id: 'quality', label: 'Data quality', short: 'Quality', icon: 'shield' },
];

// Optional: lets the dashboard ask the n8n workflow to build a report for a range that has none yet.
const WEBHOOK = import.meta.env.VITE_N8N_WEBHOOK_URL as string | undefined;
const WEBHOOK_TOKEN = import.meta.env.VITE_N8N_WEBHOOK_TOKEN as string | undefined;

interface Range {
  start: string;
  end: string;
}

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; runs: Run[] };

type Gen = { status: 'idle' } | { status: 'running' } | { status: 'failed'; message: string };

const sameRange = (a: Range, b: Range) => a.start === b.start && a.end === b.end;
const presetFor = (r: Range) => PRESETS.find((p) => sameRange(p, r));
const rangeKey = (r: Range) => `${r.start}_${r.end}`;
const hashOf = (page: Page, r: Range) => `#/${page}/${rangeKey(r)}`;
const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

// The address holds the page and the date range, so a link opens exactly what was on screen.
function parseHash(): { page: Page; range: Range } {
  const h = window.location.hash.slice(1);
  const m = h.match(/^\/(overview|sales|delivery|people|quality)\/(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/);
  if (m) return { page: m[1] as Page, range: { start: m[2], end: m[3] } };
  const legacy = h.match(/^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/);
  if (legacy) return { page: 'overview', range: { start: legacy[1], end: legacy[2] } };
  return { page: 'overview', range: { start: PRESETS[0].start, end: PRESETS[0].end } };
}

function validate(r: Range): string | null {
  if (!r.start || !r.end) return 'Choose both a start and an end date.';
  if (r.start > r.end) return 'The start date must be on or before the end date.';
  if (r.start < DATA_MIN || r.end > DATA_MAX)
    return `The source data covers ${fmtDate(DATA_MIN)} to ${fmtDate(DATA_MAX)}. Choose dates inside that range.`;
  return null;
}

export default function App() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [route, setRoute] = useState(parseHash);
  const [panelOpen, setPanelOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [gen, setGen] = useState<Gen>({ status: 'idle' });
  const [side, setSide] = useStored<'open' | 'closed'>('ops-side', 'open');
  const [explain, setExplain] = useStored<'on' | 'off'>('ops-explain', 'off');
  const [theme, setTheme] = useTheme();
  const [printing, setPrinting] = useState(false);
  const mobile = useMedia('(max-width: 960px)');
  const alive = useRef(true);

  const view = route.range;
  const page = route.page;
  const collapsed = side === 'closed';

  const refresh = useCallback(async (): Promise<Run[]> => {
    const runs = await fetchRuns();
    if (alive.current) setLoad({ status: 'ready', runs });
    return runs;
  }, []);

  useEffect(() => {
    alive.current = true;
    if (!configured) {
      setLoad({
        status: 'error',
        message:
          'The Supabase address and public key are not set. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see README).',
      });
    } else {
      refresh().catch((e: Error) => alive.current && setLoad({ status: 'error', message: e.message }));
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
    const seen = new Map<string, Range>();
    for (const r of [...runs].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      const rg = { start: r.period_start, end: r.period_end };
      if (!presetFor(rg) && !seen.has(rangeKey(rg))) seen.set(rangeKey(rg), rg);
    }
    return [...seen.values()].slice(0, 6);
  }, [runs]);

  const navigate = (p: Page, r: Range) => {
    window.location.hash = hashOf(p, r);
    setRoute({ page: p, range: r });
  };
  const choose = (r: Range) => {
    navigate(page, r);
    setGen({ status: 'idle' });
    setPanelOpen(false);
    setMenuOpen(false);
  };
  const go = (p: Page) => {
    navigate(p, view);
    setMenuOpen(false);
  };

  // Each tab is its own page, so start at the top when switching.
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${PAGES.find((p) => p.id === page)?.label ?? 'Report'}, Operations report`;
  }, [page]);

  useEffect(() => {
    if (!panelOpen && !menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPanelOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panelOpen, menuOpen]);

  useEffect(() => {
    if (!mobile) setMenuOpen(false);
  }, [mobile]);

  const generate = async (r: Range) => {
    if (!WEBHOOK) return;
    const known = new Set(
      runs.filter((x) => x.period_start === r.start && x.period_end === r.end).map((x) => x.id),
    );
    setGen({ status: 'running' });
    try {
      const u = new URL(WEBHOOK);
      u.searchParams.set('start', r.start);
      u.searchParams.set('end', r.end);
      u.searchParams.set('label', presetFor(r)?.label ?? 'Custom range');
      if (WEBHOOK_TOKEN) u.searchParams.set('token', WEBHOOK_TOKEN);
      // no-cors: the request is sent, and completion is detected by watching Supabase for the new report.
      await fetch(u.toString(), { mode: 'no-cors' });
    } catch {
      setGen({ status: 'failed', message: 'Could not reach the workflow. Check the webhook address.' });
      return;
    }
    const deadline = Date.now() + 150_000;
    while (alive.current && Date.now() < deadline) {
      await sleep(4000);
      try {
        const fresh = await refresh();
        if (fresh.some((x) => x.period_start === r.start && x.period_end === r.end && !known.has(x.id))) {
          if (alive.current) setGen({ status: 'idle' });
          return;
        }
      } catch {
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

  const period = (
    <PeriodControl
      activeLabel={activePreset?.label}
      panelOpen={panelOpen}
      onPreset={choose}
      onCustom={() => setPanelOpen((o) => !o)}
      stacked={mobile}
    />
  );
  const customPanel = panelOpen && (
    <CustomPanel key={rangeKey(view)} initial={view} recent={recent} inline={mobile} onShow={choose} />
  );
  useEffect(() => {
    if (!printing) return;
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

  const tools = (
    <div className="tools">
      <ExplainSwitch on={explain === 'on'} onChange={(v) => setExplain(v ? 'on' : 'off')} />
      <button type="button" className="print-btn" disabled={!run || printing} onClick={() => setPrinting(true)}>
        <Icon name="print" size={16} />
        Print report
      </button>
      <ThemeToggle mode={theme} onChange={setTheme} />
    </div>
  );

  return (
    <ExplainContext.Provider value={explain === 'on'}>
      {printing && run && <PrintReport run={run} />}
      <div className={`shell${collapsed && !mobile ? ' is-collapsed' : ''}`}>
        {!mobile && (
          <aside className="side" aria-label="Report navigation">
            <div className="side-brand">
              <span className="logo" aria-hidden="true">
                <Icon name="chart" size={20} />
              </span>
              <div className="side-title">
                <p className="side-name">Operations report</p>
                <p className="side-sub">Koya Talent</p>
              </div>
              <button
                type="button"
                className="icon-btn side-toggle"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
                onClick={() => setSide(collapsed ? 'open' : 'closed')}
              >
                <Icon name={collapsed ? 'right' : 'left'} size={18} />
              </button>
            </div>

            <nav className="side-nav" aria-label="Pages">
              <p className="side-group">Report</p>
              <ul>
                {PAGES.map((n) => (
                  <li key={n.id}>
                    <a
                      className="nav-item"
                      href={hashOf(n.id, view)}
                      title={collapsed ? n.label : undefined}
                      aria-label={collapsed ? n.label : undefined}
                      aria-current={page === n.id ? 'page' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        go(n.id);
                      }}
                    >
                      <Icon name={n.icon} />
                      <span className="nav-text">{n.label}</span>
                      {n.id === 'quality' && run && noteTotal > 0 && <span className="badge">{noteTotal}</span>}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="side-foot">
              <div className="run-card">
                <p className="run-title">Showing</p>
                <p className="run-period">{run ? run.period_label : 'No report'}</p>
                <p className="run-range">{fmtRange(view.start, view.end)}</p>
                {run && (
                  <dl className="run-meta">
                    <div>
                      <dt>Report run</dt>
                      <dd>{fmtDateTime(run.created_at)}</dd>
                    </div>
                    <div>
                      <dt>Written by</dt>
                      <dd>{run.model ?? 'AI model'}</dd>
                    </div>
                  </dl>
                )}
              </div>
              <p className="side-note">
                Source data covers {fmtDate(DATA_MIN)} to {fmtDate(DATA_MAX)}.
              </p>
            </div>
          </aside>
        )}

        <div className="content">
          {mobile ? (
            <header className="mbar">
              <div className="mbar-row">
                <span className="logo sm" aria-hidden="true">
                  <Icon name="chart" size={18} />
                </span>
                <div className="mbar-title">
                  <p className="mbar-page">{pageLabel}</p>
                  <p className="mbar-period">
                    {activePreset?.label ?? 'Custom range'}, {fmtRange(view.start, view.end)}
                  </p>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                  aria-expanded={menuOpen}
                  aria-controls="mobile-menu"
                  onClick={() => setMenuOpen((o) => !o)}
                >
                  <Icon name={menuOpen ? 'x' : 'menu'} size={22} />
                </button>
              </div>
              {menuOpen && (
                <div className="sheet" id="mobile-menu">
                  <p className="sheet-h">Reporting period</p>
                  {period}
                  {customPanel}
                  <p className="sheet-h">Appearance and help</p>
                  {tools}
                </div>
              )}
            </header>
          ) : (
            <header className="topbar">
              <div className="topbar-row">
                {period}
                {tools}
              </div>
              {customPanel}
            </header>
          )}

          <main className="main">
            {load.status === 'loading' && <p className="status">Loading reports…</p>}

            {load.status === 'error' && (
              <div className="status card" role="alert">
                <h1>Reports could not be loaded</h1>
                <p>{load.message}</p>
                <p className="muted">
                  Check that the project URL and public key are correct, and that the read-only policy on report_runs is
                  in place.
                </p>
              </div>
            )}

            {load.status === 'ready' && run && (
              <>
                {page === 'overview' && <Overview run={run} go={go} />}
                {page === 'sales' && <SalesPage run={run} />}
                {page === 'delivery' && <DeliveryPage run={run} />}
                {page === 'people' && <PeoplePage run={run} />}
                {page === 'quality' && <QualityPage run={run} />}
                <footer className="foot">
                  <p>
                    Figures are calculated in the workflow from the source data. The summary, risks and actions were
                    written by {run.model ?? 'an AI model'} from those figures. Report run {fmtDateTime(run.created_at)}.
                  </p>
                </footer>
              </>
            )}

            {load.status === 'ready' && !run && (
              <Empty range={view} gen={gen} canGenerate={Boolean(WEBHOOK)} onGenerate={() => generate(view)} />
            )}
          </main>
        </div>

        {mobile && (
          <nav className="tabbar" aria-label="Pages">
            {PAGES.map((n) => (
              <button
                key={n.id}
                type="button"
                aria-current={page === n.id ? 'page' : undefined}
                onClick={() => go(n.id)}
              >
                <Icon name={n.icon} />
                <span>{n.short}</span>
              </button>
            ))}
          </nav>
        )}
      </div>
    </ExplainContext.Provider>
  );
}

function PeriodControl({
  activeLabel,
  panelOpen,
  onPreset,
  onCustom,
  stacked,
}: {
  activeLabel?: string;
  panelOpen: boolean;
  onPreset: (r: Range) => void;
  onCustom: () => void;
  stacked: boolean;
}) {
  return (
    <div className={`seg${stacked ? ' seg-stack' : ''}`} role="group" aria-label="Reporting period">
      {PRESETS.map((p) => (
        <button key={p.label} type="button" aria-pressed={activeLabel === p.label} onClick={() => onPreset(p)}>
          {p.label}
        </button>
      ))}
      <button
        type="button"
        aria-pressed={!activeLabel}
        aria-expanded={panelOpen}
        aria-controls="custom-panel"
        onClick={onCustom}
      >
        <Icon name="calendar" size={15} />
        Custom range
      </button>
    </div>
  );
}

function ThemeToggle({ mode, onChange }: { mode: ThemeMode; onChange: (m: ThemeMode) => void }) {
  const opts: { id: ThemeMode; label: string; icon: string }[] = [
    { id: 'system', label: 'Match device', icon: 'monitor' },
    { id: 'light', label: 'Light', icon: 'sun' },
    { id: 'dark', label: 'Dark', icon: 'moon' },
  ];
  return (
    <div className="theme" role="group" aria-label="Colour theme">
      {opts.map((o) => (
        <button key={o.id} type="button" aria-pressed={mode === o.id} aria-label={o.label} title={o.label} onClick={() => onChange(o.id)}>
          <Icon name={o.icon} size={16} />
        </button>
      ))}
    </div>
  );
}

function ExplainSwitch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => onChange(!on)} title="Show a plain-English meaning under every figure">
      <span className="switch-track">
        <span className="switch-dot" />
      </span>
      Plain English
    </button>
  );
}

function CustomPanel({
  initial,
  recent,
  inline,
  onShow,
}: {
  initial: Range;
  recent: Range[];
  inline: boolean;
  onShow: (r: Range) => void;
}) {
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = validate({ start, end });
    setError(err);
    if (!err) onShow({ start, end });
  };

  return (
    <div className={`panel${inline ? ' panel-inline' : ''}`} id="custom-panel">
      <form className="panel-inner" onSubmit={submit} noValidate>
        <label className="field">
          From
          <input type="date" value={start} min={DATA_MIN} max={DATA_MAX} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field">
          To
          <input type="date" value={end} min={DATA_MIN} max={DATA_MAX} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <button type="submit" className="btn">
          Show report
        </button>
        {recent.length > 0 && (
          <div className="recent">
            <span className="muted small">Already generated</span>
            <ul>
              {recent.map((r) => (
                <li key={rangeKey(r)}>
                  <button type="button" className="chip" onClick={() => onShow(r)}>
                    {fmtRange(r.start, r.end)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

function Empty({
  range,
  gen,
  canGenerate,
  onGenerate,
}: {
  range: Range;
  gen: Gen;
  canGenerate: boolean;
  onGenerate: () => void;
}) {
  const err = validate(range);
  return (
    <section className="status empty card" aria-live="polite">
      <h1>No report for this period yet</h1>
      <p className="range">{fmtRange(range.start, range.end)}</p>

      {err ? (
        <p className="form-error">{err}</p>
      ) : gen.status === 'running' ? (
        <>
          <div className="progress" role="progressbar" aria-label="Generating report">
            <span />
          </div>
          <p>Building the report. This usually takes under a minute, and the page updates when it is ready.</p>
        </>
      ) : canGenerate ? (
        <>
          <p>Generating it runs the workflow once, including one AI call.</p>
          <button type="button" className="btn" onClick={onGenerate}>
            Generate report
          </button>
          {gen.status === 'failed' && (
            <p className="form-error" role="alert">
              {gen.message}
            </p>
          )}
        </>
      ) : (
        <p>
          Run the n8n workflow with start <strong>{range.start}</strong> and end <strong>{range.end}</strong>, then
          reload this page.
        </p>
      )}
    </section>
  );
}

