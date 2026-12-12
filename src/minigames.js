// Mini giochi, solo regole (si provano con `npm test`). La grafica sta in MiniGame.js.
//   oven     "Sforna al punto giusto": una lancetta va avanti e indietro sul termometro del forno,
//            si tocca quando è nella zona "cotta". 5 pizze, sempre più veloci e con la zona più stretta.
//   memo     "Ricorda la comanda": il cliente dice per un attimo gli ingredienti che vuole,
//            poi bisogna sceglierli a memoria tra 8. 4 comande, da 3 a 6 ingredienti.
//   catch    "Prendi al volo": cadono ingredienti, si sposta la pizza per prendere quelli della comanda
//            ed evitare carbone e intrusi. 20 secondi, sempre più fitti.
//   spin     "Fai girare la pizza": l'impasto vola in aria e va ripreso toccando quando torna sul pugno.
//            8 lanci, sempre più rapidi.
// Non si scelgono dalla mappa: partono come bonus ogni MINI_EVERY ordini serviti per la prima volta
// (a turno, nell'ordine di KINDS), e durante la partita il campanello ne fa partire un giro veloce (vedi QUICK).
import { T } from './data.js';

// Mini giochi spenti: niente bonus a fine ordine, e il campanello dà subito BELL_MOVES mosse.
// Il codice resta: con MINI_ON = true tornano bonus e giro veloce del campanello.
export const MINI_ON = false;
export const MINI_EVERY = 5;
export const MINI_UNLOCK = 5; // il campanello compare dopo il quinto ordine

export const MINIS = {
  oven: { name: 'Sforna al punto giusto', icon: 'fire', max: 10, stars: [3, 6, 9] },
  memo: { name: 'Ricorda la comanda', icon: 'orders', max: 18, stars: [8, 13, 17] },
  catch: { name: 'Prendi al volo', icon: 'hand', max: 40, stars: [8, 14, 19], open: true }, // `open`: nessun massimo da mostrare
  spin: { name: 'Fai girare la pizza', icon: 'pizza', max: 16, stars: [6, 10, 14] },
};
export const KINDS = Object.keys(MINIS);

// Stelle (0-3) per i punti fatti.
export const miniStars = (kind, points) => MINIS[kind].stars.filter((s) => points >= s).length;

// Ordine `idx` appena servito: se è la prima volta e chiude un gruppo di MINI_EVERY, tocca un mini gioco bonus.
// I bonus vanno a turno: forno, comanda, prendi al volo, fai girare, e poi da capo.
export function bonusMini(idx, unlockedBefore, on = MINI_ON) {
  if (!on || idx < unlockedBefore || (idx + 1) % MINI_EVERY) return null;
  return KINDS[((idx + 1) / MINI_EVERY - 1) % KINDS.length];
}

// ---------- campanello, durante la partita ----------
// Ogni tanto un ingrediente ha un campanello: mettendolo in fila parte un giro veloce di un mini gioco,
// che vale fino a 2 mosse in più. Compare dopo almeno BELL_EVERY mosse, al massimo BELL_MAX volte per ordine,
// e solo per chi ha già visto i mini giochi (dopo MINI_UNLOCK ordini).
export const BELL_EVERY = 5;
export const BELL_MAX = 2;
export const BELL_MOVES = 2; // mosse in più del campanello quando i mini giochi sono spenti

// Giro veloce di ogni gioco: da che livello parte (`level`), quanti giri (`total`, per prendi al volo i ms)
// e quanti punti servono per 1 e per 2 mosse in più (`moves`).
export const QUICK = {
  oven: { level: 1, total: 1, moves: [1, 2] },     // una pizza: buona 1, perfetta 2
  memo: { level: 0, total: 1, moves: [2, 3] },     // 3 ingredienti: 2 giusti 1 mossa, tutti 2
  catch: { level: 0, total: 8000, moves: [4, 6] }, // 8 secondi
  spin: { level: 2, total: 1, moves: [1, 2] },     // un lancio
};

export function quickMoves(kind, points) {
  const [one, two] = QUICK[kind].moves;
  return points >= two ? 2 : points >= one ? 1 : 0;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const INGS = T.map((_, i) => i);

// ---------- Sforna al punto giusto ----------
export const OVEN_ROUNDS = 5;
// La lancetta va da 0 (cruda) a 1 (bruciata) in `sweep` ms, poi torna indietro.
// La zona buona è larga `width` attorno a `center`; il terzo centrale è "perfetta".
export function ovenRound(i, rnd = Math.random) {
  const width = 0.24 - i * 0.03;
  return { sweep: 1300 - i * 170, width, center: 0.5 + rnd() * 0.25 };
}

// Dove si è fermata la lancetta: 2 punti se perfetta, 1 se buona, 0 se cruda o bruciata.
export function ovenJudge(round, pos) {
  const d = Math.abs(pos - round.center);
  if (d <= round.width / 6) return { verdict: 'perfetta', points: 2 };
  if (d <= round.width / 2) return { verdict: 'buona', points: 1 };
  return { verdict: pos < round.center ? 'cruda' : 'bruciata', points: 0 };
}

// ---------- Ricorda la comanda ----------
export const MEMO_ROUNDS = 4;
// Comanda `i`: `want` sono gli ingredienti da ricordare (3, 4, 5, 6), `options` gli 8 tra cui scegliere,
// `show` per quanti ms restano visibili.
export function memoRound(i, rnd = Math.random) {
  const k = 3 + i;
  const pool = shuffle(INGS, rnd);
  const want = pool.slice(0, k);
  return { want, options: shuffle(pool.slice(0, 8), rnd), show: 1500 + 500 * k };
}

// Un punto per ogni ingrediente giusto. `missed` sono quelli che volevi e non hai scelto.
export function memoJudge(round, picked) {
  const right = picked.filter((t) => round.want.includes(t));
  return {
    points: right.length,
    right, wrong: picked.filter((t) => !round.want.includes(t)),
    missed: round.want.filter((t) => !picked.includes(t)),
  };
}

// ---------- Prendi al volo ----------
// Tutto in frazioni dello spazio di gioco: x da 0 a 1, y da 0 (in alto) a 1 (in basso).
// La pizza sta in basso (CATCH_Y) e prende quello che le cade a meno di CATCH_REACH dal centro.
export const CATCH_MS = 20000;
export const CATCH_Y = 0.86;
export const CATCH_REACH = 0.13;

// Cosa si vuole (3 ingredienti) e cosa no (un intruso, oltre al carbone).
export function catchSetup(rnd = Math.random) {
  const pool = shuffle(INGS, rnd);
  return { want: pool.slice(0, 3), bad: ['coal', pool[3]] };
}

export const catchStart = (setup, total = CATCH_MS) => ({ ...setup, total, t: 0, next: 300, id: 0, items: [], score: 0, caught: 0, oops: 0, events: [] });

// Avanza di `dt` ms con la pizza in `x`. Nascono ingredienti sempre più fitti e veloci;
// quelli presi danno +1 (giusti) o -1 (carbone e intrusi, mai sotto zero).
// `events` elenca cosa è successo in questo passo (per suoni e scritte).
export function catchStep(s, dt, x, rnd = Math.random) {
  const t = s.t + dt, k = clamp(t / CATCH_MS, 0, 1);
  const items = [], events = [];
  let { score, caught, oops, next, id } = s;
  for (const it of s.items) {
    const y = it.y + it.v * (dt / 1000);
    if (it.y < CATCH_Y && y >= CATCH_Y && Math.abs(it.x - x) <= CATCH_REACH) {
      if (it.good) { score++; caught++; events.push({ good: true, t: it.t }); } else { score = Math.max(0, score - 1); oops++; events.push({ good: false, t: it.t }); }
      continue;
    }
    if (y < 1.08) items.push({ ...it, y });
  }
  if (t >= next && t < s.total) {
    const good = rnd() < 0.68;
    const list = good ? s.want : s.bad;
    items.push({ id: ++id, x: 0.08 + rnd() * 0.84, y: -0.08, v: 0.38 + 0.3 * k + rnd() * 0.08, good, t: list[Math.floor(rnd() * list.length)] });
    next = t + 760 - 330 * k;
  }
  return { ...s, t, items, score, caught, oops, next, id, events };
}
export const catchOver = (s) => s.t >= s.total && !s.items.length;

// ---------- Fai girare la pizza ----------
export const SPIN_TOSSES = 8;
// Lancio `i`: l'impasto sale e torna sul pugno in `period` ms (`p` va da 0 a 1).
// Si riprende toccando quando manca poco all'arrivo: entro `window` è buona, entro un terzo è perfetta.
export const spinToss = (i) => ({ period: 1500 - i * 90, window: 0.16 - i * 0.008 });

export function spinJudge(toss, p) {
  const left = 1 - p;
  if (left < 0) return { verdict: 'caduta', points: 0 };
  if (left <= toss.window / 3) return { verdict: 'perfetta', points: 2 };
  if (left <= toss.window) return { verdict: 'presa', points: 1 };
  return { verdict: 'troppo presto', points: 0 };
}
