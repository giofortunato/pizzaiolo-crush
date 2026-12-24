import { useEffect, useState } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Path } from 'react-native-svg';
import { pizza } from './art';
import { C, F, G } from './theme';
import { Text } from './Text';
import { Enamel } from './Btn';
import { Majolica } from './Scene';
import { motion } from './motion';
import { useLayout } from './layout';
import { scaled } from './sheet';
import Sprite from './Sprite';

// Pezzi delle finestre di carta: testata di riggiole con il ritratto, insegna, e la pizza servita con raggi e vapore.

// `pad` è il margine interno della finestra: la testata lo scavalca e arriva ai bordi.
export function Head({ pad, small, red, children }) {
  const { k, cardMax } = useLayout(), size = (small ? 66 : 96) * k, band = (small ? 40 : 60) * k;
  return (
    <View style={{ marginHorizontal: -pad, alignItems: 'center', marginBottom: (small ? 4 : 8) * k }}>
      <Majolica size={band} count={Math.ceil(cardMax / band)} style={styles.band} />
      <View style={[styles.portrait, { width: size, height: size, borderRadius: size / 2, marginTop: band - size * 0.52 }, red ? styles.red : styles.warm]}>{children}</View>
    </View>
  );
}

// Insegna smaltata con il titolo.
export function Sign({ children }) {
  const { k } = useLayout(), styles = sheet(k);
  return <View style={styles.sign}><Enamel r={14 * k} /><Text style={styles.signT} accessibilityRole="header">{children}</Text></View>;
}

// Raggi di luce che girano piano dietro la pizza.
const RAYS = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, b = a + Math.PI / 14; return `M100 100 L${(100 + 100 * Math.cos(a)).toFixed(1)} ${(100 + 100 * Math.sin(a)).toFixed(1)} L${(100 + 100 * Math.cos(b)).toFixed(1)} ${(100 + 100 * Math.sin(b)).toFixed(1)} Z`; }).join(' ');
function Rays({ size }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (motion.reduce) return;
    const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: 48000, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [v]);
  return (
    <Animated.View pointerEvents="none" style={[styles.center, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Defs><RadialGradient id="rays" cx="50%" cy="50%" r="50%"><Stop offset="0.3" stopColor="#ffc23f" stopOpacity="0.95" /><Stop offset="0.7" stopColor="#ffcb58" stopOpacity="0.5" /><Stop offset="1" stopColor="#ffd77a" stopOpacity="0" /></RadialGradient></Defs>
        <Path d={RAYS} fill="url(#rays)" />
      </Svg>
    </Animated.View>
  );
}

function Steam({ w }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (motion.reduce) return;
    const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: 2600, delay: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [v]);
  return (
    <Animated.View pointerEvents="none" style={[styles.center, { width: w, height: w, marginLeft: -w / 2, marginTop: -w * 0.62, opacity: v.interpolate({ inputRange: [0, 0.25, 0.7, 1], outputRange: [0, 0.75, 0.45, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [w * 0.12, -w * 0.3] }) }] }]}>
      <Sprite source={pizza.steam} w={w} />
    </Animated.View>
  );
}

// Piatto di ceramica con il filo blu. `size` è quella della pizza che ci va sopra.
export function Plate({ size, children, style }) {
  const w = size * 1.13;
  return (
    <View style={[styles.plate, { width: w, height: w, borderRadius: w / 2 }, style]}>
      <View style={[styles.plateRim, { left: w * 0.018, right: w * 0.018, top: w * 0.018, bottom: w * 0.018, borderRadius: w / 2, borderWidth: Math.max(1, w * 0.012) }]} />
      {children}
    </View>
  );
}

// La pizza appena servita, al centro della scena.
export function Served({ size, children }) {
  return (
    <View style={styles.stage}>
      <Rays size={size * 2.3} />
      {children}
      <Steam w={size * 0.72} />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, top: 0, borderBottomWidth: 2, borderBottomColor: '#fff', boxShadow: '0 3px 5px rgba(90,50,20,.35)' },
  portrait: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 4, borderColor: '#fff', boxShadow: '0 0 0 2px #b98a4d, 0 4px 7px rgba(80,40,10,.4)' },
  warm: { backgroundColor: '#f0c680', backgroundImage: G.portrait },
  red: { backgroundColor: C.tomato, backgroundImage: G.tomato },
  sign: { alignSelf: 'stretch', marginTop: 14, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: C.tomato, backgroundImage: G.tomato, borderBottomWidth: 5, borderBottomColor: C.tomatoEdge, boxShadow: '0 5px 8px rgba(60,20,5,.4)' },
  signT: { color: '#fff', fontFamily: F.display, fontSize: 23, lineHeight: 27, textAlign: 'center', textShadowColor: '#8c2213', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0.5 },
  stage: { alignItems: 'center', justifyContent: 'center', marginTop: 16, marginBottom: 6 },
  center: { position: 'absolute', left: '50%', top: '50%' },
  plate: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#fbfaf6', backgroundImage: 'radial-gradient(circle, #e6e2d9 60%, #ffffff 74%, #f2efe8 100%)', boxShadow: '0 7px 12px rgba(80,40,10,.42)' },
  plateRim: { position: 'absolute', borderColor: C.azure },
});
const sheet = scaled(styles);
