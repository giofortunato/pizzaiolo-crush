import { useWindowDimensions } from 'react-native';

// Misure dello schermo: su telefono una colonna stretta, su iPad (o finestre larghe) tutto più grande.
// "wide" scatta da 700 punti di larghezza: tutti gli iPad in verticale, nessun iPhone.
export function useLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 700, big = wide && height >= 1000;
  const colW = wide ? Math.min(width - 48, 760) : Math.min(width, 464);
  const textMax = height < 700 ? 1.12 : height < 800 ? 1.2 : 1.35; // ingrandimento massimo del testo dove non si scorre (vedi Text.js)
  const extra = 100 * (Math.min(Math.max(fontScale || 1, 1), textMax) - 1); // quanto si alzano le scritte della comanda con il testo ingrandito
  // La scacchiera prende la larghezza della colonna (sborda di 6 punti per lato oltre il margine del resto), ma lascia spazio sopra (comanda) e sotto (pizza e obiettivi).
  const boardW = Math.max(240, Math.min(colW - 12, wide ? 740 : 440, height - (big ? 460 : wide ? 380 : 343) - extra));
  return {
    width, height, wide, colW, boardW,
    k: big ? 1.25 : 1,              // ingrandimento di scritte, icone e riquadri (vedi sheet.js)
    short: height < 700,            // telefoni bassi (iPhone SE): finestre più compatte
    textMax,
    pizza: big ? 140 : 104,         // pizza sotto la scacchiera: almeno così, di più se c'è spazio
    pizzaMax: wide ? 230 : 180,
    pizzaFinal: big ? 325 : wide ? 260 : height < 700 ? 140 : 190, // pizza nella finestra di vittoria
    cardMax: big ? 600 : wide ? 480 : 360, // larghezza massima delle finestre
    mapCols: wide ? 5 : 3,          // ordini per riga nella mappa
  };
}
