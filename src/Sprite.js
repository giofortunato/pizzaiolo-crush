import { memo } from 'react';
import { Image } from 'react-native';

// Un'immagine del gioco (vedi art.js) larga `w` e alta `h`. `cover` la fa riempire ritagliando, per gli sfondi.
// Niente dissolvenza: su Android ogni immagine comparirebbe sfumando in 0,3 secondi, tessere comprese.
export default memo(function Sprite({ source, w, h = w, cover, style }) {
  return <Image source={source} fadeDuration={0} resizeMode={cover ? 'cover' : 'stretch'} style={[{ width: w, height: h }, style]} />;
});
