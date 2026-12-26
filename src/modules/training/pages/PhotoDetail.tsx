import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BlobImage } from '../../../shared/BlobImage';
import { formatDayLong, isIsoDay } from '../../../shared/dates';
import { DeleteButton, Errors, Field, Loading, PageHeader } from '../../../shared/ui';
import { trainingRepo } from '../data/repository';
import type { ProgressPhoto } from '../domain/types';
import { usePhotos } from '../hooks/usePhotos';

export function PhotoDetail() {
  const { id } = useParams();
  const photos = usePhotos();
  if (!photos) return <Loading />;
  const photo = photos.find((p) => p.id === id);
  if (!photo) return <div className="screen"><PageHeader title="Foto" back /><p className="muted">Esta foto ya no existe.</p></div>;
  return <PhotoEditor key={photo.id} photo={photo} />;
}

function PhotoEditor({ photo }: { photo: ProgressPhoto }) {
  const navigate = useNavigate();
  const [day, setDay] = useState(photo.day);
  const [note, setNote] = useState(photo.note);
  const [errors, setErrors] = useState<string[]>([]);
  const changed = day !== photo.day || note !== photo.note;

  const save = async () => {
    if (!isIsoDay(day)) {
      setErrors(['La fecha no es válida.']);
      return;
    }
    await trainingRepo.updatePhoto(photo.id, { day, note: note.trim() });
    navigate(-1);
  };

  return (
    <div className="screen form-screen">
      <PageHeader title="Foto de progreso" back />
      <BlobImage blob={photo.blob} alt={`Foto del ${formatDayLong(photo.day)}`} className="photo-full" />
      <Field label="Fecha"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
      <Field label="Nota (opcional)"><input type="text" value={note} maxLength={80} placeholder="Frente, perfil, en ayunas…" onChange={(e) => setNote(e.target.value)} /></Field>
      <Errors errors={errors} />
      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={!changed} onClick={save}>Guardar cambios</button>
        <DeleteButton undo="Foto borrada" label="Borrar foto" onConfirm={async () => { await trainingRepo.deletePhoto(photo.id); navigate(-1); }} />
      </div>
    </div>
  );
}
