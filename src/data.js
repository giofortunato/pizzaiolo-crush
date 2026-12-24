export const N = 8;
export const BOMB = 99;

export const DOUGH = 98; // impasto crudo: un ostacolo, non un ingrediente
export const COAL = 97; // carbone: ingrediente bruciato, un ostacolo che si allarga
export const COAL_TURNS = 3; // mosse senza togliere carbone prima che se ne bruci un altro

// Ingredienti: l'icona disegnata di ciascuno è INGREDIENTS[i] in src/icons.js (stesso ordine).
export const T = [
  { n: 'Pomodoro' },
  { n: 'Mozzarella' },
  { n: 'Basilico' },
  { n: 'Funghi' },
  { n: 'Olive' },
  { n: 'Peperoncino' },
  { n: 'Ananas' },
  { n: 'Aglio' },
  { n: 'Acciughe' },
  { n: 'Melanzane' },
  { n: 'Cipolla' },
  { n: 'Pancetta' },
  { n: 'Uovo' },
  { n: 'Patatine' },
  { n: 'Würstel' },
  { n: 'Friarielli' },
  { n: 'Gamberi' },
  { n: 'Tonno' },
  { n: 'Carciofi' },
  { n: 'Prosciutto' },
  { n: 'Rucola' },
  { n: 'Pistacchio' },
  { n: 'Mortadella' },
  { n: 'Zucchine' },
  { n: 'Salsiccia' },
  { n: 'Peperoni' },
];

// `she: true` per le clienti (accordi al femminile nei testi, es. "se n'è andata"); `m: true` per le pizze al maschile (il Calzone).
// Le battute: `hi` alla comanda, `half` a metà ordine, `low` quando restano poche mosse, `win` e `lose` alla fine.
// `mood` sceglie la musica di sottofondo (vedi src/music.js); `face` è il ritratto del cliente (src/avatars.js).
// Le mosse degli ordini sono tarate con `node scripts/sim.mjs` (difficoltà crescente).
// Ostacoli (dal sesto ordine in poi):
//   flour: quanti ingredienti partono infarinati (non si possono spostare, ma se li allinei vengono via)
//   dough: quanti panetti di impasto crudo (non si spostano; servono due file lì accanto per cuocerli)
//   coal: quanti pezzi di carbone (non si spostano, una fila accanto li toglie; se per COAL_TURNS mosse
//         non ne togli nessuno, il carbone brucia un ingrediente vicino)
// Obiettivi in più, oltre agli ingredienti di `need`:
//   cook: true    bisogna cuocere tutto l'impasto crudo
//   make: { fire, pala }   quanti Forni e Pale il cliente vuole vedere accendere
export const LEVELS = [
  {
    pizza: 'Margherita', mood: 'napoletana', face: 'marco', who: 'Marco', types: [0, 1, 2, 3, 4],
    need: { 0: 12, 1: 12, 2: 6 }, moves: 20,
    hi: 'Una margherita, semplice semplice!',
    half: 'Già sento il profumo…', low: 'Dai che ci siamo, ho una fame!',
    win: 'Questa sì che è una margherita!', lose: 'Vabbè, prendo un kebab…',
  },
  {
    pizza: 'Funghi e olive', mood: 'napoletana', face: 'giulia', who: 'Giulia', she: true, types: [0, 1, 2, 3, 4],
    need: { 1: 12, 3: 14, 4: 12 }, moves: 19,
    hi: 'Tanti funghi, mi raccomando!',
    half: 'Con i funghi non si risparmia, eh!', low: 'Tra cinque minuti ho la riunione…',
    win: 'Buonissima, torno domani!', lose: 'Ho una riunione, scappo.',
  },
  {
    pizza: 'Diavola', mood: 'napoletana', face: 'salvo', who: 'Salvo', types: [0, 1, 2, 3, 4, 5],
    need: { 0: 15, 1: 12, 5: 18 }, moves: 29,
    hi: 'Piccante. Ma piccante davvero.',
    half: 'Sento già caldo. Continua.', low: 'Muoviti, che si raffredda il peperoncino!',
    win: 'Brucia! Perfetta!', lose: 'Troppo lenta, fratello.',
  },
  {
    pizza: 'Hawaiana', mood: 'hawaiana', face: 'kevin', who: 'Kevin (Ohio)', types: [0, 1, 2, 3, 4, 6],
    need: { 0: 12, 1: 12, 6: 15 }, moves: 25, nonno: true,
    hi: 'Pineapple pizza, please! Lots of it!',
    half: 'Mamma mia, it smells so good!', low: 'Hurry up, my bus is leaving!',
    win: 'Best pizza in Italy, dude!', lose: "Okay… I'll just grab a burger.",
  },
  {
    pizza: 'Capricciosa', mood: 'lenta', face: 'pina', who: 'Nonna Pina', she: true, types: [0, 1, 2, 3, 4, 5],
    need: { 0: 15, 1: 15, 3: 15, 4: 12 }, moves: 27,
    hi: 'Come la faceva mio marito, buonanima.',
    half: 'Vai piano, che la fretta la brucia.', low: 'Fai presto, che ho il gatto da solo.',
    win: 'Uguale a quella di mio marito. Grazie, tesoro.', lose: 'Ai miei tempi era più veloce.',
  },
  {
    pizza: 'Marinara', mood: 'lenta', face: 'luca', who: 'Luca (fuorisede)', types: [0, 2, 7, 4, 3],
    need: { 0: 16, 7: 14, 2: 10 }, moves: 16, flour: 5,
    hi: 'Una marinara, che costa meno.',
    half: 'Il pomodoro in più è gratis, vero?', low: 'Tra poco passa l’ultimo autobus!',
    win: 'Con questa arrivo a fine mese!', lose: 'Mi faccio una pasta in bianco.',
  },
  {
    pizza: 'Napoli', mood: 'americana', face: 'ciro', who: 'Don Ciro', types: [0, 1, 8, 4, 2],
    need: { 0: 14, 1: 12, 8: 14 }, moves: 20, dough: 2, cook: true,
    hi: 'Acciughe. E non fare domande.',
    half: 'Vai avanti. Ti sto guardando.', low: 'Non mi piace aspettare. Lo sai.',
    win: 'Bravo guaglione. Ti faccio sapere.', lose: 'Mi hai deluso. Assai.',
  },
  {
    pizza: 'Parmigiana', mood: 'americana', face: 'rosa', who: 'Zia Rosa', she: true, types: [0, 1, 2, 9, 3],
    need: { 0: 14, 1: 14, 9: 16, 2: 8 }, moves: 15, flour: 6,
    hi: 'Le melanzane fritte, eh. Non grigliate.',
    half: 'Io ci mettevo più basilico. Ma fai tu.', low: 'La stai tirando per le lunghe, eh.',
    win: 'Quasi come la mia. Quasi.', lose: 'Lo sapevo, dovevo farla io.',
  },
  {
    pizza: 'Boscaiola', mood: 'americana', face: 'bruno', who: 'Bruno il fungaiolo', types: [0, 1, 3, 11, 4, 10],
    need: { 1: 12, 3: 13, 11: 12 }, moves: 31, dough: 3, cook: true,
    hi: 'I funghi li ho raccolti io. Trattali bene.',
    half: 'Ecco, adesso sa di sottobosco.', low: 'Fa buio, e io devo tornare nel bosco.',
    win: 'Profuma di bosco!', lose: 'Torno nel bosco, lì non si aspetta.',
  },
  {
    pizza: 'Würstel e patatine', mood: 'jazz', face: 'tommy', who: 'Tommy (8 anni)', types: [0, 1, 13, 14, 2, 4],
    need: { 1: 12, 13: 16, 14: 16 }, moves: 24, flour: 4, dough: 2, make: { fire: 2 },
    hi: 'Con tante tante patatine!!!',
    half: 'Ancora patatine! Ancora! Ancora!', low: 'Mamma, quanto mancaaa?',
    win: 'È LA PIZZA PIÙ BUONA DEL MONDO!', lose: 'Mammaaa, ho fame!',
  },
  {
    pizza: 'Carbonara', mood: 'jazz', face: 'fabrizio', who: 'Fabrizio (romano)', types: [1, 12, 11, 10, 3, 4],
    need: { 1: 12, 12: 16, 11: 16 }, moves: 21, flour: 5, coal: 3,
    hi: 'Senza panna. Guai a te.',
    half: 'Stai a annà bene, continua così.', low: 'Daje, che me sto a addormentà!',
    win: 'Aò, mejo de mi nonna!', lose: 'Me ne vado a Trastevere.',
  },
  {
    pizza: 'Friarielli e provola', mood: 'mare', face: 'peppe', who: 'Peppe', types: [0, 1, 15, 5, 7, 4],
    need: { 1: 12, 15: 15, 5: 8 }, moves: 25, dough: 3, cook: true,
    hi: 'Ho mezz’ora di pausa. Falla bella carica.',
    half: 'Così mi piace: carica, carica!', low: 'Mi stanno già chiamando dal cantiere!',
    win: 'Mo sì che torno a faticare!', lose: 'La pausa è finita, mannaggia.',
  },
  {
    pizza: 'Frutti di mare', mood: 'mare', face: 'marina', who: 'Marina', she: true, types: [0, 16, 7, 2, 8, 4],
    need: { 0: 14, 16: 16, 7: 12, 8: 10 }, moves: 25, flour: 6, dough: 2, make: { pala: 1 },
    hi: 'Fresca di giornata, mi raccomando.',
    half: 'Sento già le onde.', low: 'La marea non aspetta nessuno!',
    win: 'Sa di mare. Meraviglia!', lose: 'Torno a nuoto, faccio prima.',
  },
  {
    pizza: 'Quattro stagioni', mood: 'lenta', face: 'maresciallo', who: 'Il maresciallo', types: [0, 1, 3, 4, 11, 9],
    need: { 0: 14, 1: 14, 3: 12, 4: 12, 11: 12 }, moves: 19, flour: 4, dough: 2, coal: 3,
    hi: 'Mi hanno chiamato per un ananas. Già che ci sono…',
    half: 'Proceda, proceda. Sto prendendo nota.', low: 'Guardi che metto tutto a verbale.',
    win: 'Nulla da verbalizzare. Ottima.', lose: 'Qui scatta la multa.',
  },
  {
    pizza: 'Pizza del Nonno', mood: 'lenta', face: 'gennaro', who: 'Nonno Gennaro', types: [0, 1, 2, 5, 3, 4],
    need: { 0: 18, 1: 18, 2: 12, 5: 12 }, moves: 23, flour: 5, dough: 3, coal: 2, make: { fire: 2 },
    hi: 'Fammi vedere cosa hai imparato.',
    half: 'La mano c’è. Vediamo la testa.', low: 'Calma. Le ultime mosse sono quelle che contano.',
    win: 'Bravo. Mo sì che sei un pizzaiolo.', lose: 'Eh no. Si ricomincia dalla farina.',
  },
  // ---------- secondo giro: nuovi clienti e ingredienti (17-25 in T) ----------
  {
    pizza: 'Bufalina', mood: 'lenta', face: 'carla', who: 'Carla (influencer)', she: true, types: [0, 1, 2, 4, 3, 7],
    need: { 0: 16, 1: 18, 2: 10 }, moves: 19, flour: 4, coal: 2,
    hi: 'Bella da fotografare, mi raccomando!',
    half: 'Fermi tutti: storia per i follower!', low: 'Sono in diretta, non farmi fare brutta figura!',
    win: 'Già 300 like! Sei un mito.', lose: 'Non è instagrammabile. Ciao.',
  },
  {
    pizza: 'Tonno e cipolla', mood: 'mare', face: 'gianni', who: 'Gianni il pescatore', types: [0, 1, 17, 10, 4, 2],
    need: { 0: 14, 17: 16, 10: 14 }, moves: 21, dough: 2, cook: true,
    hi: 'Il tonno lo pesco io, la pizza la fai tu.',
    half: 'Abbocca, abbocca…', low: 'Occhio, che il pesce scappa sempre alla fine!',
    win: 'Questa vale più di una giornata in barca!', lose: 'Torno a mare, va.',
  },
  {
    pizza: 'Ortolana', mood: 'mare', face: 'vale', who: 'Vale', she: true, types: [0, 9, 23, 25, 10, 2],
    need: { 9: 12, 23: 14, 25: 14 }, moves: 18, flour: 5, make: { fire: 2 },
    hi: 'Tutte verdure dell\'orto, niente formaggio!',
    half: 'Che colori! Sembra il mio orto.', low: 'Forza, che le verdure appassiscono!',
    win: 'Fresca e leggera, perfetta.', lose: 'Mi faccio un\'insalata.',
  },
  {
    pizza: 'Crudo e rucola', mood: 'napoletana', face: 'rossi', who: 'Il dottor Rossi', types: [0, 1, 19, 20, 4, 3],
    need: { 1: 14, 19: 16, 20: 14 }, moves: 18, coal: 3,
    hi: 'Il crudo va messo dopo la cottura. Lo dico da medico.',
    half: 'Il paziente reagisce bene alla cura.', low: 'Presto, la stiamo perdendo!',
    win: 'Ottima. Questa la prescrivo.', lose: 'Ho un paziente che mi aspetta.',
  },
  {
    pizza: 'Salsiccia e friarielli', mood: 'napoletana', face: 'tonino', who: 'Tonino', types: [0, 1, 24, 15, 5, 7],
    need: { 1: 14, 24: 16, 15: 16 }, moves: 21, dough: 2, coal: 2, cook: true,
    hi: 'Salsiccia e friarielli, la regina dell\'inverno.',
    half: 'Maronn’, che profumo…', low: 'Uagliò, mo o mai più!',
    win: 'Uagliò, mi hai fatto commuovere.', lose: 'Me la faccio a casa da mia madre.',
  },
  {
    pizza: 'Carciofi', mood: 'lenta', face: 'angela', who: 'Suor Angela', she: true, types: [0, 1, 18, 4, 8, 3],
    need: { 0: 14, 18: 18, 4: 12 }, moves: 20, flour: 6, make: { pala: 1 },
    hi: 'Con pazienza, figliolo. Con pazienza.',
    half: 'La pazienza dà sempre i suoi frutti.', low: 'Un’Ave Maria e ce la fai.',
    win: 'Che il Signore ti benedica il forno.', lose: 'Pregherò per te.',
  },
  {
    pizza: 'Pistacchio e mortadella', mood: 'lenta', face: 'matteo', who: 'Matteo (da Milano)', types: [1, 21, 22, 2, 3, 4],
    need: { 1: 16, 22: 16, 21: 14 }, moves: 18, coal: 3, dough: 2,
    hi: 'A Milano la fanno gourmet, vediamo qui.',
    half: 'Interessante. Mi sto ricredendo.', low: 'Ho la call tra tre minuti, stringiamo?',
    win: 'Ok, lo ammetto: meglio che a Milano.', lose: 'Ho la call alle tre, devo andare.',
  },
  {
    pizza: 'Calzone', m: true, mood: 'jazz', face: 'toto', who: 'Zio Totò', types: [0, 1, 19, 3, 12, 4],
    need: { 0: 16, 1: 16, 19: 14, 3: 12 }, moves: 21, dough: 3, cook: true,
    hi: 'Chiuso bene, che dentro deve restare tutto!',
    half: 'Ancora, ancora! Dentro ci sta tutto.', low: 'Ora chiudilo bene, mi raccomando!',
    win: 'Ripieno come quello di mamma.', lose: 'Era aperto. Un calzone aperto!',
  },
  {
    pizza: 'Paesana', mood: 'jazz', face: 'ettore', who: 'Ettore il camionista', types: [0, 1, 25, 24, 10, 13],
    need: { 0: 14, 25: 16, 24: 16, 10: 10 }, moves: 17, flour: 4, coal: 3,
    hi: 'Ho tre ore di guida. Riempimi bene.',
    half: 'Ecco, questo sì che è un pieno.', low: 'Sono in doppia fila, sbrigati!',
    win: 'Questa mi porta fino a Bologna.', lose: 'Mi fermo all\'autogrill.',
  },
  {
    pizza: 'Prosciutto e funghi', mood: 'piccante', face: 'anna', who: 'Anna (sposina)', she: true, types: [0, 1, 19, 3, 4, 2],
    need: { 1: 16, 19: 16, 3: 16 }, moves: 20, flour: 5, make: { fire: 3 },
    hi: 'La prima pizza da sposati, deve essere perfetta!',
    half: 'Mio marito sta già piangendo. Di gioia!', low: 'Il fotografo aspetta solo noi!',
    win: 'La metto nell\'album di nozze!', lose: 'Primo litigio di coppia. Colpa tua.',
  },
  {
    pizza: 'Calabrese', mood: 'piccante', face: 'rocco', who: 'Rocco', types: [0, 1, 24, 5, 25, 10],
    need: { 0: 16, 24: 14, 5: 18 }, moves: 17, coal: 4,
    hi: 'Da noi il peperoncino è una religione.',
    half: 'Comincia a pizzicare. Bene.', low: 'Non mi diventare tiepido adesso.',
    win: 'Finalmente qualcuno che sa cos\'è il piccante!', lose: 'Troppo poco piccante. E troppo lenta.',
  },
  {
    pizza: 'Primavera', mood: 'mare', face: 'lucia', who: 'Lucia la fiorista', she: true, types: [0, 1, 20, 23, 9, 25],
    need: { 1: 14, 20: 14, 23: 14, 25: 12 }, moves: 18, dough: 3, flour: 4, cook: true,
    hi: 'Colorata come un mazzo di fiori!',
    half: 'Sta sbocciando!', low: 'Presto, prima che appassisca!',
    win: 'Sembra un giardino. Che meraviglia.', lose: 'Appassita prima di arrivare.',
  },
  {
    pizza: 'Mare e monti', mood: 'mare', face: 'capitano', who: 'Il capitano', types: [0, 16, 3, 8, 17, 7],
    need: { 16: 16, 3: 14, 17: 14 }, moves: 16, coal: 3, make: { pala: 1 },
    hi: 'Mezza mare e mezza monti, come la mia vita.',
    half: 'Terra in vista!', low: 'Tutti ai remi, ci siamo quasi!',
    win: 'Ciurma, questa è da festa!', lose: 'Leviamo l\'ancora. Senza pizza.',
  },
  {
    pizza: 'Pizza della festa', mood: 'americana', face: 'maestro', who: 'Il maestro della banda', types: [0, 1, 22, 21, 24, 4],
    need: { 0: 16, 1: 16, 22: 12, 24: 12 }, moves: 19, dough: 3, coal: 3, flour: 4, cook: true,
    hi: 'Stasera suoniamo in piazza: pizza per tutta la banda!',
    half: 'Bene così! E ora, crescendo…', low: 'Ultime battute: tutti insieme!',
    win: 'Un applauso al pizzaiolo! Pum pum!', lose: 'La banda suona a stomaco vuoto.',
  },
  {
    pizza: 'Pizza dello Chef', mood: 'americana', face: 'chef', who: 'Lo Chef stellato', types: [0, 1, 19, 20, 21, 18],
    need: { 0: 18, 1: 18, 19: 14, 20: 12, 18: 12 }, moves: 15, dough: 3, coal: 3, flour: 5, make: { fire: 2 },
    hi: 'Ho tre stelle. Vediamo se tu ne meriti una.',
    half: 'Mmh. Non male, per uno sconosciuto.', low: 'È qui che si riconosce uno chef.',
    win: 'Chapeau. Ti offro un posto nella mia cucina.', lose: 'Non è ancora il tuo momento.',
  },
];

// Attrezzi del pizzaiolo: si pagano in gettoni (uno per ogni stella nuova) e non consumano mosse.
export const TOOLS = {
  knife: { icon: 'knife', n: 'Coltello', cost: 1, tip: 'Tocca un ingrediente per toglierlo.' },
  fork: { icon: 'fork', n: 'Forchetta', cost: 2, tip: 'Tocca una riga per infilzarla tutta.' },
};
// Legna nel forno: 5 mosse in più quando il cliente sta per andarsene.
export const LOGS = { icon: 'logs', cost: 3, moves: 5 };

// Ora di punta: niente ordine, solo punti finché dura il tempo.
export const RUSH_SECONDS = 60;
export const RUSH = {
  pizza: 'Ora di punta', mood: 'piccante', face: 'timer', who: 'tutti', types: [0, 1, 2, 3, 4, 5], need: {}, moves: 1, rush: true,
  hi: 'Più file fai, più punti prendi.',
};

export const NONNO = [
  "Mamma mia! L'ananas sulla pizza?!",
  'Ma che state facendo?!',
  'Napoli piange…',
  'Io chiamo i carabinieri!',
  'Non è pizza, è frutta!',
];

// Il gioco online: va in fondo ai messaggi condivisi, così chi li riceve può provarlo.
export const LINK = 'https://pizzaiolo-pazzo.expo.app';

export const PRAISE = ['Che maestria!', 'Mamma che combo!', 'Sei un artista!', 'Spettacolo!', 'Da manuale!'];

// Dopo l'ultimo ordine si ricomincia, con richieste più grandi e un ostacolo in più per tipo.
export function levelFor(i) {
  const base = LEVELS[i % LEVELS.length];
  const round = Math.floor(i / LEVELS.length);
  if (!round) return base;
  const need = {};
  for (const k in base.need) need[k] = Math.round(base.need[k] * (1 + round * 0.25));
  return {
    ...base, need, moves: base.moves + round * 2,
    flour: Math.min(12, (base.flour || 0) + round), dough: Math.min(10, (base.dough || 0) + round),
    coal: base.coal ? Math.min(8, base.coal + round) : 0,
  };
}
