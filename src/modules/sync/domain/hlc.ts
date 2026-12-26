/**
 * Change stamps for sync (T92): a hybrid logical clock. A stamp sorts as text in the order the
 * changes happened across devices: time (ms, base 36), a counter for changes in the same ms or
 * when a device's clock is behind one it has heard from, and the device id to break ties.
 */
export interface Clock {
  next(): string;
  /** Moves this clock past a stamp seen from another device. */
  observe(stamp: string): void;
}

const TIME = 9;
const COUNT = 4;
const pad = (n: number, width: number) => n.toString(36).padStart(width, '0');

export function createClock(device: string, now: () => number = () => Date.now()): Clock {
  let last = 0;
  let counter = 0;
  return {
    next() {
      const t = now();
      if (t > last) {
        last = t;
        counter = 0;
      } else {
        counter++;
      }
      return `${pad(last, TIME)}${pad(counter, COUNT)}-${device}`;
    },
    observe(stamp) {
      const t = parseInt(stamp.slice(0, TIME), 36);
      const c = parseInt(stamp.slice(TIME, TIME + COUNT), 36);
      if (!Number.isFinite(t) || !Number.isFinite(c)) return;
      if (t > last || (t === last && c > counter)) {
        last = t;
        counter = c;
      }
    },
  };
}

/** True when a remote change should replace what this device has. */
export const isNewer = (remote: string, local: string | undefined): boolean => local === undefined || remote > local;
