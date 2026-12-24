import { View, Pressable, StyleSheet } from 'react-native';
import { C, F, G } from './theme';
import { Text } from './Text';
import { Icon } from './icons';
import { useLayout } from './layout';

// Pulsante come le insegne di ferro smaltato: colore pieno, filo chiaro tutto attorno, riflesso in alto e spessore sotto.
// `alt` giallo (azione secondaria), `size` 'm', 'l' o 'xl'; `sub` è una seconda riga più piccola.
export default function Btn({ label, sub, onPress, alt, icon, size = 'm', style, accessibilityLabel }) {
  const { k } = useLayout(), z = Object.fromEntries(Object.entries(SIZE[size]).map(([p, v]) => [p, v * k]));
  return (
    <Pressable
      onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.btn, alt && styles.alt, { borderRadius: z.r, paddingHorizontal: z.x, paddingTop: z.y, paddingBottom: z.y, borderBottomWidth: z.edge, minWidth: z.min }, pressed && { transform: [{ translateY: z.edge - 1 }], borderBottomWidth: 1, marginBottom: z.edge - 1 }, style]}
    >
      <Enamel r={z.r} />
      {icon && <Icon name={icon} size={z.font + 10} style={{ marginLeft: -6 }} />}
      <View style={{ alignItems: 'center', flexShrink: 1 }}>
        <Text style={[styles.label, alt && styles.labelAlt, { fontSize: z.font }]}>{label}</Text>
        {sub ? <Text style={[styles.sub, { fontSize: 13 * k }]}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

// Filo e riflesso dello smalto, da mettere per primi dentro qualsiasi riquadro colorato. `bare`: solo il riflesso, per i pulsantini.
export function Enamel({ r = 12, bare }) {
  if (bare) return <View pointerEvents="none" style={[styles.gloss, { left: 3, right: 3, top: 2, borderRadius: Math.max(3, r - 3) }]} />;
  return (
    <>
      <View pointerEvents="none" style={[styles.line, { borderRadius: Math.max(3, r - 3) }]} />
      <View pointerEvents="none" style={[styles.gloss, { borderRadius: Math.max(3, r - 5) }]} />
    </>
  );
}

const SIZE = {
  m: { font: 18.5, x: 20, y: 11, r: 16, edge: 5, min: 0 },
  l: { font: 26, x: 46, y: 14, r: 20, edge: 6, min: 0 },
  xl: { font: 33, x: 54, y: 14, r: 24, edge: 7, min: 230 },
};

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: C.tomato, backgroundImage: G.tomato, borderBottomColor: C.tomatoEdge, boxShadow: '0 5px 8px rgba(60,20,5,.42)' },
  alt: { backgroundColor: C.saffron, backgroundImage: G.saffron, borderBottomColor: C.saffronEdge },
  line: { position: 'absolute', left: 3, right: 3, top: 3, bottom: 3, borderWidth: 1.5, borderColor: 'rgba(255,240,215,.72)' },
  gloss: { position: 'absolute', left: 6, right: 6, top: 6, height: '38%', backgroundImage: G.gloss },
  label: { color: '#fff', fontFamily: F.display, letterSpacing: 0.3, textAlign: 'center', textShadowColor: '#8c2213', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 0.5 },
  labelAlt: { color: C.wood, textShadowColor: 'rgba(255,255,255,.5)', textShadowOffset: { width: 0, height: 1 } },
  sub: { color: '#fff', fontFamily: F.body, opacity: 0.95, marginTop: -2, textAlign: 'center' },
});
