import { useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LEVELS } from './data';
import { WORKS, ALL_DONE, capital } from './works';
import { nextWork, canWork, freeStars, dailyLevel, dayKey } from './progress';
import { C, F, G } from './theme';
import { Text, TextMax } from './Text';
import { Icon } from './icons';
import { qty } from './words';
import Btn from './Btn';
import { Beam, Rail, RailShade } from './Scene';
import { Face, Pop } from './Face';
import Room, { Job, Confetti, W, H, WIDE, DEEP } from './Room';
import { sfx } from './sound';
import { haptic } from './haptic';
import { motion } from './motion';
import { scaled } from './sheet';

// Quanto ingrandire la stanza perché stia in uno spazio `w`×`h`, quanto è larga e quanto soffitto resta sopra (se manca posto è
// negativo: sui telefoni bassi si taglia un po' di soffitto, invece di lasciare scoperti i lati).
export function fit(w, h) {
  const k = Math.max(Math.min(w / W, h / H), w < 500 ? w / WIDE : 0), spare = h - H * k;
  return { k, w: Math.min(w, WIDE * k), top: spare - Math.min(Math.max(spare, 0), DEEP * k) };
}

// I clienti già serviti: quattro ai tavoli, diversi a ogni visita, e nelle cornici i tre più contenti.
function served(p) {
  const all = LEVELS.map((l, i) => ({ id: l.face, stars: p.stars[i] || 0 })).filter((x) => x.stars && x.id !== 'gennaro');
  const guests = all.map((x) => [Math.random(), x.id]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((x) => x[1]);
  return { guests, photos: [...all].sort((a, b) => b.stars - a.stars).slice(0, 3).map((x) => x.id) };
}

// Le stelle di un lavoro: piene quelle che hai. Oltre quattro si dividono su due righe.
function Cost({ have, cost, size }) {
  const row = cost > 4 ? Math.ceil(cost / 2) : cost;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: row * size }}>
      {Array.from({ length: cost }, (_, i) => <Icon key={i} name={i < have ? 'star' : 'starEmpty'} size={size} />)}
    </View>
  );
}

// La pizzeria di Nonno Gennaro: le stelle degli ordini pagano i lavori, uno dopo l'altro (vedi works.js).
export default function Place({ game, onBack, onPlay, layout }) {
  const { k } = layout, styles = sheet(k), insets = useSafeAreaInsets();
  const beside = layout.width >= 900 && layout.width > layout.height; // schermi larghi: il foglio sta di fianco alla stanza
  const p = game.progress, next = nextWork(p), free = freeStars(p), ready = canWork(p);
  const [shown, setShown] = useState(p.works); // quello che si vede: cambia quando la polvere copre tutto, non quando si paga
  const [job, setJob] = useState(null);        // lavoro in corso, finché non si vede fatto
  const [dust, setDust] = useState([]);        // stelle e polvere in scena: mentre le ultime svaniscono si può già cominciare il prossimo
  const [said, setSaid] = useState(null);      // lavoro appena finito: Nonno Gennaro lo commenta
  const [glad, setGlad] = useState(false), [party, setParty] = useState(false);
  const [people] = useState(() => served(p)), [pizza] = useState(() => dailyLevel(dayKey()).lvl.pizza);
  const [space, setSpace] = useState(null);
  // Il foglio cambia altezza con quello che c'è scritto: per qualche punto la stanza non si ridimensiona, si vede solo meno pavimento.
  const onStage = ({ nativeEvent: { layout: { width: w, height: h } } }) => setSpace((s) => (s && s.w === w && Math.abs(s.h - h) < 34 ? s : { w, h }));
  const f = space && fit(space.w, space.h), framed = f && f.w < space.w - 1;

  useEffect(() => {
    if (!glad) return;
    const t = setTimeout(() => setGlad(false), 2600);
    return () => clearTimeout(t);
  }, [glad]);

  const working = useRef(false); // dal tocco sul pulsante finché il lavoro non si vede fatto: un secondo tocco pagherebbe quello dopo
  const finish = (res) => {
    const { work } = res;
    working.current = false;
    setJob(null);
    setShown((w) => ({ ...w, [work.id]: true }));
    setSaid(res);
    setGlad(true);
    haptic(nextWork(game.progress) ? 'heavy' : 'success');
    sfx(nextWork(game.progress) ? (work.id === 'oven' ? 'fire' : 'special') : 'win');
    if (!nextWork(game.progress) && !motion.reduce) setParty(true);
  };
  // Le stelle si spendono subito (chi chiude a metà non perde niente); quello che si vede arriva con la polvere.
  const start = async () => {
    if (working.current) return;
    working.current = true;
    await game.idle(); // se si è usciti da un ordine mentre i pezzi cadevano
    const res = game.renovate();
    if (!res) { working.current = false; return; }
    setSaid(null);
    if (motion.reduce) { finish(res); return; }
    setJob(res);
    setDust((list) => [...list, res]);
  };

  const done = Object.keys(shown).length, busy = !!job;
  const quote = busy ? job.work.ask : said ? said.work.done : next ? next.ask : ALL_DONE;
  const work = busy ? job.work : next, have = busy ? 0 : next ? Math.min(free, next.cost) : 0;
  const list = (on) => WORKS.filter((w) => !!shown[w.id] === on).map((w) => w.name).join(', ');

  const sheetView = (
    <View style={[styles.paper, beside ? styles.card : { paddingBottom: insets.bottom + 10 * k, marginBottom: -insets.bottom }]}>
      {!beside && <RailShade />}
      <View style={styles.say}>
        <Face face="gennaro" mood={glad ? 'happy' : null} talking={quote} />
        <View style={{ flex: 1 }}>
          <View style={styles.whoRow}>
            <Text style={styles.who}>Nonno Gennaro</Text>
            <Text style={styles.count}>{done} {done === 1 ? 'lavoro' : 'lavori'} su {WORKS.length}</Text>
          </View>
          <Text style={styles.quote} accessibilityLiveRegion="polite">{quote}</Text>
        </View>
      </View>
      <View style={styles.act}>
        {work ? (
          <View style={{ gap: 1 }} accessible accessibilityLabel={`${capital(work.name)}: ${qty(have, 'stella', 'stelle')} su ${work.cost}`}>
            <Cost have={have} cost={work.cost} size={23 * k} />
            {!busy && <Text style={styles.left}>{ready ? (work.cost === 1 ? 'Ce l’hai!' : 'Le hai tutte!') : `${work.cost - have === 1 ? 'Manca' : 'Mancano'} ${qty(work.cost - have, 'stella', 'stelle')}`}</Text>}
          </View>
        ) : <Text style={styles.all}>Pizzeria come nuova!</Text>}
        {busy ? <Text style={styles.wait}>Al lavoro…</Text>
          : ready ? <Btn label={next.go} onPress={start} style={{ flexShrink: 1 }} />
            : <Btn label="Gioca" onPress={onPlay} accessibilityLabel={next ? 'Gioca e guadagna stelle' : 'Gioca'} />}
      </View>
      {!beside && <Rail />}
    </View>
  );

  return (
    <View style={styles.wrap}>
      <TextMax.Provider value={1.15}>
        <View style={styles.top}>
          <Beam above={insets.top + styles.wrap.paddingTop} />
          <View style={[styles.header, { width: layout.colW - 24 }]}>
            <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Torna agli ordini" style={styles.back}><Text style={styles.backT}>‹ Ordini</Text></Pressable>
            <Text style={styles.h1}>La pizzeria</Text>
            <View style={styles.free} accessible accessibilityLabel={`${qty(free, 'stella', 'stelle')} da usare`}><Icon name="star" size={22 * k} /><Text style={styles.freeT}>{free}</Text></View>
          </View>
        </View>
      </TextMax.Provider>
      <TextMax.Provider value={layout.textMax}>
        <View style={beside ? styles.beside : { flex: 1 }}>
          <View
            style={[styles.stage, beside && { maxWidth: layout.height }]} onLayout={onStage}
            accessible accessibilityRole="image" accessibilityLabel={`La pizzeria. ${list(true) ? `A posto: ${list(true)}. ` : ''}${list(false) ? `Da sistemare: ${list(false)}.` : ''}`}
          >
            {f && (
              <View style={[styles.room, { width: f.w }, framed && styles.framed]}>
                <View style={{ position: 'absolute', left: (f.w - W * f.k) / 2, top: f.top }}>
                  <Room k={f.k} top={Math.max(0, f.top)} works={shown} next={ready && !job ? next.id : null} guests={people.guests} photos={people.photos} pizza={pizza} glad={glad} />
                  {dust.map((d) => (
                    <Job
                      key={d.work.id} id={d.work.id} n={d.work.cost} k={f.k} from={{ x: W * f.k - 6 * k, y: -f.top - 14 * k }}
                      onStar={(n) => { haptic('light'); sfx('pop' + (1 + (n % 4))); }} onSwap={() => finish(d)} onEnd={() => setDust((list) => list.filter((x) => x !== d))}
                    />
                  ))}
                </View>
                {party && <Confetti w={f.w} h={space.h} />}
                {/* Il traguardo sta sopra al pavimento: nel foglio lo allungherebbe, e la stanza si restringerebbe. */}
                {said && said.trophies.map((t) => (
                  <Pop key={t.id} delay={1300} style={styles.won}>
                    <Icon name={t.icon} size={34 * k} />
                    <View style={{ flexShrink: 1 }}><Text style={styles.wonL}>Traguardo raggiunto</Text><Text style={styles.wonT}>{t.name}</Text></View>
                    <Text style={styles.wonT}>+{t.coins}</Text><Icon name="coin" size={24 * k} />
                  </Pop>
                ))}
              </View>
            )}
          </View>
          {sheetView}
        </View>
      </TextMax.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingTop: 6 },
  top: { alignItems: 'center', paddingBottom: 9, zIndex: 2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 70, paddingVertical: 4 },
  backT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 15 },
  h1: { color: C.cream, fontFamily: F.display, fontSize: 27, textShadowColor: 'rgba(0,0,0,.6)', textShadowOffset: { width: 0, height: 2.5 }, textShadowRadius: 0.5 },
  free: { width: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  freeT: { color: C.saffron, fontFamily: F.display, fontSize: 19 },

  beside: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 22, padding: 18 },
  stage: { flex: 1, alignSelf: 'stretch', alignItems: 'center' },
  room: { flex: 1, overflow: 'hidden', backgroundColor: '#3a2013' },
  framed: { borderRadius: 14, boxShadow: '0 0 0 5px #4b2b19, 0 0 0 7px #1f0f07, 0 12px 26px rgba(0,0,0,.6)' },

  // Il foglio di Nonno Gennaro: come la comanda, sotto il suo reggicomande.
  paper: { backgroundColor: C.cream, backgroundImage: G.paper, paddingTop: 22, paddingHorizontal: 14, gap: 9, alignItems: 'stretch' },
  card: { width: 340, borderRadius: 14, paddingTop: 18, paddingBottom: 18, paddingHorizontal: 18, gap: 14, boxShadow: '0 10px 22px rgba(0,0,0,.5)' },
  say: { flexDirection: 'row', gap: 11, alignItems: 'flex-start' },
  whoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  who: { color: C.tomato, fontFamily: F.display, fontSize: 16 },
  count: { color: C.wood, fontFamily: F.body, fontSize: 12, opacity: 0.8 },
  quote: { color: C.wood, fontFamily: F.bodyItalic, fontSize: 15, lineHeight: 19.5, minHeight: 39 },
  act: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 66 },
  left: { color: C.wood, fontFamily: F.bodyBold, fontSize: 12.5 },
  all: { color: C.basilDark, fontFamily: F.display, fontSize: 17 },
  wait: { color: C.wood, fontFamily: F.display, fontSize: 18, opacity: 0.75 },
  won: { position: 'absolute', bottom: 12, alignSelf: 'center', maxWidth: '92%', flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: C.saffron, backgroundImage: G.gold, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 13, borderBottomWidth: 3, borderBottomColor: C.saffronEdge, boxShadow: '0 5px 9px rgba(20,5,0,.5)' },
  wonL: { color: C.wood, fontFamily: F.bodyBold, fontSize: 11.5, opacity: 0.9 },
  wonT: { color: C.wood, fontFamily: F.display, fontSize: 17 },
});
const sheet = scaled(styles);
