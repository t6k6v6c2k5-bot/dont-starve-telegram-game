// Node 22.15+ / 23.5+: node city/tools/map-fix.mjs <src_dir> <dst_dir> [--dry]
// Use world metres for geometry and integer tile units for point storage.
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { registerHooks } from 'node:module';

const { positionals: [src, dst, extra], values: { dry } } = parseArgs({
  options: { dry: { type: 'boolean' } }, allowPositionals: true
});
if (!src || (!dst && !dry) || extra) throw Error('Usage: node map-fix.mjs <src_dir> <dst_dir> [--dry]');
if (!dry && existsSync(join(dst, 't')) && realpathSync(join(src, 't')) === realpathSync(join(dst, 't')))
  throw Error('Use a separate output directory');
process.env.MAP_DIR = resolve(src);
// Reuse the game's private placement rules without changing its public API or files.
// The decoder may move a point onto a road or into a building after loading it.
const kr = new URL('../public/kr/', import.meta.url).href;
const hook = registerHooks({ load(url, context, next) {
  if (!url.startsWith(kr)) return next(url, context);
  const mod = next(url, { ...context, format: 'module' });
  if (url === kr + 'data.js') mod.source += '\nexport { clearPaved, stopsOffTrack };';
  return mod;
} });
const { meta, tiles, contains } = await import('./map-offline.mjs');
const { clearPaved, stopsOffTrack, getTile } = await import('../public/kr/data.js');
hook.deregister();
const { q, ts } = meta;
const snap = x => Math.round(x * q) / q;

// Index across tile seams. A building belongs to just one tile even when it spans several.
const grid = new Map(), cell = x => Math.floor(x / 48), key = (i, j) => i + j * 65536;
const at = (x, y) => grid.get(key(cell(x), cell(y)));
function index(type, obj, [l, t, r, b], margin = 0) {
  for (let j = cell(t - margin); j <= cell(b + margin); j++)
    for (let i = cell(l - margin); i <= cell(r + margin); i++) {
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, {});
      (grid.get(k)[type] ||= []).push(obj);
    }
}
function segments(type, p, radius) {
  for (let i = 2; i < p.length; i += 2) {
    const x = p[i - 2], y = p[i - 1], u = p[i], v = p[i + 1], dx = u - x, dy = v - y;
    const len = Math.hypot(dx, dy);
    if (!len) continue;
    index(type, { x, y, tx: dx / len, ty: dy / len, len, radius },
      [Math.min(x, u), Math.min(y, v), Math.max(x, u), Math.max(y, v)], radius + 1);
  }
}
const traffic = new Set(['pri', 'sec', 'ter', 'res', 'svc', 'bus']);
const lineStops = new Map();
for (const a of meta.big) if (a.cls === 'water') index('water', a, a.bb);
for await (const { tile: t } of tiles()) {
  const synthetic = t.pts.filter(p => p.syn);
  if (synthetic.length) lineStops.set(t.key, synthetic);
  for (const b of t.blds) index('building', b, b.bb, 2);
  for (const a of t.areas) if (a.cls === 'water') index('water', a, a.bb);
  for (const r of t.rivers) segments('river', r.pts, r.w / 2);
  for (const r of t.roads) {
    if (r.flags & 2) continue;
    if (r.flags & 1) {
      // drawBridges in draw.js: the railing is 15 cm in from the deck edge.
      if (['foot', 'path', 'ped'].includes(r.cls))
        segments('bridge', r.pts, (r.cls === 'ped' ? r.w + 3.2 : Math.max(3, r.w + 1)) / 2);
    } else if (traffic.has(r.cls)) segments('road', r.pts, r.w / 2);
  }
  for (const r of t.rails) if (!(r.flags & 2)) segments('track', r.pts, 2.6);
}

function building(x, y, margin = 0) {
  const list = at(x, y)?.building;
  if (!list) return false;
  for (const b of list) {
    const bb = b.bb;
    if (x < bb[0] - margin || x > bb[2] + margin || y < bb[1] - margin || y > bb[3] + margin) continue;
    if (contains(b, x, y)) return true;
    // Include walls and respect courtyard holes, independent of ring winding.
    for (const r of b.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], a = x - r[j], c = y - r[j + 1];
      const k = Math.max(0, Math.min(1, (a * dx + c * dy) / (dx * dx + dy * dy || 1)));
      const d2 = (a - k * dx) ** 2 + (c - k * dy) ** 2;
      if (d2 <= 1e-12 || d2 < margin * margin) return true;
    }
  }
  return false;
}
function nearest(list, x, y, pad = 0) {
  let best;
  if (list) for (const s of list) {
    const { tx, ty, len, radius } = s;
    const u = Math.max(0, Math.min(len, (x - s.x) * tx + (y - s.y) * ty));
    const px = s.x + u * tx, py = s.y + u * ty, d = Math.hypot(x - px, y - py);
    if (d < radius + pad - 1e-9 && (!best || d < best.d)) best = { px, py, d, tx, ty, radius };
  }
  return best;
}
const road = (x, y) => nearest(at(x, y)?.road, x, y);
const wet = (x, y) => at(x, y)?.water?.some(a => contains(a, x, y)) || nearest(at(x, y)?.river, x, y);
const clear = (x, y, margin) => !building(x, y, margin) && !road(x, y) && !wet(x, y);
function offset(s, side, along = 0) {
  return [snap(s.px - side * s.ty + along * s.tx), snap(s.py + side * s.tx + along * s.ty)];
}
function kerb(x, y, s) {
  const side = (y - s.py) * s.tx - (x - s.px) * s.ty < 0 ? -1 : 1;
  const off = side * (s.radius + 1.5);
  // Try both perpendiculars first. At junctions walk along the kerb to clear the crossing.
  for (let i = 0; i <= 40 * q; i++) for (const k of i ? [i / q, -i / q] : [0])
    for (const d of [off, -off]) {
      const p = offset(s, d, k);
      if (clear(...p, 0.3) && !nearest(at(...p)?.track, ...p)) return p;
    }
  throw Error(`No free kerb near ${x}, ${y}`);
}
// Search the quantised grid for the nearest legal position, even at concave walls
// or where a second building or a road blocks the nearest exit.
function monument(x, y) {
  let best, limit = Infinity;
  function test(i, j) {
    const d2 = i * i + j * j;
    if (d2 >= limit) return;
    const a = x + i / q, b = y + j / q;
    if (clear(a, b, 2)) { best = [a, b]; limit = d2; }
  }
  for (let n = 1; n * n < limit; n++) for (let k = -n; k < n; k++) {
    test(n, k); test(-k, n); test(-n, -k); test(k, -n);
  }
  return best;
}
function railing(x, y) {
  const s = nearest(at(x, y)?.bridge, x, y, wet(x, y) ? 0.5 + 0.5 / q : 0.5 / q);
  if (!s) return;
  const side = (y - s.py) * s.tx - (x - s.px) * s.ty < 0 ? -1 : 1;
  // A rounded point can lie slightly to either side of the ideal railing.
  if (Math.abs(s.d - (s.radius - 0.15)) <= Math.SQRT1_2 / q) return [x, y];
  return offset(s, side * (s.radius - 0.15));
}

// One set per kind, shared by p and tr. At q=2 only five lattice sites are in range.
const seen = new Map(), neighbours = [];
const stride = ((meta.nx ?? Math.max(...meta.tiles.map(t => t[0])) + 1) + 2) * ts * q;
for (let i = -Math.floor(q / 2); i <= q / 2; i++) for (let j = -Math.floor(q / 2); j <= q / 2; j++)
  if (i * i + j * j <= q * q / 4) neighbours.push(i + stride * j);
function duplicate(kind, x, y) {
  if (!seen.has(kind)) seen.set(kind, new Set());
  const set = seen.get(kind), k = Math.round(x * q) + stride * Math.round(y * q);
  for (const off of neighbours) if (set.has(k + off)) return true;
  set.add(k);
  return false;
}

// Replace only numeric arrays. Re-serialising the tile would also rewrite escaped street names.
function replaceArray(text, name, data) {
  const re = new RegExp('("' + name + '"\\s*:\\s*)\\[(?:[\\d,\\s-]|\\[[\\d,\\s-]*\\])*\\]');
  if (!re.test(text)) throw Error('Unexpected tile field ' + name);
  return text.replace(re, (_, prefix) => prefix + JSON.stringify(data));
}
const labels = ['Деревья удалены', 'Остановки перенесены', 'Памятники перенесены', 'Фонари перенесены', 'Удалено из воды', 'Дубли удалены'];
const totals = labels.map(() => 0), changed = [], rows = [], examples = labels.map(() => []);
const duplicates = new Map();
const xy = (x, y) => [+x.toFixed(2), +y.toFixed(2)].join(', ');
if (!dry) mkdirSync(join(dst, 't'), { recursive: true });
for (const [i, j] of meta.tiles) {
  const id = i + '_' + j, file = 't/' + id + '.json', ox = i * ts, oy = j * ts;
  const tile = getTile(i, j);
  function inHouse(x, y, r) {
    if (building(x, y, 0.3)) return true;
    const p = { kind: 'tree', x, y, r };
    clearPaved({ roads: tile.roads, rails: tile.rails, areas: tile.areas, pts: [p] });
    return (p.x !== x || p.y !== y) && building(p.x, p.y, 0.3);
  }
  let text = readFileSync(join(src, file), 'utf8');
  const raw = JSON.parse(text), counts = labels.map(() => 0);
  function note(code, kind, x, y, to) {
    counts[code]++; totals[code]++;
    if (code === 5) duplicates.set(kind, (duplicates.get(kind) || 0) + 1);
    if (examples[code].length < 10) examples[code].push(`|${id}|${kind}|${xy(x, y)}|${to ? xy(...to) : 'удалено'}|${labels[code]}|`);
  }
  const tr = [];
  let tx = 0, ty = 0, lastX = 0, lastY = 0;
  for (let k = 0; k < raw.tr?.length; k += 3) {
    tx += raw.tr[k]; ty += raw.tr[k + 1];
    const x = ox + tx / q, y = oy + ty / q;
    if (inHouse(x, y, raw.tr[k + 2] / 10)) note(0, 'tr', x, y);
    else if (duplicate('tree', x, y)) note(5, 'tr', x, y);
    else { tr.push(tx - lastX, ty - lastY, raw.tr[k + 2]); lastX = tx; lastY = ty; }
  }
  if (raw.tr && tr.length !== raw.tr.length) text = replaceArray(text, 'tr', tr);
  const trRemoved = counts[0] + counts[5];
  const points = [];
  for (const p of raw.p) {
    const kind = meta.pts[p[0]], x = ox + p[1] / q, y = oy + p[2] / q;
    let to, code;
    if (kind === 'tree' || kind === 'yard_tree') {
      if (inHouse(x, y)) { note(0, kind, x, y); continue; }
    } else if (kind === 'stop' || kind === 'bus_stop' || kind === 'tram_stop') {
      const platform = { kind, x, y };
      stopsOffTrack({ rails: tile.rails, pts: [platform] });
      const s = road(x, y), after = road(platform.x, platform.y);
      if (s || after) { to = s ? kerb(x, y, s) : kerb(platform.x, platform.y, after); code = 1; }
    } else if (kind === 'memorial' || kind === 'lm' || kind === 'monument') {
      if (building(x, y)) { to = monument(x, y); code = 2; }
    } else if (kind === 'lamp' || kind === 'bench') {
      if (kind === 'lamp') { to = railing(x, y); code = 3; }
      if (!to && wet(x, y)) { note(4, kind, x, y); continue; }
    }
    const [a, b] = to || [x, y];
    if (duplicate(kind, a, b)) { note(5, kind, x, y); continue; }
    if (a !== x || b !== y) {
      note(code, kind, x, y, to);
      p[1] = Math.round((a - ox) * q); p[2] = Math.round((b - oy) * q);
    }
    points.push(p);
  }
  // Persist only misplaced generated platforms. addLineStops reuses a pole on the same side.
  for (const { x, y, kind, n } of lineStops.get(id) || []) {
    const s = road(x, y);
    if (!s) continue;
    const [a, b] = kerb(x, y, s);
    if (duplicate(kind, a, b)) continue;
    points.push([meta.pts.indexOf(kind), Math.round((a - ox) * q), Math.round((b - oy) * q), n]);
    note(1, kind + ' (линия)', x, y, [a, b]);
  }
  const edits = counts.reduce((a, b) => a + b, 0);
  if (!edits) continue;
  if (edits > trRemoved) text = replaceArray(text, 'p', points);
  changed.push(file);
  rows.push(`|${id}|${counts.join('|')}|`);
  if (!dry) writeFileSync(join(dst, file), text);
}
const report = [
  '# Исправления точек Mini KR', '', '[© OpenStreetMap contributors · ODbL](https://www.openstreetmap.org/copyright)', '',
  `Изменено тайлов ${changed.length} из ${meta.tiles.length}. Шаг координат ${1 / q} м.`, '',
  '|Тайл|' + labels.join('|') + '|', '|---|' + '---:|'.repeat(labels.length),
  '|Всего|' + totals.join('|') + '|', ...rows, '',
  '## Дубли по типам', '', ...Array.from(duplicates, ([kind, n]) => `- ${kind} · ${n}`), '',
  '## Примеры в метрах', '', '|Тайл|Тип|До|После|Правка|', '|---|---|---|---|---|', ...examples.flat(), ''
].join('\n');
if (dry) process.stdout.write(report);
else {
  writeFileSync(join(dst, 'changed.txt'), changed.map(f => f + '\n').join(''));
  writeFileSync(join(dst, 'report.md'), report);
  console.log(report.split('\n').slice(4, 9).join('\n'));
}
