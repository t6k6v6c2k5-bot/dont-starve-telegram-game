// Local adapter for kr/data.js. Use the game's decoder, including sign attachment,
// bridge heights and the final positions after yardify / clearPaved.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const built = '/home/user/dont-starve-telegram-game/city/build/map';
const dir = process.env.MAP_DIR || (existsSync(built) ? built : fileURLToPath(new URL('../build/map/', import.meta.url)));
export const sprites = existsSync(join(dir, 'spr/spr.json')) ? JSON.parse(readFileSync(join(dir, 'spr/spr.json'))) : {};
globalThis.location = { search: '' };
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} };
const { loadMeta, requestTile, pointAt, polyLen } = await import('../public/kr/data.js');
export { pointAt, polyLen };
export const { pointInRing, wallHeight, orientedRect } = await import('../public/kr/draw.js');

let raw;
async function local(path) {
  const name = path.slice('/map/'.length).split('?')[0], file = join(dir, name);
  if (!existsSync(file)) return { ok: false, status: 404 };
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (name.startsWith('t/')) raw = data;
  // Only public bus/minibus stops. No trolleybus data in the audit.
  if (name === 'transit.json') data.lines = data.lines.filter(l => l.t !== 'trolley');
  return { ok: true, json: () => data };
}
async function offline(fn) {
  const saved = globalThis.fetch;
  try { globalThis.fetch = local; return await fn(); }
  finally { globalThis.fetch = saved; }
}
export const meta = await offline(loadMeta);

export async function* tiles() {
  for (const [i, j] of meta.tiles) {
    const tile = await offline(() => requestTile(i, j));
    if (!tile) throw Error(`Cannot decode ${dir}/t/${i}_${j}.json`);
    yield { tile, raw };
    // data.js caches every tile. Release the heavy arrays as we advance.
    tile.pts = []; tile.plots = []; tile.lines = [];
    raw = null;
  }
}

export function geo(x, y) {
  return { lat: +(meta.bbox[3] - y / meta.ky).toFixed(6), lon: +(meta.bbox[0] + x / meta.kx).toFixed(6) };
}
export function contains({ rings, bb }, x, y) {
  if (x < bb[0] || y < bb[1] || x > bb[2] || y > bb[3] || !pointInRing(rings[0], x, y)) return false;
  for (let i = 1; i < rings.length; i++) if (pointInRing(rings[i], x, y)) return false;
  return true;
}
