import { useEffect, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet, Animated, Image } from 'react-native';
import { C, F } from './theme';
import { CREDITS } from './music';
import { Icon } from './icons';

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

// Schermata iniziale: logo con il pizzaiolo, pulsante per giocare.
export default function Title({ layout, game, onPlay, onMap }) {
  const enter = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, speed: 10, bounciness: 8, useNativeDriver: true }).start();
  }, [enter]);

  // Un ordine lasciato a metà si riprende dal pulsante grande.
  const resume = game.inProgress('level') || game.inProgress('daily');
  const logoH = Math.min(layout.height * 0.55, (layout.width - 32) / LOGO_RATIO, 560);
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
          {resume && <Text style={styles.playS}>{game.lvl.pizza} per {game.lvl.who}</Text>}
        </Pressable>
        {resume && (
          <Pressable onPress={onMap} hitSlop={8} accessibilityRole="button" style={styles.link}>
            <Text style={styles.linkT}>Tutti gli ordini</Text>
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
  playS: { color: '#fff', fontFamily: F.body, fontSize: 13, opacity: 0.9, marginTop: -2 },
  link: { padding: 6 },
  linkT: { color: C.cream, fontFamily: F.body, fontSize: 14, opacity: 0.75, textDecorationLine: 'underline' },
  credits: { color: C.cream, fontFamily: F.body, fontSize: 10.5, opacity: 0.4, textAlign: 'center' },
});
