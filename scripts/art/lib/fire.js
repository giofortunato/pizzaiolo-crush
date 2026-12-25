// Fuoco: fiamme a fasce di colore, vampata che brucia una fila, scoppio della Bomba, bocca del forno della schermata iniziale.
(() => {
  const { dice, noise, fbm, clamp, step, canvas, pixels } = window.Materials;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  // Dal bordo al cuore: rosso, arancio, giallo, quasi bianco. `a` è quanto sono sfumati i passaggi.
  const heat = (I, a) => mix(mix(mix([226, 58, 14], [255, 136, 26], step(0.2 - 3 * a, 0.2 + 3 * a, I)), [255, 206, 62], step(0.44 - 3 * a, 0.44 + 3 * a, I)), [255, 246, 184], step(0.72 - 4 * a, 0.72 + 4 * a, I));

  // `t` muove la fiamma: due immagini con `t` diverso, alternate, sembrano una fiamma viva.
  const flame = (w, h, { seed = 3, t = 0, tongues = 1, dpr = 2 } = {}) => {
    const [c] = canvas(w, h, dpr), n = noise(seed), m = noise(seed + 4), a = 1.6 / (h * dpr);
    return pixels(c, (px, py) => {
      const v = 1 - py / c.height, x = px / c.width, u = Math.abs((x - 0.5) * 2), wave = fbm(n, x * 3.4 * tongues + 3, v * 2.6 - t, 3) - 0.5, tip = m(x * 5.2 * tongues + 11, t * 0.6 + v * 0.5) - 0.42;
      const I = 1.02 - v * 1.42 - step(0.8, 1, v) * 0.5 - Math.pow(u, 2.2) * (0.7 + v * 0.6) - step(0.72, 1, u) * 0.75 + wave * (0.5 + v * 1.7) + tip * (0.55 + v * 0.4);
      return [...heat(I, a), 255 * step(0.03, 0.03 + 6 * a, I) * step(0, 0.06, 1 - v)];
    });
  };

  // Vampata orizzontale lunga quanto una fila della scacchiera; le lingue si spengono prima del bordo dell'immagine.
  const blaze = (w, h, { seed = 12, dpr = 2 } = {}) => {
    const [c] = canvas(w, h, dpr), n = noise(seed), a = 1.4 / (h * dpr);
    return pixels(c, (px, py) => {
      const x = px / c.width, v = Math.abs(py / c.height - 0.5) * 2, end = Math.min(x, 1 - x), I = 1.05 - v * 1.35 - step(0.74, 1, v) * 0.7 - Math.pow(1 - clamp(end / 0.07), 2) * 0.9 + (fbm(n, x * 13 + 3, (py / c.height) * 2.2 + 7, 3) - 0.5) * (0.5 + v * 1.5);
      return [...heat(I, a), 255 * step(0.02, 0.02 + 8 * a, I)];
    });
  };

  // Scoppio della Bomba: palla di fuoco con le lingue verso fuori, tutta dentro il suo quadrato.
  const boom = (w, { seed = 34, dpr = 2 } = {}) => {
    const [c] = canvas(w, w, dpr), n = noise(seed), a = 1.5 / (w * dpr);
    return pixels(c, (px, py) => {
      const x = (px / c.width) * 2 - 1, y = (py / c.height) * 2 - 1, r = Math.hypot(x, y), t = Math.atan2(y, x), lobe = fbm(n, Math.cos(t) * 3.8 + 9 + x * 1.2, Math.sin(t) * 3.8 + 9 + y * 1.2, 3) - 0.5;
      const I = 1.1 - r * 1.35 + lobe * (0.3 + r * 1.5) - step(0.92, 1, r) * 1.2;
      return [...heat(I, a), 255 * step(0.06, 0.06 + 8 * a, I)];
    });
  };

  // Arco del forno: conci di mattone illuminati da dentro e volta incandescente. La sagoma è un rettangolo con la cima tonda.
  const oven = ({ rw = 160, rim = 33.5, straight = 250, seed = 7, dpr = 2 } = {}) => {
    const w = 2 * (rw + rim), h = rw + rim + straight, cx = w / 2, top = h - straight, [c, g] = canvas(w, h, dpr), r = dice(seed + 40);
    const mouth = (d = 0) => { g.beginPath(); g.moveTo(cx - rw - d, h + 200); g.lineTo(cx - rw - d, top); g.arc(cx, top, rw + d, Math.PI, 0); g.lineTo(cx + rw + d, h + 200); g.closePath(); };
    g.fillStyle = '#2b140c'; g.fillRect(0, 0, w, h);
    const stone = (path, x0, y0, x1, y1) => { const t = 0.88 + r() * 0.3, b = r() < 0.25 ? [168, 86, 50] : [152, 70, 42], k = (z) => `rgb(${b.map((v) => Math.round(clamp(v * t * z, 0, 255))).join()})`, l = g.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, '#ffb35c'); l.addColorStop(0.1, k(1.55)); l.addColorStop(0.35, k(1.08)); l.addColorStop(1, k(0.7)); path(); g.fillStyle = l; g.fill(); g.strokeStyle = 'rgba(255,215,160,.14)'; g.lineWidth = 1; g.stroke(); };
    const N = 23, R = rw + rim - 1.5;
    for (let i = 0; i < N; i++) { const a = Math.PI + (i / N) * Math.PI + 0.009, b = Math.PI + ((i + 1) / N) * Math.PI - 0.009, m = (a + b) / 2; stone(() => { g.beginPath(); g.arc(cx, top, rw + 1.5, a, b); g.arc(cx, top, R, b, a, true); g.closePath(); }, cx + Math.cos(m) * rw, top + Math.sin(m) * rw, cx + Math.cos(m) * R, top + Math.sin(m) * R); }
    const K = Math.max(2, Math.round(straight / 24));
    for (let i = 0; i < K; i++) for (const s of [-1, 1]) { const x0 = cx + s * (rw + 1.5), x1 = cx + s * R; stone(() => { g.beginPath(); g.roundRect(Math.min(x0, x1), top + (i * straight) / K + 1.5, Math.abs(x1 - x0), straight / K - 3, 2.5); }, x0, 0, x1, 0); }
    g.save(); mouth(); g.clip();
    const glow = g.createRadialGradient(cx, h - straight * 0.25, 6, cx, h - straight * 0.5, rw * 1.55);
    [['#fff6c4', 0], ['#ffd45a', 0.2], ['#ff9a2a', 0.42], ['#dd5310', 0.66], ['#7a1f08', 0.88], ['#2c0a04', 1]].forEach(([k, p]) => glow.addColorStop(p, k)); g.fillStyle = glow; g.fillRect(0, 0, w, h);
    // corsi di mattoni della volta, che si stringono verso il fondo
    for (let k = 1; k < 7; k++) {
      const z = 1 - k * 0.115, z2 = z - 0.115, y = h - straight * 0.2 * (k / 6), M = 15 - k;
      g.strokeStyle = `rgba(110,26,4,${0.42 - k * 0.045})`; g.lineWidth = 2.4 - k * 0.2; g.beginPath(); g.moveTo(cx - rw * z, y); g.lineTo(cx - rw * z, y - straight * z); g.arc(cx, y - straight * z, rw * z, Math.PI, 0); g.lineTo(cx + rw * z, y); g.stroke();
      for (let i = 0; i <= M; i++) { const a = Math.PI + ((i + (k % 2) / 2) / M) * Math.PI; g.beginPath(); g.moveTo(cx + Math.cos(a) * rw * z, y - straight * z + Math.sin(a) * rw * z); g.lineTo(cx + Math.cos(a) * rw * z2, y - straight * z2 + Math.sin(a) * rw * z2); g.stroke(); }
    }
    g.shadowColor = 'rgba(34,6,2,.95)'; g.shadowBlur = rw * 0.42 * dpr; g.lineWidth = 60; g.strokeStyle = '#220602'; for (let k = 0; k < 2; k++) { mouth(32); g.stroke(); }
    g.restore();
    return c;
  };
  window.Fire = { flame, blaze, boom, oven };
})();
