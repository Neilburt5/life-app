import { describe, expect, it } from 'vitest';
import { b64urlDecode, b64urlEncode, concat, encryptPayload, vapidAuthorization } from '../../server/src/webpush';

// RFC 8291, Appendix A.
const RFC = {
  plaintext: 'When I grow up, I want to be a watermelon',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

/** EC P-256 JWK from a raw private scalar and uncompressed public point. */
function jwk(privateB64: string, publicB64: string): JsonWebKey {
  const pub = b64urlDecode(publicB64);
  return { kty: 'EC', crv: 'P-256', d: privateB64, x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33, 65)), ext: true };
}

async function ecdhPair(privateB64: string, publicB64: string): Promise<CryptoKeyPair> {
  const privateKey = await crypto.subtle.importKey('jwk', jwk(privateB64, publicB64), { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const publicKey = await crypto.subtle.importKey('raw', b64urlDecode(publicB64), { name: 'ECDH', namedCurve: 'P-256' }, true, []);
  return { privateKey, publicKey };
}

/** The receiving side, written from the RFC independently of the sender code. */
async function decrypt(body: Uint8Array, uaPair: CryptoKeyPair, uaPublic: Uint8Array, auth: Uint8Array): Promise<string> {
  const salt = body.slice(0, 16);
  const idlen = body[20];
  const asPublic = body.slice(21, 21 + idlen);
  const cipher = body.slice(21 + idlen);
  const asKey = await crypto.subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, uaPair.privateKey, 256));
  const derive = async (s: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) => {
    const k = await crypto.subtle.importKey('raw', ikm as Uint8Array<ArrayBuffer>, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s as Uint8Array<ArrayBuffer>, info: info as Uint8Array<ArrayBuffer> }, k, len * 8));
  };
  const enc = (s: string) => new TextEncoder().encode(s);
  const ikm = await derive(auth, shared, concat(enc('WebPush: info\0'), uaPublic, asPublic), 32);
  const cek = await derive(salt, ikm, enc('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await derive(salt, ikm, enc('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, cipher));
  expect(plain[plain.length - 1]).toBe(2);
  return new TextDecoder().decode(plain.slice(0, -1));
}

describe('web push encryption', () => {
  it('matches the RFC 8291 example', async () => {
    const body = await encryptPayload(new TextEncoder().encode(RFC.plaintext), RFC.uaPublic, RFC.auth, {
      senderKeys: await ecdhPair(RFC.asPrivate, RFC.asPublic), salt: b64urlDecode(RFC.salt),
    });
    expect(b64urlEncode(body)).toBe(RFC.body);
  });

  it('round-trips with random keys', async () => {
    const ua = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
    const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const text = JSON.stringify({ title: '💧 Beber agua', body: '8 vasos' });
    const body = await encryptPayload(new TextEncoder().encode(text), b64urlEncode(uaPublic), b64urlEncode(auth));
    expect(await decrypt(body, ua, uaPublic, auth)).toBe(text);
  });

  it('signs a VAPID token the public key verifies', async () => {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const publicKey = b64urlEncode(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
    const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const now = new Date('2026-12-14T10:00:00Z');
    const header = await vapidAuthorization('https://web.push.apple.com/abc/def', { privateJwk, publicKey, subject: 'https://example.org/' }, now);
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header)!;
    expect(m[4]).toBe(publicKey);
    expect(JSON.parse(new TextDecoder().decode(b64urlDecode(m[2])))).toEqual({ aud: 'https://web.push.apple.com', exp: now.getTime() / 1000 + 43200, sub: 'https://example.org/' });
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, b64urlDecode(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
    expect(ok).toBe(true);
  });
});
