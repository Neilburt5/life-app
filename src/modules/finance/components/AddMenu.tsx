import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

/**
 * Finanzas' "+" (T85): the round button opens into a small menu (Gasto, Ingreso, Apple Pay) that
 * grows from the button's corner while the "+" turns into "×". Tap outside or Esc closes it.
 */
export function AddMenu() {
  const [open, setOpen] = useState(false);
  const first = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      {open && <button type="button" className="add-menu-scrim" aria-label="Cerrar" onClick={() => setOpen(false)} />}
      <div className="add-menu" data-open={open}>
        <nav className="add-menu-sheet" aria-label="Añadir" inert={!open}>
          <Link ref={first} to="/finanzas/nuevo" className="add-menu-item" onClick={() => setOpen(false)}>Gasto</Link>
          <Link to="/finanzas/nuevo?tipo=income" className="add-menu-item" onClick={() => setOpen(false)}>Ingreso</Link>
          <Link to="/finanzas/apple-pay" className="add-menu-item" onClick={() => setOpen(false)}>Importar Apple Pay</Link>
        </nav>
        <button type="button" className="fab add-menu-toggle" aria-expanded={open} aria-label={open ? 'Cerrar menú de añadir' : 'Añadir'} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
      </div>
    </>
  );
}
