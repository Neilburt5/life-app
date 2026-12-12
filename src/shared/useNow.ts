import { useEffect, useState } from 'react';

/** The current time, refreshed every `ms` (only while `active`; refreshed at once when it becomes active). */
export function useNow(ms = 1000, active = true): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const first = window.setTimeout(() => setNow(new Date()), 0);
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [ms, active]);
  return now;
}
