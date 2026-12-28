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
const { N, COAL, CUP, CAT, CAT_NAPS, PALA, BOMB, LEVELS, LOGS, PRAISE, BORED, SHOUTS } = await import('../src/data.js');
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
// Tutto quello che si dice da qui in poi, anche se un'altra frase lo copre subito.
const listen = (g) => { const said = [], say = g.say; g.say = (text, o) => { said.push(text); say.call(g, text, o); }; return said; };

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
  // un giorno come prima e uno con il gatto e i caffè, entrambi con il carbone
  const find = (ok) => { for (let d = 1; ; d++) { const day = new Date(Date.UTC(2026, 11, d)).toISOString().slice(0, 10); if (ok(dailyLevel(day).lvl)) return day; } };
  for (const day of [find((l) => l.coal && !l.cat && !l.cups), find((l) => l.coal && l.cat && l.cups)]) {
    const [a, b, c] = await Promise.all([playDaily(day, 9), playDaily(day, 9), playDaily(day, 9, 5)]);
    assert.ok(a.length > 5);
    assert.deepEqual(a, b);
    assert.deepEqual(a, c);
  }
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
  assert.deepEqual(g.progress.stats, stats, 'Forni e Bombe dello spettacolo non contano nelle statistiche');
  assert.deepEqual(log.filter((x) => !x.startsWith('pop')), ['silenzio', 'finale', 'silenzio', 'win'], 'la musica tace prima del botto');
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
  g.say('Un Forno!', { hold: 5000 });
  g.say('Bravo!');
  assert.equal(g.talk.text, 'Un Forno!');
  g.say('Attento al carbone!', { hot: true });
  assert.equal(g.talk.text, 'Attento al carbone!');
});

test('colpo grosso: il cliente esulta, la prima volta con la sua frase', () => {
  const { g } = start();
  g.say('Un Forno!', { hold: 5000 });
  g.cheer();
  assert.deepEqual([g.talk.text, g.mood()], ['Un Forno!', 'happy'], 'intanto fa la faccia, la frase resta per dopo');
  g.talk = null;
  g.cheer();
  assert.deepEqual([g.talk.text, g.talk.loud, g.mood()], [LEVELS[0].wow, true, 'happy']);
  g.say('Pomodoro: perfetto così!');
  assert.equal(g.talk.text, LEVELS[0].wow, 'una frase qualunque non copre l’esclamazione');
  g.talk = null;
  g.cheer();
  assert.ok(PRAISE.includes(g.talk.text));
});

test('dopo tre mosse che non gli servono il cliente si spazientisce, ma lo dice una volta sola', async () => {
  const { g } = start();
  const turn = async (...a) => { let ok = false; g.settle(...a).then(() => { ok = true; }); await until(() => ok, 'fine mossa'); };
  await turn(); await turn();
  assert.deepEqual([g.dull, g.mood()], [2, null]);
  await turn(false);
  assert.equal(g.dull, 2, 'gli attrezzi non contano');
  g.helped = true;
  await turn();
  assert.equal(g.dull, 0, 'una mossa utile lo calma');
  g.dull = 3; g.talk = null;
  g.chat();
  assert.ok(BORED.includes(g.talk.text));
  g.talk = null; g.look = null;
  g.chat();
  assert.deepEqual([g.talk, g.mood()], [null, 'bored'], 'la seconda volta fa solo la faccia');
});

test('faccia del cliente: preoccupata quando restano poche mosse, ma una reazione viene prima', () => {
  const { g } = start();
  assert.equal(g.mood(), null);
  g.moves = 3;
  assert.equal(g.mood(), 'worried');
  g.react('happy');
  assert.equal(g.mood(), 'happy');
});

test('quattro a quadrato: nasce una Bomba, si conta e la prima volta si spiega', async () => {
  const { g } = start();
  const rows = flat();
  // tre angoli del quadrato in alto a sinistra; il quarto arriva dalla casella accanto
  rows[0].splice(0, 3, 3, 4, 3); rows[1].splice(0, 3, 3, 3, 0);
  lay(g, rows);
  assert.ok(isMove(g.grid, 0, 1, 0, 2));
  swipe(g, [[0, 1], [0, 2]]);
  await until(() => g.made.bomb, 'Bomba');
  assert.deepEqual([g.made.bomb, g.progress.stats.bomb], [1, 1]);
  assert.match(g.talk.text, /^Una Bomba!/);
  assert.ok(g.grid.flat().some((x) => x && x.t === BOMB && x.sp === 'bomb'));
  await until(() => !g.busy, 'fine mossa');
});

test('la Bomba scambiata con un vicino scoppia tutto attorno, e il cliente esulta', async () => {
  const { g } = start();
  lay(g, flat());
  Object.assign(g.grid[4][3], { t: BOMB, sp: 'bomb' });
  log.length = 0;
  swipe(g, [[4, 3], [4, 4]]);
  await until(() => g.effects.some((e) => e.kind === 'blast'), 'scoppio');
  assert.deepEqual(g.effects.filter((e) => e.kind === 'blast').map((e) => [e.r, e.c, e.d]), [[4, 4, 2]]);
  assert.ok(g.effects.some((e) => e.kind === 'float' && e.text === '+420'), 'ventuno pezzi a venti punti l’uno');
  assert.ok(log.includes('boom'));
  assert.equal(g.talk.text, LEVELS[0].wow);
  await until(() => !g.busy, 'fine mossa');
  assert.ok(g.grid.every((row) => row.every((x) => x)), 'la scacchiera torna piena');
});

test('Pala e Bomba: l’ingrediente che serve di più diventa tutto Bombe, si vede, e poi scoppia', async () => {
  const { g } = start();
  lay(g, flat());
  g.got = { 0: 12, 1: 3, 2: 6 }; // manca solo la mozzarella
  Object.assign(g.grid[4][3], { t: PALA, sp: 'pala' });
  Object.assign(g.grid[4][4], { t: BOMB, sp: 'bomb' });
  const many = g.grid.flat().filter((x) => x.t === 1).length;
  swipe(g, [[4, 3], [4, 4]]);
  await until(() => g.talk && g.talk.text === SHOUTS.party, 'esclamazione');
  assert.equal(g.grid.flat().filter((x) => x && x.t === 1 && x.sp === 'bomb').length, many);
  await until(() => g.effects.some((e) => e.kind === 'blast'), 'scoppi');
  assert.equal(g.effects.filter((e) => e.kind === 'blast').length, many + 1, 'scoppia anche la Bomba usata');
  await until(() => !g.busy, 'fine mossa');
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

test('pizzeria: un lavoro spende le stelle, si salva subito e non tocca la partita lasciata a metà', async () => {
  const { g, saves } = start({ unlocked: 2, stars: { 0: 3, 1: 1 } }, (x) => x.startLevel(2));
  const m = findMoves(g.grid)[0];
  swipe(g, m);
  await until(() => !g.busy, 'mossa finita');
  const grid = cells(g), moves = g.moves;
  g.leave();
  const res = g.renovate();
  assert.equal(res.work.id, 'clean');
  assert.deepEqual(res.trophies, []);
  const last = saves.at(-1);
  assert.deepEqual(last.works, { clean: true });
  assert.equal(last.current.moves, moves);
  assert.deepEqual(last.current.grid.map((row) => row.map((x) => x.t)), grid);
  assert.equal(g.renovate().work.id, 'lights');
  const n = saves.length;
  assert.equal(g.renovate(), null, 'resta una stella: il forno ne vuole tre');
  assert.equal(saves.length, n, 'niente da salvare');
  assert.deepEqual(sanitize(saves.at(-1)).works, { clean: true, lights: true });
  g.reset();
  assert.deepEqual(saves.at(-1).works, {});
});

// ---------- caffè e gatto ----------
// Una griglia senza file né mosse, con quello che si vuole al suo posto: { 'riga,colonna': tipo }.
const table = (g, put = {}, base = flat()) => {
  g.tiles.clear();
  g.lay(base.map((row, r) => row.map((t, c) => plainCell({ t: put[`${r},${c}`] ?? t, hp: put[`${r},${c}`] === CAT ? CAT_NAPS : 0 }))));
};
const NAP = { '6,3': CAT, '6,4': CAT, '7,3': CAT, '7,4': CAT };
const full = (g) => g.grid.every((row) => row.every(Boolean)) && [...g.tiles.values()].every((t) => g.onBoard(t));

test('gatto: tre file accanto e se ne va, la scacchiera si riempie; intanto il conto si salva con la partita', async () => {
  let { g, saves } = start({ unlocked: 24 }, (x) => x.startLevel(19));
  // Una fila di pomodori sopra il gatto, da chiudere scambiando (4,5) e (5,5).
  const nap = () => { const f = flat(); f[5][3] = f[5][4] = f[4][5] = 0; f[5][5] = 1; f[5][2] = 2; f[5][6] = 3; return f; };
  table(g, NAP, nap());
  const cat = g.grid[6][3];
  assert.equal(g.grid[7][4], cat, 'è una tessera sola');
  assert.equal(g.tiles.size, 61);
  let said = listen(g);
  swipe(g, [[4, 5], [5, 5]]);
  await until(() => !g.busy, 'prima fila');
  assert.ok(cat.hp < CAT_NAPS && cat.hp > 0);
  assert.match(said[0], /gatto si è mosso! Ancora 2 file/);
  // Si chiude il gioco e si riprende: dorme ancora, ma meno.
  const saved = sanitize(saves.at(-1));
  const naps = cat.hp;
  g = new Game(() => {}, (d) => saves.push(JSON.parse(JSON.stringify(d))));
  g.load(saved);
  g.begin();
  assert.equal(g.grid[6][3].hp, naps);
  assert.equal(g.grid[6][3], g.grid[7][4]);
  g.grid[6][3].hp = 1;
  log.length = 0;
  table(g, { ...NAP }, nap());
  g.grid[6][3].hp = 1;
  const last = g.grid[6][3];
  said = listen(g);
  swipe(g, [[4, 5], [5, 5]]);
  await until(() => !g.busy, 'ultima fila');
  await sleep(20);
  assert.ok(log.includes('meow'));
  assert.match(said[0], /se ne va/);
  assert.equal(g.tiles.has(last.id), false);
  assert.equal(g.grid.flat().filter((x) => x.t === CAT).length, 0);
  assert.ok(full(g));
  assert.equal(g.tiles.size, 64);
});

test('gatto: a toccarlo si scuote e basta, e il coltello non si spende', () => {
  const { g } = start({ unlocked: 24, coins: 5 }, (x) => x.startLevel(19));
  table(g, NAP);
  g.tap({ r: 7, c: 4 });
  assert.match(g.notice, /gatto/);
  swipe(g, [[5, 3], [6, 3]]);
  assert.deepEqual([g.busy, g.moves, g.grid[6][3].hp], [false, g.startMoves, CAT_NAPS]);
  g.tool = 'knife';
  g.tap({ r: 7, c: 4 });
  assert.deepEqual([g.tool, g.progress.coins, g.busy], ['knife', 5, false]);
});

test('caffè: scende quando si toglie quello che ha sotto, dal fondo va al cliente e l’obiettivo cala', async () => {
  const { g } = start({ unlocked: 20 }, (x) => x.startLevel(15));
  const f = flat();
  f[7].splice(0, 4, 0, 0, 1, 0); // scambiando (7,2) e (7,3) si chiude la fila sotto al caffè
  table(g, { '6,1': CUP }, f);
  assert.equal(g.goals().find((x) => x.id === 'cups').left, 1);
  const cup = g.grid[6][1];
  log.length = 0;
  swipe(g, [[7, 2], [7, 3]]);
  await until(() => !g.busy, 'mossa');
  assert.equal(g.tiles.has(cup.id), false);
  assert.ok(log.includes('cup'));
  assert.equal(g.goals().find((x) => x.id === 'cups').left, 0);
  assert.equal(g.moves, g.startMoves - 1);
  assert.ok(g.score >= 100 + 30);
  assert.ok(full(g));
});

test('caffè: si porta giù a mano una casella alla volta, e costa una mossa', async () => {
  const { g } = start({ unlocked: 20 }, (x) => x.startLevel(15));
  table(g, { '5,1': CUP });
  const cup = g.grid[5][1];
  swipe(g, [[5, 1], [6, 1]]);
  await until(() => !g.busy, 'prima casella');
  assert.deepEqual([g.moves, g.grid[6][1] === cup], [g.startMoves - 1, true]);
  assert.equal(g.dull, 0, 'al cliente è servita');
  swipe(g, [[6, 1], [7, 1]]);
  await until(() => !g.busy, 'ultima casella');
  assert.equal(g.moves, g.startMoves - 2);
  assert.equal(g.tiles.has(cup.id), false);
  assert.equal(g.goals().find((x) => x.id === 'cups').left, 0);
  assert.ok(full(g));
  // In su, senza fila, torna indietro.
  table(g, { '5,1': CUP });
  swipe(g, [[5, 1], [4, 1]]);
  await until(() => !g.busy, 'mossa non valida');
  assert.deepEqual([g.moves, g.grid[5][1].t], [g.startMoves - 2, CUP]);
});

test('caffè: il coltello non lo toglie, la forchetta prende la riga e lui resta', async () => {
  const { g } = start({ unlocked: 20, coins: 9 }, (x) => x.startLevel(15));
  table(g, { '4,1': CUP });
  g.tool = 'knife';
  g.tap({ r: 4, c: 1 });
  assert.deepEqual([g.tool, g.progress.coins, g.busy], ['knife', 9, false]);
  g.tool = 'fork';
  g.tap({ r: 4, c: 3 });
  await until(() => !g.busy, 'forchetta');
  assert.equal(g.progress.coins, 7);
  assert.equal(g.grid.flat().filter((x) => x.t === CUP).length, 1);
});

test('una partita lasciata a metà prima che ci fosse il caffè si finisce com’era', () => {
  const { g } = start({ unlocked: 24 }, (x) => x.startLevel(15));
  const old = { ...g.snapshot(), moves: 9, grid: flat().map((row) => row.map((t) => plainCell({ t }))) };
  const cur = sanitize({ ...emptyProgress(), unlocked: 24, current: JSON.parse(JSON.stringify(old)) }).current;
  g.resume(cur);
  g.begin();
  assert.deepEqual([g.moves, g.tiles.size], [9, 64]);
  assert.equal(g.goals().find((x) => x.id === 'cups').left, 0, 'niente caffè da portare: non c’erano');
});
