// Simulatore per tarare la difficoltà: gioca ogni ordine tante volte con le stesse regole dell'app
// e dice quante volte si vince. Uso: node scripts/sim.mjs [partite per ordine]
//   "a caso"  = sceglie una mossa valida qualsiasi (un giocatore distratto)
//   "attento" = sceglie la mossa che raccoglie più ingredienti richiesti (guarda una mossa avanti)
// Dal 6° ordine conta anche il bollino "+2" (campanello), come nell'app: le sue mosse non valgono stelle.
import { pathToFileURL } from 'node:url';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS, COAL, DOUGH, COAL_TURNS } from '../src/data.js';
import { BELL_EVERY, BELL_MAX, BELL_MOVES, MINI_UNLOCK } from '../src/minigames.js';
import {
  keyOf, findMatches, findMoves, findMove, swapCells, planSpecials, clearStep, collapse,
  newBoard, reshuffle, comboClear, starsFor, plainCell, goalsOf, goalsDone, spreadCoal, countMade, countOf, countBells, placeBell, isIng,
  cupsHigh, serveCups,
} from '../src/rules.js';

const games = +process.argv[2] || 300;
let seed = 12345;
export const reseed = (n) => { seed = n; };
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// Esegue una mossa su `grid` aggiornando `got` e `st` ({ made, burn }), come fa l'app.
// Restituisce quanto è stata utile: ingredienti richiesti, ostacoli tolti, caffè scesi, speciali richieste.
function play(grid, lvl, got, st, [[r1, c1], [r2, c2]]) {
  const pick = () => lvl.types[Math.floor(rnd() * lvl.types.length)];
  const wanted = (t) => !!lvl.need[t] && (got[t] || 0) < lvl.need[t];
  const high = cupsHigh(grid);
  let useful = 0;
  const refill = () => { for (const h of collapse(grid).holes) grid[h.r][h.c] = { t: pick(), sp: null, hp: 0, lock: false }; };
  const step = (clear, create) => {
    const res = clearStep(grid, clear, create, wanted);
    if (res.cat) useful += 2;
    for (const x of res.created) if (lvl.make && lvl.make[x.sp]) useful += 2;
    countMade(st.made, res.created);
    if (lvl.cook) useful += 2 * res.damaged.length; // un colpo all'impasto è già mezzo lavoro
    for (const { x } of res.removed) {
      if (x.bell) { st.bell = true; useful += 2; }
      if (x.t === COAL) { st.hit = true; useful += 2; }
      if (x.t === DOUGH && lvl.cook) useful += 2;
      if (!isIng(x)) continue;
      if (wanted(x.t)) useful++;
      got[x.t] = (got[x.t] || 0) + 1;
    }
    do refill(); while (serveCups(grid).length);
  };
  const a = grid[r1][c1], b = grid[r2][c2];
  swapCells(grid, r1, c1, r2, c2);
  let swapped = [a, b];
  const combo = comboClear(grid, a, b, wanted);
  if (combo) { step(new Set(combo.keys), new Map()); swapped = null; }
  else if (!findMatches(grid).length) while (serveCups(grid).length) refill(); // un caffè portato giù a mano
  for (;;) {
    const groups = findMatches(grid);
    if (!groups.length) break;
    const clear = new Set();
    for (const g of groups) for (const [r, c] of g.cells) clear.add(keyOf(r, c));
    const sw = swapped;
    step(clear, planSpecials(groups, (r, c) => !!sw && sw.includes(grid[r][c])));
    swapped = null;
  }
  useful += 2 * (high - cupsHigh(grid)); // un caffè fa poche caselle in tutto: ognuna vale più di un ingrediente
  if (!done(lvl, got, st, grid)) {
    if (st.hit || !countOf(grid, COAL)) st.burn = 0;
    else if (++st.burn >= COAL_TURNS) { st.burn = 0; spreadCoal(grid, rnd); }
  }
  st.hit = false;
  if (!findMove(grid)) reshuffle(grid, pick);
  return useful;
}

const done = (lvl, got, st, grid) => goalsDone(goalsOf(lvl, got, st.made, grid));
const copy = (st) => ({ made: { ...st.made }, burn: st.burn, hit: false, bell: false });

// `onEnd` (facoltativo) riceve gli obiettivi a fine partita, per capire cosa manca quando si perde, e con quante mosse di
// partenza sarebbe bastato: dando all'ordine mosse in abbondanza, si legge quante servono per ogni percentuale di vittorie.
// `idx` è la posizione dell'ordine: dal MINI_UNLOCK-esimo in poi compaiono i bollini "+2".
export function game(lvl, smart, onEnd, idx = 0) {
  const grid = newBoard(lvl, rnd), got = {}, st = { made: {}, burn: 0, hit: false, bell: false };
  let moves = lvl.moves, extra = 0, bells = 0, since = 0, least = 0;
  while (moves > 0 && !done(lvl, got, st, grid)) {
    const options = findMoves(grid);
    if (!options.length) break;
    let move = options[Math.floor(rnd() * options.length)];
    if (smart) {
      let best = -1;
      const keep = seed;
      for (const m of options) {
        seed = keep; // stessa "fortuna" per ogni prova, poi si rigioca davvero
        const u = play(grid.map((row) => row.map(plainCell)), lvl, { ...got }, copy(st), m);
        if (u > best) { best = u; move = m; }
      }
      seed = keep;
    }
    play(grid, lvl, got, st, move);
    moves--;
    least = Math.max(least, lvl.moves - moves);
    if (st.bell) { st.bell = false; if (!done(lvl, got, st, grid)) { moves += BELL_MOVES; extra += BELL_MOVES; } }
    else if (idx >= MINI_UNLOCK && bells < BELL_MAX && !countBells(grid) && ++since >= BELL_EVERY && rnd() >= 0.5 && placeBell(grid, rnd)) { bells++; since = 0; }
  }
  if (onEnd) onEnd(goalsOf(lvl, got, st.made, grid), least);
  return done(lvl, got, st, grid) ? starsFor(Math.max(0, moves - extra), lvl.moves) : 0;
}

// Una riga della tabella. Il seme dipende solo dall'ordine: il risultato è lo stesso comunque si divida il lavoro.
function row(i) {
  const lvl = LEVELS[i];
  seed = 12345 + i * 7919;
  const run = (smart) => { let w = 0, s = 0; for (let g = 0; g < games; g++) { const st = game(lvl, smart, null, i); if (st) { w++; s += st; } } return [w / games, w ? s / w : 0]; };
  const [lazy] = run(false), [smart, stars] = run(true);
  const pct = (x) => (Math.round(x * 100) + '%').padStart(5);
  return `${String(i + 1).padStart(2)} ${lvl.pizza.padEnd(22)} ${pct(lazy)}    ${pct(smart)}     ${stars.toFixed(1)}`;
}

if (!isMainThread && workerData === 'sim') parentPort.on('message', (i) => parentPort.postMessage([i, row(i)]));
else if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`${games} partite per ordine\n`);
  console.log('ordine'.padEnd(26) + 'a caso   attento   stelle medie (attento)');
  // Gli ordini si dividono tra i processori (due restano liberi) e si stampano in fila.
  const todo = LEVELS.map((_, i) => i), rows = [];
  let printed = 0;
  for (let n = Math.max(1, availableParallelism() - 2); n > 0; n--) {
    const worker = new Worker(new URL(import.meta.url), { workerData: 'sim', argv: process.argv.slice(2) });
    const feed = () => (todo.length ? worker.postMessage(todo.shift()) : worker.terminate());
    worker.on('message', ([i, text]) => { rows[i] = text; while (rows[printed]) console.log(rows[printed++]); feed(); });
    feed();
  }
}
