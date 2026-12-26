import { memo, useEffect, useState } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { scene } from './art';
import Sprite from './Sprite';
import { motion } from './motion';

// Il forno a legna acceso della schermata iniziale: bocca di mattoni, fiamme che si muovono e faville che salgono.
// Tutte le misure sono pensate per un forno largo 387 punti e si scalano con `w`.
const W = 387, H = 443.5, RIM = 33.5;

const loop = (v, ms, delay = 0, easing = Easing.inOut(Easing.quad)) => Animated.loop(Animated.sequence([
  Animated.delay(delay),
  Animated.timing(v, { toValue: 1, duration: ms, easing, useNativeDriver: true }),
  Animated.timing(v, { toValue: 0, duration: ms, easing, useNativeDriver: true }),
]));

// Una fiamma: due disegni che si danno il cambio mentre si allunga e si accorcia restando attaccata alla brace.
export function Flame({ a, b, x, w, h, ms, k }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (motion.reduce) return;
    const l = loop(v, ms);
    l.start();
    return () => l.stop();
  }, [v, ms]);
  return (
    <Animated.View
      style={{ position: 'absolute', left: x * k, bottom: -4 * k, width: w * k, height: h * k, transformOrigin: 'bottom', transform: [{ scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [0.93, 1.1] }) }, { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [1.03, 0.96] }) }] }}
    >
      <Sprite source={a} w={w * k} h={h * k} style={styles.over} />
      <Animated.View style={{ opacity: v }}><Sprite source={b} w={w * k} h={h * k} /></Animated.View>
    </Animated.View>
  );
}

// Una favilla: parte dalla brace, sale ondeggiando e si spegne.
export function Spark({ x, size, ms, delay, k }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, [v, ms, delay]);
  return (
    <Animated.View
      style={[styles.spark, { left: x * k, width: size, height: size, borderRadius: size, opacity: v.interpolate({ inputRange: [0, 0.12, 0.7, 1], outputRange: [0, 1, 0.8, 0] }), transform: [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -H * 0.8 * k] }) },
        { translateX: v.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [0, 9, -5, 7] }) },
      ] }]}
    />
  );
}
const SPARKS = [[70, 4, 3600, 0], [112, 3, 4300, 1400], [150, 5, 3900, 2600], [196, 3, 4700, 700], [236, 4, 3700, 2000], [276, 3, 4100, 300], [312, 5, 4500, 1700], [92, 3, 5000, 3100], [298, 3, 3800, 3300]];

export default memo(function Hearth({ w }) {
  const k = w / W, h = H * k, round = { borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2 };
  return (
    <View style={{ width: w, height: h }} pointerEvents="none">
      <View style={[styles.glow, round]} />
      <View style={[styles.arch, round]}><Sprite source={scene.oven} w={w} h={h} /></View>
      <View style={[styles.mouth, { left: RIM * k, right: RIM * k }]}>
        <Flame a={scene['fire-left0']} b={scene['fire-left1']} x={-9} w={150} h={176} ms={430} k={k} />
        <Flame a={scene['fire-right0']} b={scene['fire-right1']} x={179} w={150} h={170} ms={520} k={k} />
        <Flame a={scene['fire-low0']} b={scene['fire-low1']} x={30} w={260} h={92} ms={360} k={k} />
        {!motion.reduce && SPARKS.map(([x, size, ms, delay]) => <Spark key={x} x={x - RIM} size={size} ms={ms} delay={delay} k={k} />)}
      </View>
    </View>
  );
});

const FILL = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 };
const styles = StyleSheet.create({
  glow: { ...FILL, boxShadow: '0 0 26px rgba(0,0,0,.75), 0 0 60px rgba(255,120,30,.28)' },
  arch: { ...FILL, overflow: 'hidden', backgroundColor: '#5a1606' },
  mouth: { position: 'absolute', top: 0, bottom: 0 },
  over: { position: 'absolute', left: 0, top: 0 },
  spark: { position: 'absolute', bottom: 46, backgroundColor: '#ffdf8e', boxShadow: '0 0 7px 2px rgba(255,130,20,.8)' },
});
