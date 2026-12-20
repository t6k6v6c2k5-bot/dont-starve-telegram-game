// Mini KR hangouts ("пойти на кофе / выпить / погулять") and the players' needs, Sims-style.
// From a player's card: invite them for a coffee, a drink or a walk at a time and a real place on the map
// (a cafe / bar sign from OSM, or a park) between both homes. Once accepted, the worker lists it in the public
// /api/life/pulse, and on every viewer's map both characters walk there along the pavements (the routine.js
// pedestrian graph), stand at a little table with cups for the meeting, and walk home again. The position is a
// function of the clock and the map, so everybody sees the same thing. Needs (Сытость, Энергия, Общение,
// Веселье) are computed by the worker (kr/needs.js); the client shows the bars in my card and a mood emoji
// over every player's character. "🧭 Добраться" in the card takes you there yourself (kr/control.js: on foot, by
// trolleybus / marshrutka, or in your own car); come within ~40 m at the time and you sit down at the table.
import { getTile, requestTile, tilesIn, appVisible, onAppVisibility, META } from './data.js';
import { Graph } from './routine.js';
import { kyivTime } from './schedule.js';
import { avatarSprite, cleanLook, randomLook } from './avatar.js';
import { textBubble } from './chat.js';
import { NEEDS, NEED_LABEL, NEED_ICON } from './needs.js';

export const KINDS = {
  coffee: { e: '☕', label: 'На кофе', ask: 'Позвать на кофе', what: 'кофе', go: 'идёт на кофе', at: 'пьёт кофе', done: 'выпили кофе', place: 'Кофейня' },
  drink: { e: '🍺', label: 'Выпить', ask: 'Позвать выпить', what: 'по бокалу', go: 'идёт посидеть в баре', at: 'сидит за бокалом', done: 'посидели за бокалом', place: 'Бар или кафе' },
  walk: { e: '🚶', label: 'Погулять', ask: 'Позвать погулять', what: 'прогулка', go: 'идёт на прогулку', at: 'гуляет', done: 'погуляли', place: 'Парк или сквер' },
};
const ERR = {
  'too far': 'Это место слишком далеко от вас обоих', 'bad time': 'Выбери время в ближайшие сутки', 'drink hours': 'Выпить можно позвать с 12:00 до 23:00', 'day hours': 'Позвать можно с 07:00 до 23:00',
  'day limit': 'На сегодня хватит приглашений', 'already invited': 'Ты уже позвал(а) этого жителя — ждём ответа', already: 'Уже договорились', busy: 'В это время уже есть встреча',
  'you ignore': 'Ты скрыл(а) этого жителя', 'no home': 'Сначала выбери дом', 'no such player': 'Этот житель уехал', late: 'Это время уже прошло',
  gone: 'Приглашение больше не действует', 'no player': 'Сначала создай персонажа', 'bad initData': 'Открой город заново из Telegram',
};
const WALK = 1.3, HEAD = 3.2, SEAT = 1.25; // half the distance between the two at a table, m
const COFFEE_RE = /кав|коф|coffee|caf[eé]|кафе|кондит|чай|tea|cup|brew|espresso|бариста|пекар|bakery/i;
const DRINK_RE = /бар|паб|pub|\bbar\b|пив|beer|lounge|гастро|izakaya|wine|вин|ресторан|grill|гриль|craft|крафт/i;
const ROAD_CLS = new Set(['pri', 'sec', 'ter', 'res']);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (cls, text) => { const b = el('button', cls, text); b.type = 'button'; return b; };
const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
const shortSt = s => String(s).replace(/^(.+)\sвулиця$/i, 'вул. $1').replace(/^вулиця\s/i, 'вул. ').replace(/^проспект\s/i, 'пр. ').replace(/\sпроспект$/i, ' пр.').replace(/^провулок\s/i, 'пров. ').replace(/^бульвар\s/i, 'бул. ').replace(/^площа\s/i, 'пл. ');
const hm = t => new Date(t).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' });
function whenText(t) {
  const d = x => new Date(x).toLocaleDateString('ru', { timeZone: 'Europe/Kyiv' });
  return (d(t) === d(Date.now()) ? 'сегодня' : d(t) === d(Date.now() + 864e5) ? 'завтра' : new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' })) + ' в ' + hm(t);
}
function mini(look) {
  const c = el('canvas', 'soc-av'); c.width = 12; c.height = 23;
  try { c.getContext('2d').drawImage(avatarSprite(cleanLook(look || {}), 'down', 0), 0, 0); } catch (e) {}
  return c;
}
function* tilesAround(x, y, R) { for (const [i, j] of tilesIn(x - R, y - R, x + R, y + R)) { const t = getTile(i, j); if (t) yield t; } }
async function loadAround(x, y, R) {
  const wait = [];
  for (const [i, j] of tilesIn(x - R, y - R, x + R, y + R)) if (!getTile(i, j)) { const p = requestTile(i, j); if (p && p.then) wait.push(p); }
  if (wait.length) await Promise.all(wait);
}
const inRing = (r, x, y) => { let c = false; for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) { const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
function nearestStreet(x, y) {
  let best = null, bd = 120;
  for (const t of tilesAround(x, y, 120)) for (const r of t.roads) {
    if (!r.name || !ROAD_CLS.has(r.cls)) continue;
    const p = r.pts;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], ay = p[i - 1], dx = p[i] - ax, dy = p[i + 1] - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), d = Math.hypot(ax + dx * u - x, ay + dy * u - y);
      if (d < bd) { bd = d; best = r.name; }
    }
  }
  return best;
}
const doorOf = h => ({ x: h.ex ?? h.x, y: h.ey ?? h.y });

// ---------------------------------------------------------------- places for a hangout between two homes
export async function placesFor(kind, hA, hB) {
  // around the middle when the two live close, and around each home too (people from opposite ends of the city meet
  // near one of them); the server accepts a place within 3.5 km of either home
  const A = doorOf(hA), B = doorOf(hB), mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, AB = Math.hypot(A.x - B.x, A.y - B.y);
  const centres = AB < 2400 ? [[mx, my, Math.min(1500, Math.max(600, AB / 2 + 350))]] : [];
  centres.push([A.x, A.y, 900], [B.x, B.y, 900]);
  for (const [x, y, R] of centres) await loadAround(x, y, R);
  const out = [], seen = new Set(), seenT = new Set();
  const D = (x, y) => Math.max(Math.hypot(x - A.x, y - A.y), Math.hypot(x - B.x, y - B.y));
  const near = (x, y) => Math.min(Math.hypot(x - A.x, y - A.y), Math.hypot(x - B.x, y - B.y));
  const tiles = []; for (const [x, y, R] of centres) for (const t of tilesAround(x, y, R)) if (!seenT.has(t)) { seenT.add(t); tiles.push(t); }
  const score = (x, y) => (AB < 2400 ? D(x, y) : near(x, y) * 2);
  if (kind === 'walk') {
    const areas = [...META.big || []]; for (const t of tiles) areas.push(...t.areas);
    for (const a of areas) {
      if ((a.cls !== 'park' && a.cls !== 'wood' && a.cls !== 'ped') || a.area < 2500) continue;
      let x = (a.bb[0] + a.bb[2]) / 2, y = (a.bb[1] + a.bb[3]) / 2;
      if (!inRing(a.rings[0], x, y)) { const r = a.rings[0]; let sx = 0, sy = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { sx += r[2 * i]; sy += r[2 * i + 1]; } x = sx / n; y = sy / n; if (!inRing(r, x, y)) continue; }
      if (a.area > 200000) { // a big park or wood: the edge nearest the nearer home, not its far-away middle
        const H = Math.hypot(x - A.x, y - A.y) < Math.hypot(x - B.x, y - B.y) ? A : B, r = a.rings[0]; let bd = Infinity, bx = x, by = y;
        for (let i = 0; i < r.length; i += 2) { const d = Math.hypot(r[i] - H.x, r[i + 1] - H.y); if (d < bd) { bd = d; bx = r[i]; by = r[i + 1]; } }
        x = bx + (x - bx) * 0.08; y = by + (y - by) * 0.08;
      }
      if (near(x, y) > 3200) continue;
      const k = Math.round(x / 80) + '_' + Math.round(y / 80); if (seen.has(k)) continue; seen.add(k);
      const st = nearestStreet(x, y);
      out.push({ x, y, n: (a.cls === 'wood' ? 'лесопарк' : a.cls === 'ped' ? 'площадь' : a.area > 40000 ? 'парк' : 'сквер') + (st ? ' у ' + shortSt(st) : ''), score: score(x, y) - Math.min(300, a.area / 200) });
    }
    out.sort((p, q) => p.score - q.score);
    const list = out.slice(0, 3);
    for (const [H, h] of [[A, hA], [B, hB]]) { // always possible: a walk round one of the two yards
      const st = h.street || nearestStreet(H.x, H.y);
      list.push({ x: H.x, y: H.y, n: 'двор' + (st ? ' у ' + shortSt(st) : ''), score: 0 });
    }
    return list.slice(0, 5).map(({ score, ...p }) => ({ ...p, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
  }
  for (const t of tiles) for (const b of t.blds) for (const sg of b.signs || []) {
    if (sg.k !== 'cafe' || !sg.name) continue;
    if (near(sg.x, sg.y) > 3200) continue;
    const k = sg.name.toLowerCase(); if (seen.has(k + Math.round(sg.x / 50))) continue; seen.add(k + Math.round(sg.x / 50));
    const fit = (kind === 'coffee' ? COFFEE_RE : DRINK_RE).test(sg.name), other = (kind === 'coffee' ? DRINK_RE : COFFEE_RE).test(sg.name);
    out.push({ x: sg.x, y: sg.y, n: sg.name.replace(/["«»]/g, '').replace(/\s*\d+[а-яa-z]?\s*$/i, '').trim().slice(0, 40), b: b.id, score: score(sg.x, sg.y) - (fit ? 500 : 0) + (kind === 'coffee' && other ? 200 : 0) });
  }
  out.sort((p, q) => p.score - q.score);
  return out.slice(0, 4).map(({ score, ...p }) => ({ ...p, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
}

// ---------------------------------------------------------------- where the meeting stands
function spotOf(hg, G) {
  const p = hg.poi;
  const free = (x, y) => !G.onCar(x, y, 0.4) && !G.inBld(x, y);
  if (p.b) { // in front of the cafe's wall nearest its sign, out on the pavement: a little terrace table
    const [tk, bi] = String(p.b).split(':'), [ti, tj] = tk.split('_').map(Number), b = getTile(ti, tj)?.blds?.[+bi];
    if (b) {
      const r = b.rings[0], n = r.length / 2; let best = null, bd = Infinity;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1); if (L < 3) continue;
        const u = Math.max(0.2, Math.min(0.8, ((p.x - x1) * (x2 - x1) + (p.y - y1) * (y2 - y1)) / (L * L))), wx = x1 + (x2 - x1) * u, wy = y1 + (y2 - y1) * u;
        const nx = (y2 - y1) / L, ny = -(x2 - x1) / L, d = Math.hypot(wx - p.x, wy - p.y) + (ny > 0.35 ? 0 : 60); // a wall facing us (south): the building would hide the table behind any other
        if (d < bd) { bd = d; best = { wx, wy, nx, ny, tx: (x2 - x1) / L, ty: (y2 - y1) / L }; }
      }
      if (best) for (const o of [2.6, 3.6, 5]) {
        const x = best.wx + best.nx * o, y = best.wy + best.ny * o; if (!free(x, y)) continue;
        if (free(x + 1.3, y) && free(x - 1.3, y)) return { x, y, tx: 1, ty: 0 }; // side by side across the screen
        if (free(x + best.tx, y + best.ty) && free(x - best.tx, y - best.ty)) return { x, y, tx: best.tx, ty: best.ty };
      }
    }
  }
  for (const r of [0, 3, 6, 10, 15]) for (let k = 0; k < (r ? 8 : 1); k++) { const a = k * Math.PI / 4, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (free(x, y)) return { x, y, tx: 1, ty: 0 }; }
  return { x: p.x, y: p.y, tx: 1, ty: 0 };
}
function posAt(P, t) {
  if (t <= 0) return { x: P[0][0], y: P[0][1], dx: 0, dy: 1, moving: false };
  let lo = 0, hi = P.length - 1;
  if (t >= P[hi][2]) { const a = P[Math.max(0, hi - 1)]; return { x: P[hi][0], y: P[hi][1], dx: P[hi][0] - a[0], dy: P[hi][1] - a[1], moving: false }; }
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][2] <= t) lo = m; else hi = m; }
  const a = P[lo], b = P[hi], k = (t - a[2]) / Math.max(1e-6, b[2] - a[2]);
  if (a[0] === b[0] && a[1] === b[1]) return { x: a[0], y: a[1], dx: 0, dy: 1, moving: false };
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: b[0] - a[0], dy: b[1] - a[1], moving: true };
}

// ---------------------------------------------------------------- the hangouts on the map, the card, the needs
export class Hangouts {
  // o: { api, me() -> { player }, inTg(), toast, buzz, find(name) -> resident, select(name), chat, demo }
  constructor(o) {
    this.o = o;
    this.list = []; this.moods = {}; this.mine = null; this.done = [];
    this.plans = new Map(); this.spots = new Map(); this.loops = new Map(); this.loopQ = new Set(); this.nudged = new Set(); this.queue = []; this.building = false;
    this.drawn = new Map(); this.demoRes = new Map();
    this.announced = new Set(JSON.parse(localStorage.getItem('hg-seen') || '[]'));
    this.pick = null; // the invite being composed: { name, kind, at, poi, places }
  }
  find(n) { return this.o.find(n) || this.demoRes.get(String(n).toLowerCase()) || null; }
  isMe(r) { const p = this.o.me().player; return !!(r && r.tg && ((p && r.n.toLowerCase() === p.name.toLowerCase()) || (this.o.demo && r.me))); }
  start() { // again once the character is created (app.js saveMe): the polling below needs a player
    const first = !this.started; this.started = true;
    if (first) { this.pulse(); setInterval(() => { if (appVisible()) this.pulse(); }, 60e3); }
    if (!this.polling && this.o.inTg() && this.o.me().player) {
      this.polling = true; this.refresh(); setInterval(() => { if (appVisible()) this.refresh(); }, 30e3);
      onAppVisibility(() => { if (appVisible()) this.refresh(); });
      const hg = new URLSearchParams(location.search).get('hg');
      if (hg) setTimeout(() => this.o.select(this.o.me().player.name), 1200);
    }
    if (first && this.o.demo) this.demo();
  }
  async pulse() {
    if (this.o.demo || (this.o.live && !this.o.live())) return;
    try {
      const r = await fetch('/api/life/pulse'); if (!r.ok) return;
      const d = await r.json();
      this.list = (d.hg || []).filter(h => h.poi && Number.isFinite(h.poi.x)); this.moods = d.moods || {};
    } catch (e) {}
  }
  async refresh() {
    const r = await this.o.api('/api/hangout/mine'); if (!r.ok || !r.d.player) return;
    this.mine = r.d;
    const fresh = r.d.items.filter(i => !i.mine && i.st === 'pending' && !this.announced.has(i.id));
    for (const i of r.d.items) if (i.st === 'done' && !this.done.some(x => x.id === i.id)) {
      this.done.push(i); this.o.toast(`${KINDS[i.k].e} Ты и ${i.n} ${KINDS[i.k].done}${i.poi ? (i.k === 'walk' ? ' — ' + i.poi.n : ' в «' + i.poi.n + '»') : ''}`, 5000);
    }
    if (fresh.length) {
      const i = fresh[0]; this.o.toast(`${KINDS[i.k].e} ${i.n} зовёт тебя: ${KINDS[i.k].what}, ${i.when} — нажми, чтобы ответить`, 7000, this.o.mine); this.o.buzz('ok');
      for (const x of fresh) this.announced.add(x.id);
      localStorage.setItem('hg-seen', JSON.stringify([...this.announced].slice(-50)));
    }
    if (r.d.items.some(i => i.st === 'accepted')) this.pulse();
    for (const i of r.d.items) { // soon: time to set off
      const left = i.at - Date.now(), key = 'go' + i.id;
      if (i.st !== 'accepted' || left < 0 || left > 35 * 60e3 || this.announced.has(key)) continue;
      this.announced.add(key); localStorage.setItem('hg-seen', JSON.stringify([...this.announced].slice(-50)));
      this.o.toast(`${KINDS[i.k].e} Через ${Math.max(1, Math.round(left / 60e3))} мин встреча с ${i.n}${i.poi ? ': ' + i.poi.n : ''} — нажми, чтобы добраться`, 7000, this.o.mine); this.o.buzz('ok');
    }
    this.dot(r.d.items.some(i => !i.mine && i.st === 'pending'));
    const c = this.o.card && this.o.card(); if (c && c.tg) this.card(c);
  }
  dot(on) {
    const b = document.getElementById('mebtn'); if (!b) return;
    let d = b.querySelector('.hg-dot');
    if (!on) { if (d) d.remove(); return; }
    if (!d) { d = el('span', 'hg-dot', '☕'); b.appendChild(d); }
  }

  // ---- the timeline of one participant: walk there, the meeting, walk back
  // -> null (not in a hangout now) | { hide: true } (in it, but nothing to draw yet) | a figure
  state(hg, side, ms) {
    const name = side ? hg.b : hg.a, r = this.find(name), h = r && (r.home || r.h);
    const start = hg.at - 40 * 60e3, end = hg.at + hg.dur * 60e3;
    if (!h || ms < start || ms > end + 40 * 60e3) return null;
    const ctl = this.o.ctl && this.o.ctl(); if (ctl && ctl.busy(r)) return null; // out on their own (walking, riding, driving): where they really are
    const key = hg.id + '|' + side;
    let P = this.plans.get(key);
    if (!P) { P = { st: 'new' }; this.plans.set(key, P); }
    if (P.st === 'new') { P.st = 'wait'; this.queue.push(() => this.plan(hg, side, h, P)); this.work(); }
    const step = Math.floor(performance.now() / 200 + side) % 4, base = { r, look: r.look, alpha: 1, seed: side };
    if (P.st === 'far' && ms >= hg.at && ms <= end) return this.atSpot(hg, side, ms, end, P.spot, base, step); // too far to walk: seen only at the meeting itself
    if (P.st !== 'ok') return ms >= hg.at && ms <= end ? { hide: true, r } : null;
    const T = P.T * 1000, go0 = hg.at - T, back1 = end + T;
    if (ms < go0 || ms > back1) return null;
    if (ms < hg.at) { const p = posAt(P.P, (ms - go0) / 1000); return { ...base, x: p.x, y: p.y, dir: p.moving ? dirOf(p.dx, p.dy) : 'down', step: p.moving ? step : 0, phase: 'go', alpha: Math.min(1, (ms - go0) / 1500) }; }
    if (ms > end) { const k = (ms - end) / 1000, p = posAt(P.P, P.T - k); return { ...base, x: p.x, y: p.y, dir: p.moving ? dirOf(-p.dx, -p.dy) : 'down', step: p.moving ? step : 0, phase: 'back', alpha: Math.min(1, (back1 - ms) / 1500) }; }
    return this.atSpot(hg, side, ms, end, P.spot, base, step);
  }
  // when the two are both there: the start of the meeting, or later if one of them came on their own (kr/control.js
  // reports the moment they sat down: ctl.met); Infinity while one is still on the way under their own steam
  joinT(hg) {
    const ctl = this.o.ctl && this.o.ctl(); let T = hg.at;
    for (const n of [hg.a, hg.b]) {
      const r = this.find(n); if (ctl && r && ctl.busy(r)) return Infinity;
      const m = ctl && ctl.met && ctl.met.get(String(n).toLowerCase()); if (m && m > T && m < hg.at + hg.dur * 60e3) T = m;
    }
    return T;
  }
  atSpot(hg, side, ms, end, S, base, step) {
    const sg = side ? 1 : -1, other = side ? hg.a : hg.b, T0 = this.joinT(hg);
    const seat = { ...base, x: S.x + S.tx * sg * SEAT, y: S.y + S.ty * sg * SEAT - 0.25, dir: dirOf(-S.tx * sg, -S.ty * sg), step: 0, phase: 'at', table: hg.k === 'walk' ? null : S };
    if (ms < T0) { seat.wait = other; if (hg.k === 'walk') { seat.dir = 'down'; } return seat; } // the other one is not here yet: waiting
    if (hg.k !== 'walk') return seat;
    // the walk: side by side along the pavements and paths round the place, out and back (one route for everybody)
    const L = this.loops.get(hg.id);
    if (!L) { if (!this.loopQ.has(hg.id)) { this.loopQ.add(hg.id); this.queue.push(() => this.loop(hg, S)); this.work(); } return seat; }
    if (!L.P) return seat;
    const span = Math.max(60, (end - 20e3 - T0) / 1000), u = Math.min(1, Math.max(0, (ms - T0) / 1000 / span)), t = u * L.T;
    const p = posAt(L.P, t), d = Math.hypot(p.dx, p.dy) || 1, nx = -p.dy / d, ny = p.dx / d;
    let x = p.x + nx * 0.55 * sg, y = p.y + ny * 0.55 * sg;
    if (L.G && L.G.inBld(x, y)) { x = p.x - p.dx / d * 0.9 * (side ? 1 : 0); y = p.y - p.dy / d * 0.9 * (side ? 1 : 0); } // a narrow path: one behind the other
    const moving = p.moving && u > 0 && u < 1;
    return { ...base, x, y, dir: moving ? dirOf(p.dx, p.dy) : 'down', step: moving ? step : 0, phase: 'at' };
  }
  async loop(hg, S) { // a deterministic stroll from the spot: along the network, never back the same way until halfway, then home to the spot
    this.loops.set(hg.id, {});
    await loadAround(S.x, S.y, 340);
    const G = new Graph(S.x, S.y, 300), it = G.build();
    for (let done = false; !done;) { const s0 = performance.now(); while (performance.now() - s0 < 5) if (it.next().done) { done = true; break; } if (!done) await new Promise(r => setTimeout(r, 0)); }
    const a = G.anchor('spot', S.x, S.y); if (a < 0) return;
    let seed = (hg.id * 2654435761) >>> 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const want = Math.min(900, hg.dur * 60 * 0.95 / 2); // metres out (at a stroll, ~1 m/s), then the same way back
    const ids = [a], used = new Set(); let len = 0, prev = -1, cur = a;
    while (len < want && ids.length < 400) {
      const A = G.adj[cur], opts = [];
      for (let k = 0; k < A.length; k += 3) {
        const n = A[k]; if (n === prev) continue;
        const e = Math.min(cur, n) + ':' + Math.max(cur, n); if (used.has(e)) continue;
        const dS = Math.hypot(G.X[n] - S.x, G.Y[n] - S.y); if (dS > 280) continue;
        let w = A[k + 2] ? 0.25 : 1; // crossing a street: rather not
        if (prev >= 0) { const ax = G.X[cur] - G.X[prev], ay = G.Y[cur] - G.Y[prev], bx = G.X[n] - G.X[cur], by = G.Y[n] - G.Y[cur], la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; w *= 0.4 + (ax * bx + ay * by) / (la * lb) + 0.6; } // keep going straight on
        opts.push([n, Math.max(0.05, w)]);
      }
      if (!opts.length) break;
      let r = rnd() * opts.reduce((q, o) => q + o[1], 0), pick = opts[0][0];
      for (const [n, w] of opts) { r -= w; if (r <= 0) { pick = n; break; } }
      used.add(Math.min(cur, pick) + ':' + Math.max(cur, pick));
      len += Math.hypot(G.X[pick] - G.X[cur], G.Y[pick] - G.Y[cur]); ids.push(pick); prev = cur; cur = pick;
    }
    const route = ids.concat(ids.slice(0, -1).reverse()), pts = [[S.x, S.y, 0]];
    for (const n of route) { const Lp = pts[pts.length - 1], x = G.X[n], y = G.Y[n]; pts.push([x, y, Lp[2] + Math.hypot(x - Lp[0], y - Lp[1]) / 1.0]); }
    { const Lp = pts[pts.length - 1]; pts.push([S.x, S.y, Lp[2] + Math.hypot(S.x - Lp[0], S.y - Lp[1])]); }
    this.loops.set(hg.id, { P: pts, T: pts[pts.length - 1][2], G });
  }
  work() { // plans are built one at a time, a few milliseconds per macrotask, so the frame never stalls
    if (this.building || !this.queue.length) return;
    this.building = true;
    const job = this.queue.shift();
    Promise.resolve(job()).catch(e => console.warn('hangout plan', e)).finally(() => { this.building = false; this.work(); });
  }
  async plan(hg, side, h, P) {
    const door = doorOf(h), poi = hg.poi, d = Math.hypot(poi.x - door.x, poi.y - door.y);
    const fail = () => { P.st = 'fail'; };
    if (h.ex == null) return fail();
    if (d > 2600) { // they come by trolleybus, by car: no walk to draw, only the table
      await loadAround(poi.x, poi.y, 140);
      const G = new Graph(poi.x, poi.y, 110), it = G.build();
      for (let done = false; !done;) { const s0 = performance.now(); while (performance.now() - s0 < 5) if (it.next().done) { done = true; break; } if (!done) await new Promise(r => setTimeout(r, 0)); }
      let S = this.spots.get(hg.id); if (!S) { S = spotOf(hg, G); this.spots.set(hg.id, S); }
      P.spot = S; P.st = 'far'; return;
    }
    const cx = (door.x + poi.x) / 2, cy = (door.y + poi.y) / 2, R = Math.min(1400, d / 2 + 90);
    await loadAround(cx, cy, R + 40);
    const G = new Graph(cx, cy, R), it = G.build();
    for (let done = false; !done;) {
      const s0 = performance.now();
      while (performance.now() - s0 < 5) if (it.next().done) { done = true; break; }
      if (!done) await new Promise(r => setTimeout(r, 0));
    }
    let S = this.spots.get(hg.id);
    if (!S) { S = spotOf(hg, G); this.spots.set(hg.id, S); }
    const sg = side ? 1 : -1, seat = { x: S.x + S.tx * sg * SEAT, y: S.y + S.ty * sg * SEAT - 0.25 };
    const a = G.anchor('home', h.ex + h.nx * 2.2, h.ey + h.ny * 2.2), b = G.anchor('seat', seat.x, seat.y);
    const ids = a >= 0 && b >= 0 ? G.path(a, b) : null;
    const pts = [[h.ex, h.ey, 0]];
    const add = (x, y, pause = 0) => { const L = pts[pts.length - 1]; let t = L[2] + Math.hypot(x - L[0], y - L[1]) / WALK; if (pause) { pts.push([L[0], L[1], L[2] + pause]); t += pause; } pts.push([x, y, t]); };
    if (ids) for (let k = 0; k < ids.length; k++) add(G.X[ids[k]], G.Y[ids[k]], k && G.isCross(ids[k - 1], ids[k]) ? 2.5 : 0);
    else { P.spot = S; P.st = 'far'; return; } // no way along the pavements: seen only at the meeting, never straight through the houses
    add(seat.x, seat.y);
    P.P = pts; P.T = pts[pts.length - 1][2]; P.spot = S; P.st = 'ok';
  }
  busy(r, ms = Date.now()) {
    if (!r || !r.tg || !this.list.length) return false;
    const n = r.n.toLowerCase();
    for (const hg of this.list) {
      const side = hg.a.toLowerCase() === n ? 0 : hg.b.toLowerCase() === n ? 1 : -1; if (side < 0) continue;
      const s = this.state(hg, side, ms); if (s) return true;
    }
    return false;
  }
  // the figures of the frame (and the tables); app.js passes its item list and visibility test
  // came there by myself (kr/control.js): close enough at the time -> the walk ends and I sit down at the table
  arrive(ms) {
    const ctl = this.o.ctl && this.o.ctl(), me = this.o.me().player;
    if (!ctl || !ctl.active || !me || !ctl.av) return;
    const n = me.name.toLowerCase();
    for (const hg of this.list) {
      if (hg.a.toLowerCase() !== n && hg.b.toLowerCase() !== n) continue;
      const end = hg.at + hg.dur * 60e3; if (ms < hg.at || ms > end - 60e3) continue;
      const other = hg.a.toLowerCase() === n ? hg.b : hg.a, K = KINDS[hg.k];
      const x = ctl.mode === 'drive' && ctl.car ? ctl.car.x : ctl.av.x, y = ctl.mode === 'drive' && ctl.car ? ctl.car.y : ctl.av.y;
      const d = Math.hypot(x - hg.poi.x, y - hg.poi.y);
      if (d <= 80 && (ctl.mode === 'walk' || ctl.mode === 'wait')) { // (by car: park first — the autopilot does — then I join on foot) here: the walk ends, I join them (the others see me sit down: mode 'meet')
        ctl.end(`${K.e} Ты на месте! ${hg.k === 'walk' ? 'Гуляете вместе' : 'Садитесь за столик'} с ${other}`, true);
        this.o.buzz('ok'); return;
      }
      if (!this.nudged.has(hg.id)) { // it has started and I am elsewhere: they wait, the arrow shows the way
        this.nudged.add(hg.id);
        if (!ctl.nav || ctl.nav.id !== hg.id) ctl.nav = { x: hg.poi.x, y: hg.poi.y, label: hg.poi.n, id: hg.id };
        this.o.toast(`${K.e} Встреча началась — ${other} ждёт тебя: ${hg.poi.n}. Стрелка вверху покажет дорогу`, 6000); this.o.buzz('ok');
      }
    }
  }
  items(items, inV, time, social, z) {
    this.drawn.clear();
    if (!this.list.length) return;
    const ms = Date.now();
    if ((this.arriveT = (this.arriveT || 0) + 1) % 15 === 0) this.arrive(ms);
    if (z < 2.5) return;
    for (const hg of this.list) {
      let table = null;
      for (const side of [0, 1]) {
        const a = this.state(hg, side, ms); if (!a || a.hide) continue;
        const K = KINDS[hg.k], other = side ? hg.a : hg.b;
        a.r.now = a.wait ? `ждёт ${a.wait} · ${hg.poi.n}` : a.phase === 'go' ? `${K.go}: ${hg.poi.n}` : a.phase === 'back' ? 'возвращается домой' : hg.k === 'walk' ? `гуляет: ${hg.poi.n} · компания: ${other}` : `${K.at} в «${hg.poi.n}» · компания: ${other}`;
        if (!inV(a.x, a.y, 4)) continue;
        items.push({ y: a.y, av: a }); social.track(a.r, a); this.drawn.set(a.r, a);
        if (a.table) table = a.table;
      }
      if (table && hg.k !== 'walk' && inV(table.x, table.y, 4)) { const k = hg.k, T = table; items.push({ y: T.y, fn: ctx => drawTable(ctx, T, k) }); }
      // one of them makes their own way there (walking, riding, driving): say so, not just "гуляет по городу"
      const ctl = this.o.ctl && this.o.ctl();
      if (ctl && ms > hg.at - 40 * 60e3 && ms < hg.at + hg.dur * 60e3) for (const side of [0, 1]) {
        const r = this.find(side ? hg.b : hg.a); if (!r || !ctl.busy(r) || !r.now) continue;
        const other = side ? hg.a : hg.b;
        if (!/встреч/.test(r.now)) r.now = /^гуляет по городу$/.test(r.now) ? `идёт на встречу с ${other} · ${hg.poi.n}` : `${r.now} · на встречу с ${other}`;
      }
    }
  }
  // over the figures: a mood emoji, and now and then a little bubble between two people at a hangout
  draw(ctx, time, z, v, social) {
    const now = performance.now() / 1000;
    if (z >= 3.5) for (const a of social.cur.values()) {
      const n = a.r && a.r.n, e = n && this.moods[n]; if (!e) continue;
      if (this.o.chat && this.o.chat.speaking(n)) continue;
      ctx.save(); ctx.translate(a.x + 0.95, a.y - HEAD + 0.1); ctx.scale(1 / z, 1 / z);
      ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, 7); ctx.fill();
      ctx.font = '11px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, 0, 1);
      ctx.restore();
    }
    if (z < 3) return;
    for (const [r, a] of this.drawn) {
      if (a.phase !== 'at') continue;
      const hg = this.list.find(h => h.a === r.n || h.b === r.n); if (!hg) continue;
      const side = hg.b === r.n ? 1 : 0, P = 11, t = (now + side * P / 2 + (hg.id % 7)) % P;
      if (t > 2.8) continue;
      const pool = hg.k === 'coffee' ? ['☕', '😄', '💬', '🙂'] : hg.k === 'drink' ? ['🙂', '😄', '💬', '🎵'] : ['🌳', '😄', '❄️', '💬'];
      const e = pool[Math.floor((now + side * P / 2) / P + hg.id) % pool.length];
      if (this.o.chat && this.o.chat.speaking(r.n)) continue;
      textBubble(ctx, a.x, a.y - HEAD - 0.4, e, z, Math.max(0, Math.min(1, t / 0.2, (2.8 - t) / 0.3)), t, 'h' + r.n, 0);
    }
  }

  // ---- the card
  card(r) {
    const card = document.getElementById('card'); if (!card) return;
    let box = document.getElementById('card-life');
    if (!box) { box = el('div'); box.id = 'card-life'; card.insertBefore(box, document.getElementById('card-social') || card.querySelector('.actions')); }
    box.textContent = '';
    if (!r || !r.tg) return;
    if (this.isMe(r)) return this.myCard(box);
    const me = this.o.me().player;
    if (!this.o.demo && (!this.o.inTg() || !me || !me.home)) { // not living here (yet): you can still watch them
      if (this.o.watch) { const g = el('div', 'hg-acts hg-acts2'), b = btn('soc-a'); b.append(el('b', null, '👁'), el('span', null, 'Следить')); b.onclick = () => this.o.watch(r.n); g.style.gridTemplateColumns = '1fr'; g.appendChild(b); box.appendChild(g); }
      return;
    }
    const name = r.n, items = (this.mine && this.mine.items || []).filter(i => i.n === name && (i.st === 'pending' || i.st === 'accepted'));
    const grid = el('div', 'hg-acts');
    const dmB = btn('soc-a'); dmB.append(el('b', null, '💬'), el('span', null, 'Написать'));
    dmB.onclick = () => this.o.chat && this.o.chat.openDm(name);
    grid.appendChild(dmB);
    for (const k of Object.keys(KINDS)) {
      const b = btn('soc-a' + (this.pick && this.pick.name === name && this.pick.kind === k ? ' on' : '')); b.append(el('b', null, KINDS[k].e), el('span', null, KINDS[k].label));
      b.onclick = () => { this.o.buzz('sel'); this.pick = this.pick && this.pick.name === name && this.pick.kind === k ? null : { name, kind: k, at: null, poi: null, places: null }; this.card(r); };
      grid.appendChild(b);
    }
    box.appendChild(grid);
    if (this.o.watch || this.o.visit) { // see what they are really doing / go to them
      const g2 = el('div', 'hg-acts hg-acts2');
      if (this.o.watch) { const b = btn('soc-a'); b.append(el('b', null, '👁'), el('span', null, 'Следить')); b.onclick = () => this.o.watch(name); g2.appendChild(b); }
      if (this.o.visit) {
        const ctl = this.o.ctl && this.o.ctl(), car = ctl && ctl.myCar && ctl.myCar();
        const b = btn('soc-a'); b.append(el('b', null, car ? '🚗' : '🧭'), el('span', null, car ? 'Поехать к ' + name : 'Пойти к ' + name));
        b.onclick = () => { this.o.buzz('sel'); if (!this.o.visit(name)) this.o.toast('Сначала выбери дом', 2500); }; g2.appendChild(b);
      }
      box.appendChild(g2);
    }
    for (const i of items) box.appendChild(this.itemRow(i));
    if (this.pick && this.pick.name === name) box.appendChild(this.picker(r));
  }
  picker(r) {
    const p = this.pick, K = KINDS[p.kind], wrap = el('div', 'hg-pick');
    wrap.appendChild(el('div', 'soc-h', K.ask + ' ' + K.e));
    // when
    const now = Date.now(), T = kyivTime(now), round = t => Math.ceil(t / 300e3) * 300e3;
    const opts = [['через 30 мин', round(now + 30 * 60e3)], ['через час', round(now + 60 * 60e3)], ['через 2 часа', round(now + 120 * 60e3)]];
    if (T.min < 18 * 60) opts.push(['сегодня в 19:00', now + (19 * 60 - T.min) * 60e3]); else opts.push(['завтра в 12:00', now + (36 * 60 - T.min) * 60e3]);
    const ok = t => (h => p.kind === 'drink' ? h >= 12 && h < 23 : h >= 7 && h < 23)(kyivTime(t).min / 60); // nobody goes for a coffee or a walk at 2 a.m.
    const row1 = el('div', 'optrow'); row1.appendChild(el('span', null, 'Когда')); const c1 = el('div', 'chips');
    for (const [label, t] of opts) {
      if (!ok(t)) continue;
      const c = btn('chip' + (p.at === t ? ' on' : ''), label); c.onclick = () => { p.at = t; this.card(r); }; c1.appendChild(c);
    }
    if (!c1.children.length) c1.appendChild(el('span', 'soc-note', p.kind === 'drink' ? 'Выпить можно позвать с 12:00 до 23:00' : 'Позвать можно с 07:00 до 23:00'));
    row1.appendChild(c1); wrap.appendChild(row1);
    // where
    const row2 = el('div', 'optrow'); row2.appendChild(el('span', null, 'Где')); const c2 = el('div', 'chips');
    if (!p.places) {
      c2.appendChild(el('span', 'soc-note', 'Ищу места рядом с вами…'));
      const meP = this.o.demo ? { home: [...this.demoRes.values()][0].home } : this.o.me().player;
      const hA = meP && meP.home, hB = r.home || r.h;
      if (hA && hB && !p.loading) { p.loading = true; placesFor(p.kind, hA, hB).then(list => { p.places = list; p.poi = list[0] || null; if (this.pick === p) this.card(r); }); }
    } else if (!p.places.length) c2.appendChild(el('span', 'soc-note', 'Рядом не нашлось подходящих мест'));
    else for (const pl of p.places) { const c = btn('chip' + (p.poi === pl ? ' on' : ''), pl.n); c.onclick = () => { p.poi = pl; this.card(r); }; c2.appendChild(c); }
    row2.appendChild(c2); wrap.appendChild(row2);
    const go = btn('', K.ask + ' ' + K.e); go.disabled = !(p.at && p.poi); if (go.disabled) go.style.opacity = '.45';
    go.onclick = async () => {
      if (!(p.at && p.poi) || go.disabled) return;
      go.disabled = true; const res = await this.o.api('/api/hangout/invite', { to: p.name, kind: p.kind, at: p.at, poi: p.poi }); go.disabled = false;
      if (!res.ok) { this.o.toast(ERR[res.d.error] || 'Не получилось, попробуй ещё раз', 3500); this.o.buzz('err'); return; }
      this.o.buzz('ok'); this.o.toast(`${K.e} Приглашение отправлено — ждём ответа`, 3000);
      this.pick = null; await this.refresh(); this.card(r);
    };
    const act = el('div', 'actions'); act.appendChild(go); wrap.appendChild(act);
    if (p.kind === 'drink') wrap.appendChild(el('div', 'soc-note', 'Посидеть за бокалом — без фанатизма 🙂'));
    return wrap;
  }
  itemRow(i) {
    const K = KINDS[i.k], row = el('div', 'hg-item'), txt = el('div', 'hg-txt');
    const where = i.poi ? (i.k === 'walk' ? i.poi.n : '«' + i.poi.n + '»') : '';
    let line = '', sub = where + (i.when ? ', ' + i.when : '');
    if (i.st === 'pending' && !i.mine) line = `${i.n} зовёт тебя: ${K.what}`;
    else if (i.st === 'pending') line = `Ты позвал(а): ${i.n} · ${K.what} — ждём ответа`;
    else if (i.st === 'accepted') line = `${K.what[0].toUpperCase() + K.what.slice(1)} · ${i.n}`;
    else if (i.st === 'declined') { line = `${i.n} в этот раз не сможет`; sub = K.what; }
    else if (i.st === 'cancelled') { line = `Встреча отменена · ${i.n}`; sub = K.what; }
    else if (i.st === 'done') { line = `Ты и ${i.n} ${K.done}`; sub = where; }
    txt.append(el('b', null, K.e + ' ' + line), el('span', null, sub));
    row.append(mini(i.look), txt);
    const act = (label, cls, fn) => { const b = btn(cls, label); b.onclick = async () => { if (b.disabled) return; row.querySelectorAll('button').forEach(x => { x.disabled = true; }); try { await fn(); } finally { row.querySelectorAll('button').forEach(x => { x.disabled = false; }); } }; row.appendChild(b); }; // one tap, one request
    if (i.st === 'pending' && !i.mine) {
      act('Пойду', 'hg-yes', () => this.answer(i, true));
      act('Не смогу', 'hg-no', () => this.answer(i, false));
    } else if (i.st === 'pending' || i.st === 'accepted') {
      if (i.st === 'accepted' && i.poi && Number.isFinite(i.poi.x) && i.at - Date.now() < 4 * 3600e3 && Date.now() < i.at + (i.dur || 45) * 60e3 && this.o.travel)
        act('🧭 Добраться', 'hg-yes', () => { this.o.buzz('sel'); if (!this.o.travel({ x: i.poi.x, y: i.poi.y, label: i.poi.n, id: i.id })) this.o.toast('Сначала выбери дом', 2500); });
      if (!(i.st === 'accepted' && Date.now() >= i.at)) act('Отменить', 'hg-no', () => this.cancel(i)); // once it has begun there is nothing to cancel
    }
    return row;
  }
  async answer(i, yes) {
    const r = await this.o.api('/api/hangout/answer', { id: i.id, yes });
    if (!r.ok) { this.o.toast(ERR[r.d.error] || 'Не получилось', 3000); this.o.buzz('err'); }
    else { this.o.buzz('ok'); this.o.toast(yes ? `${KINDS[i.k].e} Договорились на ${hm(i.at)}! Можешь добраться сам — кнопка «🧭 Добраться» в карточке` : 'Хорошо, передадим', 3500); }
    await this.refresh(); this.pulse();
  }
  async cancel(i) {
    const r = await this.o.api('/api/hangout/cancel', { id: i.id });
    if (!r.ok) { this.o.toast(ERR[r.d.error] || 'Не получилось', 3000); return; }
    this.o.toast('Встреча отменена', 2500); await this.refresh(); this.pulse();
  }
  myCard(box) {
    const d = this.mine;
    if (!d && !this.o.demo) { if (this.o.inTg()) this.refresh(); return; }
    const n = d && d.needs;
    if (n) {
      box.appendChild(el('div', 'soc-h', 'Самочувствие ' + (d.mood || '')));
      const bars = el('div', 'hg-needs');
      for (const k of NEEDS) {
        const v = Math.max(0, Math.min(100, n[k] | 0)), row = el('div', 'hg-need');
        const bar = el('i'); const fill = el('b'); fill.style.width = v + '%'; fill.className = v < 30 ? 'lo' : v < 60 ? 'mid' : 'hi'; bar.appendChild(fill);
        row.append(el('span', null, NEED_ICON[k] + ' ' + NEED_LABEL[k]), bar);
        bars.appendChild(row);
      }
      box.appendChild(bars);
      const low = NEEDS.filter(k => n[k] < 35);
      const tip = low.includes('social') ? 'Общение растёт от чата, приветов и встреч — позови кого-нибудь на кофе ☕' : low.includes('fun') ? 'Скучновато: прогулка или встреча с соседом поднимут настроение' : low.includes('energy') ? 'Герой устал — ночью дома он выспится' : low.includes('food') ? 'Проголодался — скоро сам сходит в АТБ' : '';
      if (tip) box.appendChild(el('div', 'soc-note', tip));
    }
    const items = [...(d && d.items || []).filter(i => i.st !== 'done'), ...this.done.slice(-2)];
    if (items.length) { box.appendChild(el('div', 'soc-h', 'Встречи')); for (const i of items) box.appendChild(this.itemRow(i)); }
  }

  // ---- ?demo_life=1: two pairs near the camera, one at a cafe table, one walking to a bar
  async demo() {
    const q = new URLSearchParams(location.search), cx = +q.get('x') || 14389, cy = +q.get('y') || 23874;
    await loadAround(cx, cy, 500);
    const doors = [];
    for (const t of tilesAround(cx, cy, 450)) for (const b of t.blds) if (b.kind === 'apt' && b.ents) for (const e of b.ents) doors.push(e);
    const home = e => ({ ex: e.x, ey: e.y + 0.4, nx: 0, ny: 1, x: e.x, y: e.y, floor: 2, levels: 9, ent: 1, street: '', district: 'Соцгород' });
    const near = (x, y, k) => doors.map(e => [Math.hypot(e.x - x, e.y - y), e]).filter(([d]) => d > 60 && d < 260).sort((a, b) => a[0] - b[0]).slice(k, k + 1).map(([, e]) => e)[0];
    const names = ['Оля', 'Дима', 'Катя', 'Сергей', 'Ира', 'Петя'];
    names.forEach((n, i) => this.demoRes.set(n.toLowerCase(), { n, u: 'tg:' + n, tg: 1, look: cleanLook(randomLook(i * 977 + 5)), t: Date.now() }));
    const now = Date.now(), list = [];
    const coffee = (await placesFor('coffee', { ex: cx - 50, ey: cy }, { ex: cx + 50, ey: cy }))[0];
    const drink = (await placesFor('drink', { ex: cx, ey: cy - 60 }, { ex: cx, ey: cy + 60 }))[1];
    if (coffee) {
      const a = this.demoRes.get('оля'), b = this.demoRes.get('дима');
      a.home = a.h = home(near(coffee.x, coffee.y, 0) || { x: cx, y: cy }); b.home = b.h = home(near(coffee.x, coffee.y, 3) || { x: cx + 30, y: cy });
      list.push({ id: 1, k: 'coffee', at: now - 6 * 60e3, dur: 45, poi: coffee, a: 'Оля', b: 'Дима' });
    }
    if (drink) {
      const a = this.demoRes.get('катя'), b = this.demoRes.get('сергей');
      a.home = a.h = home(near(drink.x, drink.y, 1) || { x: cx, y: cy }); b.home = b.h = home(near(drink.x, drink.y, 5) || { x: cx, y: cy + 30 });
      list.push({ id: 2, k: 'drink', at: now + 70e3, dur: 55, poi: drink, a: 'Катя', b: 'Сергей' });
    }
    const walk = (await placesFor('walk', { ex: cx - 40, ey: cy }, { ex: cx + 40, ey: cy }))[0];
    if (walk) {
      const a = this.demoRes.get('ира'), b = this.demoRes.get('петя');
      a.home = a.h = home(near(walk.x, walk.y, 2) || { x: cx, y: cy }); b.home = b.h = home(near(walk.x, walk.y, 4) || { x: cx, y: cy + 20 });
      list.push({ id: 3, k: 'walk', at: now - 3 * 60e3, dur: 40, poi: walk, a: 'Ира', b: 'Петя' });
    }
    this.list = list; window.__hg = this;
    this.moods = { 'Оля': '😊', 'Дима': '😊', 'Катя': '😐', 'Сергей': '🍔' };
    this.mine = { player: true, needs: { food: 34, energy: 71, social: 82, fun: 55 }, mood: '😊', items: [
      { id: 7, k: 'coffee', at: now + 50 * 60e3, dur: 45, poi: coffee, st: 'pending', mine: 0, n: 'Оля', look: this.demoRes.get('оля').look, when: whenText(now + 50 * 60e3) },
      { id: 8, k: 'walk', at: now + 3 * 3600e3, dur: 40, poi: { n: 'сквер у пр. Металургів', x: cx, y: cy }, st: 'accepted', mine: 1, n: 'Дима', look: this.demoRes.get('дима').look, when: whenText(now + 3 * 3600e3) },
    ] };
    this.ready = true;
  }
}

// a high round terrace table with two cups (coffee) or two glasses (a drink)
function drawTable(ctx, S, kind) {
  const x = S.x, y = S.y, t = performance.now() / 1000;
  ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.beginPath(); ctx.ellipse(x, y + 0.05, 0.7, 0.25, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a3f4b'; ctx.fillRect(x - 0.08, y - 1.15, 0.16, 1.15); ctx.fillRect(x - 0.4, y - 0.06, 0.8, 0.1);
  ctx.fillStyle = '#6b4a33'; ctx.beginPath(); ctx.ellipse(x, y - 1.18, 0.75, 0.28, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#86603f'; ctx.beginPath(); ctx.ellipse(x, y - 1.24, 0.72, 0.25, 0, 0, 7); ctx.fill();
  for (const sg of [-1, 1]) {
    const cx = x + sg * 0.33 * (S.tx || 1), cy = y - 1.27;
    if (kind === 'coffee') {
      ctx.fillStyle = '#f4f1ea'; ctx.fillRect(cx - 0.12, cy - 0.26, 0.24, 0.26);
      ctx.fillStyle = '#5b3a22'; ctx.fillRect(cx - 0.1, cy - 0.26, 0.2, 0.05);
      ctx.fillStyle = '#f4f1ea'; ctx.fillRect(cx + 0.12, cy - 0.2, 0.06, 0.1);
      const k = (t * 0.6 + (sg > 0 ? 0.5 : 0)) % 1; // steam
      ctx.fillStyle = `rgba(255,255,255,${(0.7 * (1 - k)).toFixed(2)})`; ctx.fillRect(cx - 0.04 + Math.sin(k * 6) * 0.05, cy - 0.35 - k * 0.5, 0.07, 0.07);
    } else {
      ctx.fillStyle = 'rgba(214,150,40,.92)'; ctx.fillRect(cx - 0.1, cy - 0.38, 0.2, 0.38);
      ctx.fillStyle = '#fffbe9'; ctx.fillRect(cx - 0.11, cy - 0.44, 0.22, 0.08);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(cx - 0.07, cy - 0.34, 0.04, 0.28);
    }
  }
}
