// Dove stanno gli ingredienti sulla pizza disegnata: uguale ogni volta per lo stesso ordine.
// Niente React, così lo usano sia la partita sia il ricettario.

// Posizioni degli ingredienti sulla pizza, in coordinate relative al raggio (0 = centro, 1 = bordo).
// spots[k][i] = [x, y, rotazione in gradi, forma]. L'i-esimo pezzo di k appare quando ne hai raccolti i+1.
export function pizzaSpots(lvl, idx) {
  let seed = idx * 97 + 13;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // "Best candidate": tra alcuni punti a caso sceglie quello più lontano da quelli già messi,
  // così gli ingredienti si distribuiscono in modo uniforme invece di ammucchiarsi.
  // Conta anche la distanza dai pezzi dello stesso tipo (pesata di meno), così ogni ingrediente
  // copre tutta la pizza invece di finire tutto da una parte. Il bordo conta come un vicino,
  // per non schiacciarli contro il cornicione.
  const spread = (types, maxR) => {
    const pts = [];
    for (const k of types) {
      let best = null, bestScore = -1;
      for (let j = 0; j < 24; j++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * maxR;
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        let score = (maxR - d) + 0.07;
        for (const p of pts) {
          const dist = Math.hypot(p[0] - x, p[1] - y);
          score = Math.min(score, p[2] === k ? dist * 0.6 : dist);
        }
        if (score > bestScore) { bestScore = score; best = [x, y, k]; }
      }
      pts.push(best);
    }
    return pts;
  };

  const spots = {};
  const need = lvl.need;

  // Ingredienti (non pomodoro né mozzarella), con i tipi alternati nell'ordine in cui compaiono.
  const slots = [];
  for (const k in need) {
    if (+k === 0 || +k === 1) continue;
    spots[k] = [];
    for (let i = 0; i < need[k]; i++) slots.push({ k, i, p: (i + 0.5) / need[k] });
  }
  slots.sort((a, b) => a.p - b.p);
  spread(slots.map((sl) => sl.k), 0.74).forEach(([x, y], j) => {
    spots[slots[j].k][slots[j].i] = [x, y, (rnd() - 0.5) * 50, 0];
  });

  // Mozzarella: posizioni a parte, sotto gli altri ingredienti.
  if (need[1]) {
    spots[1] = spread(Array(need[1]).fill(1), 0.7).map(([x, y]) => [x, y, rnd() * 360, Math.floor(rnd() * 1e6)]);
  }
  return spots;
}
