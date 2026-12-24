// Regole pure del gioco: niente React, niente animazioni, niente suoni.
// Lavorano su una griglia N×N di celle { t, sp, hp, lock } (o null se vuota),
// quindi si possono provare con `npm test` e usare in scripts/sim.mjs.
import { N, BOMB, DOUGH, COAL, T } from './data.js';

export const keyOf = (r, c) => r * N + c;
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// Un ingrediente vero (non impasto crudo, non carbone, non Pala).
export const isIng = (x) => !!x && x.t < COAL;
// Ostacoli che si tolgono colpendoli o facendo file lì accanto: impasto crudo e carbone.
const isBlock = (x) => !!x && (x.t === DOUGH || x.t === COAL);
// Il giocatore può spostarla? Impasto crudo, carbone e ingredienti infarinati no.
export const canMove = (x) => !!x && !isBlock(x) && !x.lock;

export function tAt(grid, r, c) {
  const x = grid[r] && grid[r][c];
  return isIng(x) ? x.t : -1;
}

// Tutte le file da 3 o più, orizzontali (h: true) e verticali.
export function findMatches(grid) {
  const g = [];
  for (let r = 0; r < N; r++) {
    let c = 0;
    while (c < N) {
      const t = tAt(grid, r, c); let e = c + 1;
      while (e < N && tAt(grid, r, e) === t) e++;
      if (t >= 0 && e - c >= 3) { const cells = []; for (let x = c; x < e; x++) cells.push([r, x]); g.push({ h: true, t, cells }); }
      c = e;
    }
  }
  for (let c = 0; c < N; c++) {
    let r = 0;
    while (r < N) {
      const t = tAt(grid, r, c); let e = r + 1;
      while (e < N && tAt(grid, e, c) === t) e++;
      if (t >= 0 && e - r >= 3) { const cells = []; for (let y = r; y < e; y++) cells.push([y, c]); g.push({ h: false, t, cells }); }
      r = e;
    }
  }
  return g;
}

export function swapCells(grid, r1, c1, r2, c2) {
  const a = grid[r1][c1]; grid[r1][c1] = grid[r2][c2]; grid[r2][c2] = a;
}

// Scambiare queste due celle vicine ha effetto? Sì se una è una Pala, se sono due speciali o se nasce una fila.
export function isMove(grid, r1, c1, r2, c2) {
  const a = grid[r1] && grid[r1][c1], b = grid[r2] && grid[r2][c2];
  if (!canMove(a) || !canMove(b)) return false;
  if (a.sp === 'bomb' || b.sp === 'bomb' || (a.sp && b.sp)) return true;
  swapCells(grid, r1, c1, r2, c2);
  const ok = findMatches(grid).length > 0;
  swapCells(grid, r1, c1, r2, c2);
  return ok;
}

// Tutte le coppie di celle adiacenti che si possono scambiare con effetto.
export function findMoves(grid, onlyFirst = false) {
  const out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const a = grid[r][c];
    if (!canMove(a)) continue;
    const bomb = a.sp === 'bomb';
    for (const [dr, dc] of bomb ? DIRS : [[0, 1], [1, 0]]) {
      const r2 = r + dr, c2 = c + dc, b = grid[r2] && grid[r2][c2];
      if (!b || (!bomb && b.sp === 'bomb')) continue; // la Pala è già contata dalla sua cella
      if (!isMove(grid, r, c, r2, c2)) continue;
      out.push([[r, c], [r2, c2]]);
      if (onlyFirst) return out;
    }
  }
  return out;
}

// Una mossa valida qualsiasi, o null.
export function findMove(grid) { return findMoves(grid, true)[0] || null; }

// Quanto serve all'ordine una mossa, guardando solo il primo effetto (quello che si capisce a occhio, senza le cadute):
// un punto per ingrediente richiesto, due per carbone tolto, impasto da cuocere colpito, bollino preso
// e per ogni Forno o Pala che il cliente vuole vedere. Zero = mossa valida ma inutile.
export function moveValue(grid, [[r1, c1], [r2, c2]], lvl, got = {}, made = {}) {
  const g = grid.map((row) => row.map((x) => x && plainCell(x)));
  const left = (t) => (lvl.need[t] || 0) - (got[t] || 0);
  const a = g[r1][c1], b = g[r2][c2];
  swapCells(g, r1, c1, r2, c2);
  const combo = comboClear(g, a, b, () => 0);
  const groups = combo ? [] : findMatches(g);
  const clear = new Set(combo ? combo.keys : groups.flatMap((m) => m.cells.map(([r, c]) => keyOf(r, c))));
  const create = combo ? new Map() : planSpecials(groups, (r, c) => g[r][c] === a || g[r][c] === b);
  const res = clearStep(g, clear, create, (t) => left(t) > 0);
  const took = {};
  let v = 0;
  for (const x of [...res.removed.map((k) => k.x), ...res.created]) if (x.bell) v += 2;
  for (const { x } of res.removed) {
    if (x.t === COAL || (x.t === DOUGH && lvl.cook)) v += 2;
    if (!isIng(x)) continue;
    took[x.t] = (took[x.t] || 0) + 1;
    if (took[x.t] <= left(x.t)) v++;
  }
  if (lvl.cook) v += 2 * res.damaged.length;
  if (lvl.make) for (const k of ['fire', 'pala']) {
    const n = res.created.filter((x) => (x.sp === 'bomb') === (k === 'pala')).length;
    v += 2 * Math.max(0, Math.min(n, (lvl.make[k] || 0) - (made[k] || 0)));
  }
  return v;
}

// Mossa da suggerire: una a caso tra quelle che servono all'ordine (se nessuna serve, una valida qualsiasi).
// `best`: la più utile di tutte, per la mano che guida la prima partita. null se non ci sono mosse.
export function usefulMove(grid, lvl, got, made, { best = false, rnd = Math.random } = {}) {
  const moves = findMoves(grid).map((m) => ({ m, v: moveValue(grid, m, lvl, got, made) }));
  if (!moves.length) return null;
  if (best) return moves.reduce((a, b) => (b.v > a.v ? b : a)).m;
  const good = moves.filter((x) => x.v > 0), list = good.length ? good : moves;
  return list[Math.floor(rnd() * list.length)].m;
}

// Quali tessere speciali nascono da questi gruppi: Map cella -> 'row' | 'col' | 'bomb'.
// 4 in fila = Forno (riga o colonna), 5 in fila o incrocio a L/T = Pala.
// `isSwapped(r, c)` dice se la cella è una delle due appena scambiate: la speciale nasce lì.
export function planSpecials(groups, isSwapped = () => false) {
  const create = new Map(), inH = new Set(), inV = new Set();
  for (const g of groups) for (const [r, c] of g.cells) (g.h ? inH : inV).add(keyOf(r, c));
  for (const k of inH) if (inV.has(k)) create.set(k, 'bomb');
  for (const g of groups) {
    if (g.cells.length < 4 || g.cells.some(([r, c]) => create.has(keyOf(r, c)))) continue;
    const pos = g.cells.find(([r, c]) => isSwapped(r, c)) || g.cells[g.cells.length >> 1];
    create.set(keyOf(pos[0], pos[1]), g.cells.length >= 5 ? 'bomb' : g.h ? 'row' : 'col');
  }
  return create;
}

export function posOf(grid, x) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c] === x) return [r, c];
  return null;
}

/**
 * Scambio tra tessere speciali (a e b sono già al nuovo posto). Dice quali celle svuotare:
 *   Forno + Forno           -> 'cross': una riga e una colonna insieme
 *   Pala + ingrediente      -> 'type':  tutti gli ingredienti di quel tipo
 *   Pala + Forno            -> 'fire':  tutti quelli di quel tipo diventano Forni e scattano
 *   Pala + Pala             -> 'all':   tutta la scacchiera
 * Restituisce null se è uno scambio normale, da giudicare con findMatches().
 */
export function comboClear(grid, a, b, rnd = Math.random) {
  if (a.sp !== 'bomb' && b.sp !== 'bomb') {
    if (!a.sp || !b.sp) return null;
    a.sp = 'row'; b.sp = 'col';
    return { kind: 'cross', keys: [keyOf(...posOf(grid, a)), keyOf(...posOf(grid, b))] };
  }
  const bomb = a.sp === 'bomb' ? a : b, other = bomb === a ? b : a;
  let keys, kind;
  if (other.sp === 'bomb') {
    kind = 'all'; keys = [];
    for (let i = 0; i < N * N; i++) keys.push(i);
    other.sp = null;
  } else {
    kind = other.sp ? 'fire' : 'type';
    keys = ofType(grid, other.t);
    if (other.sp) for (const k of keys) { const x = grid[Math.floor(k / N)][k % N]; if (!x.sp) x.sp = rnd() < 0.5 ? 'row' : 'col'; }
  }
  bomb.sp = null;
  keys.push(keyOf(...posOf(grid, bomb)));
  return { kind, keys };
}

export function ofType(grid, t) {
  const out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c] && grid[r][c].t === t) out.push(keyOf(r, c));
  return out;
}

// L'ingrediente più presente; quelli che servono ancora (`wanted`) hanno la precedenza.
export function commonType(grid, wanted = () => false) {
  const cnt = {};
  for (const row of grid) for (const x of row) if (isIng(x)) cnt[x.t] = (cnt[x.t] || 0) + 1;
  let best = -1, bc = -1;
  for (const k in cnt) {
    const w = cnt[k] + (wanted(+k) ? 100 : 0);
    if (w > bc) { bc = w; best = +k; }
  }
  return best;
}

/**
 * Toglie dalla griglia le celle di `clear` (Set di chiavi), con tutto quello che ne segue:
 * - le speciali colpite scattano a catena (riga, colonna, Pala);
 * - le celle in `create` non spariscono ma diventano speciali;
 * - impasto crudo e carbone vicini a una fila (o colpiti da una speciale) perdono un colpo, a zero spariscono.
 * Modifica `grid` e `clear`. Restituisce cosa è successo, per animazioni e punteggio.
 */
export function clearStep(grid, clear, create = new Map(), wanted = () => false) {
  const matched = [...clear];
  const beams = [];
  let fired = false;
  const queue = [...clear], seen = new Set();
  while (queue.length) {
    const k = queue.pop();
    if (seen.has(k)) continue;
    seen.add(k);
    const r = Math.floor(k / N), c = k % N, x = grid[r][c];
    if (!x || !x.sp || create.has(k)) continue;
    fired = true;
    let extra = [];
    if (x.sp === 'row') { for (let i = 0; i < N; i++) extra.push(keyOf(r, i)); beams.push({ h: true, i: r }); }
    else if (x.sp === 'col') { for (let i = 0; i < N; i++) extra.push(keyOf(i, c)); beams.push({ h: false, i: c }); }
    else if (x.sp === 'bomb') extra = ofType(grid, commonType(grid, wanted));
    for (const e of extra) if (!clear.has(e)) { clear.add(e); queue.push(e); }
  }

  const created = [];
  for (const [k, sp] of create) {
    const x = grid[Math.floor(k / N)][k % N];
    if (!x) continue;
    x.sp = sp; x.lock = false;
    if (sp === 'bomb') x.t = BOMB;
    created.push(x);
  }

  // impasto crudo e carbone: colpiti direttamente, oppure accanto a una fila
  const hits = new Set();
  for (const k of clear) { const x = grid[Math.floor(k / N)][k % N]; if (isBlock(x)) hits.add(k); }
  for (const k of matched) {
    const r = Math.floor(k / N), c = k % N;
    if (!grid[r][c] || isBlock(grid[r][c])) continue;
    for (const [dr, dc] of DIRS) {
      const y = grid[r + dr] && grid[r + dr][c + dc];
      if (isBlock(y)) hits.add(keyOf(r + dr, c + dc));
    }
  }

  const removed = [], damaged = [];
  for (const k of clear) {
    if (create.has(k)) continue;
    const r = Math.floor(k / N), c = k % N, x = grid[r][c];
    if (!x || isBlock(x)) continue;
    removed.push({ x, r, c });
    grid[r][c] = null;
  }
  for (const k of hits) {
    const r = Math.floor(k / N), c = k % N, x = grid[r][c];
    x.hp--;
    if (x.hp <= 0) { removed.push({ x, r, c }); grid[r][c] = null; } else damaged.push(x);
  }
  return { beams, fired, created, removed, damaged };
}

// Fa cadere le celle nei buchi. Restituisce chi si è mosso e quali celle in alto restano da riempire
// (`from` = riga di partenza fuori dallo schermo, per l'animazione di caduta).
export function collapse(grid) {
  const moved = [], holes = [];
  for (let c = 0; c < N; c++) {
    let w = N - 1;
    for (let r = N - 1; r >= 0; r--) {
      const x = grid[r][c];
      if (!x) continue;
      if (w !== r) { grid[w][c] = x; grid[r][c] = null; moved.push({ x, r: w, c }); }
      w--;
    }
    for (let r = w; r >= 0; r--) holes.push({ r, c, from: r - (w + 1) });
  }
  return { moved, holes };
}

// Scacchiera iniziale: nessuna fila già fatta, almeno una mossa possibile, più gli ostacoli del livello
// (`dough` panetti di impasto crudo, `coal` pezzi di carbone, `flour` ingredienti infarinati).
export function newBoard(lvl, rnd = Math.random) {
  const pick = () => lvl.types[Math.floor(rnd() * lvl.types.length)];
  for (;;) {
    const g = [];
    for (let r = 0; r < N; r++) {
      g.push([]);
      for (let c = 0; c < N; c++) {
        let t;
        do { t = pick(); } while (
          (c >= 2 && g[r][c - 1].t === t && g[r][c - 2].t === t) ||
          (r >= 2 && g[r - 1][c].t === t && g[r - 2][c].t === t)
        );
        g[r].push({ t, sp: null, hp: 0, lock: false });
      }
    }
    const cells = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cells.push([r, c]);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const s = cells[i]; cells[i] = cells[j]; cells[j] = s; }
    let dough = lvl.dough || 0, coal = lvl.coal || 0, flour = lvl.flour || 0;
    for (const [r, c] of cells) {
      if (dough > 0 && r >= 3) { g[r][c].t = DOUGH; g[r][c].hp = 2; dough--; }
      else if (coal > 0 && r >= 2) { g[r][c].t = COAL; g[r][c].hp = 1; coal--; }
      else if (flour > 0) { g[r][c].lock = true; flour--; }
    }
    if (findMove(g)) return g;
  }
}

// Il carbone brucia un ingrediente normale lì accanto (a caso), che diventa carbone. Restituisce la cella, o null.
export function spreadCoal(grid, rnd = Math.random) {
  const options = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (!grid[r][c] || grid[r][c].t !== COAL) continue;
    for (const [dr, dc] of DIRS) {
      const y = grid[r + dr] && grid[r + dr][c + dc];
      if (isIng(y) && !y.sp && !y.lock && !y.bell) options.push(y); // il campanello non brucia
    }
  }
  if (!options.length) return null;
  const x = options[Math.floor(rnd() * options.length)];
  x.t = COAL; x.hp = 1;
  return x;
}

export const countOf = (grid, t) => grid.reduce((n, row) => n + row.filter((x) => x && x.t === t).length, 0);

// Speciali appena create da file (non da scambi): quanti Forni e quante Pale.
export function countMade(made, created) {
  for (const x of created) { const k = x.sp === 'bomb' ? 'pala' : 'fire'; made[k] = (made[k] || 0) + 1; }
  return made;
}

// Obiettivi dell'ordine: ingredienti, impasto da cuocere, Forni e Pale da accendere.
// Ognuno ha `icon` (nome o numero per <Icon>), `need` e `left` (quanti ne mancano).
export function goalsOf(lvl, got, made, grid) {
  const out = Object.keys(lvl.need).map((k) => ({
    id: 'i' + k, icon: +k, name: T[k].n, need: lvl.need[k], left: Math.max(0, lvl.need[k] - (got[k] || 0)),
  }));
  if (lvl.cook) out.push({ id: 'cook', icon: 'dough', name: 'Impasto da cuocere', need: lvl.dough || 0, left: countOf(grid, DOUGH) });
  if (lvl.make && lvl.make.fire) out.push({ id: 'fire', icon: 'fire', name: 'Forni da accendere', need: lvl.make.fire, left: Math.max(0, lvl.make.fire - (made.fire || 0)) });
  if (lvl.make && lvl.make.pala) out.push({ id: 'pala', icon: 'pala', name: 'Pale da preparare', need: lvl.make.pala, left: Math.max(0, lvl.make.pala - (made.pala || 0)) });
  return out;
}

export const goalsDone = (goals) => goals.every((g) => !g.left);

// Rimescola gli ingredienti normali finché c'è una mossa e nessuna fila già fatta.
export function reshuffle(grid, pick) {
  for (let i = 0; i < 100; i++) {
    for (const row of grid) for (const x of row) if (isIng(x) && !x.sp) x.t = pick();
    if (!findMatches(grid).length && findMove(grid)) return true;
  }
  return false;
}

export function starsFor(moves, startMoves) {
  const r = moves / startMoves;
  return r >= 0.45 ? 3 : r >= 0.15 ? 2 : 1;
}

// Una griglia salvata è utilizzabile?
export function validGrid(grid) {
  if (!Array.isArray(grid) || grid.length !== N) return false;
  for (const row of grid) {
    if (!Array.isArray(row) || row.length !== N) return false;
    for (const x of row) {
      if (!x || !Number.isInteger(x.t)) return false;
      if (!(x.t >= 0 && x.t < T.length) && x.t !== DOUGH && x.t !== COAL && x.t !== BOMB) return false;
      if (x.t === COAL && x.hp !== 1) return false;
      if (x.sp != null && !['row', 'col', 'bomb'].includes(x.sp)) return false;
      if (x.t === DOUGH && !(x.hp >= 1 && x.hp <= 2)) return false;
      if ((x.t === BOMB) !== (x.sp === 'bomb')) return false;
      if (x.bell != null && x.bell !== true) return false; // su una cella non ingrediente si ignora (vedi plainCell)
    }
  }
  return true;
}

// `bell` (campanello) c'è solo quando è vero e solo sugli ingredienti, così le celle normali restano come prima.
export const plainCell = (x) => ({ t: x.t, sp: x.sp || null, hp: x.hp || 0, lock: !!x.lock, ...(x.bell && isIng(x) ? { bell: true } : {}) });

// Campanello: mette `bell` su un ingrediente normale a caso (non speciale, non infarinato). Restituisce la cella, o null.
export const countBells = (grid) => grid.reduce((n, row) => n + row.filter((x) => x && x.bell).length, 0);
export function placeBell(grid, rnd = Math.random) {
  const options = [];
  for (const row of grid) for (const x of row) if (isIng(x) && !x.sp && !x.lock && !x.bell) options.push(x);
  if (!options.length) return null;
  const x = options[Math.floor(rnd() * options.length)];
  x.bell = true;
  return x;
}
