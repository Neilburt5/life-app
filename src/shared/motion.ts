import { flushSync } from 'react-dom';

/**
 * Motion helpers (phase 16, T81). Motion is short, uses transform/opacity only and is off with Reduce Motion.
 * Slides use the View Transitions API (Safari 18+); without it the change just happens.
 */
export type SlideDirection = 'forward' | 'back';

export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** How long a slide waits after the update for live queries to bring the new data (the screen is frozen meanwhile). */
const DATA_WAIT_MS = 40;

/**
 * Runs `update` inside a view transition that slides the page: 'forward' enters from the right
 * (a deeper screen, the next month), 'back' from the left. `update` may return a promise that
 * resolves once the new screen is rendered (navigate(-1) is asynchronous).
 */
export function slideTransition(direction: SlideDirection, update: () => void | Promise<void>): void {
  if (typeof document.startViewTransition !== 'function' || reducedMotion()) {
    void update();
    return;
  }
  const root = document.documentElement;
  root.dataset.slide = direction;
  const transition = document.startViewTransition(async () => {
    let pending: void | Promise<void> = undefined;
    flushSync(() => {
      pending = update();
    });
    await pending;
    await new Promise((resolve) => window.setTimeout(resolve, DATA_WAIT_MS));
  });
  void transition.finished.finally(() => {
    if (root.dataset.slide === direction) delete root.dataset.slide;
  });
}

/** Path depth decides the direction of a navigation: deeper slides forward, shallower back, same level none. */
export function navDirection(from: string, to: string): SlideDirection | null {
  const depth = (path: string) => path.split('?')[0].split('/').filter(Boolean).length;
  const a = depth(from);
  const b = depth(to);
  if (b > a) return 'forward';
  if (b < a) return 'back';
  return null;
}

/** Resolvers waiting for the next rendered location (see `afterNextLocation`). */
let waiting: (() => void)[] = [];

/** Longest a slide waits for a navigation that may not happen (e.g. Volver with no history). */
const NAV_TIMEOUT_MS = 350;

/**
 * Resolves once the router has rendered the next location (NavTransitions calls
 * `locationRendered`), or after a short timeout. React Router renders navigations in a
 * transition, so flushSync alone does not wait for them.
 */
export function afterNextLocation(): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(() => {
      waiting = waiting.filter((w) => w !== done);
      resolve();
    }, NAV_TIMEOUT_MS);
    waiting.push(done);
  });
}

export function locationRendered(): void {
  const resolvers = waiting;
  waiting = [];
  resolvers.forEach((r) => r());
}

/** Navigates inside a slide that waits for the new screen. */
export function slideNavigate(direction: SlideDirection, go: () => void): void {
  slideTransition(direction, () => {
    const rendered = afterNextLocation();
    go();
    return rendered;
  });
}

/** How long to wait for data after the new screen renders (see DATA_WAIT_MS) during an expand. */
const EXPAND_DATA_WAIT_MS = 40;
/** Longest wait for the opened screen to replace its loading text. */
const EXPAND_SCREEN_WAIT_MS = 200;

/**
 * Expanding card (T85): the tapped card grows into the screen it opens. The card and the new
 * screen share one view-transition name, so the browser morphs one into the other.
 */
export function expandNavigate(card: HTMLElement, go: () => void): void {
  if (typeof document.startViewTransition !== 'function' || reducedMotion()) {
    go();
    return;
  }
  const root = document.documentElement;
  root.dataset.slide = 'expand';
  card.style.viewTransitionName = 'expand-card';
  let screen: HTMLElement | null = null;
  const transition = document.startViewTransition(async () => {
    const rendered = afterNextLocation();
    go();
    await rendered;
    card.style.viewTransitionName = '';
    // The new screen may still be loading its data ("Cargando…"): wait for it, briefly.
    for (let waited = 0; !(screen = document.querySelector<HTMLElement>('.screen')) && waited < EXPAND_SCREEN_WAIT_MS; waited += 16) {
      await new Promise((resolve) => window.setTimeout(resolve, 16));
    }
    await new Promise((resolve) => window.setTimeout(resolve, EXPAND_DATA_WAIT_MS));
    screen = document.querySelector<HTMLElement>('.screen');
    if (screen) screen.style.viewTransitionName = 'expand-card';
  });
  void transition.finished.finally(() => {
    if (root.dataset.slide === 'expand') delete root.dataset.slide;
    if (screen) screen.style.viewTransitionName = '';
    card.style.viewTransitionName = '';
  });
}
