import { useEffect, useState } from 'react';
import { View, Pressable, ActivityIndicator, StyleSheet, Animated, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, G } from './theme';
import { Text } from './Text';
import { CREDITS } from './music';
import { Icon } from './icons';
import Btn from './Btn';
import Hearth from './Hearth';
import { Counter } from './Scene';
import { scaled } from './sheet';
import { dayKey, dailyLevel, dailyDone, dailyStreak, dailyCoins } from './progress';
import { qty, midName } from './words';

// Mentre si caricano salvataggio e caratteri: niente font personalizzati, solo il forno che si accende.
export function Loading() {
  return (
    <View style={styles.loading} accessibilityLabel="Caricamento">
      <Icon name="pizza" size={84} />
      <ActivityIndicator color={C.saffron} />
      <Text style={styles.loadingT}>Accendo il forno…</Text>
    </View>
  );
}

const LOGO = require('../assets/brand/pizzaiolo-logo.png');
const LOGO_RATIO = 1024 / 1180;

// Schermata iniziale: il pizzaiolo davanti al forno acceso; sul banco il pulsante per giocare e, se c'è ancora da servirla, la pizza del giorno.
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
  const { k } = layout, styles = sheet(k), insets = useSafeAreaInsets();
  const logoH = Math.min(layout.height * (daily ? 0.48 : 0.52), (layout.width - 38) / LOGO_RATIO, 640), logoW = logoH * LOGO_RATIO;
  const side = (layout.width - layout.colW) / 2, front = insets.bottom ? insets.bottom + 6 : layout.short ? 12 : 26;

  return (
    <View style={styles.wrap}>
      <View style={styles.wall}>
        <View style={styles.hearth}><Hearth w={Math.min(layout.width - 4, logoW * 1.1)} /></View>
        <Animated.View style={{ marginBottom: -logoH * 0.012, opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
          <Image source={LOGO} resizeMode="contain" fadeDuration={0} accessibilityRole="header" accessibilityLabel="Pizzaiolo Pazzo" style={{ height: logoH, width: logoW }} />
        </Animated.View>
      </View>

      <View style={[styles.counter, { paddingBottom: front - insets.bottom + 8 }]}>
        <Counter side={side} below={insets.bottom} tiles={front} width={layout.width} warm />
        <Text style={styles.tag}>Allinea gli ingredienti, servi i clienti.</Text>
        <Btn
          size="xl" onPress={onPlay} accessibilityLabel={resume ? `Continua: ${game.lvl.pizza}` : 'Gioca'} label={resume ? 'Continua' : 'Gioca'}
          sub={resume ? (onDay ? `Pizza del giorno: ${game.lvl.pizza}` : `${game.lvl.pizza} per ${midName(game.lvl.who)}`) : null}
        />
        {daily && (
          <Pressable
            onPress={onDaily} accessibilityRole="button"
            accessibilityLabel={`Pizza del giorno: ${daily.pizza}, da servire. ${streak > 0 ? `Serie di ${qty(streak, 'giorno', 'giorni')}` : `Vale ${dailyCoins(1)} gettoni`}`}
            style={({ pressed }) => [styles.daily, pressed && styles.dailyPressed]}
          >
            <Icon name="calendar" size={38 * k} />
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.dailyT}>Pizza del giorno: {daily.pizza}</Text>
              <Text style={styles.dailyS}>{streak > 0 ? `Serie: ${qty(streak, 'giorno', 'giorni')}. Vale` : 'Uguale per tutti, vale'} {dailyCoins(streak + 1)} gettoni.</Text>
            </View>
          </Pressable>
        )}
        {resume && (
          <Pressable onPress={onMap} hitSlop={8} accessibilityRole="button" style={styles.link}>
            <Text style={styles.linkT}>Tutti gli ordini</Text>
          </Pressable>
        )}
        <Text style={styles.credits}>{CREDITS}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingT: { color: C.cream, fontSize: 16, opacity: 0.8 },

  wrap: { flex: 1 },
  wall: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  hearth: { position: 'absolute', left: -200, right: -200, bottom: 0, alignItems: 'center' },
  counter: { alignItems: 'center', gap: 12, paddingTop: 20, paddingHorizontal: 16 },
  tag: { color: C.wood, fontFamily: F.bodyBold, fontSize: 15.5, textAlign: 'center' },
  // Un biglietto di carta appoggiato sul marmo.
  daily: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 380, backgroundColor: C.cream, backgroundImage: G.paper, borderRadius: 5, paddingVertical: 8, paddingLeft: 11, paddingRight: 16, marginTop: 4, transform: [{ rotate: '-0.7deg' }], boxShadow: '0 4px 7px rgba(60,30,10,.4)' },
  dailyPressed: { transform: [{ translateY: 2 }, { rotate: '-0.7deg' }], boxShadow: '0 1px 3px rgba(60,30,10,.4)' },
  dailyT: { color: C.wood, fontFamily: F.display, fontSize: 16.5 },
  dailyS: { color: C.wood, fontFamily: F.body, fontSize: 12.5, opacity: 0.85, lineHeight: 16 },
  link: { padding: 4 },
  linkT: { color: C.wood, fontFamily: F.bodyBold, fontSize: 14.5, opacity: 0.8, textDecorationLine: 'underline' },
  credits: { color: C.wood, fontFamily: F.body, fontSize: 10.5, opacity: 0.75, textAlign: 'center' },
});
const sheet = scaled(styles);
