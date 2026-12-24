// PNG a tavolozza (256 colori con trasparenza): pesa circa un terzo di un PNG normale e a occhio è uguale.
// Senza librerie: k-means sui colori, un po' di dithering, e il file scritto a mano.
import { Buffer } from 'node:buffer';
import { deflateSync } from 'node:zlib';

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]), out = Buffer.alloc(body.length + 8);
  let c = 0xffffffff;
  for (const b of body) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

// I colori si confrontano moltiplicati per la trasparenza: due pixel quasi invisibili sono "uguali" qualunque tinta abbiano.
const near = (pal, k, r, g, b, a) => {
  let best = 0, bd = Infinity;
  for (let i = 0; i < k; i++) {
    const j = i * 4, dr = pal[j] - r, dg = pal[j + 1] - g, db = pal[j + 2] - b, da = pal[j + 3] - a, d = dr * dr * 0.9 + dg * dg * 1.3 + db * db * 0.6 + da * da * 1.1;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
};

function palette(px, n, k) {
  const step = Math.max(1, Math.floor(n / 24000)), idx = [];
  for (let i = 0; i < n; i += step) if (px[i * 4 + 3] > 2) idx.push(i * 4);
  const pal = new Float32Array(k * 4); // il colore 0 resta tutto trasparente
  if (!idx.length) return pal;
  // partenza: colori presi a intervalli regolari dopo averli ordinati per luce e trasparenza
  const key = (j) => px[j] * 0.3 + px[j + 1] * 0.59 + px[j + 2] * 0.11 + px[j + 3] * 2;
  const sorted = [...idx].sort((a, b) => key(a) - key(b));
  for (let i = 1; i < k; i++) { const j = sorted[Math.floor(((i - 0.5) / (k - 1)) * sorted.length)]; for (let c = 0; c < 4; c++) pal[i * 4 + c] = px[j + c]; }
  const sum = new Float64Array(k * 5);
  for (let it = 0; it < 14; it++) {
    sum.fill(0);
    let worst = 0, wd = -1;
    for (const j of idx) {
      const b = near(pal, k, px[j], px[j + 1], px[j + 2], px[j + 3]), q = b * 5;
      let d = 0;
      for (let c = 0; c < 4; c++) { sum[q + c] += px[j + c]; d += (pal[b * 4 + c] - px[j + c]) ** 2; }
      sum[q + 4]++;
      if (d > wd) { wd = d; worst = j; }
    }
    let spare = 0;
    for (let i = 1; i < k; i++) {
      const q = i * 5, m = sum[q + 4];
      if (m) for (let c = 0; c < 4; c++) pal[i * 4 + c] = sum[q + c] / m;
      else if (!spare++) for (let c = 0; c < 4; c++) pal[i * 4 + c] = px[worst + c]; // un colore inutilizzato va dove serve di più
      else { const j = idx[(i * 7919 + it * 104729) % idx.length]; for (let c = 0; c < 4; c++) pal[i * 4 + c] = px[j + c]; }
    }
  }
  return pal;
}

/** `rgba`: byte non premoltiplicati. `dither` 0..1. */
export function png8(rgba, w, h, { colors = 256, dither = 0.55 } = {}) {
  const n = w * h, px = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i += 4) { const a = rgba[i + 3] / 255; px[i] = rgba[i] * a; px[i + 1] = rgba[i + 1] * a; px[i + 2] = rgba[i + 2] * a; px[i + 3] = rgba[i + 3]; }
  const pal = palette(px, n, colors), raw = Buffer.alloc((w + 1) * h), work = Float32Array.from(px);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, j = i * 4;
    if (px[j + 3] <= 2) continue; // sfondo: colore 0, trasparente
    const b = near(pal, colors, work[j], work[j + 1], work[j + 2], work[j + 3]);
    raw[y * (w + 1) + 1 + x] = b;
    if (dither) for (let c = 0; c < 4; c++) {
      const e = (work[j + c] - pal[b * 4 + c]) * dither;
      if (x + 1 < w) work[j + 4 + c] += e * 0.4375;
      if (y + 1 < h) { if (x) work[j + w * 4 - 4 + c] += e * 0.1875; work[j + w * 4 + c] += e * 0.3125; if (x + 1 < w) work[j + w * 4 + 4 + c] += e * 0.0625; }
    }
  }
  const plte = Buffer.alloc(colors * 3), trns = Buffer.alloc(colors);
  for (let i = 0; i < colors; i++) { const a = Math.max(0, Math.min(255, pal[i * 4 + 3])), f = a ? 255 / a : 0; for (let c = 0; c < 3; c++) plte[i * 3 + c] = Math.max(0, Math.min(255, Math.round(pal[i * 4 + c] * f))); trns[i] = Math.round(a); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 3, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', trns), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
