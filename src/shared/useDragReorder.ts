import { useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';

/**
 * Drag and drop to reorder (T84). A drag starts on the row's handle (it has `touch-action: none`,
 * so the page keeps scrolling everywhere else); the row follows the finger and the others make room.
 * On release the new order shows at once (optimistic) and the list's FLIP glides every row from
 * where it is on screen to its new place; `onReorder` saves it. An interrupted gesture puts the
 * rows back. Rows are the container's children with `data-flip-key`.
 */
interface Drag {
  pointerId: number;
  index: number;
  startY: number;
  dy: number;
  target: number;
  started: boolean;
  rows: HTMLElement[];
  tops: number[];
  heights: number[];
}

/** Below this many px a press on the handle is not a drag yet. */
const DRAG_SLOP = 4;

export function useDragReorder(
  container: RefObject<HTMLElement | null>,
  ids: string[],
  onReorder: (ids: string[]) => void,
  positions: RefObject<Map<string, number>>,
) {
  const drag = useRef<Drag | null>(null);
  const [pending, setPending] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  // Show the dropped order until the saved one arrives.
  const sameOrder = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);
  if (pending && (sameOrder(pending, ids) || pending.length !== ids.length)) setPending(null);
  const order = pending ?? ids;

  const layout = (d: Drag) => {
    d.rows.forEach((row, j) => {
      if (j === d.index) {
        row.style.transform = `translateY(${d.dy}px)`;
        return;
      }
      const step = d.heights[d.index];
      let shift = 0;
      if (d.target > d.index && j > d.index && j <= d.target) shift = -step;
      if (d.target < d.index && j < d.index && j >= d.target) shift = step;
      row.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  };

  const reset = (d: Drag) => {
    d.rows.forEach((row) => {
      row.style.transition = 'none';
      row.style.transform = '';
    });
    void container.current?.offsetHeight;
    d.rows.forEach((row) => {
      row.style.transition = '';
    });
  };

  const handleProps = (index: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      const box = container.current;
      if (!box || drag.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const rows = (Array.from(box.children) as HTMLElement[]).filter((r) => r.dataset.flipKey);
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = {
        pointerId: e.pointerId, index, startY: e.clientY, dy: 0, target: index, started: false, rows,
        tops: rows.map((r) => r.offsetTop), heights: rows.map((r, j) => (rows[j + 1] ? rows[j + 1].offsetTop - r.offsetTop : r.offsetHeight)),
      };
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      const dy = e.clientY - d.startY;
      if (!d.started) {
        if (Math.abs(dy) < DRAG_SLOP) return;
        d.started = true;
        setDragging(order[d.index]);
      }
      // Keep the row inside the list.
      const min = d.tops[0] - d.tops[d.index];
      const max = d.tops[d.tops.length - 1] - d.tops[d.index];
      d.dy = Math.max(min, Math.min(max, dy));
      // Like iOS: the row takes the place of every row whose middle its leading edge has passed.
      const top = d.tops[d.index] + d.dy;
      const bottom = top + d.heights[d.index];
      let target = d.index;
      d.tops.forEach((rowTop, j) => {
        const middle = rowTop + d.heights[j] / 2;
        if (j > d.index && bottom > middle) target = Math.max(target, j);
        if (j < d.index && top < middle) target = Math.min(target, j);
      });
      d.target = target;
      layout(d);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => finish(e, true),
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => finish(e, false),
    onLostPointerCapture: (e: ReactPointerEvent<HTMLElement>) => finish(e, false),
  });

  const finish = (e: ReactPointerEvent<HTMLElement>, drop: boolean) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    drag.current = null;
    setDragging(null);
    if (!drop || d.target === d.index) {
      d.rows.forEach((row) => {
        row.style.transform = '';
      });
      return;
    }
    // Where each row is on screen now, so the FLIP starts from there.
    d.rows.forEach((row) => {
      const key = row.dataset.flipKey!;
      const moved = new DOMMatrixReadOnly(getComputedStyle(row).transform).m42;
      const box = container.current;
      const base = !box || row.offsetParent === box ? 0 : box.offsetTop;
      positions.current.set(key, row.offsetTop - base + moved);
    });
    reset(d);
    const next = [...order];
    const [id] = next.splice(d.index, 1);
    next.splice(d.target, 0, id);
    setPending(next);
    onReorder(next);
  };

  /** Moves one row by one place (the ↑↓ buttons for VoiceOver and keyboards). */
  const moveBy = (index: number, delta: -1 | 1) => {
    const to = index + delta;
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    [next[index], next[to]] = [next[to], next[index]];
    setPending(next);
    onReorder(next);
  };

  return { order, dragging, handleProps, moveBy };
}
