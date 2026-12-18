import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { GLOSSARY, type GlossKey } from '../lib/glossary';

/* ---------- small hooks ---------- */

export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

export function useStored<T extends string>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      return (localStorage.getItem(key) as T | null) ?? initial;
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (v: T) => {
      setValue(v);
      try {
        localStorage.setItem(key, v);
      } catch {
        /* storage can be unavailable; the choice then lasts for this visit only */
      }
    },
    [key],
  );
  return [value, set];
}

export type ThemeMode = 'system' | 'light' | 'dark';

export function useTheme(): [ThemeMode, (m: ThemeMode) => void] {
  const [mode, setMode] = useStored<ThemeMode>('ops-theme', 'system');
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    if (mode !== 'system') return;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [mode]);
  return [mode, setMode];
}

/* ---------- icons ---------- */

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.6" />
        <rect x="14" y="3" width="7" height="7" rx="1.6" />
        <rect x="3" y="14" width="7" height="7" rx="1.6" />
        <rect x="14" y="14" width="7" height="7" rx="1.6" />
      </>
    ),
    trend: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
    layers: <path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" />,
    users: (
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3.2 3.2 0 010 5.6M18 14.4c1.9.8 3 2.7 3 5.6" />
      </>
    ),
    shield: <path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6l8-3zM9 12l2.2 2.2L15.5 10" />,
    calendar: (
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="2.4" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </>
    ),
    chart: <path d="M5 19V11M12 19V5M19 19v-6" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    x: <path d="M6 6l12 12M18 6L6 18" />,
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
      </>
    ),
    moon: <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />,
    monitor: (
      <>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </>
    ),
    chevron: <path d="M6 9.5l6 6 6-6" />,
    check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
    sliders: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 4.5v5M7 14.5v5" />,
    left: <path d="M14.5 6l-6 6 6 6" />,
    right: <path d="M9.5 6l6 6-6 6" />,
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    print: (
      <>
        <path d="M7 9V3.5h10V9M7 17H4.5v-6.5A1.5 1.5 0 016 9h12a1.5 1.5 0 011.5 1.5V17H17" />
        <rect x="7" y="14" width="10" height="6.5" rx="1" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

/* ---------- plain-English help ---------- */

// When on, every label also shows its plain-English meaning underneath.
export const ExplainContext = createContext(false);

export function Hint({ k }: { k: GlossKey }) {
  const g = GLOSSARY[k];
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);

  const show = () => {
    const el = btn.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.min(280, window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left + r.width / 2 - width / 2, window.innerWidth - width - 8));
    const above = r.bottom + 170 > window.innerHeight && r.top > 180;
    setPos({ left, top: above ? r.top - 8 : r.bottom + 8, above });
  };
  const hide = () => setPos(null);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setPos(null);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', key);
    };
  }, [pos]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="hint-btn"
        aria-label={`What does “${g.term}” mean?`}
        aria-describedby={pos ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.stopPropagation();
          pos ? hide() : show();
        }}
      >
        i
      </button>
      {pos &&
        createPortal(
          <div
            role="tooltip"
            id={id}
            className="hint-pop"
            style={{ left: pos.left, top: pos.top, transform: pos.above ? 'translateY(-100%)' : undefined }}
          >
            <p className="hint-term">{g.term}</p>
            <p>{g.plain}</p>
            {'how' in g && <p className="hint-how">{g.how}</p>}
          </div>,
          document.body,
        )}
    </>
  );
}

export function Label({ k, children }: { k: GlossKey; children?: ReactNode }) {
  const explain = useContext(ExplainContext);
  const g = GLOSSARY[k];
  return (
    <span className="lab">
      <span className="lab-row">
        <span>{children ?? g.term}</span>
        <Hint k={k} />
      </span>
      {explain && (
        <span className="lab-plain">
          {g.plain}
          {'how' in g ? ` ${g.how}` : ''}
        </span>
      )}
    </span>
  );
}

/* ---------- building blocks ---------- */

export function Stat({ k, label, value, sub }: { k: GlossKey; label?: string; value: string; sub?: string }) {
  return (
    <div className="stat">
      <p className="stat-label">
        <Label k={k}>{label}</Label>
      </p>
      <p className="stat-value">{value}</p>
      {sub && <p className="stat-sub">{sub}</p>}
    </div>
  );
}

export function Tile({ k, title, wide, children }: { k: GlossKey; title?: string; wide?: boolean; children: ReactNode }) {
  return (
    <figure className={`tile${wide ? ' tile-wide' : ''}`}>
      <figcaption>
        <Label k={k}>{title}</Label>
      </figcaption>
      {children}
    </figure>
  );
}

export function Meter({ value, label }: { value: number | null; label: string }) {
  const total = 10;
  const filled = value === null || Number.isNaN(value) ? 0 : Math.round(Math.max(0, Math.min(1, value)) * total);
  return (
    <div
      className="meter"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === null ? undefined : Math.round(value * 100)}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < filled ? 'on' : ''} />
      ))}
    </div>
  );
}

// A simple proportional bar with a legend, for places where a full chart would be too heavy.
export function Split({ items }: { items: { label: string; value: number; color: string }[] }) {
  const data = items.filter((i) => i.value > 0);
  return (
    <div className="stacked">
      <div className="split" role="img" aria-label={items.map((i) => `${i.label} ${i.value}`).join(', ')}>
        {data.map((i) => (
          <span key={i.label} style={{ flexGrow: i.value, background: i.color }} title={`${i.label}: ${i.value}`} />
        ))}
      </div>
      <p className="split-legend">
        {items.map((i) => (
          <span key={i.label}>
            <i className="swatch" style={{ background: i.color }} /> {i.label} {i.value}
          </span>
        ))}
      </p>
    </div>
  );
}
