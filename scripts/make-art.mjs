// Genera le immagini del gioco (assets/art) dai disegni e dai materiali di scripts/art.
//
//   npm run art            tutte
//   npm run art -- tomato  solo quelle il cui nome contiene "tomato"
//   npm run art -- web     nessuna: rifà soltanto i file per il browser (public/art)
//
// Serve Google Chrome (o CHROME=/percorso/del/browser): disegna lui, senza finestra; qui si comprime e si scrive.
// - scripts/art/drawings/*.svg  disegni piatti con contorno, griglia 100×100: per cambiare un ingrediente si ritocca il suo
// - scripts/art/lib/*.js        volume, materiali (mattoni, marmo, legno), pizza, fuoco, pezzi speciali, pizzeria da rimettere a nuovo
// PNG a tavolozza e JPEG: si vedono ovunque (iPhone, Android, web) e pesano poco.
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { png8 } from './art/png8.mjs';

const HERE = import.meta.dirname, OUT = join(HERE, '..', 'assets', 'art');
const DRAWINGS = readdirSync(join(HERE, 'art', 'drawings')).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)).sort();
const BIG = 180, SMALL = 84; // scacchiera, pizza e finestre; scritte e bottoni (ridurre troppo un'immagine la sgrana)

// name → codice eseguito nella pagina, che restituisce un canvas. `jpg`: qualità, per le immagini senza trasparenza.
const jobs = [];
const add = (name, code, opt = {}) => jobs.push({ name, code, ...opt });
const sprite = (name, inner, px, shadow = '{ drop: 4, blur: 6, alpha: .55 }') => add(name, `Shading.raster(${inner}, ${px}, ${shadow})`);
for (const [px, dir] of [[BIG, 'big'], [SMALL, 'small']]) {
  for (const n of DRAWINGS) if (!['doughHalf', 'plus2', 'catEye'].includes(n)) sprite(`${dir}/${n}`, `await Shading.fit(DRAW.${n}, { up: 2.5${n === 'starEmpty' ? ', rim: 0' : ''} })`, px, n === 'starEmpty' ? '{ alpha: 0 }' : undefined);
}
sprite('board/dough', 'await Shading.fit(DRAW.dough, { up: 2.5, area: 96 })', BIG);
sprite('board/doughHalf', 'await Shading.fit(DRAW.doughHalf, { up: 2.5, area: 96 })', BIG);
sprite('board/coal', 'await Shading.fit(DRAW.coal, { up: 2, area: 92 })', BIG, "{ drop: 1.5, blur: 13, alpha: 1, color: '255,96,10' }");
// Segni sugli ingredienti: Forno, lucchetto, mosse in regalo.
for (const [n, k, right, bottom, outline] of [['fire', 0.52, 81, 95, 5], ['lock', 0.46, 88, 96], ['plus2', 0.42, 101.5, 88]]) {
  sprite(`board/${n}`, `Pieces.mark(Shading.sculpt(DRAW.${n}${outline ? `, { outline: ${outline} }` : ''}), ${k}, ${right}, ${bottom})`, BIG, '{ drop: 1.5, blur: 3, alpha: .5 }');
}
// Il gatto occupa quattro caselle: dorme, poi apre un occhio.
for (const n of ['cat', 'catEye']) sprite(`board/${n}`, `await Shading.fit(DRAW.${n}, { up: 1, area: 110, outline: 2.7, max: 1.2, margin: 2 })`, 2 * BIG, '{ drop: 2, blur: 3, alpha: .55 }');
for (const n of ['pala', 'bomb']) add(`board/${n}`, `Pieces.shine(await Shading.fit(DRAW.${n}, { up: 1 }), ${BIG})`);
add('board/blaze', 'Fire.blaze(376, 74, { dpr: 2 })');
add('board/boom', 'Fire.boom(272, { dpr: 2 })');
sprite('board/pop', 'Pieces.pop()', 150, '{ alpha: 0 }');
add('board/wood', 'Materials.board(132)', { jpg: 0.8 });
add('pizza/raw', 'PizzaArt.crust(190, { baked: 0, dpr: 3 })');
add('pizza/baked', 'PizzaArt.crust(190, { baked: 1, dpr: 3 })');
add('pizza/sauce', 'PizzaArt.sauce(156, { dpr: 3 })');
for (const i of [0, 1, 2]) add(`pizza/cheese${i}`, `PizzaArt.cheese(44, { seed: ${3 + i * 7}, dpr: 3 })`);
sprite('pizza/steam', 'Pieces.steam()', 240, '{ alpha: 0 }');
add('scene/wall', 'Materials.bricks(7, 852, { dim: .3, lights: [[.5, .05, 1.35, .95], [.5, .62, 1.1, .4]], dpr: 2.2 })', { jpg: 0.76 });
add('scene/marble', 'Materials.marble(420, 420, { seed: 33, dpr: 2 })', { jpg: 0.8 });
add('scene/table', 'Materials.wood(393, 852, { light: [120, 73, 43], dark: [84, 47, 27], planks: 7, seed: 12, dpr: 1.8 })', { jpg: 0.72 });
add('scene/oven', 'Fire.oven({ dpr: 2.5 })', { jpg: 0.82 });
sprite('scene/majolica', 'Materials.majolica()', 132, '{ alpha: 0 }');
for (const [id, w, h, seed, tongues] of [['left', 150, 176, 3, 0.85], ['right', 150, 176, 8, 0.85], ['low', 260, 92, 14, 2.4]]) for (const f of [0, 1]) add(`scene/fire-${id}${f}`, `Fire.flame(${w}, ${h}, { seed: ${seed}, t: ${f * 0.45}, tongues: ${tongues}, dpr: 2 })`, { colors: 64 });
// La pizzeria da rimettere a nuovo (src/Room.js): di ogni pezzo quello malridotto (0) e quello nuovo (1).
for (const old of [1, 0]) {
  const room = (name, call, opt) => add(`room/${name}${old ? 0 : 1}`, `Room.${call}(${!!old})`, opt);
  for (const n of ['wall', 'floor', 'counter']) room(n, n, { jpg: 0.74 });
  for (const [n, call = n] of [['oven', 'stove'], ['window', 'casement'], ['shelf'], ['lamp'], ['sign'], ['slate'], ['frames'], ['table']]) room(n, call);
}
add('room/beam', 'Room.beam()', { jpg: 0.74 });
add('room/chef', 'Room.chef(LOGO.body)');
add('room/toss', 'Room.toss(LOGO.pizza)');
for (const n of ['web', 'junk', 'stool', 'dust', 'lights', 'glow']) add(`room/${n}`, `Room.${n}()`);

// Il browser non riceve queste immagini una per una: oltre cento richieste insieme e il server del sito ne rifiuta una parte
// (errore 429). Le riceve in pochi file, che ne contengono tante di seguito, nell'ordine in cui servono: su una rete lenta
// chi apre il gioco per la prima volta aspetta solo i primi tre. Li apre src/preload.web.js.
const PACKS = {
  attesa: /\/pizza$/, // mentre si carica
  titolo: /^scene\/(?!table)|\/calendar$/, // schermata iniziale
  inizio: /^board\/(?!dough|coal|lock|plus|cat)|^pizza\/raw$|\/(tomato|mozzarella|basil|mushroom|olives|knife|fork|coin|fire|bomb|pala)$|^small\/(star|starEmpty|book|lock|timer|dough|coal)$/, // prima partita e Ordini
  disegni: /^(big|small)\//, // gli altri ingredienti e oggetti
  resto: /^(?!room)/,
  pizzeria: /./, // la stanza di Nonno Gennaro
};

const fileOf = (j) => `${j.name}.${j.jpg ? 'jpg' : 'png'}`;

// Scrive un elenco delle immagini per l'app: `value` dice cosa mettere accanto a ogni nome.
async function register(file, head, value) {
  const groups = {};
  for (const j of jobs) { const [dir, name] = j.name.split('/'); (groups[dir] ||= []).push(`  '${name}': ${value(j)},`.replace(/^  '([\w$]+)':/, '  $1:')); }
  await writeFile(join(HERE, '..', 'src', file), `// Scritto da scripts/make-art.mjs (npm run art): non modificarlo a mano.\n${head}\n${Object.entries(groups).map(([k, v]) => `export const ${k} = {\n${v.join('\n')}\n};\n`).join('')}`);
}

async function packWeb() {
  const dir = join(HERE, '..', 'public', 'art'), names = Object.keys(PACKS), parts = names.map(() => []), sizes = names.map(() => 0), place = new Map();
  for (const j of jobs) {
    const n = names.findIndex((k) => PACKS[k].test(j.name)), data = await readFile(join(OUT, fileOf(j)));
    place.set(j, `[${n}, ${sizes[n]}, ${sizes[n] += data.length}]`);
    parts[n].push(data);
  }
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  // L'impronta nel nome: se cambia un'immagine cambia il file, e il browser non tiene quello vecchio.
  const urls = await Promise.all(names.map(async (name, n) => {
    const all = Buffer.concat(parts[n]), file = `${name}-${createHash('sha256').update(all).digest('hex').slice(0, 12)}.pack`;
    await writeFile(join(dir, file), all);
    return `/art/${file}`;
  }));
  await register('art.web.js', `// Dove sta ogni immagine nei file per il browser: [file, inizio, fine].\nexport const packs = [\n${urls.map((u) => `  '${u}',\n`).join('')}];`, (j) => place.get(j));
  return `Per il browser: ${names.map((k, n) => `${k} ${kb(sizes[n])}`).join(', ')}.`;
}

const kb = (n) => Math.round(n / 1024) + ' kB';

async function browser() {
  const profile = await mkdtemp(join(tmpdir(), 'art-'));
  const p = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, no) => { let b = ''; p.on('error', no); p.stderr.on('data', (d) => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); });
  const ws = new WebSocket(url), wait = new Map();
  let id = 0;
  await new Promise((ok) => { ws.onopen = ok; });
  ws.onmessage = (e) => { const d = JSON.parse(e.data), w = wait.get(d.id); if (!w) return; wait.delete(d.id); if (d.error) w.no(new Error(d.error.message)); else w.ok(d.result); };
  const send = (method, params, sessionId) => new Promise((ok, no) => { wait.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  return {
    async page() {
      const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      return async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    },
    async close() { ws.close(); const gone = new Promise((ok) => p.on('exit', ok)); p.kill(); await gone; await rm(profile, { recursive: true, force: true, maxRetries: 5 }); },
  };
}

async function main() {
  const only = process.argv.slice(2), todo = jobs.filter((j) => !only.length || only.some((o) => j.name.includes(o)));
  if (todo.length) await paint(todo);
  // Metro vuole ogni `require` scritto per esteso.
  if (!only.length) await register('art.js', '// `big` e `small` sono gli stessi disegni in due misure: sceglie Icon (src/icons.js).', (j) => `require('../assets/art/${fileOf(j)}')`);
  console.log(await packWeb());
}

async function paint(todo) {
  const start = Date.now();
  const draw = {};
  for (const n of DRAWINGS) draw[n] = (await readFile(join(HERE, 'art', 'drawings', `${n}.svg`), 'utf8')).replace(/^\s*<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const libs = await Promise.all(['shading', 'materials', 'pizza', 'fire', 'pieces', 'room'].map((f) => readFile(join(HERE, 'art', 'lib', f + '.js'), 'utf8')));
  // Per la pizzeria: la mascotte del logo (la pizza che gira e lui) e il carattere dell'insegna.
  const logo = await readFile(join(HERE, '..', 'assets', 'brand', 'pizzaiolo-logo.svg'), 'utf8'), at = (mark) => { const i = logo.indexOf(mark); if (i < 0) throw new Error(`nel logo manca "${mark}"`); return i; };
  const LOGO = { pizza: logo.slice(at('<!-- spinning pizza'), at('<!-- coat')), body: logo.slice(at('<!-- coat'), at('</g></g></g>')) };
  const font = (await readFile(join(HERE, '..', 'node_modules', '@expo-google-fonts', 'lilita-one', '400Regular', 'LilitaOne_400Regular.ttf'))).toString('base64');
  for (const d of new Set(jobs.map((j) => j.name.split('/')[0]))) await mkdir(join(OUT, d), { recursive: true });
  // La compressione gira su altri processori mentre il browser disegna.
  const workers = Array.from({ length: 4 }, () => new Worker(new URL(import.meta.url))), pending = new Map();
  let seq = 0;
  for (const w of workers) w.on('message', ({ id, png }) => { pending.get(id)(Buffer.from(png)); pending.delete(id); });
  const pack = (msg) => new Promise((ok) => { pending.set(++seq, ok); workers[seq % workers.length].postMessage({ id: seq, ...msg }); });
  const chrome = await browser(), sizes = {};
  try {
    const queue = [...todo].sort((a, b) => (b.jpg ? 1 : 0) - (a.jpg ? 1 : 0)), writes = [];
    await Promise.all(Array.from({ length: 4 }, async () => {
      const run = await chrome.page();
      await run(`${libs.join('\n')}\nwindow.DRAW = ${JSON.stringify(draw)}; window.LOGO = ${JSON.stringify(LOGO)};\n(async () => { document.fonts.add(await new FontFace('Lilita One', 'url(data:font/ttf;base64,${font})').load()); })();`);
      for (let j; (j = queue.shift());) {
        const out = await run(`(async () => { const c = await (async () => (${j.code}))(); ${j.jpg
          ? `return { b64: c.toDataURL('image/jpeg', ${j.jpg}).split(',')[1] };`
          : "const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768)); return { w: c.width, h: c.height, b64: btoa(s) };"} })()`).catch((e) => { throw new Error(`${j.name}: ${e.message}`); });
        const raw = Buffer.from(out.b64, 'base64'), file = join(OUT, fileOf(j));
        writes.push((async () => { const data = j.jpg ? raw : await pack({ rgba: raw, w: out.w, h: out.h, colors: j.colors }); await writeFile(file, data); const k = j.name.split('/')[0]; sizes[k] = (sizes[k] || 0) + data.length; })());
      }
    }));
    await Promise.all(writes);
  } finally { await chrome.close(); for (const w of workers) await w.terminate(); }
  console.log(`${todo.length} immagini in ${((Date.now() - start) / 1000).toFixed(1)} s: ${Object.entries(sizes).map(([k, v]) => `${k} ${kb(v)}`).join(', ')}. Totale ${kb(Object.values(sizes).reduce((a, b) => a + b, 0))}.`);
}

if (isMainThread) await main();
else parentPort.on('message', ({ id, rgba, w, h, colors }) => parentPort.postMessage({ id, png: png8(rgba, w, h, { colors }) }));
