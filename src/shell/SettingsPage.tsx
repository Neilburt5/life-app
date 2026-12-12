import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { exportTables, importTables } from '../data/backupStore';
import { countRows, parseBackup } from '../data/backupFormat';
import { db } from '../data/db';
import { useLastBackup } from '../data/hooks';
import { markBackupDone } from '../data/meta';
import { allTableSpecs, MODULES } from '../data/modules';
import { backupFilename, buildBackupBlob } from '../services/backupFile';
import { buildSheets, buildWorkbookBlob, EXPORT_FILENAME } from '../services/excelExport';
import { shareFile } from '../services/shareFile';
import { isStoragePersisted, requestPersistentStorage } from '../services/storagePersistence';
import { repo as financeRepo } from '../modules/finance/data/repository';
import { parseFinanceTrackerBackup } from '../modules/finance/domain/legacyBackup';
import { PageHeader } from '../shared/ui';

const outcomeText = { shared: 'Listo.', downloaded: 'Descargado.', cancelled: 'Cancelado.' } as const;

export function SettingsPage() {
  const [message, setMessage] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const lastBackup = useLastBackup();
  const fileInput = useRef<HTMLInputElement>(null);
  const legacyInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);

  // iOS only opens the share sheet while the tap is fresh, so the data is read first
  // and shareFile is called right after, with nothing slow in between.
  const backup = async () => {
    try {
      const tables = await exportTables(db, allTableSpecs());
      const outcome = await shareFile(buildBackupBlob(tables), backupFilename());
      if (outcome === 'cancelled') {
        setMessage('Copia cancelada.');
        return;
      }
      await markBackupDone();
      // Safari is likelier to grant persistent storage after the user acts on their data.
      if (!persisted) setPersisted(await requestPersistentStorage());
      setMessage(`Copia guardada (${countRows(tables)} registros). Guárdala en Archivos o iCloud Drive.`);
    } catch {
      setMessage('No se pudo crear la copia. Tus datos siguen intactos.');
    }
  };

  const exportExcel = async () => {
    try {
      const tables = await exportTables(db, allTableSpecs(), { photos: false });
      const outcome = await shareFile(buildWorkbookBlob(buildSheets(tables, MODULES)), EXPORT_FILENAME);
      setMessage(outcomeText[outcome]);
    } catch {
      setMessage('No se pudo crear el Excel.');
    }
  };

  const restore = async (file: File) => {
    try {
      const parsed = parseBackup(await file.text(), allTableSpecs());
      if (!parsed.ok) {
        setMessage(parsed.error);
        return;
      }
      const { added, skipped } = await importTables(db, allTableSpecs(), parsed.tables);
      setMessage(`Restaurado: ${added} registros añadidos${skipped ? `, ${skipped} ya estaban` : ''}.`);
    } catch {
      setMessage('No se pudo restaurar la copia. No se ha cambiado nada.');
    }
  };

  const importLegacy = async (file: File) => {
    try {
      const parsed = parseFinanceTrackerBackup(await file.text());
      if (!parsed.ok) {
        setMessage(parsed.error);
        return;
      }
      const { added, skipped } = await financeRepo.importFinanceTrackerBackup(parsed.data);
      setMessage(`Mis Finanzas importada: ${added} registros añadidos${skipped ? `, ${skipped} ya estaban` : ''}.`);
    } catch {
      setMessage('No se pudo importar la copia. No se ha cambiado nada.');
    }
  };

  return (
    <div className="screen">
      <PageHeader title="Ajustes" back />

      <section className="panel stack">
        <h2>Copia de seguridad</h2>
        <p className="muted">Tus datos solo viven en este móvil. Guarda una copia de vez en cuando por si cambias de móvil o borras la app.</p>
        <p className="small">
          {lastBackup ? `Última copia: ${new Date(lastBackup).toLocaleDateString('es-ES')}` : 'Aún no has guardado ninguna copia.'}
        </p>
        <button type="button" className="btn btn-primary" onClick={backup}>Guardar copia</button>
        <button type="button" className="btn btn-secondary" onClick={() => fileInput.current?.click()}>Restaurar una copia</button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void restore(file);
            e.target.value = '';
          }}
        />
        <p className="muted small">Restaurar solo añade lo que falta: nunca borra ni sobrescribe lo que ya tienes.</p>
      </section>

      <section className="panel stack">
        <h2>Excel</h2>
        <p className="muted">Un archivo con una hoja por tipo de registro y una fila por registro, listo para tablas dinámicas.</p>
        <button type="button" className="btn btn-secondary" onClick={exportExcel}>Exportar a Excel</button>
      </section>

      <section className="panel stack">
        <h2>Finanzas</h2>
        <p className="muted">Trae todo lo que tenías en la app Mis Finanzas: cuentas, movimientos, suscripciones, inversiones y reglas de comercios. Exporta antes una copia desde Mis Finanzas.</p>
        <button type="button" className="btn btn-secondary" onClick={() => legacyInput.current?.click()}>Importar copia de Mis Finanzas</button>
        <input
          ref={legacyInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importLegacy(file);
            e.target.value = '';
          }}
        />
        <Link to="/finanzas/apple-pay" className="btn btn-secondary">Importar pagos de Apple Pay</Link>
      </section>

      <section className="panel stack">
        <h2>Avisos</h2>
        <p className="muted">Los recordatorios de tus hábitos llegarán como notificaciones en la Fase 5.</p>
        <button type="button" className="btn btn-secondary" disabled>Activar avisos</button>
      </section>

      {message && <p className="notice" role="status">{message}</p>}

      <section className="stack">
        <p className="build">Versión {new Date(__BUILD_TIME__).toLocaleString('es-ES')}</p>
        {persisted !== null && (
          <p className="build">{persisted ? 'Almacenamiento protegido' : 'iOS no ha marcado los datos como protegidos. Es normal: tu copia de seguridad es la protección.'}</p>
        )}
      </section>
    </div>
  );
}
