// Dà volume ai disegni piatti di scripts/art/drawings. Gira nella pagina di Chrome aperta da make-art.mjs.
// Ogni forma piena riceve sfumatura, ombra a taglio netto in basso a destra e filo di luce in alto a sinistra,
// come il pizzaiolo del logo; il contorno scuro resta sopra. Le tinte delle ombre si calcolano dal colore della forma.
(() => {
  const NS = 'http://www.w3.org/2000/svg', INK = '#3b2417', INK_DARK = '#38180f';
  const hex = (c) => { const m = /^#([0-9a-f]{3,8})$/i.exec(c || ''); if (!m) return null; let h = m[1]; if (h.length === 3) h = [...h].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const rgb = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const lum = ([r, g, b]) => (r * 0.299 + g * 0.587 + b * 0.114) / 255;
  const toHsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l]; };
  const fromHsl = (h, s, l) => { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2; return (h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]).map((v) => (v + m) * 255); };
  // In ombra i gialli vanno verso l'arancio, i verdi verso il blu, i rossi verso il vino; il bianco diventa lilla chiaro.
  const shade = (c, k) => { let [h, s, l] = toHsl(c); if (lum(c) > 0.9) return mix(c, [168, 150, 170], k * 1.05); if (h > 35 && h < 70) h -= 28 * k; else if (h >= 70 && h < 170) h += 30 * k; else if (h < 35 || h > 330) h -= 14 * k; return fromHsl((h + 360) % 360, Math.min(1, s * 1.04 + 0.04), l * (1 - k)); };
  const light = (c, k) => { let [h, s, l] = toHsl(c); if (h >= 70 && h < 170) h -= 14 * k; else if (h < 35 || h > 330) h += 8 * k; return fromHsl((h + 360) % 360, Math.min(1, s * 1.08), l + (1 - l) * k * 0.62); };

  let uid = 0;
  // `inner`: contenuto SVG in griglia 100×100 (o più grande: `box` è l'area in cui sta tutto). Restituisce altro SVG, con il volume.
  const sculpt = (inner, { outline = 4.6, cut = 0.17, dark = 0.3, rim = 0.6, soft = 0.5, box = '-120 -120 340 340' } = {}) => {
    const root = document.createElementNS(NS, 'svg');
    root.setAttribute('viewBox', '0 0 100 100'); root.style.cssText = 'position:absolute;left:0;top:0;width:100px;height:100px'; root.innerHTML = inner; document.body.appendChild(root);
    let defs = '';
    for (const el of [...root.querySelectorAll('path,circle,ellipse,rect')]) {
      const st = el.getAttribute('stroke'), sw = parseFloat(el.getAttribute('stroke-width') || 1), fill = el.getAttribute('fill');
      const tube = (!fill || fill === 'none') && st && st !== INK && sw >= 8; // forma fatta con un tratto grosso (würstel, gamberi)
      if (st === INK) { el.setAttribute('stroke', INK_DARK); el.setAttribute('stroke-width', fill && fill !== 'none' && sw <= 4.2 ? outline * (sw < 4 ? 0.85 : 1) : sw + (sw > 9 ? (outline - 3.2) * 1.4 : 0.3)); }
      if (fill === INK) el.setAttribute('fill', INK_DARK);
      const c = hex(tube ? st : fill);
      if (!c || rgb(c) === INK) continue;
      const bb = el.getBBox(), size = tube ? sw : Math.min(bb.width, bb.height);
      if (size < 9) continue; // i dettagli piccoli restano piatti
      const shape = (color, extra = {}) => {
        const n = el.cloneNode();
        for (const a of ['stroke', 'fill', 'opacity']) n.removeAttribute(a);
        if (tube) { n.setAttribute('fill', 'none'); n.setAttribute('stroke', color); } else { n.removeAttribute('stroke-width'); n.setAttribute('fill', color); }
        for (const k in extra) n.setAttribute(k, extra[k]);
        return n.outerHTML;
      };
      // La luce arriva sempre dall'alto a sinistra dello schermo, anche dentro i gruppi ruotati.
      const m = el.getCTM(), det = m.a * m.d - m.b * m.c, d = Math.max(1.5, size * cut), gx = -d * 0.62 * Math.hypot(m.a, m.b), gy = -d * Math.hypot(m.a, m.b);
      const dx = (m.d * gx - m.c * gy) / det, dy = (m.a * gy - m.b * gx) / det, own = el.getAttribute('transform') || '';
      const moved = (k) => ({ transform: `${own} translate(${(dx * k).toFixed(2)} ${(dy * k).toFixed(2)})`.trim() });
      const id = 's' + ++uid, [mx, my, mw, mh] = box.split(' '), area = `maskUnits="userSpaceOnUse" x="${mx}" y="${my}" width="${mw}" height="${mh}"`;
      const run = tube ? `gradientUnits="userSpaceOnUse" x1="${bb.x}" y1="${bb.y - sw / 2}" x2="${bb.x + bb.width * 0.7}" y2="${bb.y + bb.height + sw / 2}"` : 'x1=".2" y1="0" x2=".75" y2="1"';
      defs += `<linearGradient id="${id}g" ${run}><stop offset="0" stop-color="${rgb(light(c, soft))}"/><stop offset=".5" stop-color="${rgb(c)}"/><stop offset="1" stop-color="${rgb(shade(c, 0.12))}"/></linearGradient>`
        + `<mask id="${id}m" ${area}>${shape('#fff')}${shape('#000', moved(1))}</mask><mask id="${id}h" ${area}>${shape('#fff')}${shape('#000', moved(-0.6))}</mask>`;
      const g = document.createElementNS(NS, 'g');
      if (el.getAttribute('opacity')) g.setAttribute('opacity', el.getAttribute('opacity'));
      g.innerHTML = `${shape(`url(#${id}g)`)}<g mask="url(#${id}m)">${shape(rgb(shade(c, dark)))}</g><g mask="url(#${id}h)" opacity="${rim}">${shape(rgb(light(c, 0.95)))}</g>`;
      el.parentNode.insertBefore(g, el);
      if (!tube && st && st !== 'none') el.setAttribute('fill', 'none'); else el.remove();
    }
    const out = `<defs>${defs}</defs>${root.innerHTML}`;
    root.remove();
    return out;
  };

  const image = async (inner, px, box = '0 0 100 100') => {
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="${NS}" viewBox="${box}" width="${px}" height="${px}">${inner}</svg>`);
    await im.decode();
    return im;
  };
  // Quanto occupa davvero un disegno, contorni compresi (il riquadro dell'SVG non conta i tratti).
  const measure = async (inner) => {
    const S = 260, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = S; g.drawImage(await image(inner, S, '-15 -15 130 130'), 0, 0);
    const d = g.getImageData(0, 0, S, S).data;
    let x0 = S, y0 = S, x1 = 0, y1 = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const u = (v) => (v / S) * 130 - 15;
    return { x: u(x0), y: u(y0), w: u(x1) - u(x0), h: u(y1) - u(y0) };
  };
  // Disegno con volume, centrato e ingrandito fino a riempire il riquadro. `area` frena quelli tozzi, che sembrerebbero più grandi degli altri.
  const fit = async (inner, { margin = 3, max = 1.7, area = 87, up = 0, ...o } = {}) => {
    const art = sculpt(inner, o), b = await measure(art), room = 100 - 2 * margin, k = Math.min(room / b.w, room / b.h, max, area / Math.sqrt(b.w * b.h));
    return `<g transform="translate(${(50 - (b.x + b.w / 2) * k).toFixed(2)} ${(50 - up - (b.y + b.h / 2) * k).toFixed(2)}) scale(${k.toFixed(3)})">${art}</g>`;
  };
  // Da SVG a canvas, con l'ombra di appoggio (misure in centesimi del riquadro).
  const raster = async (inner, px, { drop = 0, blur = 0, alpha = 0.5, color = '60,25,5' } = {}) => {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = px;
    if (alpha && (drop || blur)) { g.shadowColor = `rgba(${color},${alpha})`; g.shadowOffsetY = (drop * px) / 100; g.shadowBlur = (blur * px) / 100; }
    g.drawImage(await image(inner, px), 0, 0);
    return c;
  };
  window.Shading = { hex, rgb, mix, lum, shade, light, sculpt, measure, fit, image, raster };
})();
