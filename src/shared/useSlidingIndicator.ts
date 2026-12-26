import { useLayoutEffect, useRef } from 'react';

/**
 * A marker that slides to the active item (T81): the tab bar's leaf bar, the section tabs' underline,
 * the segmented control's thumb. The active item is the child with `.active` or `aria-pressed="true"`.
 *
 * - center: a fixed-width marker centred under the item (tab bar)
 * - scale: a marker of width `--indicator-base` scaled to the item's width (underline)
 * - fill: a marker as wide as the item (segmented thumb)
 * - rail: a marker as tall as the item, sliding vertically (iPad side bar, T89)
 *
 * Section tabs are rendered again by every screen, so the last position of each `group` is kept:
 * a new screen starts the marker where the previous one left it and slides from there.
 */
export type IndicatorMode = 'center' | 'scale' | 'fill' | 'rail';

const lastPosition = new Map<string, string>();
/** Width in px of a `scale` marker in CSS (`.subnav-indicator`). */
const SCALE_BASE = 100;

export function useSlidingIndicator<C extends HTMLElement>(group: string, mode: IndicatorMode) {
  const container = useRef<C>(null);
  const indicator = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = container.current;
    const marker = indicator.current;
    if (!box || !marker) return;

    const place = () => {
      const active = box.querySelector<HTMLElement>(':scope > .active, :scope > [aria-pressed="true"]');
      if (!active) {
        marker.style.opacity = '0';
        return;
      }
      const x = active.offsetLeft;
      const w = active.offsetWidth;
      let transform: string;
      if (mode === 'center') transform = `translateX(${x + (w - marker.offsetWidth) / 2}px)`;
      else if (mode === 'scale') transform = `translateX(${x}px) scaleX(${w / SCALE_BASE})`;
      else if (mode === 'rail') {
        marker.style.height = `${active.offsetHeight}px`;
        transform = `translateY(${active.offsetTop}px)`;
      } else {
        marker.style.width = `${w}px`;
        transform = `translateX(${x}px)`;
      }
      if (!marker.dataset.placed) {
        // First placement on this screen: jump to where the group was, then slide to the new item.
        const from = lastPosition.get(group);
        marker.style.transition = 'none';
        marker.style.transform = from ?? transform;
        void marker.offsetWidth;
        marker.style.transition = '';
        marker.dataset.placed = '1';
      }
      marker.style.opacity = '1';
      marker.style.transform = transform;
      lastPosition.set(group, transform);
    };

    place();
    const observer = new ResizeObserver(() => place());
    observer.observe(box);
    const watcher = new MutationObserver(() => place());
    watcher.observe(box, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-pressed'] });
    return () => {
      observer.disconnect();
      watcher.disconnect();
    };
  }, [group, mode]);

  return { container, indicator };
}
