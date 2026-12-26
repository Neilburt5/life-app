import { useLayoutEffect, useRef, type RefObject } from 'react';
import { reducedMotion } from './motion';

/** Where each child sat on the last render, by key (offsetTop: page scroll does not move it). */
type Positions = Map<string, number>;

const MOVE_MS = 240;
const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';

/**
 * Animated sorting (T84): after a re-render, every child with `data-flip-key` that changed place
 * glides from where it was to where it is (FLIP with the Web Animations API, transform only).
 * `positions` may be pre-filled (a dragged row's visual place) before the order changes.
 */
export function useFlip(container: RefObject<HTMLElement | null>): RefObject<Positions> {
  const positions = useRef<Positions>(new Map());

  useLayoutEffect(() => {
    const box = container.current;
    if (!box) return;
    const still = reducedMotion();
    const next: Positions = new Map();
    for (const child of Array.from(box.children) as HTMLElement[]) {
      const key = child.dataset.flipKey;
      if (!key) continue;
      // Measured inside the list, so content appearing above it moves nothing.
      const top = child.offsetTop - (child.offsetParent === box ? 0 : box.offsetTop);
      next.set(key, top);
      const before = positions.current.get(key);
      if (still || before === undefined || before === top) continue;
      child.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], { duration: MOVE_MS, easing: EASE_IN_OUT });
    }
    positions.current = next;
  });

  return positions;
}
