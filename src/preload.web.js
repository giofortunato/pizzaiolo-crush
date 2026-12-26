import { packs, big, small, board, pizza, scene, room } from './art.web';

// Sul web le immagini arrivano in pochi file che le contengono tutte (li prepara scripts/make-art.mjs, e lì c'è il perché):
// qui si scaricano e a ogni immagine si dà un indirizzo suo.
const LOGO = require('../assets/brand/pizzaiolo-logo.png');
const images = [big, small, board, pizza, scene, room].flatMap((g) => Object.values(g));
const urls = new Map(), kept = [], waiting = new Set();

// Per Sprite.web.js: l'indirizzo di un'immagine, se è già arrivata, e un avviso quando ne arrivano altre.
export const urlOf = (source) => urls.get(source);
export const onArrival = (f) => { waiting.add(f); return () => { waiting.delete(f); }; };

const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Le immagini caricate si tengono da parte: finché ci sono, il browser le mostra subito ovunque servano.
const load = (src) => new Promise((done) => {
  const im = new window.Image();
  im.onload = im.onerror = done;
  im.fetchPriority = 'high'; // il logo, altrimenti, arriverebbe dopo i suoni
  im.src = src;
  kept.push(im);
});

// Se la rete cade o il server è occupato si riprova, sempre più di rado. Un file di un'altra lunghezza non è quello giusto.
async function download(url, size) {
  for (let wait = 500; ; wait = Math.min(wait * 2, 15000)) {
    const data = await fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    if (data && data.byteLength === size) return data;
    await pause(wait);
  }
}

async function open(n) {
  const mine = images.filter((s) => s[0] === n), data = await download(packs[n], Math.max(...mine.map((s) => s[2])));
  await Promise.all(mine.map((s) => {
    const bytes = new Uint8Array(data, s[1], s[2] - s[1]);
    const url = URL.createObjectURL(new Blob([bytes], { type: bytes[0] === 0xff ? 'image/jpeg' : 'image/png' }));
    urls.set(s, url);
    return load(url);
  }));
  waiting.forEach((f) => f());
}

// Prima la pizza della schermata d'attesa e la schermata iniziale, che si aspetta (ma non più di `max` ms: meglio qualche
// secondo in più che un forno senza immagini). Il resto dopo, un file alla volta, nell'ordine in cui serve.
export async function preload(max = 6000) {
  open(0);
  const title = Promise.all([open(1), load(LOGO.uri || LOGO)]);
  title.then(async () => { for (let n = 2; n < packs.length; n++) await open(n); });
  await Promise.race([title, pause(max)]);
}
