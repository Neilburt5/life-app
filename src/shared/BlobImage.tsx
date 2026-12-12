import { useObjectUrl } from './useObjectUrl';

/** An <img> for a stored Blob. */
export function BlobImage({ blob, alt, className }: { blob: Blob | null | undefined; alt: string; className?: string }) {
  const url = useObjectUrl(blob);
  if (!url) return null;
  return <img src={url} alt={alt} className={className} loading="lazy" decoding="async" />;
}
