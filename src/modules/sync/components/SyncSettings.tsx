import { useState } from 'react';
import { todayIso } from '../../../shared/dates';
import { deviceWord } from '../../../shared/layout';
import { DeleteButton } from '../../../shared/ui';
import { widgetClient } from '../../widget/data/widgetClient';
import { DEFAULT_SYNC_URL, syncEngine } from '../data/syncEngine';
import { decodePairing, encodePairing } from '../domain/protocol';
import { useSyncStatus } from '../hooks/useSyncStatus';

const when = (iso: string) => {
  const d = new Date(iso);
  const clock = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return todayIso(d) === todayIso() ? `a las ${clock}` : `el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} a las ${clock}`;
};

/** Ajustes → Sincronizar (phase 19, T92): the same data on the iPhone and the iPad, end-to-end encrypted. */
export function SyncSettings() {
  const { config, pending } = useSyncStatus();
  const [url, setUrl] = useState(() => widgetClient().getState().config?.workerUrl ?? DEFAULT_SYNC_URL);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<null | 'activate' | 'join' | 'sync'>(null);
  const [message, setMessage] = useState<string | null>(null);
  const device = deviceWord();
  const engine = syncEngine();
  if (config === undefined) return null;

  const activate = async () => {
    setBusy('activate');
    setMessage(null);
    const result = await engine.activate(url);
    setBusy(null);
    setMessage({
      ok: 'Activado. Ahora toca «Copiar código» y pégalo en Ajustes → Sincronizar del otro dispositivo.',
      'bad-url': 'Esa dirección no vale. Pega la URL del Worker, empieza por https://',
      offline: 'Sin conexión. Actívalo cuando tengas red.',
      error: 'No se pudo activar. Comprueba la URL del Worker e inténtalo otra vez.',
    }[result]);
  };

  const join = async () => {
    const pairing = decodePairing(code);
    if (!pairing) {
      setMessage('Ese código no vale. Cópialo otra vez entero.');
      return;
    }
    setBusy('join');
    setMessage(null);
    const result = await engine.join(pairing);
    setBusy(null);
    if (result === 'ok') {
      if (pairing.widget) widgetClient().adopt(pairing.widget);
      setCode('');
    }
    setMessage({
      ok: `Unido. Este ${device} ya tiene los datos del otro dispositivo y los dos se mantendrán iguales.`,
      offline: 'Sin conexión. Inténtalo cuando tengas red.',
      gone: 'Ese código ya no sirve: la sincronización se borró. Actívala otra vez en el otro dispositivo.',
      error: 'No se pudo unir. Inténtalo otra vez.',
    }[result]);
  };

  const copyCode = async () => {
    const pairing = await engine.pairing();
    if (!pairing) return;
    const widget = widgetClient().getState().config;
    try {
      await navigator.clipboard.writeText(encodePairing({ ...pairing, ...(widget ? { widget } : {}) }));
      setMessage('Código copiado. Pégalo en Ajustes → Sincronizar del otro dispositivo.');
    } catch {
      setMessage('No se pudo copiar. Inténtalo otra vez.');
    }
  };

  const syncNow = async () => {
    setBusy('sync');
    setMessage(null);
    await engine.sync();
    setBusy(null);
  };

  const leave = async (deleteRemote: boolean) => {
    const done = await engine.leave(deleteRemote);
    setMessage(done
      ? deleteRemote ? 'Sincronización borrada del servidor. Tus datos siguen en cada dispositivo.' : `Este ${device} ya no sincroniza. Sus datos se quedan aquí.`
      : 'No se pudo borrar del servidor (¿sin conexión?). Inténtalo con red.');
  };

  if (!config) {
    return (
      <section className="panel stack">
        <h2>Sincronizar</h2>
        <p className="muted">Los mismos datos en el iPhone y el iPad, sin pasar copias. Todo sale cifrado: el servidor guarda datos que no puede leer y la clave solo está en tus dispositivos. Las fotos se quedan en el dispositivo donde las hiciste.</p>
        <h3 className="sync-sub">Empezar en este {device}</h3>
        <label className="field">
          <span className="field-label">URL del Worker</span>
          <input type="url" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={url} onChange={(e) => setUrl(e.target.value)} />
        </label>
        <button type="button" className="btn btn-primary" disabled={busy !== null || !url.trim()} onClick={() => void activate()}>
          {busy === 'activate' ? 'Activando…' : `Activar en este ${device}`}
        </button>
        <h3 className="sync-sub">Unir a otro dispositivo</h3>
        <p className="muted small">En el dispositivo donde ya está activada: Ajustes → Sincronizar → <b>Copiar código</b>. Pásalo aquí (en el mismo iCloud se pega directamente; si no, por AirDrop o Notas) y pégalo:</p>
        <label className="field">
          <span className="field-label">Código de emparejado</span>
          <textarea className="textarea sync-code" rows={3} autoCapitalize="off" autoCorrect="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <p className="muted small">Lo que ya hay en este {device} se mantiene y se suma. Si el mismo registro está en los dos, se queda el del otro dispositivo.</p>
        <button type="button" className="btn btn-secondary" disabled={busy !== null || !code.trim()} onClick={() => void join()}>
          {busy === 'join' ? 'Uniendo…' : `Unir este ${device}`}
        </button>
        {message && <p className="notice" role="status">{message}</p>}
      </section>
    );
  }

  const status = config.lastError === 'offline'
    ? 'Sin conexión: los cambios se enviarán cuando vuelva la red.'
    : config.lastError === 'gone'
      ? 'La sincronización se borró desde otro dispositivo. Deja de sincronizar aquí; tus datos se quedan.'
      : config.lastError
        ? 'No se pudo sincronizar. Se volverá a intentar solo.'
        : config.lastSyncAt ? `Sincronizado ${when(config.lastSyncAt)}.` : 'Aún no se ha sincronizado.';

  return (
    <section className="panel stack">
      <h2>Sincronizar</h2>
      <p className="muted">{status}{pending > 0 ? ` ${pending} ${pending === 1 ? 'cambio' : 'cambios'} por enviar.` : ''}</p>
      <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={() => void syncNow()}>
        {busy === 'sync' ? 'Sincronizando…' : 'Sincronizar ahora'}
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => void copyCode()}>Copiar código para el otro dispositivo</button>
      <p className="muted small">Con ese código se pueden leer y cambiar tus datos: pásalo solo a tus dispositivos y bórralo de Notas después.</p>
      <button type="button" className="link-quiet" onClick={() => void leave(false)}>Dejar de sincronizar en este {device}</button>
      <DeleteButton label="Borrar del servidor y dejar de sincronizar" confirmLabel="Toca otra vez: ningún dispositivo seguirá sincronizando" onConfirm={() => void leave(true)} />
      {message && <p className="notice" role="status">{message}</p>}
    </section>
  );
}
