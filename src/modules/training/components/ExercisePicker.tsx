import { useEffect, useState } from 'react';
import { Chips, Errors } from '../../../shared/ui';
import { trainingRepo } from '../data/repository';
import { describeExercise, LIBRARY, MUSCLE_LABELS, MUSCLES, searchExercises } from '../domain/catalog';
import type { CustomExercise, Muscle } from '../domain/types';
import { validateExercise, type ExerciseDraft } from '../domain/validation';
import { ExerciseFields } from './ExerciseFields';

type MuscleFilter = Muscle | 'all';

/**
 * Full-screen sheet to choose one or more exercises (library + own), with search, a muscle filter
 * and a quick "create exercise" that does not leave the screen (so a routine or workout in progress is kept).
 */
export function ExercisePicker({ custom, onAdd, onClose }: {
  custom: CustomExercise[];
  onAdd: (exerciseIds: string[]) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleFilter>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [creating, setCreating] = useState<ExerciseDraft | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  // Lock the page behind the sheet.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const all = [...LIBRARY, ...custom.filter((e) => !e.archived)];
  const results = searchExercises(all, query, muscle === 'all' ? null : muscle);
  const toggle = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const create = async () => {
    if (!creating) return;
    const found = validateExercise(creating, all.map((e) => e.name));
    setErrors(found);
    if (found.length > 0) return;
    const id = await trainingRepo.saveExercise(creating);
    setSelected((cur) => [...cur, id]);
    setCreating(null);
    setQuery('');
  };

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Elegir ejercicios">
      <header className="sheet-head">
        <button type="button" className="btn-small" onClick={onClose}>Cancelar</button>
        <h2>{creating ? 'Nuevo ejercicio' : 'Ejercicios'}</h2>
        {creating ? (
          <button type="button" className="btn-small" onClick={() => { setCreating(null); setErrors([]); }}>Volver</button>
        ) : (
          <button type="button" className="btn-small" onClick={() => setCreating({ name: query, muscle: muscle === 'all' ? 'chest' : muscle, equipment: 'barbell', logType: 'weightReps' })}>Crear</button>
        )}
      </header>

      {creating ? (
        <div className="sheet-body form-screen">
          <ExerciseFields value={creating} onChange={(patch) => setCreating((c) => (c ? { ...c, ...patch } : c))} />
          <Errors errors={errors} />
          <button type="button" className="btn btn-primary" onClick={create}>Crear y elegir</button>
        </div>
      ) : (
        <>
          <div className="sheet-filters">
            <input type="search" className="search" placeholder="Buscar ejercicio" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar ejercicio" />
            <div className="chips-scroll">
              <Chips<MuscleFilter> label="Grupo muscular" value={muscle} onChange={setMuscle} choices={[{ value: 'all', label: 'Todos' }, ...MUSCLES.map((m) => ({ value: m, label: MUSCLE_LABELS[m] }))]} />
            </div>
          </div>
          <ul className="sheet-body pick-list">
            {results.map((e) => {
              const on = selected.includes(e.id);
              return (
                <li key={e.id}>
                  <button type="button" className="pick-row" aria-pressed={on} onClick={() => toggle(e.id)}>
                    <span className="tx-text">
                      <span className="tx-title">{e.name}</span>
                      <span className="tx-sub">{describeExercise(e)}{e.id.startsWith('lib-') ? '' : ' · Propio'}</span>
                    </span>
                    <span className={`pick-check ${on ? 'on' : ''}`} aria-hidden="true">{on ? '✓' : ''}</span>
                  </button>
                </li>
              );
            })}
            {results.length === 0 && (
              <li className="empty">
                <p>No hay ningún ejercicio con «{query}».</p>
                <button type="button" className="btn btn-secondary" onClick={() => setCreating({ name: query, muscle: muscle === 'all' ? 'chest' : muscle, equipment: 'barbell', logType: 'weightReps' })}>Crear «{query}»</button>
              </li>
            )}
          </ul>
          <footer className="sheet-foot">
            <button type="button" className="btn btn-primary" disabled={selected.length === 0} onClick={() => onAdd(selected)}>
              {selected.length <= 1 ? 'Añadir ejercicio' : `Añadir ${selected.length} ejercicios`}
            </button>
          </footer>
        </>
      )}
    </div>
  );
}
