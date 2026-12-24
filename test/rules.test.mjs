import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, BOMB, DOUGH, COAL, LEVELS, T, levelFor } from '../src/data.js';
import {
  keyOf, findMatches, findMove, findMoves, planSpecials, clearStep, collapse,
  newBoard, reshuffle, starsFor, validGrid, commonType, canMove, comboClear, swapCells,
  spreadCoal, goalsOf, goalsDone, countMade, isMove, moveValue, usefulMove,
} from '../src/rules.js';

// Griglia da 8 righe di testo. Cifre = ingredienti, D = impasto crudo, K = carbone, P = Pala,
// lettere minuscole a-e = ingredienti 0-4 infarinati, '.' = riempitivo che non fa mai fila.
function board(rows) {
  let filler = 0;
  return rows.map((row, r) => [...row.padEnd(N, '.')].map((ch, c) => {
    if (ch === 'D') return { t: DOUGH, sp: null, hp: 2, lock: false };
    if (ch === 'K') return { t: COAL, sp: null, hp: 1, lock: false };
    if (ch === 'P') return { t: BOMB, sp: 'bomb', hp: 0, lock: false };
    if (ch >= 'a' && ch <= 'e') return { t: ch.charCodeAt(0) - 97, sp: null, hp: 0, lock: true };
    if (ch === '.') return { t: 10 + ((r * 2 + c + Math.floor(c / 2) + filler) % 5), sp: null, hp: 0, lock: false };
    return { t: +ch, sp: null, hp: 0, lock: false };
  }));
}
const EMPTY = ['', '', '', '', '', '', '', ''];
const rows = (o) => EMPTY.map((_, i) => o[i] || '');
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

test('findMatches: impasto e Pala non fanno fila', () => {
  assert.equal(findMatches(board(rows({ 0: 'DDD', 1: 'PPP' }))).length, 0);
});

test('findMatches: gli ingredienti infarinati contano', () => {
  assert.equal(findMatches(board(rows({ 0: '0a0' }))).length, 1);
});

test('findMove: trova lo scambio che chiude una fila', () => {
  const g = board(rows({ 0: '00.0' }));
  assert.deepEqual(findMove(g), [[0, 2], [0, 3]]);
});

test('findMove: non propone di spostare tessere bloccate', () => {
  assert.equal(findMove(board(rows({ 0: '00.a' }))), null); // l'unico 0 utile è infarinato
  assert.equal(findMove(board(rows({ 0: '00D0' }))), null); // in mezzo c'è l'impasto
});

test('findMove: la Pala si scambia con qualsiasi vicino spostabile', () => {
  const g = board(rows({ 0: 'P' }));
  assert.equal(findMoves(g).length, 2);
  const stuck = board(rows({ 0: 'PD', 1: 'a' }));
  assert.equal(findMove(stuck), null);
});

test('planSpecials: 3 niente, 4 Forno, 5 Pala, incrocio Pala', () => {
  const plan = (o, sw) => planSpecials(findMatches(board(rows(o))), sw);
  assert.equal(plan({ 0: '000' }).size, 0);
  assert.deepEqual([...plan({ 0: '0000' }).values()], ['row']);
  assert.deepEqual([...plan({ 0: '1', 1: '1', 2: '1', 3: '1' }).values()], ['col']);
  assert.deepEqual([...plan({ 0: '00000' }).values()], ['bomb']);
  const cross = plan({ 0: '000', 1: '0', 2: '0' });
  assert.deepEqual([...cross], [[keyOf(0, 0), 'bomb']]);
});

test('planSpecials: la speciale nasce dove hai scambiato', () => {
  const g = findMatches(board(rows({ 0: '0000' })));
  assert.deepEqual([...planSpecials(g, (r, c) => c === 3).keys()], [keyOf(0, 3)]);
});

test('findMove: due Forni vicini si possono scambiare anche senza fila', () => {
  const g = board(EMPTY);
  g[4][3].sp = 'row'; g[4][4].sp = 'col';
  assert.deepEqual(findMove(g), [[4, 3], [4, 4]]);
  g[4][4].lock = true;
  assert.equal(findMove(g), null);
});

// Scambia due celle e chiede a comboClear cosa succede, come fa il gioco.
function combo(g, r1, c1, r2, c2) {
  const a = g[r1][c1], b = g[r2][c2];
  swapCells(g, r1, c1, r2, c2);
  return comboClear(g, a, b, () => 0.1);
}

test('comboClear: scambio normale = null', () => {
  const g = board(EMPTY);
  assert.equal(combo(g, 0, 0, 0, 1), null);
  g[0][0].sp = 'row';
  assert.equal(combo(g, 0, 0, 0, 1), null); // un Forno solo non basta
});

test('comboClear: Forno + Forno fa la croce', () => {
  const g = board(EMPTY);
  g[4][3].sp = 'row'; g[4][4].sp = 'row';
  const res = combo(g, 4, 3, 4, 4);
  assert.equal(res.kind, 'cross');
  const out = clearStep(g, new Set(res.keys));
  assert.equal(out.beams.length, 2);
  assert.equal(out.removed.length, N + N - 1);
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
  g[0][1].sp = 'row';
  const res = combo(g, 0, 0, 0, 1);
  assert.equal(res.kind, 'fire');
  assert.equal(g[3][2].sp, 'row');
  assert.equal(g[6][5].sp, 'row');
  const out = clearStep(g, new Set(res.keys));
  assert.equal(out.beams.length, 3);
  assert.equal(out.removed.length, 3 * N);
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

test('clearStep: il Forno brucia tutta la riga, anche a catena', () => {
  const g = board(rows({ 2: '000' }));
  g[2][1].sp = 'row';
  g[2][6].sp = 'col';
  const res = clearStep(g, new Set([keyOf(2, 0), keyOf(2, 1), keyOf(2, 2)]));
  assert.equal(res.beams.length, 2);
  assert.equal(res.removed.length, N + N - 1);
  assert.ok(g[2].every((x) => x === null));
  assert.ok(g.every((row) => row[6] === null));
});

test('clearStep: la cella che diventa speciale resta, e perde la farina', () => {
  const g = board(rows({ 0: '0a00' }));
  const create = new Map([[1, 'row']]);
  const res = clearStep(g, new Set([0, 1, 2, 3]), create);
  assert.equal(res.removed.length, 3);
  assert.equal(g[0][1].sp, 'row');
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
  g[2][1].sp = 'row';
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
      assert.equal(flat.filter((x) => x.lock).length, lvl.flour || 0);
      assert.ok(flat.every((x) => x.t === DOUGH || x.t === COAL || lvl.types.includes(x.t)));
      assert.ok(g.slice(0, 3).flat().every((x) => x.t !== DOUGH));
    }
  }
});

test('reshuffle: lascia stare impasto e speciali, e trova una mossa', () => {
  const g = board(rows({ 0: 'D', 1: '.P' }));
  const r = rng(5), types = [0, 1, 2, 3, 4];
  assert.equal(reshuffle(g, () => types[Math.floor(r() * 5)]), true);
  assert.equal(g[0][0].t, DOUGH);
  assert.equal(g[1][1].sp, 'bomb');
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
  const ok = board(rows({ 0: 'DP0a' }));
  assert.equal(validGrid(ok), true);
  assert.equal(validGrid(null), false);
  assert.equal(validGrid(ok.slice(1)), false);
  const hole = board(EMPTY); hole[2][2] = null;
  assert.equal(validGrid(hole), false);
  const bad = board(EMPTY); bad[0][0].t = 55;
  assert.equal(validGrid(bad), false);
  const fake = board(EMPTY); fake[0][0].sp = 'bomb';
  assert.equal(validGrid(fake), false);
});

test('canMove', () => {
  const g = board(rows({ 0: 'Da0P' }));
  assert.deepEqual(g[0].slice(0, 4).map(canMove), [false, false, true, true]);
});

test('livelli: ingredienti richiesti presenti sulla scacchiera, dati completi', () => {
  LEVELS.forEach((l) => {
    for (const k in l.need) assert.ok(l.types.includes(+k), `${l.pizza}: manca ${k}`);
    for (const t of l.types) assert.ok(T[t], `${l.pizza}: tipo ${t} sconosciuto`);
    assert.equal(new Set(l.types).size, l.types.length);
    for (const f of ['pizza', 'face', 'who', 'hi', 'win', 'lose']) assert.ok(l[f]);
  });
});

test('levelFor: dal secondo giro crescono richieste, mosse e ostacoli', () => {
  const a = levelFor(0), b = levelFor(LEVELS.length);
  assert.equal(a, LEVELS[0]);
  assert.equal(b.need[0], 15);
  assert.equal(b.moves, a.moves + 2);
  assert.equal(b.flour, 1);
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

test('spreadCoal: brucia un ingrediente normale lì accanto, non speciali né infarinati', () => {
  const g = board(rows({ 0: 'Ka', 1: '2' }));
  g[1][0].sp = 'row';
  assert.equal(spreadCoal(g, rng(1)), null); // vicini: infarinato e Forno
  g[1][0].sp = null;
  const x = spreadCoal(g, rng(1));
  assert.equal(x, g[1][0]);
  assert.equal(x.t, COAL);
  assert.ok(validGrid(g));
});

test('goalsOf: ingredienti, impasto da cuocere, Forni e Pale', () => {
  const lvl = { need: { 0: 3 }, dough: 2, cook: true, make: { fire: 2, pala: 1 } };
  const g = board(rows({ 5: 'D', 6: 'D' }));
  let goals = goalsOf(lvl, { 0: 3 }, {}, g);
  assert.deepEqual(goals.map((x) => [x.id, x.left]), [['i0', 0], ['cook', 2], ['fire', 2], ['pala', 1]]);
  const made = countMade({}, [{ sp: 'row' }, { sp: 'col' }, { sp: 'bomb' }]);
  assert.deepEqual(made, { fire: 2, pala: 1 });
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
  g[6][2].sp = 'row'; g[6][3].sp = 'col';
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
