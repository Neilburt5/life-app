import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { exportTables, importTables } from '../data/backupStore';
import { countRows, parseBackup } from '../data/backupFormat';
import { db } from '../data/db';
import { useLastBackup } from '../data/hooks';
import { markBackupDone } from '../data/meta';
import { allTableSpecs, MODULES } from '../data/modules';
import { backupFilename, buildBackupBlob } from '../services/backupFile';
import { buildSheets, EXPORT_FILENAME } from '../services/excelExport';
import { shareFile } from '../services/shareFile';
import { isStoragePersisted, requestPersistentStorage } from '../services/storagePersistence';
import { repo as financeRepo } from '../modules/finance/data/repository';
import { parseFinanceTrackerBackup } from '../modules/finance/domain/legacyBackup';
import { PushSettings } from '../modules/reminders/components/PushSettings';
import { WidgetSettings } from '../modules/widget/components/WidgetSettings';
import { usePhotoStats } from '../modules/training/hooks/usePhotoStats';
import { formatBytes } from '../shared/formatBytes';
import { PageHeader } from '../shared/ui';
import { AppearanceSettings } from './AppearanceSettings';
import { deviceWord } from '../shared/layout';
import { SyncSettings } from '../modules/sync/components/SyncSettings';

const outcomeText = { shared: 'Listo.', downloaded: 'Descargado.', cancelled: 'Cancelado.' } as const;

export function SettingsPage() {
  const [message, setMessage] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const lastBackup = useLastBackup();
  const fileInput = useRef<HTMLInputElement>(null);
  const legacyInput = useRef<HTMLInputElement>(null);
  const photoStats = usePhotoStats();
  const [prepared, setPrepared] = useState<{ blob: Blob; rows: number } | null>(null);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);

  const sendBackup = async (blob: Blob, rows: number) => {
    const outcome = await shareFile(blob, backupFilename());
    if (outcome === 'cancelled') {
      setMessage('Copia cancelada.');
      return;
    }
    await markBackupDone();
    setPrepared(null);
    // Safari is likelier to grant persistent storage after the user acts on their data.
    if (!persisted) setPersisted(await requestPersistentStorage());
    setMessage(`Copia guardada (${rows} registros, ${formatBytes(blob.size)}). Guárdala en Archivos o iCloud Drive.`);
  };

  // iOS only opens the share sheet while the tap is fresh, so the data is read first
  // and shareFile is called right after, with nothing slow in between.
  const backup = async (photos: boolean) => {
    try {
      const tables = await exportTables(db, allTableSpecs(), { photos });
      await sendBackup(buildBackupBlob(tables), countRows(tables));
    } catch {
      setMessage('No se pudo crear la copia. Tus datos siguen intactos.');
    }
  };

  // With photos, encoding can take a few seconds: that would make the share sheet refuse the tap.
  // So it is prepared first, and shared with a second, fresh tap.
  const prepareWithPhotos = async () => {
    setPreparing(true);
    setMessage(null);
    try {
      const tables = await exportTables(db, allTableSpecs(), { photos: true });
      setPrepared({ blob: buildBackupBlob(tables), rows: countRows(tables) });
    } catch {
      setMessage('No se pudo preparar la copia. Tus datos siguen intactos.');
    } finally {
      setPreparing(false);
    }
  };

  const exportExcel = async () => {
    try {
      const [tables, { buildWorkbookBlob }] = await Promise.all([
        exportTables(db, allTableSpecs(), { photos: false }),
        import('../services/excelWorkbook'),
      ]);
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

      <AppearanceSettings />

      <SyncSettings />

      <section className="panel stack">
        <h2>Copia de seguridad</h2>
        <p className="muted">Tus datos solo viven en este {deviceWord()}. Guarda una copia de vez en cuando por si lo cambias o borras la app.</p>
        <p className="small">
          {lastBackup ? `Última copia: ${new Date(lastBackup).toLocaleDateString('es-ES')}` : 'Aún no has guardado ninguna copia.'}
        </p>
        {photoStats && photoStats.count > 0 ? (
          <>
            <p className="notice">
              Tienes {photoStats.count} {photoStats.count === 1 ? 'foto' : 'fotos'}: ocupan unos {formatBytes(photoStats.backupBytes)} en la copia.
            </p>
            {prepared ? (
              <button type="button" className="btn btn-primary" onClick={() => void sendBackup(prepared.blob, prepared.rows).catch(() => setMessage("No se pudo guardar la copia. Tus datos siguen intactos."))}>
                Guardar copia con fotos ({formatBytes(prepared.blob.size)})
              </button>
            ) : (
              <button type="button" className="btn btn-primary" disabled={preparing} onClick={prepareWithPhotos}>
                {preparing ? 'Preparando la copia…' : 'Preparar copia con fotos'}
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => void backup(false)}>Guardar copia sin fotos</button>
          </>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => void backup(true)}>Guardar copia</button>
        )}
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

      <PushSettings />

      <WidgetSettings />

      {message && <p className="notice" role="status">{message}</p>}

      <section className="stack">
        <img className="brand-logo" src={`${import.meta.env.BASE_URL}logo-home.png`} alt="Home" width={88} height={88} />
        <p className="build">Versión {new Date(__BUILD_TIME__).toLocaleString('es-ES')}</p>
        {persisted !== null && (
          <p className="build">{persisted ? 'Almacenamiento protegido' : 'iOS no ha marcado los datos como protegidos. Es normal: tu copia de seguridad es la protección.'}</p>
        )}
      </section>
    </div>
  );
}
