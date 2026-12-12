import { useState } from 'react';
import { BlobImage } from '../../../shared/BlobImage';
import { daysBetween, formatDayShort } from '../../../shared/dates';
import { Loading, PageHeader } from '../../../shared/ui';
import type { ProgressPhoto } from '../domain/types';
import { usePhotos } from '../hooks/usePhotos';

/** Two photos side by side; by default the oldest and the newest. */
export function PhotoCompare() {
  const photos = usePhotos();
  if (!photos) return <Loading />;
  if (photos.length < 2) return <div className="screen"><PageHeader title="Comparar" back /><p className="muted">Necesitas al menos dos fotos para comparar.</p></div>;
  return <Compare photos={photos} />;
}

function Compare({ photos }: { photos: ProgressPhoto[] }) {
  // photos are newest first
  const [beforeId, setBeforeId] = useState(photos[photos.length - 1].id);
  const [afterId, setAfterId] = useState(photos[0].id);
  const before = photos.find((p) => p.id === beforeId) ?? photos[photos.length - 1];
  const after = photos.find((p) => p.id === afterId) ?? photos[0];
  const gap = Math.abs(daysBetween(before.day, after.day));
  const label = (p: ProgressPhoto) => `${formatDayShort(p.day)}${p.note ? ` · ${p.note}` : ''}`;

  return (
    <div className="screen">
      <PageHeader title="Comparar fotos" back />
      <div className="compare">
        {[{ value: beforeId, set: setBeforeId, photo: before, title: 'Antes' }, { value: afterId, set: setAfterId, photo: after, title: 'Después' }].map((side) => (
          <figure key={side.title} className="compare-side">
            <BlobImage blob={side.photo.blob} alt={`${side.title}: ${label(side.photo)}`} />
            <figcaption>
              <select value={side.value} onChange={(e) => side.set(e.target.value)} aria-label={`Foto de ${side.title.toLowerCase()}`}>
                {photos.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
              </select>
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="muted compare-gap">{gap === 0 ? 'El mismo día' : `${gap} ${gap === 1 ? 'día' : 'días'} entre las dos fotos`}</p>
    </div>
  );
}
