import { memo } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Path, Line } from 'react-native-svg';
import { scene } from './art';
import Sprite from './Sprite';
import { G } from './theme';

// La pizzeria attorno al gioco: muro, banco di marmo, riggiole, reggicomande e fogli delle comande.

// Sfondo di tutte le schermate: il muro di mattoni, o il tavolo di legno sotto il ricettario.
// Sugli schermi larghi il muro non si ingrandisce (verrebbero mattoni giganti): si ripete di lato, sempre con un pezzo al centro.
export const Backdrop = memo(function Backdrop({ table }) {
  const { width, height } = useWindowDimensions();
  const w = Math.ceil(height * WALL), n = table || width < 500 ? 1 : 2 * Math.ceil((width / w - 1) / 2) + 1;
  return (
    <View style={styles.fill} pointerEvents="none">
      {n > 1
        ? <View style={[styles.wall, { left: Math.floor((width - n * w) / 2) }]}>{Array.from({ length: n }, (_, i) => <Sprite key={i} source={scene.wall} w={w} h="100%" />)}</View>
        : <Sprite source={table ? scene.table : scene.wall} w="100%" h="100%" cover />}
    </View>
  );
});
const WALL = 434 / 852; // proporzioni del disegno

// Una fila di riggiole alta `size`, larga quanto chi la contiene (quelle in più restano fuori).
export const Majolica = memo(function Majolica({ size, count = 12, style }) {
  return (
    <View style={[styles.majolica, { height: size }, style]} pointerEvents="none">
      {Array.from({ length: count }, (_, i) => <Sprite key={i} source={scene.majolica} w={size} />)}
      <View style={styles.glaze} />
    </View>
  );
});

// Il banco: piano di marmo e, se `tiles` > 0, il fronte rivestito di riggiole in fondo allo schermo.
// Va dentro un contenitore: parte da `top` e si allarga di `side` per lato e di `below` sotto, fin dietro le barre del telefono.
export const Counter = memo(function Counter({ top = 0, side = 0, below = 0, tiles = 0, width, warm }) {
  return (
    <View style={{ position: 'absolute', top, left: -side, right: -side, bottom: -below }} pointerEvents="none">
      <View style={styles.slab}><Sprite source={scene.marble} w="100%" h="100%" cover /></View>
      {warm && <View style={styles.warm} />}
      <View style={styles.lip} />
      {tiles > 0 && <Majolica size={tiles < 30 ? 40 : 46} count={Math.ceil(width / (tiles < 30 ? 40 : 46))} style={[styles.front, { height: tiles }]} />}
    </View>
  );
});

// Reggicomande d'acciaio, largo quanto lo schermo: le comande ci stanno infilate sotto.
export const Rail = memo(function Rail({ side = 0, style }) {
  return <View style={[styles.rail, { left: -side, right: -side }, style]} pointerEvents="none" />;
});

// Trave di legno dietro le intestazioni: gli elenchi ci scorrono sotto. Arriva fino al bordo alto dello schermo (`above`).
export const Beam = memo(function Beam({ side = 0, above = 0 }) {
  return <View style={[styles.beam, { left: -side, right: -side, top: -above }]} pointerEvents="none" />;
});

// Ombra del reggicomande sulla carta: va per prima dentro il foglio.
export const RailShade = () => <View style={styles.railShade} pointerEvents="none" />;

// Bordo inferiore della comanda: dentelli di carta strappata.
export const TicketEdge = memo(function TicketEdge({ width, color = '#f6e6c8', h = 7 }) {
  const n = Math.max(8, Math.round(width / 13)), w = width / n;
  let d = `M0 0 L${width} 0`;
  for (let i = n; i > 0; i--) d += ` L${(i - 0.5) * w} ${h} L${(i - 1) * w} 0`;
  return <Svg width={width} height={h} style={{ marginTop: -1 }} pointerEvents="none"><Path d={d + ' Z'} fill={color} /></Svg>;
});

// Linea tratteggiata dove si strappa la comanda.
export const Perforation = memo(function Perforation({ width }) {
  return <Svg width={width} height={2} pointerEvents="none"><Line x1={0} y1={1} x2={width} y2={1} stroke="#cdb68e" strokeWidth={2} strokeDasharray="5 4" /></Svg>;
});

const FILL = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 };
const styles = StyleSheet.create({
  fill: { ...FILL, overflow: 'hidden' },
  wall: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row' },
  majolica: { flexDirection: 'row', overflow: 'hidden', backgroundColor: '#fbf5e8' },
  glaze: { ...FILL, backgroundImage: 'linear-gradient(180deg, rgba(20,10,30,.3) 0%, rgba(255,255,255,.14) 30%, rgba(20,10,30,.2) 100%)' },
  slab: { flex: 1, backgroundColor: '#f1ece4', overflow: 'hidden' },
  warm: { position: 'absolute', left: 0, right: 0, top: 0, height: 150, backgroundImage: 'linear-gradient(180deg, rgba(255,138,40,.42) 0%, rgba(255,138,40,0) 100%)' },
  lip: { position: 'absolute', left: 0, right: 0, top: 0, height: 34, borderTopWidth: 3, borderTopColor: '#fffdf8', backgroundImage: G.shadeDown },
  front: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 2, borderTopColor: '#fff', boxShadow: '0 -4px 5px rgba(60,40,30,.32)' },
  rail: { position: 'absolute', top: 0, height: 13, backgroundColor: '#a3a7ac', backgroundImage: 'linear-gradient(180deg, #f4f4f2 0%, #bcbfc3 18%, #8b9096 50%, #5d6268 60%, #aeb2b7 84%, #6b7076 100%)', boxShadow: '0 3px 5px rgba(0,0,0,.5)' },
  beam: { position: 'absolute', bottom: 0, backgroundColor: '#3b2114', backgroundImage: 'linear-gradient(180deg, #2f190e 0%, #4b2b19 72%, #3a2013 100%)', borderBottomWidth: 3, borderBottomColor: '#1f0f07', boxShadow: '0 4px 8px rgba(0,0,0,.55), inset 0 -2px 0 rgba(255,200,140,.22)' },
  railShade: { position: 'absolute', left: 0, right: 0, top: 0, height: 20, backgroundImage: 'linear-gradient(180deg, rgba(70,40,15,.6) 0%, rgba(70,40,15,0) 100%)' },
});
