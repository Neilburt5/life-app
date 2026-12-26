import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from './motion';

/** How long a total takes to roll to its value (T81). */
const COUNT_MS = 550;
/** Strong ease-out (≈ Emil's --ease-out): most of the way at once, the last digits settle. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/**
 * A number that rolls to its value: from 0 when the screen opens (owner's choice) and from the old
 * value when it changes. The final text sizes the box, so nothing around it moves; screen readers
 * only get the final value. Reduce Motion shows the value at once.
 */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  const current = useRef(0);
  const still = reducedMotion();

  useEffect(() => {
    if (still) return;
    const from = current.current;
    if (from === value) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      const next = t === 1 ? value : Math.round(from + (value - from) * easeOut(t));
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, still]);

  return (
    <span className="count-up">
      <span className="count-up-size" aria-hidden="true">{format(value)}</span>
      <span className="count-up-now" aria-hidden="true">{format(still ? value : shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
