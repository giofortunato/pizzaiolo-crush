// I lavori per rimettere a nuovo la pizzeria di Nonno Gennaro, nell'ordine in cui si fanno. Si pagano con le stelle degli ordini.
//   cost: stelle · name: con l'articolo ("Hai le stelle per il forno") · go: il pulsante
//   ask: cosa dice Nonno Gennaro prima, done: appena fatto (dove stanno nella stanza lo dice Room.js)
// Costano 58 stelle in tutto: servendo i 30 ordini se ne prendono da 49 (chi gioca distratto) a 77 (chi sta attento), massimo 90.
export const WORKS = [
  {
    id: 'clean', cost: 1, name: 'le pulizie', go: 'Fai le pulizie',
    ask: 'Questa era la mia pizzeria. Con le tue stelle la rimettiamo a nuovo. Prima, però, si pulisce.',
    done: 'Ecco. Adesso almeno si cammina.',
  },
  {
    id: 'lights', cost: 2, name: 'le luci', go: 'Accendi le luci',
    ask: 'Qui non si vede niente. Due lampade nuove e si ragiona.',
    done: 'Oh! Era dal ’98 che non la vedevo così chiara.',
  },
  {
    id: 'oven', cost: 3, name: 'il forno', go: 'Riaccendi il forno',
    ask: 'Senza forno non è una pizzeria, è una stanza. Riaccendiamolo.',
    done: 'Senti che profumo di legna. Mo sì che si lavora.',
  },
  {
    id: 'tables', cost: 4, name: 'i tavoli', go: 'Apparecchia i tavoli',
    ask: 'I clienti li facciamo mangiare in piedi? Servono i tavoli, e le tovaglie a quadri.',
    done: 'Guarda chi si rivede! Accomodatevi, accomodatevi.',
  },
  {
    id: 'wall', cost: 5, name: 'il muro', go: 'Rifai il muro',
    ask: 'L’intonaco casca nei piatti. Sotto ci sono i mattoni buoni: tiriamoli fuori.',
    done: 'Mattoni vivi. Come quando la pizzeria era di mio padre.',
  },
  {
    id: 'counter', cost: 5, name: 'il banco', go: 'Rifai il banco',
    ask: 'L’impasto vuole il marmo, non quattro assi. E davanti le riggiole, come a casa mia.',
    done: 'Marmo e riggiole. Qui la pizza viene bene da sola. Quasi.',
  },
  {
    id: 'window', cost: 5, name: 'la finestra', go: 'Apri la finestra',
    ask: 'Dietro quelle assi c’è il Vesuvio, e noi stiamo a guardare i chiodi.',
    done: 'Eccolo lì. Buongiorno, Vesuvio.',
  },
  {
    id: 'floor', cost: 6, name: 'il pavimento', go: 'Posa il pavimento',
    ask: 'Nonna Pina ci è già inciampata due volte. Il pavimento si rifà.',
    done: 'Bello lucido. Il primo che ci fa cadere il pomodoro, lava.',
  },
  {
    id: 'shelf', cost: 6, name: 'lo scaffale', go: 'Riempi lo scaffale',
    ask: 'Pomodori, olio, farina: in una pizzeria la dispensa si deve vedere.',
    done: 'Olio in alto, farina in basso. E nessuno tocchi l’ordine.',
  },
  {
    id: 'slate', cost: 6, name: 'la lavagna', go: 'Appendi la lavagna',
    ask: 'La pizza del giorno va scritta col gesso, ogni mattina. Ci vuole una lavagna.',
    done: 'Così chi entra sa già cosa si mangia oggi.',
  },
  {
    id: 'photos', cost: 7, name: 'le foto', go: 'Appendi le foto',
    ask: 'Chi mangia da noi è di famiglia. E la famiglia si appende al muro.',
    done: 'Guarda che belle facce. Affamate, ma belle.',
  },
  {
    id: 'sign', cost: 8, name: 'l’insegna', go: 'Accendi l’insegna',
    ask: 'Manca solo l’insegna. Quella vecchia ha perso più lettere che io capelli.',
    done: 'Scusate, mi è entrata la farina negli occhi. È bellissima.',
  },
];

// Cosa dice quando non c'è più niente da fare.
export const ALL_DONE = 'È tornata come una volta. Anzi, meglio. Adesso tienimela sempre piena!';

// "per il forno", "per l’insegna"; e a inizio frase "Il forno".
export const capital = (s) => s[0].toUpperCase() + s.slice(1);
