/**
 * End-to-end encryption for sync (T92): AES-GCM 256 with the browser's Web Crypto, a fresh 12-byte
 * IV per batch, the vault id as additional data (a batch can't be moved to another vault).
 * The key is made on the first device and travels only inside the pairing link.
 */

const toB64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const toB64url = (bytes: Uint8Array) => toB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (text: string) => fromB64(text.replace(/-/g, '+').replace(/_/g, '/'));

/** 32 random bytes, base64url (43 characters). */
export function newKey(): string {
  return toB64url(crypto.getRandomValues(new Uint8Array(32)));
}

const imported = new Map<string, Promise<CryptoKey>>();
function importKey(key: string): Promise<CryptoKey> {
  let k = imported.get(key);
  if (!k) {
    k = crypto.subtle.importKey('raw', fromB64url(key), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    imported.set(key, k);
  }
  return k;
}

/** Text -> base64 of IV + ciphertext. */
export async function encryptText(key: string, vault: string, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(vault) },
    await importKey(key),
    new TextEncoder().encode(text),
  ));
  const out = new Uint8Array(iv.length + sealed.length);
  out.set(iv);
  out.set(sealed, iv.length);
  return toB64(out);
}

/** The reverse; throws if the key or vault is wrong or the data was changed. */
export async function decryptText(key: string, vault: string, data: string): Promise<string> {
  const bytes = fromB64(data);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: new TextEncoder().encode(vault) },
    await importKey(key),
    bytes.subarray(12),
  );
  return new TextDecoder().decode(plain);
}
