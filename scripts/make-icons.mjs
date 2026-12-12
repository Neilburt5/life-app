// Rasterizes public/icon.svg geometry (no deps) into the PWA PNG set + favicon.ico.
// Usage: node scripts/make-icons.mjs public   (keep the shapes in sync with icon.svg)
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const NAVY = hex('#1b2a4a'), TRACK = hex('#34446a'), WHITE = hex('#ffffff'), MINT = hex('#7fd1ae');

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

// Colour at a point in the 512 design space.
function shade(x, y) {
  let c = NAVY;
  const r = Math.hypot(x - 256, y - 226);
  if (Math.abs(r - 112) <= 17) c = TRACK;
  const ang = Math.atan2(y - 226, x - 256);
  const inArc = Math.abs(r - 112) <= 17 && !(ang < -Math.PI / 2 && ang > -Math.PI);
  if (inArc || Math.hypot(x - 256, y - 114) <= 17 || Math.hypot(x - 144, y - 226) <= 17) c = WHITE;
  if (segDist(x, y, 206, 228, 242, 264) <= 16 || segDist(x, y, 242, 264, 310, 188) <= 16) c = MINT;
  if (x >= 136 && x <= 376 && ((y >= 384 && y <= 400) || (y >= 414 && y <= 430))) c = MINT;
  return c;
}

function render(size, scale = 1) {
  const S = 4; // supersampling
  const px = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const u = ((i + (sx + 0.5) / S) / size) * 512, v = ((j + (sy + 0.5) / S) / size) * 512;
        const c = shade(256 + (u - 256) / scale, 256 + (v - 256) / scale);
        r += c[0]; g += c[1]; b += c[2];
      }
      const o = (j * size + i) * 4;
      px[o] = r / (S * S); px[o + 1] = g / (S * S); px[o + 2] = b / (S * S); px[o + 3] = 255;
    }
  }
  return png(size, px);
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function ico(pngBuf, size) {
  const h = Buffer.alloc(22);
  h.writeUInt16LE(0, 0); h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4);
  h[6] = size; h[7] = size; h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12);
  h.writeUInt32LE(pngBuf.length, 14); h.writeUInt32LE(22, 18);
  return Buffer.concat([h, pngBuf]);
}

writeFileSync(join(out, 'pwa-64x64.png'), render(64));
writeFileSync(join(out, 'pwa-192x192.png'), render(192));
writeFileSync(join(out, 'pwa-512x512.png'), render(512));
writeFileSync(join(out, 'maskable-icon-512x512.png'), render(512, 0.8)); // inside the maskable safe zone
writeFileSync(join(out, 'apple-touch-icon-180x180.png'), render(180, 0.9));
writeFileSync(join(out, 'favicon.ico'), ico(render(48), 48));
console.log('icons written to', out);
