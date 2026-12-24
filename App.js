import { memo, useEffect, useReducer, useRef, useState } from 'react';
import { View, Pressable, ScrollView, Share, StyleSheet, Animated, Easing, AccessibilityInfo, AppState, BackHandler, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one';
import { Nunito_600SemiBold, Nunito_600SemiBold_Italic, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import Svg, { Defs, RadialGradient, Stop, Rect, Path, Line } from 'react-native-svg';
import { Game } from './src/engine';
import { TOOLS, LOGS, RUSH_SECONDS, COAL_TURNS, levelFor } from './src/data';
import { C, F } from './src/theme';
import { Text, TextMax } from './src/Text';
import Board, { INSET_X, INSET_Y, cellFor } from './src/Board';
import Pizza from './src/Pizza';
import LevelMap from './src/Map';
import Settings from './src/Settings';
import Book from './src/Book';
import MiniGame, { QuickMini } from './src/MiniGame';
import { MINIS } from './src/minigames';
import Title, { Loading } from './src/Title';
import { loadProgress, saveProgress } from './src/save';
import { initSound, setEffects, setMusic, playMusic, stopMusic } from './src/sound';
import { initHaptics, setHaptics } from './src/haptic';
import { motion } from './src/motion';
import { useLayout } from './src/layout';
import { dailyStreak, dailyDone, untilTomorrow } from './src/progress';
import { Icon } from './src/icons';
import { Avatar } from './src/avatars';
import { qty, una, laSua, servita, midName } from './src/words';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Root />
    </SafeAreaProvider>
  );
}

// Luce calda del forno dietro la scacchiera.
const OvenGlow = memo(function OvenGlow({ width, height }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="42%" rx="60%" ry="45%">
          <Stop offset="0" stopColor={C.ovenGlow} stopOpacity="1" />
          <Stop offset="1" stopColor={C.oven} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill="url(#glow)" />
    </Svg>
  );
});

// Bordo inferiore della comanda: dentelli di carta strappata.
const TicketEdge = memo(function TicketEdge({ width }) {
  const n = Math.max(8, Math.round(width / 14)), w = width / n, h = 7;
  let d = `M0 0 L${width} 0`;
  for (let i = n; i > 0; i--) d += ` L${(i - 0.5) * w} ${h} L${(i - 1) * w} 0`;
  return (
    <Svg width={width} height={h} style={{ marginTop: -1 }} pointerEvents="none">
      <Path d={d + ' Z'} fill={C.cream} />
    </Svg>
  );
});

// Linea tratteggiata dove si strappa la comanda.
const Perforation = memo(function Perforation({ width }) {
  return (
    <Svg width={width} height={2} pointerEvents="none">
      <Line x1={0} y1={1} x2={width} y2={1} stroke={C.creamDark} strokeWidth={2} strokeDasharray="5 4" />
    </Svg>
  );
});

// Misura un elemento rispetto alla finestra; serve per far volare gli ingredienti fino alla pizza.
function useBox() {
  const ref = useRef(null);
  const [box, setBox] = useState(null);
  const onLayout = () => {
    const node = ref.current;
    if (node && node.measureInWindow) node.measureInWindow((x, y, w, h) => setBox({ x, y, w, h }));
  };
  return [ref, box, onLayout];
}

// Un ingrediente che vola dalla scacchiera alla pizza, con un piccolo arco.
function Fly({ e, from, to, onLand }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 620, delay: 140, easing: Easing.in(Easing.quad), useNativeDriver: true })
      .start(({ finished }) => finished && onLand());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- parte una volta sola, quando l'ingrediente compare
  }, []);
  const lift = 70, arc = [0, 0.71, 1, 0.71, 0];
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [from.x, to.x] });
  const translateY = v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: arc.map((a, i) => from.y + (to.y - from.y) * (i / 4) - lift * a) });
  const scale = v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [1, 1.35, 0.45] });
  return (
    <Animated.View style={[styles.fly, { transform: [{ translateX }, { translateY }, { scale }] }]}><Icon name={e.t} size={30} /></Animated.View>
  );
}

function FlyLayer({ effects, layer, board, pizza, onLand }) {
  const flies = effects.filter((e) => e.kind === 'fly');
  if (!flies.length || !layer || !board || !pizza) return null;
  const half = styles.fly.width / 2;
  const to = { x: pizza.x - layer.x + pizza.w / 2 - half, y: pizza.y - layer.y + pizza.h / 2 - half };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flies.map((e) => (
        <Fly
          key={e.id} e={e} to={to} onLand={onLand}
          from={{ x: board.x - layer.x + INSET_X + (e.c + 0.5) * board.cell - half, y: board.y - layer.y + INSET_Y + (e.r + 0.5) * board.cell - half }}
        />
      ))}
    </View>
  );
}

// Piccolo balzo ogni volta che `value` cambia; `big` lo rende più vistoso.
function useBump(value, big, enabled = true) {
  const sc = useState(() => new Animated.Value(1))[0];
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!enabled || motion.reduce) return;
    sc.setValue(big ? 1.35 : 1.18);
    Animated.spring(sc, { toValue: 1, speed: 18, bounciness: 12, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deve scattare solo quando cambia `value`
  }, [value]);
  return sc;
}

// Contamosse (o secondi, nell'ora di punta): salta a ogni cambio, pulsa quando ne restano pochi.
function Moves({ moves, low, label = 'mosse' }) {
  const bump = useBump(moves);
  const pulse = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    if (!low || motion.reduce) { pulse.setValue(1); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.08, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [low, pulse]);
  return (
    <Animated.View
      accessible accessibilityLabel={`${moves} ${label} rimaste`}
      style={[styles.moves, low && styles.movesLow, { transform: [{ scale: Animated.multiply(bump, pulse) }] }]}
    >
      <Text style={styles.movesN}>{moves}</Text>
      <Text style={styles.movesL}>{label}</Text>
    </Animated.View>
  );
}

const Goal = memo(function Goal({ icon, name, left, small }) {
  const sc = useBump(left, left === 0);
  return (
    <Animated.View
      accessible accessibilityLabel={left ? `${name}: ne mancano ${left}` : `${name}: fatto`}
      style={[styles.goal, small && styles.goalSmall, !left && styles.goalDone, { transform: [{ scale: sc }] }]}
    >
      <Icon name={icon} size={small ? 19 : 22} />
      {left ? <Text style={[styles.goalN, small && styles.goalNSmall]}>{left}</Text> : <Icon name="check" size={small ? 12 : 14} />}
    </Animated.View>
  );
});

// Traguardi appena raggiunti, nelle finestre di fine partita.
function Won({ list }) {
  if (!list || !list.length) return null;
  return (
    <View style={styles.wonBox}>
      {list.map((t, i) => (
        <Pop key={t.id} delay={900 + i * 250} style={styles.wonRow}>
          <Icon name={t.icon} size={28} />
          <View style={{ flex: 1 }}>
            <Text style={styles.wonL}>Traguardo raggiunto</Text>
            <Text style={styles.wonT}>{t.name}</Text>
          </View>
          <Text style={styles.reward}>+{t.coins}</Text><Icon name="coin" size={20} />
        </Pop>
      ))}
    </View>
  );
}

// Il cliente fa un saltello quando parla.
function Face({ face, talking }) {
  const sc = useBump(talking, true, !!talking);
  return (
    <Animated.View style={[styles.faceWrap, { transform: [{ scale: sc }] }]}>
      <Avatar id={face} size={48} />
    </Animated.View>
  );
}

// Compare con un balzo, dopo `delay` ms. Per stelle, pizza e finestre.
function Pop({ delay = 0, style, children }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(v, { toValue: 1, delay, speed: 14, bounciness: 12, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- animazione d'ingresso, una volta sola
  }, []);
  return <Animated.View style={[style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>{children}</Animated.View>;
}

// Carica salvataggio e caratteri, poi mostra la schermata iniziale, la mappa degli ordini o la partita.
function Root() {
  const [, rerender] = useReducer((x) => x + 1, 0);
  const [game] = useState(() => new Game(() => rerender(), saveProgress));
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState('title');
  const [mini, setMini] = useState(null); // mini gioco bonus aperto (il suo tipo)
  const [effects, setEffectsState] = useState(true);
  const [music, setMusicState] = useState(true);
  const heard = useRef({ effects: true, music: true }); // cosa era acceso prima di zittire tutto (vedi toggleSound)
  const [haptics, setHapticsState] = useState(true);
  const [fontsLoaded, fontError] = useFonts({ LilitaOne_400Regular, Nunito_600SemiBold, Nunito_600SemiBold_Italic, Nunito_800ExtraBold });
  const layout = useLayout();
  const { width, height } = layout;

  // All'avvio si carica il salvataggio; un ordine lasciato a metà si riprende dalla schermata iniziale.
  useEffect(() => {
    let alive = true;
    initSound().then((snd) => { if (alive) { setEffectsState(snd.effects); setMusicState(snd.music); } });
    initHaptics().then((on) => { if (alive) setHapticsState(on); });
    // Rispetta "Riduci movimento" delle impostazioni di accessibilità.
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { motion.reduce = !!on; }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => { motion.reduce = !!on; });
    loadProgress().then((saved) => {
      if (!alive) return;
      game.load(saved);
      setReady(true);
    });
    return () => { alive = false; if (sub && sub.remove) sub.remove(); };
  }, [game]);

  // Musica del menu su schermata iniziale e mappa; in partita la sceglie l'ordine (al momento di infornare).
  useEffect(() => {
    if (ready && screen !== 'game') playMusic(screen === 'mini' ? 'mini' : 'menu', screen === 'mini');
  }, [ready, screen]);

  // Tasto (o gesto) Indietro di Android: si torna alla schermata prima. Senza questo chiuderebbe il gioco, e basta
  // trascinare una tessera partendo dal bordo dello schermo per farlo scattare (vedi Game.back).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!ready || screen === 'title') return false; // dalla schermata iniziale si esce, come nelle altre app
      if (screen === 'map') setScreen('title');
      else if (screen === 'book') setScreen('map');
      else if (screen === 'game' && game.back() === 'map') { game.leave(); setScreen('map'); }
      return true;
    });
    return () => sub.remove();
  }, [ready, screen, game]);

  // Se i font non arrivano (es. senza rete sul web) si parte lo stesso con quelli di sistema.
  if (!ready || (!fontsLoaded && !fontError)) return <View style={styles.root}><Loading /></View>;

  const settings = {
    effects, music, haptics,
    toggleEffects: () => { setEffects(!effects); setEffectsState(!effects); },
    toggleMusic: () => { setMusic(!music); setMusicState(!music); },
    // L'altoparlante in partita: zittisce tutto, poi riaccende quello che era acceso.
    toggleSound: () => {
      const loud = effects || music, to = loud ? { effects: false, music: false } : heard.current;
      if (loud) heard.current = { effects, music };
      setEffects(to.effects); setEffectsState(to.effects);
      setMusic(to.music); setMusicState(to.music);
    },
    toggleHaptics: () => { setHaptics(!haptics); setHapticsState(!haptics); },
  };

  // Dalla mappa: un ordine, la pizza del giorno o l'ora di punta.
  // Se stavi già giocando proprio quello lo riprendi, altrimenti parte da capo.
  // Se l'ultima mossa sta ancora finendo (sei uscito a metà), si aspetta che la scacchiera sia ferma.
  const pick = async (mode, i) => {
    await game.idle();
    game.park(mode, i);
    if (mode === 'rush') game.startRush();
    else if (mode === 'daily') { if (!game.inProgress('daily')) game.startDaily(); }
    else if (!(game.inProgress('level') && game.lvlIdx === i)) game.startLevel(i);
    setScreen('game');
  };
  const toMap = () => { game.leave(); setScreen('map'); };
  // Mini gioco bonus dopo un ordine; finito, si passa al prossimo ordine.
  const openMini = (kind) => { game.leave(); setMini(kind); setScreen('mini'); };
  const closeMini = () => { stopMusic(); game.next(); setScreen('game'); setMini(null); };
  const playing = screen === 'game' && game.lvl;

  return (
    <SafeAreaView style={styles.root}>
      <OvenGlow width={width} height={height} />
      {screen === 'title' ? (
        <View style={{ flex: 1, width: layout.colW }}>
          <TextMax.Provider value={layout.textMax}>
          <Title
            layout={layout} game={game}
            onPlay={() => {
              if (game.inProgress('level') || game.inProgress('daily')) setScreen('game');
              else if (game.progress.unlocked === 0) pick('level', 0); // primo avvio: dritti al primo ordine
              else setScreen('map');
            }}
            onMap={() => setScreen('map')}
            onDaily={() => pick('daily')}
          />
          </TextMax.Provider>
        </View>
      ) : playing ? (
        <GameScreen game={game} onMap={toMap} onMini={openMini} settings={settings} />
      ) : screen === 'mini' && mini ? (
        <View style={{ flex: 1, width: layout.colW }}><MiniGame key={mini} kind={mini} game={game} onDone={closeMini} /></View>
      ) : screen === 'book' ? (
        <View style={{ flex: 1, width: layout.colW }}><Book game={game} onBack={() => setScreen('map')} cols={layout.mapCols} /></View>
      ) : (
        <View style={{ flex: 1, width: layout.colW }}><LevelMap game={game} onPick={pick} onBook={() => setScreen('book')} settings={settings} cols={layout.mapCols} /></View>
      )}
    </SafeAreaView>
  );
}

function GameScreen({ game, onMap, onMini, settings }) {
  const [layerRef, layerBox, onLayerLayout] = useBox();
  const [boardRef, boardBox, onBoardLayout] = useBox();
  const [pizzaRef, pizzaBox, onPizzaLayout] = useBox();
  const [bottomH, setBottomH] = useState(0);
  const [ticketW, setTicketW] = useState(0);
  const pizzaScale = useState(() => new Animated.Value(1))[0];
  const onLand = () => {
    pizzaScale.setValue(1.14);
    Animated.spring(pizzaScale, { toValue: 1, speed: 20, bounciness: 10, useNativeDriver: true }).start();
  };

  const layout = useLayout();
  const { boardW } = layout;
  const lvl = game.lvl;
  const talk = game.talk;
  const rush = game.mode === 'rush';
  const goals = game.goals();
  const coins = game.progress.coins;

  useEffect(() => { game.enter(); }, [game]);
  // Se esci dall'app o cambi scheda del browser, il gioco va in pausa da solo.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st !== 'active') game.pause(); });
    return () => sub.remove();
  }, [game]);

  const sound = settings.effects || settings.music;
  return (
    <>
      <TextMax.Provider value={layout.textMax}>
      <View ref={layerRef} onLayout={onLayerLayout} style={[styles.app, { width: layout.colW }]}>
        {/* In partita niente titolo: a sinistra i punti, a destra i comandi. */}
        <View style={styles.header}>
          <View style={styles.score} accessible accessibilityLabel={`${game.score} punti`}>
            <Text style={styles.scoreN}>{game.score}</Text>
            <Text style={styles.scoreL}>punti</Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => game.pause()} disabled={!game.canPause()} hitSlop={8}
              accessibilityRole="button" accessibilityLabel="Pausa"
              style={[styles.iconBtn, !game.canPause() && { opacity: 0.4 }]}
            >
              <Icon name="pause" size={16} />
            </Pressable>
            <Pressable onPress={onMap} hitSlop={8} accessibilityRole="button" accessibilityLabel="Torna agli ordini" style={styles.textBtn}>
              <Icon name="orders" size={20} />
              <Text style={styles.textBtnT}>Ordini</Text>
            </Pressable>
            <Pressable
              onPress={settings.toggleSound}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={sound ? 'Disattiva i suoni' : 'Attiva i suoni'}
              style={styles.iconBtn}
            >
              <Icon name={sound ? 'soundOn' : 'soundOff'} size={20} />
            </Pressable>
          </View>
        </View>

        {/* La comanda: un solo foglietto con il cliente, le mosse e gli ingredienti da mettere, strappato in fondo. */}
        <View onLayout={(e) => setTicketW(e.nativeEvent.layout.width)}>
        <View style={styles.order}>
          <View style={styles.orderTop}>
          <Face face={(talk && talk.face) || lvl.face} talking={talk ? talk.text : ''} />
          <View style={{ flex: 1 }}>
            {/* Cliente sopra, pizza sotto: insieme su una riga ("Quattro stagioni per il maresciallo") non ci stavano. */}
            <Text style={styles.orderNo} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{rush ? 'Ora di punta' : game.mode === 'daily' ? 'Pizza del giorno' : `Ordine ${game.lvlIdx + 1} · ${lvl.who}`}</Text>
            <Text style={styles.orderTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{rush ? 'Sala piena!' : lvl.pizza}</Text>
            <Text style={[styles.orderSay, talk && talk.hot && styles.hot]} numberOfLines={2}>{talk ? talk.text : lvl.hi}</Text>
          </View>
          {rush
            ? <Moves moves={game.timeLeft} label={game.timeLeft === 1 ? 'secondo' : 'secondi'} low={game.timeLeft <= 10 && !game.over} />
            : <Moves moves={game.moves} label={game.moves === 1 ? 'mossa' : 'mosse'} low={game.moves <= 3 && !game.over} />}
          </View>
          {!rush && (
            <>
              {ticketW > 0 && <Perforation width={ticketW - 24} />}
              <View style={styles.goalsRow}>
                {/* Etichetta sopra, tessere sotto su tutta la larghezza; con 6 o più si stringono e restano su una riga. */}
                <Text style={styles.boxL}>{goals.length > Object.keys(lvl.need).length ? 'Ordine' : 'Ingredienti'}</Text>
                <View style={styles.goals}>
                  {goals.map((g) => <Goal key={g.id} icon={g.icon} name={g.name} left={g.left} small={goals.length >= 6} />)}
                </View>
              </View>
            </>
          )}
        </View>
        {ticketW > 0 && <TicketEdge width={ticketW} />}
        </View>

        <View ref={boardRef} onLayout={onBoardLayout} style={{ alignSelf: 'center' }}>
          <Board game={game} width={boardW} />
        </View>

        {rush ? (
          <View style={styles.rushBox}>
            <Text style={styles.rushT}>Record: <Text style={styles.rushN}>{game.progress.rush}</Text> punti</Text>
            <Text style={styles.tip}>Niente ordine e niente mosse contate: fai più file che puoi prima che scada il tempo.</Text>
          </View>
        ) : (
          // La parte bassa prende l'altezza che resta e la pizza si adatta: più grande sui telefoni alti.
          <View style={styles.bottom} onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}>
            <Animated.View ref={pizzaRef} onLayout={onPizzaLayout} style={{ transform: [{ scale: pizzaScale }] }}>
              <Pizza size={Math.round(Math.max(layout.pizza, Math.min(layout.pizzaMax, layout.colW * 0.46, bottomH - 16)))} lvl={lvl} got={game.got} spots={game.spots} />
            </Animated.View>
            <View style={{ flex: 1, gap: 8 }}>
              {/* Attrezzi (coltello e forchetta): pulsanti di legno con il prezzo in gettoni; non consumano mosse. */}
              <View style={styles.tools}>
                <View style={styles.wallet} accessible accessibilityLabel={qty(coins, 'gettone', 'gettoni')}>
                  <Text style={styles.walletL}>Gettoni</Text>
                  <View style={styles.walletRow}><Icon name="coin" size={16} /><Text style={styles.coinsT}>{coins}</Text></View>
                </View>
                {Object.keys(TOOLS).map((k) => {
                  const tool = TOOLS[k], on = game.tool === k, poor = coins < tool.cost;
                  return (
                    <Pressable
                      key={k} onPress={() => game.selectTool(k)} hitSlop={4}
                      accessibilityRole="button" accessibilityState={{ selected: on, disabled: poor }}
                      accessibilityLabel={`${tool.n}, costa ${qty(tool.cost, 'gettone', 'gettoni')}. ${tool.tip}`}
                      style={({ pressed }) => [styles.tool, on && styles.toolOn, poor && styles.toolPoor, pressed && styles.toolPressed]}
                    >
                      <Icon name={tool.icon} size={28} />
                      <View style={[styles.price, on && styles.priceOn]}>
                        <Icon name="coin" size={11} />
                        <Text style={styles.priceT}>{tool.cost}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.tip, game.notice && styles.notice]}>
                {game.notice || (game.tool ? TOOLS[game.tool].tip : 'Trascina un ingrediente su uno vicino, oppure toccane due.')}
              </Text>
            </View>
          </View>
        )}

        <FlyLayer
          effects={game.effects} layer={layerBox} pizza={pizzaBox} onLand={onLand}
          board={boardBox && { ...boardBox, cell: cellFor(boardW) }}
        />
      </View>
      </TextMax.Provider>

      {game.modal && (game.modal.type === 'bell'
        ? <QuickMini key={'bell' + game.bells} kind={game.modal.kind} onEnd={(points) => game.bellDone(points)} />
        : <GameModal key={game.modal.type + game.lvlIdx} game={game} onMap={onMap} onMini={onMini} settings={settings} />)}
    </>
  );
}

function GameModal({ game, onMap, onMini, settings }) {
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const { lvl, modal } = game;
  const [shared, setShared] = useState(false);
  const [sure, setSure] = useState(false);
  let body;
  const toMap = (
    <Pressable onPress={onMap} style={styles.reset} hitSlop={8} accessibilityRole="button">
      <Text style={styles.resetT}>Torna agli ordini</Text>
    </Pressable>
  );

  const daily = game.mode === 'daily';
  if (modal.type === 'start' && game.mode === 'rush') {
    body = (
      <>
        <Avatar id={lvl.face} size={84} style={styles.bigIcon} />
        <Text style={styles.h2}>Ora di punta</Text>
        <Text style={styles.quote}>“{lvl.hi}”</Text>
        <Text style={styles.p}>Hai <Text style={styles.strong}>{RUSH_SECONDS} secondi</Text>. Record: <Text style={styles.strong}>{game.progress.rush}</Text> punti.</Text>
        <View style={styles.btns}><Btn label="Via!" onPress={() => game.begin()} /></View>
        {toMap}
      </>
    );
  } else if (modal.type === 'rush') {
    body = (
      <>
        <Icon name="timer" size={70} style={styles.bigIcon} />
        <Text style={styles.h2}>Tempo scaduto!</Text>
        <Text style={styles.p}><Text style={styles.strong}>{game.score} punti</Text>{modal.record ? '. Nuovo record!' : `. Record: ${game.progress.rush}.`}</Text>
        {modal.gained > 0 && (
          <View style={styles.rewardRow}>
            <View style={styles.rewardItem}><Text style={styles.reward}>+{modal.gained}</Text><Icon name="coin" size={20} /></View>
          </View>
        )}
        <Won list={modal.trophies} />
        <View style={styles.btns}>
          <Btn alt label={shared ? 'Condiviso!' : 'Condividi'} onPress={async () => {
            try { await Share.share({ message: game.shareText() }); setShared(true); } catch {}
          }} />
          <Btn label="Ancora!" onPress={() => game.retry()} />
        </View>
        {toMap}
      </>
    );
  } else if (modal.type === 'start') {
    body = (
      <>
        <Avatar id={lvl.face} size={layout.short ? 56 : 84} style={styles.bigIcon} />
        <Text style={styles.h2}>{daily ? `Pizza del giorno: ${lvl.pizza}` : `${lvl.who} ordina ${una(lvl)}`}</Text>
        <Text style={styles.quote}>“{lvl.hi}”</Text>
        <View style={styles.list}>
          {game.goals().map((g) => (
            <View key={g.id} style={styles.chip} accessible accessibilityLabel={`${g.name}: ${g.need}`}><Icon name={g.icon} size={22} /><Text style={styles.chipN}>{g.need}</Text></View>
          ))}
        </View>
        <Text style={styles.p}>Hai <Text style={styles.strong}>{game.moves} mosse</Text>.</Text>
        {game.gift > 0 && <Text style={[styles.small, styles.gift]}>{game.gift} in regalo: {midName(lvl.who)} ha visto che ci tieni.</Text>}
        {daily && <Text style={styles.small}>{dailyDone(game.progress, game.day)
          ? `Oggi l’hai già servita: puoi rigiocarla, ma gettoni e serie (${qty(dailyStreak(game.progress, game.day), 'giorno', 'giorni')}) li hai già presi. La prossima tra ${untilTomorrow()}.`
          : `Oggi è uguale per tutti. Servila per tenere viva la serie: ${qty(dailyStreak(game.progress, game.day), 'giorno', 'giorni')}.`}</Text>}
        {game.mode === 'level' && game.lvlIdx === 0 && (
          <View style={styles.help}>
            <Help icon="hand">Allinea 3 ingredienti uguali per metterli sulla pizza.</Help>
            <Help icon="fire"><Text style={styles.strong}>4 in fila</Text> accende il Forno: brucia una riga o colonna.</Help>
            <Help icon="pala"><Text style={styles.strong}>5 in fila o a L/T</Text> crea la Pala: scambiala con un ingrediente per prenderli tutti.</Help>
          </View>
        )}
        {game.mode === 'level' && game.lvlIdx === 1 && (
          <View style={styles.help}>
            <Help icon="coin">Ogni stella nuova vale un <Text style={styles.strong}>gettone</Text>, e anche battere un record. Sotto la scacchiera li spendi negli attrezzi.</Help>
            <Help icon="knife"><Text style={styles.strong}>Coltello</Text> (1 gettone): toglie un ingrediente.</Help>
            <Help icon="fork"><Text style={styles.strong}>Forchetta</Text> (2 gettoni): infilza una riga intera.</Help>
            <Help icon="burst">Scambia tra loro <Text style={styles.strong}>due speciali</Text> (Forni o Pale) per un effetto doppio.</Help>
          </View>
        )}
        {lvl.make ? (
          <View style={styles.help}>
            {lvl.make.fire ? <Help icon="fire">Il cliente vuole vedere <Text style={styles.strong}>{qty(lvl.make.fire, 'Forno', 'Forni')}</Text>: fai 4 in fila.</Help> : null}
            {lvl.make.pala ? <Help icon="pala">Il cliente vuole vedere <Text style={styles.strong}>{qty(lvl.make.pala, 'Pala', 'Pale')}</Text>: fai 5 in fila, o a L/T.</Help> : null}
          </View>
        ) : null}
        {(lvl.flour || lvl.dough || lvl.coal) ? (
          <View style={styles.help}>
            {lvl.flour ? <Help icon="flour"><Text style={styles.strong}>Infarinati</Text> ({lvl.flour}): non si spostano. Mettili in fila con gli altri per liberarli.</Help> : null}
            {lvl.dough ? <Help icon="dough"><Text style={styles.strong}>Impasto crudo</Text> ({lvl.dough}): non si sposta. Fai due file lì accanto per cuocerlo.{lvl.cook ? ' Stavolta va cotto tutto!' : ''}</Help> : null}
            {lvl.coal ? <Help icon="coal"><Text style={styles.strong}>Carbone</Text> ({lvl.coal}): una fila lì accanto lo toglie. Se per {COAL_TURNS} mosse non ne togli, si allarga.</Help> : null}
          </View>
        ) : null}
        {game.parked && game.mode !== 'rush' && (
          <Text style={[styles.small, styles.warn]}>Hai lasciato a metà “{parkedName(game.parked)}”: se inforni questa, quella partita si perde.</Text>
        )}
        <View style={styles.btns}><Btn label="Inforna!" onPress={() => game.begin()} /></View>
        {toMap}
      </>
    );
  } else if (modal.type === 'pause') {
    body = (
      <>
        <View style={styles.pauseIcon}><Icon name="pause" size={40} /></View>
        <Text style={styles.h2}>Pausa</Text>
        <Text style={styles.p}>
          {game.mode === 'rush'
            ? <>Restano <Text style={styles.strong}>{game.timeLeft} secondi</Text>, {game.score} punti.</>
            : <>{lvl.who} aspetta {laSua(lvl)}: {game.moves === 1 ? 'ti resta' : 'ti restano'} <Text style={styles.strong}>{qty(game.moves, 'mossa', 'mosse')}</Text>.</>}
        </Text>
        <View style={styles.btns}><Btn label="Continua" onPress={() => game.unpause()} /></View>
        <Settings settings={settings} paper />
        <Pressable
          onPress={() => { if (sure) game.retry(); else setSure(true); }}
          style={styles.reset} hitSlop={8} accessibilityRole="button"
        >
          <Text style={[styles.resetT, sure && styles.resetHot]}>{sure ? 'Sicuro? Tocca ancora per ricominciare' : 'Ricomincia questo ordine'}</Text>
        </Pressable>
        {toMap}
      </>
    );
  } else if (modal.type === 'resume') {
    body = (
      <>
        <Avatar id={lvl.face} size={84} style={styles.bigIcon} />
        <Text style={styles.h2}>Bentornato!</Text>
        <Text style={styles.p}>{lvl.who} aspetta ancora {laSua(lvl)}.</Text>
        <View style={styles.list}>
          {game.goals().map((g) => (
            <View key={g.id} style={[styles.chip, !g.left && styles.chipDone]}><Icon name={g.icon} size={22} />{g.left ? <Text style={styles.chipN}>{g.left}</Text> : <Icon name="check" size={14} />}</View>
          ))}
        </View>
        <Text style={styles.p}>{game.moves === 1 ? 'Ti resta' : 'Ti restano'} <Text style={styles.strong}>{qty(game.moves, 'mossa', 'mosse')}</Text>.</Text>
        <View style={styles.btns}><Btn label="Continua" onPress={() => game.begin()} /></View>
        {toMap}
      </>
    );
  } else if (modal.type === 'win') {
    body = (
      <>
        <Text style={styles.h2}>{servita(lvl)}!</Text>
        <Pop delay={150} style={{ alignSelf: 'center', marginVertical: 6 }}>
          <Pizza size={layout.pizzaFinal} lvl={lvl} got={game.got} spots={game.spots} seed={game.lvlIdx} final />
        </Pop>
        <View style={styles.starsRow}>
          {[0, 1, 2].map((i) => (
            <Pop key={i} delay={500 + i * 220}><Icon name={i < modal.stars ? 'star' : 'starEmpty'} size={38} /></Pop>
          ))}
        </View>
        <Text style={styles.quote}>“{lvl.win}”</Text>
        <Text style={styles.small}>Mosse avanzate: {modal.left + modal.gifts}{modal.gifts > 0 ? `, di cui ${modal.gifts} ${modal.gifts === 1 ? 'regalata' : 'regalate'}` : ''} (+{modal.bonus} punti). Totale {game.score} punti.{modal.record ? ' Nuovo record!' : ''}</Text>
        {(modal.gained > 0 || modal.streak > 0) && (
          <View style={styles.rewardRow}>
            {modal.gained > 0 && <View style={styles.rewardItem}><Text style={styles.reward}>+{modal.gained}</Text><Icon name="coin" size={20} /></View>}
            {modal.streak > 0 && <View style={styles.rewardItem}><Icon name="calendar" size={20} /><Text style={styles.reward}>Serie: {modal.streak} {modal.streak === 1 ? 'giorno' : 'giorni'}</Text></View>}
          </View>
        )}
        <Won list={modal.trophies} />
        {modal.mini && <Text style={styles.small}>Hai servito {game.lvlIdx + 1} ordini: c’è un mini gioco bonus, “{MINIS[modal.mini].name}”.</Text>}
        <View style={styles.btns}>
          <Btn alt label={shared ? 'Condiviso!' : 'Condividi'} onPress={async () => {
            try { await Share.share({ message: game.shareText() }); setShared(true); } catch {}
          }} />
          {daily ? <Btn label="Vai agli ordini" onPress={onMap} />
            : modal.mini ? <Btn icon={MINIS[modal.mini].icon} label="Bonus!" onPress={() => onMini(modal.mini)} />
              : <Btn label="Prossimo ordine" onPress={() => game.next()} />}
        </View>
        {modal.mini && (
          <Pressable onPress={() => game.next()} style={styles.reset} hitSlop={8} accessibilityRole="button">
            <Text style={styles.resetT}>Salta il bonus</Text>
          </Pressable>
        )}
        {!daily && toMap}
      </>
    );
  } else {
    body = (
      <>
        <Avatar id={lvl.face} mood="angry" size={84} style={styles.bigIcon} />
        <Text style={styles.h2}>{lvl.who} se n’è {lvl.she ? 'andata' : 'andato'}</Text>
        <Text style={styles.quote}>“{lvl.lose}”</Text>
        <View style={styles.list}>
          {game.goals().filter((g) => g.left).map((g) => (
            <View key={g.id} style={styles.chip}><Icon name={g.icon} size={22} /><Text style={styles.chipN}>{g.left === 1 ? 'manca' : 'mancano'} {g.left}</Text></View>
          ))}
        </View>
        <Won list={modal.trophies} />
        {/* Riprova è la strada principale: grande e da solo. La legna, se te la puoi permettere, viene dopo. */}
        {modal.gift > 0 && <Text style={[styles.small, styles.gift]}>Però ha visto che ci tieni: {modal.gift} mosse in più.</Text>}
        <View style={styles.btns}><Btn big label="Riprova" onPress={() => game.retry()} /></View>
        <View style={styles.logs}>
          <Text style={styles.small}>
            {game.canAddLogs()
              ? `Oppure continua: hai ${qty(game.progress.coins, 'gettone', 'gettoni')}, e con un po’ di legna il forno regge ancora ${LOGS.moves} mosse.`
              : `La legna per ${LOGS.moves} mosse in più costa ${LOGS.cost} gettoni: li guadagni con le stelle nuove.`}
          </Text>
          {game.canAddLogs() && <View style={styles.btns}><Btn alt icon={LOGS.icon} label={`+${LOGS.moves} mosse (${qty(LOGS.cost, 'gettone', 'gettoni')})`} onPress={() => game.addLogs()} /></View>}
        </View>
        {toMap}
      </>
    );
  }

  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => { Animated.spring(v, { toValue: 1, speed: 16, bounciness: 7, useNativeDriver: true }).start(); }, [v]);
  return (
    <Animated.View style={[styles.overlay, { opacity: v, paddingTop: 18 + insets.top, paddingBottom: 18 + insets.bottom }]}>
      <Animated.View style={[styles.card, { maxWidth: layout.cardMax, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }] }]}>
        {/* Sui telefoni piccoli una finestra lunga (ordini con tanti ostacoli) scorre invece di uscire dallo schermo. */}
        <ScrollView style={styles.cardScroll} contentContainerStyle={[styles.cardIn, layout.short && styles.cardInShort]} bounces={false} showsVerticalScrollIndicator={false}>
          {body}
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

function Btn({ label, onPress, alt, icon, big }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.btn, alt && styles.btnAlt, big && styles.btnBig, pressed && styles.btnPressed]}>
      {icon && <Icon name={icon} size={24} />}
      <Text style={[styles.btnT, alt && { color: C.wood }, big && styles.btnTBig]}>{label}</Text>
    </Pressable>
  );
}

// Riga dei consigli: icona disegnata a sinistra, testo a destra.
function Help({ icon, children }) {
  return (
    <View style={styles.helpRow}>
      <Icon name={icon} size={22} />
      <Text style={[styles.helpT, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

// Nome della partita parcheggiata (vedi Game.park), per l'avviso nella finestra di inizio.
const parkedName = (cur) => (cur.mode === 'daily' ? 'pizza del giorno' : levelFor(cur.lvlIdx).pizza);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.oven, alignItems: 'center' },
  app: { flex: 1, paddingHorizontal: 12, paddingTop: 6, gap: 10 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,.3)', alignItems: 'center', justifyContent: 'center' },
  textBtn: { height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,.3)', flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 9, paddingRight: 12 },
  textBtnT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 14 },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: 4, backgroundColor: 'rgba(0,0,0,.3)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  scoreN: { color: C.saffron, fontFamily: F.display, fontSize: 18 },
  scoreL: { color: C.cream, fontFamily: F.body, fontSize: 12, opacity: 0.8 },

  // La comanda: un foglietto di carta con il cliente, la richiesta e il contamosse.
  order: { backgroundColor: C.cream, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 8, paddingBottom: 6, paddingHorizontal: 12, gap: 6 },
  orderTop: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
  goalsRow: { gap: 3 },
  faceWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.creamDark, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  orderNo: { color: C.tomato, fontFamily: F.bodyBold, fontSize: 11 },
  orderTitle: { color: C.wood, fontFamily: F.display, fontSize: 17, marginTop: -1 },
  orderSay: { color: C.wood, fontFamily: F.bodyItalic, fontSize: 13, opacity: 0.8, lineHeight: 17, minHeight: 34 }, // sempre 2 righe: la scacchiera non salta
  hot: { color: C.tomato, opacity: 1, fontFamily: F.bodyBold },
  moves: { backgroundColor: C.tomato, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center', minWidth: 60, borderBottomWidth: 3, borderBottomColor: C.tomatoDark },
  movesLow: { backgroundColor: C.saffron, borderBottomColor: C.saffronDark },
  movesN: { color: '#fff', fontFamily: F.display, fontSize: 26, lineHeight: 28, includeFontPadding: false },
  movesL: { color: '#fff', fontFamily: F.bodyBold, fontSize: 10, marginTop: -2 },

  bottom: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 6 },
  // La comanda degli ingredienti: carta, testo scuro. Gli attrezzi invece sono legno: non si confondono.
  boxL: { color: C.tomato, fontFamily: F.bodyBold, fontSize: 11.5, lineHeight: 14 },
  goals: { flexDirection: 'row', gap: 5 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: C.creamDark, borderRadius: 9, paddingLeft: 3, paddingRight: 7, paddingVertical: 2, minHeight: 28 },
  goalSmall: { gap: 2, paddingLeft: 2, paddingRight: 5, minHeight: 26 },
  goalDone: { backgroundColor: C.basil },
  goalN: { color: C.wood, fontFamily: F.display, fontSize: 16, includeFontPadding: false },
  goalNSmall: { fontSize: 14 },
  // Attrezzi del pizzaiolo: pulsanti quadrati di legno con il cartellino del prezzo, e il borsellino dei gettoni.
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wallet: { gap: 1 },
  walletL: { color: C.cream, fontFamily: F.bodyBold, fontSize: 12, opacity: 0.75 },
  walletRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  coinsT: { color: C.saffron, fontFamily: F.display, fontSize: 17, includeFontPadding: false },
  tool: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: C.woodLight, borderRadius: 12, borderWidth: 2, borderColor: C.woodEdge, borderBottomWidth: 4, borderBottomColor: '#4e2f1a' },
  toolOn: { backgroundColor: C.saffron, borderColor: '#fff', borderBottomColor: C.saffronDark },
  toolPoor: { opacity: 0.35 },
  toolPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  price: { position: 'absolute', right: -7, bottom: -7, flexDirection: 'row', alignItems: 'center', gap: 1, backgroundColor: C.wood, borderRadius: 999, paddingHorizontal: 4, paddingVertical: 1, borderWidth: 1.5, borderColor: C.saffron },
  priceOn: { backgroundColor: C.tomato },
  priceT: { color: C.saffron, fontFamily: F.display, fontSize: 12, includeFontPadding: false },
  wonBox: { alignSelf: 'stretch', gap: 6, marginTop: 8 },
  wonRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.saffron, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, borderBottomWidth: 3, borderBottomColor: C.saffronDark },
  wonL: { color: C.wood, fontFamily: F.body, fontSize: 11, opacity: 0.8 },
  wonT: { color: C.wood, fontFamily: F.display, fontSize: 16 },
  rushBox: { gap: 6, paddingHorizontal: 4 },
  rushT: { color: C.cream, fontFamily: F.body, fontSize: 16 },
  rushN: { color: C.saffron, fontFamily: F.display, fontSize: 20 },
  rewardRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 14, marginTop: 6 },
  rewardItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  reward: { color: C.basilDark, fontFamily: F.display, fontSize: 17, textAlign: 'center' },
  tip: { color: C.cream, fontFamily: F.body, opacity: 0.6, fontSize: 12, lineHeight: 16 },
  notice: { color: C.saffron, fontFamily: F.bodyBold, opacity: 1 },

  // Copre tutto lo schermo, barre comprese: sotto non si deve poter toccare niente.
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(20,10,5,.8)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  card: { backgroundColor: C.cream, borderRadius: 24, width: '100%', maxWidth: 360, maxHeight: '100%', overflow: 'hidden', borderBottomWidth: 6, borderBottomColor: C.creamDark },
  cardScroll: { flexGrow: 0 },
  cardIn: { padding: 22 },
  cardInShort: { padding: 16 },
  bigIcon: { alignSelf: 'center' },
  pauseIcon: { alignSelf: 'center', width: 64, height: 64, borderRadius: 32, backgroundColor: C.tomato, alignItems: 'center', justifyContent: 'center' },
  h2: { color: C.wood, fontFamily: F.display, fontSize: 24, textAlign: 'center', marginVertical: 4, lineHeight: 28 },
  p: { color: C.wood, fontFamily: F.body, fontSize: 15, textAlign: 'center', marginVertical: 4 },
  quote: { color: C.wood, fontFamily: F.bodyItalic, fontSize: 15, textAlign: 'center', marginVertical: 4, opacity: 0.85 },
  small: { color: C.wood, fontFamily: F.body, fontSize: 13, textAlign: 'center', opacity: 0.7, marginTop: 2 },
  warn: { color: C.tomatoDark, opacity: 1, fontFamily: F.bodyBold },
  gift: { color: C.basilDark, opacity: 1, fontFamily: F.bodyBold },
  strong: { fontFamily: F.bodyBold },
  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginVertical: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.creamDark, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  chipDone: { backgroundColor: '#b9dcae' },
  chipN: { color: C.wood, fontFamily: F.display, fontSize: 15, includeFontPadding: false },
  help: { backgroundColor: '#f6e7cc', borderRadius: 14, padding: 12, marginTop: 8, gap: 6 },
  helpRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  helpT: { color: C.wood, fontFamily: F.body, fontSize: 13.5, lineHeight: 18 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 2 },
  fly: { position: 'absolute', left: 0, top: 0, width: 30, height: 30 },
  // Se con il testo ingrandito non ci stanno in fila, il pulsante principale (l'ultimo) va sopra e non sotto.
  btns: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 14, flexWrap: 'wrap-reverse' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.tomato, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 11, borderBottomWidth: 4, borderBottomColor: C.tomatoDark },
  btnAlt: { backgroundColor: C.saffron, borderBottomColor: C.saffronDark },
  btnBig: { paddingHorizontal: 48, paddingVertical: 15, borderRadius: 20, borderBottomWidth: 5 },
  btnTBig: { fontSize: 26 },
  logs: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(59,36,23,.15)' },
  btnPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 1 },
  btnT: { color: '#fff', fontFamily: F.display, fontSize: 18, letterSpacing: 0.3 },
  reset: { alignSelf: 'center', marginTop: 12, padding: 4 },
  resetHot: { color: C.tomato, opacity: 1, fontFamily: F.bodyBold },
  resetT: { color: C.wood, fontFamily: F.body, opacity: 0.6, fontSize: 13, textDecorationLine: 'underline' },
});
