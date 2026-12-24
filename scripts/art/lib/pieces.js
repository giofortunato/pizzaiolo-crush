// Pezzi composti: tessere speciali, farina sopra gli ingredienti, scoppio di una fila, vapore.
(() => {
  const { noise, fbm, clamp, step, canvas, pixels, dice } = window.Materials;
  const INK = '#38180f';
  // Tessera piena, lucida: solo i pezzi speciali ne hanno una, così si staccano dagli ingredienti appoggiati sul legno.
  const plate = (id, stops, extra = '') => `<defs><radialGradient id="${id}" cx=".5" cy=".46" r=".66">${stops.map(([p, c]) => `<stop offset="${p}" stop-color="${c}"/>`).join('')}</radialGradient><clipPath id="${id}c"><rect x="5" y="3" width="90" height="90" rx="23"/></clipPath></defs>
    <rect x="5" y="3" width="90" height="90" rx="23" fill="url(#${id})"/><g clip-path="url(#${id}c)">${extra}<path d="M5 78 Q50 88 95 78 V93 H5 Z" fill="#7a1d05" opacity=".28"/><path d="M9 26 Q9 7 28 7 H72 Q91 7 91 26 Q50 16 9 26 Z" fill="#fff" opacity=".42"/></g><rect x="5" y="3" width="90" height="90" rx="23" fill="none" stroke="${INK}" stroke-width="4.6"/>`;
  const rays = (n, color, o, r = 80) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, b = a + Math.PI / n; return `<path d="M50 48 L${50 + Math.cos(a) * r} ${48 + Math.sin(a) * r} L${50 + Math.cos(b) * r} ${48 + Math.sin(b) * r} Z" fill="${color}" opacity="${o}"/>`; }).join('');
  // Forno: brace accesa con le frecce verso i bordi che brucerà ('row' destra e sinistra, 'col' sopra e sotto). L'ingrediente ci va sopra.
  const forno = (dir) => plate('f', [[0, '#fff6c8'], [0.4, '#ffcb45'], [0.72, '#ff8420'], [1, '#d23c0e']], rays(10, '#fff', 0.2))
    + `<g${dir === 'col' ? ' transform="rotate(90 50 48)"' : ''}><path d="M18.5 31.5 L5.2 48 L18.5 64.5 Z M81.5 31.5 L94.8 48 L81.5 64.5 Z" fill="#fff" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/></g>`;
  const pala = (art) => plate('p', [[0, '#fff3b0'], [0.55, '#ffcf4a'], [1, '#ec9a16']], rays(12, '#fff', 0.45)) + `<g transform="translate(3 0) scale(.95)">${art}</g>`;

  // Farina: un mucchietto che copre l'ingrediente e lo lascia intravedere, più fitto in basso.
  const flour = (px) => {
    const [c, g] = canvas(100, 100, px / 100), n = noise(91), m = noise(17), r = dice(44);
    pixels(c, (x, y) => {
      const u = x / px, v = y / px, d = Math.max(Math.abs(u - 0.5) * 2, Math.abs(v - 0.5) * 2 * 0.98), round = Math.hypot(Math.max(0, Math.abs(u - 0.5) * 2 - 0.55), Math.max(0, Math.abs(v - 0.5) * 2 - 0.55)) / 0.45;
      const e = Math.max(d, round) + (fbm(n, u * 7, v * 7) - 0.5) * 0.34, inside = 1 - step(0.8, 0.9, e), h = (a, b) => fbm(m, a * 6 + 3, b * 6 + 3, 4), slope = (h(u, v) - h(u - 0.03, v - 0.04)) * 7;
      const dens = clamp(0.4 + 0.5 * step(0.3, 0.95, v) + (fbm(m, u * 4 + 9, v * 4 + 2) - 0.5) * 0.9, 0.22, 0.93), k = clamp(0.5 - slope);
      return [255 - 30 * k, 254 - 38 * k, 251 - 52 * k, 255 * inside * dens];
    });
    for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = 34 + r() * 14; g.fillStyle = `rgba(255,253,248,${0.7 + r() * 0.3})`; g.beginPath(); g.arc(50 + Math.cos(a) * d, 50 + Math.sin(a) * d, 0.8 + r() * 1.9, 0, 7); g.fill(); }
    return c;
  };

  // Scoppio da fumetto quando una fila sparisce: raggi e briciole attorno al vuoto.
  const pop = () => Array.from({ length: 10 }, (_, i) => { const a = i * 36 + (i % 2 ? 5 : -3), long = i % 2; return long
    ? `<path transform="rotate(${a} 50 50)" d="M50 4 Q58.5 18 50 34 Q41.5 18 50 4 Z" fill="#fff8e0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
    : `<circle transform="rotate(${a} 50 50)" cx="50" cy="19" r="5.6" fill="#ffc53a" stroke="${INK}" stroke-width="3"/>`; }).join('');
  const steam = () => `<defs><filter id="b" x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation="2.6"/></filter></defs><g filter="url(#b)" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="8"><path d="M28 92 C16 74 40 62 28 42 C22 32 28 20 32 12" opacity=".62"/><path d="M52 92 C40 70 64 58 52 36 C46 24 52 14 56 6" opacity=".8"/><path d="M75 92 C64 76 86 64 75 46 C69 36 75 26 78 18" opacity=".62"/></g>`;
  window.Pieces = { forno, pala, flour, pop, steam };
})();
