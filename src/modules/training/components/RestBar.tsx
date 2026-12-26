import { useEffect, useRef } from 'react';
import { vibrate } from '../../../services/beep';
import { BellIcon } from '../../../shared/icons';
import { useNow } from '../../../shared/useNow';
import { formatDuration } from '../domain/units';
import type { RestControls } from '../hooks/useRest';

/** How long "Descanso terminado" stays before the bar goes away. */
const DONE_VISIBLE_MS = 10_000;

/** Rest countdown above the tab bar: −15 s, +15 s, skip, beep on/off. */
export function RestBar({ controls }: { controls: RestControls }) {
  const { rest, beep } = controls;
  const now = useNow(250, rest !== null).getTime();
  const fired = useRef<number | null>(null);
  const left = rest ? Math.ceil((rest.endsAt - now) / 1000) : 0;
  const finished = rest !== null && left <= 0;
  const expired = rest !== null && now - rest.endsAt > DONE_VISIBLE_MS;

  useEffect(() => {
    if (finished && rest && fired.current !== rest.endsAt) {
      fired.current = rest.endsAt;
      vibrate([200, 100, 200]);
    }
  }, [finished, rest]);

  useEffect(() => {
    if (expired) controls.skip();
  }, [expired, controls]);

  if (!rest || expired) return null;
  const progress = Math.min(1, Math.max(0, 1 - left / rest.totalSec));

  return (
    <div className={`rest-bar ${finished ? 'is-done' : ''}`} role="timer" aria-live={finished ? 'assertive' : 'off'}>
      <div className="rest-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      {finished ? (
        <>
          <span className="rest-text"><strong>¡Descanso terminado!</strong><span className="rest-label">{rest.label}</span></span>
          <button type="button" className="rest-btn" onClick={controls.skip}>OK</button>
        </>
      ) : (
        <>
          <button type="button" className="rest-btn" onClick={() => controls.adjust(-15)} aria-label="Quitar 15 segundos">−15</button>
          <span className="rest-text"><strong className="rest-time">{formatDuration(left)}</strong><span className="rest-label">Descanso · {rest.label}</span></span>
          <button type="button" className="rest-btn" onClick={() => controls.adjust(15)} aria-label="Añadir 15 segundos">+15</button>
          <button type="button" className="rest-btn" onClick={controls.toggleBeep} aria-pressed={beep} aria-label={beep ? 'Pitido activado. Toca para silenciar' : 'Pitido silenciado. Toca para activar'}><BellIcon muted={!beep} /></button>
          <button type="button" className="rest-btn" onClick={controls.skip}>Saltar</button>
        </>
      )}
    </div>
  );
}
