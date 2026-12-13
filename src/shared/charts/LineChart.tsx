import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { linear, nearestIndex, niceTicks } from './scale';

export interface ChartPoint {
  /** Epoch ms (a day's local midnight). */
  x: number;
  y: number;
}

export interface ChartSeries {
  id: string;
  label: string;
  /** Mark colour; text never takes it. */
  color: string;
  mark: 'line' | 'dots';
  points: ChartPoint[];
  /** Values in the end label, tooltip and table (default: the axis format). */
  format?: (v: number) => string;
}

const PAD = { top: 12, right: 46, bottom: 26, left: 40 };
const HEIGHT = 200;

/**
 * A small time chart: lines and/or dots on one y axis, legend for 2+ series, the last value of each
 * line labelled at its end, tap/drag for a crosshair with the values, and a table view.
 */
export function LineChart({ series, formatY, formatX, ariaLabel, tableTitle }: {
  series: ChartSeries[];
  formatY: (v: number) => string;
  formatX: (x: number) => string;
  ariaLabel: string;
  tableTitle: string;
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

  const all = series.flatMap((s) => s.points);
  if (all.length === 0) return null;
  const xs = [...new Set(all.map((p) => p.x))].sort((a, b) => a - b);
  const ys = all.map((p) => p.y);
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys), 4);
  const y = linear(ticks[0], ticks[ticks.length - 1], HEIGHT - PAD.bottom, PAD.top);
  // End labels for lines; if two would collide, keep only the first series' label.
  const ends = series
    .filter((s) => s.mark === 'line' && s.points.length > 0)
    .map((s) => ({ s, p: s.points[s.points.length - 1] }));
  const endLabels = ends.length > 1 && Math.abs(y(ends[0].p.y) - y(ends[1].p.y)) < 14 ? ends.slice(0, 1) : ends;
  // Room on the right for the longest end label (12px bold digits ≈ 7px each), never less than the default.
  const padRight = Math.max(PAD.right, ...endLabels.map(({ s, p }) => (s.format ?? formatY)(p.y).length * 7 + 14));
  const x = linear(xs[0], xs[xs.length - 1], PAD.left + 6, width - padRight);
  const hoverX = hover === null ? null : xs[hover];

  const onPointer = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    // Pointer -> SVG x (the hit rect spans PAD.left .. width − padRight + 6) -> domain value.
    const px = PAD.left + ((e.clientX - box.left) / box.width) * (width - PAD.left - padRight + 6);
    const toDomain = linear(PAD.left + 6, width - padRight, xs[0], xs[xs.length - 1]);
    setHover(nearestIndex(xs, toDomain(px)));
  };


  const xLabels = xs.length === 1 ? [xs[0]] : [xs[0], xs[xs.length - 1]];

  return (
    <div className="chart">
      {series.length > 1 && (
        <ul className="chart-legend">
          {series.map((s) => (
            <li key={s.id}>
              <span className={`legend-key ${s.mark}`} style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="chart-plot" ref={wrap}>
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={ariaLabel}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - padRight + 6} y1={y(t)} y2={y(t)} className="chart-grid" />
              <text x={PAD.left - 6} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">{formatY(t)}</text>
            </g>
          ))}
          {xLabels.map((v, i) => (
            <text key={v} x={x(v)} y={HEIGHT - 6} className="chart-tick" textAnchor={xLabels.length === 1 ? 'middle' : i === 0 ? 'start' : 'end'}>{formatX(v)}</text>
          ))}

          {hoverX !== null && <line x1={x(hoverX)} x2={x(hoverX)} y1={PAD.top} y2={HEIGHT - PAD.bottom} className="chart-crosshair" />}

          {series.map((s) =>
            s.mark === 'line' && s.points.length > 1 ? (
              <path
                key={s.id}
                d={s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')}
                fill="none" style={{ stroke: s.color }} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
              />
            ) : null,
          )}
          {series.map((s) =>
            s.points
              .filter((p) => s.mark === 'dots' || s.points.length === 1 || p.x === hoverX || p === s.points[s.points.length - 1])
              .map((p) => (
                <circle key={`${s.id}-${p.x}`} cx={x(p.x)} cy={y(p.y)} r={p.x === hoverX ? 5.5 : 4} style={{ fill: s.color, stroke: 'var(--card)' }} strokeWidth={2} />
              )),
          )}
          {endLabels.map(({ s, p }) => (
            <text key={s.id} x={x(p.x) + 8} y={y(p.y)} className="chart-end" dominantBaseline="middle">{(s.format ?? formatY)(p.y)}</text>
          ))}

          <rect
            x={PAD.left} y={0} width={width - PAD.left - padRight + 6} height={HEIGHT} fill="transparent"
            onPointerDown={onPointer} onPointerMove={onPointer} style={{ touchAction: 'pan-y' }}
          />
        </svg>
        {hoverX !== null && (
          <div className="chart-tip" style={{ left: Math.min(Math.max(x(hoverX), 70), width - 70) }} role="status">
            <strong>{formatX(hoverX)}</strong>
            {series.map((s) => {
              const p = s.points.find((q) => q.x === hoverX);
              return p ? (
                <span key={s.id}><i className={`legend-key ${s.mark}`} style={{ background: s.color }} aria-hidden="true" />{s.label}: {(s.format ?? formatY)(p.y)}</span>
              ) : null;
            })}
          </div>
        )}
      </div>

      <details className="chart-table">
        <summary>{tableTitle}</summary>
        <table>
          <thead>
            <tr><th>Fecha</th>{series.map((s) => <th key={s.id}>{s.label}</th>)}</tr>
          </thead>
          <tbody>
            {[...xs].reverse().map((v) => (
              <tr key={v}>
                <td>{formatX(v)}</td>
                {series.map((s) => {
                  const p = s.points.find((q) => q.x === v);
                  return <td key={s.id}>{p ? (s.format ?? formatY)(p.y) : '–'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
