// La pizzeria da rimettere a nuovo con le stelle (src/Place.js): ogni pezzo in due versioni, `old` malridotta e nuova.
// Misure in punti della stanza, larga 390 e alta 560 (src/room.js); muro, pavimento e banco sbordano ai lati.
(() => {
  const { dice, noise, fbm, clamp, step, canvas, pixels, bricks, marble, wood, majolica } = window.Materials, { sculpt } = window.Shading, { oven } = window.Fire;
  const INK = '#38180f', WIDE = 566;
  const line = (w = 3) => `stroke="#3b2417" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // Da SVG a canvas w×h, con volume e ombra sul muro.
  const picture = async (inner, w, h, dpr) => {
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * dpr}" height="${h * dpr}">${inner}</svg>`);
    await im.decode();
    return im;
  };
  const SHADOW = { drop: 3, side: 2, blur: 5, alpha: 0.45 };
  const art = (inner, o) => sculpt(inner, { outline: 3, box: '-60 -60 520 320', ...o });
  const draw = async (svg, w, h, { dpr = 2.5, shadow = SHADOW } = {}) => {
    const [c, g] = canvas(w, h, dpr), im = await picture(svg, w, h, dpr);
    if (shadow) { g.shadowColor = `rgba(25,8,2,${shadow.alpha})`; g.shadowOffsetX = shadow.side * dpr; g.shadowOffsetY = shadow.drop * dpr; g.shadowBlur = shadow.blur * dpr; }
    g.drawImage(im, 0, 0, w, h);
    g.shadowColor = 'transparent';
    return c;
  };
  // Scritta a mano sul disegno: i caratteri di un SVG non arrivano fin qui, quelli della pagina sì.
  const letters = (c, text, x, y, size, { fill, edge = INK, w = 0, drop = 0, gap = 0, turn = {}, skip = '', rot = null, dpr = 2.5 }) => {
    const g = c.getContext('2d'); g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); if (rot) { g.translate(rot[1], rot[2]); g.rotate((rot[0] * Math.PI) / 180); g.translate(-rot[1], -rot[2]); } g.font = `${size}px "Lilita One"`; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const wide = [...text].reduce((n, k) => n + g.measureText(k).width + gap, -gap);
    let at = x - wide / 2;
    [...text].forEach((k, i) => {
      const kw = g.measureText(k).width;
      if (!skip.includes(String(i))) { const [dx, dy, a] = turn[i] || [0, 0, 0]; g.save(); g.translate(at + kw / 2 + dx, y + dy); g.rotate(a); if (drop) { g.fillStyle = edge; g.fillText(k, -kw / 2, drop); } if (w) { g.strokeStyle = edge; g.lineWidth = w; g.strokeText(k, -kw / 2, 0); } g.fillStyle = fill; g.fillText(k, -kw / 2, 0); g.restore(); }
      at += kw + gap;
    });
    g.restore();
    return c;
  };

  // ---------- muro ----------
  const LIGHTS = [[0.24, 0.3, 0.42, 0.62], [0.76, 0.3, 0.42, 0.62], [0.5, 0.72, 0.5, 0.3]];
  // Da rifare: intonaco macchiato e caduto a pezzi, con i mattoni che spuntano, crepe e umidità che sale.
  const wall = (old, { h = 470, dpr = 1.8 } = {}) => {
    const c = bricks(9, h, { bw: WIDE / 9, bh: 26, seed: 11, dim: 0.52, lights: LIGHTS, dpr });
    if (!old) return c;
    const n = noise(41), m = noise(47), r = dice(5), W = c.width, H = c.height, u = (v) => v * dpr;
    // buchi dell'intonaco: [x, y, raggio] in punti della stanza
    const holes = [[60, 96, 52], [176, 250, 46], [404, 120, 50], [520, 300, 60], [330, 40, 40], [96, 360, 44], [560, 90, 40], [250, 400, 36], [16, 230, 34]];
    const bare = (x, y) => { let v = 0; for (const [a, b, R] of holes) v = Math.max(v, 1 - Math.hypot((x - a) * 0.86, y - b) / R); return v * 1.15 + (fbm(n, x / 26 + 5, y / 26 + 9, 4) - 0.5) * 1.5; };
    const cracks = document.createElement('canvas'); cracks.width = W; cracks.height = H;
    const g = cracks.getContext('2d'); g.scale(dpr, dpr); g.strokeStyle = '#000'; g.lineCap = 'round';
    const crack = (x, y, a, len, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < len; i++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); if (w > 0.9 && r() < 0.18) { g.stroke(); crack(x, y, a + (r() < 0.5 ? 0.9 : -0.9), len * 0.4, w * 0.6); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); } } g.stroke(); };
    [[110, 60, 1.2, 22, 1.7], [436, 50, 1.9, 24, 1.7], [300, 130, 0.6, 12, 1.2], [206, 150, 2.2, 14, 1.3], [490, 210, 2.6, 14, 1.3]].forEach((a) => crack(...a));
    const cd = g.getImageData(0, 0, W, H).data;
    return pixels(c, (px, py, R, G, B) => {
      const x = px / dpr, y = py / dpr, b = bare(x, y), e = 1.6;
      const cold = mix([R, G, B], [R * 0.5 + 20, G * 0.55 + 20, B * 0.6 + 20], 0.6);
      if (b > 0.42) { const near = clamp((bare(x - e, y - e * 1.4) < 0.42 ? 1 : 0) * 0.55); return mix(cold, [18, 10, 8], near); }
      const damp = step(0.5, 0.95, y / h + (fbm(m, x / 60, y / 60, 3) - 0.5) * 0.9), stain = step(0.56, 0.72, fbm(n, x / 74 + 30, y / 74 + 12, 4)), fine = (fbm(m, x / 5, y / 5, 2) - 0.5) * 22;
      let k = mix(mix([190, 178, 150], [128, 122, 92], damp * 0.75), [140, 116, 78], stain * 0.55).map((v) => v + fine);
      k = k.map((v) => v * (0.62 + 0.38 * clamp(1.15 - Math.hypot((x - WIDE / 2) / 330, (y - 190) / 330))));
      if (b > 0.36) k = bare(x + e, y + e) > 0.42 ? mix(k, [110, 96, 74], 0.7) : mix(k, [232, 224, 200], 0.55); // spessore dell'intonaco sul bordo del buco
      const crackA = cd[(py * W + px) * 4 + 3] / 255;
      return mix(k, [44, 34, 26], crackA * 0.85);
    });
  };

  // ---------- pavimento ----------
  // Piastrelle ottagonali color crema con i tozzetti blu, in prospettiva. Da rifare: opache, rotte, e sotto il cemento.
  const floor = (old, { h = 220, dpr = 1.8 } = {}) => {
    const [c] = canvas(WIDE, h, dpr), n = noise(61), m = noise(67), S = 4.6, F = 430, V = 118, broken = new Map(), r = dice(23);
    const gone = (i, j) => { const k = i + ',' + j; if (!broken.has(k)) broken.set(k, r() < 0.34); return broken.get(k); };
    return pixels(c, (px, py) => {
      const x = px / dpr - WIDE / 2, y = py / dpr, v = y + V, a = (x * S) / v + 0.5, b = (F * S) / v, i = Math.floor(a), j = Math.floor(b), fx = a - i, fy = b - j;
      const dx = Math.min(fx, 1 - fx), dy = Math.min(fy, 1 - fy), px1 = S / v, py1 = (F * S) / (v * v); // quanto vale un punto dello schermo dentro la piastrella
      const corner = dx + dy, dot = corner < 0.25, soft = (d, w) => 1 - step(0, w, d);
      const tone = 0.95 + 0.09 * n(i * 3.7 + 9, j * 5.3 + 4);
      let k = dot ? [38, 90, 158] : [243, 229, 198].map((z) => z * tone);
      const groutLine = Math.max(soft(dx, px1 * 1.1), soft(dy, py1 * 1.1)) * (corner > 0.25 ? 1 : 0), rim = soft(Math.abs(corner - 0.25), (px1 + py1) * 0.55);
      k = mix(k, [150, 120, 86], Math.max(groutLine, rim) * 0.75);
      // luce: due pozze sotto le lampade e il riflesso del forno
      const pool = Math.exp(-(((x + 140) / 120) ** 2 + ((y - 70) / 80) ** 2)) + Math.exp(-(((x - 140) / 120) ** 2 + ((y - 70) / 80) ** 2)), fire = Math.exp(-((x / 90) ** 2 + ((y - 6) / 60) ** 2));
      const far = step(0, 26, y);
      if (!old) { const l = (0.56 + 0.34 * pool + 0.1 * far) * (0.72 + 0.28 * far); return [...mix(k.map((z, q) => z * l * [1.06, 0.97, 0.84][q]), [255, 170, 80], fire * 0.22), 255]; }
      const dirt = fbm(m, x / 46 + 20, y / 26 + 7, 4), cement = [122, 112, 98].map((z) => z + (n(px * 0.5, py * 0.5) - 0.5) * 26 + (fbm(n, x / 30, y / 18, 3) - 0.5) * 40);
      const hole = gone(i, j), jag = n(a * 9 + 3, b * 9 + 5);
      let q = hole && corner > 0.1 + jag * 0.16 ? cement : mix(k, [116, 100, 76], 0.45 + 0.4 * step(0.4, 0.7, dirt));
      if (hole && Math.abs(corner - 0.1 - jag * 0.16) < 0.03) q = [70, 56, 44];
      const chip = Math.abs(((n(i * 7 + 1, j * 11 + 2) * 1.4 - 0.7) + (fx - 0.5) * (n(i, j) > 0.5 ? 1 : -1) * 0.8 + (fy - 0.5))) < 0.02 && !hole && n(i * 2.1 + 40, j * 3.3 + 40) > 0.45;
      if (chip) q = mix(q, [60, 48, 38], 0.8);
      const l = (0.5 + 0.2 * far) * (0.8 + 0.2 * clamp(1.2 - Math.abs(x) / 260));
      return [...q.map((z, w) => z * l * [1, 0.98, 0.94][w]), 255];
    });
  };

  // ---------- banco ----------
  const beamTop = (g, y, h, stops) => { const l = g.createLinearGradient(0, y, 0, y + h); stops.forEach(([p, k]) => l.addColorStop(p, k)); g.fillStyle = l; g.fillRect(0, y, WIDE, h); };
  // Nuovo: piano di marmo e fronte di riggiole. Da rifare: assi di legno consumate, qualcuna manca.
  const counter = async (old, { h = 86, dpr = 2 } = {}) => {
    const [c, g] = canvas(WIDE, h, dpr), TOP = 17;
    if (!old) {
      const tile = await picture(majolica(), 100, 100, 1), T = (h - TOP - 5) / 2;
      for (let i = 0; i * T < WIDE; i++) for (const j of [0, 1]) g.drawImage(tile, i * T, TOP + j * T, T, T);
      beamTop(g, TOP, h - TOP, [[0, 'rgba(30,14,10,.55)'], [0.2, 'rgba(255,240,215,.06)'], [0.7, 'rgba(40,20,10,.12)'], [1, 'rgba(30,12,4,.5)']]);
      const side = g.createLinearGradient(0, 0, WIDE, 0); [[0, 0.42], [0.25, 0], [0.5, 0.1], [0.75, 0], [1, 0.42]].forEach(([p, a]) => side.addColorStop(p, `rgba(30,12,4,${a})`)); g.fillStyle = side; g.fillRect(0, TOP, WIDE, h);
      g.drawImage(marble(WIDE, TOP, { seed: 33, dpr }), 0, 0, WIDE, TOP);
      beamTop(g, 0, 10, [[0, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]);
      beamTop(g, 10, TOP - 10, [[0, 'rgba(120,100,90,.12)'], [1, 'rgba(90,70,60,.55)']]);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 9.4, WIDE, 1.1);
      g.fillStyle = INK; g.fillRect(0, TOP - 1, WIDE, 2.4); g.fillRect(0, 0, WIDE, 1.6); g.fillRect(0, h - 5, WIDE, 5);
      return c;
    }
    const r = dice(77), P = 23, grain = wood(h, WIDE, { light: [150, 124, 92], dark: [96, 74, 52], planks: Math.ceil(WIDE / P), seed: 9, dpr: 1.4 });
    g.fillStyle = '#1a0f0a'; g.fillRect(0, 0, WIDE, h);
    for (let i = 0; i * P < WIDE; i++) {
      const x = i * P, gone = [5, 13, 19].includes(i), tilt = gone ? 0 : (r() - 0.5) * 0.03, up = r() * 2.5;
      if (gone && i !== 13) continue;
      g.save(); g.translate(x + P / 2, h); g.rotate(i === 13 ? 0.2 : tilt); g.translate(-P / 2, -h);
      g.beginPath(); g.moveTo(1, TOP); g.lineTo(P - 1, TOP); g.lineTo(P - 1, h - up); g.lineTo(P * 0.6, h - up - r() * 3); g.lineTo(P * 0.35, h - up + 1); g.lineTo(1, h - up - r() * 2); g.closePath(); g.clip();
      g.save(); g.rotate(Math.PI / 2); g.drawImage(grain, 0, i * P * 1.4, h * 1.4, P * 1.4, 0, -P, h, P); g.restore();
      g.fillStyle = `rgba(40,24,14,${0.1 + r() * 0.3})`; g.fillRect(0, 0, P, h);
      const l = g.createLinearGradient(0, 0, P, 0); l.addColorStop(0, 'rgba(255,230,190,.2)'); l.addColorStop(0.18, 'rgba(255,230,190,0)'); l.addColorStop(0.85, 'rgba(20,8,2,0)'); l.addColorStop(1, 'rgba(20,8,2,.5)'); g.fillStyle = l; g.fillRect(0, 0, P, h);
      for (const y of [TOP + 9, h - 12]) { g.fillStyle = '#3a3532'; g.beginPath(); g.arc(P / 2 + (r() - 0.5) * 5, y, 1.3, 0, 7); g.fill(); }
      g.restore(); g.strokeStyle = INK; g.lineWidth = 1.6; g.strokeRect(x + 0.8, TOP, P - 1.6, h);
    }
    beamTop(g, TOP, h - TOP, [[0, 'rgba(14,6,2,.75)'], [0.22, 'rgba(14,6,2,.12)'], [0.7, 'rgba(14,6,2,.1)'], [1, 'rgba(14,6,2,.6)']]);
    const plank = wood(WIDE, TOP, { light: [158, 130, 96], dark: [104, 80, 56], planks: 2, seed: 15, dpr });
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(WIDE, 0);
    for (let x = WIDE; x >= 0; x -= 9) g.lineTo(x, TOP - (r() < 0.22 ? r() * 5 : r() * 0.8)); g.closePath(); g.save(); g.clip(); g.drawImage(plank, 0, 0, WIDE, TOP);
    beamTop(g, 0, TOP, [[0, 'rgba(255,235,200,.22)'], [0.5, 'rgba(60,34,16,.05)'], [0.55, 'rgba(60,34,16,.35)'], [1, 'rgba(30,14,6,.6)']]); g.restore(); g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke(); g.restore();
    return c;
  };

  // ---------- forno ----------
  // Cupola rivestita di tessere attorno alla bocca di mattoni, con la canna fumaria. Da rifare: spento, annerito, con le tessere cadute.
  const OVEN = { w: 224, h: 300, R: 105, mouth: 74, rim: 13, cy: 174 };
  const stove = (old, { dpr = 2.4 } = {}) => {
    const { w, h, R, mouth, rim, cy } = OVEN, cx = w / 2, [c, g] = canvas(w, h, dpr), r = dice(old ? 8 : 7), n = noise(91);
    const shape = (R1, d = 0) => { g.beginPath(); g.moveTo(cx - R1, h + d); g.lineTo(cx - R1, cy); g.arc(cx, cy, R1, Math.PI, 0); g.lineTo(cx + R1, h + d); g.closePath(); };
    // canna fumaria
    const pipe = g.createLinearGradient(cx - 26, 0, cx + 26, 0); (old ? ['#6d6458', '#8d8374', '#4a4238'] : ['#d8c9ae', '#fff6e4', '#a8977c']).forEach((k, i) => pipe.addColorStop([0, 0.35, 1][i], k));
    g.save(); g.shadowColor = 'rgba(20,6,2,.6)'; g.shadowBlur = 9 * dpr; g.shadowOffsetX = 3 * dpr; g.fillStyle = pipe; g.fillRect(cx - 25, -5, 50, 90); g.restore(); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(cx - 25, -5, 50, 90);
    // sagoma con l'ombra sul muro
    g.save(); g.shadowColor = 'rgba(20,6,2,.75)'; g.shadowBlur = 13 * dpr; g.shadowOffsetX = 4 * dpr; g.shadowOffsetY = 2 * dpr; g.fillStyle = old ? '#5c4a3a' : '#cbb894'; shape(R); g.fill(); g.restore();
    g.save(); shape(R); g.clip();
    // tessere: file che seguono l'arco e scendono dritte ai lati
    const inner = mouth + rim + 1, rows = 2, T = (R - inner - 1.5) / rows;
    const tint = (row, k) => { const base = row === 0 ? (k % 2 ? [244, 185, 66] : [250, 240, 218]) : k % 3 === 0 ? [46, 104, 176] : [250, 243, 226]; const q = 0.9 + r() * 0.14; return base.map((v) => v * q); };
    const piece = (path, row, k, shadeAt) => {
      const lost = old && fbm(n, row * 1.7 + k * 0.23, row * 3.1 + 4, 2) > 0.55, col = tint(row, k), dull = old ? mix(col, [112, 98, 78], 0.62) : col;
      if (lost) { path(); g.fillStyle = `rgb(${mix([96, 78, 60], [70, 54, 42], r()).map(Math.round).join()})`; g.fill(); return; }
      path(); g.fillStyle = `rgb(${dull.map((v) => Math.round(clamp(v * shadeAt, 0, 255))).join()})`; g.fill(); g.strokeStyle = old ? 'rgba(40,26,18,.55)' : 'rgba(120,86,50,.6)'; g.lineWidth = 0.9; g.stroke();
    };
    for (let row = 0; row < rows; row++) {
      const r0 = inner + row * T, r1 = r0 + T, N = Math.round((Math.PI * r1) / T / (row ? 0.92 : 0.96)), step1 = (h - cy) / Math.round((h - cy) / T);
      for (let i = 0; i < N; i++) { const a = Math.PI + (i / N) * Math.PI, b = Math.PI + ((i + 1) / N) * Math.PI, m = (a + b) / 2, l = 1.02 - 0.3 * Math.cos(m) * 0.9 - 0.1 * (row ? 1 : 0) + (m < Math.PI * 1.5 ? 0.04 : -0.1); piece(() => { g.beginPath(); g.arc(cx, cy, r0, a, b); g.arc(cx, cy, r1, b, a, true); g.closePath(); }, row, i, l); }
      for (let y = cy, k = 0; y < h; y += step1, k++) for (const s of [-1, 1]) piece(() => { g.beginPath(); g.rect(s < 0 ? cx - r1 : cx + r0, y, T, step1); }, row, k + 1, s < 0 ? 1.04 : 0.72);
    }
    const vol = g.createRadialGradient(cx - R * 0.35, cy - R * 0.55, R * 0.2, cx, cy, R * 1.25); vol.addColorStop(0, 'rgba(255,250,235,.28)'); vol.addColorStop(0.5, 'rgba(255,250,235,0)'); vol.addColorStop(1, 'rgba(40,14,4,.5)'); g.fillStyle = vol; g.fillRect(0, 0, w, h);
    g.restore();
    // bocca di mattoni: la stessa del titolo, più piccola
    const arch = oven({ rw: 160, rim: 160 * (rim / mouth), straight: (h - cy) * (160 / mouth), dpr: dpr * (mouth / 160) * 1.0, seed: 7 }), M = mouth + rim;
    g.save(); shape(M); g.clip(); g.drawImage(arch, cx - M, cy - M, 2 * M, M + h - cy);
    if (old) {
      // spento: niente brace, fuliggine sull'arco
      g.globalCompositeOperation = 'saturation'; g.fillStyle = 'hsl(20,18%,50%)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(30,18,12,.42)'; g.fillRect(0, 0, w, h);
      shape(mouth); const dark = g.createRadialGradient(cx, h - 40, 10, cx, h - 60, 150); dark.addColorStop(0, '#2b211c'); dark.addColorStop(0.5, '#1a1210'); dark.addColorStop(1, '#0d0807'); g.fillStyle = dark; g.fill();
    }
    g.restore();
    if (old) { g.save(); shape(R); g.clip(); const soot = g.createRadialGradient(cx, cy - mouth * 0.9, 8, cx, cy - mouth * 0.95, 74); soot.addColorStop(0, 'rgba(12,7,5,.88)'); soot.addColorStop(0.55, 'rgba(12,7,5,.5)'); soot.addColorStop(1, 'rgba(12,7,5,0)'); g.fillStyle = soot; g.fillRect(0, 0, w, h); g.restore(); }
    g.strokeStyle = INK; g.lineWidth = 3.4; shape(R, 20); g.stroke(); g.lineWidth = 2.6; shape(mouth, 20); g.stroke();
    return c;
  };

  // ---------- mascotte ----------
  // Il pizzaiolo del logo, senza la scritta, in due pezzi: `body` lui, `pizza` quella che fa girare sul dito (nello schermo si muove).
  const fromLogo = async (inner, x, y, w, h, dpr = 3) => {
    const [c, g] = canvas(w, h, dpr), K = 724 / 172; // punti del logo per punto della stanza
    const im = await picture(`<svg x="0" y="0" width="${w}" height="${h}" viewBox="${176 + x * K} ${58 + y * K} ${w * K} ${h * K}"><g transform="translate(512 440) scale(.72) translate(-560 -560)">${inner}</g></svg>`, w, h, dpr);
    g.shadowColor = 'rgba(20,6,2,.6)'; g.shadowBlur = 4 * dpr; g.shadowOffsetX = 2 * dpr; g.shadowOffsetY = 2 * dpr; g.drawImage(im, 0, 0, w, h);
    return c;
  };
  const chef = (body) => fromLogo(body, 0, 0, 172, 180);
  const toss = (pizza) => fromLogo(pizza, 76, -4, 98, 42);

  // ---------- trave del soffitto ----------
  const beam = ({ h = 26, dpr = 2 } = {}) => {
    const c = wood(WIDE, h, { light: [104, 66, 40], dark: [62, 36, 21], planks: 1, seed: 4, dpr }), g = c.getContext('2d');
    beamTop(g, 0, h, [[0, 'rgba(10,4,0,.5)'], [0.6, 'rgba(10,4,0,0)'], [0.86, 'rgba(255,205,150,.16)'], [1, 'rgba(10,4,0,.55)']]);
    g.fillStyle = INK; g.fillRect(0, h - 2.6, WIDE, 2.6);
    return c;
  };

  // ---------- finestra ----------
  const VIEW = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fa9de"/><stop offset=".55" stop-color="#a9dcf0"/><stop offset=".78" stop-color="#fdeccb"/></linearGradient><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6cc3d8"/><stop offset="1" stop-color="#1f74ab"/></linearGradient><clipPath id="pane"><rect x="14" y="14" width="60" height="86"/></clipPath></defs>
    <g clip-path="url(#pane)"><rect x="14" y="14" width="60" height="86" fill="url(#sky)"/><circle cx="62" cy="29" r="11" fill="#fff3c0" opacity=".5"/><circle cx="62" cy="29" r="6.5" fill="#ffe27a"/>
    <g fill="#fff" opacity=".92"><ellipse cx="27" cy="27" rx="8" ry="3"/><ellipse cx="32" cy="24.6" rx="5" ry="3"/><ellipse cx="50" cy="42" rx="6" ry="2.2"/></g>
    <path d="M8 78 C22 75 28 62 35 53 Q38 49.5 41 53 L45 57 Q50 51.5 55 57 C61 65 68 74 82 77 V84 H8 Z" fill="#7a8dc0"/><path d="M41 53 L45 57 Q50 51.5 55 57 C61 65 68 74 82 77 V84 H50 C50 72 46 62 41 53 Z" fill="#5f72a8"/>
    <path d="M12 79 H76 V81 H12 Z" fill="#8fae6a"/><g>${[[18, '#fff4e0'], [23, '#f3b7a0'], [29, '#fff4e0'], [47, '#f6d79a'], [53, '#fff4e0'], [60, '#f3b7a0'], [66, '#fff4e0']].map(([x, k], i) => `<rect x="${x}" y="${77 - (i % 2)}" width="4.4" height="${4 + (i % 2)}" fill="${k}"/>`).join('')}</g>
    <rect x="12" y="81" width="66" height="22" fill="url(#sea)"/><path d="M20 86 h12 M44 85 h16 M30 91 h18 M56 92 h12 M18 96 h10 M40 97 h16" stroke="#d9f4f5" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>
    <path d="M52 90 L58 90 L56.5 92.6 H53.2 Z" fill="#8a3a22"/><path d="M55 90 V81 L60 88.6 H55" fill="#fffaf0"/></g>
    <path d="M15 100 V60 L27 14 H36 L22 62 V100 Z M50 14 H56 L42 60 V100 H38 V60 Z" fill="#fff" opacity=".13"/>`;
  const PINE = '<path d="M22 101 C24 88 21 78 25 66" fill="none" stroke="#5b3a22" stroke-width="3.2" stroke-linecap="round"/><path d="M25 74 Q29 70 33 66" fill="none" stroke="#5b3a22" stroke-width="2" stroke-linecap="round"/><path d="M13 65 Q15 57 24 57 Q35 54 39 62 Q39 67 31 67 Q22 69 16 68 Q12 68 13 65 Z" fill="#2f6e44" stroke="#1d4a30" stroke-width="1.6"/><path d="M17 62 Q23 58.5 31 59.6" fill="none" stroke="#5fa06a" stroke-width="1.6" stroke-linecap="round"/>';
  const FRAME = (fill) => `<path fill-rule="evenodd" d="M7 7 H81 V107 H7 Z M14 14 H74 V100 H14 Z" fill="${fill}" ${line()}/>`;
  const BARS = (fill) => `<path d="M41.6 14 H46.4 V100 H41.6 Z M14 46 H74 V50.6 H14 Z" fill="${fill}" stroke="#3b2417" stroke-width="1.6"/>`;
  const bloom = (x, y, k = '#e2452f', r = 4.2) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(r * 0.62 * Math.cos((a * Math.PI) / 180)).toFixed(2)}" cy="${(r * 0.62 * Math.sin((a * Math.PI) / 180)).toFixed(2)}" r="${(r * 0.62).toFixed(2)}" fill="${k}" stroke="#38180f" stroke-width="1.1" paint-order="stroke"/>`).join('')}${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(r * 0.62 * Math.cos((a * Math.PI) / 180)).toFixed(2)}" cy="${(r * 0.62 * Math.sin((a * Math.PI) / 180)).toFixed(2)}" r="${(r * 0.6).toFixed(2)}" fill="${k}"/>`).join('')}<circle r="${(r * 0.36).toFixed(2)}" fill="#ffd45a"/></g>`;
  const leaves = (list) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#3a8c4e" ${line(2.4)}/>`).join('') + list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r - 0.4}" fill="#3a8c4e"/>`).join('');
  // Nuova: il golfo con il Vesuvio e i gerani. Da rifare: vetri rotti e assi inchiodate.
  const casement = (old) => {
    if (!old) return draw(`${VIEW}${PINE}${art(FRAME('#3f9160') + BARS('#3f9160'))}<g>${leaves([[13, 108, 6], [23, 105, 7], [34, 107, 6.4], [45, 104.5, 7], [56, 107, 6.4], [66, 105, 7], [76, 108, 6]])}</g>${bloom(15, 103)}${bloom(28, 101)}${bloom(40, 104, '#f07a9a')}${bloom(51, 100.5)}${bloom(62, 103.5, '#f07a9a')}${bloom(74, 101.5)}${art(`<path d="M4 108 H84 L80 122 H8 Z" fill="#c9683c" ${line()}/>`)}<path d="M7 111.4 H81" stroke="#f0a878" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`, 90, 128);
    const plank = (x, y, w, a, k) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M${-w / 2} -6.5 L${w / 2 - 3} -6.5 L${w / 2} -2 L${w / 2 - 2} 2 L${w / 2} 6.5 L${-w / 2 + 2} 6.5 L${-w / 2 - 1} 1 Z" fill="${k}" ${line()}/></g>`;
    const nail = (x, y) => `<circle cx="${x}" cy="${y}" r="1.7" fill="#4a4440"/><circle cx="${x - 0.5}" cy="${y - 0.5}" r=".6" fill="#b9b2a8"/>`;
    return draw(`<rect x="12" y="12" width="64" height="90" fill="#39464e"/><path d="M14 14 H74 V100 H14 Z" fill="#46565e"/><path d="M15 60 L40 14 H52 L15 82 Z" fill="#6f828a" opacity=".5"/><path d="M52 58 L58 44 L61 56 L73 50 L66 62 L74 72 L62 70 L60 84 L54 72 L42 80 L48 68 L38 62 Z" fill="#12181c" stroke="#8fa1a8" stroke-width="1.2"/><path d="M66 62 L74 58 M54 72 L50 98 M58 44 L56 18 M48 68 L18 88" stroke="#a7b8bd" stroke-width=".9" opacity=".8"/>${art(FRAME('#8b7a5e') + BARS('#8b7a5e'))}${art(plank(44, 32, 88, -9, '#a5814f') + plank(45, 62, 90, 7, '#8f6f45') + plank(43, 88, 86, -4, '#a07c4c'))}${[[8, 38], [80, 26], [9, 57.5], [81, 67], [8, 91], [79, 85]].map((a) => nail(...a)).join('')}<path d="M22 36 h22 M34 61 l26 3 M20 90 l30 -2" stroke="#5e4426" stroke-width="1.1" opacity=".7" stroke-linecap="round"/>${art(`<path d="M8 110 H80 L77 122 L60 121 L56 116 L50 122 H12 Z" fill="#94684c" ${line()}/>`)}<path d="M20 110 C19 104 22 101 20 96 M31 110 C33 104 29 102 32 98 M66 110 C64 105 68 102 66 97" fill="none" stroke="#6a5a3a" stroke-width="1.8" stroke-linecap="round"/>`, 90, 128);
  };

  // ---------- scaffale ----------
  const bracket = (x, y) => `<path d="M${x} ${y} V${y + 15} M${x} ${y + 13} Q${x + 1} ${y + 3} ${x + 11} ${y + 1}" fill="none" stroke="#2c2220" stroke-width="2.6" stroke-linecap="round"/>`;
  const shelf = (old) => {
    const board = (y, k = '#b9773f') => `<path d="M3 ${y} H83 V${y + 8} H3 Z" fill="${k}" ${line()}/>`;
    if (old) return draw(`${bracket(12, 50)}${bracket(64, 50)}<path d="M4 47 H82" stroke="#5c4f3c" stroke-width="5" opacity=".28"/>${bracket(12, 104)}${bracket(64, 104)}
      ${art(`<g transform="rotate(17 12 100)">${board(98, '#8d6c4a')}</g>`)}<circle cx="15" cy="105" r="1.7" fill="#4a4440"/>
      ${art(`<g transform="translate(47 97) rotate(17)"><path d="M-8 -2 L-9 -20 L-5 -16 L-2 -23 L2 -17 L6 -21 L8 -2 Z" fill="#8ea69a" ${line(2.6)}/></g>`)}<path d="M42 93 l3 -11" stroke="#dff0e8" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
      <g fill="none" stroke="#e9e4d8" stroke-width=".9" opacity=".75"><path d="M12 52 L40 52 M12 52 L30 74 M12 52 L12 78 M20 52 Q20 60 12 61 M29 52 Q28 66 12 69 M36 52 Q34 72 12 76"/></g>`, 88, 132);
    const wine = `<path d="M14 21 H20 V31 C24 34 25 37 25 41 V58 H9 V41 C9 37 10 34 14 31 Z" fill="#2f6b43" ${line()}/><rect x="9.5" y="43" width="15" height="10" fill="#fbf0d6" stroke="#3b2417" stroke-width="1.4"/><rect x="13.4" y="17" width="7.2" height="7" rx="1.4" fill="#a4231a" stroke="#3b2417" stroke-width="1.8"/>`;
    const flask = `<path d="M37 24 H43 V33 C49 36 51 41 51 46 C51 54 46 58 40 58 C34 58 29 54 29 46 C29 41 31 36 37 33 Z" fill="#7a1f1f" ${line()}/><path d="M29.4 45 H50.6 C51 54 46 58 40 58 C34 58 29 54 29.4 45 Z" fill="#dda94e" ${line(2.4)}/><path d="M31 49.5 H49.4 M32.6 53.6 H47.6 M35 46 V57 M40 46 V58 M45 46 V57" stroke="#a8742a" stroke-width="1.1"/>`;
    const oil = `<path d="M61 22 H66 V32 C70 34 71 37 71 41 V58 H56 V41 C56 37 57 34 61 32 Z" fill="#d6bb3c" ${line()}/><rect x="60.4" y="18.6" width="6.4" height="6" rx="1" fill="#a9713e" stroke="#3b2417" stroke-width="1.6"/><path d="M59.6 39 V54" stroke="#fff6c0" stroke-width="2" stroke-linecap="round" opacity=".85"/>`;
    const can = (x, y) => `<path d="M${x} ${y - 17} H${x + 17} V${y} H${x} Z" fill="#d6402b" ${line(2.6)}/><path d="M${x + 0.8} ${y - 17} Q${x + 8.5} ${y - 20.4} ${x + 16.2} ${y - 17} Q${x + 8.5} ${y - 14.4} ${x + 0.8} ${y - 17} Z" fill="#e3e0da" stroke="#3b2417" stroke-width="1.8"/>`;
    const tag = (x, y) => `<ellipse cx="${x + 8.5}" cy="${y - 7}" rx="6" ry="4.6" fill="#fbf0d6"/><circle cx="${x + 8.5}" cy="${y - 6.6}" r="2.9" fill="#e0482f"/><path d="M${x + 7} ${y - 9.6} l1.6 1.2 l1.6 -1.2" stroke="#2f8f4e" stroke-width="1.3" fill="none"/>`;
    const sack = `<path d="M54 112 C50 102 53 94 56 88 L58 83 L63 86 L68 83 L73 86 L76 83 L78 89 C82 96 83 104 80 112 Z" fill="#f2e4c6" ${line()}/><path d="M58 90 Q67 94 77 90" fill="none" stroke="#b79a68" stroke-width="1.6"/><path d="M61.6 104.4 a3.1 4 0 1 0 0.01 0 Z M71 104.4 a3.1 4 0 1 0 0.01 0 Z" transform="translate(1 -4)" fill="none" stroke="#a4231a" stroke-width="2.2"/>`;
    return draw(`${bracket(12, 66)}${bracket(66, 66)}${bracket(12, 120)}${bracket(66, 120)}${art(wine + flask + oil + board(58) + can(6, 112) + can(27, 112) + can(16.5, 95) + sack + board(112))}${tag(6, 112)}${tag(27, 112)}${tag(16.5, 95)}<path d="M12 38 V41 M33 40 Q32 42 32 44" stroke="#dff0e0" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>`, 88, 140);
  };

  // ---------- lampada ----------
  const lamp = (old) => old
    ? draw(`<path d="M34 0 C35 14 30 22 33 34" fill="none" stroke="#2c2220" stroke-width="2.4"/>${art(`<g transform="rotate(21 33 36)"><path d="M33 34 C22 36 12 47 9 59 H57 C54 47 44 36 33 34 Z" fill="#7b5a48" ${line()}/></g>`)}<g transform="rotate(21 33 36)"><ellipse cx="33" cy="59" rx="24" ry="5" fill="#3a2a22" stroke="#38180f" stroke-width="2"/><path d="M29 60 L28 66 L31 63.6 L33 69 L35 64 L38 67 L37 60 Z" fill="#aebcc0" stroke="#38180f" stroke-width="1.4" stroke-linejoin="round"/><path d="M17 50 q5 -2 7 -7 M46 47 q2 3 6 5" stroke="#b0632f" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/></g>`, 68, 84)
    : draw(`<path d="M34 0 V36" stroke="#2c2220" stroke-width="2.6"/><rect x="29.4" y="29" width="9.2" height="8" rx="2" fill="#f4b942" stroke="#38180f" stroke-width="2"/>${art(`<path d="M34 35 C22 37 11 48 7 61 H61 C57 48 46 37 34 35 Z" fill="#2f8f4e" ${line()}/>`)}<ellipse cx="34" cy="61" rx="27" ry="5.6" fill="#fff0c0" stroke="#38180f" stroke-width="2.2"/><circle cx="34" cy="63.4" r="6.4" fill="#fffbe6" stroke="#f4b942" stroke-width="1.6"/>`, 68, 84);
  // La luce della lampada accesa: un cono morbido, da appoggiare sopra la stanza.
  const glow = ({ w = 220, h = 250, dpr = 1 } = {}) => { const [c] = canvas(w, h, dpr); return pixels(c, (px, py) => { const x = (px / c.width - 0.5) * 2, y = py / c.height, wide = 0.16 + y * 0.8, d = Math.abs(x) / wide, a = Math.pow(clamp(1 - d * d), 1.5) * Math.pow(1 - y, 1.3) * 0.62 + Math.exp(-((x / 0.16) ** 2 + ((y - 0.02) / 0.09) ** 2)) * 0.6; return [255, 214, 138, 255 * clamp(a)]; }); };

  // ---------- insegna ----------
  const sign = async (old) => {
    const W = 212, H = 66;
    if (old) {
      const c = await draw(`<path d="M22 0 V18 M188 0 L190 34" stroke="#2c2220" stroke-width="2.4"/><g transform="rotate(5 24 20)">${art(`<rect x="8" y="12" width="194" height="42" rx="9" fill="#86503f" ${line()}/>`)}<g fill="#6b4a38" opacity=".9"><path d="M30 14 q12 9 3 16 q-12 5 -14 -5 z M120 52 q8 -14 24 -9 q10 4 6 9 z M176 14 q-4 12 12 14 q10 -4 8 -13 z"/></g><g fill="#b9612f" opacity=".45"><path d="M60 12 v12 q3 4 6 0 v-12 z M150 12 v17 q3 4 5 0 v-17 z M96 12 v7 q2 3 4 0 v-7 z"/></g></g>`, W, H + 12);
      // qualche lettera manca, una penzola
      return letters(c, 'PIZZERIA', 105, 34, 30, { fill: '#d8c3a0', edge: '#4a2a20', drop: 1.6, gap: 3.4, skip: '37', turn: { 5: [2, 7, 0.5], 1: [0, 1, -0.06] }, rot: [5, 24, 20] });
    }
    const dots = []; for (let i = 0; i < 13; i++) dots.push([18 + i * 14.6, 13.4], [18 + i * 14.6, 52.6]); dots.push([10.6, 26], [10.6, 40], [201.4, 26], [201.4, 40]);
    const c = await draw(`<path d="M34 0 V12 M178 0 V12" stroke="#2c2220" stroke-width="3"/>${art(`<rect x="4" y="7" width="204" height="52" rx="14" fill="#f4b942" ${line(4)}/>`, { cut: 0.1 })}${art(`<rect x="16" y="19" width="180" height="28" rx="7" fill="#c9301c" stroke="#3b2417" stroke-width="2"/>`, { cut: 0.14 })}`, W, H);
    const g = c.getContext('2d'); g.save();
    for (const [x, y] of dots) { const l = g.createRadialGradient(x, y, 0, x, y, 7); l.addColorStop(0, 'rgba(255,250,210,.95)'); l.addColorStop(0.4, 'rgba(255,236,150,.55)'); l.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = l; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.fillStyle = '#fffbe2'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); g.strokeStyle = '#a86f0e'; g.lineWidth = 0.8; g.stroke(); }
    g.restore();
    return letters(c, 'PIZZERIA', 106, 34, 29, { fill: '#fff4e0', edge: '#6e140a', w: 3.4, drop: 2.2, gap: 3 });
  };

  // ---------- lavagna e foto dei clienti ----------
  const slate = (old) => old
    ? draw(`<path d="M44 0 L44 6" stroke="#2c2220" stroke-width="2"/><g transform="rotate(-10 44 6)">${art(`<path d="M8 10 H80 V54 L70 66 H8 Z" fill="#8d6c4a" ${line()}/><path d="M15 17 H73 V52 L66 59 H15 Z" fill="#4b524c" stroke="#3b2417" stroke-width="2"/>`)}<path d="M24 28 q12 -5 22 2 q10 4 20 -3 M22 40 q14 8 30 1" fill="none" stroke="#c9c9bb" stroke-width="5" stroke-linecap="round" opacity=".22"/><path d="M50 17 L46 30 L52 38 L45 47 L49 59" fill="none" stroke="#1c211e" stroke-width="1.6"/></g>`, 90, 82)
    : draw(`<path d="M20 12 L44 2 L68 12" fill="none" stroke="#2c2220" stroke-width="2"/><circle cx="44" cy="2.6" r="2" fill="#4a4440"/>${art(`<rect x="5" y="10" width="78" height="62" rx="4" fill="#b9773f" ${line()}/><rect x="12" y="17" width="64" height="48" rx="1.5" fill="#2f3f39" stroke="#3b2417" stroke-width="2"/>`)}<path d="M20 58 q8 -4 16 0 t16 0 t16 0" fill="none" stroke="#f3efe0" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`, 90, 80);
  // Le cornici nuove sono vuote: i ritratti dei clienti serviti ce li mette lo schermo (posti in src/room.js).
  const frames = (old) => {
    const f = (x, y, w, h, k) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="${k}" ${line()}/><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="#f2cf92" stroke="#3b2417" stroke-width="1.6"/>`;
    return old
      ? draw(`<rect x="50" y="8" width="30" height="30" fill="#e6dcc0" opacity=".38"/><rect x="50" y="44" width="30" height="28" fill="#e6dcc0" opacity=".3"/><circle cx="65" cy="6" r="1.6" fill="#4a4440"/><circle cx="65" cy="42" r="1.6" fill="#4a4440"/><circle cx="25" cy="6" r="1.8" fill="#4a4440"/><g transform="rotate(16 25 8)">${art(`<rect x="5" y="12" width="40" height="50" rx="2" fill="#8d6c4a" ${line()}/><rect x="11" y="18" width="28" height="38" fill="#a39a84" stroke="#3b2417" stroke-width="1.8"/>`)}<path d="M11 36 L24 30 L20 18 M24 30 L39 40 M24 30 L22 56" fill="none" stroke="#f3f3ea" stroke-width="1.3" opacity=".9"/></g><path d="M25 7 L16 15 M25 7 L40 20" stroke="#2c2220" stroke-width="1.4"/>`, 88, 80)
      : draw(art(f(3, 8, 42, 54, '#f4b942') + f(50, 4, 34, 34, '#2f8f4e') + f(50, 42, 34, 34, '#d6402b')), 88, 82);
  };

  // ---------- tavoli ----------
  const HEM = 'M10 20 C9 38 7 54 5 68 Q15 77 26 70 Q38 80 51 72 Q65 82 78 74 Q91 82 105 72 Q118 80 130 70 Q141 77 151 68 C149 54 147 38 146 20 Z';
  const table = (old) => {
    if (old) return draw(`<ellipse cx="80" cy="92" rx="62" ry="6" fill="#1a0c06" opacity=".35"/>${art(`<path d="M34 32 L28 90 H37 L43 34 Z" fill="#80603f" ${line()}/><path d="M118 24 L127 74 L120 72 L118 78 L112 26 Z" fill="#80603f" ${line()}/>`)}${art(`<g transform="translate(98 91)"><rect x="0" y="-9" width="46" height="8" fill="#e9d9b6" ${line(2.4)}/><rect x="3" y="-17" width="42" height="8" fill="#d9c49c" ${line(2.4)}/><rect x="-1" y="-25" width="44" height="8" fill="#e9d9b6" ${line(2.4)}/></g>`)}<path d="M104 86.6 h14 M106 70.6 h12" stroke="#c0392b" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>${art(`<g transform="rotate(-5 78 24)"><ellipse cx="78" cy="26" rx="66" ry="13" fill="#6f5236" ${line()}/><ellipse cx="78" cy="22" rx="66" ry="13" fill="#a07c54" ${line()}/></g>`)}<g transform="rotate(-5 78 24)" fill="none" stroke="#6a4b2e" stroke-width="1.4" stroke-linecap="round"><path d="M26 18 Q60 12 104 15 M22 25 Q70 21 134 24 M44 31 Q84 30 118 30"/><path d="M92 9.4 L88 17 L96 22 L90 34" stroke="#38180f" stroke-width="1.8"/></g><ellipse cx="58" cy="24" rx="13" ry="3.6" fill="#5a3f28" opacity=".45"/>`, 156, 102);
    const check = `<defs><clipPath id="hem"><path d="${HEM}"/></clipPath><clipPath id="top"><ellipse cx="78" cy="20" rx="68" ry="13"/></clipPath><linearGradient id="fall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a1206" stop-opacity=".42"/><stop offset=".2" stop-color="#5a1206" stop-opacity="0"/><stop offset=".62" stop-color="#5a1206" stop-opacity=".04"/><stop offset="1" stop-color="#5a1206" stop-opacity=".5"/></linearGradient></defs>`;
    const down = Array.from({ length: 9 }, (_, i) => { const x = 14 + i * 16; return `<path d="M${x - (78 - x) * -0.02} 18 L${x + 8 + (x - 78) * -0.02} 18 L${x + 8 + (x - 70) * 0.05} 86 L${x + (x - 78) * 0.05} 86 Z"/>`; }).join(''), across = [28, 43, 58, 73].map((y) => `<path d="M0 ${y} Q78 ${y + 9} 156 ${y} V${y + 7.5} Q78 ${y + 16.5} 0 ${y + 7.5} Z"/>`).join('');
    const cloth = `<path d="${HEM}" fill="#fffaf0"/><g clip-path="url(#hem)"><g fill="#d6402b" opacity=".62">${down}</g><g fill="#d6402b" opacity=".62">${across}</g><rect width="156" height="90" fill="url(#fall)"/><g fill="#5a1206" opacity=".16">${[26, 51, 78, 105, 130].map((x) => `<path d="M${x - 1} 34 Q${x + 5} 56 ${x + 1} 84 H${x - 8} Q${x - 3} 56 ${x - 1} 34 Z"/>`).join('')}</g><path d="M8 22 Q78 48 148 22 V30 Q78 56 8 30 Z" fill="#5a1206" opacity=".2"/></g><path d="${HEM}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    const top = `<ellipse cx="78" cy="20" rx="68" ry="13" fill="#fffaf0"/><g clip-path="url(#top)"><g fill="#d6402b" opacity=".5">${Array.from({ length: 9 }, (_, i) => { const x = 14 + i * 16; return `<path d="M${78 + (x - 78) * 0.9} 6 H${78 + (x + 8 - 78) * 0.9} L${78 + (x + 8 - 78) * 1.06} 34 H${78 + (x - 78) * 1.06} Z"/>`; }).join('')}${[9, 15, 21.6, 28.6].map((y, i) => `<rect x="0" y="${y}" width="156" height="${2.6 + i * 0.35}"/>`).join('')}</g></g><ellipse cx="78" cy="20" rx="68" ry="13" fill="none" stroke="${INK}" stroke-width="3"/>`;
    const pie = (x, y) => `<ellipse cx="${x}" cy="${y + 1.6}" rx="20" ry="6" fill="#fdfbf5" stroke="${INK}" stroke-width="2"/><ellipse cx="${x}" cy="${y - 0.6}" rx="16.4" ry="4.9" fill="#e2a85f" stroke="${INK}" stroke-width="1.8"/><ellipse cx="${x}" cy="${y - 1.1}" rx="12.8" ry="3.5" fill="#d6402b"/><g fill="#fff4e0"><ellipse cx="${x - 5}" cy="${y - 1.7}" rx="3" ry="1.1"/><ellipse cx="${x + 4}" cy="${y - 2.2}" rx="2.6" ry="1"/><ellipse cx="${x + 1}" cy="${y + 0.6}" rx="3" ry="1.1"/></g><path d="M${x - 1} ${y - 2.6} q3 -1.4 4.6 .4 M${x - 9} ${y - 0.4} q2 -1.2 3.4 0" stroke="#2f8f4e" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
    const candle = `<path d="M73.4 -1 H82.6 C86 4 87 8 87 12 V19 Q78 23 69 19 V12 C69 8 70 4 73.4 -1 Z" fill="#2f6b43" ${line(2.6)}/><rect x="74.6" y="-13" width="6.8" height="14" rx="1.6" fill="#fff4e0" stroke="#3b2417" stroke-width="2"/>`;
    return draw(`<ellipse cx="78" cy="97" rx="60" ry="6" fill="#1a0c06" opacity=".4"/>${art(`<path d="M72 72 H84 V92 H72 Z" fill="#7a4a26" ${line()}/><path d="M50 97 Q78 86 106 97 Q78 102 50 97 Z" fill="#8a5a35" ${line()}/>`)}${check}${cloth}${top}<g transform="translate(0 5)">${pie(38, 14)}${pie(118, 14)}${art(candle)}<path d="M72 13 Q71 16 72 18" stroke="#9fd0ac" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M81 0 q3 5 1 9" stroke="#fff4e0" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`.replace(/<ellipse cx="78" cy="97"/, '<ellipse cx="78" cy="97"'), 156, 106);
  };

  // ---------- disordine ----------
  const web = () => { const at = (a, d) => [2 + d * Math.cos(a), 2 + d * Math.sin(a)], rays = [0.02, 0.36, 0.72, 1.08, 1.4, 1.56], out = []; for (const a of rays) { const [x, y] = at(a, 86); out.push(`M2 2 L${x.toFixed(1)} ${y.toFixed(1)}`); } for (const d of [16, 30, 45, 61, 78]) for (let i = 1; i < rays.length; i++) { const [x0, y0] = at(rays[i - 1], d), [x1, y1] = at(rays[i], d), [cx, cy] = at((rays[i] + rays[i - 1]) / 2, d * 0.8); out.push(`M${x0.toFixed(1)} ${y0.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`); } return draw(`<path d="${out.join(' ')}" fill="none" stroke="#f1ece0" stroke-width="1.1" stroke-linecap="round" opacity=".8"/><path d="M58 40 V66" stroke="#f1ece0" stroke-width=".9" opacity=".8"/><g transform="translate(58 70)"><circle r="4.6" fill="#241612"/><circle cy="-5" r="2.8" fill="#241612"/><path d="M-4 -2 L-9 -6 L-10 -2 M-4 1 L-10 1 L-11 6 M4 -2 L9 -6 L10 -2 M4 1 L10 1 L11 6" fill="none" stroke="#241612" stroke-width="1.3" stroke-linecap="round"/><circle cx="-1.2" cy="-5.6" r=".9" fill="#fff"/><circle cx="1.4" cy="-5.6" r=".9" fill="#fff"/></g>`, 92, 90, { shadow: null }); };
  const junk = () => draw(`<ellipse cx="66" cy="70" rx="60" ry="7" fill="#1a0c06" opacity=".35"/>${art(`<g transform="rotate(-8 44 48)"><path d="M12 28 H76 V66 H12 Z" fill="#5d4128" ${line()}/><path d="M10 26 H78 V36 H10 Z M10 41 H78 V51 H10 Z M10 56 H60 L56 66 H10 Z" fill="#a5814f" ${line()}/><path d="M16 24 H25 V68 H16 Z" fill="#8f6f45" ${line()}/></g>`)}${art(`<g transform="translate(98 60) rotate(74)"><path d="M-3 -24 H3 V-14 C8 -11 9 -8 9 -4 V12 H-9 V-4 C-9 -8 -8 -11 -3 -14 Z" fill="#48705a" ${line(2.6)}/></g>`)}${art(`<path d="M52 30 L74 12 L86 22 L66 40 Z" fill="#d9cdb0" ${line(2.4)}/><path d="M30 24 L38 6 L52 10 L46 28 Z" fill="#c9bb98" ${line(2.4)}/>`)}<path d="M60 30 L74 19 M64 34 L78 23 M37 22 L42 11" stroke="#8a7a58" stroke-width="1.3"/>${art(`<path d="M112 70 Q110 58 120 58 Q132 58 130 70 Z" fill="#b9b0a0" ${line(2.6)}/>`)}<path d="M118 62 q4 -2 7 1" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>`, 136, 80);
  const stool = () => draw(`<ellipse cx="66" cy="82" rx="50" ry="6" fill="#1a0c06" opacity=".35"/>${art(`<path d="M62 70 L64 12 H71 L72 70 Z" fill="#8d6c4a" ${line()}/>`)}${art(`<path d="M42 72 L30 16 L37.4 14 L51 70 Z" fill="#a5814f" ${line()}/><path d="M85 70 L90 46 L94 50 L98.6 45 L94 72 Z" fill="#a5814f" ${line()}/><path d="M37 45 L93 51 L92 57 L38.4 51.4 Z" fill="#b08a56" ${line(2.6)}/>`)}${art(`<path d="M28 71 C28 63 104 63 104 71 V77 C104 86 28 86 28 77 Z" fill="#8f6f45" ${line()}/><ellipse cx="66" cy="70" rx="38" ry="7" fill="#b08a56" ${line(2.6)}/>`)}${art(`<path d="M106 84 L128 74 L131 80 L110 90 Z" fill="#a5814f" ${line(2.6)}/>`)}<path d="M40 70 q14 -3 26 -1 M74 72 q10 1 18 -1" stroke="#5e4426" stroke-width="1.2" fill="none" stroke-linecap="round"/>`, 136, 94);

  // Una nuvoletta di polvere: durante i lavori ne partono tante insieme (vedi src/Room.js).
  const dust = () => { const puffs = [[24, 34, 15], [42, 24, 18], [60, 32, 16], [46, 42, 17], [30, 44, 12]], all = (r, k) => puffs.map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q + r}" fill="${k}"/>`).join(''); return draw(`${all(2.6, '#a98f6c')}${all(0, '#efe2c8')}<g fill="#fffaf0" opacity=".9"><circle cx="38" cy="19" r="9"/><circle cx="22" cy="30" r="7"/><circle cx="58" cy="27" r="7"/></g>`, 84, 66, { shadow: null }); };

  // ---------- luminarie della festa ----------
  const lights = async ({ h = 60, dpr = 2 } = {}) => {
    const [c, g] = canvas(WIDE, h, dpr), hooks = [-20, 88, 186, 380, 478, 590], KINDS = ['#ffd45a', '#ff7a4a', '#7fd08a', '#ffd45a', '#6db4ee'], bulbs = [];
    g.strokeStyle = '#2c1a12'; g.lineWidth = 2;
    for (let i = 1; i < hooks.length; i++) { const a = hooks[i - 1], b = hooks[i], sag = (b - a) * 0.22; g.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) { const x = a + (b - a) * t, y = 4 + sag * 4 * t * (1 - t); if (t) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); const n = Math.round((b - a) / 20); for (let k = 1; k < n; k++) { const t = k / n; bulbs.push([a + (b - a) * t, 4 + sag * 4 * t * (1 - t)]); } }
    bulbs.forEach(([x, y], i) => { const k = KINDS[i % KINDS.length], l = g.createRadialGradient(x, y + 7, 0, x, y + 7, 15); l.addColorStop(0, k + 'cc'); l.addColorStop(0.45, k + '55'); l.addColorStop(1, k + '00'); g.fillStyle = l; g.beginPath(); g.arc(x, y + 7, 15, 0, 7); g.fill(); g.fillStyle = '#2c1a12'; g.fillRect(x - 1.8, y, 3.6, 4); g.fillStyle = k; g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y + 8, 3.9, 5.2, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(x - 1.2, y + 6.4, 1.1, 1.8, 0.3, 0, 7); g.fill(); });
    return c;
  };

  window.Room = { WIDE, art, draw, wall, floor, counter, stove, chef, toss, beam, casement, shelf, lamp, glow, sign, slate, frames, table, web, junk, stool, dust, lights };
})();
