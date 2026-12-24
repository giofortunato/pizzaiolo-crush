import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Animated, Easing } from 'react-native';
import { LEVELS, T } from './data';
import {
  MINIS, miniStars, ovenRound, ovenJudge, memoRound, memoJudge, quickMoves, QUICK,
  OVEN_ROUNDS, MEMO_ROUNDS, CATCH_MS, SPIN_TOSSES,
} from './minigames';
import { Catch, Spin } from './MiniPlays';
import { pizzaSpots } from './spots';
import { C, F } from './theme';
import { Text } from './Text';
import { Icon } from './icons';
import { Avatar } from './avatars';
import { sfx } from './sound';
import { haptic } from './haptic';
import Pizza from './Pizza';

const MARGHERITA = LEVELS[0];
const FACES = [...new Set(LEVELS.map((l) => l.face))];
const pts = (n) => `${n} ${n === 1 ? 'punto' : 'punti'}`;
const VERDICT = { perfetta: 'Perfetta!', buona: 'Buona!', cruda: 'Ancora cruda…', bruciata: 'Bruciata!' };

function Btn({ label, onPress, alt, disabled }) {
  return (
    <Pressable
      onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.btn, alt && styles.btnAlt, disabled && styles.btnOff, pressed && styles.btnPressed]}
    >
      <Text style={[styles.btnT, alt && { color: C.wood }]}>{label}</Text>
    </Pressable>
  );
}

// ---------- Sforna al punto giusto ----------
// `level`: da quale pizza si parte (più alta = più veloce); `total`: quante pizze. Il campanello ne usa una sola.
function Oven({ onEnd, level = 0, total = OVEN_ROUNDS }) {
  const [i, setI] = useState(0);
  const [points, setPoints] = useState(0);
  const [result, setResult] = useState(null); // esito dell'ultima pizza, mostrato per un attimo
  const [barW, setBarW] = useState(0);
  const round = useMemo(() => ovenRound(level + i), [level, i]);
  const v = useState(() => new Animated.Value(0))[0];
  const spots = useMemo(() => pizzaSpots(MARGHERITA, 0), []);
  const full = useMemo(() => ({ ...MARGHERITA.need }), []);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // La lancetta va avanti e indietro finché non si sforna.
  useEffect(() => {
    v.setValue(0);
    const lin = { duration: round.sweep, easing: Easing.linear, useNativeDriver: true };
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { ...lin, toValue: 1 }), Animated.timing(v, { ...lin, toValue: 0 }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [round, v]);

  const take = () => {
    if (result) return;
    // stopAnimation dà la posizione esatta in cui si vede la lancetta
    v.stopAnimation((pos) => {
      const res = ovenJudge(round, pos);
      const got = points + res.points;
      setPoints(got);
      setResult({ ...res, pos });
      if (res.points === 2) { sfx('special'); haptic('success'); } else if (res.points) { sfx('pop2'); haptic(); } else { sfx('bad'); haptic('error'); }
      timer.current = setTimeout(() => {
        if (i + 1 >= total) onEnd(got);
        else { setResult(null); setI(i + 1); }
      }, 1100);
    });
  };

  // Colore della pizza: pallida a sinistra, dorata nella zona, scura a destra.
  const c = round.center;
  const raw = v.interpolate({ inputRange: [0, c - round.width / 2, 1], outputRange: [0.55, 0, 0], extrapolate: 'clamp' });
  const burnt = v.interpolate({ inputRange: [0, c + round.width / 2, 1], outputRange: [0, 0, 0.8], extrapolate: 'clamp' });
  const size = 170;

  return (
    <View style={styles.play}>
      <View style={[styles.hud, total === 1 && { display: 'none' }]}>
        <Text style={styles.hudT}>Pizza {i + 1} di {total}</Text>
        <Text style={styles.hudN}>{pts(points)}</Text>
      </View>
      <Pressable onPress={take} accessibilityRole="button" accessibilityLabel="Sforna la pizza" style={styles.oven}>
        <View style={{ width: size, height: size }}>
          <Pizza size={size} lvl={MARGHERITA} got={full} spots={spots} seed={i} />
          <Animated.View pointerEvents="none" style={[styles.tint, { width: size * 0.94, height: size * 0.94, borderRadius: size, opacity: raw, backgroundColor: '#fff6e6' }]} />
          <Animated.View pointerEvents="none" style={[styles.tint, { width: size * 0.94, height: size * 0.94, borderRadius: size, opacity: burnt, backgroundColor: '#2a1206' }]} />
        </View>
      </Pressable>
      <Text style={[styles.verdict, result && !result.points && { color: C.tomato }]} accessibilityLiveRegion="polite">
        {result ? `${VERDICT[result.verdict]}${result.points ? ` +${result.points}` : ''}` : 'Tocca quando è dorata'}
      </Text>
      <View style={styles.bar} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
        <View style={[styles.zone, { left: `${(c - round.width / 2) * 100}%`, width: `${round.width * 100}%` }]} />
        <View style={[styles.perfect, { left: `${(c - round.width / 6) * 100}%`, width: `${(round.width / 3) * 100}%` }]} />
        {barW > 0 && <Animated.View pointerEvents="none" style={[styles.needle, { transform: [{ translateX: Animated.multiply(v, barW) }] }]} />}
      </View>
      <View style={styles.barLabels}><Text style={styles.barL}>cruda</Text><Text style={styles.barL}>bruciata</Text></View>
      <Btn label="Sforna!" onPress={take} disabled={!!result} />
    </View>
  );
}

// ---------- Ricorda la comanda ----------
function Memo({ onEnd, level = 0, total = MEMO_ROUNDS }) {
  const [i, setI] = useState(0);
  const [points, setPoints] = useState(0);
  const [phase, setPhase] = useState('show'); // show -> pick -> check
  const [picked, setPicked] = useState([]);
  const [check, setCheck] = useState(null);
  const round = useMemo(() => memoRound(level + i), [level, i]);
  // un cliente diverso a ogni comanda
  const [faces] = useState(() => [...FACES].sort(() => Math.random() - 0.5));
  const face = faces[i % faces.length];
  const timeV = useState(() => new Animated.Value(1))[0];
  const timer = useRef(null);

  useEffect(() => {
    timeV.setValue(1);
    Animated.timing(timeV, { toValue: 0, duration: round.show, easing: Easing.linear, useNativeDriver: false }).start();
    timer.current = setTimeout(() => setPhase('pick'), round.show);
    return () => clearTimeout(timer.current);
  }, [round, timeV]);

  const toggle = (t) => {
    if (phase !== 'pick') return;
    if (picked.includes(t)) setPicked(picked.filter((x) => x !== t));
    else if (picked.length < round.want.length) { setPicked([...picked, t]); sfx('pop1'); haptic(); }
  };

  const done = () => {
    const res = memoJudge(round, picked);
    const got = points + res.points;
    setCheck(res); setPoints(got); setPhase('check');
    if (!res.wrong.length) { sfx('special'); haptic('success'); } else { sfx('bad'); haptic('error'); }
    timer.current = setTimeout(() => {
      if (i + 1 >= total) onEnd(got);
      else { setPhase('show'); setPicked([]); setCheck(null); setI(i + 1); }
    }, 1800);
  };

  const k = round.want.length;
  const said = phase === 'show'
    ? round.want.map((t) => <Icon key={t} name={t} size={k > 4 ? 34 : 40} />)
    : round.want.map((t, n) => (
      <View key={t} style={[styles.hidden, { width: k > 4 ? 34 : 40, height: k > 4 ? 34 : 40 }]}>
        {phase === 'check' ? <Icon name={t} size={k > 4 ? 30 : 36} /> : <Text style={styles.hiddenT}>?</Text>}
      </View>
    ));

  return (
    <View style={styles.play}>
      <View style={[styles.hud, total === 1 && { display: 'none' }]}>
        <Text style={styles.hudT}>Comanda {i + 1} di {total}</Text>
        <Text style={styles.hudN}>{pts(points)}</Text>
      </View>
      <View style={styles.customer}>
        <Avatar id={face} size={64} />
        <View style={styles.bubble} accessible accessibilityLabel={phase === 'show' ? `Vorrei: ${round.want.map((t) => T[t].n).join(', ')}` : 'Comanda nascosta'}>
          <Text style={styles.bubbleT}>{phase === 'show' ? 'Vorrei…' : phase === 'pick' ? 'Ti ricordi?' : `${check.points} su ${k}!`}</Text>
          <View style={styles.said}>{said}</View>
          {phase === 'show' && (
            <View style={styles.timeBar}><Animated.View style={[styles.timeFill, { width: timeV.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
          )}
        </View>
      </View>
      <View style={styles.options}>
        {round.options.map((t) => {
          const on = picked.includes(t);
          const mark = check && (check.right.includes(t) ? 'right' : check.wrong.includes(t) ? 'wrong' : check.missed.includes(t) ? 'missed' : null);
          return (
            <Pressable
              key={t} onPress={() => toggle(t)} disabled={phase !== 'pick'}
              accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: phase !== 'pick' }} accessibilityLabel={T[t].n}
              style={[styles.opt, on && styles.optOn, mark === 'right' && styles.optRight, mark === 'wrong' && styles.optWrong, mark === 'missed' && styles.optMissed, phase === 'show' && styles.optWait]}
            >
              <Icon name={t} size={42} />
              {mark === 'right' && <View style={styles.optMark}><Icon name="check" size={16} /></View>}
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.verdict}>
        {phase === 'show' ? 'Guarda bene…' : phase === 'pick' ? `Scelti ${picked.length} di ${k}` : check.wrong.length ? 'Qualcosa non torna' : 'Tutto giusto!'}
      </Text>
      <Btn label="Ecco la pizza!" onPress={done} disabled={phase !== 'pick' || picked.length < k} />
    </View>
  );
}

// ---------- campanello, durante la partita ----------
// Un giro solo, sopra la scacchiera. `onEnd(points)` alla fine: le mosse le aggiunge il motore (bellDone).
export function QuickMini({ kind, onEnd }) {
  const [got, setGot] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const finish = (points) => {
    setGot(quickMoves(kind, points));
    timer.current = setTimeout(() => onEnd(points), 900);
  };
  const Game = GAMES[kind];
  return (
    <View style={styles.quick}>
      <View style={styles.quickHead}>
        <Icon name="bell" size={44} />
        <View style={{ flex: 1 }}>
          <Text style={styles.quickT}>{MINIS[kind].name}</Text>
          <Text style={styles.quickS}>{got == null ? 'Vinci fino a 2 mosse in più.' : got ? `+${got} ${got === 1 ? 'mossa' : 'mosse'}!` : 'Niente mosse stavolta.'}</Text>
        </View>
      </View>
      <Game level={QUICK[kind].level} total={QUICK[kind].total} onEnd={finish} />
    </View>
  );
}

// ---------- schermata ----------
const GAMES = { oven: Oven, memo: Memo, catch: Catch, spin: Spin };
const S = (t) => <Text style={styles.strong}>{t}</Text>;
// Le regole spiegate prima di giocare (funzione: gli stili sono definiti più sotto).
const intro = (kind) => ({
  oven: <>La pizza cuoce: la lancetta va da {S('cruda')} a {S('bruciata')}. Tocca quando è nella zona verde, meglio ancora al centro. {OVEN_ROUNDS} pizze, sempre più veloci.</>,
  memo: <>Il cliente ti dice per un attimo gli ingredienti che vuole. Poi sceglili {S('a memoria')} tra quelli sul bancone. {MEMO_ROUNDS} comande, sempre più lunghe.</>,
  catch: <>Cadono gli ingredienti: sposta la pizza per {S('prendere quelli della comanda')} ed evita carbone e intrusi, che tolgono un punto. {CATCH_MS / 1000} secondi.</>,
  spin: <>L’impasto vola in aria girando: tocca {S('quando torna sul pugno')}. Troppo presto non vale, troppo tardi cade. {SPIN_TOSSES} lanci, sempre più rapidi.</>,
})[kind];
// Mini gioco bonus, dopo un ordine: un gettone per stella, poi onDone() porta al prossimo ordine.
export default function MiniGame({ kind, game, onDone }) {
  const [phase, setPhase] = useState('intro');
  const [end, setEnd] = useState(null);
  const info = MINIS[kind];
  const Game = GAMES[kind];

  const finish = (points) => {
    const stars = miniStars(kind, points);
    const res = game.playedMini(kind, points, stars);
    setEnd({ points, stars, ...res });
    setPhase('end');
    sfx(stars ? 'win' : 'lose');
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.h1}>Bonus!</Text>

      {phase === 'intro' && (
        <View style={styles.card}>
          <Icon name={info.icon} size={64} />
          <Text style={styles.h2}>{info.name}</Text>
          <Text style={styles.p}>{intro(kind)}</Text>
          <Text style={styles.small}>
            Ogni stella vale un gettone.{game.progress.mini.best[kind] ? ` Record: ${pts(game.progress.mini.best[kind])}.` : ''}
          </Text>
          <Btn label="Via!" onPress={() => setPhase('play')} />
        </View>
      )}

      {phase === 'play' && <Game onEnd={finish} />}

      {phase === 'end' && end && (
        <View style={styles.card}>
          <Text style={styles.h2}>{end.stars === 3 ? 'Da maestro!' : end.stars ? 'Ben fatto!' : 'Ci vuole pratica'}</Text>
          <View style={styles.starsRow}>{[0, 1, 2].map((s) => <Icon key={s} name={s < end.stars ? 'star' : 'starEmpty'} size={40} />)}</View>
          <Text style={styles.p}><Text style={styles.strong}>{pts(end.points)}</Text>{info.open ? '' : ` su ${info.max}`}{end.record ? '. Nuovo record!' : `. Record: ${game.progress.mini.best[kind]}.`}</Text>
          {end.gained > 0 && (
            <View style={styles.reward}><Text style={styles.rewardT}>+{end.gained}</Text><Icon name="coin" size={22} /></View>
          )}
          <View style={styles.btns}><Btn label="Prossimo ordine" onPress={onDone} /></View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 12, paddingTop: 6, gap: 12 },
  h1: { color: C.cream, fontFamily: F.display, fontSize: 26, textAlign: 'center', textShadowColor: 'rgba(0,0,0,.45)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },

  card: { backgroundColor: C.cream, borderRadius: 22, padding: 20, alignItems: 'center', gap: 10, borderBottomWidth: 5, borderBottomColor: C.creamDark, marginTop: 20 },
  h2: { color: C.wood, fontFamily: F.display, fontSize: 24, textAlign: 'center' },
  p: { color: C.wood, fontFamily: F.body, fontSize: 15.5, lineHeight: 22, textAlign: 'center' },
  strong: { fontFamily: F.bodyBold },
  small: { color: C.wood, fontFamily: F.body, fontSize: 13, opacity: 0.75, textAlign: 'center' },
  starsRow: { flexDirection: 'row', gap: 6 },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rewardT: { color: C.wood, fontFamily: F.display, fontSize: 22 },
  btns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { backgroundColor: C.tomato, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 24, borderBottomWidth: 4, borderBottomColor: C.tomatoDark, alignItems: 'center' },
  btnAlt: { backgroundColor: C.creamDark, borderBottomColor: '#cdb48c' },
  btnOff: { opacity: 0.45 },
  btnPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 1 },
  btnT: { color: '#fff', fontFamily: F.display, fontSize: 18 },

  play: { flex: 1, alignItems: 'center', gap: 12 },
  quick: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20, backgroundColor: 'rgba(36,21,12,.96)', paddingHorizontal: 16, paddingTop: 24, gap: 14, alignItems: 'center' },
  quickHead: { width: '100%', maxWidth: 400, flexDirection: 'row', alignItems: 'center', gap: 12 },
  quickT: { color: C.cream, fontFamily: F.display, fontSize: 22 },
  quickS: { color: C.saffron, fontFamily: F.bodyBold, fontSize: 15 },
  hud: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 },
  hudT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 15 },
  hudN: { color: C.saffron, fontFamily: F.display, fontSize: 20 },
  verdict: { color: C.cream, fontFamily: F.display, fontSize: 22, minHeight: 28, textAlign: 'center' },

  // forno: bocca a volta di mattoni con la pizza dentro
  oven: { width: 250, height: 210, borderTopLeftRadius: 125, borderTopRightRadius: 125, borderRadius: 18, backgroundColor: '#1a0d06', borderWidth: 8, borderColor: C.woodLight, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10, marginTop: 8 },
  tint: { position: 'absolute', left: '3%', top: '3%' },
  bar: { width: '100%', maxWidth: 360, height: 34, borderRadius: 17, backgroundColor: '#f3d6a0', overflow: 'hidden', borderWidth: 3, borderColor: C.cream },
  zone: { position: 'absolute', top: 0, bottom: 0, backgroundColor: C.basil },
  perfect: { position: 'absolute', top: 0, bottom: 0, backgroundColor: C.saffron },
  needle: { position: 'absolute', top: -2, bottom: -2, left: -3, width: 6, borderRadius: 3, backgroundColor: C.wood },
  barLabels: { width: '100%', maxWidth: 360, flexDirection: 'row', justifyContent: 'space-between', marginTop: -6, paddingHorizontal: 6 },
  barL: { color: C.cream, fontFamily: F.body, fontSize: 12, opacity: 0.75 },

  // comanda: cliente con il fumetto e il bancone con gli ingredienti
  customer: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { flex: 1, backgroundColor: C.cream, borderRadius: 18, padding: 12, gap: 8, borderBottomWidth: 4, borderBottomColor: C.creamDark, minHeight: 96 },
  bubbleT: { color: C.wood, fontFamily: F.display, fontSize: 17 },
  said: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hidden: { borderRadius: 10, backgroundColor: C.creamDark, alignItems: 'center', justifyContent: 'center' },
  hiddenT: { color: C.wood, fontFamily: F.display, fontSize: 20, opacity: 0.6 },
  timeBar: { height: 6, borderRadius: 3, backgroundColor: C.creamDark, overflow: 'hidden' },
  timeFill: { height: 6, backgroundColor: C.tomato },
  options: { width: '100%', maxWidth: 360, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 6 },
  opt: { width: '23%', aspectRatio: 1, borderRadius: 16, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'transparent', borderBottomWidth: 5, borderBottomColor: C.creamDark },
  optOn: { backgroundColor: C.saffron, borderBottomColor: C.saffronDark },
  optRight: { backgroundColor: '#dff0d8', borderColor: C.basil },
  optWrong: { backgroundColor: '#f6d0c8', borderColor: C.tomato },
  optMissed: { borderColor: C.basil, borderStyle: 'dashed' },
  optWait: { opacity: 0.4 },
  optMark: { position: 'absolute', right: -6, top: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.basil, alignItems: 'center', justifyContent: 'center' },
});
