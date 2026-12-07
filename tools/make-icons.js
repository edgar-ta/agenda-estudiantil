// Genera íconos PNG (sin dependencias) para el manifest.
// Uso: node tools/make-icons.js src/assets/icons
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const outDir = process.argv[2];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0;
});
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const png = (size, px) => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const BG = hex('#282d32'), WHITE = [255, 255, 255], RED = hex('#a64b4b'), GREEN = hex('#4f7965'), GREY = hex('#d6d9dc');

// Distancias con signo (coordenadas normalizadas 0..1)
const roundRect = (x, y, x0, y0, x1, y1, r) => {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 - r, hy = (y1 - y0) / 2 - r;
  const dx = Math.abs(x - cx) - hx, dy = Math.abs(y - cy) - hy;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};
const segment = (x, y, ax, ay, bx, by, w) => {
  const px = x - ax, py = y - ay, vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, (px * vx + py * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - vx * t, py - vy * t) - w;
};

// Devuelve el color de un punto; `s` escala el dibujo hacia el centro (zona segura maskable).
function shade(x, y, s, roundedBg) {
  if (roundedBg && roundRect(x, y, 0, 0, 1, 1, 0.2) > 0) return null;
  const u = (x - 0.5) / s + 0.5, v = (y - 0.5) / s + 0.5;
  // anillos
  for (const rx of [0.36, 0.64]) if (roundRect(u, v, rx - 0.03, 0.17, rx + 0.03, 0.3, 0.03) < 0) return GREY;
  const body = roundRect(u, v, 0.2, 0.23, 0.8, 0.8, 0.07);
  if (body < 0) {
    if (v < 0.38) return RED;
    if (segment(u, v, 0.36, 0.58, 0.46, 0.68, 0.035) < 0 || segment(u, v, 0.46, 0.68, 0.65, 0.48, 0.035) < 0) return GREEN;
    return WHITE;
  }
  return BG;
}

function render(size, s, roundedBg) {
  const px = Buffer.alloc(size * size * 4), N = 4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
      const c = shade((x + (sx + 0.5) / N) / size, (y + (sy + 0.5) / N) / size, s, roundedBg);
      if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
    }
    const i = (y * size + x) * 4;
    if (a) { px[i] = r / a; px[i + 1] = g / a; px[i + 2] = b / a; px[i + 3] = 255 * a / (N * N); }
  }
  return png(size, px);
}

fs.mkdirSync(outDir, { recursive: true });
const out = (name, buf) => { fs.writeFileSync(path.join(outDir, name), buf); console.log(name, buf.length, 'bytes'); };
out('icon-192.png', render(192, 1, true));
out('icon-512.png', render(512, 1, true));
out('icon-maskable-512.png', render(512, 0.78, false));
out('apple-touch-icon.png', render(180, 0.9, false));
