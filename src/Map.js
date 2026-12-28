import { useEffect, useRef, useState } from 'react';
import { View, Platform, Pressable, ScrollView, StyleSheet } from 'react-native';
import { LEVELS, levelFor } from './data';
import { totalStars, totalScore, nextWork, canWork, freeStars, dayKey, dailyLevel, dailyDone, dailyStreak, dailyCoins, untilTomorrow } from './progress';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, G } from './theme';
import { Text, TextMax } from './Text';
import { CREDITS } from './music';
import { Icon } from './icons';
import { Avatar } from './avatars';
import { qty } from './words';
import Settings from './Settings';
import { Enamel } from './Btn';
import { Beam, Rail, RailShade, TicketEdge } from './Scene';
import { scaled } from './sheet';

const RUSH_UNLOCK = 3; // l'ora di punta si apre dopo tre ordini serviti

const TILT = ['-1.1deg', '0.7deg', '-0.4deg', '1.2deg', '-0.8deg', '0.3deg', '1deg']; // le comande pendono un po' storte

// Una comanda di carta infilata nel reggicomande. `look`: 'next' quella da servire, 'shut' ancora chiusa, 'done' già fatta oggi.
function Ticket({ width, look, tilt, style, children, ...press }) {
  return (
    <Pressable {...press} style={({ pressed }) => [{ width, transformOrigin: 'top', transform: [{ rotate: tilt || '0deg' }, { translateY: pressed ? 3 : 0 }] }]}>
      <View style={[styles.paper, look && styles[look], style]}><RailShade />{children}</View>
      <TicketEdge width={width} h={6} color={EDGE[look] || '#f6e6c8'} />
    </Pressable>
  );
}
const EDGE = { next: '#f2b437', shut: '#a5865c', done: '#c3e0b6' };

// Una fila di comande appesa al suo reggicomande. Il riquadro sporge sopra e sotto, senza spostare niente, per comprendere ombre
// e bagliori: così la fila si stacca (vedi `detach`) solo quando non se ne vede più nulla. `collapsable` la tiene intera e
// `box-none` lascia passare i tocchi, perché sporgendo copre il fondo della fila sopra.
const REACH = 16;
function Row({ side, style, onLayout, children }) {
  return <View collapsable={false} pointerEvents="box-none" onLayout={onLayout} style={styles.reach}><View style={style}>{children}<Rail side={side} /></View></View>;
}

// La mappa: impostazioni, pizza del giorno, ora di punta e gli ordini, appesi in fila ai reggicomande.
// Quelli serviti mostrano le stelle (si possono rifare per migliorarle), il prossimo è in evidenza, gli altri chiusi.
export default function LevelMap({ game, onPick, onBook, onPlace, settings, layout }) {
  const { k, mapCols: cols } = layout, styles = sheet(k), edge = styles.wrap.paddingHorizontal;
  const listW = layout.colW - 2 * edge, nodeW = Math.floor((listW - (cols - 1) * styles.row.gap) / cols);
  const insets = useSafeAreaInsets(), side = (layout.width - layout.colW) / 2 + edge; // `side`: quanto manca dall'elenco al bordo dello schermo
  const p = game.progress;
  const [confirm, setConfirm] = useState(false);
  const [panel, setPanel] = useState(false);
  // Si vedono tutti gli ordini del giro in cui sei; finito un giro compare il successivo, più difficile.
  const count = LEVELS.length * (Math.floor(p.unlocked / LEVELS.length) + 1);
  // Uscendo dal gioco Android salva lo stato di tutte le viste attaccate, e oltre mezzo megabyte chiude l'app: con 150 ordini
  // serviti ci si arrivava. Dal terzo giro le file fuori dallo schermo si staccano. Prima no: a ogni rientro le facce si ridisegnano.
  const [detach] = useState(Platform.OS === 'android' && count > 60);
  const resumable = game.inProgress('level') ? game.lvlIdx : -1;
  // L'ora che passa: aggiorna il conto alla rovescia e, a mezzanotte, la pizza del giorno.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(t);
  }, []);
  const today = dayKey(new Date(now));
  const daily = dailyLevel(today).lvl, dailyOk = dailyDone(p, today), streak = dailyStreak(p, today);
  const rushOpen = p.unlocked >= RUSH_UNLOCK;
  // La pizzeria: se c'è un lavoro da fare la comanda resta ferma sopra l'elenco, altrimenti è la prima dell'elenco.
  const work = nextWork(p), ready = canWork(p), placeOpen = p.unlocked > 0;
  const place = (
    <Row side={side} style={styles.row}>
      <Ticket
        width={listW} look={!placeOpen ? 'shut' : ready && 'next'} style={styles.special} disabled={!placeOpen} onPress={onPlace} accessibilityRole="button" accessibilityState={{ disabled: !placeOpen }}
      >
        {placeOpen ? <View style={[styles.face, styles.nonno]}><Avatar id="gennaro" mood={ready ? 'happy' : null} size={38 * k} /></View> : <Icon name="lock" size={42 * k} />}
        <View style={{ flex: 1 }}>
          <Text style={styles.specialT}>La pizzeria di Nonno Gennaro</Text>
          <Text style={styles.specialS}>{!placeOpen ? 'Servi il primo ordine per aprirla.' : !work ? 'Come nuova! Passa a vedere chi c’è.' : ready ? `Hai le stelle per ${work.name}: tocca per cominciare.` : `Prossimo lavoro: ${work.name}. Hai ${qty(freeStars(p), 'stella', 'stelle')} su ${work.cost}.`}</Text>
        </View>
      </Ticket>
    </Row>
  );
  // Si apre già scorsa sull'ordine da giocare (quello in corso, o il prossimo), una volta sola.
  const target = resumable >= 0 ? resumable : p.unlocked;
  const scroll = useRef(null), scrolled = useRef(false);
  const onTarget = (e) => {
    if (scrolled.current || !scroll.current) return;
    scrolled.current = true;
    const y = e.nativeEvent.layout.y + REACH;
    if (y > 300) scroll.current.scrollTo({ y: y - 160, animated: false });
  };

  return (
    <View style={styles.wrap}>
      {/* La testata è una riga sola: qui il testo ingrandito si ferma prima. */}
      <TextMax.Provider value={1.15}>
      <View style={styles.top}>
        <Beam side={side} above={insets.top + styles.wrap.paddingTop} />
        <View style={styles.header}>
          <Text style={styles.h1}>Pizzaiolo Pazzo</Text>
          <View style={styles.totals}>
            <View style={styles.totalRow}><Icon name="star" size={20 * k} /><Text style={styles.total}>{totalStars(p)}<Text style={styles.totalOf}> / {count * 3}</Text></Text></View>
            <Text style={styles.total}>{totalScore(p)}<Text style={styles.totalOf}> punti</Text></Text>
          </View>
        </View>

        <View style={styles.bar}>
          <View style={styles.coins} accessible accessibilityLabel={qty(p.coins, 'gettone', 'gettoni')}>
            <Icon name="coin" size={23 * k} style={{ alignSelf: 'center' }} />
            <Text style={styles.coinsT}>{p.coins}</Text>
            <Text style={styles.coinsL}>{p.coins === 1 ? 'gettone' : 'gettoni'}</Text>
          </View>
          <Pressable onPress={onBook} hitSlop={6} accessibilityRole="button" accessibilityLabel="Ricettario e traguardi" style={styles.bookBtn}>
            <Icon name="book" size={25 * k} />
            <Text style={styles.bookT}>Ricettario</Text>
          </Pressable>
          <Pressable
            onPress={() => setPanel(!panel)} hitSlop={6} accessibilityRole="button" accessibilityLabel="Impostazioni" accessibilityState={{ expanded: panel }}
            style={[styles.gear, panel && styles.gearOn]}
          >
            <Icon name="gear" size={22 * k} />
          </Pressable>
        </View>
        {panel && <Settings settings={settings} />}
      </View>
      </TextMax.Provider>

      {ready && <View style={styles.pinned}>{place}</View>}

      {/* Largo quanto lo schermo, così i reggicomande arrivano ai bordi, e fino in fondo, sotto la barra del telefono. */}
      <ScrollView ref={scroll} removeClippedSubviews={detach} style={{ marginHorizontal: -side, marginBottom: -insets.bottom }} contentContainerStyle={[styles.list, { paddingHorizontal: side, paddingBottom: 24 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {!ready && place}
        <Row side={side} style={styles.row}>
          <Ticket
            width={listW} look={dailyOk && 'done'} style={styles.special} onPress={() => onPick('daily')} accessibilityRole="button"
            accessibilityLabel={`Pizza del giorno: ${daily.pizza}. ${dailyOk ? 'Già servita oggi' : 'Da servire'}. Serie di ${qty(streak, 'giorno', 'giorni')}`}
          >
            <Icon name="calendar" size={42 * k} />
            <View style={{ flex: 1 }}>
              <Text style={styles.specialT}>Pizza del giorno: {daily.pizza}</Text>
              <Text style={styles.specialS}>
                {dailyOk ? `Servita! La prossima tra ${untilTomorrow(new Date(now))}.` : game.inProgress('daily') ? 'In corso: tocca per riprendere.' : `Uguale per tutti, vale ${dailyCoins(streak + 1)} gettoni.`}
                {streak > 0 ? ` Serie: ${qty(streak, 'giorno', 'giorni')}.` : ''}
              </Text>
            </View>
          </Ticket>
        </Row>
        <Row side={side} style={styles.row}>
          <Ticket
            width={listW} look={!rushOpen && 'shut'} style={styles.special} disabled={!rushOpen} onPress={() => onPick('rush')} accessibilityRole="button" accessibilityState={{ disabled: !rushOpen }}
            accessibilityLabel={rushOpen ? `Ora di punta. Record ${p.rush} punti` : `Ora di punta, chiusa: servi ${RUSH_UNLOCK} ordini per aprirla`}
          >
            <Icon name={rushOpen ? 'timer' : 'lock'} size={42 * k} />
            <View style={{ flex: 1 }}>
              <Text style={styles.specialT}>Ora di punta</Text>
              <Text style={styles.specialS}>{rushOpen ? `60 secondi, più punti che puoi. Record: ${p.rush} (battilo: +1 gettone).` : `Servi ${RUSH_UNLOCK} ordini per aprirla.`}</Text>
            </View>
          </Ticket>
        </Row>
        {Array.from({ length: Math.ceil(count / cols) }, (_, r) => (
          <Row key={r} side={side} style={styles.row} onLayout={Math.floor(target / cols) === r ? onTarget : undefined}>
            {Array.from({ length: Math.min(cols, count - r * cols) }, (_, c) => {
              const i = r * cols + c, lvl = levelFor(i);
              const open = i <= p.unlocked, next = i === p.unlocked, stars = p.stars[i] || 0;
              const signs = ['dough', 'coal', 'cat', 'cups'].filter((o) => lvl[o]); // in quattro si stringono, per non finire sul nome della pizza
              const label = `Ordine ${i + 1}, ${lvl.pizza}` + (open ? (stars ? `, ${stars} ${stars === 1 ? 'stella' : 'stelle'} su 3` : ', da servire') : ', chiuso') + (resumable === i ? ', in corso' : '');
              return (
                <Ticket
                  key={i} width={nodeW} look={next ? 'next' : !open && 'shut'} tilt={TILT[i % TILT.length]} style={styles.node}
                  disabled={!open} onPress={() => onPick('level', i)} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !open }}
                >
                  <Text style={[styles.no, !open && styles.dull]}>{i + 1}</Text>
                  {open ? <View style={styles.face}><Avatar id={lvl.face} size={50 * k} /></View> : <View style={styles.shutIcon}><Icon name="lock" size={38 * k} /></View>}
                  <Text style={[styles.pizza, !open && styles.dull]} numberOfLines={2}>{lvl.pizza}</Text>
                  {open && !next && <View style={styles.stars}>{[0, 1, 2].map((s) => <Icon key={s} name={s < stars ? 'star' : 'starEmpty'} size={21 * k} />)}</View>}
                  {next && <View style={styles.play}><Enamel r={9 * k} bare /><Text style={styles.playT}>{resumable === i ? 'Riprendi' : 'Gioca'}</Text></View>}
                  {open && !next && resumable === i && <Text style={styles.badge}>in corso</Text>}
                  {/* Gli ingredienti bloccati qui non si segnano: sui foglietti il lucchetto vuol dire "ordine chiuso". */}
                  {open && <View style={styles.ob}>{signs.map((o) => <Icon key={o} name={o === 'cups' ? 'coffee' : o} size={(signs.length > 3 ? 14.5 : 18) * k} />)}</View>}
                </Ticket>
              );
            })}
          </Row>
        ))}
        <View style={styles.footer}>
          <Text style={styles.stats}>
            Pizze servite: {p.stats.served} · Partite: {p.stats.games} · Combo più lunga: ×{p.stats.combo}
          </Text>
          <Text style={styles.credits}>{CREDITS}</Text>
          {p.unlocked > 0 && (
            <Pressable
              onPress={() => { if (confirm) { setConfirm(false); game.reset(); } else setConfirm(true); }}
              hitSlop={8} accessibilityRole="button" style={styles.reset}
            >
              <Text style={[styles.resetT, confirm && styles.resetHot]}>
                {confirm ? 'Sicuro? Si perdono stelle, record, gettoni e traguardi. Tocca ancora per cancellare.' : 'Cancella tutti i progressi'}
              </Text>
            </Pressable>
          )}
          {confirm && (
            <Pressable onPress={() => setConfirm(false)} hitSlop={8} accessibilityRole="button" style={styles.reset}>
              <Text style={styles.resetT}>Annulla</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 12, paddingTop: 6 },
  top: { gap: 10, paddingBottom: 11, zIndex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  h1: { color: C.cream, fontFamily: F.display, fontSize: 27, letterSpacing: 0.3, textShadowColor: 'rgba(0,0,0,.6)', textShadowOffset: { width: 0, height: 2.5 }, textShadowRadius: 0.5 },
  totals: { alignItems: 'flex-end' },
  total: { color: C.saffron, fontFamily: F.display, fontSize: 16.5 },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  totalOf: { color: C.cream, fontFamily: F.body, fontSize: 12, opacity: 0.85 },

  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  coins: { flexDirection: 'row', alignItems: 'baseline', gap: 5, backgroundColor: 'rgba(0,0,0,.36)', borderRadius: 999, paddingLeft: 9, paddingRight: 13, height: 38, paddingTop: 7 },
  coinsT: { color: C.saffron, fontFamily: F.display, fontSize: 18 },
  coinsL: { color: C.cream, fontFamily: F.body, fontSize: 12, opacity: 0.85 },
  bookBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,.36)', borderRadius: 999, paddingLeft: 9, paddingRight: 13, height: 38 },
  bookT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 14 },
  gear: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,.36)', alignItems: 'center', justifyContent: 'center' },
  gearOn: { backgroundColor: 'rgba(0,0,0,.55)', borderWidth: 2, borderColor: C.saffron },

  list: { paddingTop: 12, gap: 11 },
  // Una fila di comande sotto il suo reggicomande (la barra copre i primi punti della carta).
  row: { flexDirection: 'row', gap: 9, paddingTop: 5 },
  reach: { marginVertical: -REACH, paddingVertical: REACH },
  paper: { flexGrow: 1, backgroundColor: C.cream, backgroundImage: G.paper, boxShadow: '0 5px 7px rgba(20,5,0,.5)' },
  next: { backgroundColor: C.saffron, backgroundImage: G.gold, boxShadow: '0 5px 7px rgba(20,5,0,.5), 0 0 16px 3px rgba(255,190,60,.55)' },
  shut: { backgroundColor: C.kraft, backgroundImage: G.kraft },
  done: { backgroundColor: '#dcefd3', backgroundImage: 'linear-gradient(180deg, #eaf6e4 0%, #c3e0b6 100%)' },
  pinned: { paddingTop: 12, zIndex: 1 },
  // La pizzeria, la pizza del giorno e l'ora di punta: comande larghe in cima alla lista.
  special: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingTop: 14, paddingBottom: 5, paddingHorizontal: 12, minHeight: 62 },
  specialT: { color: C.wood, fontFamily: F.display, fontSize: 17 },
  specialS: { color: C.wood, fontFamily: F.body, fontSize: 12.5, opacity: 0.85, lineHeight: 16 },

  node: { minHeight: 144, paddingTop: 16, paddingHorizontal: 5, alignItems: 'center' },
  no: { position: 'absolute', left: 8, top: 11, color: C.tomato, fontFamily: F.display, fontSize: 15 },
  dull: { color: C.kraftInk },
  ob: { position: 'absolute', right: 4, top: 11, flexDirection: 'column', gap: 1 },
  face: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#f0c680', backgroundImage: G.portrait, borderWidth: 2, borderColor: '#fff', boxShadow: '0 0 0 1.5px #b98a4d', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  nonno: { width: 42, height: 42, borderRadius: 21 },
  shutIcon: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', opacity: 0.8 },
  pizza: { color: C.wood, fontFamily: F.display, fontSize: 14, lineHeight: 16, textAlign: 'center', textAlignVertical: 'center', marginTop: 5, minHeight: 32 },
  stars: { flexDirection: 'row', marginTop: 3 },
  play: { backgroundColor: C.tomato, backgroundImage: G.tomato, borderRadius: 9, paddingHorizontal: 15, paddingVertical: 2, marginTop: 3, borderBottomWidth: 3, borderBottomColor: C.tomatoEdge },
  playT: { color: '#fff', fontFamily: F.display, fontSize: 14.5, textShadowColor: '#8c2213', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0.5 },
  badge: { color: C.tomato, fontFamily: F.bodyBold, fontSize: 10, lineHeight: 12 },

  footer: { alignItems: 'center', gap: 4, marginTop: 10, marginBottom: 20, padding: 14, borderRadius: 14, backgroundColor: C.soot },
  credits: { color: C.cream, fontFamily: F.body, fontSize: 11, opacity: 0.65, textAlign: 'center' },
  stats: { color: C.cream, fontFamily: F.body, fontSize: 12.5, opacity: 0.85, textAlign: 'center', marginBottom: 4 },
  reset: { padding: 6 },
  resetT: { color: C.cream, fontFamily: F.body, opacity: 0.75, fontSize: 13, textDecorationLine: 'underline', textAlign: 'center' },
  resetHot: { color: C.saffron, opacity: 1, fontFamily: F.bodyBold },
});
const sheet = scaled(styles);
