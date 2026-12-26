import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT, LEVELS } from '../src/data.js';
import { newBoard } from '../src/rules.js';
import {
  emptyProgress, sanitize, recordWin, totalStars, totalScore,
  dayKey, dayNumber, isDay, seeded, dailyLevel, dailyDone, dailyStreak, recordDaily, recordRush, dailyCoins, untilTomorrow,
  TROPHIES, checkTrophies, servedRecipes, bestStars, bestScore, recordMini, patience, recordLoss, dice, dailyLuck,
  freeStars, nextWork, canWork, doWork,
} from '../src/progress.js';
import { WORKS, ALL_DONE, capital } from '../src/works.js';
import { una, laSua, servita, midName } from '../src/words.js';

const current = () => ({ lvlIdx: 6, score: 120, moves: 9, extra: 2, got: { 0: 5, 8: 2 }, nonnoCount: 0, made: { fire: 1, bomb: 0, pala: 0 }, burn: 2, bells: 1, sinceBell: 3, grid: newBoard(LEVELS[6]) });

test('sanitize: scarta la spazzatura', () => {
  assert.equal(sanitize(null), null);
  assert.equal(sanitize('ciao'), null);
  assert.equal(sanitize({ unlocked: -1 }), null);
  assert.equal(sanitize({ unlocked: 1.5 }), null);
});

test('sanitize: converte il vecchio salvataggio { lvlIdx, score }', () => {
  assert.deepEqual(sanitize({ lvlIdx: 3, score: 4000 }), { ...emptyProgress(), unlocked: 3, current: null });
});

test('sanitize: tiene solo stelle e record validi', () => {
  const p = sanitize({ unlocked: 2, stars: { 0: 3, 1: 7, x: 2 }, best: { 0: 900, 1: -5 } });
  assert.deepEqual(p.stars, { 0: 3 });
  assert.deepEqual(p.best, { 0: 900 });
  assert.equal(p.current, null);
});

test('sanitize: un salvataggio senza gettoni ne riceve 3 più uno per stella', () => {
  const old = sanitize({ unlocked: 2, stars: { 0: 3, 1: 2 }, best: {} });
  assert.equal(old.coins, 8);
  assert.deepEqual(old.stats, emptyProgress().stats);
  assert.deepEqual(old.trophies, {});
  assert.deepEqual(old.daily, { last: null, streak: 0 });
  assert.equal(old.rush, 0);
  assert.equal(sanitize({ unlocked: 2, stars: { 0: 3 }, best: {}, coins: 0 }).coins, 0);
  assert.equal(sanitize({ unlocked: 0, daily: { last: 'ieri', streak: 9 } }).daily.streak, 0);
});

test('sanitize: la partita in corso passa per JSON e torna uguale', () => {
  const cur = { ...current(), mode: 'level', day: null };
  const p = sanitize(JSON.parse(JSON.stringify({ ...emptyProgress(), unlocked: 6, current: cur })));
  assert.deepEqual(p.current, cur);
  const daily = { ...current(), mode: 'daily', day: '2026-11-15', lvlIdx: dailyLevel('2026-11-15').idx };
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify({ ...emptyProgress(), current: daily }))).current, daily);
});

test('sanitize: partita in corso rotta = nessuna partita, ma i progressi restano', () => {
  const broken = [
    { ...current(), moves: 0 },
    { ...current(), moves: 999 },
    { ...current(), grid: [] },
    { ...current(), score: 'tanti' },
    { ...current(), mode: 'daily', day: 'domani' },
  ];
  for (const cur of broken) {
    const p = sanitize({ unlocked: 6, stars: { 0: 2 }, best: {}, current: cur });
    assert.equal(p.current, null);
    assert.equal(p.unlocked, 6);
    assert.deepEqual(p.stars, { 0: 2 });
  }
});

test('sanitize: la partita con il gatto e il caffè si riprende dov’era', () => {
  const grid = newBoard(LEVELS[27]), cur = { ...current(), mode: 'level', day: null, lvlIdx: 27, grid };
  for (const row of grid) for (const x of row) if (x.t === CAT) x.hp = 1;
  const p = sanitize(JSON.parse(JSON.stringify({ ...emptyProgress(), unlocked: 27, current: cur })));
  assert.deepEqual(p.current, cur);
  grid[6][3].hp = 2; // un gatto sveglio a metà non esiste
  assert.equal(sanitize({ ...emptyProgress(), unlocked: 27, current: cur }).current, null);
});

test('recordWin: sblocca il prossimo, tiene il meglio, un gettone per stella nuova', () => {
  let { progress: p, record, gained } = recordWin(emptyProgress(), 0, 2, 500);
  assert.equal(record, true);
  assert.equal(gained, 2);
  assert.deepEqual(p, { ...emptyProgress(), unlocked: 1, stars: { 0: 2 }, best: { 0: 500 }, coins: 5 });
  ({ progress: p, record, gained } = recordWin(p, 0, 1, 300)); // rigiocato peggio
  assert.equal(record, false);
  assert.equal(gained, 0);
  assert.equal(p.coins, 5);
  ({ progress: p, record, gained } = recordWin(p, 0, 3, 800)); // rigiocato meglio: stella nuova + record
  assert.equal(record, true);
  assert.equal(gained, 2);
  ({ progress: p, record, gained } = recordWin(p, 0, 3, 900)); // già 3 stelle, solo record
  assert.equal(gained, 1);
  ({ progress: p, record, gained } = recordWin(p, 0, 3, 100)); // niente record
  assert.equal(gained, 0);
  ({ progress: p } = recordWin(p, 1, 1, 200)); // primo servizio: solo la stella
  assert.equal(p.unlocked, 2);
  assert.equal(p.coins, 9);
  assert.equal(totalStars(p), 4);
  assert.equal(totalScore(p), 1100);
});

test('pizza del giorno: stessa per tutti nello stesso giorno, cambia nei giorni', () => {
  const a = dailyLevel('2026-11-15'), b = dailyLevel('2026-11-15');
  assert.deepEqual(a, b);
  assert.equal(a.lvl.daily, true);
  assert.deepEqual(newBoard(a.lvl, seeded(a.seed)), newBoard(b.lvl, seeded(b.seed)));
  const month = new Set();
  for (let d = 1; d <= 30; d++) month.add(dailyLevel(`2026-11-${String(d).padStart(2, '0')}`).idx);
  assert.ok(month.size >= 8, `solo ${month.size} pizze diverse in un mese`);
});

test('dayKey usa la data locale', () => {
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(dayNumber('2026-03-01') - dayNumber('2026-02-28'), 1);
  assert.equal(isDay('2026-11-15'), true);
  assert.equal(isDay('15/11/2026'), false);
});

test('recordDaily: serie di giorni e gettoni, una volta al giorno', () => {
  let p = recordDaily(emptyProgress(), '2026-11-14');
  assert.deepEqual(p.daily, { last: '2026-11-14', streak: 1 });
  assert.equal(p.coins, 5);
  assert.equal(recordDaily(p, '2026-11-14'), p); // già fatta oggi
  assert.equal(dailyStreak(p, '2026-11-15'), 1); // ieri sì, oggi non ancora
  p = recordDaily(p, '2026-11-15');
  assert.deepEqual(p.daily, { last: '2026-11-15', streak: 2 });
  assert.equal(dailyDone(p, '2026-11-15'), true);
  assert.equal(dailyStreak(p, '2026-11-17'), 0); // saltato un giorno
  p = recordDaily(p, '2026-11-17');
  assert.equal(p.daily.streak, 1);
  p = recordDaily(p, '2026-12-01');
  assert.equal(recordDaily(p, '2026-12-02').daily.streak, 2); // cambio di mese
});

test('recordDaily: tre gettoni in più ogni 7 giorni di fila', () => {
  assert.equal(dailyCoins(1), 2);
  assert.equal(dailyCoins(7), 5);
  assert.equal(dailyCoins(14), 5);
  let p = emptyProgress();
  for (let d = 1; d <= 7; d++) p = recordDaily(p, `2026-11-0${d}`);
  assert.equal(p.daily.streak, 7);
  assert.equal(p.coins, 3 + 6 * 2 + 5);
});

test('recordRush: un gettone solo se batti il record', () => {
  let { progress: p, record, gained } = recordRush(emptyProgress(), 1200);
  assert.equal(record, true);
  assert.equal(gained, 1);
  assert.equal(p.rush, 1200);
  ({ progress: p, record, gained } = recordRush(p, 1200));
  assert.equal(record, false);
  assert.equal(gained, 0);
  assert.equal(p.coins, 4);
  ({ record } = recordRush(emptyProgress(), 0));
  assert.equal(record, false);
});

test('traguardi: una volta sola, con i gettoni, e sopravvivono al salvataggio', () => {
  let p = { ...emptyProgress(), stats: { ...emptyProgress().stats, served: 10, combo: 5 } };
  let { progress, won } = checkTrophies(p);
  assert.deepEqual(won.map((t) => t.id).sort(), ['combo5', 'first', 'served10']);
  assert.equal(progress.coins, 3 + 1 + 2 + 2);
  ({ won } = checkTrophies(progress));
  assert.equal(won.length, 0);
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify({ ...progress, trophies: { ...progress.trophies, finto: true } }))).trophies, progress.trophies);
  assert.equal(new Set(TROPHIES.map((t) => t.id)).size, TROPHIES.length);
});

test('ricettario: i giri successivi contano come la stessa pizza', () => {
  const n = LEVELS.length;
  const p = { ...emptyProgress(), stars: { 0: 2, [n]: 3, 1: 1 }, best: { 0: 500, [n]: 900 } };
  assert.equal(servedRecipes(p), 2);
  assert.equal(bestStars(p, 0), 3);
  assert.equal(bestScore(p, 0), 900);
  assert.equal(bestStars(p, 5), 0);
});

test('serie più lunga della pizza del giorno', () => {
  let p = emptyProgress();
  for (const d of ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-05']) p = recordDaily(p, d);
  assert.equal(p.daily.streak, 1);
  assert.equal(p.stats.streak, 3);
});

test('mini giochi: record e un gettone per stella, e sopravvivono al salvataggio', () => {
  let { progress: p, record, gained } = recordMini(emptyProgress(), 'oven', 9, 3);
  assert.equal(record, true);
  assert.equal(gained, 3);
  assert.equal(p.coins, 6);
  ({ progress: p, record, gained } = recordMini(p, 'oven', 7, 2));
  assert.equal(record, false);
  assert.equal(gained, 2);
  assert.deepEqual(p.mini.best, { ...emptyProgress().mini.best, oven: 9 });
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify(p))).mini, p.mini);
  assert.deepEqual(sanitize({ unlocked: 1, mini: { best: { oven: 999, memo: 'x' }, day: '2026-12-06', coins: 2 } }).mini, emptyProgress().mini);
});

test('conto alla rovescia fino a mezzanotte', () => {
  assert.equal(untilTomorrow(new Date(2026, 11, 12, 18, 40)), '5 h 20 min');
  assert.equal(untilTomorrow(new Date(2026, 11, 12, 22, 0)), '2 h');
  assert.equal(untilTomorrow(new Date(2026, 11, 31, 23, 48)), '12 min');
  assert.equal(untilTomorrow(new Date(2026, 11, 12, 23, 59, 30)), 'meno di un minuto');
});

test('partita in corso salvata prima dei campanelli: conto a zero', () => {
  const { bells, sinceBell, ...old } = current();
  const cur = sanitize({ ...emptyProgress(), unlocked: 6, current: { ...old, mode: 'level' } }).current;
  assert.equal(cur.bells, 0);
  assert.equal(cur.sinceBell, 0);
  assert.equal(sanitize({ ...emptyProgress(), unlocked: 6, current: { ...current(), mode: 'level', bells: -1 } }).current.bells, 0);
});

test('pazienza: mosse in più dopo 3 e 6 sconfitte di fila sullo stesso ordine, finché non lo servi', () => {
  let p = emptyProgress();
  const gifts = [];
  for (let i = 0; i < 7; i++) { gifts.push(patience(p, 4)); p = recordLoss(p, 4); }
  assert.deepEqual(gifts, [0, 0, 0, 3, 3, 3, 5]);
  assert.equal(patience(p, 5), 0, 'vale solo per quell’ordine');
  assert.equal(recordLoss(p, 4, -1).fails[4], 6);
  assert.equal(recordLoss(emptyProgress(), 4, -1).fails[4], 0, 'mai sotto zero');
  p = recordWin(p, 4, 1, 900).progress;
  assert.equal(patience(p, 4), 0);
  assert.deepEqual(p.fails, {});
});

test('sanitize: tiene le sconfitte di fila; i salvataggi vecchi non le hanno', () => {
  assert.deepEqual(sanitize({ unlocked: 5, fails: { 4: 2, 5: -1, x: 3 } }).fails, { 4: 2 });
  assert.deepEqual(sanitize({ unlocked: 5 }).fails, {});
});

test('dadi: ripartono esattamente da dove erano, e semi vicini danno serie diverse', () => {
  const a = dice(42), first = [a(), a(), a()];
  assert.ok(first.every((x) => x >= 0 && x < 1));
  const b = dice(a.state);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  const near = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => Math.floor(dice(s)() * 6));
  assert.ok(new Set(near).size > 2);
  // tutti i numeri escono più o meno lo stesso numero di volte
  const d = dice(7), n = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 6000; i++) n[Math.floor(d() * 6)]++;
  assert.ok(n.every((x) => x > 850 && x < 1150), n.join());
});

test('fortuna del giorno: si salva con la partita, e se è rovinata si riparte da quella del mattino', () => {
  const luck = dailyLuck(1234567890);
  luck.cols[3](); luck.any();
  const day = '2026-12-24', states = luck.states();
  const cur = { ...current(), mode: 'daily', day, grid: newBoard(dailyLevel(day).lvl) };
  assert.deepEqual(sanitize({ unlocked: 5, current: { ...cur, luck: states } }).current.luck, states);
  assert.equal(dailyLuck(1234567890, states).cols[3](), luck.cols[3]());
  for (const bad of [undefined, null, [], [1, 2], states.map(String), states.map(() => 2 ** 40), states.map(() => 0.5)]) {
    assert.equal('luck' in sanitize({ unlocked: 5, current: { ...cur, luck: bad } }).current, false);
  }
  // negli ordini normali non c'è
  assert.equal('luck' in sanitize({ unlocked: 7, current: { ...current(), luck: states } }).current, false);
});

test('testi: accordi con il nome della pizza e del cliente', () => {
  const lvl = (name) => LEVELS.find((l) => l.pizza === name);
  assert.equal(una(lvl('Diavola')), 'una Diavola');
  assert.equal(una(lvl('Ortolana')), 'un’Ortolana');
  assert.equal(una(lvl('Calzone')), 'un Calzone');
  assert.equal(laSua(lvl('Napoli')), 'la sua Napoli');
  assert.equal(laSua(lvl('Calzone')), 'il suo Calzone');
  assert.equal(servita(lvl('Bufalina')), 'Bufalina servita');
  assert.equal(servita(lvl('Calzone')), 'Calzone servito');
  assert.equal(midName('Il dottor Rossi'), 'il dottor Rossi');
  assert.equal(midName('Lo Chef stellato'), 'lo Chef stellato');
  assert.equal(midName('Luca (fuorisede)'), 'Luca (fuorisede)');
  assert.equal(midName('Lucia la fiorista'), 'Lucia la fiorista');
});

test('ogni cliente ha tutte le sue battute, abbastanza corte da stare sulla comanda', () => {
  for (const l of LEVELS) for (const k of ['hi', 'half', 'low', 'win', 'lose']) {
    assert.ok(l[k] && l[k].length <= 56, `${l.who}: ${k}`);
  }
});

// ---------- la pizzeria ----------
const starred = (n) => ({ ...emptyProgress(), unlocked: Math.ceil(n / 3), stars: Object.fromEntries(Array.from({ length: Math.ceil(n / 3) }, (_, i) => [i, Math.min(3, n - i * 3)])) });

test('pizzeria: i lavori si fanno in ordine e si pagano con le stelle, che agli ordini restano', () => {
  let p = starred(2);
  assert.equal(freeStars(p), 2);
  assert.equal(nextWork(p).id, 'clean');
  p = doWork(p);
  assert.deepEqual(p.works, { clean: true });
  assert.equal(totalStars(p), 2, 'le stelle degli ordini non si toccano');
  assert.equal(freeStars(p), 1);
  assert.equal(nextWork(p).id, 'lights');
  assert.equal(canWork(p), false, 'le luci costano 2');
  assert.equal(doWork(p), p, 'senza stelle non succede niente');
  p = recordWin(p, 1, 1, 100).progress;
  assert.equal(canWork(p), true);
});

test('pizzeria: la prima stella basta per cominciare, e servendo tutti gli ordini si finisce', () => {
  assert.equal(WORKS[0].cost, 1);
  const total = WORKS.reduce((n, w) => n + w.cost, 0);
  assert.ok(total <= LEVELS.length * 2, `costa ${total}: con due stelle a ordine non si finisce in un giro`);
  let p = starred(total), n = 0;
  while (canWork(p)) { p = doWork(p); n++; }
  assert.equal(n, WORKS.length);
  assert.equal(nextWork(p), null);
  assert.equal(freeStars(p), 0);
  assert.equal(doWork(p), p);
  const { won } = checkTrophies(p);
  assert.ok(won.some((t) => t.id === 'room'), 'pizzeria finita: arriva il traguardo');
  assert.ok(!checkTrophies(starred(total)).won.some((t) => t.id === 'room'));
});

test('pizzeria: il salvataggio tiene i lavori veri, e chi giocava da prima parte da capo con le sue stelle', () => {
  const saved = JSON.parse(JSON.stringify({ ...starred(9), works: { clean: true, lights: 'sì', piscina: true } }));
  assert.deepEqual(sanitize(saved).works, { clean: true });
  delete saved.works;
  const old = sanitize(saved);
  assert.deepEqual(old.works, {});
  assert.equal(freeStars(old), 9);
  // Mai sotto zero, nemmeno con un salvataggio strano.
  assert.equal(freeStars({ ...emptyProgress(), works: { sign: true } }), 0);
});

test('pizzeria: ogni lavoro ha i suoi testi, abbastanza corti da stare nel foglio', () => {
  assert.equal(new Set(WORKS.map((w) => w.id)).size, WORKS.length);
  for (const w of WORKS) {
    assert.ok(w.ask.length <= 96 && w.done.length <= 96, `${w.id}: frase troppo lunga`);
    assert.ok(w.go.length <= 20, `${w.id}: pulsante troppo lungo`);
    assert.match(w.name, /^(il |lo |la |i |le |l’)/, `${w.id}: serve l'articolo`);
    for (const s of [w.ask, w.done, w.go, w.name]) assert.ok(!s.includes("'"), `${w.id}: apostrofo dritto in "${s}"`);
  }
  assert.ok(ALL_DONE.length <= 96);
  assert.equal(capital('l’insegna'), 'L’insegna');
});
