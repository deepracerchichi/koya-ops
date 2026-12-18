import { changeText, winRateChange, type Compare } from '../lib/compare';
import { fmtRange, num, pct } from '../lib/format';
import type { Run } from '../types';

export function WinRateChange({ run, compare }: { run: Run; compare: Compare }) {
  const points = winRateChange(run, compare.run);
  const rows = [
    { label: 'Previous period', range: compare.range, data: compare.run },
    { label: 'This period', range: { start: run.period_start, end: run.period_end }, data: run },
  ];

  return (
    <figure className="tile tile-wide">
      <figcaption>Has win rate improved?</figcaption>
      {points !== null && (
        <p className={`change${points > 0 ? ' up' : points < 0 ? ' down' : ''}`}>{changeText(points)}</p>
      )}
      {compare.run ? (
        <ul className="compare">
          {rows.map(({ label, range, data }) => {
            const s = data!.metrics.sales;
            return (
              <li key={label}>
                <p className="compare-head">
                  <span>
                    <strong>{label}</strong> <span className="muted small">{fmtRange(range.start, range.end)}</span>
                  </span>
                  <strong>{pct(s.win_rate)}</strong>
                </p>
                <div className="compare-track">
                  <span style={{ width: `${(s.win_rate ?? 0) * 100}%` }} />
                </div>
                <p className="muted small">
                  {num(s.closed_won)} won, {num(s.closed_lost)} lost
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          <p className="muted">
            There is no saved report for {fmtRange(compare.range.start, compare.range.end)}, so there is nothing to
            compare with yet.
          </p>
          {compare.open && (
            <button type="button" className="btn compare-btn" onClick={compare.open}>
              Open that period
            </button>
          )}
        </>
      )}
    </figure>
  );
}
