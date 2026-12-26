import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, PALA, BOMB, DOUGH, COAL, CUP, CAT, CAT_NAPS, LEVELS, RUSH, T, levelFor } from '../src/data.js';
import {
  keyOf, findMatches, findMove, findMoves, planSpecials, clearStep, collapse,
  newBoard, reshuffle, starsFor, validGrid, commonType, canMove, comboClear, swapCells,
  spreadCoal, goalsOf, goalsDone, countMade, isMove, moveValue, usefulMove, plainCell, around, BLAST,
  isCarry, cupsHigh, serveCups, countOf,
} from '../src/rules.js';

// Griglia da 8 righe di testo. Cifre = ingredienti, D = impasto crudo, K = carbone, P = Pala, B = Bomba, C = caffè, G = gatto,
// lettere minuscole a-e = ingredienti 0-4 bloccati, '.' = riempitivo che non fa mai fila.
function board(rows) {
  let filler = 0;
  return rows.map((row, r) => [...row.padEnd(N, '.')].map((ch, c) => {
    if (ch === 'D') return { t: DOUGH, sp: null, hp: 2, lock: false };
    if (ch === 'K') return { t: COAL, sp: null, hp: 1, lock: false };
    if (ch === 'P') return { t: PALA, sp: 'pala', hp: 0, lock: false };
    if (ch === 'B') return { t: BOMB, sp: 'bomb', hp: 0, lock: false };
    if (ch === 'C') return { t: CUP, sp: null, hp: 0, lock: false };
    if (ch === 'G') return { t: CAT, sp: null, hp: CAT_NAPS, lock: false };
    if (ch >= 'a' && ch <= 'e') return { t: ch.charCodeAt(0) - 97, sp: null, hp: 0, lock: true };
    if (ch === '.') return { t: 10 + ((r * 2 + c + Math.floor(c / 2) + filler) % 5), sp: null, hp: 0, lock: false };
    return { t: +ch, sp: null, hp: 0, lock: false };
  }));
}
const EMPTY = ['', '', '', '', '', '', '', ''];
const rows = (o) => EMPTY.map((_, i) => o[i] || '');
const BED = { 6: '...GG', 7: '...GG' }; // dove dorme il gatto
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('il riempitivo dei test non crea file né mosse', () => {
  const g = board(EMPTY);
  assert.equal(findMatches(g).length, 0);
  assert.equal(findMove(g), null);
});

test('findMatches: file orizzontali e verticali', () => {
  const g = board(rows({ 0: '000', 3: '...1', 4: '...1', 5: '...1', 6: '...1' }));
  const m = findMatches(g);
  assert.equal(m.length, 2);
  assert.deepEqual(m[0], { h: true, t: 0, cells: [[0, 0], [0, 1], [0, 2]] });
  assert.equal(m[1].h, false);
  assert.equal(m[1].cells.length, 4);
});

test('findMatches: impasto, Pala e Bomba non fanno fila', () => {
  assert.equal(findMatches(board(rows({ 0: 'DDD', 1: 'PPP', 2: 'BBB', 3: 'BBB' }))).length, 0);
});

test('findMatches: gli ingredienti bloccati contano', () => {
  assert.equal(findMatches(board(rows({ 0: '0a0' }))).length, 1);
});

test('findMove: trova lo scambio che chiude una fila', () => {
  const g = board(rows({ 0: '00.0' }));
  assert.deepEqual(findMove(g), [[0, 2], [0, 3]]);
});

test('findMove: non propone di spostare tessere bloccate', () => {
  assert.equal(findMove(board(rows({ 0: '00.a' }))), null); // l'unico 0 utile è bloccato
  assert.equal(findMove(board(rows({ 0: '00D0' }))), null); // in mezzo c'è l'impasto
});

test('findMove: la Pala si scambia con qualsiasi vicino spostabile', () => {
  const g = board(rows({ 0: 'P' }));
  assert.equal(findMoves(g).length, 2);
  const stuck = board(rows({ 0: 'PD', 1: 'a' }));
  assert.equal(findMove(stuck), null);
});

test('findMatches: quattro uguali a quadrato', () => {
  const m = findMatches(board(rows({ 2: '.00', 3: '.00' })));
  assert.deepEqual(m, [{ sq: true, t: 0, cells: [[2, 1], [2, 2], [3, 1], [3, 2]] }]);
  assert.equal(findMatches(board(rows({ 2: '.00', 3: '.0.' }))).length, 0);
  assert.equal(findMatches(board(rows({ 2: '.0a', 3: '.00' }))).length, 1, 'conta anche col lucchetto');
});

test('isMove: vale anche lo scambio che chiude un quadrato', () => {
  const g = board(rows({ 0: '00', 1: '0.0' }));
  assert.equal(isMove(g, 1, 1, 1, 2), true);
  swapCells(g, 1, 1, 1, 2);
  assert.deepEqual([...planSpecials(findMatches(g), (r, c) => r === 1 && c === 1)], [[keyOf(1, 1), 'bomb']], 'nasce dove hai scambiato');
});

test('planSpecials: quadrato Bomba, ma non dove è già nata una più forte', () => {
  const plan = (o) => [...planSpecials(findMatches(board(rows(o)))).values()];
  assert.deepEqual(plan({ 0: '00', 1: '00' }), ['bomb']);
  assert.deepEqual(plan({ 0: '000', 1: '00' }), ['bomb'], 'fila da 3 col quadrato');
  assert.deepEqual(plan({ 0: '0000', 1: '.00' }), ['fire'], 'fila da 4 col quadrato sotto al centro');
  assert.deepEqual(plan({ 0: '0000', 1: '00' }), ['fire', 'bomb'], 'quadrato di lato: una per uno');
  assert.deepEqual(plan({ 0: '000', 1: '00', 2: '0' }), ['pala'], 'a L, con un quadrato nell’angolo');
  assert.deepEqual(plan({ 0: '00', 1: '00', 5: '1111' }), ['fire', 'bomb'], 'lontani: una per uno');
});

test('planSpecials: 3 niente, 4 Forno, 5 Pala, incrocio Pala', () => {
  const plan = (o, sw) => planSpecials(findMatches(board(rows(o))), sw);
  assert.equal(plan({ 0: '000' }).size, 0);
  assert.deepEqual([...plan({ 0: '0000' }).values()], ['fire']);
  assert.deepEqual([...plan({ 0: '1', 1: '1', 2: '1', 3: '1' }).values()], ['fire']);
  assert.deepEqual([...plan({ 0: '00000' }).values()], ['pala']);
  const cross = plan({ 0: '000', 1: '0', 2: '0' });
  assert.deepEqual([...cross], [[keyOf(0, 0), 'pala']]);
});

test('planSpecials: la speciale nasce dove hai scambiato', () => {
  const g = findMatches(board(rows({ 0: '0000' })));
  assert.deepEqual([...planSpecials(g, (r, c) => c === 3).keys()], [keyOf(0, 3)]);
});

test('findMove: due Forni vicini si possono scambiare anche senza fila', () => {
  const g = board(EMPTY);
  g[4][3].sp = 'fire'; g[4][4].sp = 'fire';
  assert.deepEqual(findMove(g), [[4, 3], [4, 4]]);
  g[4][4].lock = true;
  assert.equal(findMove(g), null);
});

// Scambia due celle e chiede a comboClear cosa succede, come fa il gioco.
function combo(g, r1, c1, r2, c2) {
  const a = g[r1][c1], b = g[r2][c2];
  swapCells(g, r1, c1, r2, c2);
  return comboClear(g, a, b);
}

test('comboClear: scambio normale = null', () => {
  const g = board(EMPTY);
  assert.equal(combo(g, 0, 0, 0, 1), null);
  g[0][0].sp = 'fire';
  assert.equal(combo(g, 0, 0, 0, 1), null); // un Forno solo non basta
});

test('comboClear: Forno + Forno scattano insieme, una riga e due colonne', () => {
  const g = board(EMPTY);
  g[4][3].sp = 'fire'; g[4][4].sp = 'fire';
  const res = combo(g, 4, 3, 4, 4);
  assert.equal(res.kind, 'double');
  const out = clearStep(g, new Set(res.keys));
  assert.deepEqual(out.beams.map((b) => (b.h ? 'riga ' : 'colonna ') + b.i).sort(), ['colonna 3', 'colonna 4', 'riga 4']);
  assert.equal(out.removed.length, N + 2 * (N - 1));
});

test('comboClear: Pala + ingrediente prende tutti quelli uguali', () => {
  const g = board(rows({ 0: 'P0', 5: '0.0.0' }));
  const res = combo(g, 0, 0, 0, 1);
  assert.equal(res.kind, 'type');
  assert.equal(res.keys.length, 5); // quattro 0 più la Pala
  const out = clearStep(g, new Set(res.keys));
  assert.equal(out.removed.length, 5);
  assert.equal(out.fired, false);
});

test('comboClear: Pala + Forno trasforma tutti in Forni', () => {
  const g = board(rows({ 0: 'P0', 3: '..0', 6: '.....0' }));
  g[0][1].sp = 'fire';
  const res = combo(g, 0, 0, 0, 1);
  assert.equal(res.kind, 'fire');
  assert.equal(g[3][2].sp, 'fire');
  assert.equal(g[6][5].sp, 'fire');
  const out = clearStep(g, new Set(res.keys));
  assert.equal(out.beams.length, 6);
  assert.equal(out.removed.length, N * N - 5 * 5); // restano gli incroci di 5 righe e 5 colonne
});

test('Bomba: scoppia dove è arrivata, tutto attorno', () => {
  assert.equal(around(4, 4).length, 21);
  assert.equal(around(0, 0).length, 8);
  const g = board(rows({ 4: '...B' }));
  assert.equal(isMove(g, 4, 3, 4, 4), true, 'si scambia con tutto');
  assert.equal(findMoves(g).length, 4);
  const res = combo(g, 4, 3, 4, 4);
  assert.deepEqual(res, { kind: 'bomb', keys: [keyOf(4, 4)] });
  const out = clearStep(g, new Set(res.keys));
  assert.deepEqual(out.blasts, [{ r: 4, c: 4, d: BLAST }]);
  assert.equal(out.removed.length, 21);
  assert.equal(g[2][2] !== null, true, 'l’angolo resta');
  assert.equal(g[2][4], null);
});

test('Bomba: colpisce impasto e carbone, e fa scattare le altre speciali', () => {
  const g = board(rows({ 4: '...BD', 5: '...K', 6: '...B' }));
  g[2][3].sp = 'fire';
  const out = clearStep(g, new Set([keyOf(4, 3)]));
  assert.equal(g[4][4].hp, 1);
  assert.equal(g[5][3], null);
  assert.equal(out.blasts.length, 2);
  assert.deepEqual(out.beams, [{ h: true, i: 2 }, { h: false, i: 3 }]);
});

test('comboClear: due Bombe fanno uno scoppio solo, più grande', () => {
  const g = board(rows({ 4: '...BB' }));
  const res = combo(g, 4, 3, 4, 4);
  assert.equal(res.kind, 'boom');
  const out = clearStep(g, new Set(res.keys));
  assert.deepEqual(out.blasts, [{ r: 4, c: 4, d: BLAST + 1 }]);
  assert.equal(out.removed.length, around(4, 4, BLAST + 1).length);
});

test('comboClear: Bomba + Forno, tre righe e tre colonne', () => {
  for (const [from, to] of [[3, 4], [4, 3]]) {
    const g = board(rows({ 4: '...B' }));
    g[4][4].sp = 'fire';
    const res = combo(g, 4, from, 4, to), out = clearStep(g, new Set(res.keys));
    assert.equal(res.kind, 'cross');
    assert.deepEqual(out.beams.filter((b) => !b.h).map((b) => b.i).sort(), [to - 1, to, to + 1]);
    assert.equal(out.removed.length, N * N - 5 * 5);
    assert.equal(out.blasts.length, 0);
  }
  const edge = board(rows({ 0: 'B0' }));
  edge[0][1].sp = 'fire';
  assert.equal(clearStep(edge, new Set(combo(edge, 0, 1, 0, 0).keys)).beams.length, 4, 'nell’angolo solo due e due');
});

test('comboClear: Pala + Bomba, gli ingredienti che servono di più scoppiano tutti', () => {
  const g = board(rows({ 0: 'PB', 3: '..0', 6: '.....0' }));
  const a = g[0][0], b = g[0][1];
  swapCells(g, 0, 0, 0, 1);
  const res = comboClear(g, a, b, (t) => t === 0);
  assert.equal(res.kind, 'party');
  assert.deepEqual(res.keys.sort((x, y) => x - y), [keyOf(0, 0), keyOf(0, 1), keyOf(3, 2), keyOf(6, 5)]);
  const out = clearStep(g, new Set(res.keys));
  assert.deepEqual(out.blasts.map((x) => [x.r, x.c]).sort(), [[0, 0], [3, 2], [6, 5]], 'scoppia anche la Bomba usata');
  assert.equal(out.removed.filter(({ x }) => x.t === 0).length, 2, 'contano come ingredienti raccolti');
});

test('comboClear: Pala + Pala svuota tutto, l’impasto prende un colpo', () => {
  const g = board(rows({ 0: 'PP', 7: 'D' }));
  const res = combo(g, 0, 0, 0, 1);
  assert.equal(res.kind, 'all');
  const out = clearStep(g, new Set(res.keys));
  assert.equal(out.removed.length, N * N - 1);
  assert.equal(g[7][0].hp, 1);
});

test('clearStep: toglie la fila e basta', () => {
  const g = board(rows({ 0: '000' }));
  const res = clearStep(g, new Set([0, 1, 2]));
  assert.equal(res.removed.length, 3);
  assert.equal(res.fired, false);
  assert.equal(g[0][0], null);
  assert.ok(g[0][3]);
});

test('clearStep: il Forno brucia la sua riga e la sua colonna, anche a catena', () => {
  const g = board(rows({ 2: '000' }));
  g[2][1].sp = 'fire';
  g[2][6].sp = 'fire';
  const res = clearStep(g, new Set([keyOf(2, 0), keyOf(2, 1), keyOf(2, 2)]));
  assert.equal(res.beams.length, 3); // la riga è la stessa: una vampata sola
  assert.equal(res.removed.length, N + 2 * (N - 1));
  assert.ok(g[2].every((x) => x === null));
  assert.ok(g.every((row) => row[1] === null && row[6] === null));
});

test('clearStep: la cella che diventa speciale resta, e perde il lucchetto', () => {
  const g = board(rows({ 0: '0a00' }));
  const create = new Map([[1, 'fire']]);
  const res = clearStep(g, new Set([0, 1, 2, 3]), create);
  assert.equal(res.removed.length, 3);
  assert.equal(g[0][1].sp, 'fire');
  assert.equal(g[0][1].lock, false);
  assert.equal(res.created.length, 1);
});

test('clearStep: la Pala colpita prende l’ingrediente che serve', () => {
  const g = board(rows({ 0: '000P', 5: '4.4', 6: '3.3.3.3' }));
  const res = clearStep(g, new Set([0, 1, 2, 3]), new Map(), (t) => t === 4);
  assert.equal(commonType(board(rows({ 5: '4.4', 6: '3.3.3.3' })), (t) => t === 4), 4);
  assert.equal(res.removed.filter((e) => e.x.t === 4).length, 2);
  assert.equal(res.removed.filter((e) => e.x.t === 3).length, 0);
});

test('clearStep: l’impasto accanto a una fila si cuoce in due colpi', () => {
  const g = board(rows({ 0: '000', 1: '.D' }));
  let res = clearStep(g, new Set([0, 1, 2]));
  assert.equal(g[1][1].hp, 1);
  assert.equal(res.damaged.length, 1);
  assert.equal(res.removed.length, 3);
  g[0][0] = { t: 1, sp: null, hp: 0, lock: false };
  g[0][1] = { t: 1, sp: null, hp: 0, lock: false };
  g[0][2] = { t: 1, sp: null, hp: 0, lock: false };
  res = clearStep(g, new Set([0, 1, 2]));
  assert.equal(g[1][1], null);
  assert.equal(res.removed.length, 4);
});

test('clearStep: il raggio colpisce l’impasto sulla riga ma non quello accanto', () => {
  const g = board(rows({ 2: '000..D', 3: '.....D' }));
  g[2][1].sp = 'fire';
  clearStep(g, new Set([keyOf(2, 0), keyOf(2, 1), keyOf(2, 2)]));
  assert.equal(g[2][5].hp, 1);
  assert.equal(g[3][5].hp, 2);
});

test('collapse: le tessere cadono e restano i buchi in alto', () => {
  const g = board(EMPTY);
  const top = g[0][0], mid = g[3][0];
  g[4][0] = null; g[5][0] = null;
  const { moved, holes } = collapse(g);
  assert.equal(g[5][0], mid);
  assert.equal(g[2][0], top);
  assert.equal(moved.length, 4);
  assert.deepEqual(holes, [{ r: 1, c: 0, from: -1 }, { r: 0, c: 0, from: -2 }]);
  assert.equal(g[0][0], null);
});

test('newBoard: niente file pronte, almeno una mossa, ostacoli giusti', () => {
  for (let i = 0; i < LEVELS.length * 2; i++) {
    const lvl = levelFor(i);
    for (let s = 1; s <= 20; s++) {
      const g = newBoard(lvl, rng(s * 7919 + i));
      assert.equal(findMatches(g).length, 0);
      assert.ok(findMove(g));
      assert.ok(validGrid(g));
      const flat = g.flat();
      assert.equal(flat.filter((x) => x.t === DOUGH).length, lvl.dough || 0);
      assert.equal(flat.filter((x) => x.t === COAL).length, lvl.coal || 0);
      assert.equal(flat.filter((x) => x.lock).length, lvl.locks || 0);
      assert.equal(flat.filter((x) => x.t === CAT).length, lvl.cat ? 4 : 0);
      assert.ok(flat.every((x) => [DOUGH, COAL, CUP, CAT].includes(x.t) || lvl.types.includes(x.t)));
      assert.ok(flat.every((x) => !x.lock || lvl.types.includes(x.t)), 'il lucchetto sta solo sugli ingredienti');
      assert.ok(g.slice(0, 3).flat().every((x) => x.t !== DOUGH));
      assert.deepEqual([countOf(g, CUP), g[0].filter((x) => x.t === CUP).length], [lvl.cups || 0, lvl.cups || 0], 'i caffè partono in cima');
    }
  }
});

test('reshuffle: lascia stare impasto e speciali, e trova una mossa', () => {
  const g = board(rows({ 0: 'D', 1: '.P' }));
  const r = rng(5), types = [0, 1, 2, 3, 4];
  assert.equal(reshuffle(g, () => types[Math.floor(r() * 5)]), true);
  assert.equal(g[0][0].t, DOUGH);
  assert.equal(g[1][1].sp, 'pala');
  assert.equal(findMatches(g).length, 0);
  assert.ok(findMove(g));
});

test('starsFor: soglie delle stelle', () => {
  assert.equal(starsFor(9, 20), 3);
  assert.equal(starsFor(8, 20), 2);
  assert.equal(starsFor(3, 20), 2);
  assert.equal(starsFor(2, 20), 1);
  assert.equal(starsFor(0, 20), 1);
});

test('validGrid: rifiuta salvataggi rotti', () => {
  const ok = board(rows({ 0: 'DP0aB' }));
  assert.equal(validGrid(ok), true);
  assert.equal(validGrid(null), false);
  assert.equal(validGrid(ok.slice(1)), false);
  const hole = board(EMPTY); hole[2][2] = null;
  assert.equal(validGrid(hole), false);
  const bad = board(EMPTY); bad[0][0].t = 55;
  assert.equal(validGrid(bad), false);
  for (const sp of ['pala', 'bomb', 'boh']) {
    const fake = board(EMPTY); fake[0][0].sp = sp;
    assert.equal(validGrid(fake), false, sp);
  }
});

test('vecchi salvataggi: la Pala, che si chiamava "bomb", resta una Pala', () => {
  const old = board(rows({ 0: 'P0' }));
  old[0][0].sp = 'bomb';
  assert.equal(validGrid(old), true);
  const g = old.map((row) => row.map(plainCell));
  assert.equal(g[0][0].sp, 'pala');
  assert.equal(combo(g, 0, 0, 0, 1).kind, 'type');
});

test('vecchi salvataggi: i Forni di riga e di colonna si riaprono come Forni', () => {
  const old = board(rows({ 0: '0.1' }));
  old[0][0].sp = 'row'; old[0][2].sp = 'col';
  assert.equal(validGrid(old), true);
  const g = old.map((row) => row.map(plainCell));
  assert.deepEqual([g[0][0].sp, g[0][1].sp, g[0][2].sp], ['fire', null, 'fire']);
  assert.equal(clearStep(g, new Set([keyOf(0, 0)])).removed.length, N + 2 * (N - 1));
});

test('canMove', () => {
  const g = board(rows({ 0: 'Da0PB' }));
  assert.deepEqual(g[0].slice(0, 5).map(canMove), [false, false, true, true, true]);
});

test('livelli: ingredienti richiesti presenti sulla scacchiera, dati completi', () => {
  LEVELS.forEach((l) => {
    for (const k in l.need) assert.ok(l.types.includes(+k), `${l.pizza}: manca ${k}`);
    for (const t of l.types) assert.ok(T[t], `${l.pizza}: tipo ${t} sconosciuto`);
    assert.equal(new Set(l.types).size, l.types.length);
    for (const f of ['pizza', 'face', 'who', 'hi', 'half', 'low', 'wow', 'win', 'lose']) assert.ok(l[f], `${l.pizza}: manca ${f}`);
  });
});

test('levelFor: dal secondo giro crescono richieste, mosse e ostacoli', () => {
  const a = levelFor(0), b = levelFor(LEVELS.length);
  assert.equal(a, LEVELS[0]);
  assert.equal(b.need[0], 15);
  assert.equal(b.moves, a.moves + 2);
  assert.equal(b.locks, 1);
  assert.equal(b.dough, 1);
});

test('carbone: non si sposta, non fa fila, una fila accanto lo toglie', () => {
  const g = board(rows({ 0: '000K' }));
  assert.equal(canMove(g[0][3]), false);
  const clear = new Set([keyOf(0, 0), keyOf(0, 1), keyOf(0, 2)]);
  const { removed } = clearStep(g, clear);
  assert.equal(removed.length, 4);
  assert.equal(g[0][3], null);
  assert.equal(findMatches(board(rows({ 0: 'KKK' }))).length, 0);
});

test('spreadCoal: brucia un ingrediente normale lì accanto, non speciali né bloccati', () => {
  const g = board(rows({ 0: 'Ka', 1: '2' }));
  g[1][0].sp = 'fire';
  assert.equal(spreadCoal(g, rng(1)), null); // vicini: bloccato e Forno
  g[1][0].sp = null;
  const x = spreadCoal(g, rng(1));
  assert.equal(x, g[1][0]);
  assert.equal(x.t, COAL);
  assert.ok(validGrid(g));
});

test('goalsOf: ingredienti, impasto da cuocere, Forni, Bombe e Pale', () => {
  const lvl = { need: { 0: 3 }, dough: 2, cook: true, make: { fire: 2, bomb: 1, pala: 1 } };
  const g = board(rows({ 5: 'D', 6: 'D' }));
  let goals = goalsOf(lvl, { 0: 3 }, {}, g);
  assert.deepEqual(goals.map((x) => [x.id, x.left]), [['i0', 0], ['cook', 2], ['fire', 2], ['bomb', 1], ['pala', 1]]);
  const made = countMade({}, [{ sp: 'fire' }, { sp: 'fire' }, { sp: 'pala' }, { sp: 'bomb' }]);
  assert.deepEqual(made, { fire: 2, pala: 1, bomb: 1 });
  g[5][0] = g[6][0] = board(EMPTY)[0][0];
  goals = goalsOf(lvl, { 0: 3 }, made, g);
  assert.equal(goalsDone(goals), true);
  assert.equal(goalsDone(goalsOf({ need: { 0: 3 } }, { 0: 2 }, {}, g)), false);
});

test('qty: singolare e plurale', async () => {
  const { qty } = await import('../src/words.js');
  assert.equal(qty(1, 'gettone', 'gettoni'), '1 gettone');
  assert.equal(qty(0, 'gettone', 'gettoni'), '0 gettoni');
  assert.equal(qty(3, 'Pala', 'Pale'), '3 Pale');
});

test('isMove: vale solo se nasce una fila o c’è di mezzo una speciale', () => {
  const g = board(rows({ 0: '00.0', 4: '..P', 6: '..00' }));
  g[6][2].sp = 'fire'; g[6][3].sp = 'fire';
  assert.equal(isMove(g, 0, 2, 0, 3), true);
  assert.equal(isMove(g, 0, 0, 0, 1), false);
  assert.equal(isMove(g, 4, 2, 4, 3), true, 'la Pala si scambia con tutto');
  assert.equal(isMove(g, 6, 2, 6, 3), true, 'due Forni');
  assert.equal(isMove(g, 0, 7, 0, 8), false, 'fuori dalla scacchiera');
  assert.deepEqual(g[0].map((x) => x.t), board(rows({ 0: '00.0' }))[0].map((x) => x.t), 'la griglia non cambia');
});

test('moveValue: conta solo quello che serve ancora all’ordine', () => {
  const lvl = { need: { 0: 10, 1: 10 } };
  const g = board(rows({ 0: '00.0', 7: '22.2' }));
  const useful = [[0, 2], [0, 3]], useless = [[7, 2], [7, 3]];
  assert.equal(moveValue(g, useful, lvl), 3);
  assert.equal(moveValue(g, useless, lvl), 0);
  assert.equal(moveValue(g, useful, lvl, { 0: 9 }), 1, 'ne manca uno solo');
  assert.equal(moveValue(g, useful, lvl, { 0: 10 }), 0, 'già completo');
  // ostacoli e obiettivi in più
  const near = board(rows({ 0: '22.2', 1: 'KD' }));
  assert.equal(moveValue(near, [[0, 2], [0, 3]], { need: {} }), 2, 'carbone tolto');
  assert.equal(moveValue(near, [[0, 2], [0, 3]], { need: {}, cook: true }), 4, 'carbone e un colpo all’impasto da cuocere');
  const four = board(rows({ 0: '22.22' })); // scambiando la terza con quella sotto si fanno 5 in fila
  four[1][2].t = 2;
  assert.equal(moveValue(four, [[0, 2], [1, 2]], { need: {}, make: { pala: 1 } }), 2);
  assert.equal(moveValue(four, [[0, 2], [1, 2]], { need: {}, make: { pala: 1 } }, {}, { pala: 1 }), 0, 'Pala già preparata');
  assert.equal(four[1][2].t, 2, 'la griglia non cambia');
});

test('usefulMove: suggerisce una mossa che serve al cliente, non la prima che capita', () => {
  const lvl = { need: { 0: 10 } };
  const g = board(rows({ 0: '22.2', 5: '00.0' }));
  assert.deepEqual(findMove(g), [[0, 2], [0, 3]]);
  for (const x of [0, 0.4, 0.99]) assert.deepEqual(usefulMove(g, lvl, {}, {}, { rnd: () => x }), [[5, 2], [5, 3]]);
  assert.deepEqual(usefulMove(g, lvl, {}, {}, { best: true }), [[5, 2], [5, 3]]);
  assert.deepEqual(usefulMove(g, lvl, { 0: 10 }, {}, { rnd: () => 0 }), [[0, 2], [0, 3]], 'se nessuna serve, una valida');
  assert.equal(usefulMove(board(EMPTY), lvl, {}, {}), null);
});

// ---------- caffè ----------
test('caffè: non fa fila e non lo porta via niente, nemmeno due Pale', () => {
  assert.equal(findMatches(board(rows({ 0: 'CCC', 1: 'CC' }))).length, 0);
  const g = board(rows({ 0: 'PP', 4: '..C', 7: '.....G' }));
  g[7][5] = board(EMPTY)[7][5];
  clearStep(g, new Set(combo(g, 0, 0, 0, 1).keys));
  assert.deepEqual(g.flat().filter(Boolean).map((x) => x.t), [CUP]);
  const near = board(rows({ 3: '...C', 4: '...B' }));
  assert.equal(clearStep(near, new Set([keyOf(4, 3)])).removed.length, 20);
  assert.equal(near[3][3].t, CUP);
});

test('caffè: si scambia se nasce una fila, e verso il basso sempre', () => {
  const g = board(rows({ 2: '...C', 3: '00.0', 5: '.C', 6: '.D' }));
  assert.equal(isMove(g, 2, 3, 3, 3), true, 'giù di una casella');
  assert.equal(isMove(g, 3, 3, 2, 3), true, 'è lo stesso scambio');
  assert.equal(isCarry(g, 2, 3, 1, 3), false);
  assert.equal(isMove(g, 2, 3, 1, 3), false, 'in su no');
  assert.equal(isMove(g, 2, 3, 2, 4), false, 'di lato solo se nasce una fila');
  assert.equal(isMove(g, 5, 1, 6, 1), false, 'sotto c’è l’impasto');
  const row = board(rows({ 3: '00C', 4: '..0' }));
  assert.equal(isMove(row, 3, 2, 4, 2), true);
  assert.equal(isMove(board(rows({ 2: '..0', 3: '00C' })), 3, 2, 2, 2), true, 'in su se l’ingrediente che scende chiude una fila');
  assert.equal(isMove(board(rows({ 2: 'C', 3: 'a' })), 2, 0, 3, 0), false, 'sotto c’è un lucchetto');
  assert.equal(isMove(board(rows({ 2: 'C', 3: 'C' })), 2, 0, 3, 0), false, 'due caffè');
});

test('caffè da portare giù: se non resta altro la scacchiera è ferma, e si rimescola', () => {
  const g = board(rows({ 2: '...C' }));
  assert.deepEqual(findMoves(g), [[[2, 3], [3, 3]]]);
  assert.equal(findMove(g), null);
  assert.equal(findMoves(g, true).length, 0);
});

test('caffè: con la Pala conta l’ingrediente che serve di più, e il caffè resta', () => {
  const g = board(rows({ 0: 'PC', 3: '2', 5: '2.2' })), a = g[0][0], b = g[0][1];
  swapCells(g, 0, 0, 0, 1);
  const res = comboClear(g, a, b, (t) => t === 2);
  assert.equal(res.kind, 'type');
  const { removed } = clearStep(g, new Set(res.keys));
  assert.deepEqual(removed.map(({ x }) => x.t).sort((x, y) => x - y), [2, 2, 2, PALA]);
  assert.equal(g[0][0].t, CUP);
});

test('caffè: arriva in fondo e se ne va; sopra il gatto aspetta', () => {
  const g = board(rows({ 5: '...C', 6: '...GGC', 7: 'C..GGC' }));
  assert.deepEqual(serveCups(g).map(({ r, c }) => [r, c]), [[7, 0], [7, 5]]);
  assert.equal(g[7][5], null);
  assert.equal(g[5][3].t, CUP, 'sotto c’è il gatto');
  // Quello sopra scende di una casella e tocca a lui.
  collapse(g);
  assert.deepEqual(serveCups(g).map(({ r, c }) => [r, c]), [[7, 5]]);
  assert.deepEqual(serveCups(g), []);
});

test('caffè: quanta strada manca, contando anche il gatto', () => {
  assert.equal(cupsHigh(board(EMPTY)), 0);
  assert.equal(cupsHigh(board(rows({ 0: 'C', 7: '.C' }))), 7);
  assert.equal(cupsHigh(board(rows({ ...BED, 0: '..C', 5: '....C' }))), 7 + 2);
});

test('caffè: conta come obiettivo finché ce n’è uno sulla scacchiera', () => {
  const lvl = { need: { 0: 3 }, cups: 2 }, g = board(rows({ 0: 'C' }));
  assert.deepEqual(goalsOf(lvl, { 0: 3 }, {}, g).map((x) => [x.id, x.icon, x.need, x.left]), [['i0', 0, 3, 0], ['cups', 'coffee', 2, 1]]);
  g[0][0] = null;
  assert.equal(goalsDone(goalsOf(lvl, { 0: 3 }, {}, g)), true);
});

test('suggerimenti: vale togliere quello che il caffè ha sotto, portarlo giù e disturbare il gatto', () => {
  const lvl = { need: {} };
  assert.equal(moveValue(board(rows({ 4: '..C', 5: '22', 6: '..2' })), [[5, 2], [6, 2]], lvl), 1, 'scende di una casella');
  assert.equal(moveValue(board(rows({ 4: '..C' })), [[4, 2], [5, 2]], lvl), 1);
  assert.equal(moveValue(board(rows({ 6: '..C' })), [[6, 2], [7, 2]], lvl), 1, 'l’ultima casella');
  assert.equal(moveValue(board(rows({ 3: '..0', 4: '00C' })), [[4, 2], [3, 2]], lvl), 0, 'sale di una e poi riscende: non serve a niente');
  const nap = board(rows({ ...BED, 5: '.00.0' }));
  assert.equal(moveValue(nap, [[5, 3], [5, 4]], lvl), 2);
});

// ---------- gatto ----------
test('gatto: una fila accanto lo disturba, una volta sola per colpo; alla terza libera le caselle', () => {
  const g = board(rows({ ...BED, 5: '..0000' }));
  const row = new Set([2, 3, 4, 5].map((c) => keyOf(5, c)));
  const first = clearStep(g, new Set(row));
  assert.equal(first.cat.hp, CAT_NAPS - 1, 'due caselle lo toccano, ma il colpo è uno');
  assert.deepEqual(new Set([g[6][3], g[6][4], g[7][3], g[7][4]].map((x) => x.hp)), new Set([CAT_NAPS - 1]));
  assert.equal(first.removed.length, 4, 'il gatto non si raccoglie');
  const refill = () => { const f = board(EMPTY); for (const { r, c } of collapse(g).holes) g[r][c] = f[r][c]; };
  refill();
  assert.equal(g[6][3].t, CAT, 'non cade e non si sposta');
  assert.equal(clearStep(g, new Set(row)).cat.hp, 1);
  refill();
  assert.equal(clearStep(g, new Set(row)).cat.hp, 0);
  assert.deepEqual([g[6][3], g[6][4], g[7][3], g[7][4]], [null, null, null, null]);
  assert.equal(collapse(g).holes.length, 4 + 4);
});

test('gatto: in partita è uno solo su quattro caselle, e si conta lo stesso una volta', () => {
  const g = board(rows(BED)), cat = g[6][3];
  g[6][4] = g[7][3] = g[7][4] = cat;
  assert.equal(clearStep(g, new Set([keyOf(5, 3), keyOf(6, 2), keyOf(7, 5)])).cat, cat);
  assert.equal(cat.hp, CAT_NAPS - 1);
});

test('gatto: lo sentono Forno e Bomba che gli arrivano addosso, non una fila in diagonale', () => {
  const far = board(rows({ ...BED, 5: '000' }));
  assert.equal(clearStep(far, new Set([0, 1, 2].map((c) => keyOf(5, c)))).cat, null);
  const fire = board(rows(BED)); fire[2][4].sp = 'fire';
  assert.equal(clearStep(fire, new Set([keyOf(2, 4)])).cat.hp, CAT_NAPS - 1);
  const bomb = board(rows({ ...BED, 5: '.....B' }));
  assert.equal(clearStep(bomb, new Set([keyOf(5, 5)])).cat.hp, CAT_NAPS - 1);
  assert.equal(canMove(bomb[6][3]), false);
  assert.equal(findMoves(board(rows(BED))).length, 0);
});

test('gatto e caffè: il carbone non li brucia, la rimescolata li lascia dove sono', () => {
  const g = board(rows({ ...BED, 5: '...K', 4: '...C' }));
  g[5][2].lock = g[5][4].lock = true;
  assert.equal(spreadCoal(g, rng(3)), null);
  const d = board(rows({ ...BED, 0: '...C' })), r = rng(9), types = [0, 1, 2, 3, 4, 5];
  assert.equal(reshuffle(d, () => types[Math.floor(r() * 6)]), true);
  assert.equal(d[0][3].t, CUP);
  assert.ok(validGrid(d));
  assert.ok(findMove(d));
});

test('validGrid: il gatto solo al suo posto e intero, il caffè dove capita', () => {
  const ok = (g) => validGrid(JSON.parse(JSON.stringify(g)));
  const full = () => board(rows({ ...BED, 0: '...C' }));
  assert.equal(ok(full()), true);
  assert.equal(ok(full().map((row) => row.map(plainCell))), true);
  const wrong = [
    (g) => { g[3][3].t = 94; }, // un numero che non è niente
    (g) => { g[7][4] = board(EMPTY)[7][4]; }, // gatto a metà
    (g) => { g[7][4].hp = 1; },
    (g) => { for (const row of g) for (const x of row) if (x.t === CAT) x.hp = 0; },
    (g) => { g[2][2] = { ...g[6][3] }; g[7][4] = board(EMPTY)[7][4]; }, // un pezzo altrove
  ];
  wrong.forEach((f, i) => { const g = full(); f(g); assert.equal(ok(g), false, `caso ${i + 1}`); });
});

test('ordini: il caffè arriva al sedicesimo e il gatto al ventesimo, da soli; mai nell’Ora di punta', () => {
  const first = (k) => LEVELS.findIndex((l) => l[k]), alone = (i, k) => ['locks', 'dough', 'coal', 'cat', 'cups', 'make'].filter((x) => LEVELS[i][x]).join() === k;
  assert.deepEqual([first('cups'), first('cat')], [15, 19]);
  assert.ok(alone(15, 'cups') && alone(19, 'cat'), 'una novità si impara senza altro attorno');
  assert.ok(!RUSH.cups && !RUSH.cat);
  for (const l of LEVELS) {
    assert.ok(goalsOf(l, {}, {}, board(EMPTY)).length <= 6, `${l.pizza}: troppi obiettivi per una riga sola`);
    assert.ok(!l.cook || l.dough, `${l.pizza}: non c'è impasto da cuocere`);
  }
});
