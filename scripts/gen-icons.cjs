// Generates public/icons/icon-192.png and public/icons/icon-512.png
// A simple flat "train on rails" mark on a brand-blue background.
// Run: node scripts/gen-icons.cjs
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ─── Tiny PNG encoder (RGBA, no deps) ────────────────────────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ─── Drawing helpers ─────────────────────────────────────────────────────────
function insideCircle(px, py, cx, cy, r) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function insideRoundedRect(px, py, x0, y0, x1, y1, r) {
  if (px < x0 || px > x1 || py < y0 || py > y1) return false;
  const cx = Math.min(Math.max(px, x0 + r), x1 - r);
  const cy = Math.min(Math.max(py, y0 + r), y1 - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

const C_BG = [2, 132, 199, 255];        // brand blue #0284c7
const C_BODY = [255, 255, 255, 255];    // white
const C_WIND = [12, 74, 110, 255];      // dark blue windows
const C_LIGHT = [56, 189, 248, 255];    // cyan windshield
const C_WHEEL = [15, 23, 42, 255];      // near-black wheels
const C_HUB = [125, 211, 252, 255];     // light hub

function drawIcon(size) {
  const s = size / 192;
  const buf = Buffer.alloc(size * size * 4);

  // Train geometry (in 192-unit space, scaled)
  const body = { x0: 24 * s, y0: 30 * s, x1: 168 * s, y1: 132 * s, r: 20 * s };
  const wind = { x0: 30 * s, y0: 40 * s, x1: 162 * s, y1: 62 * s, r: 10 * s };
  const w1 = { x0: 42 * s, y0: 76 * s, x1: 76 * s, y1: 116 * s, r: 8 * s };
  const w2 = { x0: 116 * s, y0: 76 * s, x1: 150 * s, y1: 116 * s, r: 8 * s };
  const wheel1 = { cx: 64 * s, cy: 150 * s, r: 22 * s };
  const wheel2 = { cx: 128 * s, cy: 150 * s, r: 22 * s };
  const hub1 = { cx: 64 * s, cy: 150 * s, r: 8 * s };
  const hub2 = { cx: 128 * s, cy: 150 * s, r: 8 * s };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let c = C_BG;

      if (insideRoundedRect(px, py, body.x0, body.y0, body.x1, body.y1, body.r)) {
        c = C_BODY;
        if (insideRoundedRect(px, py, wind.x0, wind.y0, wind.x1, wind.y1, wind.r)) c = C_LIGHT;
        if (insideRoundedRect(px, py, w1.x0, w1.y0, w1.x1, w1.y1, w1.r)) c = C_WIND;
        if (insideRoundedRect(px, py, w2.x0, w2.y0, w2.x1, w2.y1, w2.r)) c = C_WIND;
      }
      if (insideCircle(px, py, wheel1.cx, wheel1.cy, wheel1.r)) {
        c = C_WHEEL;
        if (insideCircle(px, py, hub1.cx, hub1.cy, hub1.r)) c = C_HUB;
      }
      if (insideCircle(px, py, wheel2.cx, wheel2.cy, wheel2.r)) {
        c = C_WHEEL;
        if (insideCircle(px, py, hub2.cx, hub2.cy, hub2.r)) c = C_HUB;
      }

      const i = (y * size + x) * 4;
      buf[i] = c[0];
      buf[i + 1] = c[1];
      buf[i + 2] = c[2];
      buf[i + 3] = c[3];
    }
  }
  return encodePNG(size, size, buf);
}

const outDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

for (const size of [192, 512]) {
  const out = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(out, drawIcon(size));
  console.log(`icon-${size}.png written (${(fs.statSync(out).size / 1024).toFixed(1)} KB)`);
}
