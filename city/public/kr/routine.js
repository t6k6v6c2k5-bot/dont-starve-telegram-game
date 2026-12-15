// Mini KR: the real players live their day in the city. kr/schedule.js says what a player is doing (a pure
// function of name, places near home and Kyiv time, the same for every viewer and for the server); this module
// turns that into a figure on the map: the walk from the entrance along the pavements to the ATB, the stop,
// the kiosk or a yard bench and back, crossing roads only at zebras (minor yard roads anywhere).
// Paths are found once per (home, place) on a small pedestrian graph built from the map tiles around the home,
// and the position on the path is a function of the clock, so a viewer who opens the app mid-trip sees the
// player where everybody else does.
import { getTile, requestTile, tilesIn, pointAt } from './data.js';
import { pointInRing, drawSpr } from './draw.js';
import { hitsBuilding } from './yard.js';
import { ACTS } from './social.js';
import { schedule, kyivTime, meetKind, meetWhere, POI_RE } from './schedule.js';

// ---------------------------------------------------------------- the clock (?kt=HH:MM shifts it for testing)
let SHIFT = 0;
{
  const kt = new URLSearchParams(location.search).get('kt');
  const m = kt && kt.match(/^(\d{1,2}):(\d{2})$/);
  if (m) { const want = +m[1] * 60 + +m[2], cur = kyivTime(Date.now()).min; SHIFT = Math.round((want - cur) * 60e3); }
}
export const nowMs = () => Date.now() + SHIFT;
export const kyivHourNow = () => kyivTime(nowMs()).min / 60;

// greetings recorded by the server when two players meet (worker cron) show in the inbox like the others
ACTS.meet_wave = { e: '👋', did: 'машет тебе при встрече' };
ACTS.meet_snowball = { e: '❄️', did: 'кидает в тебя снежок при встрече' };
ACTS.meet_coffee = { e: '☕', did: 'угощает тебя кофе при встрече' };

const WALK = 1.3; // m/s
const R_POI = 300, R_GRAPH = 380;
const CAR_CLS = new Set(['pri', 'sec', 'ter', 'res']);
const WALK_CLS = new Set(['res', 'ter', 'sec', 'pri', 'foot', 'ped', 'path', 'svc']);
const FOOT = new Set(['foot', 'path', 'ped']);
const sideOf = r => FOOT.has(r.cls) ? 0 : r.w / 2 + (r.cls === 'res' || r.cls === 'svc' ? 1.3 : 2.4);
const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
const shortSt = s => String(s).replace(/^(.+)\sвулиця$/i, 'вул. $1').replace(/^вулиця\s/i, 'вул. ').replace(/^проспект\s/i, 'пр. ').replace(/\sпроспект$/i, ' пр.').replace(/^провулок\s/i, 'пров. ').replace(/^бульвар\s/i, 'бул. ').replace(/^площа\s/i, 'пл. ');
const cleanLabel = s => String(s || '').replace(/[^\p{L}\p{N} .,'’«»"()\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
const homeKey = h => h.ti + '_' + h.tj + ':' + h.bi + '@' + Math.round(h.ex) + '_' + Math.round(h.ey);
const homeId = h => h.ti + '_' + h.tj + ':' + h.bi;

// all tiles of a disc loaded? (starts the downloads; resolves when they are in)
function tilesReady(x, y, R) {
  const list = tilesIn(x - R, y - R, x + R, y + R), wait = [];
  for (const [i, j] of list) if (!getTile(i, j)) { const p = requestTile(i, j); if (p && p.then) wait.push(p); }
  return wait.length ? Promise.all(wait) : null;
}
function* tilesAround(x, y, R) { for (const [i, j] of tilesIn(x - R, y - R, x + R, y + R)) { const t = getTile(i, j); if (t) yield t; } }

// ---------------------------------------------------------------- places near home (the player's own client saves them)
function outerWalls(b) {
  const r = b.rings[0], n = r.length / 2, out = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
    if (L > 0.05) out.push({ x1, y1, x2, y2, L, nx: (y2 - y1) / L, ny: -(x2 - x1) / L });
  }
  return out;
}
function nearestRoadName(x, y) {
  let best = null, bd = 40;
  for (const t of tilesAround(x, y, 40)) for (const r of t.roads) {
    if (!r.name || !CAR_CLS.has(r.cls)) continue;
    const q = proj(r.pts, x, y); if (q.dist < bd) { bd = q.dist; best = r.name; }
  }
  return best;
}
const NOT_SHOP = /ломбард|ремонт|сервіс|сервис|оптика|салон|меблі|мебель|авто|шини|шины|будів|строй|двер|вікн|окна|ритуал|нерухом|недвиж/i;
export async function poisFor(h) {
  const x = h.ex ?? h.x, y = h.ey ?? h.y;
  const w = tilesReady(x, y, R_POI + 20); if (w) await w;
  const atb = [], shop = [], kiosk = [], stop = [], bench = [];
  const D = (px, py) => Math.hypot(px - x, py - y);
  for (const t of tilesAround(x, y, R_POI)) {
    for (const b of t.blds) {
      const cx = (b.bb[0] + b.bb[2]) / 2, cy = (b.bb[1] + b.bb[3]) / 2, d = D(cx, cy);
      if (d > R_POI) continue;
      if (b.atb) atb.push({ d, id: 'atb:' + b.id, n: 'АТБ' + (b.st ? ', ' + shortSt(b.st) : '') });
      else if (b.signs && (b.kind === 'com' || b.kind === 'apt' || b.kind === 'kiosk')) {
        const sg = b.signs.find(s => (s.k === 'food' || s.k === 'shop' || s.k === 'pharmacy') && !NOT_SHOP.test(s.name)); // somewhere one pops out to buy bread, not a pawnshop
        if (sg) shop.push({ d, id: 'shop:' + b.id, n: sg.name });
      }
    }
    for (const p of t.pts) {
      const d = D(p.x, p.y); if (d > R_POI) continue;
      const xy = Math.round(p.x) + '_' + Math.round(p.y);
      if (p.kind === 'kiosk') kiosk.push({ d, id: 'kiosk:' + xy, n: 'киоск' });
      else if (p.kind === 'bus_stop' || p.kind === 'tram_stop') stop.push({ d, id: (p.kind === 'tram_stop' ? 'tram:' : 'stop:') + xy, p });
      else if (p.kind === 'bench' && d < 150) bench.push({ d: d + (p.n % 3 ? 40 : 0), id: 'bench:' + xy, n: 'лавочка во дворе' }); // the benches the grannies have not taken first
    }
  }
  const near = (l, k) => l.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1)).slice(0, k);
  const st = near(stop, 2).map(s => { const nm = nearestRoadName(s.p.x, s.p.y); return { id: s.id, n: 'ост. ' + (nm ? shortSt(nm) : '') }; });
  return [...near(atb, 2), ...near(shop, 2), ...near(kiosk, 1), ...st, ...near(bench, 1)].map(p => ({ id: p.id, n: cleanLabel(p.n) }));
}

// ---------------------------------------------------------------- the pedestrian graph around a home
function proj(p, x, y) {
  let best = Infinity, bd = 0, acc = 0, bdx = 1, bdy = 0;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], ay = p[i - 1], dx = p[i] - ax, dy = p[i + 1] - ay, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
    if (!L) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), px = ax + dx * t - x, py = ay + dy * t - y, d2 = px * px + py * py;
    if (d2 < best) { best = d2; bd = acc + t * L; bdx = dx / L; bdy = dy / L; }
    acc += L;
  }
  return { d: bd, dist: Math.sqrt(best), dx: bdx, dy: bdy };
}
const segD = (x, y, ax, ay, bx, by) => { const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey || 1e-9, k = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / L2)); return Math.hypot(ax + ex * k - x, ay + ey * k - y); };
let GID = 0;
export class Graph {
  constructor(cx, cy, R) { this.cx = cx; this.cy = cy; this.R = R; this.gid = ++GID; }
  buildSync() { for (const _ of this.build()); return this; }
  // built in small steps (a generator), so a phone never stalls on it: see startHome
  *build() {
    const cx = this.cx, cy = this.cy, R = this.R;
    this.X = []; this.Y = []; this.ch = []; this.adj = []; this.ng = new Map(); this.anchors = new Map();
    const CC = 8, BC = 16, NC = 10;
    this.cg = new Map(); this.bg = new Map(); this.CC = CC; this.BC = BC; this.NC = NC;
    const put = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
    const roads = [], seenB = new Set(), xings = [];
    for (const t of tilesAround(cx, cy, R + 30)) {
      for (const r of t.roads) roads.push(r);
      for (const b of t.blds) {
        if (seenB.has(b) || b.bb[2] < cx - R - 30 || b.bb[0] > cx + R + 30 || b.bb[3] < cy - R - 30 || b.bb[1] > cy + R + 30) continue;
        seenB.add(b);
        for (let gx = Math.floor(b.bb[0] / BC); gx <= Math.floor(b.bb[2] / BC); gx++) for (let gy = Math.floor(b.bb[1] / BC); gy <= Math.floor(b.bb[3] / BC); gy++) put(this.bg, gx * 65536 + gy, b);
      }
      for (const p of t.pts) if ((p.kind === 'crossing' || p.kind === 'crossing_sig') && Math.hypot(p.x - cx, p.y - cy) < R + 20) xings.push(p);
    }
    // carriageways: segment index
    for (const r of roads) {
      if (!CAR_CLS.has(r.cls) || (r.flags & 2)) continue;
      const hw = r.w / 2, P = r.pts;
      for (let i = 2; i < P.length; i += 2) {
        const s = [P[i - 2], P[i - 1], P[i], P[i + 1], hw, r.cls !== 'res' ? 1 : 0];
        const m = hw + 1.5;
        for (let gx = Math.floor((Math.min(s[0], s[2]) - m) / CC); gx <= Math.floor((Math.max(s[0], s[2]) + m) / CC); gx++)
          for (let gy = Math.floor((Math.min(s[1], s[3]) - m) / CC); gy <= Math.floor((Math.max(s[1], s[3]) + m) / CC); gy++) put(this.cg, gx * 65536 + gy, s);
      }
    }
    this.xings = xings; const T0 = performance.now(); this.prof = {};
    // pavements: both kerbs of every street, footpaths along their line, sampled every 5 m
    const chains = [];
    for (const r of roads) {
      if (!WALK_CLS.has(r.cls) || (r.flags & 2) || r.len < 4) continue;
      const s0 = sideOf(r);
      for (const side of s0 ? [-s0, s0] : [0]) {
        let prev = -1, ch = chains.length; chains.push(1);
        const n = Math.max(1, Math.ceil(r.len / 5));
        for (let k = 0; k <= n; k++) {
          const p = pointAt(r.pts, r.len * k / n), x = p.x - p.dy * side, y = p.y + p.dx * side;
          if (Math.hypot(x - cx, y - cy) > R || this.onCar(x, y, 0.5) || this.inBld(x, y)) { prev = -1; continue; }
          const id = this.node(x, y, ch);
          if (prev >= 0 && !this.segBld(this.X[prev], this.Y[prev], x, y)) this.link(prev, id, Math.hypot(x - this.X[prev], y - this.Y[prev]));
          prev = id;
        }
      }
      yield;
    }
    this.prof.pave = performance.now() - T0;
    // zebras: from kerb to kerb across the whole carriageway (both halves of a dual one)
    for (const p of xings) {
      let best = null, bd = 3;
      for (const s of this.cg.get(Math.floor(p.x / CC) * 65536 + Math.floor(p.y / CC)) || []) { const d = segD(p.x, p.y, s[0], s[1], s[2], s[3]) - s[4]; if (d < bd) { bd = d; best = s; } }
      if (!best) continue;
      const L = Math.hypot(best[2] - best[0], best[3] - best[1]) || 1, nx = -(best[3] - best[1]) / L, ny = (best[2] - best[0]) / L;
      const ends = [];
      for (const sg of [-1, 1]) {
        let k = 0; while (k < 45 && this.onCar(p.x + nx * sg * k, p.y + ny * sg * k, 0.6)) k += 0.5;
        if (k >= 45) break; k += 0.6;
        const x = p.x + nx * sg * k, y = p.y + ny * sg * k;
        if (this.inBld(x, y)) break;
        ends.push(this.node(x, y, -1));
      }
      if (ends.length < 2) continue;
      const [a, b] = ends, d = Math.hypot(this.X[a] - this.X[b], this.Y[a] - this.Y[b]);
      if (this.segBld(this.X[a], this.Y[a], this.X[b], this.Y[b])) continue;
      this.link(a, b, d * 1.1 + 3, true);
      for (const e of ends) this.connect(e, 12, false);
      yield;
    }
    this.prof.zebra = performance.now() - T0;
    // corners and short hops between pavements; over a yard road anywhere, over a street only at a zebra
    // (only to the nearest node of each other pavement: enough to turn a corner, and a fraction of the work)
    const N = this.X.length, done = new Set();
    for (let i = 0; i < N; i++) {
      const x = this.X[i], y = this.Y[i], gx = Math.floor(x / NC), gy = Math.floor(y / NC), best = new Map();
      for (let ax = gx - 1; ax <= gx + 1; ax++) for (let ay = gy - 1; ay <= gy + 1; ay++) for (const j of this.ng.get(ax * 65536 + ay) || []) {
        if (j === i || this.ch[j] === this.ch[i] && this.ch[i] >= 0) continue;
        const d = Math.hypot(this.X[j] - x, this.Y[j] - y); if (d > 10) continue;
        const c = this.ch[j] >= 0 ? this.ch[j] : -1 - j, b = best.get(c); if (!b || d < b[0]) best.set(c, [d, j]);
      }
      for (const [d, j] of best.values()) { const k = i < j ? i * 65536 + j : j * 65536 + i; if (done.has(k)) continue; done.add(k); this.tryLink(i, j, d, true); }
      if ((i & 63) === 63) yield;
    }
    this.prof.hops = performance.now() - T0;
  }
  node(x, y, ch) {
    const id = this.X.length; this.X.push(x); this.Y.push(y); this.adj.push([]); this.ch.push(ch);
    const k = Math.floor(x / this.NC) * 65536 + Math.floor(y / this.NC), l = this.ng.get(k); if (l) l.push(id); else this.ng.set(k, [id]);
    return id;
  }
  link(a, b, c, cr = false) { this.adj[a].push(b, c, cr ? 1 : 0); this.adj[b].push(a, c, cr ? 1 : 0); }
  // what lies on the way: null (blocked) or the cost
  tryLink(i, j, d, allowCross) {
    const x0 = this.X[i], y0 = this.Y[i], x1 = this.X[j], y1 = this.Y[j];
    if (this.segBld(x0, y0, x1, y1)) return false;
    let big = false, any = false, mx = 0, my = 0;
    for (let k = 1, n = Math.max(2, Math.ceil(d / 1.1)); k < n; k++) {
      const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n, c = this.carAt(x, y, -0.4);
      if (c < 0) continue; any = true; mx = x; my = y; if (c) big = true;
    }
    if (!any) { this.link(i, j, d); return true; }
    if (!allowCross) return false;
    const zebra = this.xings.some(p => Math.abs(p.x - mx) < 10 && Math.abs(p.y - my) < 10);
    if (big && !zebra) return false;
    this.link(i, j, zebra ? d * 1.2 + 4 : d * 1.6 + 8, true);
    return true;
  }
  connect(a, maxD, allowCross) { // link a node to the nearest graph nodes around it
    const x = this.X[a], y = this.Y[a], cand = [], r = Math.ceil(maxD / this.NC);
    const gx = Math.floor(x / this.NC), gy = Math.floor(y / this.NC);
    for (let ax = gx - r; ax <= gx + r; ax++) for (let ay = gy - r; ay <= gy + r; ay++) for (const j of this.ng.get(ax * 65536 + ay) || []) {
      if (j === a) continue; const d = Math.hypot(this.X[j] - x, this.Y[j] - y); if (d <= maxD) cand.push([d, j]);
    }
    cand.sort((p, q) => p[0] - q[0]);
    let n = 0;
    for (const [d, j] of cand) { if (this.tryLink(a, j, d, allowCross)) n++; if (n >= 4) break; }
    return n;
  }
  anchor(key, x, y) { // a door or a stop: a node of its own linked into the network
    if (this.anchors.has(key)) return this.anchors.get(key);
    const a = this.node(x, y, -2);
    let n = this.connect(a, 25, false); if (!n) n = this.connect(a, 45, false); if (!n) n = this.connect(a, 25, true);
    const v = n ? a : -1; this.anchors.set(key, v); return v;
  }
  carAt(x, y, m) { // -1 off the carriageways; 0 on a yard road; 1 on a street
    let r = -1;
    for (const s of this.cg.get(Math.floor(x / this.CC) * 65536 + Math.floor(y / this.CC)) || []) if (segD(x, y, s[0], s[1], s[2], s[3]) < s[4] + m) { if (s[5]) return 1; r = 0; }
    return r;
  }
  onCar(x, y, m) { return this.carAt(x, y, m) >= 0; }
  inBld(x, y) {
    for (const b of this.bg.get(Math.floor(x / this.BC) * 65536 + Math.floor(y / this.BC)) || []) if (x > b.bb[0] && x < b.bb[2] && y > b.bb[1] && y < b.bb[3] && pointInRing(b.rings[0], x, y)) return true;
    return false;
  }
  segBld(x0, y0, x1, y1) {
    const BC = this.BC, stamp = this.stamp = (this.stamp || 0) + 1;
    for (let gx = Math.floor(Math.min(x0, x1) / BC); gx <= Math.floor(Math.max(x0, x1) / BC); gx++) for (let gy = Math.floor(Math.min(y0, y1) / BC); gy <= Math.floor(Math.max(y0, y1) / BC); gy++) {
      for (const b of this.bg.get(gx * 65536 + gy) || []) {
        if (b._rst === stamp && b._rsg === this.gid) continue; b._rst = stamp; b._rsg = this.gid;
        if (hitsBuilding(b, x0, y0, x1, y1)) return true;
      }
    }
    return false;
  }
  path(a, b) { // A*: -> [node ids] or null
    if (!Number.isInteger(a) || !Number.isInteger(b) || !this.adj?.[a] || !this.adj[b]) return null;
    const N = this.X.length, g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const hx = this.X[b], hy = this.Y[b], heap = [];
    const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    g[a] = 0; push(0, a);
    while (heap.length) {
      const [, i] = pop(); if (done[i]) continue; done[i] = 1;
      if (i === b) break;
      const A = this.adj[i];
      for (let k = 0; k < A.length; k += 3) { const j = A[k], c = g[i] + A[k + 1]; if (c < g[j]) { g[j] = c; from[j] = i; push(c + Math.hypot(this.X[j] - hx, this.Y[j] - hy), j); } }
    }
    if (!done[b]) return null;
    const out = []; for (let i = b; i >= 0; i = from[i]) out.push(i);
    return out.reverse();
  }
  isCross(a, b) { const A = this.adj[a]; for (let k = 0; k < A.length; k += 3) if (A[k] === b) return !!A[k + 2]; return false; }
}

// ---------------------------------------------------------------- where to stand at a place
function resolve(dest, G) {
  const id = dest.id, k = id.slice(0, id.indexOf(':')), rest = id.slice(k.length + 1);
  if (k === 'atb' || k === 'shop') {
    const [tk, bi] = rest.split(':'), [ti, tj] = tk.split('_').map(Number), b = getTile(ti, tj)?.blds?.[+bi];
    if (!b) return null;
    const ws = outerWalls(b);
    let w = null, t = 0;
    if (k === 'atb') { w = ws.filter(v => v.ny > 0.02 && v.L > 3).sort((a, c) => c.L * c.ny - a.L * a.ny)[0]; t = w ? w.L / 2 : 0; } // the shopfront the facade code draws
    if (!w) { // the wall nearest the sign; failing that the longest one facing the street side
      const sg = b.signs && b.signs[0], sx = sg ? sg.x : (b.bb[0] + b.bb[2]) / 2, sy = sg ? sg.y : b.bb[3];
      let bd = Infinity;
      for (const v of ws) { if (v.L < 2) continue; const ex = v.x2 - v.x1, ey = v.y2 - v.y1, u = Math.max(0.15, Math.min(0.85, ((sx - v.x1) * ex + (sy - v.y1) * ey) / (v.L * v.L))), d = Math.hypot(v.x1 + ex * u - sx, v.y1 + ey * u - sy) - v.ny * 0.5; if (d < bd) { bd = d; w = v; t = u * v.L; } }
    }
    if (!w) return null;
    const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L, px = w.x1 + ux * t, py = w.y1 + uy * t;
    for (const o of [1.8, 3, 4.5]) { const ox = px + w.nx * o, oy = py + w.ny * o; if (!G.onCar(ox, oy, 0.3) && !G.inBld(ox, oy)) return { x: ox, y: oy, door: { x: px + w.nx * 0.2, y: py + w.ny * 0.2 }, fx: -w.nx, fy: -w.ny }; }
    return null;
  }
  const [qx, qy] = rest.split('_').map(Number);
  let p = null;
  for (const t of tilesAround(qx, qy, 3)) for (const o of t.pts) if (Math.abs(o.x - qx) < 1.5 && Math.abs(o.y - qy) < 1.5 && (k === 'stop' ? o.kind === 'bus_stop' : k === 'tram' ? o.kind === 'tram_stop' : o.kind === k)) p = o;
  if (!p) return null;
  if (k === 'stop' || k === 'tram') { // on the kerb by the stop, facing the road (like the passers-by in life.js)
    let nr = null, nq = null;
    for (const t of tilesAround(p.x, p.y, 15)) for (const r of t.roads) { if (!CAR_CLS.has(r.cls) || (r.flags & 2)) continue; const q = proj(r.pts, p.x, p.y); if (!nq || q.dist - r.w / 2 < nq.dist - nr.w / 2) { nr = r; nq = q; } }
    if (nr && nq.dist - nr.w / 2 < 12) {
      const a = pointAt(nr.pts, nq.d), sg = ((p.x - a.x) * -a.dy + (p.y - a.y) * a.dx) >= 0 ? 1 : -1;
      for (const off of [Math.max(nq.dist, nr.w / 2 + 1.4), nr.w / 2 + 2.2, nr.w / 2 + 3.2]) {
        const x = a.x - a.dy * off * sg, y = a.y + a.dx * off * sg;
        if (!G.onCar(x, y, 0.3) && !G.inBld(x, y)) return { x, y, fx: a.dy * sg, fy: -a.dx * sg, road: nr, rd: nq.d, sg };
      }
    }
    return G.onCar(p.x, p.y, 0.3) || G.inBld(p.x, p.y) ? null : { x: p.x, y: p.y, fx: 0, fy: 1 };
  }
  for (const [dx, dy, fx, fy] of k === 'bench' ? [[0.6, 0.55, 0, 1], [-0.6, 0.55, 0, 1]] : [[0, 1.6, 0, -1], [1.6, 0, -1, 0], [-1.6, 0, 1, 0], [0, -1.4, 0, 1]]) {
    const x = p.x + dx, y = p.y + dy;
    if (!G.onCar(x, y, 0.3) && !G.inBld(x, y)) return { x, y, fx, fy, bench: k === 'bench' };
  }
  return null;
}

// ---------------------------------------------------------------- per home: graph, places, paths
const homes = new Map(); // homeKey -> { G, pois, paths: Map(poiHash:destId -> route | null) }
let building = 0, buildMs = [];
function homeOf(h) {
  const k = homeKey(h);
  let H = homes.get(k);
  if (!H) {
    H = { G: null, pois: null, paths: new Map(), loading: false };
    homes.set(k, H);
    if (homes.size > 60) homes.delete(homes.keys().next().value);
  }
  return H;
}
function startHome(H, h) {
  if (H.loading || H.G || Date.now() < H.retryAt) return;
  H.loading = true;
  const ex = h.ex, ey = h.ey, key = homeKey(h);
  const go = async () => {
    const w = tilesReady(ex, ey, R_GRAPH + 40); if (w) await w;
    if (homes.get(key) !== H) return;
    if (!H.pois) H.pois = await poisFor(h);
    // A pan can evict a queued home before the previous graph finishes.
    while (building && homes.get(key) === H) await new Promise(r => setTimeout(r, 50));
    if (homes.get(key) !== H) return;
    building = 1;
    await new Promise(r => setTimeout(r, 0));
    const t0 = performance.now();
    let work = 0, slices = 0;
    try {
      const G = new Graph(ex, ey, R_GRAPH), it = G.build();
      for (let done = false; !done;) { // ~5 ms of work per macrotask
        const s0 = performance.now(); slices++;
        while (performance.now() - s0 < 5) if (it.next().done) { done = true; break; }
        work += performance.now() - s0;
        if (!done) await new Promise(r => setTimeout(r, 0));
      }
      H.G = G;
    } finally { building = 0; }
    buildMs.push([Math.round(work), Math.round(performance.now() - t0), slices]); if (buildMs.length > 20) buildMs.shift();
  };
  go().catch(e => {
    console.warn('routine graph', e);
    H.retryAt = Date.now() + 30000;
  }).finally(() => { H.loading = false; });
}
function route(H, h, dest, pois, state) {
  // Residents sharing an entrance may have different saved places.
  let hash = 7;
  for (const p of pois) if (typeof p?.id === 'string') hash = Math.imul(hash ^ hashName(p.id), 16777619);
  if (state.poiHash !== hash || state.destId !== dest.id) {
    state.poiHash = hash; state.destId = dest.id;
    state.routeKey = hash + ':' + dest.id;
  }
  const key = state.routeKey;
  if (H.paths.has(key)) return H.paths.get(key);
  if (H.paths.size >= 300) H.paths.delete(H.paths.keys().next().value);
  const G = H.G, t0 = performance.now();
  let res = null;
  const spot = resolve(dest, G);
  if (spot) {
    const sx = h.ex + h.nx * 2.2, sy = h.ey + h.ny * 2.2;
    if (G.inBld(sx, sy) || G.segBld(h.ex + h.nx * 0.1, h.ey + h.ny * 0.1, sx, sy) || (spot.door && G.segBld(spot.x, spot.y, spot.door.x, spot.door.y))) {
      H.paths.set(key, null); return null;
    }
    const a = G.anchor('home', sx, sy), b = G.anchor(dest.id, spot.x, spot.y);
    const ids = a >= 0 && b >= 0 ? G.path(a, b) : null;
    if (ids) {
      // the timeline: points with times; a pause at the kerb before every crossing (looking both ways)
      const P = [[h.ex, h.ey, 0]];
      const add = (x, y, pause = 0) => { const L = P[P.length - 1]; let t = L[2] + Math.hypot(x - L[0], y - L[1]) / WALK; if (pause) { P.push([L[0], L[1], L[2] + pause]); t += pause; } P.push([x, y, t]); };
      for (let k = 0; k < ids.length; k++) add(G.X[ids[k]], G.Y[ids[k]], k && G.isCross(ids[k - 1], ids[k]) ? 2.5 : 0);
      if (spot.door) add(spot.door.x, spot.door.y);
      res = { P, T: P[P.length - 1][2], spot };
    }
  }
  H.paths.set(key, res);
  route.ms = performance.now() - t0;
  return res;
}
// a stroll round the yard: out of the door, three points 20-60 m off in different directions, home again (a few variants per entrance)
function strollLoop(H, h, seed) {
  const key = 'loop:' + (seed % 4);
  if (H.paths.has(key)) return H.paths.get(key);
  const G = H.G, sx = h.ex + h.nx * 2.2, sy = h.ey + h.ny * 2.2;
  let res = null;
  for (const RR of [60, 38, 24]) { if (res || G.inBld(sx, sy)) break; // nearer points if the far ones lead round the block
    const a = G.anchor('d' + Math.round(sx) + '_' + Math.round(sy), sx, sy), pick = [];
    for (let sec = 0; sec < 3; sec++) { // one point per third of the circle, turning the same way round
      const a0 = ((seed % 360) / 360 + sec / 3) * Math.PI * 2;
      let best = -1, bs = -1e9;
      for (let i = 0; i < G.X.length; i++) {
        const dx = G.X[i] - sx, dy = G.Y[i] - sy, d = Math.hypot(dx, dy); if (d < RR * 0.35 || d > RR) continue;
        const da = Math.abs(((Math.atan2(dy, dx) - a0) % 6.283 + 9.425) % 6.283 - 3.1416); if (da > 1.05) continue;
        const sc = -da * 20 - Math.abs(d - RR * 0.65) + ((i * 2654435761 ^ seed) >>> 0) % 7; if (sc > bs) { bs = sc; best = i; }
      }
      if (best >= 0) pick.push(best);
    }
    if (a >= 0 && pick.length >= 2) {
      const P = [[h.ex, h.ey, 0]], add = (x, y, pause = 0) => { const L = P[P.length - 1]; let t = L[2] + Math.hypot(x - L[0], y - L[1]) / (WALK * 0.8); if (pause) { P.push([L[0], L[1], L[2] + pause]); t += pause; } P.push([x, y, t]); };
      let at = a, ok = true;
      for (const b of [...pick, a]) { const ids = G.path(at, b); if (!ids) { ok = false; break; } for (let k = 1; k < ids.length; k++) add(G.X[ids[k]], G.Y[ids[k]]); if (b !== a) P.push([P[P.length - 1][0], P[P.length - 1][1], P[P.length - 1][2] + 4]); at = b; } // a look round at each point
      if (ok) { add(h.ex, h.ey); const T = P[P.length - 1][2]; if (strollLoop.dbg) strollLoop.dbg.push([RR, Math.round(T * WALK * 0.8), Math.round(Math.max(...P.map(q => Math.hypot(q[0] - sx, q[1] - sy)))), pick.length]); if (T * WALK * 0.8 < 320 && P.every(q => Math.hypot(q[0] - sx, q[1] - sy) < 80)) res = { P, T }; }
    }
  }
  H.paths.set(key, res);
  return res;
}
function offset(G, p, dx, dy) {
  if (!dx && !dy) return;
  if (G.inBld(p.x + dx, p.y + dy)) {
    dx *= 0.5; dy *= 0.5;
    if (G.inBld(p.x + dx, p.y + dy)) return;
  }
  p.x += dx; p.y += dy;
}
function posAt(P, t) { // t seconds along the timeline -> { x, y, dx, dy, moving }
  if (t <= 0) return { x: P[0][0], y: P[0][1], dx: P[1] ? P[1][0] - P[0][0] : 0, dy: P[1] ? P[1][1] - P[0][1] : 1, moving: false };
  let lo = 0, hi = P.length - 1;
  if (t >= P[hi][2]) { const a = P[Math.max(0, hi - 1)], b = P[hi]; return { x: b[0], y: b[1], dx: b[0] - a[0], dy: b[1] - a[1], moving: false }; }
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][2] <= t) lo = m; else hi = m; }
  const a = P[lo], b = P[hi], k = (t - a[2]) / Math.max(1e-6, b[2] - a[2]), still = a[0] === b[0] && a[1] === b[1];
  if (still) { const n = P[hi + 1] || b; return { x: a[0], y: a[1], dx: n[0] - a[0], dy: n[1] - a[1], moving: false, look: true }; }
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: b[0] - a[0], dy: b[1] - a[1], moving: true };
}

// ---------------------------------------------------------------- what to say in the card
const VEH = { bus: 'автобусе', trolley: 'троллейбусе', tram: 'трамвае' };
function placeName(dest) { return dest && dest.n ? dest.n : ''; }
function labelOf(a, phase, extra = {}) {
  const n = placeName(a.dest);
  switch (a.kind) {
    case 'home': return 'дома';
    case 'away': return 'в городе по делам';
    case 'stroll': return phase === 'home' ? 'дома' : a.dog ? 'выгуливает собаку во дворе' : 'гуляет у подъезда';
    case 'atb': case 'shop': {
      const sh = a.kind === 'atb' ? 'АТБ' : 'магазин' + (n ? ' «' + n + '»' : '');
      return phase === 'go' ? 'идёт в ' + sh : phase === 'at' ? (a.kind === 'atb' ? 'в АТБ, за покупками' : 'в магазине' + (n ? ' «' + n + '»' : '')) : phase === 'back' ? 'несёт покупки домой' : 'дома';
    }
    case 'kiosk': return phase === 'go' ? 'идёт к киоску' : phase === 'at' ? 'покупает что-то в киоске' : phase === 'back' ? 'возвращается домой' : 'дома';
    case 'bench': return phase === 'go' ? 'идёт посидеть во дворе' : phase === 'at' ? 'отдыхает на лавочке во дворе' : phase === 'back' ? 'возвращается домой' : 'дома';
    case 'bus_out': {
      const tram = a.dest && a.dest.id.startsWith('tram:'), st = n.replace(/^ост\.\s*/, '');
      return phase === 'go' ? 'идёт на остановку' + (st ? ' ' + st : '') : phase === 'at' ? 'ждёт ' + (tram ? 'трамвай' : 'автобус') + ' на ост. ' + (st || 'рядом с домом') : phase === 'gone' ? 'уехал(а) на ' + (VEH[extra.veh] || (tram ? 'трамвае' : 'автобусе')) : 'дома';
    }
    case 'bus_in': return phase === 'pre' ? 'в городе по делам' : phase === 'at' ? 'приехал(а) на остановку' : phase === 'back' ? 'идёт домой с остановки' : 'дома';
  }
  return 'дома';
}
const ICON = { atb: '🛒', shop: '🛍', kiosk: '🗞', bench: '🪑', bus_out: '🚌', away: '🏙', bus_in: '🚌' };

// ---------------------------------------------------------------- per frame
const live = new Map(); // player name -> { slotT0, boarded, state }
export class Routine {
  constructor() { this.drawn = new Map(); this.first = new Map(); this.next = []; this.played = new Set(); this.frameN = 0; this.cost = 0; this.lastCost = 0; }
  // where player r (home h) is now -> null (indoors / away) or { x, y, look, dir, step, alpha, bag, dog, face }
  // r.now gets the card text, r.icon an emoji for the label
  at(r, h, time, cars) {
    const t0 = performance.now();
    try { return this.at0(r, h, time, cars); } finally { this.cost += performance.now() - t0; }
  }
  at0(r, h, time, cars) {
    if (!Number.isFinite(h.ex) || !Number.isFinite(h.ey) || !Number.isFinite(h.nx) || !Number.isFinite(h.ny)) return null;
    const H = homeOf(h);
    const pois = Array.isArray(r.pois) && r.pois.length ? r.pois : H.pois;
    if (!pois) { startHome(H, h); r.now = '…'; return { fallback: true }; }
    const ms = nowMs(), a = schedule(r.n, pois, ms, homeId(h));
    let L = live.get(r.n); if (!L || L.t0 !== a.t0) { L = { t0: a.t0 }; live.set(r.n, L); if (live.size > 400) live.delete(live.keys().next().value); }
    r.icon = '';
    const seed = a.seed, step = Math.floor(time * 5 + (seed & 7)) % 4;
    const base = { look: r.look, alpha: 1, bag: false, dog: a.dog && a.kind === 'stroll', seed, dest: a.dest, kind: a.kind, slot: a.slot, day: a.day };
    if (a.kind === 'home' || a.kind === 'away') { r.now = labelOf(a); r.icon = a.kind === 'away' ? ICON.away : ''; return null; }
    if (a.kind === 'stroll') {
      if (ms < a.a0 || ms > a.a1) { r.now = labelOf(a, 'home'); return null; }
      r.now = labelOf(a, 'at');
      const T = 16 + seed % 9, ph = ((ms - a.a0) / 1000) / T * Math.PI * 2 - Math.PI / 2; // starts at the door side and paces
      const tx = -h.ny, ty = h.nx, along = 4.5 * Math.sin(ph), v = Math.cos(ph), out = Math.min(1, (ms - a.a0) / 2500, (a.a1 - ms) / 2500);
      if (!H.G) { startHome(H, h); return null; }
      const lp = strollLoop(H, h, seed);
      if (lp && lp.T > 20) { // round the yard and back to the door, again and again
        const q = posAt(lp.P, ((ms - a.a0) / 1000) % lp.T);
        return { ...base, x: q.x, y: q.y, dir: q.moving || q.look ? dirOf(q.dx || 0.01, q.dy) : 'down', step: q.moving ? step : 0, alpha: Math.min(1, out * 2), atDest: true };
      }
      const pause = Math.abs(v) < 0.25;
      const p = { ...base, x: h.ex, y: h.ey, dir: pause ? 'down' : dirOf(tx * v, ty * v), step: pause ? 0 : step, alpha: Math.min(1, out * 2), atDest: true };
      offset(H.G, p, (h.nx * 2.4 + tx * along) * out, (h.ny * 2.4 + ty * along) * out);
      return H.G.inBld(p.x, p.y) ? null : p;
    }
    if (!H.G) { startHome(H, h); r.now = labelOf(a, ms < a.a0 ? 'go' : ms < a.a1 ? 'at' : 'back'); return null; }
    const R = route(H, h, a.dest, pois, L);
    if (!R) { r.now = 'гуляет у подъезда'; return { fallback: true }; } // nowhere to walk to from here: the old stroll
    r.icon = ICON[a.kind] || '';
    const slot0 = a.t0 + 15e3, slot1 = a.t1 - 15e3;
    const walk = R.T * 1000, go0 = Math.max(slot0, a.a0 - walk), goT = a.a0 - go0; // a long way: a brisker step
    const back0 = a.a1, backT = Math.min(walk, slot1 - a.a1);
    const P = R.P, S0 = R.spot, J = S0.door ? 0 : (((hashName(r.n) >>> 4) % 9) - 4) * 0.5; // people at a stop or a kiosk stand side by side, not on top of each other
    const S = { ...S0 };
    offset(H.G, S, -S0.fy * J, S0.fx * J);
    const walkPos = (k, rev) => { const p = posAt(P, rev ? R.T * (1 - k) : R.T * k); if (rev) { p.dx = -p.dx; p.dy = -p.dy; } const w = Math.max(0, 1 - (rev ? k : 1 - k) * R.T * WALK / 3) * J; offset(H.G, p, -S0.fy * w, S0.fx * w); return p; };
    const fig = (p, extra = {}) => ({ ...base, x: p.x, y: p.y, dir: p.moving || p.look ? dirOf(p.dx || 0.01, p.dy) : 'down', step: p.moving ? step : 0, ...extra });
    const fadeDoor = (k, len) => Math.max(0, Math.min(1, k * R.T / len)); // the first metres out of the door fade in
    if (a.kind === 'bus_in') { // the bus brought them: they step off at the stop and walk home
      if (ms < a.a0) { r.now = labelOf(a, 'pre'); r.icon = ICON.away; return null; }
      if (ms < a.a1) { r.now = labelOf(a, 'at'); return { ...base, x: S.x, y: S.y, dir: dirOf(-S.fx, -S.fy), step: 0, alpha: Math.min(1, (ms - a.a0) / 1200), atDest: true }; }
      const k = backT > 0 ? (ms - a.a1) / backT : 1;
      if (k >= 1) { r.now = 'дома'; r.icon = ''; return null; }
      r.now = labelOf(a, 'back');
      return fig(walkPos(k, true), { alpha: Math.min(1, (1 - k) * R.T / 1.5) });
    }
    if (ms < go0) { r.now = labelOf(a, 'home'); r.icon = ''; return null; }
    if (ms < a.a0) { // on the way there
      const k = (ms - go0) / goT;
      r.now = labelOf(a, 'go');
      const p = walkPos(k, false), inShop = !!S.door;
      return fig(p, { alpha: Math.min(1, fadeDoor(k, 1.5), inShop ? (1 - k) * R.T / 1.2 : 1) });
    }
    if (ms < a.a1) { // there
      r.now = labelOf(a, 'at', L);
      if (S.door) return null; // inside the shop
      if (a.kind === 'bus_out') {
        if (L.gone) { r.now = labelOf(a, 'gone', L); return null; }
        if (L.board) { // walking up to the bus door, then aboard
          const k = (ms - L.board.t) / 1800;
          if (k >= 1) { L.gone = true; r.now = labelOf(a, 'gone', L); return null; }
          r.now = 'садится в ' + (L.veh === 'trolley' ? 'троллейбус' : 'автобус');
          return { ...base, x: S.x + (L.board.x - S.x) * k, y: S.y + (L.board.y - S.y) * k, dir: dirOf(L.board.x - S.x, L.board.y - S.y), step, alpha: Math.min(1, (1 - k) * 3) };
        }
        if (cars && (L.scan == null || time >= L.scan || time < L.scan - 1 / 3)) { // a real bus at this stop: get on it
          L.scan = time + 1 / 3;
          for (const c of cars) {
            if (!(c.type === 'bus' || c.type === 'trolley') || !(c.dwell > 0) || Math.abs(c.x - S.x) > 20 || Math.abs(c.y - S.y) > 20) continue;
            if (Math.min(...[-4, 0, 4].map(q => Math.hypot(c.x + c.dx * q - S.x, c.y + c.dy * q - S.y))) > 13) continue;
            const sd = ((S.x - c.x) * -c.dy + (S.y - c.y) * c.dx) > 0 ? 1 : -1;
            L.board = { t: ms, x: c.x - c.dy * sd * 1.6, y: c.y + c.dx * sd * 1.6 }; L.veh = c.type; break;
          }
        }
        const left = a.a1 - ms;
        return { ...base, x: S.x, y: S.y, dir: dirOf(S.fx, S.fy), step: 0, alpha: Math.min(1, left / 1500), atDest: true };
      }
      return { ...base, x: S.x, y: S.y, dir: dirOf(S.fx, S.fy), step: 0, atDest: true, bench: S.bench };
    }
    if (a.kind === 'bus_out') { r.now = labelOf(a, 'gone', L); r.icon = ICON.bus_out; return null; }
    const k = backT > 0 ? (ms - back0) / backT : 1;
    if (k >= 1) { r.now = 'дома'; r.icon = ''; return null; }
    r.now = labelOf(a, 'back');
    const bag = a.kind === 'atb' || a.kind === 'shop';
    const p = walkPos(k, true);
    return fig(p, { bag, alpha: Math.min(1, S.door ? k * R.T / 1.2 : 1, (1 - k) * R.T / 1.5) });
  }
  // after all players of the frame: two players at the same place turn to each other; a "meeting" the server
  // also records (kr/schedule.js meetKind) plays once as a greeting through the social layer
  frame(list, social) {
    this.frameN++; this.lastCost = this.cost; this.cost = 0;
    // Chain visitors by destination backwards to preserve the original pair order.
    const { drawn, first, next } = this;
    drawn.clear(); first.clear(); next.length = list.length;
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i].a;
      next[i] = -1;
      if (!a.atDest || !a.dest) continue;
      next[i] = first.get(a.dest.id) ?? -1;
      first.set(a.dest.id, i);
    }
    for (const o of list) drawn.set(o.r, o.a);
    for (let i = 0; i < list.length; i++) for (let j = next[i]; j >= 0; j = next[j]) {
      const A = list[i], B = list[j];
      if (A.a.slot !== B.a.slot) continue;
      let d = Math.hypot(A.a.x - B.a.x, A.a.y - B.a.y); if (d > 14) continue;
      if (d < 0.9 && A.a.kind !== 'stroll') {
        const G = B.r.home && homes.get(homeKey(B.r.home))?.G;
        if (G) {
          const dx = A.a.dir === 'left' || A.a.dir === 'right' ? 0 : 1.1;
          offset(G, B.a, dx, (1.1 - dx) * 0.6);
          d = Math.hypot(A.a.x - B.a.x, A.a.y - B.a.y);
        }
      }
      if (A.a.kind !== 'stroll' && B.a.kind !== 'stroll' && d > 0.6) { A.a.dir = dirOf(B.a.x - A.a.x, B.a.y - A.a.y); B.a.dir = dirOf(A.a.x - B.a.x, A.a.y - B.a.y); }
      const mk = meetKind(A.r.n, B.r.n, A.a.day, A.a.slot); if (!mk) continue;
      const key = [A.r.n, B.r.n].sort().join('|') + ':' + A.a.day + ':' + A.a.slot;
      if (this.played.has(key)) continue;
      this.played.add(key); if (this.played.size > 300) this.played.delete(this.played.values().next().value);
      const [p, q] = (hashName(A.r.n) & 1) ? [A, B] : [B, A];
      social.play(mk.slice(5), p.r.n, q.r.n);
      setTimeout(() => social.play('wave', q.r.n, p.r.n), 2600);
    }
  }
  stats() { return { buildMs: buildMs.slice(), routeMs: route.ms || 0, homes: homes.size }; }
}
const hashName = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export { meetWhere, POI_RE };

// the ATB carrier bag at the hand: blue with the yellow band (as the passers-by in life.js carry it)
export function drawBag(ctx, a) {
  if (!a.bag || a.dir === 'up') return;
  const hx = a.x + (a.dir === 'left' ? 0.42 : a.dir === 'right' ? -0.6 : 0.5), hy = a.y - 1.05 + (a.step & 1) * 0.05;
  ctx.fillStyle = '#1f4fa8'; ctx.fillRect(hx, hy, 0.24, 0.48);
  ctx.fillStyle = '#f2c230'; ctx.fillRect(hx, hy + 0.16, 0.24, 0.11);
}
// a small dog on the lead beside a player walking it
export function drawDog(ctx, a, time) {
  if (!a.dog) return;
  // the Sculta yard dog (assets sprites dog_run_0..5 / dog_sit, the street people's scale) beside the owner, on a thin lead
  const side = a.dir === 'left' ? -1 : 1, bx = a.x + side * 1.15, by = a.y + 0.35;
  const spr = a.step ? 'dog_run_' + (Math.floor(time * 7 + (a.seed & 7)) % 6) : 'dog_sit'; // sits while the owner stands
  if (!drawSpr(ctx, spr, bx, by, { w: a.step ? 0.95 : 0.79, flip: side < 0 })) return;
  const hx = a.x + side * 0.4, hy = a.y - 0.95, cx = bx + side * 0.27, cy = by - 0.58; // the hand, the collar
  ctx.strokeStyle = 'rgba(52,34,26,.85)'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo((hx + cx) / 2, Math.max(hy, cy) + 0.25, cx, cy); ctx.stroke();
}
// for tests and other modules (hangouts): a walking route from a home's entrance to a place on a given graph
export const _route = (G, h, dest) => route({ G, paths: new Map() }, h, dest, [dest], {});
export const _stroll = (G, h, seed, dbg) => { strollLoop.dbg = dbg; const r = strollLoop({ G, paths: new Map() }, h, seed); strollLoop.dbg = null; return r; }; // tests
