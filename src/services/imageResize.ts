import { fitSize, PHOTO_MAX_SIDE, PHOTO_QUALITY } from '../modules/training/domain/media';

type Source = ImageBitmap | HTMLImageElement;

/** Decodes an image file, applying its EXIF orientation. */
async function load(file: Blob): Promise<Source> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* fall back to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * A photo from the camera or the library, scaled to 1080 px on the long side and re-encoded as JPEG ~0.8.
 * iOS hands HEIC photos over as JPEG when picked through a file input.
 */
export async function resizePhoto(file: Blob, maxSide: number = PHOTO_MAX_SIDE): Promise<{ blob: Blob; width: number; height: number }> {
  const source = await load(file);
  const srcW = 'naturalWidth' in source ? source.naturalWidth : source.width;
  const srcH = 'naturalHeight' in source ? source.naturalHeight : source.height;
  const { width, height } = fitSize(srcW, srcH, maxSide);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la foto.');
  ctx.drawImage(source, 0, 0, width, height);
  if ('close' in source) source.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY));
  if (!blob) throw new Error('No se pudo procesar la foto.');
  return { blob, width, height };
}
