import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db } from '../../../data/db';
import { resizePhoto } from '../../../services/imageResize';
import { BlobImage } from '../../../shared/BlobImage';
import { isIsoDay, todayIso } from '../../../shared/dates';
import { Chips, DeleteButton, Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { nutritionRepo } from '../../nutrition/data/repository';
import { parseWhole } from '../../nutrition/domain/format';
import { trainingRepo } from '../data/repository';
import { defaultMealType, MEAL_LABELS, MEAL_TYPES, validateMeal } from '../domain/media';
import type { Meal, MealType } from '../domain/types';

export function MealForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const meal = useLiveQuery(async (): Promise<Meal | null> => (id ? ((await db.meals.get(id)) ?? null) : null), [id]);
  if (meal === undefined) return <Loading />;
  if (id && !meal) return <div className="screen"><PageHeader title="Comida" back /><p className="muted">Esta comida ya no existe.</p></div>;
  const dia = params.get('dia');
  return <MealEditor key={id ?? 'new'} existing={meal ?? undefined} defaultDay={dia && isIsoDay(dia) ? dia : todayIso()} />;
}

const clockNow = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function MealEditor({ existing, defaultDay }: { existing?: Meal; defaultDay: string }) {
  const navigate = useNavigate();
  const isToday = defaultDay === todayIso();
  const [day, setDay] = useState(existing?.day ?? defaultDay);
  const [time, setTime] = useState(existing ? (existing.time ?? '') : isToday ? clockNow() : '');
  const [type, setType] = useState<MealType>(existing?.type ?? defaultMealType(isToday ? clockNow() : '13:00'));
  const [text, setText] = useState(existing?.text ?? '');
  const [photo, setPhoto] = useState<Blob | null>(existing?.photo ?? null);
  const [kcal, setKcal] = useState(existing?.kcal != null ? String(existing.kcal) : '');
  const [protein, setProtein] = useState(existing?.proteinG != null ? String(existing.proteinG) : '');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const pick = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      setPhoto((await resizePhoto(file)).blob);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : 'No se pudo procesar la foto.']);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const draft = { day, time: time === '' ? null : time, type, text, photo, kcal: parseWhole(kcal), proteinG: parseWhole(protein) };
    const found = validateMeal(draft);
    setErrors(found);
    if (found.length > 0) return;
    await trainingRepo.saveMeal({ ...draft, id: existing?.id });
    navigate(-1);
  };

  return (
    <div className="screen form-screen">
      <PageHeader title={existing ? 'Editar comida' : 'Nueva comida'} back />
      <fieldset className="field">
        <legend className="field-label">Tipo</legend>
        <Chips<MealType> label="Tipo de comida" value={type} onChange={setType} choices={MEAL_TYPES.map((t) => ({ value: t, label: MEAL_LABELS[t] }))} />
      </fieldset>
      <Field label="¿Qué has comido?">
        <textarea className="textarea" value={text} maxLength={1000} rows={3} placeholder="Lentejas con arroz, ensalada, una pieza de fruta…" onChange={(e) => setText(e.target.value)} />
      </Field>
      <div className="field-row two">
        <Field label="Kcal (opcional)">
          <input type="text" inputMode="numeric" pattern="[0-9]*" value={kcal} placeholder="650" onChange={(e) => setKcal(e.target.value)} />
        </Field>
        <Field label="Proteína, g (opcional)">
          <input type="text" inputMode="numeric" pattern="[0-9]*" value={protein} placeholder="30" onChange={(e) => setProtein(e.target.value)} />
        </Field>
      </div>
      <div className="field-row two">
        <Field label="Día"><input type="date" value={day} max={todayIso()} onChange={(e) => setDay(e.target.value)} /></Field>
        <Field label="Hora"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>

      <fieldset className="field">
        <legend className="field-label">Foto (opcional)</legend>
        {photo && <BlobImage blob={photo} alt="Foto de la comida" className="photo-full" />}
        <div className="chips">
          <label className={`chip file-btn ${busy ? 'is-busy' : ''}`}>
            {busy ? 'Procesando…' : photo ? 'Cambiar foto' : 'Añadir foto'}
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => { void pick(e.target.files); e.target.value = ''; }} />
          </label>
          {photo && <button type="button" className="chip" onClick={() => setPhoto(null)}>Quitar foto</button>}
        </div>
      </fieldset>

      <Errors errors={errors} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>{existing ? 'Guardar cambios' : 'Guardar comida'}</button>
        {existing && <SaveAsUsual meal={existing} />}
        {existing && <DeleteButton undo="Comida borrada" label="Borrar comida" onConfirm={async () => { await trainingRepo.deleteMeal(existing.id); navigate(-1); }} />}
      </div>
    </div>
  );
}

/** "Guardar como habitual": asks for a name (the description by default) and adds it to Mis comidas. */
function SaveAsUsual({ meal }: { meal: Meal }) {
  const [name, setName] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  if (done) return <p className="notice" role="status">Guardada en Mis comidas.</p>;
  if (name === null) {
    return <button type="button" className="btn btn-secondary" onClick={() => setName(meal.text.slice(0, 40))}>Guardar como habitual</button>;
  }
  const save = async () => {
    if (name.trim() === '') return;
    await nutritionRepo.saveMealAsUsual(meal, name);
    setDone(true);
  };
  return (
    <div className="panel stack">
      <Field label="Nombre en Mis comidas">
        <input type="text" value={name} maxLength={80} autoFocus placeholder="Avena con plátano" onChange={(e) => setName(e.target.value)} />
      </Field>
      <p className="muted small">Guarda la descripción, el tipo, las kcal y la proteína de esta comida.</p>
      <button type="button" className="btn btn-primary" disabled={name.trim() === ''} onClick={() => void save()}>Guardar en Mis comidas</button>
    </div>
  );
}
