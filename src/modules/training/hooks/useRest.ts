import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { cancelBeep, scheduleBeep, unlockAudio } from '../../../services/beep';
import { restStore, type RestState } from '../data/restTimer';

export interface RestControls {
  rest: RestState | null;
  beep: boolean;
  /** Call from a tap: starts the rest and schedules the beep. */
  start: (sec: number, label: string) => void;
  adjust: (deltaSec: number) => void;
  skip: () => void;
  toggleBeep: () => void;
}

export function useRest(): RestControls {
  const rest = useLiveQuery(() => restStore.get(), []) ?? null;
  const beep = useLiveQuery(() => restStore.beepOn(), []) ?? true;

  // iOS suspends audio in the background: re-schedule the beep for what is left on return.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !rest || !beep) return;
      const left = (rest.endsAt - Date.now()) / 1000;
      if (left > 0) scheduleBeep(left);
      else cancelBeep();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [rest, beep]);

  return {
    rest,
    beep,
    start: (sec, label) => {
      unlockAudio();
      if (beep) scheduleBeep(sec);
      void restStore.start(sec, label, Date.now());
    },
    adjust: (delta) => {
      void restStore.adjust(delta, Date.now()).then((next) => {
        if (next && beep) scheduleBeep((next.endsAt - Date.now()) / 1000);
      });
    },
    skip: () => {
      cancelBeep();
      void restStore.clear();
    },
    toggleBeep: () => {
      const on = !beep;
      if (!on) cancelBeep();
      else if (rest && rest.endsAt > Date.now()) scheduleBeep((rest.endsAt - Date.now()) / 1000);
      void restStore.setBeep(on);
    },
  };
}
