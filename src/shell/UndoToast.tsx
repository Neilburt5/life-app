import { useEffect, useState, useSyncExternalStore } from 'react';
import { currentUndo, dismissUndo, subscribeUndo, undoNow, type UndoOffer } from '../data/undo';

/** How long "Deshacer" stays on screen. */
const UNDO_MS = 5000;

/**
 * "Movimiento borrado · Deshacer" (T82). Slides up from the tab bar and leaves the same way;
 * the last offer stays rendered while it leaves so the exit can animate.
 */
export function UndoToast() {
  const offer = useSyncExternalStore(subscribeUndo, currentUndo);
  const [shown, setShown] = useState<UndoOffer | null>(null);
  const open = offer !== null;
  if (offer && offer !== shown) setShown(offer);

  useEffect(() => {
    if (!offer) return;
    const timer = window.setTimeout(() => dismissUndo(offer.id), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [offer]);

  if (!shown) return null;
  return (
    <div className="undo-toast" data-open={open} role="status" aria-hidden={!open}>
      <span>{shown.label}</span>
      <button type="button" tabIndex={open ? 0 : -1} onClick={() => void undoNow(shown.id)}>Deshacer</button>
    </div>
  );
}
