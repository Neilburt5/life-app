import { useEffect } from 'react';
import { onLocalChange } from '../../../data/syncTracker';
import { syncEngine } from '../data/syncEngine';

/** Changes wait this long, so a burst of taps goes out as one batch. */
const DEBOUNCE_MS = 2_500;
/** While the app is on screen, look for the other device's changes this often. */
const POLL_MS = 60_000;

/**
 * Keeps this device in step (T92), mounted in the shell: when the app opens or comes back, when the
 * connection returns, shortly after any change here, and every minute while on screen. Does
 * nothing until Ajustes → Sincronizar is set up. Never throws.
 */
export function SyncAgent() {
  useEffect(() => {
    const engine = syncEngine();
    const run = () => void engine.sync();
    let debounce: number | undefined;
    const soon = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(run, DEBOUNCE_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') run();
    }, POLL_MS);
    run();
    const stop = onLocalChange(soon);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', run);
    return () => {
      stop();
      window.clearTimeout(debounce);
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', run);
    };
  }, []);
  return null;
}
