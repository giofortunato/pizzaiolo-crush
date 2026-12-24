import { createContext, useContext } from 'react';
import { Text as NativeText } from 'react-native';

// Il testo dell'app: segue la dimensione scelta nelle impostazioni del telefono, ma fino a un massimo.
// Finestre ed elenchi scorrono, quindi lì può crescere parecchio (TEXT_MAX); la schermata iniziale e quella di gioco
// devono stare tutte insieme e mettono un limite più basso (`textMax` in layout.js), altrimenti i pezzi si coprono.
export const TEXT_MAX = 1.5;
export const TextMax = createContext(TEXT_MAX);

export function Text(props) {
  return <NativeText maxFontSizeMultiplier={useContext(TextMax)} {...props} />;
}
