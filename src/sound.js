import { AppState, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { Asset } from 'expo-asset';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TRACKS, DEFAULT_TRACK, MUSIC_VOLUME } from './music';
import { MINI_ON } from './minigames';

// Effetti sonori (scripts/make-sounds.py) e musica di sottofondo (brani in music.js).
const SOURCES = {
  swap: require('../assets/sounds/swap.wav'),
  bad: require('../assets/sounds/bad.wav'),
  pop1: require('../assets/sounds/pop1.wav'),
  pop2: require('../assets/sounds/pop2.wav'),
  pop3: require('../assets/sounds/pop3.wav'),
  pop4: require('../assets/sounds/pop4.wav'),
  special: require('../assets/sounds/special.wav'),
  fire: require('../assets/sounds/fire.wav'),
  boom: require('../assets/sounds/boom.wav'),
  finale: require('../assets/sounds/finale.wav'),
  cup: require('../assets/sounds/cup.wav'),
  purr: require('../assets/sounds/purr.wav'),
  meow: require('../assets/sounds/meow.wav'),
  nonno: require('../assets/sounds/nonno.wav'),
  win: require('../assets/sounds/win.wav'),
  lose: require('../assets/sounds/lose.wav'),
};

const EFFECTS_KEY = 'pizzaiolo-crush/effects/v1';
const MUSIC_KEY = 'pizzaiolo-crush/music/v1';
const MUTE_KEY = 'pizzaiolo-crush/muted/v1'; // il vecchio interruttore degli effetti, che spegneva anche la musica
const players = {};
// Su Android gli effetti li suona un modulo nostro (modules/suoni). I lettori di expo-audio sono fatti per la musica: ognuno apre
// una sessione multimediale di sistema, e a ogni "pop" il telefono le rileggeva tutte, Bluetooth compreso.
// Dove il modulo non c'è (Expo Go, app installate prima della sua build) restano i lettori di expo-audio.
const pool = Platform.OS === 'android' ? requireOptionalNativeModule('Suoni') : null;
// Effetti e musica si accendono e si spengono ognuno per conto suo.
let effectsOn = true;
let musicOn = true;
let ready = false;

// Da chiamare una volta all'avvio. Rispetta il tasto silenzioso dell'iPhone
// e non interrompe la musica di altre app.
export async function initSound() {
  try {
    const [effects, muted, music] = await Promise.all([EFFECTS_KEY, MUTE_KEY, MUSIC_KEY].map((k) => AsyncStorage.getItem(k)));
    // Chi aveva tolto tutti i suoni con il vecchio interruttore li ritrova tutti spenti.
    if (effects === null && muted === '1') { setEffects(false); setMusic(false); }
    else { effectsOn = effects !== '0'; musicOn = music !== '0'; }
  } catch {}
  try {
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
  } catch {}
  try {
    for (const k in SOURCES) { if (pool) loadEffect(k); else players[k] = createAudioPlayer(SOURCES[k]); }
    ready = true;
  } catch {}
  prepareMusic();
  // La musica si ferma quando l'app va in secondo piano e riparte al ritorno.
  AppState.addEventListener('change', syncMusic);
  return { effects: effectsOn, music: musicOn };
}

async function loadEffect(name) {
  try { await pool.load(name, (await Asset.fromModule(SOURCES[name]).downloadAsync()).localUri); } catch {}
}

// ---------- musica ----------
// La musica parte quando si inforna (playMusic con l'umore dell'ordine) e si ferma a pizza finita (stopMusic).
// Sul telefono i brani sono dentro l'app e si preparano tutti all'avvio (prepareMusic), così all'"Inforna!" sono già
// carichi: al primo avvio un brano creato all'ultimo momento a volte non si caricava affatto.
// Sul web andrebbero scaricati (più di 11 MB) e si prendono solo quando servono: quello del menu quando compare la schermata
// iniziale (prima faceva aspettare i caratteri, e tanto il browser non suona finché non si tocca la pagina), gli altri
// quando si apre il loro ordine (prepareTrack), cioè un attimo prima.
let mood = null;          // umore richiesto, o null se deve tacere
let current = null;       // lettore che sta suonando (o sfumando verso il silenzio)
const tracks = new Map(); // file -> lettore, uno per brano
const fades = new Map();
const FADE_MS = 400, STEPS = 10;

function ramp(p, to, done) {
  clearInterval(fades.get(p));
  let n = 0;
  const from = p.volume, timer = setInterval(() => {
    n++;
    try { p.volume = from + (to - from) * (n / STEPS); } catch {}
    if (n >= STEPS) { clearInterval(timer); fades.delete(p); if (done) done(); }
  }, FADE_MS / STEPS);
  fades.set(p, timer);
}

function trackFor(src) {
  let p = tracks.get(src);
  if (p) return p;
  p = createAudioPlayer(src);
  p.loop = true;
  p.volume = 0;
  // Appena il brano è caricato (una volta sola), se è proprio quello che deve suonare, parte.
  // Solo al primo caricamento: sul web un play() rifiutato dal browser manda un altro aggiornamento,
  // e riprovare a ogni aggiornamento farebbe un giro infinito.
  let loaded = false;
  p.addListener('playbackStatusUpdate', (st) => {
    if (!st.isLoaded || loaded) return;
    loaded = true;
    if (current === p && wanted() && !p.playing) { try { p.play(); } catch {} }
  });
  tracks.set(src, p);
  return p;
}

function prepareMusic() {
  if (Platform.OS === 'web') return;
  for (const m of Object.keys(TRACKS).filter((k) => k !== 'mini' || MINI_ON)) prepareTrack(m);
}
export function prepareTrack(m) { try { trackFor(srcFor(m)); } catch {} }

const srcFor = (m) => (m ? TRACKS[m] || TRACKS[DEFAULT_TRACK] : null);
const wanted = () => !!srcFor(mood) && musicOn && AppState.currentState === 'active';

// `fromStart`: il brano riparte da capo anche se era lo stesso di prima (partita nuova o "Riprova").
// Senza, dopo una pausa o la legna, riprende da dove si era fermato.
// `keep`: anche se si torna da un altro brano, riprende da dove era rimasto (fine del campanello).
let restart = false, keep = false;
export function playMusic(which, fromStart = false, keepPlace = false) {
  mood = which || DEFAULT_TRACK; restart = fromStart; keep = keepPlace; syncMusic();
}
export function stopMusic() { mood = null; syncMusic(); }

// Sul web il browser fa partire l'audio solo durante un gesto dell'utente (su iPhone: quando si solleva il dito),
// e Safari lo chiede per ogni singolo file. Si chiama a ogni tocco (vedi web.js):
// - la prima volta fa suonare per un attimo, in silenzio, tutti gli altri lettori, così poi partono anche da soli
//   (i brani creati dopo partono comunque dentro a un tocco: "Inforna!", "Continua");
// - se la musica che dovrebbe suonare è ferma perché il browser l'aveva rifiutata, la riavvia.
let unlocked = false;
export function unlockAudio() {
  if (wanted() && (!current || !current.playing)) syncMusic();
  if (unlocked) return;
  unlocked = true;
  const others = [...Object.values(players), ...tracks.values()].filter((p) => p !== current);
  for (const p of others) { try { p.muted = true; p.play(); } catch {} }
  setTimeout(() => {
    for (const p of others) { try { if (p !== current) p.pause(); p.muted = false; } catch {} }
  }, 80);
}

function silence(p) { ramp(p, 0, () => { if (p !== current || !wanted()) try { p.pause(); } catch {} }); }

function syncMusic() {
  try {
    if (!wanted()) { if (current) silence(current); return; }
    const next = trackFor(srcFor(mood));
    if (current && current !== next) silence(current);
    if ((current !== next && !keep) || restart) { try { next.seekTo(0).catch(() => {}); } catch {} }
    restart = false; keep = false;
    current = next;
    next.play();
    ramp(next, MUSIC_VOLUME);
    // Rete di sicurezza: se dopo un attimo il brano non suona ancora, si riprova.
    setTimeout(() => { if (current === next && wanted() && !next.playing) { try { next.play(); } catch {} } }, 1500);
  } catch {}
}

export function setMusic(value) {
  musicOn = value;
  AsyncStorage.setItem(MUSIC_KEY, value ? '1' : '0').catch(() => {});
  syncMusic();
}

export function sfx(name) {
  if (!effectsOn || !ready) return;
  if (pool) { pool.play(name).catch(() => {}); return; }
  const p = players[name];
  if (!p) return;
  // Si suona solo quando è tornato davvero all'inizio. Chiesti insieme, su iPhone "suona" arrivava prima: il lettore era ancora
  // alla fine, si fermava lì, e il suono si sentiva una volta sì e una no.
  try { p.seekTo(0).then(() => p.play()).catch(() => {}); } catch {}
}

export function setEffects(value) {
  effectsOn = value;
  AsyncStorage.setItem(EFFECTS_KEY, value ? '1' : '0').catch(() => {});
}
