// Il browser riceve le immagini in pochi file (public/art): devono contenere le stesse che ha l'app (assets/art).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as web from '../src/art.web.js';
import { BELL_MOVES } from '../src/minigames.js';
import { WORKS } from '../src/works.js';

const at = (path) => new URL(`../${path}`, import.meta.url);

test('immagini per il browser: le stesse dell’app, senza avanzi (se fallisce: npm run art -- web)', () => {
  const { packs, ...groups } = web, files = packs.map((p) => readFileSync(at(`public${p}`))), used = files.map(() => 0);
  const app = [...readFileSync(at('src/art.js'), 'utf8').matchAll(/require\('\.\.\/(assets\/art\/([\w-]+)\/([\w-]+)\.\w+)'\)/g)];
  assert.ok(app.length > 100, 'elenco delle immagini letto male');
  for (const [, path, dir, name] of app) {
    assert.ok(groups[dir]?.[name], `${dir}/${name} manca nell'elenco per il browser`);
    const [n, from, to] = groups[dir][name];
    assert.ok(files[n].subarray(from, to).equals(readFileSync(at(path))), `${dir}/${name} è diversa da quella dell'app`);
    used[n] += to - from;
  }
  assert.equal(Object.values(groups).flatMap(Object.keys).length, app.length, 'nomi in più nell\'elenco per il browser');
  assert.deepEqual(used, files.map((f) => f.length), 'nei file c\'è altro oltre alle immagini');
  assert.ok(web.board[`plus${BELL_MOVES}`], `manca il disegno "+${BELL_MOVES}"`);
  assert.deepEqual(readdirSync(at('public/art')).map((f) => `/art/${f}`).sort(), [...packs].sort(), 'file vecchi in public/art');
});

test('pizzeria: Room.js usa solo immagini che esistono, tutte, e sa dove si fa ogni lavoro', () => {
  const code = readFileSync(at('src/Room.js'), 'utf8').replace(/\/\/.*$/gm, '');
  const used = new Set([...code.matchAll(/\broom\.(\w+)/g)].map((m) => m[1]));
  assert.deepEqual([...used].sort(), Object.keys(web.room).sort());
  const spots = code.match(/export const SPOTS = \{([\s\S]*?)\n\};/)[1];
  assert.deepEqual([...spots.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]).sort(), WORKS.map((w) => w.id).sort());
});
