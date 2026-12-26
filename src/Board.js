import { memo, useEffect, useMemo, useState } from 'react';
import { View, Animated, Easing, PanResponder, StyleSheet } from 'react-native';
import { N, PALA, BOMB, DOUGH, COAL, CUP, CAT } from './data';
import { board } from './art';
import { Icon, drawing } from './icons';
import Sprite from './Sprite';
import { C, F } from './theme';
import { motion } from './motion';
import { BELL_MOVES } from './minigames';

export const PAD = 3;

// Pala e Bomba non sono ingredienti ma oggetti da usare: un po' più grandi, con un alone dorato, e respirano piano.
// Le loro immagini sono larghe `SHINE` caselle, perché l'alone esce dai bordi (vedi Pieces.shine in scripts/art/lib).
const SHINE = 1.44;
function Tool({ name, size }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (motion.reduce) return;
    const to = (toValue) => Animated.timing(v, { toValue, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  const w = size * SHINE, at = (size - w) / 2;
  return (
    <Animated.View style={{ position: 'absolute', left: at, top: at, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] }}>
      <Sprite source={board[name]} w={w} />
    </Animated.View>
  );
}

// Tutto sta appoggiato sul tagliere, a grandezza piena: quello che un ingrediente ha di speciale lo dice un segno piccolo
// nell'angolo, tutti con lo stesso tratto: la fiamma del Forno, il lucchetto, il "+2".
// `mark`: 'sel' = scelta con un tocco, o in attesa di essere scambiata; 'hint' = suggerimento fermo ("riduci movimento").
const Tile = memo(function Tile({ tile, t, sp, hp, lock, bell, cell, mark }) {
  const g = cell * 0.02, size = (t === CAT ? 2 : 1) * cell - 2 * g; // il gatto occupa quattro caselle
  // Pala e Bomba si riconoscono dal tipo: quando vengono usate perdono `sp` ma restano a schermo finché spariscono.
  // Un ingrediente con `sp` 'bomb' è diventato una Bomba per la Pala, e sta per scoppiare.
  const tool = t === PALA ? 'pala' : t === BOMB || sp === 'bomb' ? 'bomb' : null;
  // Un segno solo per pezzo: chi diventa Forno perde lucchetto e campanello. Anche l'impasto crudo non si sposta.
  const sign = sp === 'fire' ? board.fire : lock || t === DOUGH ? board.lock : bell ? board[`plus${BELL_MOVES}`] : null;
  const tx = useMemo(() => Animated.add(Animated.multiply(tile.cv, cell), PAD + g), [tile, cell, g]);
  const ty = useMemo(() => Animated.add(Animated.multiply(tile.rv, cell), PAD + g), [tile, cell, g]);
  const rotate = useMemo(() => tile.rot.interpolate({ inputRange: [-180, 180], outputRange: ['-180deg', '180deg'] }), [tile]);
  const source = t === DOUGH ? (hp < 2 ? board.doughHalf : board.dough) : t === COAL ? board.coal
    : t === CAT ? (hp < 2 ? board.catEye : board.cat) : drawing(t === CUP ? 'coffee' : t, size);
  const round = { borderRadius: size * 0.24 };
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.tile, { width: size, height: size, opacity: tile.op, transform: [{ translateX: tx }, { translateY: ty }, { scale: tile.sc }, { rotate }] }]}
    >
      {mark && <View style={[styles.fill, mark === 'sel' ? styles.sel : styles.hint, round]} />}
      {tool ? <Tool name={tool} size={size} /> : <Sprite source={source} w={size} />}
      {sign && <Sprite source={sign} w={size} style={styles.fill} />}
    </Animated.View>
  );
});

const LAST = { beam: 460, blast: 500, pop: 380 }; // quanto dura ogni effetto, in millisecondi
function Effect({ e, cell }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: LAST[e.kind] || 850, delay: e.delay || 0, useNativeDriver: true }).start(); }, [v, e]);
  if (e.kind === 'fly') return null; // disegnato da App, sopra tutto lo schermo
  // Vampata lungo la fila: divampa dal centro e si assottiglia. Il disegno è orizzontale, per le colonne si gira.
  if (e.kind === 'beam') {
    const w = N * cell, h = cell * 1.5, mid = PAD + (e.i + 0.5) * cell;
    return (
      <Animated.View
        pointerEvents="none"
        style={[styles.effect, { left: e.h ? PAD : mid - w / 2, top: (e.h ? mid : PAD + w / 2) - h / 2 }, {
          opacity: v.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 1, 0] }),
          transform: [{ rotate: e.h ? '0deg' : '90deg' }, { scaleX: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.35, 1, 1.04] }) }, { scaleY: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.5, 1.1, 0.35] }) }],
        }]}
      >
        <Sprite source={board.blaze} w={w} h={h} />
      </Animated.View>
    );
  }
  // Scoppio di una Bomba: una palla di fuoco che si gonfia di colpo e svanisce (con "riduci movimento" svanisce e basta).
  // `d` è a quante celle arriva.
  if (e.kind === 'blast') {
    const w = (2 * e.d + 1) * cell * 1.16;
    return (
      <Animated.View
        pointerEvents="none"
        style={[styles.effect, { left: PAD + (e.c + 0.5) * cell - w / 2, top: PAD + (e.r + 0.5) * cell - w / 2 }, {
          opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1, 0] }),
          transform: [{ scale: motion.reduce ? 1 : v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.15, 1, 1.12] }) }],
        }]}
      >
        <Sprite source={board.boom} w={w} />
      </Animated.View>
    );
  }
  // Un ingrediente raccolto lascia uno scoppio di briciole.
  if (e.kind === 'pop') {
    if (motion.reduce) return null;
    const w = cell * 1.55;
    return (
      <Animated.View
        pointerEvents="none"
        style={[styles.effect, { left: PAD + (e.c + 0.5) * cell - w / 2, top: PAD + (e.r + 0.5) * cell - w / 2 }, {
          opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.3, 0.92, 1.06] }) }],
        }]}
      >
        <Sprite source={board.pop} w={w} />
      </Animated.View>
    );
  }
  return (
    <Animated.Text
      pointerEvents="none" allowFontScaling={false}
      style={[
        styles.float,
        { left: PAD + e.c * cell, top: PAD + e.r * cell, width: cell * 1.6 },
        { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -40] }) }] },
      ]}
    >
      {e.text}
    </Animated.Text>
  );
}

// Prima partita: una mano che va avanti e indietro tra le due celle da scambiare.
function Hand({ guide, cell }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (motion.reduce) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(250),
      Animated.timing(v, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.delay(350),
      Animated.timing(v, { toValue: 0, duration: 1, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  const [[r1, c1], [r2, c2]] = guide;
  const at = (r, c) => ({ x: PAD + c * cell + cell * 0.28, y: PAD + r * cell + cell * 0.42 });
  const a = at(r1, c1), b = at(r2, c2);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.hand, { transform: [
        { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [a.x, b.x] }) },
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [a.y, b.y] }) },
      ] }]}
    >
      <Icon name="hand" size={cell * 0.8} />
    </Animated.View>
  );
}

const BORDER = 5, EDGE_TOP = 2, EDGE_BOTTOM = 5;

// Per chi disegna sopra la scacchiera: dove inizia la griglia dentro al tagliere e quanto è grande una cella.
export const INSET_X = BORDER + PAD, INSET_Y = BORDER + EDGE_TOP + PAD;
export const cellFor = (width) => (width - 2 * BORDER - 2 * PAD) / N;

// Gesti sulla scacchiera: tocco su una cella, oppure trascinamento verso una vicina.
function makePan(cell, game) {
  let drag = null;
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent;
      const c = Math.floor((x - PAD) / cell), r = Math.floor((y - PAD) / cell);
      drag = r >= 0 && r < N && c >= 0 && c < N ? { r, c, moved: false } : null;
    },
    onPanResponderMove: (_, gs) => {
      const d = drag;
      if (!d || d.moved) return;
      if (Math.max(Math.abs(gs.dx), Math.abs(gs.dy)) < cell * 0.35) return;
      d.moved = true;
      if (Math.abs(gs.dx) > Math.abs(gs.dy)) game.swipe(d, 0, Math.sign(gs.dx));
      else game.swipe(d, Math.sign(gs.dy), 0);
    },
    onPanResponderRelease: () => {
      const d = drag;
      drag = null;
      if (d && !d.moved) game.tap(d);
    },
    // Gesto interrotto dal telefono: su Android succede se parte dal bordo dello schermo (vedi Game.cutSwipe).
    onPanResponderTerminate: () => { if (drag) game.cutSwipe(drag); drag = null; },
  });
}

export default function Board({ game, width }) {
  const inner = width - 2 * BORDER;
  const cell = (inner - 2 * PAD) / N;
  const pan = useMemo(() => makePan(cell, game), [cell, game]);

  const sel = game.selected(), next = game.queued || [], hinted = game.hinted || [];
  const mark = (t) => (t === sel || next.includes(t) ? 'sel' : hinted.includes(t) ? 'hint' : null);
  return (
    <Animated.View style={[styles.frame, { width, height: width + EDGE_TOP + EDGE_BOTTOM, transform: [{ translateX: game.jolt }] }]}>
    <View style={[styles.inner, { width: inner, height: inner, touchAction: 'none' }]} {...pan.panHandlers}>
      <View style={styles.wood} pointerEvents="none"><Sprite source={board.wood} w={N * cell} /></View>
      <View style={styles.rim} pointerEvents="none" />
      {/* Il gatto sopra gli altri: quando salta giù passa davanti. */}
      {[...game.tiles.values()].sort((a, b) => (a.t === CAT) - (b.t === CAT)).map((t) => (
        <Tile key={t.id} tile={t} t={t.t} sp={t.sp} hp={t.hp} lock={t.lock} bell={!!t.bell} cell={cell} mark={mark(t)} />
      ))}
      {/* Le briciole sotto, vampate e punti sopra. */}
      {[...game.effects].sort((a, b) => (b.kind === 'pop') - (a.kind === 'pop')).map((e) => <Effect key={e.id} e={e} cell={cell} />)}
      {game.guide && <Hand guide={game.guide} cell={cell} />}
    </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Il tagliere: cornice di legno lucidata, piano chiaro infarinato con le caselle appena accennate.
  frame: { backgroundColor: C.woodLight, backgroundImage: 'linear-gradient(180deg, #cf9458 0%, #9a6233 10%, #8a5530 90%, #5d361c 100%)', borderRadius: 20, paddingHorizontal: BORDER, paddingTop: BORDER + EDGE_TOP, alignSelf: 'center', boxShadow: '0 9px 15px rgba(20,5,0,.6), inset 0 1.5px 0 #ecbc84' },
  inner: { backgroundColor: '#e9c792', borderRadius: 14, overflow: 'hidden' },
  wood: { position: 'absolute', left: PAD, top: PAD },
  rim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 14, boxShadow: 'inset 0 2px 7px rgba(70,30,5,.6), inset 0 0 0 1px rgba(90,45,15,.5)' },
  tile: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  sel: { left: -2, right: -2, top: -2, bottom: -2, backgroundColor: '#ffd75e', borderWidth: 3, borderColor: '#fff', boxShadow: '0 0 9px 2px rgba(214,64,43,.85)' },
  hint: { left: -1, right: -1, top: -1, bottom: -1, backgroundColor: 'rgba(255,255,255,.55)', borderColor: C.tomato, borderWidth: 3 },
  hand: { position: 'absolute', left: 0, top: 0 },
  effect: { position: 'absolute' },
  float: { position: 'absolute', userSelect: 'none', color: '#fff', fontFamily: F.display, fontSize: 25, textAlign: 'center', textShadowColor: '#5c1406', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 5 },
});
