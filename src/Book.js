import { memo, useEffect, useMemo, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet } from 'react-native';
import { LEVELS } from './data';
import { TROPHIES, servedRecipes, bestStars, bestScore } from './progress';
import { pizzaSpots } from './spots';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, G } from './theme';
import { Text, TextMax } from './Text';
import { Icon } from './icons';
import { Avatar } from './avatars';
import Pizza from './Pizza';
import { Beam } from './Scene';
import { Plate } from './Window';
import { scaled } from './sheet';

// Una ricetta servita: la pizza finita nel suo piatto, chi l'ha ordinata, stelle e record.
// Quelle ancora da servire sono un piatto vuoto.
const Recipe = memo(function Recipe({ lvl, idx, stars, best, width, k }) {
  const styles = sheet(k), size = Math.min(130 * k, Math.round((width - 14) / 1.13));
  const full = useMemo(() => ({ ...lvl.need }), [lvl]);
  const spots = useMemo(() => pizzaSpots(lvl, idx), [lvl, idx]);
  const served = stars > 0, ings = Object.keys(lvl.need);
  return (
    <View
      style={[styles.card, { width }, !served && styles.cardLocked]}
      accessible accessibilityLabel={served ? `${lvl.pizza}, per ${lvl.who}. ${stars} stelle su 3, record ${best} punti` : `Ricetta ${idx + 1}, da scoprire`}
    >
      <Text style={[styles.no, !served && styles.noLocked]}>{idx + 1}</Text>
      {served
        ? <Plate size={size}><Pizza size={size} lvl={lvl} got={full} spots={spots} final /></Plate>
        : <Plate size={size}><Icon name="lock" size={36 * k} /></Plate>}
      <Text style={[styles.name, !served && styles.noLocked]} numberOfLines={2}>{served ? lvl.pizza : '???'}</Text>
      {served && (
        <>
          <View style={styles.who}><Avatar id={lvl.face} size={22 * k} /><Text style={styles.whoT} numberOfLines={1}>{lvl.who}</Text></View>
          <View style={styles.ings}>{ings.map((t) => <Icon key={t} name={+t} size={Math.min(21 * k, Math.floor((width - 10 * k) / ings.length))} />)}</View>
          <View style={styles.stars}>{[0, 1, 2].map((s) => <Icon key={s} name={s < stars ? 'star' : 'starEmpty'} size={19 * k} />)}</View>
          <Text style={styles.best}>Record {best}</Text>
        </>
      )}
    </View>
  );
});

function Trophy({ t, p, k }) {
  const styles = sheet(k);
  const done = !!p.trophies[t.id];
  const value = Math.min(t.goal, t.value(p));
  return (
    <View style={[styles.trophy, done && styles.trophyDone]} accessible accessibilityLabel={`${t.name}: ${t.desc}. ${done ? 'Raggiunto' : `${value} su ${t.goal}`}`}>
      <View style={[styles.tIcon, !done && styles.tIconOff]}><Icon name={t.icon} size={38 * k} /></View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.tName}>{t.name}</Text>
        <Text style={styles.tDesc}>{t.desc}</Text>
        {!done && (
          <View style={styles.bar}><View style={[styles.barFill, { width: `${(value / t.goal) * 100}%` }]} /></View>
        )}
      </View>
      <View style={styles.tRight}>
        {done ? <View style={styles.tCheck}><Icon name="check" size={15 * k} /></View> : <Text style={styles.tCount}>{value}/{t.goal}</Text>}
        <View style={styles.tCoins}><Text style={styles.tCoinsT}>+{t.coins}</Text><Icon name="coin" size={18 * k} /></View>
      </View>
    </View>
  );
}

// Ricettario: le pizze servite e i traguardi. Si apre dalla mappa.
export default function Book({ game, onBack, layout }) {
  const { k, mapCols: cols } = layout, styles = sheet(k), edge = styles.wrap.paddingHorizontal;
  const p = game.progress, insets = useSafeAreaInsets(), side = (layout.width - layout.colW) / 2 + edge;
  const [tab, setTab] = useState('recipes');
  // Subito le ricette che si vedono, le altre un attimo dopo: disegnarle tutte insieme fa aspettare.
  const [all, setAll] = useState(false);
  useEffect(() => { const t = setTimeout(() => setAll(true), 400); return () => clearTimeout(t); }, []);
  const recipes = all ? LEVELS : LEVELS.slice(0, cols * Math.ceil(layout.height / (190 * k)));
  const cardW = Math.floor((layout.colW - 2 * edge - (cols - 1) * styles.grid.columnGap) / cols);
  const got = servedRecipes(p);
  const trophies = TROPHIES.filter((t) => p.trophies[t.id]).length;

  return (
    <View style={styles.wrap}>
      {/* La testata è una riga sola: qui il testo ingrandito si ferma prima. */}
      <TextMax.Provider value={1.15}>
      <View style={styles.top}>
        <Beam side={side} above={insets.top + styles.wrap.paddingTop} />
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Torna agli ordini" style={styles.back}>
            <Text style={styles.backT}>‹ Ordini</Text>
          </Pressable>
          <Text style={styles.h1}>Ricettario</Text>
          <View style={styles.back} />
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {[['recipes', 'book', `Pizze ${got}/${LEVELS.length}`], ['trophies', 'trophy', `Traguardi ${trophies}/${TROPHIES.length}`]].map(([id, icon, label]) => (
            <Pressable
              key={id} onPress={() => setTab(id)} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}
              style={[styles.tab, tab === id && styles.tabOn]}
            >
              <Icon name={icon} size={24 * k} />
              <Text style={[styles.tabT, tab === id && styles.tabTOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      </TextMax.Provider>

      <ScrollView style={{ marginBottom: -insets.bottom }} contentContainerStyle={[tab === 'recipes' ? styles.grid : styles.list, { paddingBottom: 24 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {tab === 'recipes'
          ? recipes.map((lvl, i) => <Recipe key={i} lvl={lvl} idx={i} stars={bestStars(p, i)} best={bestScore(p, i)} width={cardW} k={k} />)
          : TROPHIES.map((t) => <Trophy key={t.id} t={t} p={p} k={k} />)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 12, paddingTop: 6 },
  top: { gap: 10, paddingBottom: 11, zIndex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 70, paddingVertical: 4 },
  backT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 15 },
  h1: { color: C.cream, fontFamily: F.display, fontSize: 27, textShadowColor: 'rgba(0,0,0,.6)', textShadowOffset: { width: 0, height: 2.5 }, textShadowRadius: 0.5 },

  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: 999, backgroundColor: 'rgba(0,0,0,.36)' },
  tabOn: { backgroundColor: C.cream, backgroundImage: G.paper },
  tabT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 14 },
  tabTOn: { color: C.wood },

  // Le pagine del ricettario: schede di carta sparse sul tavolo.
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 9, rowGap: 11, paddingTop: 12 },
  card: { backgroundColor: C.cream, backgroundImage: G.paper, borderRadius: 7, paddingTop: 13, paddingBottom: 9, paddingHorizontal: 3, alignItems: 'center', gap: 3, boxShadow: '0 5px 8px rgba(15,5,0,.5)' },
  cardLocked: { backgroundColor: C.kraft, backgroundImage: G.kraft },
  no: { position: 'absolute', left: 7, top: 5, color: C.tomato, fontFamily: F.display, fontSize: 15, zIndex: 1 },
  noLocked: { color: C.kraftInk },
  name: { color: C.wood, fontFamily: F.display, fontSize: 15, lineHeight: 17, textAlign: 'center', marginTop: 5 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '100%' },
  whoT: { color: C.wood, fontFamily: F.body, fontSize: 11, opacity: 0.9, flexShrink: 1 },
  ings: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 1 },
  stars: { flexDirection: 'row' },
  best: { color: C.wood, fontFamily: F.bodyBold, fontSize: 11, opacity: 0.75 },

  list: { gap: 9, paddingTop: 12 },
  trophy: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: C.cream, backgroundImage: G.paper, borderRadius: 10, padding: 9, boxShadow: '0 4px 7px rgba(15,5,0,.45)' },
  trophyDone: { backgroundColor: C.saffron, backgroundImage: G.gold },
  tIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,.6)', alignItems: 'center', justifyContent: 'center' },
  tIconOff: { opacity: 0.55 },
  tName: { color: C.wood, fontFamily: F.display, fontSize: 16.5 },
  tDesc: { color: C.wood, fontFamily: F.body, fontSize: 12.5, opacity: 0.88 },
  bar: { height: 7, borderRadius: 4, backgroundColor: C.creamDark, overflow: 'hidden' },
  barFill: { height: 7, backgroundColor: C.tomato, backgroundImage: G.tomato },
  tRight: { alignItems: 'flex-end', gap: 4 },
  tCheck: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.basil, alignItems: 'center', justifyContent: 'center' },
  tCount: { color: C.wood, fontFamily: F.bodyBold, fontSize: 13 },
  tCoins: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  tCoinsT: { color: C.wood, fontFamily: F.bodyBold, fontSize: 13 },
});
const sheet = scaled(styles);
