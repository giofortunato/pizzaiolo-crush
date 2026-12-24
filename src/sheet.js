import { StyleSheet } from 'react-native';

// Sull'iPad tutto cresce di `k` (vedi layout.js): gli stili sono gli stessi, con caratteri, margini e riquadri moltiplicati.
// Uso: `const sheet = scaled(styles)` in fondo al file e `const styles = sheet(k)` nel componente. Le icone si moltiplicano a mano.
const SIZES = /^(width|height|min|max|font|line|gap|rowGap|columnGap|padding|margin|borderRadius|left|right|top|bottom)/;

export function scaled(base) {
  const made = { 1: base };
  return (k) => made[k] || (made[k] = StyleSheet.create(Object.fromEntries(Object.entries(base).map(([name, style]) => [
    name, Object.fromEntries(Object.entries(style).map(([p, v]) => [p, typeof v === 'number' && SIZES.test(p) ? Math.round(v * k * 2) / 2 : v])),
  ]))));
}
