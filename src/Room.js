import { memo, useEffect, useState } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { room, scene } from './art';
import Sprite from './Sprite';
import { Flame, Spark } from './Hearth';
import { Avatar } from './avatars';
import { Icon } from './icons';
import { Text } from './Text';
import { F } from './theme';
import { motion } from './motion';
import { useBlink, useSteps } from './Face';

// La pizzeria di Nonno Gennaro, pezzo per pezzo (immagini di scripts/art/lib/room.js): ognuno è malridotto finché il suo
// lavoro (works.js) non è fatto. Tutte le misure sono in punti della stanza, larga W e alta H; `k` le porta allo schermo.
export const W = 390, H = 560;
export const WIDE = 566;  // muro, pavimento e banco sbordano ai lati, per gli schermi larghi e bassi
export const DEEP = 62;   // quanto pavimento c'è sotto i tavoli, per gli schermi alti
const SIDE = (W - WIDE) / 2;

// Dove si lavora: [x, y, raggio] dei punti su cui arrivano le stelle e si alza la polvere.
export const SPOTS = {
  clean: [[46, 70, 46], [344, 70, 46], [206, 452, 60]],
  lights: [[46, 66, 40], [344, 66, 40]],
  oven: [[195, 130, 70], [120, 240, 60], [270, 240, 60]],
  tables: [[92, 496, 74], [300, 500, 74]],
  wall: [[46, 90, 60], [340, 170, 66], [50, 290, 56], [195, 60, 60]],
  counter: [[60, 362, 52], [195, 362, 52], [330, 362, 52]],
  window: [[46, 160, 60]],
  floor: [[70, 470, 60], [195, 500, 60], [320, 470, 60]],
  shelf: [[346, 164, 60]],
  slate: [[45, 272, 46]],
  photos: [[347, 277, 46]],
  sign: [[130, 62, 44], [195, 64, 44], [262, 66, 44]],
};

const box = (k, [x, y, w, h]) => ({ position: 'absolute', left: x * k, top: y * k, width: w * k, height: h * k });
const clamp = { extrapolate: 'clamp' };

// Un pezzo che cambia quando il suo lavoro è fatto: il vecchio svanisce e il nuovo salta fuori. `old` e `now`: [immagine, x, y,
// larghezza, altezza]. `flat`: gli sfondi, che non saltano ma sfumano. `children`: quello che sta dentro al pezzo nuovo.
function Swap({ done, k, old, now, flat, flip, origin = 'center', children }) {
  const v = useState(() => new Animated.Value(done ? 1 : 0))[0], [gone, setGone] = useState(done);
  useEffect(() => {
    if (!done || gone) return;
    const a = motion.reduce ? Animated.timing(v, { toValue: 1, duration: 1, useNativeDriver: true })
      : flat ? Animated.timing(v, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true })
        : Animated.spring(v, { toValue: 1, speed: 6, bounciness: 13, useNativeDriver: true });
    a.start(({ finished }) => { if (finished) setGone(true); });
    return () => a.stop();
  }, [done, gone, flat, v]);
  const before = old && !gone && (
    <Animated.View style={[box(k, old.slice(1)), { opacity: v.interpolate({ inputRange: [0, flat ? 1 : 0.4], outputRange: [1, 0], ...clamp }) }]}>
      <Sprite source={old[0]} w="100%" h="100%" style={flip && styles.flip} />
    </Animated.View>
  );
  const after = done && (
    <Animated.View style={[box(k, now.slice(1)), !flat && { transformOrigin: origin, opacity: v.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], ...clamp }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
      <Sprite source={now[0]} w="100%" h="100%" style={flip && styles.flip} />
      {children}
    </Animated.View>
  );
  return flat ? <>{after}{before}</> : <>{before}{after}</>;
}

// Quello che sparisce e basta: ragnatele, robaccia, buio.
function Leave({ done, style, children }) {
  const v = useState(() => new Animated.Value(done ? 0 : 1))[0], [gone, setGone] = useState(done);
  useEffect(() => {
    if (!done || gone) return;
    const a = Animated.timing(v, { toValue: 0, duration: motion.reduce ? 1 : 500, useNativeDriver: true });
    a.start(({ finished }) => { if (finished) setGone(true); });
    return () => a.stop();
  }, [done, gone, v]);
  return gone ? null : <Animated.View pointerEvents="none" style={[styles.fill, style, { opacity: v }]}>{children}</Animated.View>;
}

// Va avanti e indietro per sempre, `ms` ogni volta.
function useSway(ms) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (motion.reduce) return;
    const step = (toValue) => Animated.timing(v, { toValue, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const l = Animated.loop(Animated.sequence([step(1), step(0)]));
    l.start();
    return () => l.stop();
  }, [v, ms]);
  return v;
}

// Il pizzaiolo dietro al banco: respira, e la pizza gli gira sul dito. Quando esulta si allunga (sotto è tagliato: saltando si
// staccherebbe dal banco) e la pizza vola.
const HOPS = [1, 0, 0.7, 0, 0.4, 0];
const Chef = memo(function Chef({ k, glad }) {
  const breath = useSway(1300), spin = useSway(520), hop = useSteps(glad, HOPS, 150);
  const move = (a, b) => Animated.add(breath.interpolate({ inputRange: [0, 1], outputRange: a }), hop.interpolate({ inputRange: [0, 1], outputRange: b }));
  return (
    <View style={box(k, [96, 146, 172, 180])}>
      <Animated.View style={{ transformOrigin: 'bottom', transform: [{ scaleY: move([1, 1.014], [0, 0.05]) }] }}><Sprite source={room.chef} w={172 * k} h={180 * k} /></Animated.View>
      <Animated.View style={[box(k, [76, -4, 98, 42]), { transform: [{ translateY: move([0, -2 * k], [0, -24 * k]) }, { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '5deg'] }) }] }]}>
        <Sprite source={room.toss} w={98 * k} h={42 * k} />
      </Animated.View>
    </View>
  );
});

// Un cliente già servito, tornato a sedersi: ogni tanto sbatte gli occhi, ed esulta a ogni lavoro. `fresh`: arriva adesso.
const Guest = memo(function Guest({ id, k, at, i, fresh, glad }) {
  const v = useState(() => new Animated.Value(fresh && !motion.reduce ? 0 : 1))[0], shut = useBlink(), hop = useSteps(glad && !fresh, HOPS, 130, i * 90);
  useEffect(() => {
    if (fresh && !motion.reduce) Animated.spring(v, { toValue: 1, delay: 250 + i * 160, speed: 9, bounciness: 9, useNativeDriver: true }).start();
  }, [fresh, i, v]);
  const translateY = Animated.add(v.interpolate({ inputRange: [0, 1], outputRange: [60 * k, 0] }), hop.interpolate({ inputRange: [0, 1], outputRange: [0, -10 * k] }));
  return (
    <Animated.View style={[box(k, [at, 402, 74, 74]), { opacity: v.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], ...clamp }), transform: [{ translateY }] }]}>
      <Avatar id={id} size={74 * k} mood={glad || fresh ? 'happy' : shut ? 'blink' : null} />
    </Animated.View>
  );
});
const SEATS = [26, 98, 222, 294];

// Luccichii dove si può lavorare adesso; sul forno più stretti, per non finire sulla faccia del pizzaiolo.
const SHINE = { ...SPOTS, oven: [[195, 104, 50], [92, 226, 28], [276, 218, 42]] };
// [x, y] rispetto al raggio del punto, poi grandezza e ritardo.
const TWINKLES = [[-0.62, -0.42, 26, 0], [0.55, -0.12, 19, 420], [-0.12, 0.55, 22, 900]];
function Twinkle({ x, y, size, delay, k }) {
  const v = useState(() => new Animated.Value(motion.reduce ? 1 : 0))[0];
  useEffect(() => {
    if (motion.reduce) return;
    const step = (toValue) => Animated.timing(v, { toValue, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const l = Animated.loop(Animated.sequence([Animated.delay(delay), step(1), step(0), Animated.delay(1300 - delay)]));
    l.start();
    return () => l.stop();
  }, [v, delay]);
  return (
    <Animated.View style={[box(k, [x - size / 2, y - size / 2, size, size]), { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) }] }]}>
      <Svg width={size * k} height={size * k} viewBox="0 0 100 100"><Path d="M50 4 C55 36 64 45 96 50 C64 55 55 64 50 96 C45 64 36 55 4 50 C36 45 45 36 50 4 Z" fill="#fffbe8" stroke="#f2a91f" strokeWidth={7} strokeLinejoin="round" /></Svg>
    </Animated.View>
  );
}

// La stanza. `works`: lavori fatti (id -> true). `top`: quanto soffitto c'è in più sopra. `next`: il lavoro da mettere in luce.
// `guests` e `photos`: clienti seduti e nelle cornici. `pizza`: cosa c'è scritto sulla lavagna. `glad`: si festeggia.
export default memo(function Room({ k, top = 0, works, next, guests, photos, pizza, glad }) {
  const [before] = useState(works); // fatti prima di aprire la schermata: solo gli altri arrivano con l'animazione
  const s = { k }, wide = (y, h) => [SIDE, y, WIDE, h], fresh = (id) => !!works[id] && !before[id];
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: W * k, height: H * k }} pointerEvents="none">
      <Swap {...s} flat done={!!works.wall} old={[room.wall0, ...wide(-66, 470)]} now={[room.wall1, ...wide(-66, 470)]} />
      <Swap {...s} done={!!works.window} old={[room.window0, 0, 96, 90, 128]} now={[room.window1, 0, 96, 90, 128]} />
      <Swap {...s} done={!!works.shelf} old={[room.shelf0, 303, 92, 88, 132]} now={[room.shelf1, 303, 92, 88, 140]} />
      <Swap {...s} done={!!works.slate} old={[room.slate0, 0, 232, 90, 82]} now={[room.slate1, 0, 232, 90, 80]}>
        <View style={[box(k, [13, 18, 62, 38]), styles.slate]}>
          <Text maxFontSizeMultiplier={1} style={[styles.chalkS, { fontSize: 8 * k, lineHeight: 10 * k }]}>Oggi</Text>
          <Text maxFontSizeMultiplier={1} numberOfLines={2} style={[styles.chalk, { fontSize: 10.5 * k, lineHeight: 11.5 * k }]}>{pizza}</Text>
        </View>
      </Swap>
      <Swap {...s} done={!!works.photos} old={[room.frames0, 304, 236, 88, 80]} now={[room.frames1, 304, 236, 88, 82]}>
        {photos.map((id, i) => <View key={id} style={[box(k, PHOTO[i]), styles.photo]}><Avatar id={id} size={PHOTO[i][2] * 1.12 * k} style={{ marginBottom: -2 * k }} /></View>)}
      </Swap>
      <Swap {...s} done={!!works.oven} origin="bottom" old={[room.oven0, 83, 22, 224, 300]} now={[room.oven1, 83, 22, 224, 300]}>
        <Fire k={k} />
      </Swap>
      <Chef k={k} glad={glad} />
      {works.sign && <Swap {...s} done now={[room.lights, ...wide(22, 60)]} />}
      <View style={[box(k, [SIDE, 0, WIDE, 26]), { top: -top, height: 26 * k + top }]}><Sprite source={room.beam} w="100%" h="100%" /></View>
      {[12, 310].map((x) => <Swap key={x} {...s} origin="top" flip={x > 100} done={!!works.lights} old={[room.lamp0, x, 20, 68, 84]} now={[room.lamp1, x, 20, 68, 84]} />)}
      <Swap {...s} origin="top" done={!!works.sign} old={[room.sign0, 89, 26, 212, 78]} now={[room.sign1, 89, 26, 212, 66]} />
      <Swap {...s} flat done={!!works.floor} old={[room.floor0, ...wide(402, 220)]} now={[room.floor1, ...wide(402, 220)]} />
      <Swap {...s} flat done={!!works.counter} old={[room.counter0, ...wide(320, 86)]} now={[room.counter1, ...wide(320, 86)]} />
      {works.counter && ON_TOP.map(([name, x, size], i) => <Ready key={name} name={name} x={x} size={size} i={i} k={k} fresh={fresh('counter')} />)}
      {works.tables && guests.map((id, i) => <Guest key={id} id={id} k={k} at={SEATS[i]} i={i} fresh={fresh('tables')} glad={glad} />)}
      <Swap {...s} origin="bottom" done={!!works.tables} old={[room.table0, 14, 448, 156, 102]} now={[room.table1, 22, 448, 156, 106]} />
      <Swap {...s} origin="bottom" done={!!works.tables} old={[room.stool, 236, 456, 136, 94]} now={[room.table1, 218, 448, 156, 106]} />
      <Leave done={!!works.clean}>
        <View style={box(k, [138, 408, 136, 80])}><Sprite source={room.junk} w="100%" h="100%" /></View>
        {[-6, 304].map((x) => <View key={x} style={box(k, [x, 24, 92, 90])}><Sprite source={room.web} w="100%" h="100%" style={x > 0 && styles.flip} /></View>)}
      </Leave>
      {works.lights && [-64, 234].map((x) => <Glow key={x} k={k} x={x} fresh={fresh('lights')} />)}
      <Leave done={!!works.lights} style={[styles.dark, { left: SIDE * k, right: SIDE * k, top: -top, bottom: -DEEP * k }]} />
      {next && SHINE[next].map(([x, y, r], i) => TWINKLES.map(([dx, dy, size, delay]) => <Twinkle key={next + i + delay} x={x + dx * r} y={y + dy * r} size={size} delay={(delay + i * 260) % 1300} k={k} />))}
    </View>
  );
});
// Sul marmo, pronti per la prossima pizza: [ingrediente, x, grandezza].
const ON_TOP = [['mushroom', 20, 25], ['pepper', 44, 29], ['tomato', 290, 27], ['mozzarella', 319, 27], ['basil', 347, 27]];
function Ready({ name, x, size, i, k, fresh }) {
  const v = useState(() => new Animated.Value(fresh && !motion.reduce ? 0 : 1))[0];
  useEffect(() => { if (fresh && !motion.reduce) Animated.spring(v, { toValue: 1, delay: 500 + i * 110, speed: 12, bounciness: 12, useNativeDriver: true }).start(); }, [fresh, i, v]);
  return <Animated.View style={[box(k, [x, 335 - size, size, size]), { transformOrigin: 'bottom', transform: [{ scale: v }] }]}><Icon name={name} size={size * k} /></Animated.View>;
}
const PHOTO = [[8, 13, 32, 44], [55, 9, 24, 24], [55, 47, 24, 24]]; // l'interno delle cornici

// Le fiamme del forno acceso: le stesse della schermata iniziale (la bocca là è larga 320, qui 148).
const Fire = memo(function Fire({ k }) {
  const f = (k * 148) / 320;
  return (
    <View style={[box(k, [38, 100, 148, 200]), { overflow: 'hidden' }]}>
      <Flame a={scene['fire-left0']} b={scene['fire-left1']} x={-9} w={150} h={176} ms={430} k={f} />
      <Flame a={scene['fire-right0']} b={scene['fire-right1']} x={179} w={150} h={170} ms={520} k={f} />
      <Flame a={scene['fire-low0']} b={scene['fire-low1']} x={30} w={260} h={92} ms={360} k={f} />
      {!motion.reduce && [[250, 3, 3700, 0], [282, 3, 4300, 1500], [214, 3, 3900, 2600]].map(([x, size, ms, delay]) => <Spark key={x} x={x} size={size} ms={ms} delay={delay} k={f} />)}
    </View>
  );
});

// Il cono di luce di una lampada.
function Glow({ k, x, fresh }) {
  const v = useState(() => new Animated.Value(fresh && !motion.reduce ? 0 : 1))[0];
  useEffect(() => { if (fresh && !motion.reduce) Animated.sequence([0.9, 0.3, 1].map((toValue) => Animated.timing(v, { toValue, duration: 110, useNativeDriver: true }))).start(); }, [fresh, v]);
  return <Animated.View style={[box(k, [x, 80, 220, 250]), { opacity: v }]}><Sprite source={room.glow} w="100%" h="100%" /></Animated.View>;
}

// ---------- un lavoro in corso ----------
// Le stelle partono da `from` (punti dello schermo, dentro la stanza) e arrivano dove si lavora, si alza la polvere e, quando
// copre tutto, `onSwap`: il pezzo nuovo prende il posto del vecchio. Alla fine `onEnd`. `onStar`: ne è arrivata una.
const FLY = 620, DUST = 950, COVER = 330;
export function Job({ id, n, k, from, onStar, onSwap, onEnd }) {
  const [plan] = useState(() => {
    const spots = SPOTS[id], gap = Math.min(130, 700 / n), rnd = (a, b) => a + Math.random() * (b - a);
    const stars = Array.from({ length: n }, (_, i) => ({ at: i * gap, x: spots[i % spots.length][0], y: spots[i % spots.length][1] }));
    const dust = FLY + (n - 1) * gap - 80, puffs = [], sparks = [];
    for (const [x, y, r] of spots) {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + rnd(-0.4, 0.4), d = i ? r * rnd(0.35, 0.8) : 0; puffs.push({ at: dust + rnd(0, 180), x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, dx: Math.cos(a) * r * 0.4, dy: Math.sin(a) * r * 0.4 - 8, w: r * rnd(1.1, 1.7), turn: rnd(-25, 25) + 'deg' }); }
      for (let i = 0; i < 5; i++) { const a = rnd(0, 6.283), d = r * rnd(0.9, 1.6); sparks.push({ x, y, dx: Math.cos(a) * d, dy: Math.sin(a) * d - 14, w: rnd(12, 20) }); }
    }
    return { stars, dust, puffs, sparks, end: dust + COVER + 1000 };
  });
  const t = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const a = Animated.timing(t, { toValue: plan.end, duration: plan.end, easing: Easing.linear, useNativeDriver: true });
    a.start();
    const timers = [...plan.stars.map((s, i) => setTimeout(() => onStar(i), s.at + FLY)), setTimeout(onSwap, plan.dust + COVER), setTimeout(onEnd, plan.end)];
    return () => { a.stop(); timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un lavoro parte una volta sola, quando compare
  }, []);
  const on = (at, points, values) => t.interpolate({ inputRange: points.map((q) => at + q), outputRange: values, ...clamp });
  const swap = plan.dust + COVER, size = 34 * k;
  return (
    <View pointerEvents="none" style={styles.over}>
      {plan.puffs.map((c, i) => (
        <Animated.View key={i} style={[box(k, [c.x - c.w / 2, c.y - c.w * 0.4, c.w, c.w * 0.79]), { opacity: on(c.at, [0, 100, 480, DUST - 180], [0, 1, 0.95, 0]), transform: [
          { translateX: on(c.at, [0, DUST - 180], [0, c.dx * k]) }, { translateY: on(c.at, [0, DUST - 180], [0, c.dy * k]) }, { rotate: c.turn }, { scale: on(c.at, [0, 220, DUST - 180], [0.3, 1, 1.35]) },
        ] }]}><Sprite source={room.dust} w="100%" h="100%" /></Animated.View>
      ))}
      {plan.stars.map((c, i) => {
        const x = c.x * k - size / 2, y = c.y * k - size / 2, q = [0, 0.25, 0.5, 0.75, 1], arc = [0, 0.71, 1, 0.71, 0], ease = (u) => u * u;
        return (
          <Animated.View key={'s' + i} style={[styles.star, { width: size, height: size, opacity: on(c.at, [0, 40, FLY, FLY + 60], [0, 1, 1, 0]), transform: [
            { translateX: on(c.at, q.map((u) => u * FLY), q.map((u) => from.x - size / 2 + (x - from.x + size / 2) * ease(u))) },
            { translateY: on(c.at, q.map((u) => u * FLY), q.map((u, j) => from.y - size / 2 + (y - from.y + size / 2) * ease(u) - 40 * k * arc[j])) },
            { scale: on(c.at, [0, 150, FLY], [0.6, 1.25, 0.8]) }, { rotate: on(c.at, [0, FLY], ['0deg', '320deg']) },
          ] }]}><Icon name="star" size={size} /></Animated.View>
        );
      })}
      {plan.sparks.map((c, i) => (
        <Animated.View key={'p' + i} style={[box(k, [c.x - c.w / 2, c.y - c.w / 2, c.w, c.w]), { opacity: on(swap, [0, 60, 420, 700], [0, 1, 1, 0]), transform: [
          { translateX: on(swap, [0, 250, 700], [0, c.dx * 0.75 * k, c.dx * k]) }, { translateY: on(swap, [0, 250, 700], [0, c.dy * 0.8 * k, (c.dy + 16) * k]) }, { scale: on(swap, [0, 200, 700], [0.3, 1, 0.5]) },
        ] }]}><Icon name="star" size={c.w * k} /></Animated.View>
      ))}
    </View>
  );
}

// Coriandoli: la pizzeria è finita. Cadono una volta sola su un riquadro `w`×`h`.
const PAPER = ['#d6402b', '#f4b942', '#2f8f4e', '#23569c', '#fff4e0', '#f07a9a'], RAIN = 5200;
export function Confetti({ w, h }) {
  const [bits] = useState(() => Array.from({ length: 56 }, (_, i) => ({ x: Math.random(), at: Math.random() * 1700, ms: 2000 + Math.random() * 1400, dx: (Math.random() - 0.5) * 70, turn: (Math.random() - 0.5) * 1600, s: 6 + Math.random() * 5, k: PAPER[i % PAPER.length] })));
  const t = useState(() => new Animated.Value(0))[0];
  useEffect(() => { const a = Animated.timing(t, { toValue: RAIN, duration: RAIN, easing: Easing.linear, useNativeDriver: true }); a.start(); return () => a.stop(); }, [t]);
  return (
    <View pointerEvents="none" style={[styles.fill, { overflow: 'hidden' }]}>
      {bits.map((b, i) => { const r = [b.at, b.at + b.ms]; return (
        <Animated.View key={i} style={{ position: 'absolute', left: b.x * w, top: -14, width: b.s, height: b.s * 1.5, borderRadius: 1.5, backgroundColor: b.k, transform: [
          { translateY: t.interpolate({ inputRange: r, outputRange: [0, h + 30], ...clamp }) }, { translateX: t.interpolate({ inputRange: r, outputRange: [0, b.dx], ...clamp }) }, { rotate: t.interpolate({ inputRange: r, outputRange: ['0deg', b.turn + 'deg'], ...clamp }) },
        ] }} />
      ); })}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  over: { position: 'absolute', left: 0, top: 0, width: 1, height: 1 },
  flip: { transform: [{ scaleX: -1 }] },
  dark: { backgroundColor: 'rgba(20,14,32,.36)' },
  star: { position: 'absolute', left: 0, top: 0 },
  photo: { overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  slate: { alignItems: 'center', justifyContent: 'center' },
  chalk: { color: '#f7f3e6', fontFamily: F.display, textAlign: 'center' },
  chalkS: { color: '#f4cf7a', fontFamily: F.bodyBold, textAlign: 'center' },
});
