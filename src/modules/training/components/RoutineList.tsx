import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useDragReorder } from '../../../shared/useDragReorder';
import { useFlip } from '../../../shared/useFlip';
import { trainingRepo } from '../data/repository';
import type { Routine } from '../domain/types';
import { describeDays, describeRoutine } from '../domain/workout';

/**
 * The routine list (T84): drag a routine by its handle to reorder it; the others make room and
 * glide to their places. VoiceOver and keyboards get "Subir"/"Bajar" buttons instead.
 */
export function RoutineList({ routines, startButton }: { routines: Routine[]; startButton: (routineId: string) => ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const positions = useFlip(list);
  const byId = new Map(routines.map((r) => [r.id, r]));
  const { order, dragging, handleProps, moveBy } = useDragReorder(list, routines.map((r) => r.id), (ids) => void trainingRepo.reorderRoutines(ids), positions);
  const shown = order.map((id) => byId.get(id)).filter((r): r is Routine => !!r);

  return (
    <ul ref={list} className="routine-list">
      {shown.map((r, i) => (
        <li key={r.id} data-flip-key={r.id} className={`routine-row drag-row${dragging === r.id ? ' dragging' : ''}`}>
          <Link to={`/entreno/rutina/${r.id}`} className="routine-main">
            <span className="tx-title">{r.name}</span>
            <span className="tx-sub">{describeDays(r.days)}</span>
            <span className="tx-sub">{describeRoutine(r)}</span>
          </Link>
          {startButton(r.id)}
          <button type="button" className="drag-handle" tabIndex={-1} aria-hidden="true" {...handleProps(i)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
          <button type="button" className="sr-only" disabled={i === 0} onClick={() => moveBy(i, -1)}>Subir {r.name}</button>
          <button type="button" className="sr-only" disabled={i === shown.length - 1} onClick={() => moveBy(i, 1)}>Bajar {r.name}</button>
        </li>
      ))}
    </ul>
  );
}
