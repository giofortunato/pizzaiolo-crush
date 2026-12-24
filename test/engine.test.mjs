// Il motore (src/engine.js) gira qui senza telefono: animazioni, suoni e vibrazione sono finti e il tempo corre 40 volte più veloce.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';

const FAKE = {
  'react-native': `
    class Value { constructor(v) { this.v = v; } setValue(v) { this.v = v; } }
    const anim = () => ({ start(cb) { if (cb) cb({ finished: true }); }, stop() {} });
    export const Animated = { Value, timing: anim, spring: anim, parallel: anim, sequence: anim };`,
  './sound': 'const log = globalThis.soundLog; export const sfx = (n) => log.push(n); export const playMusic = (m) => log.push("musica " + m); export const stopMusic = () => log.push("silenzio"); export const prepareTrack = () => {};',
  './haptic': 'export const haptic = () => {};',
};
registerHooks({
  resolve(name, ctx, next) {
    if (FAKE[name]) return { url: 'fake:' + name, shortCircuit: true };
    return next(name.startsWith('.') && !/\.m?js$/.test(name) ? name + '.js' : name, ctx);
  },
  load(url, ctx, next) {
    return url.startsWith('fake:') ? { format: 'module', shortCircuit: true, source: FAKE[url.slice(5)] } : next(url, ctx);
  },
});
const log = globalThis.soundLog = []; // suoni e musiche chiesti dal motore, in ordine
const realTimeout = globalThis.setTimeout, realInterval = globalThis.setInterval, SPEED = 40;
globalThis.setTimeout = (f, ms = 0, ...a) => { const t = realTimeout(f, ms / SPEED, ...a); t.unref(); return t; };
globalThis.setInterval = (f, ms, ...a) => { const t = realInterval(f, ms / SPEED, ...a); t.unref(); return t; };
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
const sleep = (ms) => new Promise((r) => { realTimeout(r, ms); });
const until = async (ok, what) => { for (let i = 0; i < 2000; i++) { if (ok()) return; await sleep(2); } assert.fail('mai successo: ' + what); };

const { Game } = await import('../src/engine.js');
const { findMoves, findMove, isMove, plainCell, keyOf } = await import('../src/rules.js');
const { emptyProgress, sanitize, dailyLevel, patience } = await import('../src/progress.js');
const { N, COAL, LEVELS, LOGS } = await import('../src/data.js');
const { motion } = await import('../src/motion.js');

function start(progress = {}, open = (g) => g.startLevel(0)) {
  const saves = [];
  const g = new Game(() => {}, (d) => saves.push(JSON.parse(JSON.stringify(d))));
  g.progress = { ...emptyProgress(), ...progress };
  open(g);
  g.enter();
  g.begin();
  return { g, saves };
}
const swipe = (g, [[r1, c1], [r2, c2]]) => g.swipe({ r: r1, c: c1 }, r2 - r1, c2 - c1);
const cells = (g) => g.grid.map((row) => row.map((x) => x.t));
// Mette una griglia scritta a mano: numeri = ingredienti.
const lay = (g, rows) => { g.tiles.clear(); g.grid = rows.map((row, r) => row.map((t, c) => g.makeTile({ t }, r, c))); };
// Nessuna fila e nessuna mossa: ogni ingrediente è lontano dai suoi simili.
const flat = () => Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => (c + 2 * r) % 5));
const win = (g) => { g.got = { ...g.lvl.need }; };

test('una mossa fatta mentre i pezzi cadono non va persa', async () => {
  const { g } = start();
  // due file pronte e lontane: una in alto a sinistra, una in basso a destra
  const rows = flat();
  rows[0] = [0, 0, 1, 0, 2, 3, 4, 1];
  rows[7] = [3, 1, 2, 4, 3, 3, 0, 3];
  lay(g, rows);
  assert.ok(isMove(g.grid, 0, 2, 0, 3) && isMove(g.grid, 7, 6, 7, 7));
  const before = g.moves;
  swipe(g, [[0, 2], [0, 3]]);
  assert.ok(g.busy);
  swipe(g, [[7, 6], [7, 7]]); // la scacchiera è ancora in movimento
  assert.equal(g.queued.length, 2);
  assert.equal(g.moves, before);
  await until(() => !g.busy && !g.queued, 'seconda mossa');
  assert.equal(g.moves, before - 2);
});

test('la mossa in attesa si annulla se una delle due tessere sparisce, o se si va in pausa', async () => {
  const { g } = start();
  const rows = flat();
  rows[0] = [0, 0, 1, 0, 2, 3, 4, 1];
  lay(g, rows);
  const before = g.moves;
  swipe(g, [[0, 2], [0, 3]]);
  g.queued = [g.grid[0][0], g.grid[1][0]]; // la prima fa parte della fila che sta sparendo
  await until(() => !g.busy, 'fine mossa');
  assert.equal(g.queued, null);
  assert.equal(g.moves, before - 1);

  swipe(g, findMove(g.grid));
  g.queued = [g.grid[5][5], g.grid[5][6]];
  g.pause();
  assert.equal(g.queued, null);
  await until(() => !g.busy, 'fine mossa');
  assert.equal(g.moves, before - 2);
});

test('in pausa la scacchiera non risponde', async () => {
  const { g } = start();
  g.pause();
  const before = cells(g);
  swipe(g, findMove(g.grid));
  g.tap({ r: 0, c: 0 });
  await sleep(20);
  assert.deepEqual(cells(g), before);
  assert.equal(g.selected(), null);
  assert.equal(g.moves, g.startMoves);
});

test('due tocchi scambiano, e la scelta segue la tessera anche se cade', async () => {
  const { g } = start();
  const [[r1, c1], [r2, c2]] = findMove(g.grid);
  g.tap({ r: r1, c: c1 });
  assert.equal(g.selected(), g.grid[r1][c1]);
  g.tap({ r: r2, c: c2 });
  assert.equal(g.selected(), null);
  await until(() => !g.busy, 'fine mossa');
  assert.equal(g.moves, g.startMoves - 1);
  g.sel = g.grid[4][4];
  g.move(g.sel, 5, 4); g.grid[5][4] = g.sel; g.grid[4][4] = null;
  assert.equal(g.selected(), g.grid[5][4]);
  g.grid[5][4] = null;
  assert.equal(g.selected(), null);
});

test('dopo una vittoria si apre l’ordine seguente, dopo una sconfitta si riprova lo stesso', async () => {
  motion.reduce = true; // senza gran finale
  const { g } = start();
  win(g);
  g.checkEnd();
  await until(() => g.modal, 'finestra di vittoria');
  assert.equal(g.modal.type, 'win');
  g.next();
  assert.deepEqual([g.lvlIdx, g.modal.type], [1, 'start']);
  g.begin();
  g.moves = 0;
  g.checkEnd();
  await until(() => g.modal, 'finestra di sconfitta');
  assert.equal(g.modal.type, 'lose');
  g.retry();
  assert.deepEqual([g.lvlIdx, g.modal.type], [1, 'start']);
  motion.reduce = false;
});

test('i metodi usati dalle schermate esistono, e nessun dato della partita li copre', async () => {
  const { g } = start();
  swipe(g, findMove(g.grid));
  await until(() => !g.busy, 'fine mossa');
  assert.deepEqual(Object.keys(g).filter((k) => k in Game.prototype), []);
  const files = ['App.js', ...readdirSync(new URL('../src/', import.meta.url)).map((f) => 'src/' + f)].filter((f) => f.endsWith('.js'));
  const used = new Set(files.flatMap((f) => [...readFileSync(new URL('../' + f, import.meta.url), 'utf8').matchAll(/\bgame\.(\w+)\(/g)].map((m) => m[1])));
  assert.ok(used.size > 15);
  assert.deepEqual([...used].filter((k) => typeof g[k] !== 'function'), []);
});

// Gioca `n` mosse scelte sempre allo stesso modo e racconta com'è andata.
async function playDaily(day, n, snapAt = -1) {
  let { g, saves } = start({}, (x) => x.startDaily(day));
  const story = [];
  for (let i = 0; i < n && !g.over; i++) {
    if (i === snapAt) { // app chiusa e riaperta
      const saved = sanitize(saves.at(-1));
      g = new Game(() => {}, () => {});
      g.load(saved);
      g.begin();
    }
    const list = findMoves(g.grid);
    swipe(g, list[(i * 7) % list.length]);
    await until(() => !g.busy, 'fine mossa');
    story.push([g.score, g.moves, g.grid.map((row) => row.map(plainCell))]);
  }
  return story;
}

test('pizza del giorno: stesse mosse, stessa partita per tutti (anche chiudendo l’app a metà)', async () => {
  // un giorno con il carbone, per provare anche quello
  let d = 1;
  while (!(dailyLevel(`2026-12-${String(d).padStart(2, '0')}`).lvl.coal)) d++;
  const day = `2026-12-${String(d).padStart(2, '0')}`;
  const [a, b, c] = await Promise.all([playDaily(day, 9), playDaily(day, 9), playDaily(day, 9, 5)]);
  assert.ok(a.length > 5);
  assert.deepEqual(a, b);
  assert.deepEqual(a, c);
});

test('pizza del giorno: in ogni colonna cadono gli stessi ingredienti, qualunque mossa si faccia', () => {
  const drops = (order) => {
    const { g } = start({}, (x) => x.startDaily('2026-12-24'));
    const out = Array.from({ length: N }, () => []);
    for (const c of order) out[c].push(g.pick(c));
    return out;
  };
  const a = drops([0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7]);
  const b = drops([7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0, 0]);
  assert.deepEqual(a, b);
  assert.ok(new Set(a.map(String)).size > 4, 'le colonne sono diverse tra loro');
});

test('gran finale: le mosse avanzate diventano punti uno alla volta, senza cambiare il risultato', async () => {
  motion.reduce = false;
  const { g, saves } = start({ unlocked: 3 }, (x) => x.startLevel(1));
  g.moves = 9; g.extra = 2; g.score = 700; // 7 guadagnate, 2 regalate
  win(g);
  log.length = 0;
  g.guard(g.checkEnd());
  assert.ok(g.finale);
  assert.equal(saves.at(-1).best[1], 700 + 7 * 50, 'già salvato prima dello spettacolo');
  const stats = { ...g.progress.stats };
  await until(() => g.score > 700 && g.score < 1050, 'punti che salgono');
  assert.equal(g.canPause(), false);
  await until(() => g.modal, 'finestra di vittoria');
  assert.equal(g.modal.type, 'win');
  assert.equal(g.score, 1050);
  assert.deepEqual([g.modal.left, g.modal.gifts, g.modal.used, g.modal.bonus], [7, 2, g.startMoves + 2 - 9, 350]);
  assert.deepEqual(g.progress.stats, stats, 'i Forni dello spettacolo non contano nelle statistiche');
  assert.ok(log.includes('fire') && log.at(-1) === 'win');
  assert.ok(g.grid.flat().every(Boolean), 'scacchiera piena');
  assert.match(g.shareText(), /Ordine 2: Funghi e olive servita in 12 mosse ⭐⭐ \(1050 punti\)\nhttps:/);
});

test('gran finale: si salta con un tocco, e con "riduci movimento" non c’è', async () => {
  const run = async (tap) => {
    const { g } = start({ unlocked: 3 }, (x) => x.startLevel(1));
    g.moves = 12; g.score = 100;
    win(g);
    g.guard(g.checkEnd());
    if (tap) { await until(() => g.score > 100, 'primo Forno'); g.tap({ r: 3, c: 3 }); }
    await until(() => g.modal, 'finestra');
    return g;
  };
  const skipped = await run(true);
  assert.equal(skipped.score, 700);
  assert.equal(skipped.finale, null);
  motion.reduce = true;
  const calm = await run(false);
  motion.reduce = false;
  assert.equal(calm.score, 700);
  assert.equal(calm.moves, 12);
});

test('gran finale: uscendo a metà non resta niente in sospeso', async () => {
  const { g } = start({ unlocked: 3 }, (x) => x.startLevel(1));
  g.moves = 12; win(g);
  g.guard(g.checkEnd());
  await until(() => g.score > 0, 'primo Forno');
  g.leave();
  log.length = 0;
  await sleep(120);
  assert.equal(g.modal, null);
  assert.deepEqual(log, []);
  assert.equal(g.progress.unlocked, 3);
  assert.ok(g.progress.best[1]);
});

test('il cliente paziente: dopo tre sconfitte di fila regala mosse che non valgono stelle', async () => {
  const { g } = start({ unlocked: 13 }, (x) => x.startLevel(13));
  const lose = async () => { g.moves = 0; g.guard(g.checkEnd()); await until(() => g.modal, 'sconfitta'); };
  for (let i = 1; i <= 3; i++) {
    await lose();
    assert.equal(g.modal.type, 'lose');
    assert.equal(g.modal.gift, i === 3 ? 3 : 0);
    if (i < 3) { g.retry(); g.begin(); }
  }
  g.retry();
  assert.equal(g.gift, 3);
  assert.equal(g.moves, LEVELS[13].moves + 3);
  assert.equal(g.earned(), LEVELS[13].moves);
  g.begin();
  // con la legna quella sconfitta non vale più
  g.progress = { ...g.progress, coins: LOGS.cost };
  await lose();
  assert.equal(g.progress.fails[13], 4);
  g.addLogs();
  assert.equal(g.progress.fails[13], 3);
  // servito: si riparte da zero
  win(g);
  g.guard(g.checkEnd());
  await until(() => g.modal, 'vittoria');
  assert.equal(patience(g.progress, 13), 0);
});

test('gli attrezzi non fanno avanzare il carbone', async () => {
  const { g } = start({ unlocked: 11, coins: 20 }, (x) => x.startLevel(10));
  const rows = flat();
  rows[7][0] = COAL;
  lay(g, rows);
  g.grid[7][0].hp = 1;
  g.burn = 1;
  g.tool = 'knife';
  g.tap({ r: 0, c: 7 });
  await until(() => !g.busy, 'coltello');
  if (g.grid.flat().some((x) => x.t === COAL)) assert.equal(g.burn, 1);
  assert.equal(g.moves, g.startMoves);
});

test('ogni ingrediente tolto scoppia in briciole, ma non quando sono troppi in un colpo solo', async () => {
  const { g } = start();
  const pops = async (count) => {
    const seen = [], keys = Array.from({ length: count }, (_, i) => keyOf(Math.floor(i / N), i % N));
    let done = false;
    lay(g, flat());
    g.fx = (e) => seen.push(e.kind);
    g.clearSet(new Set(keys), new Map(), 1).then(() => { done = true; });
    await until(() => done, 'scoppio');
    return seen.filter((k) => k === 'pop').length;
  };
  assert.equal(await pops(3), 3);
  assert.equal(await pops(16), 16);
  assert.equal(await pops(24), 0);
});

test('Indietro su Android: pausa, di nuovo in partita, finestre che tornano agli ordini', async () => {
  const { g } = start();
  assert.equal(g.back(), null);
  assert.equal(g.modal.type, 'pause');
  assert.equal(g.back(), null);
  assert.equal(g.modal, null);
  g.startLevel(0);
  assert.equal(g.back(), 'map');
});

test('Indietro su Android: un trascinamento partito dal bordo resta una mossa', async () => {
  const { g } = start();
  const rows = flat();
  rows[3][1] = 0; rows[4][0] = 0; rows[5][1] = 0; // scambiando (4,0) e (4,1) nella colonna 1 si allineano tre pomodori
  rows[4][1] = 2;
  lay(g, rows);
  assert.ok(isMove(g.grid, 4, 0, 4, 1));
  g.cutSwipe({ r: 4, c: 0, moved: false });
  g.back();
  assert.equal(g.modal, null);
  assert.ok(g.busy);
  await until(() => !g.busy, 'mossa');
  // gesto già partito: l'indietro si ignora
  g.cutSwipe({ r: 2, c: 7, moved: true });
  g.back();
  assert.equal(g.modal, null);
  // tessera in mezzo alla scacchiera, o scambio senza effetto: è un vero "indietro"
  g.cutSwipe({ r: 2, c: 4, moved: false });
  g.back();
  assert.equal(g.modal.type, 'pause');
});

test('il cliente commenta una volta a metà ordine e una quando restano poche mosse', () => {
  const { g } = start();
  const said = [];
  const chat = () => { g.talk = null; g.chat(); if (g.talk) said.push(g.talk.text); };
  chat();
  g.got = Object.fromEntries(Object.entries(g.lvl.need).map(([k, n]) => [k, Math.ceil(n / 2)]));
  chat(); chat();
  g.moves = 3;
  chat(); chat();
  assert.deepEqual(said, [LEVELS[0].half, LEVELS[0].low]);
});

test('una spiegazione resta visibile: le frasi normali non la coprono, gli avvisi sì', () => {
  const { g } = start();
  g.say('Un Forno!', null, false, 5000);
  g.say('Bravo!');
  assert.equal(g.talk.text, 'Un Forno!');
  g.say('Attento al carbone!', null, true);
  assert.equal(g.talk.text, 'Attento al carbone!');
});

test('"riduci movimento": il suggerimento resta segnato e sparisce al primo tocco', () => {
  const { g } = start({ unlocked: 2 });
  motion.reduce = true;
  g.showHint();
  motion.reduce = false;
  assert.equal(g.hinted.length, 2);
  g.tap({ r: 7, c: 7 });
  assert.equal(g.hinted, null);
});

test('tornando a una partita lasciata a metà riparte la sua musica', () => {
  const { g } = start();
  g.leave();
  log.length = 0;
  g.enter();
  assert.deepEqual(log, ['musica ' + LEVELS[0].mood]);
});
