import { useEffect, useState } from 'react';
import { num, pct } from '../lib/format';
import { loadExits, loadOwnerLoad, type Result } from '../lib/supabase';
import { Tile } from './ui';
import type { Run } from '../types';

function useView<T>(loader: (id: string) => { promise: Promise<Result<T>>; result?: Result<T> }, runId: string) {
  const [state, setState] = useState(() => ({ runId, result: loader(runId).result }));

  useEffect(() => {
    let live = true;
    void loader(runId).promise.then((result) => live && setState({ runId, result }));
    return () => {
      live = false;
    };
  }, [loader, runId]);

  // Never show the previous report's rows while the next one loads.
  const result = state.runId === runId ? state.result : loader(runId).result;
  return result ?? ({ status: 'loading' } as const);
}

const Note = ({ children }: { children: string }) => (
  <p className="muted" role="status">
    {children}
  </p>
);

const list = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

function exitsSentence(rows: { name: string; exits: number }[], total: number) {
  const top = rows[0].exits;
  const leaders = rows.filter((r) => r.exits === top).map((r) => r.name);
  if (leaders.length > 1) return `${list(leaders)} had the most exits, with ${top} of ${total} each.`;
  if (total === 1) return `The only exit was in ${leaders[0]}.`;
  if (top === total) return `All ${total} exits were in ${leaders[0]}.`;
  return `${top} of ${total} exits were in ${leaders[0]}.`;
}

export function ExitsByDepartment({ run }: { run: Run }) {
  const result = useView(loadExits, run.id);
  const { exits: reported, headcount_by_department: headcount = {} } = run.metrics.people_ops;

  const body = () => {
    if (result.status === 'loading') return <Note>Loading…</Note>;
    if (result.status === 'error') return <Note>Not available for this report</Note>;

    const found = new Map(result.rows.map((r) => [r.department, Number(r.exits)]));
    const total = [...found.values()].reduce((a, b) => a + b, 0);
    if (total === 0) {
      // Only say "no exits" when the report itself agrees; otherwise the detail is missing.
      return <Note>{reported === 0 ? 'There were no exits in this period.' : 'Not available for this report'}</Note>;
    }

    const rows = [...new Set([...Object.keys(headcount), ...found.keys()])]
      .map((name) => ({ name, exits: found.get(name) ?? 0, people: headcount[name] as number | undefined }))
      .sort((a, b) => b.exits - a.exits || a.name.localeCompare(b.name));
    const max = rows[0].exits;

    return (
      <>
        <p className="panel-lead">{exitsSentence(rows, total)}</p>
        <ul className="rank">
          {rows.map((r) => (
            <li key={r.name}>
              <p className="rank-head">
                <strong>{r.name}</strong>
                <span>
                  {num(r.exits)} {r.exits === 1 ? 'exit' : 'exits'}
                </span>
              </p>
              <div className="rank-track" aria-hidden="true">
                <span className="risk" style={{ width: `${(r.exits / max) * 100}%` }} />
              </div>
              <p className="muted small">
                {pct(r.exits / total)} of all exits · headcount {r.people === undefined ? 'n/a' : num(r.people)}
              </p>
            </li>
          ))}
        </ul>
        {reported !== null && reported !== total && (
          <p className="muted small">
            This breakdown adds up to {total}, but the report total is {reported}.
          </p>
        )}
      </>
    );
  };

  return (
    <Tile k="exits_by_dept" wide>
      {body()}
    </Tile>
  );
}

export function OwnerLoad({ run }: { run: Run }) {
  const result = useView(loadOwnerLoad, run.id);
  const reported = run.metrics.delivery.active_projects;

  const body = () => {
    if (result.status === 'loading') return <Note>Loading…</Note>;
    if (result.status === 'error') return <Note>Not available for this report</Note>;

    const rows = result.rows
      .map((r) => ({ owner: r.owner, active: Number(r.active_projects), blocked: Number(r.blocked_projects) }))
      .sort((a, b) => b.active - a.active || b.blocked - a.blocked || a.owner.localeCompare(b.owner));
    if (rows.length === 0) {
      return <Note>{reported === 0 ? 'There are no active projects.' : 'Not available for this report'}</Note>;
    }

    const total = rows.reduce((a, r) => a + r.active, 0);
    const average = total / rows.length;
    const max = Math.max(rows[0].active, 1);
    const above = rows.filter((r) => r.active > average).map((r) => r.owner);

    return (
      <>
        <p className="panel-lead">
          {above.length === 0
            ? `No one is above the average of ${num(average, 1)} active projects.`
            : `${list(above)} ${above.length === 1 ? 'is' : 'are'} carrying the most active projects (above the average of ${num(average, 1)}).`}
        </p>
        <ol className="rank">
          {rows.map((r) => (
            <li key={r.owner} className={r.active > average ? 'high' : undefined}>
              <p className="rank-head">
                <strong>{r.owner}</strong>
                <span>
                  {num(r.active)} active · {num(r.blocked)} blocked
                </span>
              </p>
              <div className="rank-track" aria-hidden="true">
                <span style={{ width: `${((r.active - r.blocked) / max) * 100}%` }} />
                <span className="risk" style={{ width: `${(r.blocked / max) * 100}%` }} />
              </div>
              {r.active > average && <p className="rank-flag">Carrying the most active projects</p>}
            </li>
          ))}
        </ol>
        <p className="muted small">Red is the blocked part of each owner’s active projects.</p>
        {reported !== null && reported !== total && (
          <p className="muted small">
            These owners add up to {total} active projects, but the report total is {reported}.
          </p>
        )}
      </>
    );
  };

  return (
    <Tile k="owner_load" wide>
      {body()}
    </Tile>
  );
}
