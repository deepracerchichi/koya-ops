import type { Run } from '../types';

export interface Compare {
  /** The period just before the one on screen. */
  range: { start: string; end: string };
  /** The saved report for that period, if one has been generated. */
  run?: Run;
  /** Opens that period so its report can be generated. */
  open?: () => void;
}

const DAY = 86_400_000;
const parse = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Whole calendar months step back by months; anything else steps back by the same number of days. */
export function previousRange(start: string, end: string) {
  const s = new Date(parse(start));
  const after = new Date(parse(end) + DAY);
  const prevEnd = parse(start) - DAY;
  if (s.getUTCDate() === 1 && after.getUTCDate() === 1) {
    const months = (after.getUTCFullYear() - s.getUTCFullYear()) * 12 + after.getUTCMonth() - s.getUTCMonth();
    return { start: iso(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() - months, 1)), end: iso(prevEnd) };
  }
  return { start: iso(prevEnd - (parse(end) - parse(start))), end: iso(prevEnd) };
}

/** Change in win rate, in percentage points. Null when either side has no figure. */
export function winRateChange(now: Run, before?: Run): number | null {
  const a = now.metrics.sales.win_rate;
  const b = before?.metrics.sales.win_rate;
  return a === null || b === null || b === undefined ? null : Math.round((a - b) * 100);
}

export function changeText(points: number): string {
  if (points === 0) return 'No change';
  const n = Math.abs(points);
  return `${points > 0 ? '▲ Up' : '▼ Down'} ${n} ${n === 1 ? 'point' : 'points'}`;
}
