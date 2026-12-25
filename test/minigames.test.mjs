import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seeded } from '../src/progress.js';
import {
  MINIS, KINDS, miniStars, bonusMini, ovenRound, ovenJudge, memoRound, memoJudge, quickMoves, QUICK, OVEN_ROUNDS, MEMO_ROUNDS,
  catchSetup, catchStart, catchStep, catchOver, CATCH_Y, CATCH_MS, spinToss, spinJudge, SPIN_TOSSES,
} from '../src/minigames.js';
import { LEVELS, T, COAL } from '../src/data.js';
import { newBoard, placeBell, countBells, plainCell, validGrid, spreadCoal } from '../src/rules.js';

test('bonus: ogni 5 ordini serviti per la prima volta, tutti i giochi a turno', () => {
  assert.deepEqual([4, 9, 14, 19, 24].map((i) => bonusMini(i, i, true)), [...KINDS, KINDS[0]]);
  assert.equal(bonusMini(4, 10, true), null); // rigiocato: niente bonus
  assert.equal(bonusMini(3, 3, true), null);
  assert.equal(bonusMini(4, 4, false), null); // mini giochi spenti
});

test('forno: più veloce e più stretto a ogni pizza, zona sempre dentro il termometro', () => {
  const rnd = seeded(7);
  let prev = null;
  for (let i = 0; i < OVEN_ROUNDS; i++) {
    const r = ovenRound(i, rnd);
    assert.ok(r.center - r.width / 2 > 0 && r.center + r.width / 2 < 1);
    if (prev) { assert.ok(r.sweep < prev.sweep); assert.ok(r.width < prev.width); }
    prev = r;
  }
});

test('forno: perfetta al centro, buona nella zona, cruda o bruciata fuori', () => {
  const r = { sweep: 1000, width: 0.24, center: 0.6 };
  assert.deepEqual(ovenJudge(r, 0.6), { verdict: 'perfetta', points: 2 });
  assert.deepEqual(ovenJudge(r, 0.7), { verdict: 'buona', points: 1 });
  assert.deepEqual(ovenJudge(r, 0.3), { verdict: 'cruda', points: 0 });
  assert.deepEqual(ovenJudge(r, 0.9), { verdict: 'bruciata', points: 0 });
  assert.equal(MINIS.oven.max, 2 * OVEN_ROUNDS);
});

test('comanda: gli ingredienti voluti sono tra gli 8 sul bancone, tutti diversi', () => {
  const rnd = seeded(3);
  let max = 0;
  for (let i = 0; i < MEMO_ROUNDS; i++) {
    const r = memoRound(i, rnd);
    assert.equal(r.want.length, 3 + i);
    assert.equal(r.options.length, 8);
    assert.equal(new Set(r.options).size, 8);
    for (const t of r.want) assert.ok(r.options.includes(t));
    max += r.want.length;
  }
  assert.equal(MINIS.memo.max, max);
});

test('comanda: un punto per ingrediente giusto', () => {
  const r = { want: [1, 2, 3], options: [1, 2, 3, 4, 5, 6, 7, 8] };
  assert.deepEqual(memoJudge(r, [1, 2, 3]), { points: 3, right: [1, 2, 3], wrong: [], missed: [] });
  assert.deepEqual(memoJudge(r, [1, 5, 3]), { points: 2, right: [1, 3], wrong: [5], missed: [2] });
});

test('stelle dei mini giochi', () => {
  assert.equal(miniStars('oven', 0), 0);
  assert.equal(miniStars('oven', 6), 2);
  assert.equal(miniStars('oven', 10), 3);
  assert.equal(miniStars('memo', 12), 1);
  assert.equal(miniStars('memo', 18), 3);
});

test('campanello: giro veloce di ogni gioco, fino a 2 mosse in più', () => {
  assert.deepEqual([0, 1, 2].map((p) => quickMoves('oven', p)), [0, 1, 2]);
  assert.deepEqual([0, 1, 2, 3].map((p) => quickMoves('memo', p)), [0, 0, 1, 2]);
  assert.deepEqual(Object.keys(QUICK), KINDS);
  for (const k of KINDS) assert.equal(quickMoves(k, MINIS[k].max), 2);
});

test('prendi al volo: si prende solo vicino alla pizza, i giusti +1, gli intrusi -1 ma mai sotto zero', () => {
  const s0 = { ...catchStart({ want: [1, 2, 3], bad: ['coal', 4] }), next: 1e9 };
  const near = (good, x) => ({ ...s0, items: [{ id: 1, x, y: CATCH_Y - 0.01, v: 1, good, t: good ? 1 : 'coal' }] });
  assert.equal(catchStep(near(true, 0.5), 50, 0.55).score, 1);
  assert.equal(catchStep(near(true, 0.9), 50, 0.5).score, 0); // lontano: cade
  assert.equal(catchStep(near(false, 0.5), 50, 0.5).score, 0);
  assert.equal(catchStep({ ...near(false, 0.5), score: 3 }, 50, 0.5).score, 2);
});

test('prendi al volo: in 20 secondi cadono abbastanza ingredienti per le 3 stelle, poi finisce', () => {
  const rnd = seeded(4);
  let s = catchStart(catchSetup(rnd));
  let good = 0;
  while (!catchOver(s) && s.t < CATCH_MS + 5000) { const before = s.id; s = catchStep(s, 16, 0.5, rnd); if (s.id > before && s.items[s.items.length - 1].good) good++; }
  assert.ok(catchOver(s));
  assert.ok(good >= MINIS.catch.stars[2], `solo ${good} ingredienti giusti`);
  assert.ok(good <= MINIS.catch.max);
});

test('fai girare: si prende sul pugno, non prima e non dopo', () => {
  const t = spinToss(0);
  assert.equal(spinJudge(t, 0.99).points, 2);
  assert.equal(spinJudge(t, 0.9).points, 1);
  assert.equal(spinJudge(t, 0.5).verdict, 'troppo presto');
  assert.equal(spinJudge(t, 1.01).verdict, 'caduta');
  assert.ok(spinToss(SPIN_TOSSES - 1).period < t.period);
  assert.equal(MINIS.spin.max, 2 * SPIN_TOSSES);
});

test('campanello: solo su un ingrediente normale, e sopravvive al salvataggio', () => {
  const grid = newBoard({ ...LEVELS[6], locks: 4 }, seeded(9));
  const x = placeBell(grid, seeded(2));
  assert.ok(x && x.bell && !x.sp && !x.lock && x.t < T.length);
  assert.equal(countBells(grid), 1);
  const saved = JSON.parse(JSON.stringify(grid.map((row) => row.map(plainCell))));
  assert.equal(validGrid(saved), true);
  assert.equal(countBells(saved), 1);
  assert.equal('bell' in plainCell({ t: 1 }), false); // le celle normali restano come prima
  // vecchi salvataggi con un campanello finito sotto il carbone: la partita resta, il campanello sparisce
  saved[0][0] = { ...saved[0][0], t: COAL, hp: 1, bell: true };
  assert.equal(validGrid(saved), true);
  assert.equal('bell' in plainCell(saved[0][0]), false);
  saved[0][0] = { ...saved[0][0], bell: 'si' };
  assert.equal(validGrid(saved), false);
});

test('il carbone non brucia l’ingrediente col campanello', () => {
  const grid = newBoard(LEVELS[0], seeded(3)).map((row) => row.map(plainCell));
  grid[0][0] = { t: COAL, sp: null, hp: 1, lock: false };
  grid[0][1].bell = true;
  for (const x of [grid[0][1], grid[1][0]]) { x.sp = null; x.lock = false; }
  grid[1][0].bell = true; // anche l'altro vicino: non resta niente da bruciare
  assert.equal(spreadCoal(grid, () => 0), null);
  delete grid[1][0].bell;
  assert.equal(spreadCoal(grid, () => 0), grid[1][0]);
  assert.equal(grid[0][1].bell, true);
});
