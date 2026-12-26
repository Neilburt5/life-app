import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DeleteButton, Errors, Loading, PageHeader } from '../../../shared/ui';
import { ExerciseFields } from '../components/ExerciseFields';
import { trainingRepo } from '../data/repository';
import { LIBRARY } from '../domain/catalog';
import type { CustomExercise } from '../domain/types';
import { validateExercise, type ExerciseDraft } from '../domain/validation';
import { useTrainingData } from '../hooks/useTrainingData';

export function ExerciseForm() {
  const { id } = useParams();
  const data = useTrainingData();
  if (!data) return <Loading />;
  const existing = id ? data.custom.find((e) => e.id === id) : undefined;
  if (id && !existing) return <div className="screen"><PageHeader title="Ejercicio" back /><p className="muted">Este ejercicio ya no existe.</p></div>;
  const otherNames = [...LIBRARY, ...data.custom.filter((e) => e.id !== id)].map((e) => e.name);
  return <ExerciseEditor key={id ?? 'new'} existing={existing} otherNames={otherNames} />;
}

function ExerciseEditor({ existing, otherNames }: { existing?: CustomExercise; otherNames: string[] }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<ExerciseDraft>(
    existing ? { name: existing.name, muscle: existing.muscle, equipment: existing.equipment, logType: existing.logType } : { name: '', muscle: 'chest', equipment: 'barbell', logType: 'weightReps' },
  );
  const [errors, setErrors] = useState<string[]>([]);
  const used = useLiveQuery(() => (existing ? trainingRepo.isExerciseUsed(existing.id) : Promise.resolve(false)), [existing?.id]);

  const save = async () => {
    const found = validateExercise(draft, otherNames);
    setErrors(found);
    if (found.length > 0) return;
    await trainingRepo.saveExercise({ ...draft, logType: used && existing ? existing.logType : draft.logType, id: existing?.id });
    navigate(-1);
  };

  return (
    <div className="screen form-screen">
      <PageHeader title={existing ? 'Editar ejercicio' : 'Nuevo ejercicio'} back />
      <ExerciseFields value={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} logTypeLocked={!!used} />
      <Errors errors={errors} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={save}>{existing ? 'Guardar cambios' : 'Crear ejercicio'}</button>
        {existing && (
          <>
            {existing.archived ? (
              <button type="button" className="btn btn-secondary" onClick={async () => { await trainingRepo.setExerciseArchived(existing.id, false); navigate(-1); }}>Recuperar ejercicio</button>
            ) : used ? (
              <button type="button" className="btn btn-secondary" onClick={async () => { await trainingRepo.setExerciseArchived(existing.id, true); navigate(-1); }}>Archivar (conserva el historial)</button>
            ) : null}
            {!used && <DeleteButton undo="Ejercicio borrado" label="Borrar ejercicio" onConfirm={async () => { await trainingRepo.deleteExercise(existing.id); navigate(-1); }} />}
            {used && <p className="small muted">Se usa en entrenos o rutinas: se puede archivar, pero no borrar.</p>}
          </>
        )}
      </div>
    </div>
  );
}
