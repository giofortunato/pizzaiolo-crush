import { useEffect, useState } from 'react';
import { View, Pressable, ActivityIndicator, StyleSheet, Animated, Image } from 'react-native';
import { C, F } from './theme';
import { Text } from './Text';
import { CREDITS } from './music';
import { Icon } from './icons';
import { dayKey, dailyLevel, dailyDone, dailyStreak, dailyCoins } from './progress';
import { qty, midName } from './words';

// Mentre si caricano salvataggio e caratteri: niente font personalizzati, solo il forno che si accende.
export function Loading() {
  return (
    <View style={styles.loading} accessibilityLabel="Caricamento">
      <Icon name="pizza" size={72} />
      <ActivityIndicator color={C.saffron} />
      <Text style={styles.loadingT}>Accendo il forno…</Text>
    </View>
  );
}

const LOGO = require('../assets/brand/pizzaiolo-logo.png');
const LOGO_RATIO = 1024 / 1180;

// Schermata iniziale: logo con il pizzaiolo, pulsante per giocare e, se c'è ancora da servirla, la pizza del giorno.
export default function Title({ layout, game, onPlay, onMap, onDaily }) {
  const enter = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, speed: 10, bounciness: 8, useNativeDriver: true }).start();
  }, [enter]);

  // Un ordine lasciato a metà si riprende dal pulsante grande.
  const onDay = game.inProgress('daily');
  const resume = game.inProgress('level') || onDay;
  // La pizza del giorno si propone da chi ha servito il primo ordine in poi (prima non saprebbe ancora giocare).
  const p = game.progress, today = dayKey(), streak = dailyStreak(p, today);
  const daily = p.unlocked > 0 && !onDay && !dailyDone(p, today) ? dailyLevel(today).lvl : null;
  const logoH = Math.min(layout.height * (daily ? 0.48 : 0.55), (layout.width - 32) / LOGO_RATIO, 560);
  const big = layout.wide;

  return (
    <View style={styles.wrap}>
      <Animated.View style={{ alignItems: 'center', opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
        <Image
          source={LOGO} resizeMode="contain" accessibilityRole="header" accessibilityLabel="Pizzaiolo Pazzo"
          style={{ height: logoH, width: logoH * LOGO_RATIO }}
        />
        <Text style={[styles.tag, big && styles.tagBig]}>Allinea gli ingredienti, servi i clienti.</Text>
      </Animated.View>

      <View style={styles.btns}>
        <Pressable
          onPress={onPlay} accessibilityRole="button" accessibilityLabel={resume ? `Continua: ${game.lvl.pizza}` : 'Gioca'}
          style={({ pressed }) => [styles.play, big && styles.playBig, pressed && styles.pressed]}
        >
          <Text style={[styles.playT, big && styles.playTBig]}>{resume ? 'Continua' : 'Gioca'}</Text>
          {resume && <Text style={styles.playS}>{onDay ? `Pizza del giorno: ${game.lvl.pizza}` : `${game.lvl.pizza} per ${midName(game.lvl.who)}`}</Text>}
        </Pressable>
        {daily && (
          <Pressable
            onPress={onDaily} accessibilityRole="button"
            accessibilityLabel={`Pizza del giorno: ${daily.pizza}, da servire. ${streak > 0 ? `Serie di ${qty(streak, 'giorno', 'giorni')}` : `Vale ${dailyCoins(1)} gettoni`}`}
            style={({ pressed }) => [styles.daily, big && styles.dailyBig, pressed && styles.dailyPressed]}
          >
            <Icon name="calendar" size={big ? 44 : 30} />
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.dailyT, big && styles.dailyTBig]}>Pizza del giorno: {daily.pizza}</Text>
              <Text style={[styles.dailyS, big && styles.dailySBig]}>{streak > 0 ? `Serie: ${qty(streak, 'giorno', 'giorni')}. Vale` : 'Uguale per tutti, vale'} {dailyCoins(streak + 1)} gettoni.</Text>
            </View>
          </Pressable>
        )}
        {resume && (
          <Pressable onPress={onMap} hitSlop={8} accessibilityRole="button" style={styles.link}>
            <Text style={[styles.linkT, big && styles.linkTBig]}>Tutti gli ordini</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.credits}>{CREDITS}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingT: { color: C.cream, fontSize: 16, opacity: 0.8 },

  wrap: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingHorizontal: 16, paddingVertical: 12 },
  tag: { color: C.saffron, fontFamily: F.bodyBold, fontSize: 15, marginTop: 4, textAlign: 'center' },
  tagBig: { fontSize: 20 },
  btns: { alignItems: 'center', gap: 6 },
  play: { backgroundColor: C.tomato, borderRadius: 22, paddingHorizontal: 54, paddingVertical: 14, alignItems: 'center', borderBottomWidth: 6, borderBottomColor: C.tomatoDark, minWidth: 220 },
  playBig: { paddingHorizontal: 80, paddingVertical: 18, minWidth: 320 },
  pressed: { transform: [{ translateY: 4 }], borderBottomWidth: 2 },
  playT: { color: '#fff', fontFamily: F.display, fontSize: 30, letterSpacing: 0.5 },
  playTBig: { fontSize: 40 },
  playS: { color: '#fff', fontFamily: F.body, fontSize: 13, opacity: 0.9, marginTop: -2, textAlign: 'center' },
  // Come la comanda della pizza del giorno nella schermata Ordini.
  daily: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 380, backgroundColor: C.cream, borderRadius: 16, paddingVertical: 8, paddingLeft: 12, paddingRight: 16, marginTop: 8, borderBottomWidth: 4, borderBottomColor: C.creamDark },
  dailyBig: { maxWidth: 520, gap: 14, paddingVertical: 12, paddingLeft: 18, paddingRight: 22, marginTop: 14 },
  dailyTBig: { fontSize: 22 },
  dailySBig: { fontSize: 16, lineHeight: 21 },
  dailyPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 1 },
  dailyT: { color: C.wood, fontFamily: F.display, fontSize: 16 },
  dailyS: { color: C.wood, fontFamily: F.body, fontSize: 12.5, opacity: 0.8, lineHeight: 16 },
  link: { padding: 6 },
  linkT: { color: C.cream, fontFamily: F.body, fontSize: 14, opacity: 0.75, textDecorationLine: 'underline' },
  linkTBig: { fontSize: 18 },
  credits: { color: C.cream, fontFamily: F.body, fontSize: 10.5, opacity: 0.4, textAlign: 'center' },
});
