import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Animated } from 'react-native';
import { G } from './theme';
import { Avatar } from './avatars';
import { motion } from './motion';
import { useLayout } from './layout';
import { scaled } from './sheet';

// Piccole animazioni condivise dalle schermate: il balzo, la comparsa, il battito di ciglia e il ritratto che parla.

// Piccolo balzo ogni volta che `value` cambia; `big` lo rende più vistoso.
export function useBump(value, big, enabled = true) {
  const sc = useState(() => new Animated.Value(1))[0];
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!enabled || motion.reduce) return;
    sc.setValue(big ? 1.35 : 1.18);
    Animated.spring(sc, { toValue: 1, speed: 18, bounciness: 12, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deve scattare solo quando cambia `value`
  }, [value]);
  return sc;
}

// Compare con un balzo, dopo `delay` ms. Per stelle, pizza e finestre.
export function Pop({ delay = 0, style, children }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(v, { toValue: 1, delay, speed: 14, bounciness: 12, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- animazione d'ingresso, una volta sola
  }, []);
  return <Animated.View style={[style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>{children}</Animated.View>;
}

// Vero per un attimo ogni tanto: gli occhi che si chiudono.
export function useBlink() {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    if (motion.reduce && !shut) return;
    const t = setTimeout(() => setShut(!shut), shut ? 130 : 2500 + Math.random() * 3500);
    return () => clearTimeout(t);
  }, [shut]);
  return shut;
}

// Fa passare `v` per i valori di `steps`, `ms` l'uno, ogni volta che `on` diventa vero.
export function useSteps(on, steps, ms = 120, delay = 0) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (!on || motion.reduce) return;
    const run = Animated.sequence([Animated.delay(delay), ...steps.map((toValue) => Animated.timing(v, { toValue, duration: ms, useNativeDriver: true }))]);
    run.start();
    return () => { run.stop(); v.setValue(0); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- passi e tempi non cambiano mai: conta solo `on`
  }, [on, v]);
  return v;
}

// Chi parla nella comanda. Vive la scena: un balzo quando parla, saltelli quando esulta, scuote la testa quando si annoia
// o si preoccupa, e ogni tanto sbatte gli occhi.
const HOPS = { happy: [1, 0, 0.8, 0, 0.5, 0], wow: [1, 0] }, SHAKES = { bored: [-1, 1, -1, 1, 0], worried: [-0.6, 0.6, -0.6, 0.6, 0] };
export function Face({ face, mood, talking }) {
  const { k } = useLayout(), styles = sheet(k);
  const sc = useBump(talking, true, !!talking);
  const hop = useState(() => new Animated.Value(0))[0], shake = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const steps = HOPS[mood] || SHAKES[mood], v = HOPS[mood] ? hop : shake;
    if (!steps || motion.reduce) return;
    const run = Animated.sequence(steps.map((toValue) => Animated.timing(v, { toValue, duration: 120, useNativeDriver: true })));
    run.start();
    return () => { run.stop(); v.setValue(0); };
  }, [mood, hop, shake]);
  const shut = useBlink();
  const translateY = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -9 * k] });
  const rotate = shake.interpolate({ inputRange: [-1, 1], outputRange: ['-9deg', '9deg'] });
  return (
    <Animated.View style={[styles.wrap, { transform: [{ translateY }, { rotate }, { scale: sc }] }]}>
      <Avatar id={face} mood={mood || (shut ? 'blink' : null)} size={48 * k} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#f0c680', backgroundImage: G.portrait, borderWidth: 2, borderColor: '#fff', boxShadow: '0 0 0 1.5px #b98a4d, 0 2px 3px rgba(80,40,10,.35)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
const sheet = scaled(styles);
