import { memo } from 'react';
import { unstable_createElement as createElement } from 'react-native-web';

// Sul web un semplice <img>: <Image> di react-native-web crea tre elementi e si ridisegna due volte per ogni immagine,
// e sulla scacchiera ce ne sono più di sessanta. `position` come le viste, così vale l'ordine in cui sono scritte.
export default memo(function Sprite({ source, w, h = w, cover, style }) {
  return createElement('img', { src: source.uri || source, alt: '', draggable: false, decoding: 'sync', style: [{ position: 'relative', zIndex: 0, width: w, height: h, objectFit: cover ? 'cover' : 'fill', pointerEvents: 'none', flexShrink: 0 }, style] });
});
