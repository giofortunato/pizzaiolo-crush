// La pizza vera: cornicione, sugo e fior di latte modellati in rilievo e illuminati dall'alto a sinistra, con poche tinte nette.
(() => {
  const { dice, noise, fbm, clamp, step, canvas, pixels } = window.Materials;
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const ramp = (stops, t) => { for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [p, a] = stops[i - 1], [q, b] = stops[i]; return mix(a, b, (t - p) / (q - p || 1)); } return stops[stops.length - 1][1]; };
  const LIGHT = (() => { const v = [-0.5, -0.66, 0.56], n = Math.hypot(...v); return v.map((x) => x / n); })();
  // Bordo irregolare: quanto cresce o cala il raggio a ogni angolo.
  const edge = (seed, amp) => { const n = noise(seed); return (a) => 1 - amp + amp * 1.8 * (0.6 * n(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + 9) + 0.4 * n(Math.cos(a) * 4 + 30, Math.sin(a) * 4 + 30)); };
  // Pendenza della superficie nel punto: normale e luce che riceve.
  const lit = (height, x, y, k) => { const h = height(x, y), nx = -(height(x + k, y) - h) / k, ny = -(height(x, y + k) - h) / k, l = 1 / Math.hypot(nx, ny, 1); return { nx, ny, l, dif: clamp((nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) * l) }; };

  // `baked` 0 = cruda e infarinata, 1 = appena sfornata, con la leopardatura.
  const crust = (size, { baked = 1, seed = 5, dpr = 3 } = {}) => {
    const [c] = canvas(size, size, dpr), W = c.width, n = noise(seed), m = noise(seed + 3), R = W * 0.485, e = edge(seed + 1, 0.022), r = dice(seed + 11);
    const bubbles = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2 + r() * 0.2, d = 0.86 + r() * 0.09; return [Math.cos(a) * d, Math.sin(a) * d, 0.03 + r() * 0.055, 0.25 + r() * 0.75]; });
    const height = (x, y) => { const q = Math.hypot(x, y) / e(Math.atan2(y, x)); if (q > 1) return 0; const t = (q - 0.79) / 0.21; let h = t <= 0 ? 0.02 : 0.02 + 0.17 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t), 0.8)), 0.62); if (t > -0.1) for (const [bx, by, br, bf] of bubbles) { const z = Math.hypot(x - bx, y - by) / br; if (z < 1) h += 0.03 * bf * (1 - z * z) * (baked * 0.7 + 0.3); } return h + (n(x * 9 + 50, y * 9 + 50) - 0.5) * 0.012 * (t > 0 ? 1 : 0.5); };
    const raw = [[0, [214, 176, 118]], [0.35, [241, 214, 160]], [0.7, [250, 232, 192]], [1, [255, 246, 222]]], gold = [[0, [150, 78, 28]], [0.3, [206, 126, 52]], [0.62, [236, 172, 88]], [0.85, [249, 205, 130]], [1, [255, 232, 176]]];
    return pixels(c, (px, py) => {
      const x = (px - W / 2) / R, y = (py - W / 2) / R, q = Math.hypot(x, y) / e(Math.atan2(y, x)), t = (q - 0.79) / 0.21;
      if (q > 1.012) return [0, 0, 0, 0];
      const { dif } = lit(height, x, y, 0.012), g = 0.5 * dif + 0.5 * (0.25 + 0.3 * step(0.28, 0.36, dif) + 0.28 * step(0.55, 0.62, dif) + 0.17 * step(0.8, 0.85, dif));
      let col = mix(ramp(raw, g), ramp(gold, g), baked);
      if (t > 0 && baked) {
        let b = 0;
        for (const [bx, by, br, bf] of bubbles) { const z = Math.hypot(x - bx, y - by) / (br * 0.72); if (z < 1.3) b = Math.max(b, bf * (1 - step(0.45, 1.15, z + (m(x * 34, y * 34) - 0.5) * 0.9))); }
        b = Math.max(b, step(0.66, 0.8, fbm(m, x * 7 + 5, y * 7 + 5, 3)) * 0.75);
        col = mix(mix(col, [70, 30, 12], clamp(b * 0.92 * baked)), [120, 52, 16], baked * 0.42 * step(0.62, 1, t));
      }
      if (t <= 0) col = mix(col, baked ? [214, 150, 78] : [226, 196, 142], 0.35 * step(-0.35, 0, t));
      if (!baked) col = mix(col, [255, 253, 247], step(0.52, 0.8, fbm(m, x * 3.2 + 8, y * 3.2 + 8, 4)) * 0.75); // farina
      return [...mix(col, [56, 24, 15], step(0.975, 0.99, q)), 255 * (1 - step(1, 1.012, q))];
    });
  };

  // Sugo steso a spirale con il mestolo, bagnato.
  const sauce = (size, { seed = 31, dpr = 3 } = {}) => {
    const [c] = canvas(size, size, dpr), W = c.width, n = noise(seed), R = W * 0.5, e = edge(seed + 2, 0.05);
    const height = (x, y) => { const d = Math.hypot(x, y), a = Math.atan2(y, x); return 0.011 * Math.sin((d * 4.6 - a / (Math.PI * 2)) * Math.PI * 2 + (n(x * 2.6 + 7, y * 2.6 + 7) - 0.5) * 6) * step(0.02, 0.2, d) + 0.045 * (fbm(n, x * 4.4 + 20, y * 4.4 + 20, 2) - 0.5) + 0.05 * Math.sqrt(clamp(1 - Math.pow(d / e(a), 10))); };
    const reds = [[0, [120, 18, 10]], [0.4, [186, 38, 20]], [0.68, [216, 56, 30]], [0.9, [238, 88, 48]], [1, [255, 150, 104]]];
    return pixels(c, (px, py) => {
      const x = (px - W / 2) / R, y = (py - W / 2) / R, q = Math.hypot(x, y) / e(Math.atan2(y, x));
      if (q > 1) return [0, 0, 0, 0];
      const { nx, ny, l, dif } = lit(height, x, y, 0.014), wet = Math.pow(clamp((nx * -0.28 + ny * -0.4 + 0.87) * l), 60);
      const col = mix(mix(ramp(reds, clamp(0.12 + dif * 0.82)), [255, 214, 180], clamp((wet - 0.35) * 0.55)), [146, 24, 12], step(0.86, 0.99, q) * 0.55);
      return [...col, 255 * (1 - step(0.965, 0.995, q + (n(x * 13, y * 13) - 0.5) * 0.03))];
    });
  };

  // Una fetta di fior di latte sciolta: piatta, bianca, con qualche punto dorato. `seed` cambia la forma.
  const cheese = (size, { seed = 3, dpr = 3 } = {}) => {
    const [c] = canvas(size, size, dpr), W = c.width, n = noise(seed), R = W * 0.44, e = edge(seed + 5, 0.13), r = dice(seed + 2);
    const spots = Array.from({ length: 3 }, () => { const a = r() * 7, d = r() * 0.5; return [Math.cos(a) * d, Math.sin(a) * d, 0.1 + r() * 0.13]; });
    const height = (x, y) => 0.2 * Math.pow(clamp(1 - Math.pow(Math.hypot(x, y) / e(Math.atan2(y, x)), 4)), 0.6) + 0.07 * (fbm(n, x * 1.5 + 5, y * 1.5 + 5, 2) - 0.5);
    const whites = [[0, [226, 176, 122]], [0.4, [246, 222, 182]], [0.62, [255, 245, 222]], [0.8, [255, 251, 240]], [1, [255, 255, 253]]];
    return pixels(c, (px, py) => {
      const x = (px - W / 2) / R, y = (py - W / 2) / R, q = Math.hypot(x, y) / e(Math.atan2(y, x));
      if (q > 1.1) return [0, 0, 0, 0];
      const { nx, ny, l, dif } = lit(height, x, y, 0.03), wet = Math.pow(clamp((nx * -0.3 + ny * -0.42 + 0.85) * l), 40);
      let b = 0;
      for (const [bx, by, br] of spots) b = Math.max(b, 1 - step(0.4, 1.1, Math.hypot(x - bx, y - by) / br + (n(x * 9, y * 9) - 0.5) * 0.7));
      const col = mix(mix(mix(ramp(whites, clamp(0.16 + dif * 0.95)), [226, 164, 84], b * 0.5), [255, 255, 255], clamp(wet * 0.7)), [232, 142, 96], step(0.9, 1.02, q) * 0.6);
      return [...col, 255 * (1 - step(0.96, 1.04, q))];
    });
  };

  window.PizzaArt = { crust, sauce, cheese };
})();
