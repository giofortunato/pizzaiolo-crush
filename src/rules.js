// Regole pure del gioco: niente React, niente animazioni, niente suoni.
// Lavorano su una griglia N×N di celle { t, sp, hp, lock } (o null se vuota),
// quindi si possono provare con `npm test` e usare in scripts/sim.mjs.
import { N, PALA, BOMB, DOUGH, COAL, CUP, CAT, CAT_AT, CAT_NAPS, T } from './data.js';

export const keyOf = (r, c) => r * N + c;
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// Un ingrediente vero: un posto in T. Ostacoli, caffè, Pala e Bomba hanno numeri più alti.
export const isIng = (x) => !!x && x.t < T.length;
// Ostacoli che si tolgono colpendoli o facendo file lì accanto: impasto crudo e carbone.
const isBlock = (x) => !!x && (x.t === DOUGH || x.t === COAL);
// Pala e Bomba: oggetti che si usano scambiandoli con un vicino qualsiasi, senza bisogno di fare fila.
export const isTool = (x) => !!x && (x.t === PALA || x.t === BOMB);
// Quello che una fila o una speciale porta via: ingredienti, Pale e Bombe. Il caffè no: resta, e scende.
const canGo = (x) => isIng(x) || isTool(x);
// Il giocatore può spostarla? Impasto crudo, carbone, gatto e ingredienti col lucchetto no.
export const canMove = (x) => (canGo(x) || (!!x && x.t === CUP)) && !x.lock;
// Il gatto occupa quattro celle uguali, e sta fermo dov'è anche se sotto si libera il posto.
const isCat = (x) => !!x && x.t === CAT;
const underCat = (r, c) => r >= CAT_AT[0] && r < CAT_AT[0] + 2 && c >= CAT_AT[1] && c < CAT_AT[1] + 2;

export function tAt(grid, r, c) {
  const x = grid[r] && grid[r][c];
  return isIng(x) ? x.t : -1;
}

// Tutte le file da 3 o più, orizzontali (h: true) e verticali, e i quadrati di quattro (sq: true).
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
  for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
    const t = tAt(grid, r, c), cells = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]];
    if (t >= 0 && cells.every(([y, x]) => tAt(grid, y, x) === t)) g.push({ sq: true, t, cells });
  }
  return g;
}

export function swapCells(grid, r1, c1, r2, c2) {
  const a = grid[r1][c1]; grid[r1][c1] = grid[r2][c2]; grid[r2][c2] = a;
}

// Un caffè si può sempre passare alla casella sotto, anche senza fare fila: costa una mossa come le altre, ma così non resta
// mai incastrato (nelle ultime caselle le file sono poche: senza, in una partita su quattro servivano più di quaranta mosse).
export function isCarry(grid, r1, c1, r2, c2) {
  const [up, down] = r1 < r2 ? [grid[r1][c1], grid[r2][c2]] : [grid[r2][c2], grid[r1][c1]];
  return c1 === c2 && !!up && up.t === CUP && isIng(down) && canMove(down);
}

// Scambiare queste due celle vicine ha effetto? Sì se una è una Pala o una Bomba, se sono due speciali, se nasce una fila
// o se un caffè scende di una casella (`carry` = false: quest'ultimo non vale).
export function isMove(grid, r1, c1, r2, c2, carry = true) {
  const a = grid[r1] && grid[r1][c1], b = grid[r2] && grid[r2][c2];
  if (!canMove(a) || !canMove(b)) return false;
  if (isTool(a) || isTool(b) || (a.sp && b.sp) || (carry && isCarry(grid, r1, c1, r2, c2))) return true;
  swapCells(grid, r1, c1, r2, c2);
  const ok = findMatches(grid).length > 0;
  swapCells(grid, r1, c1, r2, c2);
  return ok;
}

// Tutte le coppie di celle adiacenti che si possono scambiare con effetto. `onlyFirst`: ne basta una, che non sia portare giù un caffè.
export function findMoves(grid, onlyFirst = false) {
  const out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const a = grid[r][c];
    if (!canMove(a)) continue;
    const tool = isTool(a);
    for (const [dr, dc] of tool ? DIRS : [[0, 1], [1, 0]]) {
      const r2 = r + dr, c2 = c + dc, b = grid[r2] && grid[r2][c2];
      if (!b || (!tool && isTool(b))) continue; // Pala e Bomba sono già contate dalla loro cella
      if (!isMove(grid, r, c, r2, c2, !onlyFirst)) continue;
      out.push([[r, c], [r2, c2]]);
      if (onlyFirst) return out;
    }
  }
  return out;
}

// Una mossa valida qualsiasi, o null: allora si rimescola. Un caffè da portare giù non conta, perché da solo non apre niente.
export function findMove(grid) { return findMoves(grid, true)[0] || null; }

// Quanto serve all'ordine una mossa, guardando solo il primo effetto (quello che si capisce a occhio, senza le cadute):
// un punto per ingrediente richiesto e per ogni casella di cui scende un caffè, due per carbone tolto, impasto da cuocere
// colpito, gatto disturbato, bollino preso e per ogni speciale che il cliente vuole vedere. Zero = mossa valida ma inutile.
export function moveValue(grid, [[r1, c1], [r2, c2]], lvl, got = {}, made = {}) {
  const g = grid.map((row) => row.map((x) => x && plainCell(x)));
  const left = (t) => (lvl.need[t] || 0) - (got[t] || 0);
  const a = g[r1][c1], b = g[r2][c2], high = cupsHigh(g);
  swapCells(g, r1, c1, r2, c2);
  const combo = comboClear(g, a, b, (t) => left(t) > 0);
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
  if (lvl.make) {
    const now = countMade({}, res.created);
    for (const k in lvl.make) v += 2 * Math.max(0, Math.min(now[k] || 0, lvl.make[k] - (made[k] || 0)));
  }
  if (res.cat) v += 2;
  if (high) { collapse(g); v += high - cupsHigh(g); }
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

// Quali tessere speciali nascono da questi gruppi: Map cella -> 'fire' | 'bomb' | 'pala'.
// 5 in fila o a L/T = Pala, 4 in fila = Forno, 4 a quadrato = Bomba. Prima le più forti:
// un gruppo con dentro una cella già diventata speciale non ne fa nascere un'altra.
// `isSwapped(r, c)` dice se la cella è una delle due appena scambiate: la speciale nasce lì.
export function planSpecials(groups, isSwapped = () => false) {
  const create = new Map(), inH = new Set(), inV = new Set();
  const lines = groups.filter((g) => !g.sq);
  for (const g of lines) for (const [r, c] of g.cells) (g.h ? inH : inV).add(keyOf(r, c));
  for (const k of inH) if (inV.has(k)) create.set(k, 'pala');
  const born = (g, sp) => {
    if (g.cells.some(([r, c]) => create.has(keyOf(r, c)))) return;
    const pos = g.cells.find(([r, c]) => isSwapped(r, c)) || g.cells[g.cells.length >> 1];
    create.set(keyOf(pos[0], pos[1]), sp);
  };
  for (const g of lines) if (g.cells.length >= 4) born(g, g.cells.length >= 5 ? 'pala' : 'fire');
  for (const g of groups) if (g.sq) born(g, 'bomb');
  return create;
}

export function posOf(grid, x) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c] === x) return [r, c];
  return null;
}

// Le celle colpite da una Bomba in (r, c) che arriva a `d` celle di distanza: un quadrato senza gli angoli.
export const BLAST = 2;
export function around(r, c, d = BLAST) {
  const out = [];
  for (let y = Math.max(0, r - d); y <= Math.min(N - 1, r + d); y++) for (let x = Math.max(0, c - d); x <= Math.min(N - 1, c + d); x++) {
    if ((y - r) ** 2 + (x - c) ** 2 <= d * d + 1) out.push(keyOf(y, x));
  }
  return out;
}

/**
 * Scambio che usa una speciale (a e b sono già al nuovo posto). Dice quali celle svuotare:
 *   Forno + Forno           -> 'double': scattano tutti e due
 *   Bomba + ingrediente     -> 'bomb':  scoppia tutto attorno a dove è arrivata
 *   Bomba + Bomba           -> 'boom':  uno scoppio solo, più grande
 *   Bomba + Forno           -> 'cross': tre righe e tre colonne
 *   Pala + ingrediente      -> 'type':  tutti gli ingredienti di quel tipo (con un caffè, quello che serve di più)
 *   Pala + Forno            -> 'fire':  tutti quelli di quel tipo diventano Forni e scattano
 *   Pala + Bomba            -> 'party': tutti quelli del tipo che serve di più (`wanted`) scoppiano come Bombe
 *   Pala + Pala             -> 'all':   tutta la scacchiera
 * Restituisce null se è uno scambio normale, da giudicare con findMatches().
 */
export function comboClear(grid, a, b, wanted = () => false) {
  const at = (x) => keyOf(...posOf(grid, x));
  if (a.sp !== 'pala' && b.sp !== 'pala') {
    if (!a.sp || !b.sp) return isTool(a) || isTool(b) ? { kind: 'bomb', keys: [at(isTool(a) ? a : b)] } : null;
    const keys = [at(a), at(b)];
    if (a.sp === 'fire' && b.sp === 'fire') return { kind: 'double', keys };
    // un colpo solo, dalla cella dove è arrivata la tessera spostata
    const kind = a.sp === b.sp ? 'boom' : 'cross';
    a.sp = kind; b.sp = null;
    return { kind, keys };
  }
  const pala = a.sp === 'pala' ? a : b, other = pala === a ? b : a;
  let keys, kind;
  if (other.sp === 'pala') {
    kind = 'all'; keys = [];
    for (let i = 0; i < N * N; i++) keys.push(i);
    other.sp = null;
  } else {
    const bomb = other.sp === 'bomb';
    kind = bomb ? 'party' : other.sp ? 'fire' : 'type';
    keys = ofType(grid, bomb || !isIng(other) ? commonType(grid, wanted) : other.t);
    if (other.sp) for (const k of keys) { const x = grid[Math.floor(k / N)][k % N]; if (!x.sp) x.sp = other.sp; }
    if (bomb) keys.push(at(other));
  }
  pala.sp = null;
  keys.push(at(pala));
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
 * - le speciali colpite scattano a catena (il Forno brucia riga e colonna, la Bomba scoppia attorno, la Pala prende un tipo di ingrediente);
 * - le celle in `create` non spariscono ma diventano speciali;
 * - impasto crudo e carbone vicini a una fila (o colpiti da una speciale) perdono un colpo, a zero spariscono;
 * - anche il gatto si disturba così, una volta sola per colpo: a zero se ne va e libera le sue quattro caselle.
 * Modifica `grid` e `clear`. Restituisce cosa è successo, per animazioni e punteggio (`cat`: il gatto, se è stato disturbato).
 */
export function clearStep(grid, clear, create = new Map(), wanted = () => false) {
  const matched = [...clear];
  const rows = new Set(), cols = new Set(), blasts = [];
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
    if (x.sp === 'pala') extra = ofType(grid, commonType(grid, wanted));
    else if (x.sp === 'bomb' || x.sp === 'boom') {
      const d = x.sp === 'boom' ? BLAST + 1 : BLAST;
      extra = around(r, c, d);
      blasts.push({ r, c, d });
    } else for (const j of x.sp === 'cross' ? [-1, 0, 1] : [0]) { // il Forno; con la Bomba, tre righe e tre colonne
      const y = r + j, z = c + j;
      if (y >= 0 && y < N) { rows.add(y); for (let i = 0; i < N; i++) extra.push(keyOf(y, i)); }
      if (z >= 0 && z < N) { cols.add(z); for (let i = 0; i < N; i++) extra.push(keyOf(i, z)); }
    }
    for (const e of extra) if (!clear.has(e)) { clear.add(e); queue.push(e); }
  }

  const created = [];
  for (const [k, sp] of create) {
    const x = grid[Math.floor(k / N)][k % N];
    if (!x) continue;
    x.sp = sp; x.lock = false;
    if (sp === 'pala') x.t = PALA;
    if (sp === 'bomb') x.t = BOMB;
    created.push(x);
  }

  // impasto crudo, carbone e gatto: colpiti direttamente, oppure accanto a una fila
  const hits = new Set();
  let cat = null;
  const hit = (r, c) => {
    const x = grid[r] && grid[r][c];
    if (isBlock(x)) hits.add(keyOf(r, c));
    else if (isCat(x)) cat = x;
  };
  for (const k of clear) hit(Math.floor(k / N), k % N);
  for (const k of matched) {
    const r = Math.floor(k / N), c = k % N;
    if (canGo(grid[r][c])) for (const [dr, dc] of DIRS) hit(r + dr, c + dc);
  }
  if (cat) {
    // In partita le quattro caselle sono lo stesso gatto, altrove quattro celle uguali: ognuno conta una volta.
    const bed = catCells(grid);
    for (const x of new Set(bed.map(([r, c]) => grid[r][c]))) x.hp--;
    if (cat.hp <= 0) for (const [r, c] of bed) grid[r][c] = null;
  }

  const removed = [], damaged = [];
  for (const k of clear) {
    if (create.has(k)) continue;
    const r = Math.floor(k / N), c = k % N, x = grid[r][c];
    if (!canGo(x)) continue;
    removed.push({ x, r, c });
    grid[r][c] = null;
  }
  for (const k of hits) {
    const r = Math.floor(k / N), c = k % N, x = grid[r][c];
    x.hp--;
    if (x.hp <= 0) { removed.push({ x, r, c }); grid[r][c] = null; } else damaged.push(x);
  }
  const beams = [...[...rows].map((i) => ({ h: true, i })), ...[...cols].map((i) => ({ h: false, i }))];
  return { beams, blasts, fired, created, removed, damaged, cat };
}

// Le caselle su cui dorme il gatto.
function catCells(grid) {
  const out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (isCat(grid[r][c])) out.push([r, c]);
  return out;
}

// Fa cadere le celle nei buchi. Restituisce chi si è mosso e quali celle in alto restano da riempire
// (`from` = riga di partenza fuori dallo schermo, per l'animazione di caduta).
export function collapse(grid) {
  const moved = [], holes = [];
  for (let c = 0; c < N; c++) {
    const free = []; // le righe in cui si può cadere, dal fondo: tutte, tranne quelle del gatto
    for (let r = N - 1; r >= 0; r--) if (!isCat(grid[r][c])) free.push(r);
    let w = 0;
    for (const r of free) {
      const x = grid[r][c];
      if (!x) continue;
      if (free[w] !== r) { grid[free[w]][c] = x; grid[r][c] = null; moved.push({ x, r: free[w], c }); }
      w++;
    }
    for (let i = w; i < free.length; i++) holes.push({ r: free[i], c, from: free[i] - (free.length - w) });
  }
  return { moved, holes };
}

// Quante caselle ha ancora sotto di sé ogni caffè, in tutto. Quelle del gatto contano: finché dorme, di lì non si passa.
export function cupsHigh(grid) {
  let n = 0;
  for (let r = 0; r < N; r++) for (const x of grid[r]) if (x && x.t === CUP) n += N - 1 - r;
  return n;
}

// Un caffè arrivato nell'ultima riga va al cliente: toglie quelli arrivati e dice dov'erano.
// Poi le loro colonne devono scendere ancora (collapse), e potrebbe arrivarne un altro.
export function serveCups(grid) {
  const served = [], r = N - 1;
  for (let c = 0; c < N; c++) {
    const x = grid[r][c];
    if (x && x.t === CUP) { served.push({ x, r, c }); grid[r][c] = null; }
  }
  return served;
}

// Scacchiera iniziale: nessuna fila già fatta, almeno una mossa possibile, più i caffè del livello (`cups`, nella prima riga)
// e i suoi ostacoli (`cat` il gatto, `dough` panetti di impasto crudo, `coal` pezzi di carbone, `locks` ingredienti col lucchetto).
export function newBoard(lvl, rnd = Math.random) {
  const pick = () => lvl.types[Math.floor(rnd() * lvl.types.length)];
  const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const s = a[i]; a[i] = a[j]; a[j] = s; } return a; };
  for (;;) {
    const g = [];
    for (let r = 0; r < N; r++) {
      g.push([]);
      for (let c = 0; c < N; c++) {
        let t;
        if (lvl.cat && underCat(r, c)) t = CAT;
        else do { t = pick(); } while (
          (c >= 2 && g[r][c - 1].t === t && g[r][c - 2].t === t) ||
          (r >= 2 && g[r - 1][c].t === t && g[r - 2][c].t === t) ||
          (r >= 1 && c >= 1 && g[r - 1][c].t === t && g[r][c - 1].t === t && g[r - 1][c - 1].t === t)
        );
        g[r].push({ t, sp: null, hp: t === CAT ? CAT_NAPS : 0, lock: false });
      }
    }
    if (lvl.cups) for (const x of mix([...g[0]]).slice(0, lvl.cups)) x.t = CUP;
    const cells = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (isIng(g[r][c])) cells.push([r, c]);
    mix(cells);
    let dough = lvl.dough || 0, coal = lvl.coal || 0, locks = lvl.locks || 0;
    for (const [r, c] of cells) {
      if (dough > 0 && r >= 3) { g[r][c].t = DOUGH; g[r][c].hp = 2; dough--; }
      else if (coal > 0 && r >= 2) { g[r][c].t = COAL; g[r][c].hp = 1; coal--; }
      else if (locks > 0) { g[r][c].lock = true; locks--; }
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

// Speciali appena create da file (non da scambi): quanti Forni, quante Bombe e quante Pale.
export function countMade(made, created) {
  for (const { sp } of created) made[sp] = (made[sp] || 0) + 1;
  return made;
}

// Le speciali che un cliente può chiedere (`make` in data.js), col nome che hanno sulla comanda.
const MAKES = { fire: 'Forni da accendere', bomb: 'Bombe da preparare', pala: 'Pale da preparare' };

// Obiettivi dell'ordine: ingredienti, impasto da cuocere, caffè da portare, Forni, Bombe e Pale.
// Ognuno ha `icon` (nome o numero per <Icon>), `need` e `left` (quanti ne mancano).
export function goalsOf(lvl, got, made, grid) {
  const out = Object.keys(lvl.need).map((k) => ({
    id: 'i' + k, icon: +k, name: T[k].n, need: lvl.need[k], left: Math.max(0, lvl.need[k] - (got[k] || 0)),
  }));
  if (lvl.cook) out.push({ id: 'cook', icon: 'dough', name: 'Impasto da cuocere', need: lvl.dough || 0, left: countOf(grid, DOUGH) });
  if (lvl.cups) out.push({ id: 'cups', icon: 'coffee', name: 'Caffè da portare', need: lvl.cups, left: countOf(grid, CUP) });
  for (const k in MAKES) {
    const need = (lvl.make && lvl.make[k]) || 0;
    if (need) out.push({ id: k, icon: k, name: MAKES[k], need, left: Math.max(0, need - (made[k] || 0)) });
  }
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

// Una griglia salvata è utilizzabile? Conta solo se è fatta bene, non se ha gli ostacoli dell'ordine: una partita lasciata a metà
// prima che arrivassero i caffè e il gatto si finisce com'era.
export function validGrid(grid) {
  if (!Array.isArray(grid) || grid.length !== N || !grid.every((row) => Array.isArray(row) && row.length === N)) return false;
  const cat = grid.flat().filter(isCat);
  if (cat.length && (cat.length !== 4 || cat.some((x) => x.hp !== cat[0].hp) || !(cat[0].hp >= 1 && cat[0].hp <= CAT_NAPS))) return false;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const x = grid[r][c];
      if (!x || !Number.isInteger(x.t)) return false;
      if (isCat(x) && !underCat(r, c)) return false;
      if (!(x.t >= 0 && x.t < T.length) && ![DOUGH, COAL, PALA, BOMB, CUP, CAT].includes(x.t)) return false;
      if (x.t === COAL && x.hp !== 1) return false;
      if (x.sp != null && !['fire', 'bomb', 'pala', 'row', 'col'].includes(x.sp)) return false;
      if (x.t === DOUGH && !(x.hp >= 1 && x.hp <= 2)) return false;
      const { sp } = plainCell(x);
      if ((x.t === PALA) !== (sp === 'pala') || (x.t === BOMB) !== (sp === 'bomb')) return false;
      if (x.bell != null && x.bell !== true) return false; // su una cella non ingrediente si ignora (vedi plainCell)
    }
  }
  return true;
}

// `bell` (campanello) c'è solo quando è vero e solo sugli ingredienti, così le celle normali restano come prima.
// Nei vecchi salvataggi il Forno era 'row' o 'col', secondo cosa bruciava, e la Pala si chiamava 'bomb'.
const spOf = (x) => (x.sp === 'row' || x.sp === 'col' ? 'fire' : x.sp === 'bomb' && x.t === PALA ? 'pala' : x.sp || null);
export const plainCell = (x) => ({ t: x.t, sp: spOf(x), hp: x.hp || 0, lock: !!x.lock, ...(x.bell && isIng(x) ? { bell: true } : {}) });

// Campanello: mette `bell` su un ingrediente normale a caso (non speciale, non bloccato). Restituisce la cella, o null.
export const countBells = (grid) => grid.reduce((n, row) => n + row.filter((x) => x && x.bell).length, 0);
export function placeBell(grid, rnd = Math.random) {
  const options = [];
  for (const row of grid) for (const x of row) if (isIng(x) && !x.sp && !x.lock && !x.bell) options.push(x);
  if (!options.length) return null;
  const x = options[Math.floor(rnd() * options.length)];
  x.bell = true;
  return x;
}
