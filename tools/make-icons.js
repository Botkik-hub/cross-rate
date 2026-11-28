// Renders the icon PNGs from the same geometry as icons/icon.svg (two overlapping rings).
// Not part of the runtime. Usage: node tools/make-icons.js
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0xf6, 0xf4, 0xef];
const FG = [0x1f, 0x6b, 0x4f];
const RINGS = [
  { cx: 200, cy: 256 },
  { cx: 312, cy: 256 },
];
const R = 120;
const STROKE = 36;
const SS = 4; // supersampling per axis

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, scale) {
  // scale < 1 shrinks the mark toward the center (maskable safe zone).
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const unit = 512 / size;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let hits = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = ((x + (sx + 0.5) / SS) * unit - 256) / scale + 256;
          const py = ((y + (sy + 0.5) / SS) * unit - 256) / scale + 256;
          if (RINGS.some(({ cx, cy }) => Math.abs(Math.hypot(px - cx, py - cy) - R) <= STROKE / 2)) hits++;
        }
      }
      const a = hits / (SS * SS);
      const o = y * (size * 3 + 1) + 1 + x * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(BG[i] * (1 - a) + FG[i] * a);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB, no alpha (iOS needs an opaque touch icon)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../icons/', import.meta.url);
writeFileSync(new URL('icon-192.png', out), png(192, 1));
writeFileSync(new URL('icon-512.png', out), png(512, 1));
writeFileSync(new URL('icon-maskable-512.png', out), png(512, 0.72));
writeFileSync(new URL('apple-touch-icon-180.png', out), png(180, 0.86));
console.log('icons written');
