import { Animated } from 'react-native';
import { N, DOUGH, COAL, COAL_TURNS, T, NONNO, PRAISE, TOOLS, LOGS, RUSH, RUSH_SECONDS, levelFor } from './data';
import {
  keyOf, canMove, findMatches, findMove, swapCells, planSpecials, clearStep, collapse,
  newBoard, reshuffle, comboClear, starsFor, plainCell, goalsOf, goalsDone, spreadCoal, countMade, countOf,
  placeBell, countBells,
} from './rules';
import { pizzaSpots } from './spots';
import { emptyProgress, recordWin, recordDaily, recordRush, recordMini, checkTrophies, dailyLevel, dailyStreak, dayKey, seeded } from './progress';
import { bonusMini, quickMoves, BELL_EVERY, BELL_MAX, BELL_MOVES, MINI_ON, MINI_UNLOCK, KINDS } from './minigames';
import { sfx, playMusic, stopMusic } from './sound';
import { haptic } from './haptic';
import { motion } from './motion';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
// Una mossa a metà (animazioni in corso) si interrompe se nel frattempo la partita cambia:
// esci dall'ora di punta, ricominci, apri un altro ordine. Vedi Game.tick e Game.guard.
const CANCEL = new Error('partita cambiata');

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
    this.made = {}; // Forni e Pale creati in questo ordine
    this.burn = 0;  // mosse di fila senza togliere carbone
    this.extra = 0; // mosse regalate (Legna, campanello): non contano per stelle e bonus
    this.spots = {};
    this.tiles = new Map();
    this.grid = [];
    this.modal = null;
    this.over = true;
    this.busy = false;
    this.sel = null;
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

  // Si torna alla mappa. Un ordine resta in sospeso; l'ora di punta invece si abbandona.
  leave() {
    this.clearHint();
    stopMusic();
    this.tool = null;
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
  setup(mode, idx, lvl, cells) {
    this.gen++;
    this.clearHint();
    this.stopClock();
    this.mode = mode;
    this.lvlIdx = idx;
    this.lvl = lvl;
    this.startMoves = lvl.moves;
    this.over = true;
    this.setIdle();
    this.sel = null;
    this.tool = null;
    this.guide = null;
    this.talk = null;
    this.notice = null;
    this.tiles = new Map();
    this.grid = cells.map((row, r) => row.map((x, c) => this.makeTile(x, r, c)));
    this.genSpots();
    this.bells = 0;     // campanelli comparsi in questo ordine
    this.sinceBell = 0; // mosse dall'ultimo campanello
    this.bellHit = false;
  }

  fresh() {
    this.moves = this.startMoves;
    this.score = 0;
    this.got = {};
    this.made = {};
    this.burn = 0;
    this.nonnoCount = 0;
    this.extra = 0;
    this.isNew = true; // conta come partita giocata quando si inforna
    this.modal = { type: 'start' };
    this.emit();
  }

  startLevel(idx = this.lvlIdx) {
    const lvl = levelFor(idx);
    this.day = null;
    this.setup('level', idx, lvl, newBoard(lvl));
    this.fresh();
  }

  // Pizza del giorno: stesso ordine e stessa scacchiera di partenza per tutti.
  startDaily(day = dayKey()) {
    const { idx, seed, lvl } = dailyLevel(day);
    this.day = day;
    this.setup('daily', idx, lvl, newBoard(lvl, seeded(seed)));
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
    this.day = daily ? cur.day : null;
    this.setup(daily ? 'daily' : 'level', cur.lvlIdx, daily ? dailyLevel(cur.day).lvl : levelFor(cur.lvlIdx), cur.grid);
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
    // Primissima partita: una mano mostra subito quale scambio fare.
    if (this.mode === 'level' && this.lvlIdx === 0 && this.progress.unlocked === 0 && this.moves === this.startMoves) this.guide = findMove(this.grid);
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

  async useTool(p) {
    const name = this.tool;
    this.tool = null;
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
    await this.settle();
  }

  // Legna nel forno: il cliente stava andando via, ma con qualche mossa in più resta.
  canAddLogs() { return this.mode !== 'rush' && this.progress.coins >= LOGS.cost; }
  addLogs() {
    if (!this.modal || this.modal.type !== 'lose' || !this.canAddLogs()) return;
    this.spend(LOGS.cost);
    this.moves += LOGS.moves;
    this.extra += LOGS.moves;
    this.modal = null;
    this.over = false;
    playMusic(this.lvl.mood);
    this.persist();
    this.say(`Altre ${LOGS.moves} mosse. Forza!`);
    this.armHint();
  }

  pick() { const ts = this.lvl.types; return ts[Math.floor(Math.random() * ts.length)]; }

  genSpots() { this.spots = pizzaSpots(this.lvl, this.lvlIdx); }

  // ---------- tessere ----------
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
  // Se il giocatore sta fermo qualche secondo, due tessere scambiabili ondeggiano.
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
  }

  showHint() {
    if (this.busy || this.over || this.modal || motion.reduce) return;
    const m = this.guide || findMove(this.grid);
    if (!m) return;
    const tiles = m.map(([r, c]) => this.grid[r][c]).filter(Boolean);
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
  // Impasto crudo e ingredienti infarinati non si spostano: la tessera si scuote e basta.
  refuse(tile) {
    this.sel = null;
    this.shake(tile);
    haptic('error'); sfx('bad');
    this.emit();
  }

  tap(p) {
    if (this.busy || this.over) return;
    if (this.tool) return this.guard(this.useTool(p));
    this.armHint();
    const tile = this.grid[p.r][p.c];
    if (!canMove(tile)) return this.refuse(tile);
    const s = this.sel;
    if (s && Math.abs(s.r - p.r) + Math.abs(s.c - p.c) === 1) { this.sel = null; this.guard(this.trySwap(s.r, s.c, p.r, p.c)); return; }
    this.sel = s && s.r === p.r && s.c === p.c ? null : p;
    this.emit();
  }

  swipe(p, dr, dc) {
    if (this.tool) return this.tap(p); // con un attrezzo in mano conta solo dove hai toccato
    const r2 = p.r + dr, c2 = p.c + dc;
    if (r2 < 0 || r2 >= N || c2 < 0 || c2 >= N) return;
    this.sel = null;
    this.guard(this.trySwap(p.r, p.c, r2, c2));
  }

  async trySwap(r1, c1, r2, c2) {
    if (this.busy || this.over) return;
    const a = this.grid[r1][c1], b = this.grid[r2][c2];
    if (!canMove(a) || !canMove(b)) { this.armHint(); return this.refuse(canMove(a) ? b : a); }
    this.busy = true;
    this.clearHint();
    swapCells(this.grid, r1, c1, r2, c2); this.move(a, r2, c2); this.move(b, r1, c1);
    sfx('swap');
    this.emit();
    await this.tick(wait(200));

    const combo = comboClear(this.grid, a, b);
    if (combo) {
      this.spendMove();
      if (combo.kind === 'all') this.say('Forno a 900 gradi!');
      else if (combo.kind === 'fire') this.say('Tutti in forno!');
      else if (combo.kind === 'cross') this.say('Doppio forno!');
      haptic('heavy'); sfx('fire');
      await this.clearSet(new Set(combo.keys), new Map(), 2);
      await this.resolve(null);
    } else {
      if (!findMatches(this.grid).length) {
        swapCells(this.grid, r1, c1, r2, c2); this.move(a, r1, c1); this.move(b, r2, c2);
        haptic('error'); sfx('bad');
        await this.tick(wait(200));
        this.shake(a); this.shake(b);
        await this.tick(wait(240));
        this.setIdle(); this.emit();
        this.armHint();
        return;
      }
      this.spendMove();
      await this.resolve([a, b]);
    }
    if (this.guide) { this.guide = null; this.say('Bravo! Ora continua tu.'); }
    await this.settle();
  }

  spendMove() { if (this.mode !== 'rush') this.moves--; }

  // Fine di una mossa (o di un attrezzo): rimescola se serve, controlla se è finita, salva.
  async settle() {
    if (this.mode !== 'rush' && !this.done()) await this.burnCoal();
    if (this.bellHit) {
      this.bellHit = false;
      if (this.done()) this.bellPoints();
      else if (MINI_ON) return this.ring();
      else this.bellMoves();
    } else this.maybeBell();
    await this.finishTurn();
  }

  async finishTurn() {
    if (!this.done() && this.moves > 0 && !findMove(this.grid)) await this.shuffle();
    this.setIdle();
    this.guard(this.checkEnd());
    if (!this.over) { this.persist(); this.armHint(); }
    this.emit();
  }

  // ---------- campanello ----------
  // Ogni tanto un ingrediente prende un campanello (vedi minigames.js). Solo negli ordini, non nell'ora di punta.
  maybeBell() {
    if (this.mode === 'rush' || this.progress.unlocked < MINI_UNLOCK || this.bells >= BELL_MAX || this.done()) return;
    if (countBells(this.grid)) return;
    if (++this.sinceBell < BELL_EVERY || Math.random() < 0.5) return;
    const x = placeBell(this.grid);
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
  async burnCoal() {
    const hit = this.coalHit;
    this.coalHit = false;
    if (hit || !countOf(this.grid, COAL)) { this.burn = 0; return; }
    this.burn++;
    if (this.burn === COAL_TURNS - 1) this.say('Attento: il carbone sta per allargarsi!', null, true);
    if (this.burn < COAL_TURNS) return;
    this.burn = 0;
    const x = spreadCoal(this.grid);
    if (!x) return;
    this.say('Il carbone si è allargato! Toglilo con una fila lì accanto.', null, true);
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
    if (combo >= 3) { this.say(PRAISE[Math.floor(Math.random() * PRAISE.length)]); haptic('heavy'); }
    if (combo > this.progress.stats.combo) this.stat({ combo });
    return combo;
  }

  // Applica clearStep() delle regole e ci mette sopra animazioni, suoni e punti.
  async clearSet(clear, create, combo) {
    const wanted = (t) => !!this.lvl.need[t] && (this.got[t] || 0) < this.lvl.need[t];
    const { beams, fired, created, removed, damaged } = clearStep(this.grid, clear, create, wanted);
    for (const b of beams) this.fx({ kind: 'beam', ...b });
    for (const t of created) this.bounce(t);
    for (const t of damaged) this.bounce(t);
    countMade(this.made, created);
    // un campanello in fila (anche se lì nasce un Forno o una Pala) fa partire il mini gioco
    for (const x of created) if (x.bell) { x.bell = false; this.bellHit = true; }
    if (removed.some(({ x }) => x.bell)) this.bellHit = true;
    const st = this.progress.stats;
    const fire = created.filter((x) => x.sp !== 'bomb').length, pala = created.length - fire;
    const dough = removed.filter(({ x }) => x.t === DOUGH).length, coal = removed.filter(({ x }) => x.t === COAL).length;
    if (fire || pala || dough || coal) this.stat({ fire: st.fire + fire, pala: st.pala + pala, dough: st.dough + dough, coal: st.coal + coal });
    if (created.length) { haptic('heavy'); sfx('special'); }
    else if (fired) sfx('fire');

    let pine = 0, sr = 0, scc = 0;
    const flown = {};
    for (const { x: t, r, c } of removed) {
      if (wanted(t.t) && (flown[t.t] || 0) < 2) {
        flown[t.t] = (flown[t.t] || 0) + 1;
        this.fx({ kind: 'fly', t: t.t, r, c });
      }
      this.collect(t.t);
      if (t.t === COAL) this.coalHit = true;
      if (t.t === 6) pine++;
      sr += r; scc += c;
      this.pop(t);
    }
    const n = removed.length;
    const pts = n * 10 * combo;
    this.score += pts;
    if (n) { this.fx({ kind: 'float', text: '+' + pts, r: sr / n, c: scc / n }); haptic('light'); if (!created.length && !fired) sfx('pop' + Math.min(combo, 4)); }
    if (pine && this.lvl.nonno) sfx('nonno');
    if (pine && this.lvl.nonno) this.say(NONNO[this.nonnoCount++ % NONNO.length], 'gennaro', true);
    this.emit();
    await this.tick(wait(180));
    removed.forEach(({ x }) => this.tiles.delete(x.id));
    await this.gravity();
    await this.tick(wait(280));
  }

  async gravity() {
    const { moved, holes } = collapse(this.grid);
    for (const m of moved) this.move(m.x, m.r, m.c);
    const fresh = holes.map((h) => (this.grid[h.r][h.c] = this.makeTile({ t: this.pick() }, h.r, h.c, h.from)));
    this.emit();
    await this.tick(nextFrame());
    for (const t of fresh) this.move(t, t.r, t.c);
  }

  async shuffle() {
    this.say('Rimescolo gli ingredienti…');
    reshuffle(this.grid, () => this.pick());
    this.emit();
    await this.tick(wait(300));
  }

  // ---------- stato ----------
  collect(t) {
    if (t >= COAL) return;
    this.got[t] = (this.got[t] || 0) + 1;
    if (this.lvl.need[t] && this.got[t] === this.lvl.need[t]) this.say(`${T[t].n}: perfetto così!`);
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
      const bonus = this.earned() * 50;
      this.score += bonus;
      const stars = this.stars();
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
        const res = recordWin(this.progress, this.lvlIdx, stars, this.score);
        this.progress = res.progress; record = res.record && !first; gained = res.gained;
      }
      const trophies = this.trophies();
      this.persist();
      stopMusic();
      haptic('success'); sfx('win');
      this.emit();
      await this.tick(wait(400));
      this.modal = { type: 'win', bonus, stars, record, gained, streak, trophies, mini };
      this.emit();
    } else if (this.moves <= 0) {
      this.over = true;
      const trophies = this.trophies();
      this.persist();
      stopMusic();
      haptic('error'); sfx('lose');
      await this.tick(wait(400));
      this.modal = { type: 'lose', trophies };
      this.emit();
    }
  }

  // Avviso del gioco (non del cliente): va nella riga sotto gli attrezzi.
  note(text) {
    clearTimeout(this.noteTimer);
    this.notice = text;
    this.noteTimer = setTimeout(() => { this.notice = null; this.emit(); }, 2400);
    this.emit();
  }

  say(text, face, hot) {
    clearTimeout(this.talkTimer);
    this.talk = { text, face, hot };
    this.talkTimer = setTimeout(() => { this.talk = null; this.emit(); }, 2400);
    this.emit();
  }

  fx(e) {
    const id = ++this.uid;
    this.effects = [...this.effects, { ...e, id }];
    setTimeout(() => { this.effects = this.effects.filter((x) => x.id !== id); this.emit(); }, 900);
  }

  shareText() {
    if (this.mode === 'rush') return `🍕 Pizzaiolo Pazzo — Ora di punta: ${this.score} punti in ${RUSH_SECONDS} secondi!`;
    return `🍕 Pizzaiolo Pazzo — ${this.lvl.pizza} servita in ${this.startMoves + this.extra - this.moves} mosse ${'⭐'.repeat(this.stars())} (${this.score} pt)`;
  }
}
