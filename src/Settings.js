import { View, Pressable, StyleSheet } from 'react-native';
import { C, F } from './theme';
import { Icon } from './icons';
import { Text } from './Text';
import { useLayout } from './layout';
import { scaled } from './sheet';

// Riga delle impostazioni: icona, scritta e interruttore. Tutta la riga si tocca.
// `paper`: versione per le finestre di carta (pausa), con le scritte scure.
function Setting({ on, icon, off, label, onPress, paper }) {
  const { k } = useLayout(), styles = sheet(k);
  return (
    <Pressable
      onPress={onPress} hitSlop={4} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.icon, paper && styles.iconPaper]}><Icon name={on ? icon : off} size={(paper ? 18 : 24) * k} style={!on && styles.dim} /></View>
      <Text style={[styles.label, paper && styles.ink]}>{label}</Text>
      <Text style={[styles.state, paper && styles.ink]}>{on ? 'Sì' : 'No'}</Text>
      <View style={[styles.track, paper && styles.trackPaper, on && styles.trackOn]}><View style={[styles.knob, on && styles.knobOn]} /></View>
    </Pressable>
  );
}

// Suoni, musica e vibrazione: nella schermata Ordini e nella finestra di pausa.
export default function Settings({ settings, paper }) {
  const styles = sheet(useLayout().k);
  return (
    <View style={[styles.panel, paper && styles.panelPaper]}>
      <Setting paper={paper} on={settings.effects} icon="soundOn" off="soundOff" label="Effetti sonori" onPress={settings.toggleEffects} />
      <Setting paper={paper} on={settings.music} icon="music" off="music" label="Musica" onPress={settings.toggleMusic} />
      <Setting paper={paper} on={settings.haptics} icon="vibrate" off="vibrate" label="Vibrazione" onPress={settings.toggleHaptics} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(0,0,0,.35)', borderRadius: 16, paddingVertical: 4, paddingHorizontal: 12 },
  panelPaper: { backgroundColor: '#f6e7cc', marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 },
  pressed: { transform: [{ translateY: 2 }] },
  icon: { alignItems: 'center', justifyContent: 'center' },
  iconPaper: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.wood }, // le icone sono color crema: sulla carta serve un fondo scuro
  label: { flex: 1, color: C.cream, fontFamily: F.bodyBold, fontSize: 15 },
  state: { color: C.cream, fontFamily: F.body, fontSize: 13, opacity: 0.7 },
  ink: { color: C.wood },
  dim: { opacity: 0.45 },
  track: { width: 44, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,.2)', padding: 3, boxShadow: 'inset 0 1px 3px rgba(40,15,0,.45)' },
  trackPaper: { backgroundColor: 'rgba(59,36,23,.25)' },
  trackOn: { backgroundColor: C.saffron },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.cream, boxShadow: '0 1px 3px rgba(40,15,0,.5)' },
  knobOn: { alignSelf: 'flex-end' },
});
const sheet = scaled(styles);
