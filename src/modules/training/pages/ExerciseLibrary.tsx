import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Chips, Loading, PageHeader } from '../../../shared/ui';
import { describeExercise, groupByInitial, isLibraryId, LIBRARY, MUSCLE_LABELS, MUSCLES, searchExercises } from '../domain/catalog';
import type { Muscle } from '../domain/types';
import { useTrainingData } from '../hooks/useTrainingData';

type MuscleFilter = Muscle | 'all';

/** The library and own exercises. Own exercises open their form. */
export function ExerciseLibrary() {
  const data = useTrainingData();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleFilter>('all');
  if (!data) return <Loading />;

  const active = [...LIBRARY, ...data.custom.filter((e) => !e.archived)];
  const archived = data.custom.filter((e) => e.archived);
  const results = searchExercises(active, query, muscle === 'all' ? null : muscle);

  return (
    <div className="screen">
      <PageHeader title="Ejercicios" back action={<Link to="/entreno/ejercicio/nuevo" className="btn-small">Nuevo</Link>} />
      <input type="search" className="search" placeholder="Buscar ejercicio" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar ejercicio" />
      <div className="chips-scroll">
        <Chips<MuscleFilter> label="Grupo muscular" value={muscle} onChange={setMuscle} choices={[{ value: 'all', label: 'Todos' }, ...MUSCLES.map((m) => ({ value: m, label: MUSCLE_LABELS[m] }))]} />
      </div>

      {results.length === 0 ? (
        <ul className="nav-list">
          <li className="nav-row muted">No hay ningún ejercicio con «{query}». Créalo con «Nuevo».</li>
        </ul>
      ) : groupByInitial(results).map((group) => (
      <section key={group.letter} className="letter-group">
      <h2 className="letter-head">{group.letter}</h2>
      <ul className="nav-list">
        {group.items.map((e) => {
          const own = !isLibraryId(e.id);
          const text = (
            <span className="tx-text">
              <span className="tx-title">{e.name}</span>
              <span className="tx-sub">{describeExercise(e)}{own ? ' · Propio' : ''}</span>
            </span>
          );
          return (
            <li key={e.id}>
              {own ? (
                <Link to={`/entreno/ejercicio/${e.id}`} className="nav-row">{text}<span className="nav-chevron" aria-hidden="true">›</span></Link>
              ) : (
                <div className="nav-row">{text}</div>
              )}
            </li>
          );
        })}
      </ul>
      </section>
      ))}

      {archived.length > 0 && (
        <section className="panel" aria-label="Archivados">
          <div className="panel-head"><h2>Archivados</h2></div>
          <ul className="plain-list">
            {archived.map((e) => (
              <li key={e.id}><Link to={`/entreno/ejercicio/${e.id}`} className="plain-row muted-row">{e.name}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
