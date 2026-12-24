import { useMemo, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet } from 'react-native';
import { LEVELS } from './data';
import { TROPHIES, servedRecipes, bestStars, bestScore } from './progress';
import { pizzaSpots } from './spots';
import { C, F } from './theme';
import { Text } from './Text';
import { Icon } from './icons';
import { Avatar } from './avatars';
import Pizza from './Pizza';

// Una ricetta servita: la pizza finita, chi l'ha ordinata, stelle e record.
// Quelle ancora da servire sono un piatto vuoto.
function Recipe({ lvl, idx, stars, best, width }) {
  const size = 86;
  const full = useMemo(() => ({ ...lvl.need }), [lvl]);
  const spots = useMemo(() => pizzaSpots(lvl, idx), [lvl, idx]);
  const served = stars > 0;
  return (
    <View
      style={[styles.card, { width }, !served && styles.cardLocked]}
      accessible accessibilityLabel={served ? `${lvl.pizza}, per ${lvl.who}. ${stars} stelle su 3, record ${best} punti` : `Ricetta ${idx + 1}, da scoprire`}
    >
      <Text style={styles.no}>{idx + 1}</Text>
      {served
        ? <Pizza size={size} lvl={lvl} got={full} spots={spots} seed={idx} final />
        : <View style={[styles.plate, { width: size, height: size, borderRadius: size / 2 }]}><Icon name="lock" size={30} /></View>}
      <Text style={styles.name} numberOfLines={2}>{served ? lvl.pizza : '???'}</Text>
      {served && (
        <>
          <View style={styles.who}><Avatar id={lvl.face} size={20} /><Text style={styles.whoT} numberOfLines={1}>{lvl.who}</Text></View>
          <View style={styles.ings}>{Object.keys(lvl.need).map((k) => <Icon key={k} name={+k} size={16} />)}</View>
          <View style={styles.stars}>{[0, 1, 2].map((s) => <Icon key={s} name={s < stars ? 'star' : 'starEmpty'} size={14} />)}</View>
          <Text style={styles.best}>Record {best}</Text>
        </>
      )}
    </View>
  );
}

function Trophy({ t, p }) {
  const done = !!p.trophies[t.id];
  const value = Math.min(t.goal, t.value(p));
  return (
    <View style={[styles.trophy, done && styles.trophyDone]} accessible accessibilityLabel={`${t.name}: ${t.desc}. ${done ? 'Raggiunto' : `${value} su ${t.goal}`}`}>
      <View style={[styles.tIcon, !done && styles.tIconOff]}><Icon name={t.icon} size={30} /></View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.tName}>{t.name}</Text>
        <Text style={styles.tDesc}>{t.desc}</Text>
        {!done && (
          <View style={styles.bar}><View style={[styles.barFill, { width: `${(value / t.goal) * 100}%` }]} /></View>
        )}
      </View>
      <View style={styles.tRight}>
        {done ? <Icon name="check" size={20} /> : <Text style={styles.tCount}>{value}/{t.goal}</Text>}
        <View style={styles.tCoins}><Text style={styles.tCoinsT}>+{t.coins}</Text><Icon name="coin" size={14} /></View>
      </View>
    </View>
  );
}

// Ricettario: le pizze servite e i traguardi. Si apre dalla mappa.
export default function Book({ game, onBack, cols = 3 }) {
  const p = game.progress;
  const [tab, setTab] = useState('recipes');
  const cardW = `${(100 - (cols - 1) * 2) / cols}%`;
  const got = servedRecipes(p);
  const trophies = TROPHIES.filter((t) => p.trophies[t.id]).length;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Torna agli ordini" style={styles.back}>
          <Text style={styles.backT}>‹ Ordini</Text>
        </Pressable>
        <Text style={styles.h1}>Ricettario</Text>
        <View style={{ width: 70 }} />
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {[['recipes', 'book', `Pizze ${got}/${LEVELS.length}`], ['trophies', 'trophy', `Traguardi ${trophies}/${TROPHIES.length}`]].map(([id, icon, label]) => (
          <Pressable
            key={id} onPress={() => setTab(id)} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}
            style={[styles.tab, tab === id && styles.tabOn]}
          >
            <Icon name={icon} size={20} />
            <Text style={[styles.tabT, tab === id && styles.tabTOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={tab === 'recipes' ? styles.grid : styles.list} showsVerticalScrollIndicator={false}>
        {tab === 'recipes'
          ? LEVELS.map((lvl, i) => <Recipe key={i} lvl={lvl} idx={i} stars={bestStars(p, i)} best={bestScore(p, i)} width={cardW} />)
          : TROPHIES.map((t) => <Trophy key={t.id} t={t} p={p} />)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 12, paddingTop: 6, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 70, paddingVertical: 4 },
  backT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 15 },
  h1: { color: C.cream, fontFamily: F.display, fontSize: 26, textShadowColor: 'rgba(0,0,0,.45)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },

  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(0,0,0,.3)' },
  tabOn: { backgroundColor: C.cream },
  tabT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 14 },
  tabTOn: { color: C.wood },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, paddingBottom: 24 },
  card: { backgroundColor: C.cream, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', gap: 3, borderBottomWidth: 4, borderBottomColor: C.creamDark },
  cardLocked: { opacity: 0.45 },
  no: { position: 'absolute', left: 8, top: 6, color: C.tomato, fontFamily: F.display, fontSize: 14 },
  plate: { backgroundColor: C.creamDark, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  name: { color: C.wood, fontFamily: F.display, fontSize: 14, lineHeight: 17, textAlign: 'center' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  whoT: { color: C.wood, fontFamily: F.body, fontSize: 11, opacity: 0.8, flexShrink: 1 },
  ings: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 1 },
  stars: { flexDirection: 'row', gap: 1 },
  best: { color: C.wood, fontFamily: F.bodyBold, fontSize: 11, opacity: 0.7 },

  list: { gap: 8, paddingBottom: 24 },
  trophy: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.cream, borderRadius: 14, padding: 10, borderBottomWidth: 4, borderBottomColor: C.creamDark },
  trophyDone: { backgroundColor: C.saffron, borderBottomColor: C.saffronDark },
  tIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.5)', alignItems: 'center', justifyContent: 'center' },
  tIconOff: { opacity: 0.5 },
  tName: { color: C.wood, fontFamily: F.display, fontSize: 16 },
  tDesc: { color: C.wood, fontFamily: F.body, fontSize: 12.5, opacity: 0.85 },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.creamDark, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: C.tomato },
  tRight: { alignItems: 'flex-end', gap: 4 },
  tCount: { color: C.wood, fontFamily: F.bodyBold, fontSize: 13 },
  tCoins: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  tCoinsT: { color: C.wood, fontFamily: F.bodyBold, fontSize: 12 },
});
