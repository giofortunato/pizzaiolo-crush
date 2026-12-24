// Palette e caratteri dell'app, condivisi tra le schermate.
// I colori vengono dalla pizzeria: forno a legna, farina, pomodoro, zafferano, e il blu delle riggiole.
export const C = {
  oven: '#24150c',       // sfondo, dietro i mattoni
  wood: '#3b2417',       // legno scuro (testi su carta e marmo)
  woodLight: '#8a5a35',  // bordo del tagliere
  cream: '#fff4e0',      // farina / carta
  creamDark: '#ecd7b4',  // ombra sulla crema
  tomato: '#d6402b',
  tomatoDark: '#962817',
  tomatoEdge: '#7f1d10', // spessore dei pulsanti rossi
  saffron: '#f4b942',
  saffronDark: '#c98a17',
  saffronEdge: '#a86f0e',
  basil: '#2f8f4e',
  basilDark: '#1f6436',
  azure: '#23569c',      // riggiole e ferro smaltato
  azureDark: '#173b6e',
  kraft: '#bb9b70',      // comande ancora chiuse
  kraftInk: '#452b10',
  soot: 'rgba(28,12,5,.64)', // fondo dei comandi appoggiati sui mattoni
};

// Sfumature: `backgroundImage` è un'aggiunta, chi la usa dà sempre anche un `backgroundColor` pieno.
export const G = {
  tomato: 'linear-gradient(180deg, #ee6549 0%, #d6402b 55%, #c23521 100%)',
  saffron: 'linear-gradient(180deg, #ffd368 0%, #f4b942 55%, #e6a62c 100%)',
  paper: 'linear-gradient(180deg, #fffaf0 0%, #fff6e3 65%, #f6e6c8 100%)',
  gold: 'linear-gradient(180deg, #ffdc82 0%, #f2b437 100%)',
  kraft: 'linear-gradient(180deg, #bf9f74 0%, #a5865c 100%)',
  enamel: 'linear-gradient(180deg, #ffffff 0%, #f3f0ea 60%, #dcd8d0 100%)', // ferro smaltato bianco
  gloss: 'linear-gradient(180deg, rgba(255,255,255,.42) 0%, rgba(255,255,255,.04) 100%)',
  portrait: 'radial-gradient(circle, #f9dca8 0%, #e2ab5e 100%)', // dietro i volti dei clienti
  shadeDown: 'linear-gradient(180deg, rgba(60,30,12,.42) 0%, rgba(60,30,12,0) 100%)', // ombra di ciò che sta sopra
};

// Lilita One per titoli, numeri e pulsanti (insegna da pizzeria); Nunito per il resto.
export const F = {
  display: 'LilitaOne_400Regular',
  body: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_800ExtraBold',
  bodyItalic: 'Nunito_600SemiBold_Italic',
};
