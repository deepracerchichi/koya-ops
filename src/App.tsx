import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { configured, fetchRuns, preloadPanels } from './lib/supabase';
import { fmtDate, fmtDateTime, fmtRange } from './lib/format';
import { DeliveryPage, Overview, PeoplePage, QualityPage, SalesPage, type Page } from './pages';
import { ExplainContext, Icon, useMedia, useStored, useTheme, type ThemeMode } from './components/ui';
import { PrintReport } from './components/PrintReport';
import type { Run } from './types';
import { previousRange, type Compare } from './lib/compare';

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
  const [open, setOpen] = useState<Menu>(null);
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

  const prevRange = previousRange(view.start, view.end);
  const prevRun = runs
    .filter((r) => r.period_start === prevRange.start && r.period_end === prevRange.end)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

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
    setOpen(null);
  };
  const go = (p: Page) => {
    navigate(p, view);
    setOpen(null);
  };

  // Each tab is its own page, so start at the top when switching.
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${PAGES.find((p) => p.id === page)?.label ?? 'Report'}, Operations report`;
  }, [page]);

  useEffect(() => {
    if (!mobile) return;
    // a sheet opened on a phone should not survive a rotate to desktop width
    return () => setOpen(null);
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

  const startPrint = () => {
    setOpen(null);
    if (!run) return;
    // Have the department and owner figures in hand before the pages are drawn.
    void preloadPanels(run.id).then(() => alive.current && setPrinting(true));
  };

  // Only offer a comparison when the earlier period is inside the source data.
  const compare: Compare | undefined =
    !validate(prevRange) ? { range: prevRange, run: prevRun, open: () => choose(prevRange) } : undefined;

  return (
    <ExplainContext.Provider value={explain === 'on'}>
      {printing && run && <PrintReport run={run} compare={compare && { range: compare.range, run: compare.run }} />}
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
          <header className={mobile ? 'mbar' : 'topbar'}>
            <div className="bar-row">
              {mobile ? (
                <h1 className="bar-title">{PAGES.find((p) => p.id === page)?.short}</h1>
              ) : (
                <p className="crumb">
                  Report <span aria-hidden="true">/</span> <strong>{pageLabel}</strong>
                </p>
              )}
              <div className="bar-actions">
                <PeriodMenu
                  view={view}
                  activeLabel={activePreset?.label}
                  recent={recent}
                  open={open === 'period'}
                  mobile={mobile}
                  setOpen={(o) => setOpen(o ? 'period' : null)}
                  onChoose={choose}
                />
                {!mobile && (
                  <button type="button" className="print-btn" disabled={!run || printing} onClick={startPrint}>
                    <Icon name="print" size={16} />
                    Print
                  </button>
                )}
                <SettingsMenu
                  open={open === 'settings'}
                  mobile={mobile}
                  setOpen={(o) => setOpen(o ? 'settings' : null)}
                  theme={theme}
                  setTheme={setTheme}
                  explain={explain === 'on'}
                  setExplain={(v) => setExplain(v ? 'on' : 'off')}
                  canPrint={Boolean(run) && !printing}
                  onPrint={startPrint}
                />
              </div>
            </div>
          </header>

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
                {page === 'overview' && <Overview run={run} go={go} compare={compare} runs={runs} />}
                {page === 'sales' && <SalesPage run={run} compare={compare} />}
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

type Menu = null | 'period' | 'settings';

/** A dropdown on desktop, a bottom sheet on phones. */
function Popover({
  open, onClose, mobile, title, align = 'left', trigger, children,
}: {
  open: boolean; onClose: () => void; mobile: boolean; title: string; align?: 'left' | 'right';
  trigger: React.ReactNode; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || mobile) return;
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', down);
    return () => document.removeEventListener('mousedown', down);
  }, [open, mobile, onClose]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !mobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open, mobile]);

  return (
    <div className="menu-wrap" ref={ref}>
      {trigger}
      {open && !mobile && (
        <div className={`pop pop-${align}`} role="dialog" aria-label={title}>
          {children}
        </div>
      )}
      {open && mobile &&
        createPortal(
          <div className="drawer-back" onMouseDown={onClose}>
            <div className="drawer" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
              <span className="drawer-grip" aria-hidden="true" />
              <div className="drawer-head">
                <h2>{title}</h2>
                <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
                  <Icon name="x" size={18} />
                </button>
              </div>
              {children}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function PeriodMenu({
  view, activeLabel, recent, open, mobile, setOpen, onChoose,
}: {
  view: Range; activeLabel?: string; recent: Range[]; open: boolean; mobile: boolean;
  setOpen: (o: boolean) => void; onChoose: (r: Range) => void;
}) {
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      mobile={mobile}
      title="Reporting period"
      trigger={
        <button
          type="button"
          className="period-btn"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Icon name="calendar" size={16} />
          <span className="period-text">
            <strong>{activeLabel ?? 'Custom range'}</strong>
            <span className="period-range">{fmtRange(view.start, view.end)}</span>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      }
    >
      <div className="opts" role="radiogroup" aria-label="Quick ranges">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            role="radio"
            aria-checked={activeLabel === p.label}
            className="opt"
            onClick={() => onChoose(p)}
          >
            <span className="opt-main">
              <strong>{p.label}</strong>
              <span className="muted small">{fmtRange(p.start, p.end)}</span>
            </span>
            {activeLabel === p.label && <Icon name="check" size={18} />}
          </button>
        ))}
      </div>
      <p className="pop-h">Custom range</p>
      <CustomRange key={rangeKey(view)} initial={view} recent={recent} onShow={onChoose} />
    </Popover>
  );
}

function SettingsMenu({
  open, mobile, setOpen, theme, setTheme, explain, setExplain, canPrint, onPrint,
}: {
  open: boolean; mobile: boolean; setOpen: (o: boolean) => void;
  theme: ThemeMode; setTheme: (m: ThemeMode) => void;
  explain: boolean; setExplain: (v: boolean) => void;
  canPrint: boolean; onPrint: () => void;
}) {
  const themes: { id: ThemeMode; label: string; icon: string }[] = [
    { id: 'system', label: 'Auto', icon: 'monitor' },
    { id: 'light', label: 'Light', icon: 'sun' },
    { id: 'dark', label: 'Dark', icon: 'moon' },
  ];
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      mobile={mobile}
      title="View options"
      align="right"
      trigger={
        <button
          type="button"
          className="icon-btn tall"
          aria-label="View options"
          aria-haspopup="dialog"
          aria-expanded={open}
          title="View options"
          onClick={() => setOpen(!open)}
        >
          <Icon name="sliders" size={19} />
        </button>
      }
    >
      <p className="pop-h">Appearance</p>
      <div className="theme-seg" role="group" aria-label="Colour theme">
        {themes.map((o) => (
          <button key={o.id} type="button" aria-pressed={theme === o.id} onClick={() => setTheme(o.id)}>
            <Icon name={o.icon} size={17} />
            {o.label}
          </button>
        ))}
      </div>

      <p className="pop-h">Reading</p>
      <button type="button" role="switch" aria-checked={explain} className="opt row-switch" onClick={() => setExplain(!explain)}>
        <span className="opt-main">
          <strong>Plain English</strong>
          <span className="muted small">Explain every figure in simple words</span>
        </span>
        <span className="switch-track"><span className="switch-dot" /></span>
      </button>

      {mobile && (
        <>
          <p className="pop-h">Share</p>
          <button type="button" className="opt" disabled={!canPrint} onClick={onPrint}>
            <span className="opt-main">
              <strong>Print report</strong>
              <span className="muted small">Print or save every page as a PDF</span>
            </span>
            <Icon name="print" size={18} />
          </button>
        </>
      )}
    </Popover>
  );
}

function CustomRange({ initial, recent, onShow }: { initial: Range; recent: Range[]; onShow: (r: Range) => void }) {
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
    <form className="range-form" onSubmit={submit} noValidate>
      <div className="range-fields">
        <label className="field">
          From
          <input type="date" value={start} min={DATA_MIN} max={DATA_MAX} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field">
          To
          <input type="date" value={end} min={DATA_MIN} max={DATA_MAX} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="btn block">Apply range</button>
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
    </form>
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

