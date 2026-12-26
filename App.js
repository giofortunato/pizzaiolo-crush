import { memo, useEffect, useReducer, useRef, useState } from 'react';
import { View, Pressable, ScrollView, Share, StyleSheet, Animated, Easing, AccessibilityInfo, AppState, BackHandler, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one';
import { Nunito_600SemiBold, Nunito_600SemiBold_Italic, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { Game } from './src/engine';
import { TOOLS, LOGS, RUSH_SECONDS, COAL_TURNS, CAT_NAPS, levelFor } from './src/data';
import { C, F, G } from './src/theme';
import { Text, TextMax } from './src/Text';
import Board, { INSET_X, INSET_Y, cellFor } from './src/Board';
import Pizza from './src/Pizza';
import LevelMap from './src/Map';
import Settings from './src/Settings';
import Book from './src/Book';
import Place from './src/Place';
import { Face, Pop, useBump } from './src/Face';
import MiniGame, { QuickMini } from './src/MiniGame';
import { MINIS } from './src/minigames';
import Title, { Loading } from './src/Title';
import Btn, { Enamel } from './src/Btn';
import { Backdrop, Counter, Perforation, Rail, RailShade, TicketEdge } from './src/Scene';
import { Head, Plate, Served, Sign } from './src/Window';
import { preload } from './src/preload';
import { loadProgress, saveProgress } from './src/save';
import { initSound, setEffects, setMusic, playMusic, stopMusic } from './src/sound';
import { initHaptics, setHaptics } from './src/haptic';
import { motion } from './src/motion';
import { useLayout } from './src/layout';
import { scaled } from './src/sheet';
import { dailyStreak, dailyDone, untilTomorrow, nextWork, canWork, freeStars } from './src/progress';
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
    <Animated.View style={[styles.fly, { transform: [{ translateX }, { translateY }, { scale }] }]}><Icon name={e.t} size={34} /></Animated.View>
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

// Gli stili di questo file alla misura dello schermo, e di quanto sono ingranditi (serve per le icone).
function useSheet() {
  const { k } = useLayout();
  return [sheet(k), k];
}

// Contamosse (o secondi, nell'ora di punta): salta a ogni cambio, pulsa quando ne restano pochi.
function Moves({ moves, low, label = 'mosse' }) {
  const [styles] = useSheet();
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
      <Enamel r={14} />
      <Text style={[styles.movesN, low && styles.movesInk]}>{moves}</Text>
      <Text style={[styles.movesL, low && styles.movesInk]}>{label}</Text>
    </Animated.View>
  );
}

const Goal = memo(function Goal({ icon, name, left, small }) {
  const [styles, k] = useSheet();
  const sc = useBump(left, left === 0);
  return (
    <Animated.View
      accessible accessibilityLabel={left ? `${name}: ne mancano ${left}` : `${name}: fatto`}
      style={[styles.goal, small && styles.goalSmall, !left && styles.goalDone, { transform: [{ scale: sc }] }]}
    >
      <Icon name={icon} size={(small ? 21 : 27) * k} />
      {left ? <Text style={[styles.goalN, small && styles.goalNSmall]}>{left}</Text> : <Icon name="check" size={(small ? 12 : 14) * k} />}
    </Animated.View>
  );
});

// Traguardi appena raggiunti, nelle finestre di fine partita.
function Won({ list }) {
  const [styles, k] = useSheet();
  if (!list || !list.length) return null;
  return (
    <View style={styles.wonBox}>
      {list.map((t, i) => (
        <Pop key={t.id} delay={900 + i * 250} style={styles.wonRow}>
          <Icon name={t.icon} size={34 * k} />
          <View style={{ flex: 1 }}>
            <Text style={styles.wonL}>Traguardo raggiunto</Text>
            <Text style={styles.wonT}>{t.name}</Text>
          </View>
          <Text style={styles.reward}>+{t.coins}</Text><Icon name="coin" size={24 * k} />
        </Pop>
      ))}
    </View>
  );
}

// Carica salvataggio e caratteri, poi mostra la schermata iniziale, la mappa degli ordini o la partita.
function Root() {
  const [, rerender] = useReducer((x) => x + 1, 0);
  const [game] = useState(() => new Game(() => rerender(), saveProgress));
  const [ready, setReady] = useState(false);
  const [artReady, setArtReady] = useState(false);
  const [screen, setScreen] = useState('title');
  const [mini, setMini] = useState(null); // mini gioco bonus aperto (il suo tipo)
  const [effects, setEffectsState] = useState(true);
  const [music, setMusicState] = useState(true);
  const heard = useRef({ effects: true, music: true }); // cosa era acceso prima di zittire tutto (vedi toggleSound)
  const [haptics, setHapticsState] = useState(true);
  const [fontsLoaded, fontError] = useFonts({ LilitaOne_400Regular, Nunito_600SemiBold, Nunito_600SemiBold_Italic, Nunito_800ExtraBold });
  const layout = useLayout();

  // All'avvio si carica il salvataggio; un ordine lasciato a metà si riprende dalla schermata iniziale.
  useEffect(() => {
    let alive = true;
    initSound().then((snd) => { if (alive) { setEffectsState(snd.effects); setMusicState(snd.music); } });
    preload().then(() => { if (alive) setArtReady(true); });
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

  // Si comincia quando c'è tutto. Se i font non arrivano (es. senza rete sul web) si parte lo stesso con quelli di sistema.
  const shown = ready && artReady && (fontsLoaded || !!fontError);
  // Musica del menu su schermata iniziale e mappa; in partita la sceglie l'ordine (al momento di infornare).
  // Non prima che si veda qualcosa: sul web è il file più pesante, e scaricarla subito fa aspettare il resto.
  useEffect(() => {
    if (shown && screen !== 'game') playMusic(screen === 'mini' ? 'mini' : 'menu', screen === 'mini');
  }, [shown, screen]);

  // Tasto (o gesto) Indietro di Android: si torna alla schermata prima. Senza questo chiuderebbe il gioco, e basta
  // trascinare una tessera partendo dal bordo dello schermo per farlo scattare (vedi Game.back).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!ready || screen === 'title') return false; // dalla schermata iniziale si esce, come nelle altre app
      if (screen === 'map') setScreen('title');
      else if (screen === 'book' || screen === 'place') setScreen('map');
      else if (screen === 'game' && game.back() === 'map') { game.leave(); setScreen('map'); }
      return true;
    });
    return () => sub.remove();
  }, [ready, screen, game]);

  if (!shown) return <View style={styles.root}><Loading /></View>;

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
  // La pizzeria da rimettere a nuovo: dagli ordini, o a fine ordine. Da lì "Gioca" porta al prossimo ordine (o a quello in corso).
  const openPlace = () => { if (screen === 'game') game.leave(); setScreen('place'); };
  const playing = screen === 'game' && game.lvl;

  return (
    <SafeAreaView style={styles.root}>
      <Backdrop table={screen === 'book'} />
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
        <GameScreen game={game} onMap={toMap} onMini={openMini} onPlace={openPlace} settings={settings} />
      ) : screen === 'mini' && mini ? (
        <View style={{ flex: 1, width: layout.colW }}><MiniGame key={mini} kind={mini} game={game} onDone={closeMini} /></View>
      ) : screen === 'book' ? (
        <View style={{ flex: 1, width: layout.colW }}><Book game={game} onBack={() => setScreen('map')} layout={layout} /></View>
      ) : screen === 'place' ? (
        <View style={{ flex: 1, width: layout.width }}><Place game={game} onBack={() => setScreen('map')} onPlay={() => pick('level', game.inProgress('level') ? game.lvlIdx : game.progress.unlocked)} layout={layout} /></View>
      ) : (
        <View style={{ flex: 1, width: layout.colW }}><LevelMap game={game} onPick={pick} onBook={() => setScreen('book')} onPlace={openPlace} settings={settings} layout={layout} /></View>
      )}
    </SafeAreaView>
  );
}

function GameScreen({ game, onMap, onMini, onPlace, settings }) {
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

  const layout = useLayout(), insets = useSafeAreaInsets(), [styles, k] = useSheet();
  const { boardW } = layout, side = (layout.width - layout.colW) / 2 + 12; // `side`: quanto manca dal contenuto al bordo dello schermo
  // Riggiole sul fronte del banco: occupano la striscia in fondo, dove i telefoni hanno la barra; sugli schermi bassi non c'è posto.
  const front = insets.bottom ? insets.bottom + 4 : layout.short ? 0 : 16;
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
      <View ref={layerRef} onLayout={onLayerLayout} style={[styles.app, { width: layout.colW, paddingHorizontal: 12, paddingTop: 6, gap: layout.short ? 8 : 10 }]}>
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
              <Icon name="pause" size={16 * k} />
            </Pressable>
            <Pressable onPress={onMap} hitSlop={8} accessibilityRole="button" accessibilityLabel="Torna agli ordini" style={styles.textBtn}>
              <Icon name="orders" size={20 * k} />
              <Text style={styles.textBtnT}>Ordini</Text>
            </Pressable>
            <Pressable
              onPress={settings.toggleSound}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={sound ? 'Disattiva i suoni' : 'Attiva i suoni'}
              style={styles.iconBtn}
            >
              <Icon name={sound ? 'soundOn' : 'soundOff'} size={20 * k} />
            </Pressable>
          </View>
        </View>

        {/* La comanda: un solo foglietto con il cliente, le mosse e gli ingredienti da mettere, infilato nel reggicomande e strappato in fondo. */}
        <View style={styles.ticket} onLayout={(e) => setTicketW(e.nativeEvent.layout.width)}>
        <View style={styles.order}>
          <RailShade />
          <View style={styles.orderTop}>
          <Face face={(talk && talk.face) || lvl.face} mood={talk && talk.face ? 'angry' : game.mood()} talking={talk ? talk.text : ''} />
          <View style={{ flex: 1 }}>
            {/* Cliente sopra, pizza sotto: insieme su una riga ("Quattro stagioni per il maresciallo") non ci stavano. */}
            <Text style={styles.orderNo} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{rush ? 'Ora di punta' : game.mode === 'daily' ? 'Pizza del giorno' : `Ordine ${game.lvlIdx + 1} · ${lvl.who}`}</Text>
            <Text style={styles.orderTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{rush ? 'Sala piena!' : lvl.pizza}</Text>
            <Text style={[styles.orderSay, talk && talk.hot && styles.hot, talk && talk.loud && styles.loud]} numberOfLines={2}>{talk ? talk.text : lvl.hi}</Text>
          </View>
          {rush
            ? <Moves moves={game.timeLeft} label={game.timeLeft === 1 ? 'secondo' : 'secondi'} low={game.timeLeft <= 10 && !game.over} />
            : <Moves moves={game.moves} label={game.moves === 1 ? 'mossa' : 'mosse'} low={game.moves <= 3 && !game.over} />}
          </View>
          {!rush && (
            <>
              {ticketW > 0 && <Perforation width={ticketW - 24 * k} />}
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
        <Rail side={side} />
        </View>

        {/* Dal bordo del tagliere in giù c'è il banco di marmo, con la pizza e gli attrezzi. */}
        {/* Se la comanda cambia altezza il banco si sposta: si rimisurano tagliere e pizza, da cui partono e arrivano gli ingredienti in volo. */}
        <View style={[styles.table, { gap: layout.short ? 8 : 10 }]} onLayout={() => { onBoardLayout(); onPizzaLayout(); }}>
        <Counter top={boardW - 22} side={side} below={insets.bottom} tiles={front} width={layout.width} />
        <View ref={boardRef} onLayout={onBoardLayout} style={{ alignSelf: 'center' }}>
          <Board game={game} width={boardW} />
        </View>

        {rush ? (
          // Niente pizza da comporre: sul banco c'è la lavagna con il record.
          <View style={[styles.rushBox, { paddingBottom: front - insets.bottom }]}>
            <View style={styles.slate}>
              <Text style={styles.slateT}>Record: <Text style={styles.slateN}>{game.progress.rush}</Text> punti</Text>
              <Text style={styles.slateS}>Niente ordine e niente mosse contate: fai più file che puoi prima che scada il tempo.</Text>
            </View>
          </View>
        ) : (
          // La parte bassa prende l'altezza che resta e la pizza si adatta: più grande sui telefoni alti.
          <View style={[styles.bottom, { marginBottom: Math.max(4, front - insets.bottom) }]} onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}>
            <Animated.View ref={pizzaRef} onLayout={onPizzaLayout} style={{ transform: [{ scale: pizzaScale }] }}>
              <Pizza size={Math.round(Math.max(layout.pizza, Math.min(layout.pizzaMax, layout.colW * 0.46, bottomH - 8)))} lvl={lvl} got={game.got} spots={game.spots} />
            </Animated.View>
            <View style={{ flex: 1, gap: 8 * k }}>
              {/* Attrezzi (coltello e forchetta), con il prezzo in gettoni: non consumano mosse. */}
              <View style={styles.tools}>
                <View style={styles.wallet} accessible accessibilityLabel={qty(coins, 'gettone', 'gettoni')}>
                  <Text style={styles.walletL}>Gettoni</Text>
                  <View style={styles.walletRow}><Icon name="coin" size={22 * k} /><Text style={styles.coinsT}>{coins}</Text></View>
                </View>
                {Object.keys(TOOLS).map((id) => {
                  const tool = TOOLS[id], on = game.tool === id, poor = coins < tool.cost;
                  return (
                    <Pressable
                      key={id} onPress={() => game.selectTool(id)} hitSlop={4}
                      accessibilityRole="button" accessibilityState={{ selected: on, disabled: poor }}
                      accessibilityLabel={`${tool.n}, costa ${qty(tool.cost, 'gettone', 'gettoni')}. ${tool.tip}`}
                      style={({ pressed }) => [styles.tool, on && styles.toolOn, poor && styles.toolPoor, pressed && styles.toolPressed]}
                    >
                      <Icon name={tool.icon} size={36 * k} />
                      <View style={[styles.price, on && styles.priceOn]}>
                        <Icon name="coin" size={14 * k} />
                        <Text style={styles.priceT}>{tool.cost}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.tip, !layout.short && !layout.wide && styles.tip3, game.notice && styles.notice]}>
                {game.notice || (game.tool ? TOOLS[game.tool].tip : 'Trascina un ingrediente su uno vicino, oppure toccane due.')}
              </Text>
            </View>
          </View>
        )}
        </View>

        <FlyLayer
          effects={game.effects} layer={layerBox} pizza={pizzaBox} onLand={onLand}
          board={boardBox && { ...boardBox, cell: cellFor(boardW) }}
        />
      </View>
      </TextMax.Provider>

      {game.modal && (game.modal.type === 'bell'
        ? <QuickMini key={'bell' + game.bells} kind={game.modal.kind} onEnd={(points) => game.bellDone(points)} />
        : <GameModal key={game.modal.type + game.lvlIdx} game={game} onMap={onMap} onMini={onMini} onPlace={onPlace} settings={settings} />)}
    </>
  );
}

function GameModal({ game, onMap, onMini, onPlace, settings }) {
  const layout = useLayout(), insets = useSafeAreaInsets(), [styles, k] = useSheet();
  const { lvl, modal } = game, { make = {} } = lvl, pad = (layout.short ? 16 : 22) * k, face = (layout.short ? 56 : 84) * k;
  const [shared, setShared] = useState(false);
  const [sure, setSure] = useState(false);
  const [room, setRoom] = useState(0), [tall, setTall] = useState(0); // quanto spazio c'è e quanto ne serve, vedi `foot`
  let body, foot = null; // `foot`: i pulsanti che restano in fondo alla finestra mentre il resto scorre
  const toMap = (
    <Pressable onPress={onMap} style={styles.reset} hitSlop={8} accessibilityRole="button">
      <Text style={styles.resetT}>Torna agli ordini</Text>
    </Pressable>
  );

  const daily = game.mode === 'daily';
  if (modal.type === 'start' && game.mode === 'rush') {
    body = (
      <>
        <Head pad={pad} small={layout.short}><Avatar id={lvl.face} size={face} /></Head>
        <Text style={styles.h2}>Ora di punta</Text>
        <Text style={styles.quote}>“{lvl.hi}”</Text>
        <Text style={styles.p}>Hai <Text style={styles.strong}>{RUSH_SECONDS} secondi</Text>. Record: <Text style={styles.strong}>{game.progress.rush}</Text> punti.</Text>
        <View style={styles.btns}><Btn size="l" label="Via!" onPress={() => game.begin()} /></View>
        {toMap}
      </>
    );
  } else if (modal.type === 'rush') {
    body = (
      <>
        <Head pad={pad} small={layout.short}><Icon name="timer" size={(layout.short ? 48 : 72) * k} /></Head>
        <Text style={styles.h2}>Tempo scaduto!</Text>
        <Text style={styles.p}><Text style={styles.strong}>{game.score} punti</Text>{modal.record ? '. Nuovo record!' : `. Record: ${game.progress.rush}.`}</Text>
        {modal.gained > 0 && (
          <View style={styles.rewardRow}>
            <View style={styles.rewardItem}><Text style={styles.reward}>+{modal.gained}</Text><Icon name="coin" size={26 * k} /></View>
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
        <Head pad={pad} small={layout.short}><Avatar id={lvl.face} size={face} /></Head>
        <Text style={styles.h2}>{daily ? `Pizza del giorno: ${lvl.pizza}` : `${lvl.who} ordina ${una(lvl)}`}</Text>
        <Text style={styles.quote}>“{lvl.hi}”</Text>
        <View style={styles.list}>
          {game.goals().map((g) => (
            <View key={g.id} style={styles.chip} accessible accessibilityLabel={`${g.name}: ${g.need}`}><Icon name={g.icon} size={29 * k} /><Text style={styles.chipN}>{g.need}</Text></View>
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
            <Help icon="fire"><Text style={styles.strong}>4 in fila</Text> accende il Forno: brucia riga e colonna.</Help>
            <Help icon="bomb"><Text style={styles.strong}>4 a quadrato</Text> crea la Bomba: scambiala con un vicino e scoppia tutto attorno.</Help>
            <Help icon="pala"><Text style={styles.strong}>5 in fila o a L/T</Text> crea la Pala: scambiala con un ingrediente per prenderli tutti.</Help>
          </View>
        )}
        {game.mode === 'level' && game.lvlIdx === 1 && (
          <View style={styles.help}>
            <Help icon="coin">Ogni stella nuova vale un <Text style={styles.strong}>gettone</Text>, e anche battere un record. Sotto la scacchiera li spendi negli attrezzi.</Help>
            <Help icon="knife"><Text style={styles.strong}>Coltello</Text> (1 gettone): toglie un ingrediente.</Help>
            <Help icon="fork"><Text style={styles.strong}>Forchetta</Text> (2 gettoni): infilza una riga intera.</Help>
            <Help icon="burst">Scambia tra loro <Text style={styles.strong}>due speciali</Text> (Forni, Bombe o Pale) per un effetto doppio.</Help>
          </View>
        )}
        {(lvl.make || lvl.cups) ? (
          <View style={styles.help}>
            {lvl.cups ? <Help icon="coffee">Vuole anche <Text style={styles.strong}>{lvl.cups > 1 ? `${lvl.cups} caffè` : 'un caffè'}</Text>: {lvl.cups > 1 ? 'portali giù fino in fondo. Togli quello che hanno sotto, o trascinali.' : 'portalo giù fino in fondo. Togli quello che ha sotto, o trascinalo.'}</Help> : null}
            {make.fire ? <Help icon="fire">Il cliente vuole vedere <Text style={styles.strong}>{qty(make.fire, 'Forno', 'Forni')}</Text>: fai 4 in fila.</Help> : null}
            {make.bomb ? <Help icon="bomb">Il cliente vuole vedere <Text style={styles.strong}>{qty(make.bomb, 'Bomba', 'Bombe')}</Text>: fai un quadrato di 4.</Help> : null}
            {make.pala ? <Help icon="pala">Il cliente vuole vedere <Text style={styles.strong}>{qty(make.pala, 'Pala', 'Pale')}</Text>: fai 5 in fila, o a L/T.</Help> : null}
          </View>
        ) : null}
        {(lvl.cat || lvl.locks || lvl.dough || lvl.coal) ? (
          <View style={styles.help}>
            {lvl.cat ? <Help icon="cat"><Text style={styles.strong}>Gatto</Text>: dorme su quattro caselle. Fai {CAT_NAPS} file lì accanto e se ne va.</Help> : null}
            {lvl.locks ? <Help icon="lock"><Text style={styles.strong}>Bloccati</Text> ({lvl.locks}): non si spostano. Mettili in fila con gli altri per liberarli.</Help> : null}
            {lvl.dough ? <Help icon="dough"><Text style={styles.strong}>Impasto crudo</Text> ({lvl.dough}): non si sposta. Fai due file lì accanto per cuocerlo.{lvl.cook ? ' Stavolta va cotto tutto!' : ''}</Help> : null}
            {lvl.coal ? <Help icon="coal"><Text style={styles.strong}>Carbone</Text> ({lvl.coal}): una fila lì accanto lo toglie. Se per {COAL_TURNS} mosse non ne togli, si allarga.</Help> : null}
          </View>
        ) : null}
      </>
    );
    foot = (
      <>
        {game.parked && <Text style={[styles.small, styles.warn]}>Hai lasciato a metà “{parkedName(game.parked)}”: se inforni questa, quella partita si perde.</Text>}
        <View style={styles.btns}><Btn size="l" label="Inforna!" onPress={() => game.begin()} /></View>
        {toMap}
      </>
    );
  } else if (modal.type === 'pause') {
    body = (
      <>
        <Head pad={pad} small red><Icon name="pause" size={34 * k} /></Head>
        <Text style={styles.h2}>Pausa</Text>
        <Text style={styles.p}>
          {game.mode === 'rush'
            ? <>Restano <Text style={styles.strong}>{game.timeLeft} secondi</Text>, {game.score} punti.</>
            : <>{lvl.who} aspetta {laSua(lvl)}: {game.moves === 1 ? 'ti resta' : 'ti restano'} <Text style={styles.strong}>{qty(game.moves, 'mossa', 'mosse')}</Text>.</>}
        </Text>
        <View style={styles.btns}><Btn size="l" label="Continua" onPress={() => game.unpause()} /></View>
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
        <Head pad={pad} small={layout.short}><Avatar id={lvl.face} size={face} /></Head>
        <Text style={styles.h2}>Bentornato!</Text>
        <Text style={styles.p}>{lvl.who} aspetta ancora {laSua(lvl)}.</Text>
        <View style={styles.list}>
          {game.goals().map((g) => (
            <View key={g.id} style={[styles.chip, !g.left && styles.chipDone]}><Icon name={g.icon} size={29 * k} />{g.left ? <Text style={styles.chipN}>{g.left}</Text> : <Icon name="check" size={14 * k} />}</View>
          ))}
        </View>
        <Text style={styles.p}>{game.moves === 1 ? 'Ti resta' : 'Ti restano'} <Text style={styles.strong}>{qty(game.moves, 'mossa', 'mosse')}</Text>.</Text>
        <View style={styles.btns}><Btn size="l" label="Continua" onPress={() => game.begin()} /></View>
        {toMap}
      </>
    );
  } else if (modal.type === 'win') {
    // La prima volta che bastano le stelle si va dritti da Nonno Gennaro; poi basta un avviso, che si può toccare.
    const work = !daily && !modal.mini ? nextWork(game.progress) : null, ready = work && canWork(game.progress), first = ready && !Object.keys(game.progress.works).length;
    body = (
      <>
        {/* In ordine inverso: l'insegna sta sopra, ma si disegna dopo i raggi. */}
        <View style={{ flexDirection: 'column-reverse' }}>
          <Served size={layout.pizzaFinal}>
            <Pop delay={150}><Plate size={layout.pizzaFinal}><Pizza size={layout.pizzaFinal} lvl={lvl} got={game.got} spots={game.spots} final /></Plate></Pop>
          </Served>
          <Sign>{servita(lvl)}!</Sign>
        </View>
        <View style={styles.starsRow}>
          {[0, 1, 2].map((i) => (
            <Pop key={i} delay={500 + i * 220}><Icon name={i < modal.stars ? 'star' : 'starEmpty'} size={(i === 1 ? 60 : 48) * k} /></Pop>
          ))}
        </View>
        <View style={styles.thanks}>
          <Avatar id={lvl.face} mood="happy" size={52 * k} />
          <Text style={[styles.quote, styles.thanksT]}>“{lvl.win}”</Text>
        </View>
        <Text style={styles.small}>Mosse avanzate: {modal.left + modal.gifts}{modal.gifts > 0 ? `, di cui ${modal.gifts} ${modal.gifts === 1 ? 'regalata' : 'regalate'}` : ''} (+{modal.bonus} punti). Totale {game.score} punti.{modal.record ? ' Nuovo record!' : ''}</Text>
        {(modal.gained > 0 || modal.streak > 0) && (
          <View style={styles.rewardRow}>
            {modal.gained > 0 && <View style={styles.rewardItem}><Text style={styles.reward}>+{modal.gained}</Text><Icon name="coin" size={26 * k} /></View>}
            {modal.streak > 0 && <View style={styles.rewardItem}><Icon name="calendar" size={26 * k} /><Text style={styles.reward}>Serie: {modal.streak} {modal.streak === 1 ? 'giorno' : 'giorni'}</Text></View>}
          </View>
        )}
        <Won list={modal.trophies} />
        {first ? <Text style={styles.small}>Nonno Gennaro ha visto le tue stelle: ti aspetta nella sua pizzeria.</Text>
          : ready ? (
            <Pressable onPress={onPlace} accessibilityRole="button" style={({ pressed }) => [styles.wonRow, styles.work, pressed && { transform: [{ translateY: 2 }] }]}>
              <Avatar id="gennaro" mood="happy" size={36 * k} />
              <View style={{ flex: 1 }}><Text style={styles.wonL}>La pizzeria</Text><Text style={styles.wonT}>Hai le stelle per {work.name}</Text></View>
              <Text style={styles.workGo}>Vai ›</Text>
            </Pressable>
          ) : work && modal.gained > 0 ? <Text style={styles.small}>Per {work.name} della pizzeria: {freeStars(game.progress)} {freeStars(game.progress) === 1 ? 'stella' : 'stelle'} su {work.cost}.</Text> : null}
        {modal.mini && <Text style={styles.small}>Hai servito {game.lvlIdx + 1} ordini: c’è un mini gioco bonus, “{MINIS[modal.mini].name}”.</Text>}
        <View style={styles.btns}>
          <Btn alt label={shared ? 'Condiviso!' : 'Condividi'} onPress={async () => {
            try { await Share.share({ message: game.shareText() }); setShared(true); } catch {}
          }} />
          {daily ? <Btn label="Vai agli ordini" onPress={onMap} />
            : modal.mini ? <Btn icon={MINIS[modal.mini].icon} label="Bonus!" onPress={() => onMini(modal.mini)} />
              : first ? <Btn label="Vai in pizzeria" onPress={onPlace} /> : <Btn label="Prossimo ordine" onPress={() => game.next()} />}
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
        <Head pad={pad} small={layout.short}><Avatar id={lvl.face} mood="angry" size={face} /></Head>
        <Text style={styles.h2}>{lvl.who} se n’è {lvl.she ? 'andata' : 'andato'}</Text>
        <Text style={styles.quote}>“{lvl.lose}”</Text>
        <View style={styles.list}>
          {game.goals().filter((g) => g.left).map((g) => (
            <View key={g.id} style={styles.chip}><Icon name={g.icon} size={29 * k} /><Text style={styles.chipN}>{g.left === 1 ? 'manca' : 'mancano'} {g.left}</Text></View>
          ))}
        </View>
        <Won list={modal.trophies} />
        {/* Riprova è la strada principale: grande e da solo. La legna, se te la puoi permettere, viene dopo. */}
        {modal.gift > 0 && <Text style={[styles.small, styles.gift]}>Però ha visto che ci tieni: {modal.gift} mosse in più.</Text>}
        <View style={styles.btns}><Btn size="l" label="Riprova" onPress={() => game.retry()} /></View>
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
        <ScrollView
          style={styles.cardScroll} contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: foot ? 2 : pad }} bounces={false} showsVerticalScrollIndicator={false}
          onLayout={(e) => setRoom(e.nativeEvent.layout.height)} onContentSizeChange={(_, h) => setTall(h)}
        >
          {body}
        </ScrollView>
        {foot && <View style={[{ paddingHorizontal: pad, paddingBottom: pad }, tall > room + 1 && styles.footCut]}>{foot}</View>}
      </Animated.View>
    </Animated.View>
  );
}

// Riga dei consigli: icona disegnata a sinistra, testo a destra.
function Help({ icon, children }) {
  const [styles, k] = useSheet();
  return (
    <View style={styles.helpRow}>
      <Icon name={icon} size={30 * k} />
      <Text style={[styles.helpT, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

// Nome della partita parcheggiata (vedi Game.park), per l'avviso nella finestra di inizio.
const parkedName = (cur) => (cur.mode === 'daily' ? 'pizza del giorno' : levelFor(cur.lvlIdx).pizza);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.oven, alignItems: 'center' },
  app: { flex: 1 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.soot, borderWidth: 1, borderColor: 'rgba(255,220,170,.18)', alignItems: 'center', justifyContent: 'center' },
  textBtn: { height: 34, borderRadius: 17, backgroundColor: C.soot, borderWidth: 1, borderColor: 'rgba(255,220,170,.18)', flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 9, paddingRight: 12 },
  textBtnT: { color: C.cream, fontFamily: F.bodyBold, fontSize: 14 },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: 4, backgroundColor: C.soot, borderWidth: 1, borderColor: 'rgba(255,220,170,.18)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  scoreN: { color: C.saffron, fontFamily: F.display, fontSize: 18 },
  scoreL: { color: C.cream, fontFamily: F.body, fontSize: 12, opacity: 0.85 },

  // La comanda: un foglietto di carta con il cliente, la richiesta e il contamosse. Il primo tratto sta sotto il reggicomande.
  ticket: { marginTop: -3, paddingTop: 5 },
  order: { backgroundColor: C.cream, backgroundImage: G.paper, paddingTop: 13, paddingBottom: 5, paddingHorizontal: 12, gap: 6, boxShadow: '0 5px 8px rgba(20,5,0,.5)' },
  orderTop: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
  goalsRow: { gap: 3 },
  orderNo: { color: C.tomato, fontFamily: F.bodyBold, fontSize: 11.5 },
  orderTitle: { color: C.wood, fontFamily: F.display, fontSize: 18.5, marginTop: -1 },
  orderSay: { color: C.wood, fontFamily: F.bodyItalic, fontSize: 13, opacity: 0.85, lineHeight: 17, minHeight: 34 }, // sempre 2 righe: la scacchiera non salta
  hot: { color: C.tomato, opacity: 1, fontFamily: F.bodyBold },
  loud: { color: C.tomato, opacity: 1, fontFamily: F.display, fontSize: 16 },
  moves: { backgroundColor: C.tomato, backgroundImage: G.tomato, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center', minWidth: 62, borderBottomWidth: 4, borderBottomColor: C.tomatoEdge, boxShadow: '0 3px 5px rgba(60,20,0,.35)' },
  movesLow: { backgroundColor: C.saffron, backgroundImage: G.saffron, borderBottomColor: C.saffronEdge },
  movesInk: { color: C.wood, textShadowColor: 'rgba(255,255,255,.5)' },
  movesN: { color: '#fff', fontFamily: F.display, fontSize: 27, lineHeight: 29, includeFontPadding: false, textShadowColor: 'rgba(90,20,5,.65)', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 0.5 },
  movesL: { color: '#fff', fontFamily: F.bodyBold, fontSize: 10.5, marginTop: -2, textShadowColor: 'rgba(90,20,5,.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0.5 },

  table: { flex: 1 },
  bottom: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  boxL: { color: C.tomato, fontFamily: F.bodyBold, fontSize: 11.5, lineHeight: 14 },
  goals: { flexDirection: 'row', gap: 5 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#ecd9b6', borderRadius: 9, paddingLeft: 3, paddingRight: 7, minHeight: 30 },
  goalSmall: { gap: 2, paddingLeft: 2, paddingRight: 5, minHeight: 26 },
  goalDone: { backgroundColor: C.basil },
  goalN: { color: C.wood, fontFamily: F.display, fontSize: 17, includeFontPadding: false },
  goalNSmall: { fontSize: 14 },
  // Attrezzi del pizzaiolo: piattini di ferro smaltato con il cartellino del prezzo, e il borsellino dei gettoni.
  tools: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 5 },
  wallet: { gap: 1, marginRight: 'auto' },
  walletL: { color: C.wood, fontFamily: F.bodyBold, fontSize: 12, opacity: 0.8 },
  walletRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  coinsT: { color: C.wood, fontFamily: F.display, fontSize: 21, includeFontPadding: false },
  tool: { width: 52, height: 50, marginBottom: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f6f3ee', backgroundImage: G.enamel, borderRadius: 15, borderWidth: 3, borderColor: C.azure, boxShadow: `0 3px 0 ${C.azureDark}, 0 7px 7px rgba(40,25,15,.4)` },
  toolOn: { backgroundColor: C.saffron, backgroundImage: G.saffron, borderColor: '#fff', boxShadow: `0 3px 0 ${C.saffronEdge}, 0 7px 7px rgba(40,25,15,.4)` },
  toolPoor: { opacity: 0.45 },
  toolPressed: { transform: [{ translateY: 3 }], boxShadow: '0 1px 3px rgba(40,25,15,.5)' },
  price: { position: 'absolute', right: -8, bottom: -10, flexDirection: 'row', alignItems: 'center', gap: 1, backgroundColor: C.cream, borderRadius: 999, paddingLeft: 3, paddingRight: 6, borderWidth: 1.5, borderColor: C.saffronDark },
  priceOn: { backgroundColor: '#fff' },
  priceT: { color: C.wood, fontFamily: F.display, fontSize: 14, includeFontPadding: false },
  wonBox: { alignSelf: 'stretch', gap: 7, marginTop: 8 },
  wonRow: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: C.saffron, backgroundImage: G.gold, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 6, borderBottomWidth: 3, borderBottomColor: C.saffronEdge },
  work: { alignSelf: 'stretch', marginTop: 10 },
  workGo: { color: C.tomatoDark, fontFamily: F.display, fontSize: 17 },
  wonL: { color: C.wood, fontFamily: F.body, fontSize: 11.5, opacity: 0.85 },
  wonT: { color: C.wood, fontFamily: F.display, fontSize: 16.5 },
  rushBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  slate: { maxWidth: 330, alignItems: 'center', gap: 4, backgroundColor: '#2c3431', backgroundImage: 'linear-gradient(160deg, #3b4541 0%, #262d2a 100%)', borderWidth: 7, borderColor: '#9a6233', borderRadius: 10, paddingVertical: 14, paddingHorizontal: 20, boxShadow: '0 6px 10px rgba(50,28,14,.5), inset 0 0 0 1.5px rgba(30,12,4,.55)', transform: [{ rotate: '-1deg' }] },
  slateT: { color: '#fbf6ea', fontFamily: F.display, fontSize: 21, textAlign: 'center' },
  slateN: { color: '#ffd873', fontSize: 29 },
  slateS: { color: '#fbf6ea', fontFamily: F.body, fontSize: 13.5, lineHeight: 18, opacity: 0.88, textAlign: 'center' },
  rewardRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 14, marginTop: 6 },
  rewardItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  reward: { color: C.basilDark, fontFamily: F.display, fontSize: 19, textAlign: 'center' },
  tip: { color: C.wood, fontFamily: F.body, opacity: 0.85, fontSize: 13, lineHeight: 17 },
  tip3: { minHeight: 51 }, // posto per tre righe: se il consiglio cambia, gli attrezzi non si spostano sotto il dito
  notice: { color: C.tomatoDark, fontFamily: F.bodyBold, opacity: 1 },

  // Copre tutto lo schermo, barre comprese: sotto non si deve poter toccare niente.
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(20,9,4,.7)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  card: { backgroundColor: C.cream, backgroundImage: G.paper, borderRadius: 24, width: '100%', maxWidth: 360, maxHeight: '100%', overflow: 'hidden', borderBottomWidth: 6, borderBottomColor: '#cdb185' },
  cardScroll: { flexGrow: 0 },
  footCut: { boxShadow: '0 -5px 7px -3px rgba(59,36,23,.28)' }, // c'è altro testo sotto
  h2: { color: C.wood, fontFamily: F.display, fontSize: 25, textAlign: 'center', marginVertical: 4, lineHeight: 29 },
  p: { color: C.wood, fontFamily: F.body, fontSize: 15.5, textAlign: 'center', marginVertical: 4 },
  quote: { color: C.wood, fontFamily: F.bodyItalic, fontSize: 15, textAlign: 'center', marginVertical: 4, opacity: 0.88 },
  thanks: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginVertical: 2 },
  thanksT: { flexShrink: 1, textAlign: 'left' },
  small: { color: C.wood, fontFamily: F.body, fontSize: 13, textAlign: 'center', opacity: 0.78, marginTop: 2 },
  warn: { color: C.tomatoDark, opacity: 1, fontFamily: F.bodyBold, marginTop: 9 },
  gift: { color: C.basilDark, opacity: 1, fontFamily: F.bodyBold },
  strong: { fontFamily: F.bodyBold },
  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7, marginVertical: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#efdfbf', borderRadius: 11, paddingLeft: 5, paddingRight: 10, paddingVertical: 3 },
  chipDone: { backgroundColor: '#b9dcae' },
  chipN: { color: C.wood, fontFamily: F.display, fontSize: 17, includeFontPadding: false },
  help: { backgroundColor: '#f5e4c4', borderRadius: 14, padding: 11, marginTop: 8, gap: 7 },
  helpRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  helpT: { color: C.wood, fontFamily: F.body, fontSize: 13.5, lineHeight: 18 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 4, marginVertical: 2 },
  fly: { position: 'absolute', left: 0, top: 0, width: 34, height: 34 },
  // Se con il testo ingrandito non ci stanno in fila, il pulsante principale (l'ultimo) va sopra e non sotto.
  btns: { flexDirection: 'row', justifyContent: 'center', gap: 9, marginTop: 14, flexWrap: 'wrap-reverse' },
  logs: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(59,36,23,.18)' },
  reset: { alignSelf: 'center', marginTop: 12, padding: 4 },
  resetHot: { color: C.tomato, opacity: 1, fontFamily: F.bodyBold },
  resetT: { color: C.wood, fontFamily: F.body, opacity: 0.7, fontSize: 13, textDecorationLine: 'underline' },
});
const sheet = scaled(styles);
