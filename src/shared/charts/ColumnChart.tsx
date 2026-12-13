import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { linear, niceTicks } from './scale';

export interface Column {
  /** Full label for the tooltip and table. */
  label: string;
  /** Short label under the column (may be empty to skip it). */
  short: string;
  value: number;
}

const PAD = { top: 18, right: 8, bottom: 24, left: 32 };
const HEIGHT = 170;
const GAP = 2;

/** Column path with a 4 px rounded top (the data end) and a square base on the axis. */
function columnPath(x: number, w: number, top: number, base: number): string {
  const r = Math.min(4, w / 2, base - top);
  return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z`;
}

/**
 * One series of counts as columns from zero: values written above the columns when there are few
 * (≤ 7), else tap a column for its value; a table view below.
 */
export function ColumnChart({ columns, color, ariaLabel, tableTitle, valueLabel, format = (v) => String(v) }: {
  columns: Column[];
  color: string;
  ariaLabel: string;
  tableTitle: string;
  valueLabel: string;
  format?: (v: number) => string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (columns.length === 0) return null;
  const max = Math.max(...columns.map((c) => c.value));
  const ticks = niceTicks(0, Math.max(max, 4), 3).filter((t) => t >= 0 && Number.isInteger(t));
  const y = linear(0, ticks[ticks.length - 1], HEIGHT - PAD.bottom, PAD.top);
  const slot = (width - PAD.left - PAD.right) / columns.length;
  const colW = Math.max(2, slot - GAP);
  const labelled = columns.length <= 7;

  const onPointer = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * columns.length);
    setHover(Math.min(columns.length - 1, Math.max(0, i)));
  };

  return (
    <div className="chart">
      <div className="chart-plot" ref={wrap}>
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={ariaLabel}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
              <text x={PAD.left - 6} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">{format(t)}</text>
            </g>
          ))}
          {columns.map((c, i) => {
            const x = PAD.left + i * slot + GAP / 2;
            const top = y(c.value);
            return (
              <g key={i}>
                {c.value > 0 && <path d={columnPath(x, colW, top, y(0))} style={{ fill: color }} opacity={hover === null || hover === i ? 1 : 0.55} />}
                {labelled && <text x={x + colW / 2} y={top - 5} className="chart-end" textAnchor="middle">{format(c.value)}</text>}
                {c.short && <text x={x + colW / 2} y={HEIGHT - 6} className="chart-tick" textAnchor="middle">{c.short}</text>}
              </g>
            );
          })}
          <rect x={PAD.left} y={0} width={width - PAD.left - PAD.right} height={HEIGHT} fill="transparent"
            onPointerDown={onPointer} onPointerMove={onPointer} onPointerLeave={() => setHover(null)} style={{ touchAction: 'pan-y' }} />
        </svg>
        {hover !== null && (
          <div className="chart-tip" style={{ left: Math.min(Math.max(PAD.left + (hover + 0.5) * slot, 70), width - 70) }} role="status">
            <strong>{columns[hover].label}</strong>
            <span>{valueLabel}: {format(columns[hover].value)}</span>
          </div>
        )}
      </div>
      <details className="chart-table">
        <summary>{tableTitle}</summary>
        <table>
          <thead><tr><th>Día</th><th>{valueLabel}</th></tr></thead>
          <tbody>
            {columns.map((c, i) => <tr key={i}><td>{c.label}</td><td>{format(c.value)}</td></tr>)}
          </tbody>
        </table>
      </details>
    </div>
  );
}
