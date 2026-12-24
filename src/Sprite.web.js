import { memo, useSyncExternalStore } from 'react';
import { unstable_createElement as createElement } from 'react-native-web';
import { onArrival, urlOf } from './preload.web';

// Sul web un semplice <img>: <Image> di react-native-web crea tre elementi e si ridisegna due volte per ogni immagine,
// e sulla scacchiera ce ne sono più di sessanta. `position` come le viste, così vale l'ordine in cui sono scritte.
// Finché la sua immagine non è arrivata resta vuoto, già della misura giusta.
export default memo(function Sprite({ source, w, h = w, cover, style }) {
  const src = useSyncExternalStore(onArrival, () => urlOf(source));
  return createElement('img', { src, alt: '', draggable: false, decoding: 'sync', style: [{ position: 'relative', zIndex: 0, width: w, height: h, objectFit: cover ? 'cover' : 'fill', pointerEvents: 'none', flexShrink: 0 }, style] });
});
