import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { num, pct } from '../lib/format';
import { useMedia } from './ui';

export interface Seg {
  label: string;
  value: number;
  color: string;
}

export const PALETTE = ['var(--c1)', 'var(--c5)', 'var(--c2)', 'var(--c6)', 'var(--c3)', 'var(--c4)'];

const AXIS = { fill: 'var(--muted)', fontSize: 12.5 };

function useAnimate() {
  return !useMedia('(prefers-reduced-motion: reduce)');
}

/* tooltip card shared by every chart */
interface TipRow {
  name: string;
  value: string;
  color?: string;
}
function TipCard({ title, rows, plain }: { title?: string; rows: TipRow[]; plain?: string }) {
  return (
    <div className="tip">
      {title && <p className="tip-title">{title}</p>}
      {rows.map((r) => (
        <p className="tip-row" key={r.name}>
          {r.color && <i className="swatch" style={{ background: r.color }} />}
          <span>{r.name}</span>
          <b>{r.value}</b>
        </p>
      ))}
      {plain && <p className="tip-plain">{plain}</p>}
    </div>
  );
}

/* ---------- donut: hover a slice or a legend row to highlight, click a legend row to hide it ---------- */
export function Donut({
  segs,
  center,
  caption,
  plain,
}: {
  segs: Seg[];
  center: string;
  caption: string;
  plain?: (s: Seg) => string | undefined;
}) {
  const animate = useAnimate();
  const [hidden, setHidden] = useState<string[]>([]);
  const [hover, setHover] = useState<string | null>(null);
  const shown = segs.filter((s) => s.value > 0 && !hidden.includes(s.label));
  const total = shown.reduce((a, s) => a + s.value, 0);
  if (segs.every((s) => s.value <= 0)) return <p className="muted">No data for this period.</p>;

  const toggle = (label: string) =>
    setHidden((h) => (h.includes(label) ? h.filter((x) => x !== label) : h.length + 1 >= segs.length ? h : [...h, label]));

  return (
    <div className="donut">
      <div className="donut-chart">
        <ResponsiveContainer width="100%" height={190}>
          <PieChart>
            <Pie
              data={shown}
              dataKey="value"
              nameKey="label"
              innerRadius="64%"
              outerRadius="94%"
              paddingAngle={shown.length > 1 ? 2 : 0}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              isAnimationActive={animate}
              animationDuration={500}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              onMouseEnter={(_: any, i: number) => setHover(shown[i]?.label ?? null)}
              onMouseLeave={() => setHover(null)}
            >
              {shown.map((s) => (
                <Cell key={s.label} fill={s.color} fillOpacity={hover && hover !== s.label ? 0.3 : 1} />
              ))}
            </Pie>
            <Tooltip
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              content={({ active, payload }: any) => {
                if (!active || !payload?.length) return null;
                const s = payload[0].payload as Seg;
                return (
                  <TipCard
                    rows={[
                      { name: s.label, value: `${num(s.value)} (${Math.round((s.value / total) * 100)}%)`, color: s.color },
                    ]}
                    plain={plain?.(s)}
                  />
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center" aria-hidden="true">
          <b>{hidden.length ? num(total) : center}</b>
          <span>{caption}</span>
        </div>
      </div>
      <ul className="legend-list">
        {segs.map((s) => {
          const off = hidden.includes(s.label);
          return (
            <li key={s.label}>
              <button
                type="button"
                aria-pressed={!off}
                title={off ? 'Click to show again' : 'Click to hide'}
                onMouseEnter={() => setHover(s.label)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(s.label)}
                onBlur={() => setHover(null)}
                onClick={() => toggle(s.label)}
              >
                <i className="swatch" style={{ background: s.color }} />
                <span>{s.label}</span>
                <b>{num(s.value)}</b>
                <em>{off || total === 0 ? '' : `${Math.round((s.value / total) * 100)}%`}</em>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- gauge ---------- */
export function Gauge({ value, caption, plain }: { value: number | null; caption: string; plain?: string }) {
  const animate = useAnimate();
  const v = value === null || Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="gauge">
      <div className="gauge-chart">
        <ResponsiveContainer width="100%" height={140}>
          <RadialBarChart
            data={[{ name: caption, value: v }]}
            startAngle={180}
            endAngle={0}
            cx="50%"
            cy={128}
            innerRadius={96}
            outerRadius={118}
            barSize={22}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} angleAxisId={0} />
            <RadialBar
              dataKey="value"
              angleAxisId={0}
              cornerRadius={9}
              fill="var(--accent)"
              background={{ fill: 'var(--track)' }}
              isAnimationActive={animate}
              animationDuration={600}
            />
            <Tooltip
              cursor={false}
              content={() => <TipCard title={caption} rows={[{ name: 'Value', value: pct(value, 1), color: 'var(--accent)' }]} plain={plain} />}
            />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="gauge-center" aria-hidden="true">
          <b>{pct(value)}</b>
        </div>
      </div>
      <p className="big-sub">{caption}</p>
    </div>
  );
}

/* ---------- horizontal bars ---------- */
export function HBars({
  items,
  plain,
  unit = '',
}: {
  items: { label: string; value: number | null; color: string }[];
  plain?: (label: string) => string | undefined;
  unit?: string;
}) {
  const animate = useAnimate();
  const rows = items.filter((i) => i.value !== null && !Number.isNaN(i.value)) as { label: string; value: number; color: string }[];
  if (rows.length === 0) return <p className="muted">No data for this period.</p>;
  return (
    <ResponsiveContainer width="100%" height={rows.length * 52 + 8}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 64, bottom: 4, left: 0 }}>
        <XAxis type="number" hide domain={[0, 'dataMax']} />
        <YAxis type="category" dataKey="label" width={118} axisLine={false} tickLine={false} tick={AXIS} />
        <Tooltip
          cursor={{ fill: 'var(--track)', opacity: 0.45 }}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          content={({ active, payload }: any) => {
            if (!active || !payload?.length) return null;
            const r = payload[0].payload as { label: string; value: number; color: string };
            return <TipCard rows={[{ name: r.label, value: `${num(r.value)}${unit}`, color: r.color }]} plain={plain?.(r.label)} />;
          }}
        />
        <Bar dataKey="value" barSize={14} radius={8} isAnimationActive={animate} animationDuration={500}>
          {rows.map((r) => (
            <Cell key={r.label} fill={r.color} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(v: any) => num(Number(v))}
            style={{ fill: 'var(--text)', fontSize: 13, fontWeight: 600 }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ---------- grouped columns (projects by team) ---------- */
export function TeamColumns({ data }: { data: Record<string, { active: number; completed: number }> }) {
  const animate = useAnimate();
  const [off, setOff] = useState<string[]>([]);
  const rows = Object.entries(data ?? {}).map(([team, v]) => ({ team, Active: v.active, Completed: v.completed }));
  if (rows.length === 0) return <p className="muted">No data for this period.</p>;
  const series = [
    { key: 'Active', color: 'var(--c1)' },
    { key: 'Completed', color: 'var(--c4)' },
  ];
  const toggle = (k: string) => setOff((o) => (o.includes(k) ? o.filter((x) => x !== k) : o.length + 1 >= series.length ? o : [...o, k]));
  return (
    <div>
      <p className="legend">
        {series.map((s) => (
          <button key={s.key} type="button" className="legend-btn" aria-pressed={!off.includes(s.key)} onClick={() => toggle(s.key)}>
            <i className="swatch" style={{ background: s.color }} /> {s.key}
          </button>
        ))}
      </p>
      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barGap={4}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="team" axisLine={false} tickLine={false} tick={AXIS} />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={AXIS} width={44} />
          <Tooltip
            cursor={{ fill: 'var(--track)', opacity: 0.45 }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            content={({ active, payload, label }: any) =>
              active && payload?.length ? (
                <TipCard
                  title={String(label)}
                  rows={payload.map((p: { name: string; value: number; color: string }) => ({
                    name: p.name,
                    value: num(p.value),
                    color: p.color,
                  }))}
                />
              ) : null
            }
          />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[6, 6, 0, 0]} maxBarSize={34} hide={off.includes(s.key)} isAnimationActive={animate} animationDuration={500} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- stacked rows (data-quality notes, findings) ---------- */
export function StackedRows({
  rows,
  series,
  height,
  showLabels = true,
  onPick,
}: {
  rows: Record<string, string | number>[];
  series: { key: string; label: string; color: string }[];
  height: number;
  showLabels?: boolean;
  onPick?: (key: string) => void;
}) {
  const animate = useAnimate();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} layout="vertical" margin={{ top: 2, right: 8, bottom: 2, left: 0 }} barCategoryGap={showLabels ? '28%' : 0}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis type="category" dataKey="name" hide={!showLabels} width={140} axisLine={false} tickLine={false} tick={AXIS} />
        <Tooltip
          cursor={{ fill: 'var(--track)', opacity: 0.35 }}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          content={({ active, payload, label }: any) =>
            active && payload?.length ? (
              <TipCard
                title={showLabels ? String(label) : undefined}
                rows={payload.map((p: { dataKey: string; value: number; color: string }) => ({
                  name: series.find((s) => s.key === p.dataKey)?.label ?? p.dataKey,
                  value: num(p.value),
                  color: p.color,
                }))}
              />
            ) : null
          }
        />
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            stackId="a"
            fill={s.color}
            radius={i === series.length - 1 ? [0, 8, 8, 0] : 0}
            cursor={onPick ? 'pointer' : undefined}
            onClick={onPick ? () => onPick(s.key) : undefined}
            isAnimationActive={animate}
            animationDuration={500}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
