// Progressi del giocatore, senza dipendenze dal telefono (si prova con `npm test`).
//   unlocked: quanti ordini hai completato in fila (l'ordine `unlocked` è il prossimo da fare)
//   stars[i], best[i]: stelle e punteggio migliori dell'ordine i
//   coins: gettoni per gli attrezzi (vedi "gettoni" più sotto)
//   stats: pizze servite, partite iniziate, combo più lunga, impasti cotti, carboni spenti,
//          Forni, Bombe e Pale creati, serie più lunga della pizza del giorno
//   trophies: traguardi raggiunti (id -> true), vedi TROPHIES
//   rush: record dell'Ora di punta
//   mini: record dei mini giochi bonus
//   works: lavori fatti nella pizzeria di Nonno Gennaro (id -> true), vedi works.js
//   daily: ultimo giorno in cui hai servito la pizza del giorno, e da quanti giorni di fila
//   fails[i]: sconfitte di fila sull'ordine i (si azzerano servendolo), vedi "pazienza"
//   current: la partita lasciata a metà, o null
import { N, LEVELS, levelFor } from './data.js';
import { validGrid, plainCell } from './rules.js';
import { MINIS } from './minigames.js';
import { WORKS } from './works.js';

const isCount = (n) => Number.isInteger(n) && n >= 0;
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const START_COINS = 3;
// ---------- gettoni ----------
// Ordine: uno per ogni stella nuova, più uno se rigiochi un ordine già servito e batti il record.
// Pizza del giorno: due, più tre ogni 7 giorni di fila. Ora di punta: uno per ogni nuovo record.
export const DAILY_COINS = 2;
export const STREAK_DAYS = 7;
export const STREAK_COINS = 3;
export const RECORD_COINS = 1;
// Mini giochi bonus: un gettone per stella.

const STATS = ['served', 'games', 'combo', 'dough', 'coal', 'fire', 'bomb', 'pala', 'streak'];
const emptyStats = () => Object.fromEntries(STATS.map((k) => [k, 0]));

export const emptyProgress = () => ({
  unlocked: 0, stars: {}, best: {}, coins: START_COINS,
  stats: emptyStats(), rush: 0, daily: { last: null, streak: 0 }, trophies: {}, mini: emptyMini(), fails: {}, works: {},
});
const emptyMini = () => ({ best: Object.fromEntries(Object.keys(MINIS).map((k) => [k, 0])) });

// ---------- pizza del giorno ----------
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
export const isDay = (key) => typeof key === 'string' && DAY.test(key) && !Number.isNaN(dayNumber(key));

// Generatore di numeri "a caso" ma sempre uguali a parità di seme: serve per dare a tutti la stessa scacchiera.
export function seeded(seed) {
  let s = (seed % 2147483646) + 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

// Un dado di cui si può salvare e riprendere lo stato (`state`, intero a 32 bit). Semi vicini danno serie diverse.
export function dice(state) {
  const roll = () => {
    roll.state = (roll.state + 0x6d2b79f5) | 0;
    let t = roll.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  roll.state = state | 0;
  return roll;
}

// La "fortuna" della pizza del giorno, uguale per tutti: un dado per colonna (in ogni colonna cadono gli stessi
// ingredienti nello stesso ordine, qualunque mossa si faccia) e l'ultimo per tutto il resto (bollini, carbone, rimescolate).
// `saved` riprende i dadi da dove erano rimasti, per una partita lasciata a metà.
export function dailyLuck(seed, saved) {
  const states = saved || Array.from({ length: N + 1 }, (_, i) => (seed % 1000003) * 1009 + i * 7919);
  const all = states.map(dice);
  return { cols: all.slice(0, N), any: all[N], states: () => all.map((d) => d.state) };
}
const isLuck = (a) => Array.isArray(a) && a.length === N + 1 && a.every((x) => Number.isInteger(x) && x === (x | 0));

// L'ordine del giorno: uno degli ordini della mappa, scelto dalla data. `seed` genera la scacchiera di partenza.
export function dailyLevel(key) {
  const n = dayNumber(key);
  const idx = Math.floor(seeded(n * 7919)() * LEVELS.length);
  return { idx, seed: n * 104729 + 17, lvl: { ...LEVELS[idx], daily: true } };
}

export const dailyDone = (p, key) => p.daily.last === key;

// Quanto manca alla prossima pizza del giorno (mezzanotte locale), detto per bene: "5 h 20 min", "12 min", "meno di un minuto".
export function untilTomorrow(d = new Date()) {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  const min = Math.floor((next - d) / 60000);
  const h = Math.floor(min / 60), m = min % 60;
  if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
  return m > 0 ? `${m} min` : 'meno di un minuto';
}
// Serie in corso: vale anche se oggi non hai ancora giocato ma ieri sì.
export function dailyStreak(p, key) {
  if (!p.daily.last) return 0;
  const gap = dayNumber(key) - dayNumber(p.daily.last);
  return gap === 0 || gap === 1 ? p.daily.streak : 0;
}

// Gettoni per la pizza del giorno servita con una serie di `streak` giorni.
export const dailyCoins = (streak) => DAILY_COINS + (streak > 0 && streak % STREAK_DAYS === 0 ? STREAK_COINS : 0);

export function recordDaily(p, key) {
  if (dailyDone(p, key)) return p;
  const streak = dailyStreak(p, key) + 1;
  return {
    ...p, coins: p.coins + dailyCoins(streak), daily: { last: key, streak },
    stats: { ...p.stats, streak: Math.max(p.stats.streak || 0, streak) },
  };
}

// Ora di punta finita: tiene il record, un gettone se l'hai battuto.
export function recordRush(p, score) {
  const record = score > p.rush;
  const gained = record ? RECORD_COINS : 0;
  return { record, gained, progress: { ...p, rush: Math.max(p.rush, score), coins: p.coins + gained } };
}

// Mini gioco finito con `stars` stelle e `points` punti: record e un gettone per stella.
export function recordMini(p, kind, points, stars) {
  const record = points > p.mini.best[kind];
  const mini = { best: { ...p.mini.best, [kind]: Math.max(p.mini.best[kind], points) } };
  return { record, gained: stars, progress: { ...p, coins: p.coins + stars, mini } };
}

// ---------- pazienza ----------
// Chi perde tante volte di fila lo stesso ordine riceve qualche mossa in più: il cliente ha visto che ci tieni.
// Come le altre mosse regalate non contano per stelle e bonus. [sconfitte di fila, mosse], dalla più generosa.
export const PATIENCE = [[6, 5], [3, 3]];
export const patience = (p, idx) => (PATIENCE.find(([n]) => (p.fails[idx] || 0) >= n) || [0, 0])[1];
// Ordine perso (`n` = 1), o ripreso con la legna (`n` = -1: quella sconfitta non vale più).
export const recordLoss = (p, idx, n = 1) => ({ ...p, fails: { ...p.fails, [idx]: Math.max(0, (p.fails[idx] || 0) + n) } });

// ---------- salvataggio ----------
function cleanMap(obj, ok) {
  const out = {};
  if (obj && typeof obj === 'object') for (const k in obj) if (isCount(+k) && ok(obj[k])) out[+k] = obj[k];
  return out;
}

function cleanCurrent(cur) {
  if (!cur || typeof cur !== 'object') return null;
  if (!isCount(cur.lvlIdx) || !isCount(cur.score) || !Number.isInteger(cur.moves)) return null;
  const daily = cur.mode === 'daily';
  if (daily && !isDay(cur.day)) return null;
  const lvl = daily ? dailyLevel(cur.day).lvl : levelFor(cur.lvlIdx);
  // la legna può aggiungere mosse oltre quelle di partenza
  if (cur.moves < 1 || cur.moves > lvl.moves + 100 || !validGrid(cur.grid)) return null;
  return {
    mode: daily ? 'daily' : 'level', day: daily ? cur.day : null,
    lvlIdx: cur.lvlIdx, score: cur.score, moves: cur.moves,
    extra: isCount(cur.extra) ? cur.extra : 0,
    got: cleanMap(cur.got, isCount),
    nonnoCount: isCount(cur.nonnoCount) ? cur.nonnoCount : 0,
    made: Object.fromEntries(['fire', 'bomb', 'pala'].map((k) => [k, isCount(cur.made && cur.made[k]) ? cur.made[k] : 0])),
    burn: isCount(cur.burn) ? cur.burn : 0,
    // campanelli già comparsi e mosse dall'ultimo: senza, ricaricando ne arriverebbero più del massimo
    bells: isCount(cur.bells) ? cur.bells : 0,
    sinceBell: isCount(cur.sinceBell) ? cur.sinceBell : 0,
    // i dadi della pizza del giorno; senza (salvataggi vecchi) si riparte da quelli del mattino
    ...(daily && isLuck(cur.luck) ? { luck: cur.luck } : {}),
    grid: cur.grid.map((row) => row.map(plainCell)),
  };
}

// Traguardi e lavori: solo quelli che esistono.
function cleanDone(done, all) {
  const out = {};
  if (done && typeof done === 'object') for (const { id } of all) if (done[id] === true) out[id] = true;
  return out;
}

function cleanMini(m) {
  const out = emptyMini();
  if (!m || typeof m !== 'object') return out;
  for (const k in out.best) if (m.best && isCount(m.best[k]) && m.best[k] <= MINIS[k].max) out.best[k] = m.best[k];
  return out;
}

// Ripulisce un salvataggio letto dal disco. Accetta anche i formati più vecchi, a cui mancano dei campi.
export function sanitize(data) {
  if (!data || typeof data !== 'object') return null;
  if (data.unlocked === undefined && isCount(data.lvlIdx)) return { ...emptyProgress(), unlocked: data.lvlIdx, current: null };
  if (!isCount(data.unlocked)) return null;
  const stars = cleanMap(data.stars, (s) => s === 1 || s === 2 || s === 3);
  const st = data.stats || {}, dl = data.daily || {};
  const last = isDay(dl.last) ? dl.last : null;
  return {
    unlocked: data.unlocked,
    stars,
    best: cleanMap(data.best, isCount),
    // chi aveva già delle stelle prima dei gettoni li riceve tutti insieme
    coins: isCount(data.coins) ? data.coins : START_COINS + sum(stars),
    stats: { ...Object.fromEntries(STATS.map((k) => [k, isCount(st[k]) ? st[k] : 0])) },
    rush: isCount(data.rush) ? data.rush : 0,
    daily: { last, streak: last && isCount(dl.streak) ? dl.streak : 0 },
    trophies: cleanDone(data.trophies, TROPHIES),
    mini: cleanMini(data.mini),
    fails: cleanMap(data.fails, isCount),
    works: cleanDone(data.works, WORKS),
    current: cleanCurrent(data.current),
  };
}

// Ordine servito: tiene il meglio tra prima e adesso, sblocca il successivo,
// un gettone per ogni stella nuova e uno se batti il record di un ordine già servito.
export function recordWin(p, idx, stars, score) {
  const record = score > (p.best[idx] || 0);
  const replay = (p.best[idx] || 0) > 0;
  const gained = Math.max(0, stars - (p.stars[idx] || 0)) + (record && replay ? RECORD_COINS : 0);
  const { [idx]: _, ...fails } = p.fails; // servito: la prossima volta si riparte senza aiuti
  return {
    record, gained,
    progress: {
      ...p, fails,
      unlocked: Math.max(p.unlocked, idx + 1),
      stars: { ...p.stars, [idx]: Math.max(p.stars[idx] || 0, stars) },
      best: { ...p.best, [idx]: Math.max(p.best[idx] || 0, score) },
      coins: p.coins + gained,
    },
  };
}

export const totalStars = (p) => sum(p.stars);
export const totalScore = (p) => sum(p.best);

// ---------- la pizzeria ----------
// I lavori si pagano con le stelle degli ordini, che restano dove sono: qui si conta solo quante ne sono già servite.
export const freeStars = (p) => Math.max(0, totalStars(p) - WORKS.reduce((n, w) => n + (p.works[w.id] ? w.cost : 0), 0));
// Il prossimo lavoro (null se la pizzeria è finita), e se le stelle bastano per farlo.
export const nextWork = (p) => WORKS.find((w) => !p.works[w.id]) || null;
export const canWork = (p) => { const w = nextWork(p); return !!w && freeStars(p) >= w.cost; };
export const doWork = (p) => (canWork(p) ? { ...p, works: { ...p.works, [nextWork(p).id]: true } } : p);

// ---------- traguardi ----------
// Ognuno si raggiunge una volta sola e dà `coins` gettoni. `value(p)` dice a che punto sei, `goal` dove arrivare.
const maxOver = (o) => Math.max(0, ...Object.values(o));
// Ricette servite: ordini diversi (contando anche i giri successivi come la stessa pizza).
export const servedRecipes = (p) => new Set(Object.keys(p.stars).map((k) => +k % LEVELS.length)).size;
const threeStars = (p) => Object.values(p.stars).filter((s) => s === 3).length;

export const TROPHIES = [
  { id: 'first', icon: 'pizza', name: 'Prima infornata', desc: 'Servi la tua prima pizza', goal: 1, coins: 1, value: (p) => p.stats.served },
  { id: 'served10', icon: 'pala', name: 'Mani in pasta', desc: 'Servi 10 pizze', goal: 10, coins: 2, value: (p) => p.stats.served },
  { id: 'served50', icon: 'pizza', name: 'Pizzaiolo di quartiere', desc: 'Servi 50 pizze', goal: 50, coins: 5, value: (p) => p.stats.served },
  { id: 'combo5', icon: 'burst', name: 'Reazione a catena', desc: 'Fai una combo da 5', goal: 5, coins: 2, value: (p) => p.stats.combo },
  { id: 'stars5', icon: 'star', name: 'Tre stelle', desc: 'Prendi 3 stelle in 5 ordini', goal: 5, coins: 2, value: threeStars },
  { id: 'stars15', icon: 'star', name: 'Maestro pizzaiolo', desc: 'Prendi 3 stelle in 15 ordini', goal: 15, coins: 10, value: threeStars },
  { id: 'dough30', icon: 'dough', name: 'Forno caldo', desc: 'Cuoci 30 panetti di impasto', goal: 30, coins: 3, value: (p) => p.stats.dough },
  { id: 'coal30', icon: 'coal', name: 'Spazzacamino', desc: 'Togli 30 pezzi di carbone', goal: 30, coins: 3, value: (p) => p.stats.coal },
  { id: 'fire50', icon: 'fire', name: 'Fuochista', desc: 'Accendi 50 Forni', goal: 50, coins: 3, value: (p) => p.stats.fire },
  { id: 'bomb50', icon: 'bomb', name: 'Capodanno a Napoli', desc: 'Prepara 50 Bombe', goal: 50, coins: 3, value: (p) => p.stats.bomb },
  { id: 'pala20', icon: 'pala', name: 'Pala d\'oro', desc: 'Prepara 20 Pale', goal: 20, coins: 3, value: (p) => p.stats.pala },
  { id: 'streak7', icon: 'calendar', name: 'Tutti i giorni', desc: 'Servi la pizza del giorno 7 giorni di fila', goal: 7, coins: 3, value: (p) => p.stats.streak },
  { id: 'rush', icon: 'timer', name: 'Sala piena', desc: 'Fai 2000 punti nell\'Ora di punta', goal: 2000, coins: 3, value: (p) => p.rush },
  { id: 'room', icon: 'trophy', name: 'Come nuova', desc: 'Rimetti a nuovo la pizzeria di Nonno Gennaro', goal: WORKS.length, coins: 10, value: (p) => Object.keys(p.works).length },
  { id: 'book', icon: 'orders', name: 'Ricettario completo', desc: 'Servi tutte le pizze del ricettario', goal: LEVELS.length, coins: 5, value: servedRecipes },
];

// Segna i traguardi appena raggiunti e ne dà i gettoni. `won` = quelli nuovi, da mostrare.
export function checkTrophies(p) {
  const won = TROPHIES.filter((t) => !p.trophies[t.id] && t.value(p) >= t.goal);
  if (!won.length) return { progress: p, won };
  const trophies = { ...p.trophies };
  for (const t of won) trophies[t.id] = true;
  return { progress: { ...p, trophies, coins: p.coins + won.reduce((n, t) => n + t.coins, 0) }, won };
}

export const bestStars = (p, i) => maxOver(Object.fromEntries(Object.entries(p.stars).filter(([k]) => +k % LEVELS.length === i)));
export const bestScore = (p, i) => maxOver(Object.fromEntries(Object.entries(p.best).filter(([k]) => +k % LEVELS.length === i)));
