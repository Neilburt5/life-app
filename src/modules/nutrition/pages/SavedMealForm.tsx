import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../../data/db';
import { Chips, DeleteButton, Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { MEAL_LABELS, MEAL_TYPES } from '../../training/domain/media';
import type { MealType } from '../../training/domain/types';
import { nutritionRepo } from '../data/repository';
import { parseWhole } from '../domain/format';
import type { SavedMeal } from '../domain/types';
import { validateSavedMeal } from '../domain/validation';

export function SavedMealForm() {
  const { id } = useParams();
  const saved = useLiveQuery(async (): Promise<SavedMeal | null> => (id ? ((await db.savedMeals.get(id)) ?? null) : null), [id]);
  if (saved === undefined) return <Loading />;
  if (id && !saved) return <div className="screen"><PageHeader title="Comida habitual" back /><p className="muted">Esta comida habitual ya no existe.</p></div>;
  return <SavedMealEditor key={id ?? 'new'} existing={saved ?? undefined} />;
}

type TypeChoice = MealType | 'auto';

function SavedMealEditor({ existing }: { existing?: SavedMeal }) {
  const navigate = useNavigate();
  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState<TypeChoice>(existing?.type ?? 'auto');
  const [text, setText] = useState(existing?.text ?? '');
  const [kcal, setKcal] = useState(existing?.kcal != null ? String(existing.kcal) : '');
  const [protein, setProtein] = useState(existing?.proteinG != null ? String(existing.proteinG) : '');
  const [errors, setErrors] = useState<string[]>([]);

  const save = async () => {
    const draft = { name, type: type === 'auto' ? null : type, text, kcal: parseWhole(kcal), proteinG: parseWhole(protein) };
    const found = validateSavedMeal(draft);
    setErrors(found);
    if (found.length > 0) return;
    await nutritionRepo.saveSavedMeal({ ...draft, id: existing?.id });
    navigate(-1);
  };

  return (
    <div className="screen form-screen">
      <PageHeader title={existing ? 'Editar comida habitual' : 'Nueva comida habitual'} back />
      <Field label="Nombre">
        <input type="text" value={name} maxLength={80} placeholder="Avena con plátano" onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="field-row two">
        <Field label="Kcal">
          <input type="text" inputMode="numeric" pattern="[0-9]*" value={kcal} placeholder="420" onChange={(e) => setKcal(e.target.value)} />
        </Field>
        <Field label="Proteína, g">
          <input type="text" inputMode="numeric" pattern="[0-9]*" value={protein} placeholder="18" onChange={(e) => setProtein(e.target.value)} />
        </Field>
      </div>
      <fieldset className="field">
        <legend className="field-label">Tipo</legend>
        <Chips<TypeChoice> label="Tipo de comida" value={type} onChange={setType}
          choices={[{ value: 'auto', label: 'Según la hora' }, ...MEAL_TYPES.map((t) => ({ value: t, label: MEAL_LABELS[t] }))]} />
      </fieldset>
      <Field label="Descripción (opcional)">
        <textarea className="textarea" value={text} maxLength={1000} rows={2} placeholder="Si la dejas vacía, se usa el nombre." onChange={(e) => setText(e.target.value)} />
      </Field>
      {existing && <p className="muted small">Usada {existing.uses} {existing.uses === 1 ? 'vez' : 'veces'}.</p>}
      <Errors errors={errors} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={() => void save()}>{existing ? 'Guardar cambios' : 'Guardar comida habitual'}</button>
        {existing && <DeleteButton undo="Comida guardada borrada" label="Borrar de Mis comidas" onConfirm={async () => { await nutritionRepo.deleteSavedMeal(existing.id); navigate(-1); }} />}
      </div>
    </div>
  );
}
