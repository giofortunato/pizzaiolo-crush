# 🍕 Pizzaiolo Pazzo

Un match-3 in cui gli ingredienti che allinei finiscono sulla pizza del cliente.
È fatto con Expo SDK 58 (React Native 0.88).

## Avvio

```bash
npm install
npx expo start
```

Poi inquadra il QR code con **Expo Go** (iOS o Android). Puoi anche premere `w` per aprirlo nel browser.

## Versione web

Online su **https://pizzaiolo-pazzo.expo.app** (EAS Hosting). Per aggiornarla:

```bash
npx expo export --platform web
npx eas-cli@latest deploy          # la carica a un indirizzo di prova: apri quello e controlla
npx eas-cli@latest deploy:alias --prod --id <codice nell'indirizzo di prova, dopo "--">
```

Lo stesso ultimo comando, col codice di una versione precedente, la rimette online.

## Provarlo sul telefono senza il Mac acceso

Il progetto usa EAS Update (`@giofortunato/pizzaiolo-crush` su expo.dev).

> Il gioco si chiamava **Pizzaiolo Crush**: nome cambiato per evitare confusione con Candy Crush.
> Restano col vecchio nome lo `slug` in `app.json` (collegato al progetto su expo.dev), il repository
> e le chiavi di salvataggio (cambiarle farebbe perdere i progressi).

```bash
npx eas-cli@latest update --channel preview --environment preview --message "cosa è cambiato"
```

Poi apri **Expo Go** con lo stesso account: il progetto compare nell'elenco, con l'ultimo aggiornamento del ramo `preview`.

Chi prova l'app da TestFlight o da Google Play riceve gli aggiornamenti del ramo `production` (stesso comando, con
`--channel production --environment production`), finché non cambia la parte nativa.

## Musica

Sulla schermata iniziale, negli Ordini e nella pizzeria da rimettere a nuovo suona la musica del menu; in partita parte quella della pizza
quando inforni e si ferma a pizza finita. È accesa di serie. Effetti, musica e vibrazione si spengono ognuno per conto
suo, dalle impostazioni della schermata Ordini o dalla pausa; l'altoparlante in partita zittisce tutto e poi riaccende
quello che era acceso.

Sul telefono i brani sono dentro l'app. Sul web quello del menu si scarica quando compare la schermata iniziale, gli
altri quando si apre un ordine che li usa. Ogni pizza ha un "umore" (`mood` in `src/data.js`), che sceglie il brano:

Gli umori vanno a blocchi di ordini vicini, così la musica non cambia a ogni pizza:

- **napoletana**: Margherita, Funghi e olive, Diavola (1-3) · Crudo e rucola, Salsiccia e friarielli (19-20)
- **hawaiana**: Hawaiana (4)
- **lenta**: Capricciosa, Marinara (5-6) · Quattro stagioni, Pizza del Nonno, Bufalina (14-16) · Carciofi, Pistacchio e mortadella (21-22)
- **americana** (tarantella): Napoli, Parmigiana, Boscaiola (7-9) · Pizza della festa, Pizza dello Chef (29-30)
- **jazz** (jazz da cucina): Würstel e patatine, Carbonara (10-11) · Calzone, Paesana (23-24)
- **mare**: Friarielli e provola, Frutti di mare (12-13) · Tonno e cipolla, Ortolana (17-18) · Primavera, Mare e monti (27-28)
- **piccante**: Prosciutto e funghi, Calabrese (25-26), Ora di punta

In `src/music.js` si collega un brano a ogni umore; quelli senza brano usano `napoletana`.

Due brani sono di **Sascha Ende** ([ende.app](https://ende.app)), licenza
[CC BY 4.0](https://ende.app/standard-license): uso gratuito anche commerciale, con obbligo di citare
l'autore (fatto qui e in fondo alla schermata Ordini). Per le condizioni del sito: non dichiararli propri, non
registrarli in sistemi di riconoscimento audio (Content ID).

Sette brani vengono da **Pixabay**, con la [Pixabay Content License](https://pixabay.com/service/license-summary/):
uso gratuito anche commerciale, attribuzione non obbligatoria (la diamo comunque); non si possono
ridistribuire da soli, fuori dal gioco. Tutti tranne quelli del menu, del jazz e dei mini giochi sono **senza Content ID**: con questi tre,
chi pubblica un video del gioco su YouTube può ricevere un avviso, che si risolve mostrando la licenza.

| Umore | Brano | Fonte | File |
|---|---|---|---|
| napoletana | [Italy - Espresso in the Piazza](https://ende.app/en/song/13956-italy-espresso-in-the-piazza) | Sascha Ende, CC BY 4.0 | `napoletana.m4a` |
| piccante | [Italy - Kitchen Tarantella](https://ende.app/en/song/13958-italy-kitchen-tarantella) | Sascha Ende, CC BY 4.0 | `piccante.m4a` |
| hawaiana (solo Hawaiana) | [Atlas • Hawaii](https://pixabay.com/music/island-atlas-hawaii-559410/) | Vadim_Makes_Sound, Pixabay | `hawaiana.m4a` |
| americana | [Italian Tarantella](https://pixabay.com/music/world-italian-tarantella-571958/) | Art_Roseman, Pixabay | `americana.m4a` |
| lenta | [Notte Stellata - Italian Accordion Music](https://pixabay.com/music/folk-notte-stellata-italian-accordion-music-345499/) | BFCMUSIC, Pixabay | `lenta.m4a` |
| mare | [Atlas • Italy](https://pixabay.com/music/orchestral-atlas-italy-555394/) | Vadim_Makes_Sound, Pixabay | `mare.m4a` |
| jazz | [Funny Jazz Cooking Show](https://pixabay.com/music/cartoons-funny-jazz-cooking-show-562047/) | Art_Roseman, Pixabay (con Content ID) | `jazz.m4a` |
| mini (mini giochi, ora spenti) | [Chase Me](https://pixabay.com/music/cartoons-chase-me-366064/) | geoffharvey, Pixabay (con Content ID) | `mini.m4a` |
| menu (schermata iniziale e Ordini) | [Italian Pizza](https://pixabay.com/music/cartoons-italian-pizza-562041/) | Art_Roseman, Pixabay (con Content ID) | `menu.m4a` |

I file sono in `assets/sounds/music/`, compressi con `afconvert -f m4af -d aac -b 96000 brano.mp3 assets/sounds/music/<umore>.m4a`

## Grafica

Tutte le immagini in `assets/art` nascono dal codice, senza materiale di altri: i disegni piatti sono in
`scripts/art/drawings` (SVG, griglia 100×100) e uno script ci aggiunge luce, ombre e contorno; mattoni, marmo, legno,
riggiole, forno, fiamme e pizza sono disegnati in `scripts/art/lib`. Lì, in `room.js`, c'è anche la pizzeria di Nonno Gennaro:
ogni pezzo due volte, malridotto e nuovo.

```bash
npm run art              # rifà tutte le immagini (circa 15 secondi) e l'elenco src/art.js
npm run art -- basil     # solo quelle che hanno "basil" nel nome, per provare
npm run art -- web       # nessuna: rifà soltanto i file per il browser
```

Il browser non scarica le immagini una per una: sono più di cento e il server del sito, dopo un centinaio di richieste
ravvicinate, comincia a rifiutarle (errore 429). Lo script le unisce perciò in pochi file (`public/art`), nell'ordine in cui
servono; un test controlla che siano le stesse dell'app.

Serve Google Chrome installato: lo script lo apre senza finestra e lo usa per disegnare.

Per un nuovo ingrediente: metti `nome.svg` in `scripts/art/drawings`, aggiungi il nome in fondo a `INGREDIENTS` in
`src/icons.js` e nei dati in `src/data.js`, poi lancia `npm run art`.

## Struttura

| File | Cosa fa |
|---|---|
| `App.js` | Avvio, passaggio Ordini ↔ partita, schermata di gioco e finestre (inizio, ripresa, vittoria, sconfitta) |
| `src/Title.js` | Schermata iniziale: gioca o continua, pizza del giorno |
| `src/Map.js` | Schermata Ordini (la "mappa"): ordini con stelle e record, pizzeria, pizza del giorno, ora di punta, gettoni, impostazioni, statistiche |
| `src/Settings.js` | Interruttori di effetti, musica e vibrazione (schermata Ordini e pausa) |
| `src/Book.js` | Ricettario: pizze servite (disegnate, con stelle e record) e traguardi |
| `src/Place.js` | Schermata "La pizzeria": le stelle pagano i lavori, uno dopo l'altro; Nonno Gennaro li chiede e li commenta |
| `src/Room.js` | La stanza, pezzo per pezzo (vecchio e nuovo), con forno acceso e clienti ai tavoli; stelle, polvere e coriandoli di un lavoro |
| `src/works.js` | I lavori: quante stelle costano e cosa dice Nonno Gennaro. **Qui se ne aggiungono altri** (disegni in `scripts/art/lib/room.js`, posti in `src/Room.js`) |
| `src/Face.js` | Il ritratto di chi parla e le piccole animazioni condivise (balzo, comparsa, battito di ciglia) |
| `src/minigames.js` | Regole dei mini giochi: giri, punteggio, stelle, quando parte il bonus |
| `src/MiniGame.js` | Schermata dei mini giochi, forno e comanda, giro veloce del campanello |
| `src/MiniPlays.js` | Prendi al volo e fai girare la pizza |
| `src/spots.js` | Dove vanno gli ingredienti sulla pizza disegnata (partita e ricettario) |
| `src/engine.js` | Il gioco in movimento: stato della partita, modalità, attrezzi, animazioni, salvataggio |
| `src/rules.js` | Regole pure, senza React: file, mosse valide, tessere speciali, ostacoli, gravità |
| `src/progress.js` | Progressi (stelle, record, gettoni, lavori in pizzeria, statistiche, serie giornaliera) e controllo dei salvataggi |
| `src/sound.js`, `src/haptic.js`, `src/motion.js` | Effetti e musica, vibrazione, "riduci movimento" |
| `modules/suoni` | Gli effetti sonori su Android, in codice nativo (`SoundPool`). Dove manca (Expo Go, app installate prima della versione che lo contiene) suonano i lettori di `expo-audio` |
| `src/save.js` | Lettura e scrittura su `AsyncStorage` |
| `src/layout.js`, `src/sheet.js`, `src/Text.js` | Misure per telefoni piccoli, grandi e tablet, con tutto più grande sull'iPad; testo che segue la dimensione scelta sul telefono, con un massimo |
| `src/words.js` | Plurali e accordi dei testi ("un'Ortolana", "un Calzone") |
| `src/Board.js` | Tagliere con la griglia animata (`Animated` + `PanResponder`), vampate, scoppi, briciole e punteggi |
| `src/Pizza.js` | La pizza che si compone durante la partita, cruda sul banco e cotta quando è servita |
| `src/Scene.js` | La pizzeria attorno al gioco: muro di mattoni, banco di marmo, riggiole, reggicomande e comande di carta |
| `src/Hearth.js` | Il forno a legna acceso della schermata iniziale: fiamme e faville |
| `src/Window.js` | Pezzi delle finestre: testata di riggiole, insegna, piatto, raggi e vapore |
| `src/Btn.js` | Pulsanti in stile insegna smaltata |
| `src/theme.js` | Colori, sfumature e caratteri |
| `src/icons.js` | Icone del gioco (`Icon`): niente emoji. Ingredienti e oggetti sono immagini, le sagome dei pulsanti SVG |
| `src/art.js`, `src/art.web.js` | Elenco delle immagini in `assets/art` e dei file per il browser in `public/art`: **li scrive `npm run art`**, non si modificano a mano |
| `src/Sprite.js`, `src/preload.js` | Mostrare un'immagine; sul web, scaricarle prima che servano (`*.web.js` è la versione per il browser) |
| `src/avatars.js` | Ritratti disegnati dei clienti (`face` in `src/data.js`) e le loro espressioni |
| `src/data.js` | Ingredienti, livelli e frasi dei clienti: **qui si aggiungono nuovi ordini** |
| `test/` | Test di regole, progressi, motore (`engine.js` gira senza telefono, con tempo accelerato) e immagini per il browser |
| `scripts/sim.mjs` | Simulatore: gioca ogni ordine centinaia di volte per tarare la difficoltà |
| `scripts/make-sounds.py` | Genera gli effetti sonori (sintetizzati) |
| `scripts/make-art.mjs`, `scripts/art/` | Genera le immagini del gioco (vedi *Grafica*) |
| `src/music.js` | Brani di sottofondo per umore e crediti |

## Regole

- Allinea 3 o più ingredienti uguali.
- **4 in fila → Forno**: l'ingrediente prende una fiamma; quando finisce in una fila brucia tutta la sua riga e tutta la sua colonna.
- **4 a quadrato (2×2) → Bomba**: scambiala con un vicino qualsiasi e scoppia tutto attorno (21 caselle).
- **5 in fila, a L o a T → Pala**: scambiala con un ingrediente per prenderli tutti.
- **Due speciali insieme**: Forno + Forno scattano tutti e due; Bomba + Bomba fanno uno scoppio più grande (37 caselle);
  Bomba + Forno bruciano tre righe e tre colonne; Pala + Forno e Pala + Bomba trasformano in Forni o in Bombe tutti gli
  ingredienti di un tipo (con la Bomba quello che serve di più all'ordine); Pala + Pala svuota la griglia.
- Completi l'ordine prima di finire le mosse e le mosse avanzate diventano punti bonus e stelle (da 1 a 3):
  3 stelle se avanzi almeno il 45% delle mosse di partenza, 2 dal 15%. Nel gran finale ogni mossa avanzata accende un
  Forno o prepara una Bomba: è solo spettacolo (il risultato è già salvato) e si salta con un tocco.
- **Il cliente reagisce**: esulta quando un colpo toglie almeno 14 pezzi o parte una reazione a catena (la prima volta con la
  sua frase, `wow` in `src/data.js`), si spazientisce dopo 3 mosse di fila che non gli servono, si preoccupa se restano 3 mosse
  o se il carbone si allarga. Le espressioni stanno in `src/avatars.js`.
- Una mossa fatta mentre i pezzi cadono non va persa: parte appena la scacchiera è ferma.
- Se stai fermo 5 secondi due tessere ondeggiano: è una mossa che serve all'ordine, non una qualsiasi.
- **Ingredienti bloccati**, col lucchetto (dal 6° ordine): non si spostano, ma se finiscono in una fila vengono via come gli altri.
- **Impasto crudo** (dal 7° ordine): non si sposta e non fa fila. Servono due file lì accanto (o due colpi di Forno o di Bomba) per cuocerlo.
- **Carbone** (dall'11° ordine): non si sposta e non fa fila; una fila lì accanto (o un colpo di Forno o di Bomba) lo toglie.
  Se per 3 mosse non ne togli nessuno, brucia un ingrediente vicino e si allarga.
- **Caffè** (dal 16° ordine): è un obiettivo in più. Parte dalla prima riga, non fa fila e niente lo toglie: va fatto scendere fino
  all'ultima, da dove va al cliente (100 punti). Scende quando togli quello che ha sotto, oppure trascinandolo giù di una casella:
  costa una mossa, ma così non resta mai incastrato.
- **Gatto** (dal 20° ordine): dorme in fondo al tagliere, su quattro caselle, e niente lo sposta. Ogni fila lì accanto (o colpo di
  Forno, di Bomba o di Forchetta) lo disturba: alla seconda apre un occhio, alla terza se ne va e lascia libero il posto.
- **Obiettivi in più**: alcuni clienti vogliono anche che **cuoci tutto l'impasto** (Napoli, Boscaiola, Friarielli),
  vedere **Forni, Bombe o Pale** (per esempio Würstel e patatine, Frutti di mare, Pizza del Nonno) o il **caffè**. Si leggono sulla comanda.
- **Gettoni**: uno per ogni stella nuova, uno per ogni record battuto rigiocando un ordine o nell'Ora di punta,
  due per la pizza del giorno (più tre ogni 7 giorni di fila). Si spendono in attrezzi che non consumano mosse e non
  fanno allargare il carbone:
  Coltello (1) toglie un ingrediente, Forchetta (2) una riga, Legna (3) dà 5 mosse quando il cliente sta per andarsene.
- **La pizzeria di Nonno Gennaro** (dal primo ordine servito): le stelle degli ordini pagano 12 lavori in ordine fisso, dalle pulizie
  all'insegna, 58 stelle in tutto (`WORKS` in `src/works.js`). Spenderle non le toglie dagli ordini: si conta solo quante ne sono già
  servite. Ci si va dalla schermata Ordini, dove la comanda diventa dorata quando le stelle bastano, o dalla finestra di vittoria.
  Giocando con attenzione si finisce verso l'ordine 22.
- **Ricettario** (dalla schermata Ordini): le pizze servite, con cliente, stelle e record. **Traguardi** (15, in `TROPHIES` di
  `src/progress.js`): ognuno dà gettoni una volta sola, e si vedono a fine partita quando li raggiungi.
- **Cliente paziente**: dopo 3 sconfitte di fila sullo stesso ordine regala 3 mosse, dopo 6 ne regala 5. Come quelle della
  Legna non contano per stelle e bonus, e servito l'ordine si riparte da zero (`PATIENCE` in `src/progress.js`).
- **Pizza del giorno**: stesso ordine, stessa scacchiera e stessa fortuna per tutti: in ogni colonna cadono gli stessi
  ingredienti nello stesso ordine, anche se chiudi il gioco e riprendi. Servirla ogni giorno allunga la serie.
- **Ora di punta** (dopo 3 ordini): 60 secondi, niente ordine, solo punti.
- **Campanello** (dopo il 5° ordine): ogni tanto un ingrediente ha un bollino rosso "+2". Mettendolo in fila dà subito
  2 mosse in più (non contano per stelle e bonus, come quelle della Legna). Se è proprio lui a chiudere l'ordine, vale
  100 punti. Al massimo 2 campanelli per ordine (il conto resta salvato con la partita), mai nell'Ora di punta.
- **Mini giochi** (spenti): *Sforna al punto giusto*, *Ricorda la comanda*, *Prendi al volo*, *Fai girare la pizza*.
  Il codice c'è ancora (regole in `src/minigames.js`, schermate in `src/MiniGame.js` e `src/MiniPlays.js`);
  con `MINI_ON = true` in `src/minigames.js` tornano il bonus ogni 5 ordini nuovi e il giro veloce del campanello.
- Dalla schermata Ordini puoi rifare un ordine già servito per migliorare stelle e record.
- La partita si salva dopo ogni mossa: se chiudi l'app a metà ordine, riparti da lì.

## Test e difficoltà

```bash
npm test          # regole, progressi e motore (node:test, nessuna dipendenza in più)
npm run sim       # percentuale di vittorie per ordine, giocando a caso e giocando con attenzione (circa un minuto)
```

Quando aggiungi o modifichi un ordine in `src/data.js`, lancia `npm run sim` e regola `need` e `moves`
finché la percentuale "a caso" scende piano piano da un ordine al successivo.
Il simulatore conta anche il bollino "+2" dal 6° ordine, non le mosse regalate dal cliente paziente. Curva di riferimento "a caso": da ~99% (ordine 1)
a ~55% (12), ~35% (16-22), ~25% (23-28) e ~10% per la Pizza dello Chef, che chiude il primo giro; "con attenzione" sempre sopra l'80%.
Il primo ordine con una novità (16, 20) è un po' più facile di quello prima: c'è già una cosa da imparare.

## Prossimi passi possibili

- Un secondo locale da rimettere a nuovo: finita la pizzeria, le stelle in più non servono
- Classifica della pizza del giorno per città (serve un backend)
- Macchie di sugo sul tagliere, che si puliscono con una fila lì sopra
- Altri obiettivi (cliente allergico, punteggio minimo)
