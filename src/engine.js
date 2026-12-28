import { Animated } from 'react-native';
import { N, DOUGH, COAL, COAL_TURNS, CUP, CAT, T, NONNO, PRAISE, BORED, SHOUTS, TOOLS, LOGS, RUSH, RUSH_SECONDS, LINK, levelFor } from './data';
import {
  keyOf, canMove, findMatches, findMove, swapCells, planSpecials, clearStep, collapse,
  newBoard, reshuffle, comboClear, starsFor, plainCell, goalsOf, goalsDone, spreadCoal, countMade, countOf,
  placeBell, countBells, isMove, isCarry, isIng, usefulMove, serveCups, BLAST,
} from './rules';
import { pizzaSpots } from './spots';
import {
  emptyProgress, recordWin, recordDaily, recordRush, recordMini, recordLoss, patience, checkTrophies,
  dailyLevel, dailyLuck, dailyStreak, dayKey, seeded, nextWork, canWork, doWork,
} from './progress';
import { bonusMini, quickMoves, BELL_EVERY, BELL_MAX, BELL_MOVES, MINI_ON, MINI_UNLOCK, KINDS } from './minigames';
import { sfx, playMusic, stopMusic, prepareTrack } from './sound';
import { haptic } from './haptic';
import { motion } from './motion';
import { qty, servita } from './words';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
// Una mossa a metà (animazioni in corso) si interrompe se nel frattempo la partita cambia:
// esci dall'ora di punta, ricominci, apri un altro ordine. Vedi Game.tick e Game.guard.
const CANCEL = new Error('partita cambiata');
const TALK_MS = 2400;
const POPS = 16;       // oltre questi pezzi in un colpo (una Pala, più Forni) niente briciole: bastano le vampate
const BIG_HIT = 14;    // da questi pezzi in un colpo il cliente esulta
const BORED_AFTER = 3; // mosse di fila che al cliente non servono prima che si spazientisca
const CUP_POINTS = 100; // un caffè portato al cliente
const EDGE_MS = 1500; // vedi edgeSwipe
const near = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;

/**
 * Il gioco, fuori da React: stato, animazioni, suoni.
 * Le regole pure (file, mosse, speciali, ostacoli) stanno in rules.js.
 * Lo schermo si iscrive con onChange() e ridisegna quando serve; onSave() scrive su disco.
 */
export class Game {
  constructor(onChange, onSave) {
    this.onChange = onChange || (() => {});
    this.onSave = onSave || (() => {});
    this.uid = 0;
    this.progress = emptyProgress();
    this.effects = [];
    this.talk = null;
    this.look = null;   // espressione del cliente in questo momento (vedi react)
    this.jolt = new Animated.Value(0); // scossa del tagliere (vedi quake)
    this.notice = null; // avviso del gioco sotto gli attrezzi
    // Finché non parte un ordine (startLevel o resume) non c'è niente in tavola.
    this.lvl = null;
    this.mode = 'level'; // 'level' (ordine della mappa), 'daily' (pizza del giorno), 'rush' (ora di punta)
    this.day = null;
    this.timeLeft = 0;
    this.tool = null;  // attrezzo scelto, in attesa che tocchi la scacchiera
    this.guide = null; // prima partita: le due celle da scambiare, indicate da una mano
    this.lvlIdx = 0;
    this.score = 0; // punti dell'ordine in corso
    this.moves = this.startMoves = 0;
    this.got = {};
    this.made = {}; // Forni, Bombe e Pale creati in questo ordine
    this.burn = 0;  // mosse di fila senza togliere carbone
    this.extra = 0; // mosse regalate (Legna, campanello): non contano per stelle e bonus
    this.spots = {};
    this.tiles = new Map();
    this.grid = [];
    this.modal = null;
    this.over = true;
    this.busy = false;
    this.sel = null;    // tessera scelta con il primo tocco
    this.queued = null; // scambio chiesto mentre i pezzi cadevano: [tessera, tessera], vedi play
    this.hinted = null; // tessere del suggerimento, quando non possono ondeggiare ("riduci movimento")
    this.finale = null; // spettacolo di fine ordine in corso, vedi party
    this.away = false;  // il giocatore è uscito dalla schermata di gioco (enter e leave)
    this.luck = null;   // dadi della pizza del giorno, vedi dailyLuck; null = a caso
    // Partita lasciata a metà mentre se ne apre un'altra (vedi park): resta salvata finché non inforni la nuova.
    this.parked = null;
    this.gen = 0; // cresce a ogni partita nuova: le mosse ancora in corso della vecchia si fermano
    this.idlers = []; // chi aspetta che la scacchiera sia ferma (vedi idle)
  }

  // Attesa dentro una mossa: se intanto la partita è cambiata, la mossa si ferma qui.
  tick(p) {
    const g = this.gen;
    return p.then(() => { if (g !== this.gen) throw CANCEL; });
  }
  // Fa partire una mossa (o un controllo) asincrona: se viene interrotta, niente errore.
  guard(p) { return p.catch((e) => { if (e !== CANCEL) throw e; }); }
  // Si risolve quando la scacchiera è ferma (nessuna mossa in corso).
  idle() { return this.busy ? new Promise((r) => this.idlers.push(r)) : Promise.resolve(); }
  setIdle() {
    this.busy = false;
    const list = this.idlers;
    this.idlers = [];
    for (const r of list) r();
  }

  emit() { this.onChange(); }

  // ---------- salvataggio ----------
  // Carica i progressi letti dal disco. Restituisce true se c'era una partita a metà (ora pronta a riprendere).
  load(saved) {
    if (!saved) return false;
    const { current, ...progress } = saved;
    // Chi aveva già giocato prima dei traguardi riceve subito quelli che si era guadagnato.
    this.progress = checkTrophies(progress).progress;
    if (!saved.current) return false;
    this.resume(saved.current);
    return true;
  }

  snapshot() {
    return {
      mode: this.mode, day: this.day,
      lvlIdx: this.lvlIdx, score: this.score, moves: this.moves, extra: this.extra, got: { ...this.got }, nonnoCount: this.nonnoCount,
      made: { ...this.made }, burn: this.burn, bells: this.bells, sinceBell: this.sinceBell,
      ...(this.luck ? { luck: this.luck.states() } : {}),
      grid: this.grid.map((row) => row.map(plainCell)),
    };
  }

  // Scrive progressi e partita in corso. Si chiama solo a scacchiera ferma, quindi la griglia è completa.
  persist() {
    // L'ora di punta non si riprende: è una corsa contro il tempo.
    // Se un'altra partita è parcheggiata (ora di punta, o ordine nuovo non ancora infornato), si salva quella.
    this.onSave({ ...this.progress, current: this.over || this.mode === 'rush' ? this.parked : this.snapshot() });
  }

  // Dalla mappa si apre un'altra partita mentre una è a metà: la si mette da parte. Torna in tavola
  // se esci dalla finestra di inizio senza infornare, o finita l'ora di punta; si perde solo infornando un altro ordine.
  park(mode, idx = 0) {
    if (this.parked || mode === 'rush' && this.mode === 'rush') return;
    if (this.inProgress('level') && !(mode === 'level' && idx === this.lvlIdx)) this.parked = this.snapshot();
    else if (this.inProgress('daily') && mode !== 'daily') this.parked = this.snapshot();
  }

  // C'è un ordine iniziato e non ancora finito?
  inProgress(mode = 'level') {
    return !!this.lvl && this.mode === mode && (!this.over || (!!this.modal && this.modal.type === 'resume'));
  }

  // La schermata di gioco si è aperta. Se si riprende una partita lasciata a metà (senza finestre), tornano la sua
  // musica e i suggerimenti.
  enter() {
    this.away = false;
    if (this.canPause()) { playMusic(this.lvl.mood); this.armHint(); }
  }

  // Si torna alla mappa. Un ordine resta in sospeso; l'ora di punta invece si abbandona.
  leave() {
    this.away = true;
    this.clearHint();
    stopMusic();
    this.tool = null;
    this.sel = null;
    this.queued = null;
    if (this.finale) { this.gen++; this.finale = null; } // tutto già salvato: si perde solo lo spettacolo
    if (this.mode === 'rush') { this.gen++; this.setIdle(); this.stopClock(); this.lvl = null; this.modal = null; this.over = true; }
    // Partita parcheggiata: torna in tavola (ora di punta finita o lasciata, ordine nuovo non infornato).
    if (this.parked && (this.mode === 'rush' || (this.over && this.modal && this.modal.type === 'start'))) {
      const cur = this.parked;
      this.parked = null;
      this.resume(cur);
      return;
    }
    this.emit();
  }

  // ---------- pausa ----------
  // Si mette in pausa solo una partita viva e senza finestre aperte. In pausa tacciono musica,
  // suggerimenti e cronometro dell'ora di punta; le mosse restano come sono.
  canPause() { return !!this.lvl && !this.over && !this.modal; }

  pause() {
    if (!this.canPause()) return;
    this.clearHint();
    this.stopClock();
    stopMusic();
    this.sel = null;
    this.queued = null;
    this.tool = null;
    this.modal = { type: 'pause' };
    this.emit();
  }

  unpause() {
    if (!this.modal || this.modal.type !== 'pause') return;
    this.modal = null;
    playMusic(this.lvl.mood);
    if (this.mode === 'rush' && this.timeLeft > 0) this.startClock();
    this.emit();
    this.armHint();
  }

  // Tasto o gesto Indietro di Android durante una partita. Restituisce 'map' se bisogna tornare agli ordini.
  back() {
    if (this.finale) { this.skipFinale(); return null; }
    const type = this.modal && this.modal.type;
    if (!type) { if (!this.edgeSwipe()) this.pause(); return null; }
    if (type === 'pause') { this.unpause(); return null; }
    return type === 'bell' ? null : 'map';
  }

  // Android prende per "indietro" anche il trascinamento di una tessera che parte dal bordo dello schermo: prima
  // interrompe il gesto (`cutSwipe`, chiamato dalla scacchiera), poi arriva l'indietro. Se quella tessera, nella prima
  // o nell'ultima colonna, si poteva scambiare verso l'interno, si fa lo scambio e non la pausa.
  cutSwipe({ r, c, moved }) { this.cut = c === 0 || c === N - 1 ? { r, c, moved, at: Date.now() } : null; }

  edgeSwipe() {
    const cut = this.cut;
    this.cut = null;
    if (!cut || Date.now() - cut.at > EDGE_MS) return false;
    if (cut.moved) return true; // lo scambio era già partito
    const dc = cut.c === 0 ? 1 : -1;
    if (!this.busy && !isMove(this.grid, cut.r, cut.c, cut.r, cut.c + dc)) return false;
    this.swipe(cut, 0, dc);
    return true;
  }

  // Cancella tutto: progressi, stelle e partita in corso.
  reset() {
    this.clearHint();
    this.stopClock();
    stopMusic();
    this.progress = emptyProgress();
    this.parked = null;
    this.lvl = null; this.modal = null; this.over = true;
    this.persist();
    this.emit();
  }

  // ---------- livello ----------
  setup(mode, idx, lvl, cells, luck = null) {
    this.gen++;
    this.clearHint();
    this.stopClock();
    this.mode = mode;
    this.lvlIdx = idx;
    this.lvl = lvl;
    prepareTrack(lvl.mood);
    this.startMoves = lvl.moves;
    this.over = true;
    this.setIdle();
    this.luck = luck;
    this.sel = null;
    this.queued = null;
    this.finale = null;
    this.tool = null;
    this.guide = null;
    clearTimeout(this.talkTimer);
    clearTimeout(this.lookTimer);
    this.talk = null;
    this.look = null;
    this.notice = null;
    this.tiles = new Map();
    this.lay(cells);
    this.genSpots();
    this.bells = 0;     // campanelli comparsi in questo ordine
    this.sinceBell = 0; // mosse dall'ultimo campanello
    this.bellHit = false;
    this.said = {};     // battute già dette dal cliente (vedi chat e cheer)
    this.dull = 0;      // mosse di fila che al cliente non sono servite a niente
    this.helped = false;
  }

  // `gift`: mosse regalate dal cliente paziente (vedi patience).
  fresh(gift = 0) {
    this.gift = gift;
    this.moves = this.startMoves + gift;
    this.score = 0;
    this.got = {};
    this.made = {};
    this.burn = 0;
    this.nonnoCount = 0;
    this.extra = gift;
    this.isNew = true; // conta come partita giocata quando si inforna
    this.modal = { type: 'start' };
    this.emit();
  }

  startLevel(idx = this.lvlIdx) {
    const lvl = levelFor(idx);
    this.day = null;
    this.setup('level', idx, lvl, newBoard(lvl));
    this.fresh(patience(this.progress, idx));
  }

  // Pizza del giorno: stesso ordine, stessa scacchiera e stessa fortuna per tutti.
  startDaily(day = dayKey()) {
    const { idx, seed, lvl } = dailyLevel(day);
    this.day = day;
    this.setup('daily', idx, lvl, newBoard(lvl, seeded(seed)), dailyLuck(seed));
    this.fresh();
  }

  // Ora di punta: niente ordine né mosse, solo punti finché dura il tempo.
  startRush() {
    this.day = null;
    this.setup('rush', 0, RUSH, newBoard(RUSH));
    this.timeLeft = RUSH_SECONDS;
    this.fresh();
  }

  resume(cur) {
    const daily = cur.mode === 'daily';
    const today = daily ? dailyLevel(cur.day) : null;
    this.day = daily ? cur.day : null;
    this.setup(daily ? 'daily' : 'level', cur.lvlIdx, daily ? today.lvl : levelFor(cur.lvlIdx), cur.grid, daily ? dailyLuck(today.seed, cur.luck) : null);
    this.moves = cur.moves;
    this.score = cur.score;
    this.got = { ...cur.got };
    this.made = { ...cur.made };
    this.burn = cur.burn || 0;
    this.extra = cur.extra || 0;
    // vecchi salvataggi senza il conto: vale almeno il campanello ancora in tavola
    this.bells = Math.max(cur.bells || 0, countBells(this.grid));
    this.sinceBell = cur.sinceBell || 0;
    this.nonnoCount = cur.nonnoCount || 0;
    this.gift = 0;
    this.isNew = false;
    this.modal = { type: 'resume' };
    this.emit();
  }

  begin() {
    if (this.mode !== 'rush') this.parked = null; // infornando un altro ordine, quello parcheggiato si perde
    this.modal = null;
    this.over = false;
    // Partita nuova (anche "Riprova"): la musica riparte da capo.
    playMusic(this.lvl.mood, this.isNew);
    if (this.isNew) { this.isNew = false; this.stat({ games: this.progress.stats.games + 1 }); }
    this.persist();
    // Primissima partita: una mano mostra subito quale scambio fare (quello che serve di più al cliente).
    if (this.mode === 'level' && this.lvlIdx === 0 && this.progress.unlocked === 0 && this.score === 0) this.guide = this.goodMove(true);
    if (this.mode === 'rush') this.startClock();
    this.emit();
    this.armHint();
  }

  next() { this.startLevel(this.lvlIdx + 1); }
  retry() {
    if (this.mode === 'rush') this.startRush();
    else if (this.mode === 'daily') this.startDaily(this.day);
    else this.startLevel();
  }

  // Mini gioco bonus finito (vedi MiniGame.js): record e gettoni.
  playedMini(kind, points, stars) {
    const res = recordMini(this.progress, kind, points, stars);
    this.progress = res.progress;
    this.persist();
    this.emit();
    return res;
  }

  // Fa il prossimo lavoro in pizzeria (vedi works.js), se le stelle bastano. Restituisce { work, trophies }, o null.
  renovate() {
    if (!canWork(this.progress)) return null;
    const work = nextWork(this.progress);
    this.progress = doWork(this.progress);
    const trophies = this.trophies();
    this.persist();
    this.emit();
    return { work, trophies };
  }

  stat(patch) { this.progress = { ...this.progress, stats: { ...this.progress.stats, ...patch } }; }
  spend(coins) { this.progress = { ...this.progress, coins: this.progress.coins - coins }; }

  // ---------- ora di punta ----------
  startClock() {
    this.stopClock();
    this.clock = setInterval(() => {
      this.timeLeft--;
      if (this.timeLeft <= 0) { this.timeLeft = 0; this.stopClock(); if (!this.busy) this.guard(this.checkEnd()); }
      this.emit();
    }, 1000);
  }

  stopClock() { clearInterval(this.clock); this.clock = null; }

  // ---------- attrezzi ----------
  // Sceglie (o posa) un attrezzo. Poi il prossimo tocco sulla scacchiera lo usa.
  selectTool(name) {
    if (this.busy || this.over || this.mode === 'rush') return;
    if (this.tool === name) this.tool = null;
    else if (this.progress.coins < TOOLS[name].cost) { this.note('Non hai abbastanza gettoni: li guadagni con le stelle nuove.'); haptic('error'); sfx('bad'); return; }
    else { this.tool = name; this.sel = null; this.say(TOOLS[name].tip); }
    this.emit();
  }

  // Il coltello sul caffè o sul gatto non può fare niente: non si spende e resta in mano.
  cantUse(p) {
    const { t } = this.grid[p.r][p.c];
    if (this.tool !== 'knife' || (t !== CUP && t !== CAT)) return false;
    this.note(t === CAT ? 'Giù il coltello: il gatto non si tocca!' : 'Il coltello toglie gli ingredienti, non il caffè.');
    haptic('error'); sfx('bad');
    return true;
  }

  async useTool(p) {
    if (this.cantUse(p)) return;
    const name = this.tool;
    this.tool = null;
    this.notice = null;
    this.busy = true;
    this.clearHint();
    this.guide = null;
    this.spend(TOOLS[name].cost);
    const keys = [];
    if (name === 'knife') keys.push(keyOf(p.r, p.c));
    else { for (let c = 0; c < N; c++) keys.push(keyOf(p.r, c)); this.fx({ kind: 'beam', h: true, i: p.r }); }
    haptic('heavy'); sfx('fire');
    await this.clearSet(new Set(keys), new Map(), 1);
    await this.resolve(null);
    await this.settle(false);
  }

  // Legna nel forno: il cliente stava andando via, ma con qualche mossa in più resta.
  canAddLogs() { return this.mode !== 'rush' && this.progress.coins >= LOGS.cost; }
  addLogs() {
    if (!this.modal || this.modal.type !== 'lose' || !this.canAddLogs()) return;
    this.spend(LOGS.cost);
    if (this.mode === 'level') this.progress = recordLoss(this.progress, this.lvlIdx, -1);
    this.moves += LOGS.moves;
    this.extra += LOGS.moves;
    this.modal = null;
    this.over = false;
    playMusic(this.lvl.mood);
    this.persist();
    this.say(`Altre ${LOGS.moves} mosse. Forza!`);
    this.armHint();
  }

  // Un numero a caso tra 0 e 1; nella pizza del giorno esce dal dado comune a tutti.
  rnd() { return this.luck ? this.luck.any() : Math.random(); }
  // Un ingrediente a caso tra quelli dell'ordine. `c`: la colonna in cui cade (ognuna ha il suo dado).
  pick(c) {
    const ts = this.lvl.types, x = this.luck && c !== undefined ? this.luck.cols[c]() : this.rnd();
    return ts[Math.floor(x * ts.length)];
  }

  genSpots() { this.spots = pizzaSpots(this.lvl, this.lvlIdx); }

  // ---------- tessere ----------
  // Mette in tavola una griglia delle regole. Il gatto è una tessera sola, quella della sua prima casella, che ne occupa quattro.
  lay(cells) {
    let cat = null;
    this.grid = cells.map((row, r) => row.map((x, c) => (x.t === CAT ? cat || (cat = this.makeTile(x, r, c)) : this.makeTile(x, r, c))));
  }

  // `src` è una cella delle regole: { t, sp, hp, lock }. La tessera aggiunge posizione e animazioni.
  makeTile(src, r, c, fromRow = r) {
    const tile = {
      id: ++this.uid, ...plainCell(src), r, c,
      rv: new Animated.Value(fromRow), cv: new Animated.Value(c),
      sc: new Animated.Value(1), op: new Animated.Value(1), rot: new Animated.Value(0),
    };
    this.tiles.set(tile.id, tile);
    return tile;
  }

  move(tile, r, c) {
    tile.r = r; tile.c = c;
    const cfg = { useNativeDriver: true, speed: 22, bounciness: 5 };
    Animated.parallel([
      Animated.spring(tile.rv, { ...cfg, toValue: r }),
      Animated.spring(tile.cv, { ...cfg, toValue: c }),
    ]).start();
  }

  pop(tile) {
    Animated.parallel([
      Animated.timing(tile.sc, { toValue: 0.1, duration: 170, useNativeDriver: true }),
      Animated.timing(tile.op, { toValue: 0, duration: 170, useNativeDriver: true }),
    ]).start();
  }

  // Scossone a destra e sinistra: mossa non valida.
  shake(tile) {
    const t = (v, d = 45) => Animated.timing(tile.rot, { toValue: v, duration: d, useNativeDriver: true });
    Animated.sequence([t(-10), t(10), t(-7), t(7), t(0)]).start();
  }

  // Rimbalzo: è nata una tessera speciale.
  bounce(tile) {
    Animated.sequence([
      Animated.timing(tile.sc, { toValue: 1.3, duration: 120, useNativeDriver: true }),
      Animated.spring(tile.sc, { toValue: 1, speed: 20, bounciness: 14, useNativeDriver: true }),
    ]).start();
  }

  // ---------- suggerimento ----------
  // Se il giocatore sta fermo qualche secondo, due tessere scambiabili ondeggiano: una mossa che serve all'ordine,
  // non una qualsiasi. `best` = la più utile (per la mano della prima partita).
  goodMove(best = false) { return usefulMove(this.grid, this.lvl, this.got, this.made, { best }); }

  armHint() {
    this.clearHint();
    this.hintTimer = setTimeout(() => this.showHint(), this.guide ? 600 : 5000);
  }

  clearHint() {
    clearTimeout(this.hintTimer);
    this.hintTimer = null;
    if (this.hintAnim) { this.hintAnim.stop(); this.hintAnim = null; }
    if (this.hintTiles) {
      for (const t of this.hintTiles) { t.rot.setValue(0); t.sc.setValue(1); }
      this.hintTiles = null;
    }
    this.hintMove = null;
    if (this.hinted) { this.hinted = null; this.emit(); }
  }

  showHint() {
    if (this.busy || this.over || this.modal) return;
    const m = this.guide || this.hintMove || this.goodMove();
    if (!m) return;
    this.hintMove = m; // finché non si tocca la scacchiera il suggerimento resta lo stesso
    const tiles = m.map(([r, c]) => this.grid[r][c]).filter(Boolean);
    // "Riduci movimento": invece di ondeggiare, le due tessere restano segnate con un bordo.
    if (motion.reduce) { this.hinted = tiles; this.emit(); return; }
    this.hintTiles = tiles;
    const wobble = (t) => Animated.sequence([
      Animated.parallel([
        Animated.timing(t.rot, { toValue: -8, duration: 90, useNativeDriver: true }),
        Animated.timing(t.sc, { toValue: 1.1, duration: 90, useNativeDriver: true }),
      ]),
      Animated.timing(t.rot, { toValue: 8, duration: 140, useNativeDriver: true }),
      Animated.timing(t.rot, { toValue: -6, duration: 120, useNativeDriver: true }),
      Animated.timing(t.rot, { toValue: 0, duration: 90, useNativeDriver: true }),
      Animated.timing(t.sc, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]);
    this.hintAnim = Animated.parallel(tiles.map(wobble));
    this.hintAnim.start(({ finished }) => {
      if (!finished) return;
      this.hintAnim = null;
      this.hintTimer = setTimeout(() => this.showHint(), 3000);
    });
  }

  // ---------- input ----------
  // Impasto crudo, gatto e ingredienti col lucchetto non si spostano: la tessera si scuote e basta.
  refuse(tile) {
    this.sel = null;
    this.shake(tile);
    if (tile.t === CAT) this.note('Il gatto non si sposta: lo svegliano le file lì accanto.');
    haptic('error'); sfx('bad');
    this.emit();
  }

  onBoard(t) { return !!this.grid[t.r] && this.grid[t.r][t.c] === t; }
  // La tessera scelta con il primo tocco, se nel frattempo non è sparita o bruciata.
  selected() { const s = this.sel; return s && this.onBoard(s) && canMove(s) ? s : null; }

  tap(p) {
    if (this.finale) return this.skipFinale();
    if (this.over || this.modal) return;
    if (this.tool) { if (!this.busy) this.guard(this.useTool(p)); return; }
    const tile = this.grid[p.r][p.c];
    if (!tile) return; // un buco: i pezzi stanno ancora cadendo
    if (!this.busy) this.armHint();
    if (!canMove(tile)) { if (!this.busy) this.refuse(tile); return; }
    const s = this.selected();
    this.sel = null;
    if (s && near(s, tile)) return this.play(s, tile);
    if (s !== tile) this.sel = tile;
    this.emit();
  }

  swipe(p, dr, dc) {
    if (this.finale) return this.skipFinale();
    if (this.over || this.modal) return;
    if (this.tool) return this.tap(p); // con un attrezzo in mano conta solo dove hai toccato
    const a = this.grid[p.r][p.c], b = this.grid[p.r + dr] && this.grid[p.r + dr][p.c + dc];
    if (!a || !b) return;
    this.sel = null;
    this.play(a, b);
  }

  // Scambia due tessere vicine. Se i pezzi stanno ancora cadendo la mossa non va persa: si ricordano le due tessere
  // (non le celle, che intanto cambiano) e si scambiano appena la scacchiera è ferma, vedi runNext.
  play(a, b) {
    if (this.busy) { this.queued = [a, b]; this.emit(); return; }
    this.guard(this.trySwap(a.r, a.c, b.r, b.c));
  }

  runNext() {
    const q = this.queued;
    if (!q || this.busy) return;
    this.queued = null;
    if (this.over || this.modal || !q.every((t) => this.onBoard(t)) || !near(...q)) return this.emit();
    this.play(...q);
  }

  async trySwap(r1, c1, r2, c2) {
    if (this.busy || this.over || this.modal) return;
    const a = this.grid[r1][c1], b = this.grid[r2][c2];
    if (!canMove(a) || !canMove(b)) { this.armHint(); return this.refuse(canMove(a) ? b : a); }
    const carry = isCarry(this.grid, r1, c1, r2, c2);
    this.busy = true;
    this.clearHint();
    swapCells(this.grid, r1, c1, r2, c2); this.move(a, r2, c2); this.move(b, r1, c1);
    sfx('swap');
    this.emit();
    await this.tick(wait(200));

    const combo = comboClear(this.grid, a, b, (t) => this.wants(t));
    if (combo) {
      this.spendMove();
      if (SHOUTS[combo.kind]) { this.say(SHOUTS[combo.kind], { loud: true }); this.react('happy', TALK_MS); }
      haptic('heavy');
      // Pala con un'altra speciale: prima si vede chi diventa Forno o Bomba, poi scatta tutto.
      if (combo.kind === 'fire' || combo.kind === 'party') {
        for (const k of combo.keys) { const x = this.grid[Math.floor(k / N)][k % N]; if (x.sp) this.bounce(x); }
        sfx('special');
        this.emit();
        await this.tick(wait(420));
      }
      sfx('fire');
      await this.clearSet(new Set(combo.keys), new Map(), 2);
      await this.resolve(null);
    } else {
      const lined = findMatches(this.grid).length > 0;
      if (!lined && !carry) {
        swapCells(this.grid, r1, c1, r2, c2); this.move(a, r1, c1); this.move(b, r2, c2);
        haptic('error'); sfx('bad');
        await this.tick(wait(200));
        this.shake(a); this.shake(b);
        await this.tick(wait(240));
        this.setIdle(); this.emit();
        this.armHint();
        this.runNext();
        return;
      }
      this.spendMove();
      if (lined) await this.resolve([a, b]);
      else { this.helped = true; await this.deliver(); await this.resolve(null); } // un caffè portato giù a mano, senza fila
    }
    if (this.guide) { this.guide = null; this.say('Bravo! Ora continua tu.'); }
    await this.settle();
  }

  spendMove() { if (this.mode !== 'rush') this.moves--; }

  // Fine di una mossa: carbone, bollini, rimescolata se serve, controllo della fine, salvataggio.
  // `turn` = false per gli attrezzi: non sono mosse, quindi non fanno avanzare il carbone né i bollini.
  async settle(turn = true) {
    if (turn) this.dull = this.helped ? 0 : this.dull + 1;
    this.helped = false;
    if (this.mode !== 'rush' && !this.done()) await this.burnCoal(turn);
    if (this.bellHit) {
      this.bellHit = false;
      if (this.done()) this.bellPoints();
      else if (MINI_ON) return this.ring();
      else this.bellMoves();
    } else if (turn) this.maybeBell();
    await this.finishTurn();
  }

  async finishTurn() {
    if (!this.done() && this.moves > 0 && !findMove(this.grid)) await this.shuffle();
    this.setIdle();
    this.guard(this.checkEnd());
    if (!this.over) { this.persist(); this.armHint(); this.chat(); }
    this.emit();
    this.runNext();
  }

  // ---------- il cliente ----------
  // Il cliente dice la sua a metà ordine, quando restano poche mosse (`half` e `low` in data.js) e quando si annoia,
  // una volta sola per partita e senza coprire gli avvisi del gioco.
  chat() {
    if (this.mode === 'rush') return;
    const bored = this.dull >= BORED_AFTER;
    if (bored) this.react('bored', TALK_MS);
    if (this.talk) return;
    const goals = this.goals(), sum = (k) => goals.reduce((n, g) => n + g[k], 0);
    const line = this.moves <= 3 ? 'low' : bored ? 'bored' : sum('left') <= sum('need') / 2 ? 'half' : null;
    if (!line || this.said[line]) return;
    this.said[line] = true;
    this.say(bored && line === 'bored' ? BORED[Math.floor(Math.random() * BORED.length)] : this.lvl[line]);
  }

  // Colpo grosso o reazione a catena: esulta ad alta voce, la prima volta con la sua frase (`wow` in data.js).
  cheer() {
    haptic('heavy');
    this.react('happy', TALK_MS);
    if (this.talk && this.talk.rank) return; // c'è un avviso, una spiegazione o un'altra esclamazione: la sua frase resta per dopo
    const own = !this.said.wow && this.lvl.wow;
    this.said.wow = true;
    this.say(own || PRAISE[Math.floor(Math.random() * PRAISE.length)], { loud: true });
  }

  // Cambia espressione ('happy', 'wow', 'worried', 'bored': vedi avatars.js), poi torna come prima.
  react(look, ms = 1500) {
    clearTimeout(this.lookTimer);
    this.look = look;
    this.lookTimer = setTimeout(() => { this.look = null; this.emit(); }, ms);
  }

  // La faccia da mostrare adesso: la reazione del momento, altrimenti preoccupata se restano poche mosse.
  mood() { return this.look || (this.mode !== 'rush' && !this.over && this.moves <= 3 ? 'worried' : null); }

  // ---------- campanello ----------
  // Ogni tanto un ingrediente prende un campanello (vedi minigames.js). Solo negli ordini, non nell'ora di punta.
  maybeBell() {
    if (this.mode === 'rush' || this.bells >= BELL_MAX || this.done()) return;
    // nella pizza del giorno arriva anche a chi è agli inizi: dev'essere uguale per tutti
    if (this.mode !== 'daily' && this.progress.unlocked < MINI_UNLOCK) return;
    if (countBells(this.grid)) return;
    if (++this.sinceBell < BELL_EVERY || this.rnd() < 0.5) return;
    const x = placeBell(this.grid, () => this.rnd());
    if (!x) return;
    this.bells++;
    this.sinceBell = 0;
    this.bounce(x);
    sfx('special');
    this.say(MINI_ON ? 'Un campanello! Mettilo in fila per un mini gioco.' : `Un +${BELL_MOVES}! Mettilo in fila per avere ${BELL_MOVES} mosse in più.`);
  }

  // Campanello messo in fila, mini giochi spenti: mosse in più subito, senza fermare la partita.
  bellMoves() {
    this.moves += BELL_MOVES;
    this.extra += BELL_MOVES;
    haptic('success'); sfx('special');
    this.say(`+${BELL_MOVES} mosse!`);
  }

  // Il campanello che chiude l'ordine: le mosse non servono più, valgono punti (come le mosse avanzate).
  bellPoints() {
    const pts = BELL_MOVES * 50;
    this.score += pts;
    haptic('success'); sfx('special');
    this.say(`Il +${BELL_MOVES} vale ${pts} punti!`);
  }

  // Campanello messo in fila (mini giochi accesi): si ferma tutto e parte un giro di mini gioco (finestra 'bell').
  ring() {
    const kind = KINDS[Math.floor(Math.random() * KINDS.length)];
    this.clearHint();
    this.persist();
    haptic('success'); sfx('special');
    playMusic('mini', true);
    this.modal = { type: 'bell', kind };
    this.emit();
  }

  // Fine del giro: le mosse vinte, poi la mossa finisce come le altre (rimescola, controlla la fine, salva).
  bellDone(points) {
    if (!this.modal || this.modal.type !== 'bell') return;
    const add = quickMoves(this.modal.kind, points);
    this.moves += add;
    this.extra += add;
    this.modal = null;
    playMusic(this.lvl.mood, false, true);
    this.say(add ? `Bravo! +${add} ${add === 1 ? 'mossa' : 'mosse'}` : 'Peccato, niente mosse in più.');
    this.guard(this.finishTurn());
  }

  // Carbone: se per COAL_TURNS mosse non ne togli nessuno, brucia un ingrediente lì accanto.
  async burnCoal(turn = true) {
    const hit = this.coalHit;
    this.coalHit = false;
    if (hit || !countOf(this.grid, COAL)) { this.burn = 0; return; }
    if (!turn) return;
    this.burn++;
    if (this.burn === COAL_TURNS - 1) this.say('Attento: il carbone sta per allargarsi!', { hot: true });
    if (this.burn < COAL_TURNS) return;
    this.burn = 0;
    const x = spreadCoal(this.grid, () => this.rnd());
    if (!x) return;
    this.say('Il carbone si è allargato! Toglilo con una fila lì accanto.', { hot: true });
    this.react('worried', TALK_MS);
    this.bounce(x);
    haptic('error'); sfx('bad');
    this.emit();
    await this.tick(wait(300));
  }

  async resolve(swapped) {
    let combo = 0;
    while (true) {
      const groups = findMatches(this.grid);
      if (!groups.length) break;
      combo++;
      const clear = new Set();
      for (const g of groups) for (const [r, c] of g.cells) clear.add(keyOf(r, c));
      const sw = swapped;
      const create = planSpecials(groups, (r, c) => !!sw && sw.includes(this.grid[r][c]));
      await this.clearSet(clear, create, combo);
      swapped = null;
    }
    if (combo >= 3) this.cheer();
    if (combo > this.progress.stats.combo) this.stat({ combo });
    return combo;
  }

  // Applica clearStep() delle regole e ci mette sopra animazioni, suoni e punti.
  async clearSet(clear, create, combo) {
    const { beams, blasts, fired, created, removed, damaged, cat } = clearStep(this.grid, clear, create, (t) => this.wants(t));
    this.flames(beams, blasts);
    for (const t of created) this.bounce(t);
    for (const t of damaged) this.bounce(t);
    if (cat) this.wake(cat);
    countMade(this.made, created);
    // un campanello in fila (anche se lì nasce un Forno o una Pala) fa partire il mini gioco
    for (const x of created) if (x.bell) { x.bell = false; this.bellHit = true; }
    if (removed.some(({ x }) => x.bell)) this.bellHit = true;
    const st = this.progress.stats;
    const { fire = 0, bomb = 0, pala = 0 } = countMade({}, created);
    const dough = removed.filter(({ x }) => x.t === DOUGH).length, coal = removed.filter(({ x }) => x.t === COAL).length;
    if (created.length || dough || coal) this.stat({ fire: st.fire + fire, bomb: st.bomb + bomb, pala: st.pala + pala, dough: st.dough + dough, coal: st.coal + coal });
    if (created.length || dough || coal || damaged.length || cat) this.helped = true;
    if (created.length) { haptic('heavy'); this.react('wow'); }
    if (blasts.length) { haptic('heavy'); sfx('boom'); }
    else if (created.length) sfx('special');
    else if (fired) sfx('fire');
    // La prima speciale di ogni tipo si spiega sul momento.
    if (fire && !st.fire) this.say('Un Forno! Mettilo in fila: brucia riga e colonna.', { hold: 5000 });
    else if (bomb && !st.bomb) this.say('Una Bomba! Scambiala con un vicino: scoppia tutto attorno.', { hold: 5000 });
    else if (pala && !st.pala) this.say('Una Pala! Scambiala con un ingrediente: li prende tutti.', { hold: 5000 });

    let pine = 0, sr = 0, scc = 0;
    const flown = {}, n = removed.length;
    for (const { x: t, r, c } of removed) {
      if (this.wants(t.t)) {
        this.helped = true;
        flown[t.t] = (flown[t.t] || 0) + 1;
        if (flown[t.t] <= 2) this.fx({ kind: 'fly', t: t.t, r, c });
      }
      if (n <= POPS) this.fx({ kind: 'pop', r, c });
      this.collect(t.t);
      if (t.t === COAL) this.coalHit = true;
      if (t.t === 6) pine++;
      sr += r; scc += c;
      this.pop(t);
    }
    const pts = n * 10 * combo;
    this.score += pts;
    if (n) { this.fx({ kind: 'float', text: '+' + pts, r: sr / n, c: scc / n }); haptic('light'); if (!created.length && !fired) sfx('pop' + Math.min(combo, 4)); }
    if (n >= BIG_HIT) this.cheer();
    if (pine && this.lvl.nonno) { sfx('nonno'); this.say(NONNO[this.nonnoCount++ % NONNO.length], { face: 'gennaro', hot: true }); }
    this.emit();
    await this.tick(wait(cat && !cat.hp ? 420 : 180)); // il gatto che se ne va si guarda, prima che cada il resto
    removed.forEach(({ x }) => this.tiles.delete(x.id));
    await this.fall();
  }

  // Cade tutto quello che può, poi i caffè arrivati in fondo escono.
  async fall() {
    await this.gravity();
    await this.tick(wait(280));
    await this.deliver();
  }

  // I caffè in fondo alla loro colonna escono, le colonne scendono, e magari ne arriva un altro.
  async deliver() {
    for (let cups; (cups = serveCups(this.grid)).length;) {
      this.serve(cups);
      await this.tick(wait(260));
      for (const { x } of cups) this.tiles.delete(x.id);
      await this.gravity();
      await this.tick(wait(280));
    }
  }

  async gravity() {
    const { moved, holes } = collapse(this.grid);
    for (const m of moved) this.move(m.x, m.r, m.c);
    const fresh = holes.map((h) => (this.grid[h.r][h.c] = this.makeTile({ t: this.pick(h.c) }, h.r, h.c, h.from)));
    this.emit();
    await this.tick(nextFrame());
    for (const t of fresh) this.move(t, t.r, t.c);
  }

  // Caffè arrivati in fondo: scivolano fuori dal tagliere, verso il cliente.
  serve(cups) {
    this.helped = true;
    for (const { x, r, c } of cups) {
      this.score += CUP_POINTS;
      this.fx({ kind: 'float', text: '+' + CUP_POINTS, r: r - 0.4, c });
      Animated.parallel([
        Animated.timing(x.rv, { toValue: r + 1, duration: 240, useNativeDriver: true }),
        Animated.timing(x.op, { toValue: 0, duration: 240, useNativeDriver: true }),
      ]).start();
    }
    haptic('success'); sfx('cup');
    this.react('happy', TALK_MS);
    const left = countOf(this.grid, CUP);
    this.say(left ? `Un caffè è arrivato! ${left === 1 ? 'Ne manca uno' : `Ne mancano ${left}`}.` : 'Ah, il caffè! Ci voleva.', { loud: !left });
    this.emit();
  }

  // Il gatto è stato disturbato: si scuote; quando ne ha abbastanza si alza e lascia libere le sue caselle.
  wake(cat) {
    if (cat.hp > 0) {
      this.shake(cat);
      sfx('purr');
      this.say(cat.hp === 1 ? 'Il gatto ha aperto un occhio: ancora una fila!' : `Il gatto si è mosso! Ancora ${cat.hp} file lì accanto.`);
      return;
    }
    // Un saltello, e giù dal tagliere (con "riduci movimento" svanisce).
    const to = (v, toValue, duration) => Animated.timing(v, { toValue, duration, useNativeDriver: true });
    (motion.reduce ? to(cat.op, 0, 300) : Animated.sequence([to(cat.rv, cat.r - 0.45, 150), to(cat.rv, cat.r + 2.8, 260)])).start();
    setTimeout(() => { this.tiles.delete(cat.id); this.emit(); }, 420);
    haptic('success'); sfx('meow');
    this.say('Il gatto se ne va: posto libero!', { loud: true });
  }

  async shuffle() {
    this.say('Rimescolo gli ingredienti…');
    reshuffle(this.grid, () => this.pick());
    this.emit();
    await this.tick(wait(300));
  }

  // ---------- stato ----------
  // L'ordine ha ancora bisogno di questo ingrediente?
  wants(t) { return !!this.lvl.need[t] && (this.got[t] || 0) < this.lvl.need[t]; }

  collect(t) {
    if (t >= T.length) return; // non è un ingrediente
    this.got = { ...this.got, [t]: (this.got[t] || 0) + 1 }; // oggetto nuovo: chi lo disegna vede che è cambiato
    if (this.lvl.need[t] && this.got[t] === this.lvl.need[t]) { this.say(`${T[t].n}: perfetto così!`); this.react('happy'); }
  }

  // Obiettivi dell'ordine con quanti ne mancano (vedi goalsOf nelle regole).
  goals() { return this.mode === 'rush' || !this.lvl ? [] : goalsOf(this.lvl, this.got, this.made, this.grid); }
  done() { return this.mode !== 'rush' && goalsDone(this.goals()); }

  // Mosse avanzate "guadagnate": quelle regalate da Legna e campanello non valgono stelle né bonus.
  earned() { return Math.max(0, this.moves - this.extra); }
  stars() { return starsFor(this.earned(), this.startMoves); }

  // Traguardi raggiunti con questa partita: gettoni subito, da mostrare nella finestra finale.
  trophies() {
    const res = checkTrophies(this.progress);
    this.progress = res.progress;
    return res.won;
  }

  async checkEnd() {
    if (this.over) return;
    if (this.mode === 'rush') {
      if (this.timeLeft > 0) return;
      this.over = true;
      this.clearHint();
      const res = recordRush(this.progress, this.score);
      this.progress = res.progress;
      const trophies = this.trophies();
      this.persist();
      stopMusic();
      haptic('success'); sfx('win');
      this.emit();
      await this.tick(wait(400));
      this.modal = { type: 'rush', record: res.record, gained: res.gained, trophies };
      this.emit();
    } else if (this.done()) {
      this.over = true;
      this.clearHint();
      this.sel = null;
      // Conti fatti adesso: il gran finale consuma le mosse avanzate, ma è solo spettacolo.
      const left = this.earned(), gifts = this.moves - left, used = this.startMoves + this.extra - this.moves;
      const bonus = left * 50, total = this.score + bonus, stars = this.stars();
      let record = false, gained = 0, streak = 0, mini = null;
      this.stat({ served: this.progress.stats.served + 1 });
      if (this.mode === 'daily') {
        const before = this.progress;
        this.progress = recordDaily(before, this.day);
        gained = this.progress.coins - before.coins;
        streak = dailyStreak(this.progress, this.day);
      } else {
        mini = bonusMini(this.lvlIdx, this.progress.unlocked);
        const first = !this.progress.best[this.lvlIdx]; // al primo servizio non c'è un record da battere
        const res = recordWin(this.progress, this.lvlIdx, stars, total);
        this.progress = res.progress; record = res.record && !first; gained = res.gained;
      }
      const trophies = this.trophies();
      this.persist();
      const skipped = await this.party(left);
      this.score = total;
      stopMusic();
      if (!this.away) { haptic('success'); sfx('win'); }
      this.emit();
      await this.tick(wait(skipped ? 80 : 400));
      this.modal = { type: 'win', bonus, stars, record, gained, streak, trophies, mini, left, gifts, used };
      this.emit();
    } else if (this.moves <= 0) {
      this.over = true;
      this.clearHint();
      if (this.mode === 'level') this.progress = recordLoss(this.progress, this.lvlIdx);
      const trophies = this.trophies();
      this.persist();
      stopMusic();
      haptic('error'); sfx('lose');
      await this.tick(wait(400));
      this.modal = { type: 'lose', trophies, gift: this.mode === 'level' ? patience(this.progress, this.lvlIdx) : 0 };
      this.emit();
    }
  }

  // Gran finale: le mosse avanzate diventano Forni e Bombe, una alla volta (+50 punti l'una), poi scattano tutti insieme.
  // Solo spettacolo: stelle, record e gettoni sono già salvati, e il totale è quello di sempre. Si salta toccando
  // la scacchiera; con "riduci movimento", o se il giocatore è già uscito, non c'è. Restituisce true se è stato saltato.
  async party(n) {
    if (!n || motion.reduce || this.away) return false;
    const show = this.finale = { done: false };
    const stop = new Promise((r) => { show.skip = () => { show.done = true; r(); }; });
    const pause = (ms) => this.tick(Promise.race([wait(ms), stop]));
    haptic('success');
    this.say(`${qty(n, 'mossa avanzata', 'mosse avanzate')}: tutto in forno!`, { hold: 4000 });
    this.react('happy', 6000);
    await pause(350);
    const free = this.grid.flat().filter((x) => isIng(x) && !x.sp && !x.lock && !x.bell).map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]);
    const gap = Math.max(60, Math.min(140, 1500 / n));
    for (let i = 0; i < n && !show.done; i++) {
      this.moves--;
      this.score += 50;
      if (free[i]) {
        const x = free[i][1];
        x.sp = i % 3 === 2 ? 'bomb' : 'fire';
        this.bounce(x);
        this.fx({ kind: 'float', text: '+50', r: x.r, c: x.c });
      }
      haptic('light'); sfx('pop' + (1 + (i % 4)));
      this.emit();
      await pause(gap);
    }
    stopMusic(); // un attimo di silenzio, poi il botto
    await pause(300);
    if (!show.done) {
      const lit = this.grid.flat().filter((x) => x && x.sp).map((x) => keyOf(x.r, x.c));
      const { beams, blasts, removed, cat } = clearStep(this.grid, new Set(lit), new Map());
      this.flames(beams, blasts);
      for (const { x } of removed) this.pop(x);
      if (cat) this.wake(cat);
      haptic('heavy'); sfx('finale');
      this.emit();
      await pause(200);
      removed.forEach(({ x }) => this.tiles.delete(x.id));
      await this.gravity();
      await pause(450);
    }
    this.finale = null;
    return show.done;
  }

  skipFinale() { if (this.finale) this.finale.skip(); }

  // Avviso del gioco (non del cliente): va nella riga sotto gli attrezzi.
  note(text) {
    clearTimeout(this.noteTimer);
    this.notice = text;
    this.noteTimer = setTimeout(() => { this.notice = null; this.emit(); }, 2400);
    this.emit();
  }

  // `hot`: un avviso, in rosso. `loud`: un'esclamazione, scritta in grande. `face`: chi parla al posto del cliente.
  // `hold`: una spiegazione, che resta per tanti millisecondi.
  // Finché una frase è a schermo la copre solo una che conta almeno quanto lei: avvisi, spiegazioni, esclamazioni, il resto.
  say(text, { face, hot, loud, hold = 0 } = {}) {
    const rank = hot ? 3 : hold ? 2 : loud ? 1 : 0;
    if (this.talk && rank < this.talk.rank) return;
    clearTimeout(this.talkTimer);
    this.talk = { text, face, hot, loud, rank };
    this.talkTimer = setTimeout(() => { this.talk = null; this.emit(); }, hold || TALK_MS);
    this.emit();
  }

  // Vampate dei Forni e scoppi delle Bombe. Tante Bombe insieme partono una dietro l'altra, come i fuochi d'artificio.
  flames(beams, blasts) {
    for (const b of beams) this.fx({ kind: 'beam', ...b });
    blasts.forEach((b, i) => this.fx({ kind: 'blast', ...b, delay: i * Math.min(50, 300 / blasts.length) }));
    if (blasts.length) this.quake(blasts.length > 1 || blasts[0].d > BLAST ? 1.6 : 1);
  }

  // Scossa del tagliere quando scoppia una Bomba.
  quake(k = 1) {
    if (motion.reduce) return;
    Animated.sequence([-5, 5, -4, 3, -1, 0].map((x) => Animated.timing(this.jolt, { toValue: x * k, duration: 45, useNativeDriver: true }))).start();
  }

  // Effetti (fiammate, scoppi, punti, ingredienti che volano). Quelli nati insieme spariscono insieme, con un aggiornamento solo.
  fx(e) {
    const id = ++this.uid;
    this.effects = [...this.effects, { ...e, id }];
    if (this.fxBatch) { this.fxBatch.add(id); return; }
    const batch = this.fxBatch = new Set([id]);
    Promise.resolve().then(() => { this.fxBatch = null; });
    setTimeout(() => { this.effects = this.effects.filter((x) => !batch.has(x.id)); this.emit(); }, 900);
  }

  // Messaggio da condividere (dalla finestra di fine partita), con il link per provare il gioco.
  shareText() {
    const text = (what) => `🍕 Pizzaiolo Pazzo\n${what}\n${LINK}`;
    if (this.mode === 'rush') return text(`Ora di punta: ${this.score} punti in ${RUSH_SECONDS} secondi! Tu quanti ne fai?`);
    const { stars, used } = this.modal;
    const done = `${servita(this.lvl)} in ${qty(used, 'mossa', 'mosse')} ${'⭐'.repeat(stars)} (${this.score} punti)`;
    if (this.mode !== 'daily') return text(`Ordine ${this.lvlIdx + 1}: ${done}`);
    const [, m, d] = this.day.split('-').map(Number);
    return text(`Pizza del giorno ${d}/${m}: ${done}. È uguale per tutti: tocca a te!`);
  }
}
