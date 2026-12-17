import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { todayIso } from '../../../shared/dates';
import { DeleteButton } from '../../../shared/ui';
import { loadSummaryInput } from '../data/loadSummaryInput';
import { readUrl, widgetClient } from '../data/widgetClient';
import { buildSummary } from '../domain/summary';
import { useWidgetState } from '../hooks/useWidgetState';

const time = (iso: string) => {
  const d = new Date(iso);
  const sameDay = todayIso(d) === todayIso();
  return sameDay ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** Ajustes → Widget (phase 14): publish the Hoy summary at a secret read-only URL for an iPhone widget. */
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
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('URL copiada.');
    } catch {
      setMessage('No se pudo copiar. Mantén pulsada la URL para copiarla.');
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
          <DeleteButton label="Desactivar y borrar" confirmLabel="Toca otra vez para desactivar y borrar" onConfirm={() => void deactivate()} />
        </>
      )}
      {message && <p className="notice" role="status">{message}</p>}
    </section>
  );
}
