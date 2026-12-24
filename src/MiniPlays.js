// I mini giochi "di mano": prendi al volo e fai girare.
// Ognuno riceve onEnd(punti) e, per il giro veloce del campanello, `level` e `total` (vedi QUICK in minigames.js).
import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Animated, Easing, PanResponder } from 'react-native';
import { LEVELS } from './data';
import { CATCH_MS, CATCH_Y, catchSetup, catchStart, catchStep, catchOver, SPIN_TOSSES, spinToss, spinJudge } from './minigames';
import { pizzaSpots } from './spots';
import { C, F } from './theme';
import { Text } from './Text';
import { Icon } from './icons';
import { sfx } from './sound';
import { haptic } from './haptic';
import Pizza from './Pizza';

const MARGHERITA = LEVELS[0];
const FULL = { ...MARGHERITA.need };
const SPOTS = pizzaSpots(MARGHERITA, 0);
const pts = (n) => `${n} ${n === 1 ? 'punto' : 'punti'}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = (s) => s[0].toUpperCase() + s.slice(1) + '!';

function feedback(points, best) {
  if (points >= best) { sfx('special'); haptic('success'); } else if (points) { sfx('pop2'); haptic(); } else { sfx('bad'); haptic('error'); }
}

// Misura lo spazio di gioco (serve ai giochi che disegnano in proporzione).
function useArea(onSize) {
  const [area, setArea] = useState(null);
  const onLayout = (e) => { const { width, height } = e.nativeEvent.layout; if (onSize) onSize(width); setArea({ w: width, h: height }); };
  return [area, onLayout];
}

function Hud({ left, right }) {
  return (
    <View style={styles.hud}>
      <Text style={styles.hudT}>{left}</Text>
      <Text style={styles.hudN}>{right}</Text>
    </View>
  );
}

function Btn({ label, onPress, disabled }) {
  return (
    <Pressable
      onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.btn, disabled && styles.btnOff, pressed && styles.btnPressed]}
    >
      <Text style={styles.btnT}>{label}</Text>
    </Pressable>
  );
}

// Dopo un esito si aspetta un attimo, poi si va avanti (o si chiude). Il timer si pulisce se il gioco sparisce.
function useLater() {
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (fn, ms) => { clearTimeout(timer.current); timer.current = setTimeout(fn, ms); };
}

// ---------- Prendi al volo ----------
// Trascinamento della pizza: si sposta di quanto si muove il dito, da qualsiasi punto dello spazio di gioco.
// Il ciclo di gioco legge la posizione con x(); setWidth() si chiama quando si misura lo spazio.
function makeDrag(setPx) {
  let x = 0.5, start = 0.5, w = 1;
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { start = x; },
    onPanResponderMove: (_, g) => { x = clamp(start + g.dx / w, 0.06, 0.94); setPx(x); },
  });
  return { pan, x: () => x, setWidth: (v) => { w = v; } };
}
export function Catch({ onEnd, total = CATCH_MS }) {
  const [px, setPx] = useState(0.5);
  const [drag] = useState(() => makeDrag(setPx));
  const [area, onLayout] = useArea(drag.setWidth);
  const [setup] = useState(() => catchSetup());
  const [s, setS] = useState(() => catchStart(setup, total));
  const w = area ? area.w : 1;
  const ready = !!area;

  // Ciclo di gioco: un passo per fotogramma.
  useEffect(() => {
    if (!area) return;
    let cur = catchStart(setup, total), last = null, id;
    const frame = (now) => {
      const dt = last == null ? 16 : Math.min(50, now - last);
      last = now;
      cur = catchStep(cur, dt, drag.x());
      for (const e of cur.events) { if (e.good) { sfx('pop1'); haptic(); } else { sfx('bad'); haptic('error'); } }
      setS(cur);
      if (catchOver(cur)) { onEnd(cur.score); return; }
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- parte una volta, quando lo spazio è misurato
  }, [ready]);


  const item = Math.min(46, w * 0.12), pizza = Math.min(110, w * 0.28);
  const left = Math.max(0, Math.ceil((s.total - s.t) / 1000));
  return (
    <View style={styles.play}>
      <Hud left={`${left} secondi`} right={pts(s.score)} />
      <View style={styles.catchBar}>
        <Text style={styles.catchL}>Prendi</Text>
        {setup.want.map((t) => <Icon key={t} name={t} size={28} />)}
        <Text style={[styles.catchL, { marginLeft: 10 }]}>Evita</Text>
        {setup.bad.map((t) => <View key={t} style={styles.badIcon}><Icon name={t} size={24} /></View>)}
      </View>
      <View style={styles.catchArea} onLayout={onLayout} {...drag.pan.panHandlers}>
        {area && s.items.map((it) => (
          <View key={it.id} pointerEvents="none" style={[styles.abs, { left: it.x * area.w - item / 2, top: it.y * area.h - item / 2 }]}>
            <Icon name={it.t} size={item} />
          </View>
        ))}
        {area && (
          <View pointerEvents="none" style={[styles.abs, { left: px * area.w - pizza / 2, top: CATCH_Y * area.h - pizza * 0.35 }]}>
            <Pizza size={pizza} lvl={MARGHERITA} got={{ 0: FULL[0] }} spots={SPOTS} />
          </View>
        )}
      </View>
      <Text style={styles.tip}>Trascina il dito per spostare la pizza.</Text>
    </View>
  );
}

// ---------- Fai girare la pizza ----------
export function Spin({ onEnd, level = 0, total = SPIN_TOSSES }) {
  const [i, setI] = useState(0);
  const [points, setPoints] = useState(0);
  const [result, setResult] = useState(null);
  const p = useState(() => new Animated.Value(0))[0];
  const later = useLater();
  const toss = useMemo(() => spinToss(level + i), [level, i]);
  const H = 190;

  const judge = (pos) => {
    const res = spinJudge(toss, pos);
    const got = points + res.points;
    setPoints(got); setResult(res);
    feedback(res.points, 2);
    later(() => {
      if (i + 1 >= total) onEnd(got);
      else { setResult(null); setI(i + 1); }
    }, 900);
  };

  // Ogni lancio parte da solo; se non tocchi, l'impasto cade.
  useEffect(() => {
    p.setValue(0);
    const anim = Animated.timing(p, { toValue: 1, duration: toss.period, easing: Easing.linear, useNativeDriver: true });
    const t = setTimeout(() => anim.start(({ finished }) => { if (finished) judge(1.01); }), 350);
    return () => { clearTimeout(t); anim.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un lancio per ogni `toss`
  }, [toss]);

  const take = () => { if (!result) p.stopAnimation((pos) => { if (pos > 0) judge(pos); }); };

  const steps = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
  const translateY = p.interpolate({ inputRange: steps, outputRange: steps.map((q) => -H * 4 * q * (1 - q)) });
  const rotate = p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '540deg'] });
  return (
    <View style={styles.play}>
      <Hud left={total > 1 ? `Lancio ${i + 1} di ${total}` : ''} right={pts(points)} />
      <Text style={[styles.verdict, result && !result.points && { color: C.tomato }]}>{result ? cap(result.verdict) : 'Tocca quando torna sul pugno'}</Text>
      <Pressable onPress={take} accessibilityRole="button" accessibilityLabel="Riprendi la pizza" style={[styles.spinArea, { height: H + 170 }]}>
        <Animated.View pointerEvents="none" style={{ transform: [{ translateY }, { rotate }] }}>
          <Pizza size={110} lvl={MARGHERITA} got={{ 1: 5 }} spots={SPOTS} />
        </Animated.View>
        <View pointerEvents="none" style={styles.fist}><Icon name="hand" size={64} /></View>
      </Pressable>
      <Btn label="Prendi!" onPress={take} disabled={!!result} />
    </View>
  );
}

const styles = StyleSheet.create({
  play: { flex: 1, alignItems: 'center', gap: 12 },
  abs: { position: 'absolute' },
  hud: { width: '100%', minHeight: 26, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 },
  hudT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 15 },
  hudN: { color: C.saffron, fontFamily: F.display, fontSize: 20 },
  verdict: { color: C.cream, fontFamily: F.display, fontSize: 21, minHeight: 28, textAlign: 'center' },
  tip: { color: C.cream, fontFamily: F.body, fontSize: 13, opacity: 0.7, textAlign: 'center' },
  btn: { backgroundColor: C.tomato, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 28, borderBottomWidth: 4, borderBottomColor: C.tomatoDark, alignItems: 'center' },
  btnOff: { opacity: 0.45 },
  btnPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 1 },
  btnT: { color: '#fff', fontFamily: F.display, fontSize: 18 },

  catchBar: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.cream, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  catchL: { color: C.wood, fontFamily: F.bodyBold, fontSize: 13 },
  badIcon: { opacity: 0.85, borderRadius: 14, borderWidth: 2, borderColor: C.tomato },
  catchArea: { width: '100%', flex: 1, minHeight: 320, maxHeight: 520, borderRadius: 20, backgroundColor: 'rgba(0,0,0,.28)', overflow: 'hidden', touchAction: 'none' },

  spinArea: { width: '100%', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 20 },
  fist: { marginTop: -24 },
});
