import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db } from '../../../data/db';
import { addDays, parseIsoDay, todayIso } from '../../../shared/dates';
import { loadSummaryInput } from '../data/loadSummaryInput';
import { widgetClient } from '../data/widgetClient';
import { useWidgetState } from './useWidgetState';
import { buildSummary } from '../domain/summary';

/** Changes of today's data wait this long, so a burst of taps is one upload. */
const DEBOUNCE_MS = 2_000;

/** Today, refreshed at local midnight and whenever the app comes back to the screen. */
function useToday(): string {
  const [today, setToday] = useState(todayIso);
  useEffect(() => {
    const refresh = () => setToday(todayIso());
    const msToMidnight = parseIsoDay(addDays(today, 1)).getTime() - Date.now() + 1_000;
    const timer = window.setTimeout(refresh, Math.max(1_000, msToMidnight));
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [today]);
  return today;
}

/**
 * Keeps the widget's summary up to date while the app is open (mounted in the shell, like
 * PushSync): 2 s after any change to today's data, at once when the app opens or comes back,
 * and again after midnight with the new day. Off until Ajustes → Widget → Activar. Never throws.
 */
export function WidgetSync() {
  const client = widgetClient();
  const state = useWidgetState();
  const enabled = state.config !== null;
  const today = useToday();
  const input = useLiveQuery(() => (enabled ? loadSummaryInput(db, today, new Date()) : null), [enabled, today]);
  // The first summary after opening, resuming, a new day or activating goes out at once and always.
  const fresh = useRef(true);
  const [resumed, setResumed] = useState(0);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      fresh.current = true;
      setResumed((n) => n + 1);
    };
    const onOnline = () => void client.flush();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [client]);

  useEffect(() => {
    fresh.current = true;
  }, [today, state.config]);

  useEffect(() => {
    if (!enabled || !input) return;
    let summary;
    try {
      summary = buildSummary({ ...input, now: new Date() });
    } catch {
      return; // A summary bug must never touch the app.
    }
    if (fresh.current) {
      fresh.current = false;
      void client.publish(summary, true);
      return;
    }
    const timer = window.setTimeout(() => void client.publish({ ...summary, at: new Date().toISOString() }), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [client, enabled, input, resumed]);

  // Also retry anything left over from a previous session (e.g. a delete that failed offline).
  useEffect(() => {
    void client.flush();
  }, [client]);

  return null;
}
