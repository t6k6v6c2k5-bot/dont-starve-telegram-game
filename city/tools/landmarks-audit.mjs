// node tools/landmarks-audit.mjs — offline inventory of the built map, no browser.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { contains, geo, meta, orientedRect, pointAt, polyLen, sprites, tiles, wallHeight } from './map-offline.mjs';

const refs = JSON.parse(readFileSync(new URL('landmarks-photos.json', import.meta.url)));
const photos = new Map(refs.map(([id, x, y, name, note, source, photo], i) => [id, { x, y, rank: i + 1, name, note, source, photo }]));
const objects = [], issues = [], counts = { tiles: meta.tiles.length, buildings: 0, signs: 0, trees: 0, stops: 0, benchesAndLamps: 0 };
const checks = {
  height: 'Здание без высоты', school: 'Школа ниже двух этажей', church: 'Храм без купола или креста',
  atb: 'АТБ без жёлто-синего фасада', falseAtb: 'Модель АТБ без вывески АТБ',
  memorial: 'Памятник внутри здания', stop: 'Остановка на проезжей части',
  treeBuilding: 'Дерево в здании', treeRoad: 'Дерево на дороге', treeRail: 'Дерево на рельсах',
  water: 'Лавка или фонарь в воде', duplicate: 'Одинаковые названия в пределах 20 м'
};
const round = n => Math.round(n * 100) / 100;
const position = (x, y) => ({ x: round(x), y: round(y), ...geo(x, y) });
const normalize = s => s.toLowerCase().replace(/[«»"’'\s-]+/g, '');
const names = new Map();
function issue(code, p, detail, score = 0) {
  issues.push({ code, ...position(p.x, p.y), detail, score });
}
function checkName(name, p, id) {
  const key = normalize(name);
  if (!key) return;
  const group = names.get(key) || [];
  for (const q of group) {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d <= 20) issue('duplicate', p, `${name} · ${id} ↔ ${q.id} (${round(q.x)}, ${round(q.y)}), ${round(d)} м`);
  }
  group.push({ x: p.x, y: p.y, id });
  names.set(key, group);
}
function add(id, kind, name, p, score, extra = {}) {
  const candidate = photos.get(id);
  // Tile indices may shift when rebuilding the map.
  const ref = candidate && Math.hypot(p.x - candidate.x, p.y - candidate.y) < 10 ? candidate : null;
  const o = { id, kind, name: ref?.name || name || null, ...position(p.x, p.y), score: Math.round(score),
    height: null, levels: null, roofShape: null, roofColor: null, ...extra,
    reference: ref || 'нужно фото' };
  if (ref && name && ref.name !== name) o.tileName = name;
  objects.push(o);
  return o;
}
function areaOf(r) {
  let a = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
  return Math.abs(a) / 2;
}
// Use an interior point even for L-shaped footprints and courtyards.
function middle(poly) {
  const [l, t, r, b] = poly.bb, x = (l + r) / 2, y = (t + b) / 2;
  if (contains(poly, x, y)) return { x, y };
  const xs = [];
  for (const p of poly.rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > y) !== (p[j + 1] > y)) xs.push(p[i] + (y - p[i + 1]) * (p[j] - p[i]) / (p[j + 1] - p[i + 1]));
  }
  xs.sort((a, b) => a - b);
  let best = 0;
  for (let i = 2; i < xs.length; i += 2) if (xs[i + 1] - xs[i] > xs[best + 1] - xs[best]) best = i;
  return xs.length >= 2 ? { x: (xs[best] + xs[best + 1]) / 2, y } : { x, y };
}

// Match drawBuilding at detail scale, including special roofs and snow (kr/draw.js, civic.js).
function buildingInfo(b, sign = false) {
  const church = b.kind === 'church', f = b.flags;
  let roofShape = 'плоская', roofColor = b.kind === 'ruin' ? '#a9a39b' : ['ind', 'tank'].includes(b.kind) ? '#dde2e7' : '#f2f5f8';
  const extra = {};
  if (b.lm && !sign) {
    extra.lm = b.lm;
    if (b.lmAt) extra.lmAt = b.lmAt;
  }
  if (b.lm === 3) { roofShape = 'наклонный циферблат'; roofColor = '#1d3326'; }
  else if (b.lm === 1 || b.lm === 2) roofColor = b.lm === 1 ? '#5b5e62' : '#4d5155';
  else if (b.atb) extra.facade = (b.seed >>> 6) % 3 === 0 ? 'atb_blue' : 'atb_dark';
  else if (b.dealer) extra.facade = b.dealer.n;
  else if (b.mkt && !(f & 9)) { roofShape = 'свод'; roofColor = 'серо-голубая'; }
  else if (church || f & 8 || (f & 1 && (b.kind !== 'apt' || f & 4))) {
    roofShape = (f & 12 || !(f & 1)) ? 'вальмовая' : 'двускатная';
    const [r, g, blue] = b.roofCol ? b.roofCol.slice(1).match(/../g).map(c => parseInt(c, 16)) : [0, 0, 0];
    const grey = Math.max(r, g, blue) - Math.min(r, g, blue) < 22;
    roofColor = church ? 'зелёная' : grey ? 'шифер' : r >= g && r > blue ? 'красная' : g > blue ? 'зелёная' : 'шифер';
    if (church) {
      const { len, wid } = orientedRect(b.rings[0]), large = len * wid >= 90;
      const domes = len > 0 && wid > 0 ? 1 + 4 * (large && len > 20 && wid > 11) + (large && len > 1.35 * wid && len > 13) : 0;
      Object.assign(extra, { domes, crosses: domes, domeColor: (b.seed & 3) !== 3 ? 'золото' : (b.seed & 4) ? 'синий' : 'зелёный' });
    }
  }
  if (b.roofCol) extra.tileRoofColor = b.roofCol;
  if (b.col) extra.osmFacade = b.col; // bc combines building:colour and building:material=brick.
  return { height: round(wallHeight(b)), levels: b.atb || b.dealer ? 1 : b.lv, tileHeight: b.h, tileLevels: b.lv, roofShape, roofColor, ...extra };
}

// A city-wide grid also catches overhanging footprints, river banks and roads across tile seams.
const grid = new Map(), cell = n => Math.floor(n / 48), key = (i, j) => i + 4096 * j;
function index([l, t, r, b], type, obj) {
  for (let j = cell(t); j <= cell(b); j++) for (let i = cell(l); i <= cell(r); i++) {
    const k = key(i, j);
    if (!grid.has(k)) grid.set(k, {});
    (grid.get(k)[type] ||= []).push(obj);
  }
}
function segments(line, type, radius) {
  const p = line.pts;
  for (let i = 2; i < p.length; i += 2) {
    const x = p[i - 2], y = p[i - 1], u = p[i], v = p[i + 1], dx = u - x, dy = v - y;
    if (!dx && !dy) continue;
    index([Math.min(x, u) - radius, Math.min(y, v) - radius, Math.max(x, u) + radius, Math.max(y, v) + radius],
      type, { x, y, dx, dy, len2: dx * dx + dy * dy, r2: radius ** 2, label: line.name || line.cls });
  }
}
function hit(lines, x, y) {
  if (!lines) return;
  for (const s of lines) {
    const u = x - s.x, v = y - s.y, k = Math.max(0, Math.min(1, (u * s.dx + v * s.dy) / s.len2));
    if ((u - k * s.dx) ** 2 + (v - k * s.dy) ** 2 < s.r2) return s;
  }
}
const traffic = new Set(['pri', 'sec', 'ter', 'res', 'svc', 'bus']);
const zones = new Set(['park', 'pitch', 'market', 'school']);
const points = new Set(['memorial', 'headframe', 'tvtower', 'fountain', 'aircraft', 'church', 'fuel', 'chimney', 'cooling', 'mast']);
// Unlike the substring test in data.js, do not count ПривАТБанк as a supermarket.
const atb = /(?:^|[^\p{L}])(?:атб|atb)(?!\p{L})/iu;
function spriteInfo(p) {
  // PROP_SPR in draw.js. Projected sprite size includes perspective and transparent padding.
  const sprite = p.kind === 'memorial' ? ['obelisk3d', 'stele3d', 'statue', 'tank3d', 'obelisk3d', 'stele3d', 'statue', 'flame'][(p.n >>> 3) % 8]
    : p.kind.endsWith('_stop') ? 'bus_stop3d' : p.kind === 'headframe' ? 'headframe3d' : p.kind;
  const s = sprites[sprite];
  return s ? { sprite, projectedHeight: round(s[3] * s[4] / s[2]) } : {};
}
const trees = [], markers = [], stops = [];
for (const a of meta.big) if (a.cls === 'water') index(a.bb, 'water', a);
for await (const { tile: t, raw } of tiles()) {
  const hosts = new Map();
  for (const b of t.blds) {
    counts.buildings++;
    index(b.bb, 'building', b);
    for (const s of b.signs || []) hosts.set([s.x, s.y, s.name].join('|'), b);
    const a = Math.max(0, areaOf(b.rings[0]) - b.rings.slice(1).reduce((sum, r) => sum + areaOf(r), 0));
    if (!b.signs && !b.lm && !b.dealer && !b.mkt && !b.col && !photos.has(b.id) && b.h > 0 &&
        !['church', 'school', 'hosp', 'com'].includes(b.kind) && a < 5000 && b.lv < 12) continue;
    const title = b.signs?.find(s => s.k === 'other'), info = buildingInfo(b);
    const isAtb = b.signs?.some(s => atb.test(s.name));
    const name = title?.name || b.dealer?.n || (b.atb && isAtb ? 'АТБ' : null);
    const o = add(b.id, b.kind, name, title || middle(b), a * info.height, { area: round(a), ...info });
    if (!(b.h > 0 && info.height > 0)) issue('height', o, b.id, o.score);
    if (b.kind === 'school' && !(b.lv >= 2)) issue('school', o, `${b.id} · ${b.lv} эт.`, o.score);
    if ((b.kind === 'church' || /^(храм|церква|собор)\s/i.test(name)) && !(info.domes && info.crosses))
      issue('church', o, b.id, o.score);
    if (b.atb && !isAtb) issue('falseAtb', o, b.id + ' · ' + b.signs.map(s => s.name).join(', '), o.score);
    if (isAtb && info.facade !== 'atb_blue')
      issue('atb', o, b.id + (b.atb ? ' · графитовый' : ' · только вывеска'), o.score);
    if (b.mkt) o.market = true;
    if (o.name?.startsWith('Вокзал')) o.category = 'station';
    else if (/(?:^|\s)(?:ТР?Ц|ТРК|mall)(?:\s|$)|Сонячна галерея|Victory Plaza/iu.test(o.name)) o.category = 'mall';
    else if (isAtb) o.category = 'atb';
    else if (b.mkt) o.category = 'market';
    if (title) o.sign = [title.x, title.y];
  }
  const titles = new Set();
  for (const [i, [dx, dy, name, k]] of (raw.s || []).entries()) {
    counts.signs++;
    const x = t.i * meta.ts + dx / meta.q, y = t.j * meta.ts + dy / meta.q;
    const b = hosts.get([x, y, name].join('|')), kind = meta.signs[k], id = t.key + ':s' + i;
    checkName(name, { x, y }, id);
    if (kind === 'other' && b && !titles.has(b)) { titles.add(b); continue; } // already the building title
    const o = add(id, kind, name, { x, y }, b ? 250 : 100, b ? { building: b.id, ...buildingInfo(b, true) } : {});
    if (!b && atb.test(name)) issue('atb', o, id + ' · нет привязки к зданию');
  }
  for (const [i, a] of t.areas.entries()) {
    if (a.cls === 'water') index(a.bb, 'water', a);
    if (zones.has(a.cls)) add(t.key + 'a' + i, a.cls + (a.cls === 'school' ? '_area' : ''), null, middle(a), a.area, { area: a.area });
  }
  for (const river of t.rivers) segments(river, 'river', river.w / 2);
  for (const [kind, lines] of [['road', t.roads], ['rail', t.rails]]) for (const [i, line] of lines.entries()) {
    if (line.flags & 2) continue; // tunnel
    if (line.flags & 1) {
      const len = polyLen(line.pts), id = t.key + ':' + kind + i;
      segments({ pts: line.pts, name: id }, 'deck', (line.w || 4) / 2 + 1 + 0.5 / meta.q); // within 1 m of deck edge, allowing for quantisation
      add(id, kind + '_bridge', line.name, pointAt(line.pts, len / 2), len * (line.w || 4) * line.H,
        { height: line.H, length: round(len), type: line.cls });
    } else if (kind === 'rail' || traffic.has(line.cls)) segments(line, kind, kind === 'rail' ? 1.7 : line.w / 2);
  }
  const xy = [];
  for (const p of t.pts) {
    if (p.kind === 'tree' || p.kind === 'yard_tree') { xy.push(p.x, p.y); continue; }
    if (points.has(p.kind)) {
      const o = add([p.kind, p.x, p.y].join(':'), p.kind, p.name, p, p.kind === 'memorial' ? 9000 : 1000, { variant: p.n, ...spriteInfo(p) });
      if (p.kind === 'church') issue('church', o, 'Точка без модели храма');
    }
    if (p.kind === 'bus_stop' || p.kind === 'tram_stop') stops.push(p);
    if (['memorial', 'bus_stop', 'tram_stop', 'lamp', 'bench'].includes(p.kind)) markers.push(p);
  }
  trees.push(Float64Array.from(xy));
  counts.trees += xy.length / 2;
}

// Tile poles have no name field. Keep the names generated by data.js and
// associate other route labels with the nearest pole on the right (as in addLineStops).
counts.stops = stops.length;
for (const s of meta.tstops) {
  let best, distance = 35;
  for (const p of stops) {
    const dx = p.x - s.x, dy = p.y - s.y;
    if (s.tram !== (p.kind === 'tram_stop') || dy * s.tx - dx * s.ty < 0) continue;
    const d = Math.hypot(dx, dy);
    if (d < distance) { best = p; distance = d; }
  }
  if (best && !best.name && distance < (best.distance ?? Infinity)) {
    best.label = s.name; best.distance = distance;
  }
}
for (const p of markers) {
  const { x, y, kind } = p, g = grid.get(key(cell(x), cell(y))) || {};
  if (kind === 'memorial') {
    const b = g.building?.find(b => contains(b, x, y));
    if (b) issue('memorial', p, b.id, 9000);
  } else if (kind === 'lamp' || kind === 'bench') {
    counts.benchesAndLamps++;
    if (g.water?.some(a => contains(a, x, y)) || hit(g.river, x, y)) {
      const deck = hit(g.deck, x, y);
      issue('water', p, kind + (deck ? ' · у настила моста ' + deck.label : ''));
    }
  } else {
    const name = p.name || p.label, road = hit(g.road, x, y);
    if (road) issue('stop', p, (name || kind) + ' · ' + road.label);
    if (name) {
      const id = [kind, round(x), round(y)].join(':');
      checkName(name, p, id);
      add(id, kind, name, p, 50, { labelSource: p.name ? 'game' : 'nearest', distance: round(p.distance || 0), ...spriteInfo(p) });
    }
  }
}
for (const xy of trees) for (let i = 0; i < xy.length; i += 2) {
  const x = xy[i], y = xy[i + 1], g = grid.get(key(cell(x), cell(y)));
  if (!g) continue;
  if (g.building) for (const b of g.building) if (contains(b, x, y)) {
    issue('treeBuilding', { x, y }, b.id, Math.round(areaOf(b.rings[0]) * wallHeight(b))); break;
  }
  const road = hit(g.road, x, y), rail = hit(g.rail, x, y);
  if (road) issue('treeRoad', { x, y }, road.label);
  if (rail) issue('treeRail', { x, y }, rail.label);
}

const priority = (a, b) => (a.reference?.rank ?? 1e6) - (b.reference?.rank ?? 1e6) || b.score - a.score || a.y - b.y || a.x - b.x;
objects.sort(priority);
issues.sort(priority);
const totals = Object.fromEntries(Object.keys(checks).map(k => [k, issues.filter(i => i.code === k).length]));
counts.photos = objects.filter(o => o.reference.rank).length;
counts.objects = objects.length;
counts.issues = issues.length;
const attribution = '© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright';
const out = new URL('../../.ai/audit/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('landmarks.json', out), JSON.stringify({ attribution, version: meta.v, counts, checks, totals, objects, issues }, null, 1) + '\n');

const md = [
  '# Кривой Рог · сверка карты Mini KR', '', '[© OpenStreetMap contributors · ODbL](https://www.openstreetmap.org/copyright)',
  '', `Сборка ${meta.v}. Тайлов ${counts.tiles}, зданий ${counts.buildings}, вывесок ${counts.signs}, деревьев ${counts.trees}, остановок ${counts.stops}, лавок и фонарей ${counts.benchesAndLamps}.`,
  `В каталоге ${objects.length} записей. Сначала ${counts.photos} ориентиров по узнаваемости, далее здания по площади основания × высоту стен, территории по площади, мосты по объёму настила. Для точек фиксированный вес по типу.`,
  '', 'Координаты x, y в метрах от северо-запада, затем широта и долгота. У зданий указаны метры до карниза и этажи на детальном масштабе, у мостов высота настила. У вывесок параметры относятся к зданию. Прочерк означает отсутствие данных или неприменимость.',
  'Цвет плоской крыши учитывает снег, у скатной указан материал. В JSON tileHeight, tileLevels и tileRoofColor хранят значения сборки до поправок рендера. Для храмов указан цвет глав, колокольня учитывается в числе куполов. Для спрайтов указана высота изображения в проекции (projectedHeight), физической высоты в тайлах нет.',
  '', 'В тайлах нет исходных building:levels, roof:shape, roof:colour, wikipedia и wikidata. Этажность и форму могли определить по теням или правилам застройки. Цвет кровли в bx получен из снимка. Поле bc сохраняет пересчитанный building:colour или цвет кирпича по building:material, они неразличимы. В таблице это «фасад OSM».',
  'Имена зданий берутся из вывесок other (до 28 символов). Имена в фотоподборке сопоставлены вручную, для безымянных объектов по месту. Фото и описания из открытой выдачи служат ориентирами и могут быть архивными. Перед правками проверить ракурс, дату и привязку.',
  'Территории и мосты могут быть разрезаны границами тайлов. pitch объединяет стадионы, площадки и спорткомплексы, school_area включает также больницы и детсады. Названия остановок взяты из автобусных линий без троллейбусных данных. Знак ≈ обозначает ближайшую платформу справа до 35 м.',
  '', '## Ориентиры с фотографиями', '',
  '|№|Объект и ID|x, y|В игре · м / эт. · крыша|Что сверить|Источник|', '|---|---|---|---|---|---|'
];
const clean = s => String(s).replaceAll('|', '\\|').replace(/[\r\n]+/g, ' ').replaceAll('<', '&lt;');
const xy = p => p.x + ', ' + p.y;
const shape = o => (o.sprite ? o.sprite + ' · проекция ' + o.projectedHeight + ' м' : o.roofShape ? o.roofShape + ' · ' + o.roofColor : '—') +
  (o.domes ? ` · глав ${o.domes} (${o.domeColor})` : '') + (o.facade ? ' · ' + o.facade : '') + (o.lm ? ' · lm=' + o.lm : '');
const dims = o => (o.height ?? '—') + ' / ' + (o.levels ?? '—');
for (const o of objects) if (o.reference.rank) {
  const r = o.reference;
  md.push(`|${r.rank}|${clean(o.name)} · ${o.id}|${xy(o)}|${o.kind} · ${dims(o)} · ${shape(o)}|${r.note}|[Фото](<${r.photo}>) · [страница](<${r.source}>)|`);
}
md.push('', '## Подозрительное', '',
  `Всего ${issues.length} кандидатов на проверку. Это не подтверждённые ошибки. Координаты после коррекции в data.js. Проверяется точка опоры с учётом внутренних дворов. Дороги проверены по полуширине, пути в пределах 1,7 м от оси, без мостов и тоннелей. Включены реки и крупные водоёмы из big.json.`,
  'Графитовый АТБ может соответствовать новому оформлению. Отдельно проверены ложные совпадения — в data.js шаблон /атб|atb/i срабатывает на «ПривАТБанк». Школа может оказаться детсадом, мемориал — настенной доской. У корректной модели church купол с крестом появляется автоматически. Дубли ищутся среди подписей и остановок без учёта регистра, кавычек и пробелов.',
  '', '|Проверка|Всего|Примеры x, y · подробности (все результаты в JSON)|', '|---|---:|---|');
for (const [code, label] of Object.entries(checks)) {
  const list = issues.filter(i => i.code === code);
  md.push(`|${label}|${list.length}|${list.slice(0, list.length <= 8 ? 8 : 4).map(i => xy(i) + ' · ' + clean(i.detail)).join('<br>') || '—'}|`);
}
md.push('', '## Каталог', '', '|ID|Название|kind|x, y|lat, lon|м / эт.|Крыша и модель|Сверка|', '|---|---|---|---|---|---|---|---|');
for (const o of objects) {
  const ref = (o.osmFacade ? 'фасад OSM ' + o.osmFacade + ' · ' : '') + (o.reference.rank ? 'фото №' + o.reference.rank : 'нужно фото');
  md.push(`|${o.id}|${o.labelSource === 'nearest' ? '≈ ' : ''}${clean(o.name || '—')}|${o.kind}${o.category ? ' · ' + o.category : ''}|${xy(o)}|${o.lat}, ${o.lon}|${dims(o)}|${shape(o)}|${ref}|`);
}
writeFileSync(new URL('landmarks.md', out), md.join('\n') + '\n');
console.log(counts, totals);
if (counts.photos !== refs.length) console.warn('Check landmark IDs against this map version:', refs.filter(([id]) => !objects.some(o => o.id === id && o.reference.rank)).map(r => r[0]));
