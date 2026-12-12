import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { LEVELS, levelFor } from './data';
import { totalStars, totalScore, dayKey, dailyLevel, dailyDone, dailyStreak, dailyCoins, untilTomorrow } from './progress';
import { C, F } from './theme';
import { CREDITS } from './music';
import { Icon } from './icons';
import { Avatar } from './avatars';
import { qty } from './words';

const RUSH_UNLOCK = 3; // l'ora di punta si apre dopo tre ordini serviti

// Interruttore tondo delle impostazioni (suoni, musica, vibrazione).
// Riga del pannello impostazioni: icona, scritta e interruttore. Tutta la riga si tocca.
function Setting({ on, icon, off, label, onPress }) {
  return (
    <Pressable
      onPress={onPress} hitSlop={4} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label}
      style={({ pressed }) => [styles.setting, pressed && styles.nodePressed]}
    >
      <Icon name={on ? icon : off} size={24} style={!on && styles.dim} />
      <Text style={styles.settingT}>{label}</Text>
      <Text style={styles.settingS}>{on ? 'Sì' : 'No'}</Text>
      <View style={[styles.track, on && styles.trackOn]}><View style={[styles.knob, on && styles.knobOn]} /></View>
    </Pressable>
  );
}

// La mappa: impostazioni, pizza del giorno, ora di punta e gli ordini.
// Quelli serviti mostrano le stelle (si possono rifare per migliorarle), il prossimo è in evidenza, gli altri chiusi.
export default function LevelMap({ game, onPick, onBook, settings, cols = 3 }) {
  const nodeW = cols === 3 ? '31.5%' : `${(100 - (cols - 1) * 1.6) / cols}%`;
  const p = game.progress;
  const [confirm, setConfirm] = useState(false);
  const [panel, setPanel] = useState(false);
  // Si vedono tutti gli ordini del giro in cui sei; finito un giro compare il successivo, più difficile.
  const count = LEVELS.length * (Math.floor(p.unlocked / LEVELS.length) + 1);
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
  // Si apre già scorsa sull'ordine da giocare (quello in corso, o il prossimo), una volta sola.
  const target = resumable >= 0 ? resumable : p.unlocked;
  const scroll = useRef(null), scrolled = useRef(false);
  const onTarget = (e) => {
    if (scrolled.current || !scroll.current) return;
    scrolled.current = true;
    const y = e.nativeEvent.layout.y;
    if (y > 300) scroll.current.scrollTo({ y: y - 160, animated: false });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.h1}>Pizzaiolo Pazzo</Text>
        <View style={styles.totals}>
          <View style={styles.totalRow}><Icon name="star" size={16} /><Text style={styles.total}>{totalStars(p)}<Text style={styles.totalOf}> / {count * 3}</Text></Text></View>
          <Text style={styles.total}>{totalScore(p)}<Text style={styles.totalOf}> punti</Text></Text>
        </View>
      </View>

      <View style={styles.bar}>
        <View style={styles.coins} accessible accessibilityLabel={qty(p.coins, 'gettone', 'gettoni')}>
          <Icon name="coin" size={18} style={{ alignSelf: 'center' }} />
          <Text style={styles.coinsT}>{p.coins}</Text>
          <Text style={styles.coinsL}>{p.coins === 1 ? 'gettone' : 'gettoni'}</Text>
        </View>
        <Pressable onPress={onBook} hitSlop={6} accessibilityRole="button" accessibilityLabel="Ricettario e traguardi" style={styles.bookBtn}>
          <Icon name="book" size={22} />
          <Text style={styles.bookT}>Ricettario</Text>
        </Pressable>
        <Pressable
          onPress={() => setPanel(!panel)} hitSlop={6} accessibilityRole="button" accessibilityLabel="Impostazioni" accessibilityState={{ expanded: panel }}
          style={[styles.gear, panel && styles.gearOn]}
        >
          <Icon name="gear" size={22} />
        </Pressable>
      </View>
      {panel && (
        <View style={styles.panel}>
          <Setting on={!settings.muted} icon="soundOn" off="soundOff" label="Effetti sonori" onPress={settings.toggleMute} />
          <Setting on={settings.music} icon="music" off="music" label="Musica" onPress={settings.toggleMusic} />
          <Setting on={settings.haptics} icon="vibrate" off="vibrate" label="Vibrazione" onPress={settings.toggleHaptics} />
        </View>
      )}

      <ScrollView ref={scroll} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => onPick('daily')} accessibilityRole="button"
          accessibilityLabel={`Pizza del giorno: ${daily.pizza}. ${dailyOk ? 'Già servita oggi' : 'Da servire'}. Serie di ${qty(streak, 'giorno', 'giorni')}`}
          style={({ pressed }) => [styles.special, dailyOk && styles.specialDone, pressed && styles.nodePressed]}
        >
          <Icon name="calendar" size={34} />
          <View style={{ flex: 1 }}>
            <Text style={styles.specialT}>Pizza del giorno: {daily.pizza}</Text>
            <Text style={styles.specialS}>
              {dailyOk ? `Servita! La prossima tra ${untilTomorrow(new Date(now))}.` : game.inProgress('daily') ? 'In corso: tocca per riprendere.' : `Uguale per tutti, vale ${dailyCoins(streak + 1)} gettoni.`}
              {streak > 0 ? ` Serie: ${qty(streak, 'giorno', 'giorni')}.` : ''}
            </Text>
          </View>
        </Pressable>
        <Pressable
          disabled={!rushOpen} onPress={() => onPick('rush')} accessibilityRole="button" accessibilityState={{ disabled: !rushOpen }}
          accessibilityLabel={rushOpen ? `Ora di punta. Record ${p.rush} punti` : `Ora di punta, chiusa: servi ${RUSH_UNLOCK} ordini per aprirla`}
          style={({ pressed }) => [styles.special, !rushOpen && styles.nodeLocked, pressed && styles.nodePressed]}
        >
          <Icon name={rushOpen ? 'timer' : 'lock'} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={styles.specialT}>Ora di punta</Text>
            <Text style={styles.specialS}>{rushOpen ? `60 secondi, più punti che puoi. Record: ${p.rush} (battilo: +1 gettone).` : `Servi ${RUSH_UNLOCK} ordini per aprirla.`}</Text>
          </View>
        </Pressable>
        {Array.from({ length: count }, (_, i) => {
          const lvl = levelFor(i);
          const open = i <= p.unlocked, next = i === p.unlocked, stars = p.stars[i] || 0;
          const label = `Ordine ${i + 1}, ${lvl.pizza}` + (open ? (stars ? `, ${stars} ${stars === 1 ? 'stella' : 'stelle'} su 3` : ', da servire') : ', chiuso') + (resumable === i ? ', in corso' : '');
          return (
            <Pressable
              key={i} disabled={!open} onPress={() => onPick('level', i)} onLayout={i === target ? onTarget : undefined}
              accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !open }}
              style={({ pressed }) => [styles.node, { width: nodeW }, next && styles.nodeNext, !open && styles.nodeLocked, pressed && styles.nodePressed]}
            >
              <Text style={styles.no}>{i + 1}</Text>
              <View style={styles.face}>{open ? <Avatar id={lvl.face} size={48} /> : <Icon name="lock" size={34} />}</View>
              <Text style={styles.pizza} numberOfLines={2}>{lvl.pizza}</Text>
              {open && !next && <View style={styles.stars}>{[0, 1, 2].map((s) => <Icon key={s} name={s < stars ? 'star' : 'starEmpty'} size={16} />)}</View>}
              {next && <Text style={styles.play}>{resumable === i ? 'Riprendi' : 'Gioca'}</Text>}
              {open && !next && resumable === i && <Text style={styles.badge}>in corso</Text>}
              {open && (lvl.dough || lvl.flour || lvl.coal) ? <View style={styles.ob}>{lvl.dough ? <Icon name="dough" size={15} /> : null}{lvl.coal ? <Icon name="coal" size={15} /> : null}{lvl.flour ? <Icon name="flour" size={15} /> : null}</View> : null}
            </Pressable>
          );
        })}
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
  wrap: { flex: 1, paddingHorizontal: 12, paddingTop: 6, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  h1: { color: C.cream, fontFamily: F.display, fontSize: 26, letterSpacing: 0.3, textShadowColor: 'rgba(0,0,0,.45)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  totals: { alignItems: 'flex-end' },
  total: { color: C.saffron, fontFamily: F.display, fontSize: 16 },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  totalOf: { color: C.cream, fontFamily: F.body, fontSize: 12, opacity: 0.8 },

  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  coins: { flexDirection: 'row', alignItems: 'baseline', gap: 5, backgroundColor: 'rgba(0,0,0,.3)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  coinsT: { color: C.saffron, fontFamily: F.display, fontSize: 17 },
  coinsL: { color: C.cream, fontFamily: F.body, fontSize: 12, opacity: 0.8 },
  bookBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,.3)', borderRadius: 999, paddingLeft: 8, paddingRight: 12, height: 38 },
  bookT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 14 },
  gear: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,.3)', alignItems: 'center', justifyContent: 'center' },
  gearOn: { backgroundColor: 'rgba(0,0,0,.55)', borderWidth: 2, borderColor: C.saffron },
  // Pannello impostazioni: si apre sotto la barra, una riga per interruttore.
  panel: { backgroundColor: 'rgba(0,0,0,.35)', borderRadius: 16, paddingVertical: 4, paddingHorizontal: 12 },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 },
  settingT: { flex: 1, color: C.cream, fontFamily: F.bodyBold, fontSize: 15 },
  settingS: { color: C.cream, fontFamily: F.body, fontSize: 13, opacity: 0.7 },
  dim: { opacity: 0.45 },
  track: { width: 44, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,.2)', padding: 3 },
  trackOn: { backgroundColor: C.saffron },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.cream },
  knobOn: { transform: [{ translateX: 18 }] },

  // Pizza del giorno e ora di punta: comande larghe in cima alla lista.
  special: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.cream, borderRadius: 16, paddingVertical: 9, paddingHorizontal: 12, borderBottomWidth: 4, borderBottomColor: C.creamDark },
  specialDone: { backgroundColor: '#dff0d8', borderBottomColor: '#b5d6a7' },
  specialT: { color: C.wood, fontFamily: F.display, fontSize: 16 },
  specialS: { color: C.wood, fontFamily: F.body, fontSize: 12.5, opacity: 0.8, lineHeight: 16 },
  credits: { color: C.cream, fontFamily: F.body, fontSize: 11, opacity: 0.45, textAlign: 'center' },
  stats: { color: C.cream, fontFamily: F.body, fontSize: 12.5, opacity: 0.7, textAlign: 'center', marginBottom: 4 },

  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, paddingBottom: 24 },
  // Ogni ordine è una comanda di carta, come quella in cima alla partita.
  node: { width: '31.5%', minHeight: 132, backgroundColor: C.cream, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 6, alignItems: 'center', borderBottomWidth: 4, borderBottomColor: C.creamDark },
  nodeNext: { backgroundColor: C.saffron, borderBottomColor: C.saffronDark },
  nodeLocked: { opacity: 0.35 },
  nodePressed: { transform: [{ translateY: 3 }], borderBottomWidth: 1 },
  no: { position: 'absolute', left: 8, top: 6, color: C.tomato, fontFamily: F.display, fontSize: 14 },
  ob: { position: 'absolute', right: 6, top: 6, flexDirection: 'row', gap: 1 },
  face: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.creamDark, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginTop: 8 },
  pizza: { color: C.wood, fontFamily: F.display, fontSize: 13.5, lineHeight: 16, textAlign: 'center', marginTop: 2, minHeight: 32 },
  stars: { flexDirection: 'row', gap: 1, marginTop: 2 },
  play: { color: '#fff', fontFamily: F.display, fontSize: 14, backgroundColor: C.tomato, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 2, marginTop: 2, overflow: 'hidden' },
  badge: { color: C.tomato, fontFamily: F.bodyBold, fontSize: 10, marginTop: 1 },

  footer: { width: '100%', alignItems: 'center', gap: 4, marginTop: 6, paddingBottom: 32 },
  reset: { padding: 6 },
  resetT: { color: C.cream, fontFamily: F.body, opacity: 0.6, fontSize: 13, textDecorationLine: 'underline', textAlign: 'center' },
  resetHot: { color: C.saffron, opacity: 1, fontFamily: F.bodyBold },
});
