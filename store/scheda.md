# Pizzaiolo Pazzo: schede degli store

Testi da copiare in App Store Connect e Google Play Console. I limiti di caratteri sono quelli degli store.

## Dati fissi

| Campo | Valore |
|---|---|
| Nome (max 30) | Pizzaiolo Pazzo |
| Nome sull'App Store in italiano | Pizzaiolo Pazzo: Match 3 (senza aggiunta il nome è già preso da un'altra app) |
| ID app (iOS e Android) | `com.giofortunato.pizzaiolopazzo` |
| Categoria | Giochi › Rompicapo (secondaria: Casual) |
| Prezzo | Gratis, senza pubblicità e senza acquisti in-app |
| Lingua principale | Italiano |
| Privacy policy | https://pizzaiolo-pazzo.expo.app/privacy.html |
| Sito di supporto | https://pizzaiolo-pazzo.expo.app/privacy.html (in fondo ci sono i contatti) |
| Email di contatto (scheda del gioco) | pizzaiolo.pazzo@icloud.com |
| Email pubblica del profilo sviluppatore Google | giofortunato.app@icloud.com (vale per tutte le app) |
| Copyright | © 2026 Giovanni Fortunato |

## App Store (iPhone e iPad)

**Sottotitolo** (max 30): `Rimetti a nuovo la pizzeria`

**Testo promozionale** (max 170, si cambia senza nuova versione):
> Ogni giorno una pizza nuova, uguale per tutti. Servila per tenere viva la serie e guadagnare gettoni!

**Parole chiave** (max 100, separate da virgola, senza spazi):
`pizza,pizzeria,match 3,tris,rompicapo,puzzle,cucina,ingredienti,napoli,forno,ordini,combinazioni`

**Descrizione** (max 4000):

> Il forno è caldo e la sala è piena: tocca a te!
>
> Pizzaiolo Pazzo è un rompicapo "metti tre in fila" ambientato in pizzeria. Scambia gli ingredienti sul tagliere, allineane tre uguali e mettili sulla pizza prima di finire le mosse. Ogni cliente vuole la sua: Marco una Margherita semplice semplice, Zia Rosa una Parmigiana con le melanzane fritte, lo Chef stellato la pizza più difficile di tutte.
>
> COME SI GIOCA
> • Allinea 3 ingredienti uguali per metterli sulla pizza.
> • 4 in fila accendono il Forno, che brucia riga e colonna.
> • 4 a quadrato preparano la Bomba, che fa scoppiare tutto quello che ha attorno.
> • 5 in fila, o a L e a T, preparano la Pala, che prende tutti gli ingredienti di un tipo.
> • Scambia due speciali tra loro per un effetto ancora più grande.
>
> CLIENTI CHE SI FANNO SENTIRE
> Trenta personaggi con le loro facce e le loro battute: esultano per un colpo grosso, si preoccupano quando le mosse stanno per finire e, se li fai aspettare, si spazientiscono.
>
> 30 ORDINI, E POI SI RICOMINCIA PIÙ DIFFICILE
> Ingredienti sotto chiave, impasto da cuocere, carbone che si allarga se non lo togli: ogni ordine ha la sua sfida. Fino a 3 stelle per pizza, e un nuovo giro più difficile quando li hai serviti tutti.
>
> OCCHIO AL GATTO
> Dorme sul tagliere, occupa quattro caselle e non si sposta per nessuno. Fai tre file lì accanto: apre un occhio, salta giù e ti lascia il posto. E se il cliente vuole anche un caffè, portalo fino in fondo al tagliere prima di finire le mosse.
>
> RIMETTI A NUOVO LA PIZZERIA
> Nonno Gennaro ti affida il suo vecchio locale. Con le stelle degli ordini riaccendi il forno, apparecchi i tavoli, rifai il banco di marmo, fino all'insegna: dodici lavori, e a ogni lavoro la sala cambia davanti ai tuoi occhi.
>
> OGNI GIORNO
> • Pizza del giorno: uguale per tutti, vale gettoni e allunga la serie.
> • Ora di punta: 60 secondi per fare più punti che puoi.
> • 15 traguardi da raggiungere e un ricettario da completare.
>
> GETTONI E ATTREZZI
> Le stelle nuove valgono gettoni. Spendili per il Coltello, la Forchetta o un po' di legna per avere 5 mosse in più.
>
> SENZA PENSIERI
> Niente pubblicità, niente acquisti, niente account. Si gioca anche offline e i progressi restano sul tuo dispositivo.

**Novità della versione 1.0:** `Prima versione: buon appetito!`

## Google Play

**Descrizione breve** (max 80): `Rompicapo match-3 in pizzeria: allinea gli ingredienti e servi ogni cliente.`

**Descrizione completa** (max 4000): la stessa dell'App Store.

## Questionari

Il gioco non raccoglie nulla di suo: salvataggi e impostazioni restano sul dispositivo. Gli aggiornamenti passano però da Expo, che conserva un codice casuale per ogni installazione e gli errori di avvio. Per Apple e Google questi sono dati raccolti. Le risposte seguono la [guida di Expo](https://docs.expo.dev/eas-update/store-privacy-declarations/), letta il 26 dicembre 2026.

**Privacy di App Store ("etichetta nutrizionale"):** "Sì, raccogliamo dati da questa app".
- Identificativi › **ID dispositivo**: funzionalità dell'app, analisi.
- Diagnosi › **Dati sull'arresto anomalo**: funzionalità dell'app.
- Per tutti e due: non collegati all'identità dell'utente, non usati per il tracciamento.

**Google Play, sicurezza dei dati:**
- L'app raccoglie o condivide dati utente? **Sì.** Raccolti, non condivisi.
- Dati crittografati in transito? **Sì.**
- **ID dispositivo o altri ID**: obbligatori; funzionalità dell'app, analisi.
- Informazioni e prestazioni dell'app › **Log degli arresti anomali**: obbligatori; analisi.
- Nessuno dei due è trattato in modo temporaneo.

**Classificazione per età:**
- Apple: nessuna violenza, nessun contenuto per adulti, niente gioco d'azzardo né contatti con sconosciuti → **4+**.
- Google (questionario IARC), categoria "Gioco": tutte le risposte "No" → **PEGI 3**.
- Pubblicità: **No**. Acquisti in-app: **No**.
- Pubblico di destinazione su Google Play: scegliere **13 anni in su** evita il programma "Famiglie" e i suoi requisiti aggiuntivi. Il gioco resta comunque adatto a tutti.

**Esportazione e crittografia (Apple):** l'app non usa crittografia propria. È già dichiarato in `app.json` (`ITSAppUsesNonExemptEncryption: false`), quindi la domanda non comparirà a ogni build.

## Crediti delle musiche

Sono già nel gioco, in fondo alla schermata Ordini, e nel README. Le tracce Pixabay si possono usare in un'app commerciale e gratuita. Per le tracce CC BY 4.0 di Sascha Ende basta il credito.

## Immagini

Gli screenshot sono in `store/screenshot/`, sette per misura e già numerati nell'ordine in cui caricarli (titolo, gioco con il gatto e il caffè, pizzeria con i lavori a metà, pizzeria finita, ordini, cliente che vuole anche un caffè, pizza servita):
- iPhone 6,3", obbligatoria su App Store Connect ("display medio"), file `iphone63-*`: 1206×2622
- iPhone 6,9", facoltativa ("display grande"), file `iphone-*`: 1320×2868
- iPad 13", obbligatoria: 2064×2752
- Android: 1080×1920

L'icona dell'app è `assets/icon.png`, 1024×1024. L'immagine in evidenza per Google Play (1024×500) è `store/grafica-play-1024x500.png`.
