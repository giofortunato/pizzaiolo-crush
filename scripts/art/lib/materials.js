// Materiali della pizzeria: mattoni, marmo, legno, riggiole. Il dado è fisso, quindi le immagini escono sempre uguali.
(() => {
  const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Rumore morbido in due dimensioni, e la sua somma su più scale.
  const noise = (seed) => { const r = dice(seed), P = Array.from({ length: 65536 }, () => r()), at = (x, y) => P[((x & 255) + ((y & 255) << 8)) & 65535], f = (t) => t * t * (3 - 2 * t); return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = f(x - X), v = f(y - Y); return at(X, Y) * (1 - u) * (1 - v) + at(X + 1, Y) * u * (1 - v) + at(X, Y + 1) * (1 - u) * v + at(X + 1, Y + 1) * u * v; }; };
  const fbm = (n, x, y, k = 4) => { let v = 0, a = 0.5, s = 0; for (let i = 0; i < k; i++) { v += a * n(x, y); s += a; a /= 2; x = x * 2 + 17; y = y * 2 + 31; } return v / s; };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  // Tela in punti (w×h) con `dpr` pixel per punto.
  const canvas = (w, h, dpr = 2) => { const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); const g = c.getContext('2d', { willReadFrequently: true }); g.scale(dpr, dpr); return [c, g]; };
  const pixels = (c, f) => { const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) { const p = f(x, y, a[i], a[i + 1], a[i + 2]); a[i] = p[0]; a[i + 1] = p[1]; a[i + 2] = p[2]; if (p.length > 3) a[i + 3] = p[3]; } g.putImageData(d, 0, 0); return c; };

  // Muro di mattoni. `lights`: [x, y, raggio, forza] in frazioni della larghezza e dell'altezza; `dim` è la luce che c'è ovunque.
  // `cols` mattoni per fila, che escono a destra e rientrano a sinistra: messi in fila, i pezzi di muro combaciano (con le luci al centro).
  const bricks = (cols, h, { seed = 7, bw = 62, bh = 26, lights = [], dim = 0.25, dpr = 2 } = {}) => {
    const w = cols * bw, [c, g] = canvas(w, h, dpr), r = dice(seed), n = noise(seed + 1);
    g.fillStyle = '#2b140c'; g.fillRect(0, 0, w, h);
    const W = bw - 3.4, H = bh - 3.4;
    const brick = (X, Y, tone, spots) => {
      const fill = g.createLinearGradient(0, Y, 0, Y + H); fill.addColorStop(0, tone(1.12)); fill.addColorStop(0.2, tone(1)); fill.addColorStop(1, tone(0.8));
      g.fillStyle = fill; g.beginPath(); g.roundRect(X, Y, W, H, 4); g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(255,205,150,.16)'; g.fillRect(X, Y, W, 1.6); g.fillStyle = 'rgba(20,5,0,.28)'; g.fillRect(X, Y + H - 2.4, W, 2.4);
      for (const [dark, x, y, a, b, turn] of spots) { g.fillStyle = dark ? 'rgba(30,8,0,.18)' : 'rgba(255,200,150,.10)'; g.beginPath(); g.ellipse(X + x * W, Y + y * H, a, b, turn, 0, 7); g.fill(); }
      g.restore();
    };
    for (let y = -bh / 2, k = 0; y < h + bh; y += bh, k++) for (let i = 0; i < cols; i++) {
      const q = r(), t = 0.86 + r() * 0.28, X = (i - (k % 2 ? 0.5 : 0)) * bw + 1.7 + r() * 1.6 - 0.8, Y = y + 1.7 + r() * 1.2 - 0.6;
      const base = q < 0.12 ? [92, 40, 26] : q < 0.3 ? [150, 74, 44] : q < 0.7 ? [132, 60, 36] : [118, 52, 32], tone = (m) => `rgb(${base.map((z) => Math.round(z * t * m)).join()})`;
      const spots = Array.from({ length: 5 }, () => [r() < 0.5, r(), r(), 1 + r() * 3.4, 0.6 + r() * 1.5, r() * 3]);
      for (const X2 of [X, X < 0 ? X + w : X - w]) if (X2 < w && X2 + W > 0) brick(X2, Y, tone, spots);
    }
    const L = lights.map(([x, y, R, f]) => [x * c.width, y * c.height, R * c.width, f]), S = 70 * dpr;
    const cloud = (x, y) => { const t = step(0.7, 1, x / c.width), at = (X) => fbm(n, X / S, y / S); return t ? at(x) * (1 - t) + at(x - c.width) * t : at(x); };
    return pixels(c, (x, y, R, G, B) => { let l = dim; for (const [lx, ly, lr, f] of L) { const d = Math.hypot(x - lx, y - ly) / lr; if (d < 1) l += f * (1 - d) * (1 - d) * (1 + d * 0.4); } l *= (cloud(x, y) - 0.5) * 0.22 + 1; return [Math.min(255, R * l * 1.12), Math.min(255, G * l * 0.98), Math.min(255, B * l * 0.86)]; });
  };

  // Marmo di Carrara: fondo chiaro, nuvole grigie, poche venature sottili.
  const marble = (w, h, { seed = 21, scale = 1.6, dpr = 2 } = {}) => {
    const [c] = canvas(w, h, dpr), n = noise(seed), m = noise(seed + 9), paper = [242, 237, 229], vein = [146, 144, 150];
    return pixels(c, (px, py) => {
      const x = px / dpr / (90 * scale), y = py / dpr / (90 * scale), wx = fbm(n, x * 1.1, y * 1.1) * 2.6, wy = fbm(n, x * 1.1 + 40, y * 1.1 + 9) * 2.6;
      const cloud = fbm(m, x * 0.9 + wx * 0.5, y * 0.9 + wy * 0.5, 5), a = Math.abs(fbm(n, (x + y * 0.55) * 0.9 + wx * 0.55, (y - x * 0.4) * 0.9 + wy * 0.55) - 0.5) * 2, b = Math.abs(fbm(m, (x * 0.7 - y) * 1.5 + wy * 0.7, (y * 0.8 + x) * 1.5 + wx * 0.7, 3) - 0.5) * 2;
      const v = (Math.pow(1 - Math.min(1, a * 3.4), 6) * 0.62 + Math.pow(1 - Math.min(1, b * 6), 9) * 0.2) * clamp(cloud * 3.4 - 1.1) + Math.max(0, cloud - 0.5) * 0.85, g = (n(px * 0.9, py * 0.9) - 0.5) * 3;
      return [0, 1, 2].map((i) => paper[i] + (vein[i] - paper[i]) * Math.min(1, v) + g).concat(255);
    });
  };

  // Tavola di legno a doghe incollate, con le vene in orizzontale.
  const wood = (w, h, { light = [250, 224, 178], dark = [230, 191, 134], seed = 5, planks = 5, dpr = 2 } = {}) => {
    const [c] = canvas(w, h, dpr), n = noise(seed), m = noise(seed + 8), r = dice(seed + 3), D = Array.from({ length: planks + 1 }, () => [r() * 90, 0.94 + r() * 0.1, r() * 60]), H = c.height / planks;
    return pixels(c, (px, py) => {
      const k = Math.min(planks - 1, Math.floor(py / H)), [o, l, q] = D[k], x = px / dpr / 130 + o, y = py / dpr / 9 + q, v = fbm(n, x * 1.1, y + fbm(m, x * 0.8, y * 0.25, 2) * 5), a = Math.abs(((v * 7) % 1) - 0.5) * 2;
      const t = clamp(0.25 + a * 0.42 + (n(px / dpr / 26 + o * 7, (py / dpr) * 1.7) - 0.5) * 0.14), e = Math.min(1, Math.min(py % H, H - (py % H)) / (1.1 * dpr));
      return [0, 1, 2].map((i) => (light[i] + (dark[i] - light[i]) * t) * l * (0.86 + 0.14 * e)).concat(255);
    });
  };

  // Piano del tagliere: legno chiaro infarinato con le 8×8 caselle appena accennate.
  const board = (cell, { dpr = 1 } = {}) => {
    const w = cell * 8, c = wood(w / 2.96, w / 2.96, { dpr: 2.96 * dpr }), g = c.getContext('2d'), n = noise(77);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < 64; i++) { const x = i % 8, y = Math.floor(i / 8); if ((x + y) % 2) { g.fillStyle = 'rgba(140,80,25,.15)'; g.beginPath(); g.roundRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2, cell * 0.2); g.fill(); } }
    return pixels(c, (x, y, R, G, B) => { const f = step(0.56, 0.82, fbm(n, x / 150, y / 150, 5)) * 0.3; return [R + (255 - R) * f, G + (252 - G) * f, B + (244 - B) * f]; });
  };

  // Riggiola napoletana dipinta: fiore blu a otto petali con il cuore giallo, quarti di cerchio e foglie agli angoli.
  const majolica = () => {
    const petal = (rot, l, wd, f) => `<path transform="rotate(${rot} 50 50)" d="M50 50 C${50 - wd} ${50 - l * 0.45} ${50 - wd * 0.7} ${50 - l * 0.85} 50 ${50 - l} C${50 + wd * 0.7} ${50 - l * 0.85} ${50 + wd} ${50 - l * 0.45} 50 50 Z" fill="${f}"/>`;
    const corner = (rot) => `<g transform="rotate(${rot} 50 50)"><path d="M0 0 L30 0 C28 16 16 28 0 30 Z" fill="#23569c"/><path d="M0 0 L18 0 C17 10 10 17 0 18 Z" fill="#f4b942"/><path d="M24 24 C30 22 36 26 38 34 C30 36 24 32 24 24 Z" fill="#2f8f4e"/></g>`;
    return `<rect width="100" height="100" fill="#fbf5e8"/>${[0, 90, 180, 270].map(corner).join('')}${[0, 90, 180, 270].map((a) => petal(a, 36, 13, '#23569c')).join('')}${[45, 135, 225, 315].map((a) => petal(a, 27, 9, '#5d93cf')).join('')}<circle cx="50" cy="50" r="10" fill="#f4b942"/><circle cx="50" cy="50" r="4.5" fill="#d6402b"/><path d="M0 0 H100 V3 H0 Z M0 0 V100 H3 V0 Z" fill="#fff" opacity=".6"/><rect x=".8" y=".8" width="98.4" height="98.4" fill="none" stroke="#b9ab92" stroke-width="1.6"/>`;
  };

  window.Materials = { dice, noise, fbm, clamp, step, canvas, pixels, bricks, marble, wood, board, majolica };
})();
