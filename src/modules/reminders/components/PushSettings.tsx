import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { disablePush, enablePush, pushSupport, sendTestPush, setSetting } from '../data/pushClient';
import type { ReminderSettings } from '../domain/pushPlan';
import { usePushDevice, useReminderSettings } from '../hooks/usePush';

/** Ajustes → Avisos: turn push on/off, Chino, backup and Sunday reminders, a test notification. */
export function PushSettings() {
  const device = usePushDevice();
  const settings = useReminderSettings();
  const habitReminders = useLiveQuery(async () => (await db.habits.toArray()).filter((h) => !h.archived).reduce((n, h) => n + h.reminders.length, 0), []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const support = pushSupport();

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage(done);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Algo falló.');
    } finally {
      setBusy(false);
    }
  };

  if (device === undefined || !settings || habitReminders === undefined) return null;

  return (
    <section className="panel stack">
      <h2>Avisos</h2>
      {support === 'unconfigured' && <p className="muted">El servidor de avisos aún no está activo.</p>}
      {support === 'install' && (
        <p className="muted">Para recibir avisos, añade la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrela desde allí. Necesita iOS 16.4 o posterior.</p>
      )}
      {support === 'unsupported' && <p className="muted">Este navegador no admite avisos.</p>}

      {support === 'ok' && !device && (
        <>
          <p className="muted">Recordatorios de tus hábitos a su hora, aunque la app esté cerrada. Si ya lo has hecho ese día, no te avisa.</p>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(enablePush, 'Avisos activados.')}>Activar avisos</button>
        </>
      )}

      {support === 'ok' && device && (
        <>
          <p className="muted">Activados en este iPhone · {habitReminders} {habitReminders === 1 ? 'recordatorio' : 'recordatorios'} de hábitos (se configuran en cada hábito).</p>
          <TimedSwitch label="Chino: recordatorio diario" hint="No avisa si ya no te quedan tarjetas hoy." settingKey="chinese" value={settings.chinese} fallback="20:30" />
          <TimedSwitch label="Copia de seguridad" hint="Avisa a esa hora cuando tu última copia tiene más de 30 días." settingKey="backup" value={settings.backup} fallback="20:00" />
          <TimedSwitch label="Tu semana: aviso del domingo" hint="Los domingos a esa hora, para ver tu resumen semanal." settingKey="weekly" value={settings.weekly} fallback="20:00" />
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(sendTestPush, 'Aviso de prueba enviado. Debería llegar en unos segundos.')}>Enviar aviso de prueba</button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(disablePush, 'Avisos desactivados en este iPhone.')}>Desactivar avisos</button>
        </>
      )}
      {message && <p className="notice" role="status">{message}</p>}
      <p className="muted small">El servidor de avisos solo conoce el texto y la hora de cada aviso, nunca tus datos.</p>
    </section>
  );
}

function TimedSwitch({ label, hint, settingKey, value, fallback }: { label: string; hint: string; settingKey: keyof ReminderSettings; value: string | null; fallback: string }) {
  return (
    <div className="timed-switch">
      <label className="switch-row">
        <span>{label}</span>
        <input type="checkbox" role="switch" checked={value !== null} onChange={(e) => setSetting(settingKey, e.target.checked ? fallback : null)} />
      </label>
      {value !== null && (
        <label className="field">
          <span className="field-label">Hora</span>
          <input type="time" value={value} onChange={(e) => e.target.value && setSetting(settingKey, e.target.value)} />
        </label>
      )}
      <span className="field-hint">{hint}</span>
    </div>
  );
}
