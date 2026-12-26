import { useEffect, useRef } from 'react';
import { reducedMotion } from './motion';

/**
 * A section's background (T85): a soft gradient mesh in the logo's colours and the app's own
 * monoline drawing, drifting slower than the page (parallax) so the glass cards above feel layered.
 * Decoration only: hidden from screen readers, transform only, still with Reduce Motion.
 */
export type Motif = 'ledger';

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
  }, []);

  return (
    <div className={`backdrop backdrop-${motif}`} aria-hidden="true">
      <div ref={mesh} className="backdrop-mesh" />
      <svg ref={drawing} className="backdrop-drawing" viewBox="0 0 390 1400" preserveAspectRatio="xMidYMin slice">
        {motif === 'ledger' && <Ledger />}
      </svg>
    </div>
  );
}

/** An account book: ruled lines, the double rule of the amount column, a few coins and a totalled sum. */
function Ledger() {
  const rules = Array.from({ length: 40 }, (_, i) => 96 + i * 34);
  return (
    <>
      <g className="ledger-rules">
        {rules.map((y) => <line key={y} x1="0" x2="390" y1={y} y2={y} />)}
      </g>
      <g className="ledger-columns">
        <line x1="286" x2="286" y1="0" y2="1400" />
        <line x1="291" x2="291" y1="0" y2="1400" />
        <line x1="44" x2="44" y1="0" y2="1400" />
      </g>
      <g className="ledger-ink">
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
