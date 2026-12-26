import { type ComponentType, useEffect, useRef } from 'react';
import type { Motif } from './motifs';
import { reducedMotion } from './motion';

/**
 * A section's background (T85, T86): a soft gradient mesh tinted with the section's accent and the
 * app's own monoline drawing for it, drifting slower than the page (parallax) so the glass surfaces
 * above feel layered. Decoration only: hidden from screen readers, transform only, still with Reduce Motion.
 */
/** How far each layer moves per px of scroll (the page moves 1). */
const MESH_RATE = 0.08;
const DRAWING_RATE = 0.22;

export function SectionBackdrop({ motif }: { motif: Motif }) {
  const mesh = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (reducedMotion()) return;
    let frame = 0;
    const place = () => {
      frame = 0;
      const y = window.scrollY;
      if (mesh.current) mesh.current.style.transform = `translate3d(0, ${-y * MESH_RATE}px, 0)`;
      if (drawing.current) drawing.current.style.transform = `translate3d(0, ${-y * DRAWING_RATE}px, 0)`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [motif]);

  const Drawing = drawings[motif];
  return (
    <div className={`backdrop backdrop-${motif}`} aria-hidden="true">
      <div ref={mesh} className="backdrop-mesh" />
      {Drawing && (
        <svg ref={drawing} className="backdrop-drawing" viewBox="0 0 390 1400" preserveAspectRatio="xMidYMin slice">
          <Drawing />
        </svg>
      )}
    </div>
  );
}

/*
 * The drawings: 390 wide, 1400 tall; motifs sit near the edges (top right, middle left, lower right)
 * where the content's glass shows them most. `.bd-faint` strokes are ink, `.bd-ink` the section tint.
 */

/** Finanzas: an account book with ruled lines, the double rule of the amount column, coins and totalled sums. */
function Ledger() {
  const rules = Array.from({ length: 40 }, (_, i) => 96 + i * 34);
  return (
    <>
      <g className="bd-faint">
        {rules.map((y) => <line key={y} x1="0" x2="390" y1={y} y2={y} />)}
      </g>
      <g className="bd-rule">
        <line x1="286" x2="286" y1="0" y2="1400" />
        <line x1="291" x2="291" y1="0" y2="1400" />
        <line x1="44" x2="44" y1="0" y2="1400" />
      </g>
      <g className="bd-ink">
        <path d="M300 233h62M300 267h48M300 301h70M300 335h40" />
        <path d="M296 352h76M296 357h76" />
        <path d="M56 233c18-6 40 4 58-2s34-4 52 1M56 267c22-5 30 3 50-1M56 301c14-4 44 3 66-2" />
        <ellipse cx="88" cy="842" rx="34" ry="11" />
        <path d="M54 842v14c0 6 15 11 34 11s34-5 34-11v-14" />
        <path d="M54 856v14c0 6 15 11 34 11s34-5 34-11v-14" />
        <ellipse cx="142" cy="900" rx="26" ry="8.5" />
        <path d="M116 900v11c0 5 12 8.5 26 8.5s26-3.5 26-8.5v-11" />
        <path d="M300 777h56M300 811h66M300 845h44M296 862h76M296 867h76" />
        <path d="M230 1180c20-26 54-26 74 0s54 26 74 0" />
      </g>
    </>
  );
}

/** Hoy: a sun rising over the horizon, a week of days (five ticked) and the moon for the evening. */
function Today() {
  const rays = Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI + (i * Math.PI) / 8;
    return { x1: 300 + Math.cos(a) * 62, y1: 230 + Math.sin(a) * 62, x2: 300 + Math.cos(a) * 84, y2: 230 + Math.sin(a) * 84 };
  });
  const days = Array.from({ length: 7 }, (_, i) => 40 + i * 44);
  return (
    <>
      <g className="bd-faint">
        <line x1="200" x2="390" y1="230" y2="230" />
        <line x1="236" x2="390" y1="246" y2="246" />
      </g>
      <g className="bd-ink">
        <path d="M250 230a50 50 0 0 1 100 0" />
        {rays.map((r, i) => <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} />)}
        {days.map((x) => <circle key={x} cx={x} cy="860" r="12" />)}
        {days.slice(0, 5).map((x) => <path key={`t${x}`} d={`M${x - 5} 860l3.5 4 6.5-8`} />)}
        <path d="M318 1150a42 42 0 1 0 34 56 34 34 0 1 1-34-56z" />
      </g>
    </>
  );
}

/** Hábitos: a streak of days ticked one after another, and a growing sprout. */
function Habits() {
  const row = (y: number, done: number) => Array.from({ length: 6 }, (_, i) => ({ x: 182 + i * 36, y, done: i < done }));
  const dots = [...row(150, 6), ...row(186, 4), ...row(222, 2)];
  return (
    <g className="bd-ink">
      {dots.map((d) => <circle key={`${d.x}-${d.y}`} cx={d.x} cy={d.y} r="12" />)}
      {dots.filter((d) => d.done).map((d) => <path key={`c${d.x}-${d.y}`} d={`M${d.x - 5} ${d.y}l3.5 4 6.5-8`} />)}
      <path d="M70 960v-90" />
      <path d="M70 900c-26 0-40-16-40-36 24 0 40 14 40 36zM70 880c0-26 16-44 42-44 0 26-18 44-42 44z" />
      <path d="M30 960h80" />
      <path d="M262 1230c0-30 20-50 50-50s50 20 50 50" />
    </g>
  );
}

/** Entreno: a loaded barbell, a dumbbell and the lanes of a track. */
function Training() {
  return (
    <>
      <g className="bd-faint">
        <path d="M0 1080c120-40 270-40 390 0M0 1110c120-40 270-40 390 0M0 1140c120-40 270-40 390 0" />
      </g>
      <g className="bd-ink">
        <path d="M150 210h230" />
        <rect x="186" y="164" width="16" height="92" rx="4" />
        <rect x="206" y="176" width="12" height="68" rx="3" />
        <rect x="332" y="164" width="16" height="92" rx="4" />
        <rect x="316" y="176" width="12" height="68" rx="3" />
        <path d="M40 840h80" />
        <rect x="34" y="818" width="14" height="44" rx="4" />
        <rect x="112" y="818" width="14" height="44" rx="4" />
        <rect x="22" y="826" width="10" height="28" rx="3" />
        <rect x="128" y="826" width="10" height="28" rx="3" />
      </g>
    </>
  );
}

/** Chino: practice squares (米字格) with their dashed guides, a few characters written in (人, 一, 大). */
function Chinese() {
  const square = (x: number, y: number, s: number) => (
    <g key={`${x}-${y}`}>
      <rect className="bd-ink" x={x} y={y} width={s} height={s} />
      <path className="bd-guide" d={`M${x} ${y}L${x + s} ${y + s}M${x + s} ${y}L${x} ${y + s}M${x + s / 2} ${y}v${s}M${x} ${y + s / 2}h${s}`} />
    </g>
  );
  return (
    <>
      {square(236, 120, 120)}
      {square(236, 240, 120)}
      {square(24, 790, 110)}
      {square(250, 1160, 110)}
      <g className="bd-ink bd-brush">
        <path d="M298 140c-4 34-20 64-48 88M296 176c12 22 30 40 52 50" />
        <path d="M252 300c30-4 60-4 88 0" />
        <path d="M40 836c26-3 52-3 78 0M80 806c-2 40-18 72-46 84M80 846c10 20 26 34 44 42" />
      </g>
    </>
  );
}

/** Inversiones: candlesticks on a grid, and a price line climbing. */
function Trading() {
  const candles = [
    { x: 196, o: 250, c: 222, h: 206, l: 262 },
    { x: 224, o: 222, c: 236, h: 212, l: 248 },
    { x: 252, o: 236, c: 196, h: 184, l: 244 },
    { x: 280, o: 196, c: 176, h: 160, l: 204 },
    { x: 308, o: 176, c: 190, h: 168, l: 200 },
    { x: 336, o: 190, c: 150, h: 138, l: 196 },
  ];
  return (
    <>
      <g className="bd-faint">
        {[140, 180, 220, 260].map((y) => <line key={y} x1="170" x2="390" y1={y} y2={y} />)}
        {[860, 900, 940].map((y) => <line key={y} x1="0" x2="200" y1={y} y2={y} />)}
      </g>
      <g className="bd-ink">
        {candles.map((k) => (
          <g key={k.x}>
            <line x1={k.x} x2={k.x} y1={k.h} y2={Math.min(k.o, k.c)} />
            <line x1={k.x} x2={k.x} y1={Math.max(k.o, k.c)} y2={k.l} />
            <rect x={k.x - 7} y={Math.min(k.o, k.c)} width="14" height={Math.abs(k.o - k.c)} rx="2" />
          </g>
        ))}
        <path d="M20 950l36-30 30 18 40-52 30 16 44-46" />
        <path d="M190 856h10v10" />
        <path d="M260 1220h100M260 1220v-80" />
      </g>
    </>
  );
}

/** Guitarra: a stretch of fretboard with a chord on it, a chord box and a pick. */
function Guitar() {
  const strings = [0, 1, 2, 3, 4, 5].map((i) => 150 + i * 16);
  const frets = [0, 1, 2, 3, 4].map((i) => 190 + i * 46);
  return (
    <>
      <g className="bd-ink">
        {strings.map((y) => <path key={`s${y}`} d={`M170 ${y}H400`} />)}
        {frets.map((x) => <path key={`f${x}`} d={`M${x} 146V234`} />)}
        <circle cx="236" cy="182" r="6" /><circle cx="282" cy="198" r="6" /><circle cx="282" cy="214" r="6" />
      </g>
      <g className="bd-guide"><path d="M190 128v-8M236 128v-8M282 128v-8" /></g>
      <g className="bd-ink">
        <path d="M40 800h90M40 800v110M58 800v110M76 800v110M94 800v110M112 800v110M130 800v110M40 822h90M40 844h90M40 866h90M40 888h90M40 910h90" />
        <circle cx="58" cy="833" r="5" /><circle cx="94" cy="855" r="5" /><circle cx="112" cy="855" r="5" />
        <path className="bd-brush" d="M290 1150c30-6 56 2 62 18 8 22-20 62-44 74-24-12-50-54-42-76 4-9 12-14 24-16z" />
      </g>
    </>
  );
}

const drawings: Record<Motif, ComponentType | null> = {
  today: Today,
  habits: Habits,
  training: Training,
  ledger: Ledger,
  chinese: Chinese,
  trading: Trading,
  guitar: Guitar,
  plain: null,
};
