import { big, small, board, pizza, scene } from './art';

const fetchAll = (set) => Promise.all(set.map((src) => new Promise((done) => {
  const im = new window.Image();
  im.onload = im.onerror = done;
  im.src = src.uri || src;
})));

// Sul web le immagini si scaricano: prima quelle della schermata iniziale, che si aspettano (ma non più di `max` ms),
// poi con calma tutte le altre, così entrando in partita ci sono già.
export async function preload(max = 2500) {
  const { table, ...title } = scene;
  await Promise.race([fetchAll([...Object.values(title), require('../assets/brand/pizzaiolo-logo.png')]), new Promise((r) => { setTimeout(r, max); })]);
  fetchAll([...Object.values(board), ...Object.values(small)]).then(() => fetchAll([...Object.values(pizza), ...Object.values(big), table]));
}
