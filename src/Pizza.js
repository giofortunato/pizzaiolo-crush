import { memo } from 'react';
import { View, StyleSheet } from 'react-native';
import { pizza } from './art';
import { drawing } from './icons';
import Sprite from './Sprite';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SHOW = 7; // pezzi disegnati al massimo per ogni ingrediente (la mozzarella esclusa)
const CHEESE = [pizza.cheese0, pizza.cheese1, pizza.cheese2];

// Un pezzo appoggiato sulla pizza: centro in frazioni della larghezza, girato di `rot` gradi.
const Piece = ({ source, x, y, w, rot }) => <Sprite source={source} w={w} style={[styles.piece, { left: x - w / 2, top: y - w / 2, transform: [{ rotate: `${Math.round(rot)}deg` }] }]} />;

// La pizza si compone con gli ingredienti raccolti: cruda e infarinata durante la partita, dorata e con le bolle quando è `final`.
function Pizza({ size, lvl, got, spots, final = false }) {
  const c = size / 2, R = size * 0.47;
  const tn = lvl.need[0];
  const sauce = tn ? Math.min(1, (got[0] || 0) / tn) : 1, sauceW = size * 0.81 * (0.55 + 0.45 * sauce);

  // Sulla pizza non si disegnano tutti i pezzi raccolti (anche 18 per tipo): al massimo SHOW per ingrediente,
  // in proporzione a quanti ne hai presi. Così sono pochi ma grandi e si riconoscono.
  // I primi punti di `spots` sono già ben distribuiti (vedi spots.js), quindi basta prenderne i primi.
  const shown = (k) => Math.min(lvl.need[k], SHOW);
  let nTop = 0;
  for (const k in spots) if (+k !== 1) nTop += shown(k);
  const topW = size * clamp(0.6 / Math.sqrt(Math.max(1, nTop)), 0.13, 0.21);
  const cheeseW = size * clamp(0.62 / Math.sqrt(Math.max(1, (spots[1] || []).length)), 0.14, 0.24);

  const cheese = [], toppings = [];
  for (const k in spots) {
    const have = Math.min(got[k] || 0, lvl.need[k]);
    const n = +k === 1 ? have : Math.ceil((have / lvl.need[k]) * shown(k));
    for (let i = 0; i < n; i++) {
      const [x, y, rot, shape] = spots[k][i], at = { x: c + x * R, y: c + y * R, rot };
      if (+k === 1) cheese.push(<Piece key={'m' + i} source={CHEESE[shape % 3]} w={cheeseW} {...at} />);
      else toppings.push(<Piece key={k + '-' + i} source={drawing(+k, topW)} w={topW} {...at} />);
    }
  }

  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <View style={[styles.shadow, { borderRadius: size / 2 }]} />
      <Sprite source={final ? pizza.baked : pizza.raw} w={size} style={styles.piece} />
      {sauce > 0 && <Sprite source={pizza.sauce} w={sauceW} style={[styles.piece, { left: c - sauceW / 2, top: c - sauceW / 2, opacity: 0.5 + 0.5 * sauce }]} />}
      {cheese}
      {toppings}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', left: 0, top: 0 },
  shadow: { position: 'absolute', left: '4%', right: '4%', top: '4%', bottom: '3%', boxShadow: '0 5px 8px rgba(50,28,14,.6)' },
});

// Durante la partita `got` cambia a ogni fila, ma il disegno solo se è arrivato un ingrediente che il cliente voleva.
const same = (a, b) => a.size === b.size && a.lvl === b.lvl && a.spots === b.spots && a.final === b.final
  && Object.keys(a.lvl.need).every((k) => Math.min(a.got[k] || 0, a.lvl.need[k]) === Math.min(b.got[k] || 0, b.lvl.need[k]));
export default memo(Pizza, same);
