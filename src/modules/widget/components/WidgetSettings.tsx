import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { todayIso } from '../../../shared/dates';
import { DeleteButton } from '../../../shared/ui';
import { loadSummaryInput } from '../data/loadSummaryInput';
import { readUrl, widgetClient } from '../data/widgetClient';
import { buildSummary } from '../domain/summary';
import { useWidgetState } from '../hooks/useWidgetState';
import scriptableScript from '../../../../widget/home-widget.js?raw';

const time = (iso: string) => {
  const d = new Date(iso);
  const sameDay = todayIso(d) === todayIso();
  return sameDay ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** Ajustes → Widget (phase 14; iPad steps, phase 17): publish the Hoy summary at a secret read-only URL for a widget. */
export function WidgetSettings() {
  const client = widgetClient();
  const state = useWidgetState();
  const [url, setUrl] = useState(state.pendingDelete?.workerUrl ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);
  const preview = useLiveQuery(async () => (showJson ? buildSummary(await loadSummaryInput(db, todayIso(), new Date())) : null), [showJson]);
  const config = state.config;

  const activate = () => {
    setMessage(client.activate(url) ? null : 'Esa dirección no vale. Pega la URL del Worker, empieza por https://');
  };
  const copy = async (text: string, done = 'URL copiada.') => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(done);
    } catch {
      setMessage('No se pudo copiar. Inténtalo otra vez.');
    }
  };
  const deactivate = async () => {
    const deleted = await client.deactivate();
    setMessage(deleted ? 'Widget desactivado y resumen borrado del servidor.' : 'Widget desactivado. El resumen se borrará del servidor cuando vuelva la conexión.');
  };

  return (
    <section className="panel stack">
      <h2>Widget</h2>
      {!config ? (
        <>
          <p className="muted">Publica el resumen de Hoy (hábitos, entreno, comidas, chino y gasto del mes) en una dirección secreta que puede leer un widget del iPhone. Sin movimientos, notas, comercios ni cuentas.</p>
          <label className="field">
            <span className="field-label">URL del Worker</span>
            <input type="url" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="https://life-app-sync.….workers.dev"
              value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
          <button type="button" className="btn btn-primary" disabled={!url.trim()} onClick={activate}>Activar</button>
          {state.pendingDelete && <p className="muted small">Pendiente: borrar el resumen anterior del servidor (se intentará al volver la conexión).</p>}
          <p className="muted small">¿Ya lo tienes en el iPhone y quieres el widget en el iPad? No actives aquí: en el iPhone, Ajustes → Widget → <b>Poner el widget en el iPad</b>.</p>
        </>
      ) : (
        <>
          <p className="muted">Activado. El widget lee esta dirección; trátala como una contraseña: quien la tenga ve tu resumen.</p>
          <label className="field">
            <span className="field-label">URL de lectura</span>
            <input type="text" readOnly value={readUrl(config)} onFocus={(e) => e.target.select()} />
          </label>
          <button type="button" className="btn btn-secondary" onClick={() => void copy(readUrl(config))}>Copiar URL</button>
          <p className="muted small">
            {state.lastOkAt ? `Última subida: ${time(state.lastOkAt)}` : 'Aún no se ha subido nada.'}
            {state.pending ? ' · pendiente de enviar' : ''}
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => setShowJson((v) => !v)}>{showJson ? 'Ocultar lo que se sube' : 'Ver lo que se sube'}</button>
          {showJson && preview && <pre className="json-preview">{JSON.stringify(preview, null, 2)}</pre>}
          <ScriptableSetup onCopy={() => void copy(scriptableScript, 'Script copiado. Pégalo en Scriptable.')} />
          <DeleteButton label="Desactivar y borrar" confirmLabel="Toca otra vez para desactivar y borrar" onConfirm={() => void deactivate()} />
        </>
      )}
      {message && <p className="notice" role="status">{message}</p>}
    </section>
  );
}

/** Step-by-step Scriptable setup, with "¿No funciona?", like the Shortcuts instructions. */
function ScriptableSetup({ onCopy }: { onCopy: () => void }) {
  return (
    <>
      <details className="setup">
        <summary>Poner el widget en el iPhone</summary>
        <ol className="steps">
          <li>Instala <b>Scriptable</b> (gratis) desde el App Store.</li>
          <li>
            Toca este botón para copiar el script:
            <button type="button" className="btn btn-secondary" onClick={onCopy}>Copiar script</button>
          </li>
          <li>Abre Scriptable, toca <b>+</b> arriba a la derecha y pega. Toca el título de arriba y llámalo <b>Home</b>. Toca <b>OK</b>.</li>
          <li>Vuelve aquí, toca <b>Copiar URL</b>, y en Scriptable toca el script <b>Home</b>: pega la URL y toca <b>Guardar</b>. Verás una vista previa.</li>
          <li>En la pantalla de inicio, mantén pulsado un hueco → <b>Editar</b> → <b>Añadir widget</b> → <b>Scriptable</b>. Elige el tamaño (pequeño, mediano o grande) y toca <b>Añadir widget</b>.</li>
          <li>Mantén pulsado el widget → <b>Editar widget</b> → <b>Script</b>: <b>Home</b>.</li>
          <li>Pantalla de bloqueo (opcional): mantenla pulsada → <b>Personalizar</b> → <b>Pantalla de bloqueo</b> → toca la zona de widgets → <b>Scriptable</b>, y en el widget elige el script <b>Home</b>.</li>
        </ol>
        <p className="muted small">Al tocar el widget se abre Home en Safari: iOS no deja que un widget abra directamente una app añadida a la pantalla de inicio.</p>
      </details>
      <details className="setup">
        <summary>Poner el widget en el iPad</summary>
        <p className="muted small">El iPad lee la misma dirección que el iPhone: no actives el widget en el Home del iPad, o subiría sus propios datos a otra dirección.</p>
        <ol className="steps">
          <li>En el iPad, instala <b>Scriptable</b> (gratis) desde el App Store.</li>
          <li>Aquí, en el iPhone, toca <b>Copiar script</b> (arriba). Con la misma cuenta de Apple, Bluetooth y Handoff activados, en el iPad lo pegas directamente; si no, envíatelo por AirDrop o Notas.</li>
          <li>En el iPad abre Scriptable, toca <b>+</b>, pega y llama al script <b>Home</b>. Toca <b>OK</b>.</li>
          <li>Aquí, toca <b>Copiar URL</b>. En el iPad, en Scriptable, toca el script <b>Home</b>, pega la URL y toca <b>Guardar</b>. Verás la vista previa extragrande.</li>
          <li>En la pantalla de inicio del iPad, mantén pulsado un hueco → <b>Editar</b> → <b>Añadir widget</b> → <b>Scriptable</b>. El tamaño <b>extragrande</b> (el más ancho) enseña todos los hábitos con su hora, entreno, comidas, chino y gasto del mes.</li>
          <li>Mantén pulsado el widget → <b>Editar widget</b> → <b>Script</b>: <b>Home</b>.</li>
        </ol>
      </details>
      <details className="setup">
        <summary>¿No funciona?</summary>
        <ul className="steps">
          <li><b>«Falta la URL de lectura»</b>: repite el paso 4, o pega la URL en <b>Parameter</b> al editar el widget.</li>
          <li><b>«Aún no hay datos»</b>: abre Home una vez; sube el resumen al abrirse. Comprueba que la URL es la de arriba.</li>
          <li><b>«Datos del …»</b> o una hora antigua: iOS decide cuándo refresca los widgets (cada 15 minutos o más). Abrir Home sube el resumen al momento.</li>
          <li><b>«Sin conexión»</b>: el widget enseña lo último que recibió y se pondrá al día cuando vuelva la red.</li>
          <li>Si cambias de móvil o desactivas y vuelves a activar, la URL cambia: pégala otra vez en Scriptable (paso 4).</li>
        </ul>
      </details>
    </>
  );
}
