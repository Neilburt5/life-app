/** Blob <-> data URL, for photos in the JSON backup. Works in browsers and in Node (tests). */

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`;
}

export function isDataUrl(v: unknown): v is string {
  return typeof v === 'string' && /^data:[\w/+.-]+;base64,[A-Za-z0-9+/]*={0,2}$/.test(v);
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  const type = dataUrl.slice(5, dataUrl.indexOf(';'));
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Size in bytes a blob takes once base64-encoded in the backup. */
export const base64Size = (bytes: number): number => Math.ceil(bytes / 3) * 4;
