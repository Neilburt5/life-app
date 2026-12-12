import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resizePhoto } from '../../../services/imageResize';
import { BlobImage } from '../../../shared/BlobImage';
import { formatDayShort, todayIso } from '../../../shared/dates';
import { trainingRepo } from '../data/repository';
import { usePhotos } from '../hooks/usePhotos';

/** Progress photos on Progreso: add from the camera or the library, grid, compare. */
export function PhotosPanel() {
  const photos = usePhotos();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const { blob, width, height } = await resizePhoto(file);
        await trainingRepo.addPhoto({ day: todayIso(), blob, width, height, note: '' });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la foto.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel stack" aria-label="Fotos de progreso">
      <div className="panel-head">
        <h2>Fotos de progreso</h2>
        {photos && photos.length >= 2 && <Link to="/entreno/fotos/comparar" className="btn-small">Comparar</Link>}
      </div>

      {photos && photos.length > 0 ? (
        <ul className="photo-grid">
          {photos.map((p) => (
            <li key={p.id}>
              <Link to={`/entreno/fotos/${p.id}`} className="photo-thumb">
                <BlobImage blob={p.blob} alt={`Foto del ${formatDayShort(p.day)}`} />
                <span>{formatDayShort(p.day)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Hazte una foto cada pocas semanas, con la misma luz y postura, y compáralas lado a lado.</p>
      )}

      <label className={`btn btn-secondary file-btn ${busy ? 'is-busy' : ''}`}>
        {busy ? 'Guardando foto…' : 'Añadir foto (cámara o carrete)'}
        <input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
      </label>
      {error && <p className="error">{error}</p>}
      <p className="small muted">Se guardan solo en este iPhone, reducidas a 1080 px. Entran en la copia de seguridad.</p>
    </section>
  );
}
