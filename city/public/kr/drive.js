// Mini KR: your own car. A player who has one (the `cars` table, worker/presence.js) finds it parked in the yard;
// "Гулять" -> walk up to it -> "В машину" and you drive it with the stick: the stick points where to go, how far you
// push it is the gas; pull it the other way to brake and then back up. The car keeps to the carriageways, the yard
// drives and the car parks (never into a house, a park or onto a pavement), and stops short of other cars; the city
// traffic sees it too and waits behind it (life.solid, kr/traffic.js). "Припарковаться" leaves it where it stands, for
// everybody: the position goes to the server with the presence reports (mode 'car').
import { bodyPhysics } from './physics.js';
import { getTile, tilesIn } from './data.js';
import { project, controllersOf, carLight } from './traffic.js';
import { pointInRing } from './draw.js';

const FOOT = new Set(['foot', 'path', 'ped', 'steps', 'cycle', 'track']);
const MAIN = new Set(['pri', 'sec', 'ter']);
export const VMAX = 16.7, VYARD = 6, VBACK = 3.5; // m/s: 60 km/h in town, 20 in the yards, backing up

function bbOf(p) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < p.length; i += 2) { if (p[i] < a) a = p[i]; if (p[i] > c) c = p[i]; if (p[i + 1] < b) b = p[i + 1]; if (p[i + 1] > d) d = p[i + 1]; } return [a, b, c, d]; }
function roadAt(x, y, m) { // the road under (x, y): null, or the widest one
  let best = null;
  for (const [i, j] of tilesIn(x - 1, y - 1, x + 1, y + 1)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) {
      if (FOOT.has(r.cls)) continue; // tunnels too: in the yards they are the arches under the houses
      const bb = r._cbb || (r._cbb = bbOf(r.pts));
      if (x < bb[0] - r.w - m || x > bb[2] + r.w + m || y < bb[1] - r.w - m || y > bb[3] + r.w + m) continue;
      const q = project(r.pts, x, y);
      if (q.dist < r.w / 2 + m && (!best || r.w > best.w)) best = r;
    }
  }
  return best;
}
function inParking(x, y) {
  for (const [i, j] of tilesIn(x - 1, y - 1, x + 1, y + 1)) {
    const t = getTile(i, j); if (!t) continue;
    for (const a of t.areas) if (a.cls === 'parking' && x > a.bb[0] && x < a.bb[2] && y > a.bb[1] && y < a.bb[3] && pointInRing(a.rings[0], x, y)) return true;
  }
  return false;
}
function inHouse(x, y) {
  for (const [i, j] of tilesIn(x - 1, y - 1, x + 1, y + 1)) {
    const t = getTile(i, j); if (!t) return true; // not loaded yet: wait
    for (const b of t.blds) if (x > b.bb[0] && x < b.bb[2] && y > b.bb[1] && y < b.bb[3] && b.lv >= 1 && pointInRing(b.rings[0], x, y)) return true;
  }
  return false;
}
// may a car stand with its centre at (x, y)?
export function drivable(x, y) {
  if (roadAt(x, y, 1.2)) return true; // a drive through an arch runs under the house: fine
  return inParking(x, y) && !inHouse(x, y); // a little over the kerb: the yards' parking pockets are rarely mapped
}
// the street the car is on, for the status line
export function streetAt(x, y) { const r = roadAt(x, y, 1); return r ? { name: r.name || '', main: MAIN.has(r.cls), cls: r.cls } : null; }
// where a car can stand near (x, y): the nearest drivable spot (the yard drive by the entrance)
export function parkSpot(x, y, R = 45, offMain = false) { // offMain: not on a through street (a parked car would block its lane)
  for (let r = 0; r <= R; r += 1) for (let k = 0; k < Math.max(1, Math.round(r * 1.5)); k++) {
    const a = k / Math.max(1, Math.round(r * 1.5)) * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (drivable(px, py)) {
      let dx = 1, dy = 0; const rd = roadAt(px, py, 1);
      if (offMain && rd && MAIN.has(rd.cls)) continue;
      if (rd) { const q = project(rd.pts, px, py); dx = q.dx; dy = q.dy; }
      return { x: px, y: py, dx, dy };
    }
  }
  return null;
}

const CAR_PHYS = { steer: false, kind: 'car', len: 4.4 };
export class Car {
  // c: { n, model, col, x, y, dx, dy }
  constructor(c) {
    this.n = c.n; this.model = c.model || 'octavia'; this.col = c.col || '#2b3a55';
    this.x = c.x; this.y = c.y; this.h = Math.atan2(c.dy || 0, c.dx || 1); this.v = 0;
    this.type = 'car'; this.seed = seedFor(this.model); this.sp = 0; this.bump = 0; this.stuck = 0; this.lim = VMAX;
    this.sync();
  }
  sync() { this.dx = Math.cos(this.h); this.dy = Math.sin(this.h); }
  // joy: { x, y } in screen terms (the world's x and y: the projection only squashes the height), or null
  step(dt, joy, others) { const ok = this.drive(dt, joy, others); bodyPhysics(this, dt, CAR_PHYS); return ok; } // the body on its springs (kr/physics.js)
  drive(dt, joy, others) {
    let want = 0, turn = 0;
    const m = joy ? Math.min(1, Math.hypot(joy.x, joy.y)) : 0;
    const st = streetAt(this.x, this.y); this.lim = st && st.main ? VMAX : st && st.cls === 'res' ? VMAX * 0.75 : VYARD; // the yard drives and car parks: 20 km/h
    if (joy && joy.ang != null) { // the autopilot: a heading and a speed
      let d = joy.ang - this.h; d = Math.atan2(Math.sin(d), Math.cos(d));
      want = joy.want * (Math.abs(d) > 1 ? 0.3 : 1); turn = d;
      const acc = want > this.v ? 2.6 : 5;
      this.v = want > this.v ? Math.min(want, this.v + acc * dt) : Math.max(want, this.v - acc * dt);
      const rate = Math.min(1.9, Math.max(this.stuck > 0 ? 1 : 0, Math.abs(this.v) * 0.5)) * dt;
      this.h += Math.max(-rate, Math.min(rate, turn)); if (this.stuck > 0) this.stuck -= dt;
      return this.jamCheck(this.move(dt, others, joy.onRoute ? 'free' : true), dt, want > 0.5);
    }
    if (m > 0.15) {
      const ja = Math.atan2(joy.y, joy.x); let d = ja - this.h; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.2 || this.v > 1) { // forwards, steering towards the stick; a hard pull back brakes
        if (Math.abs(d) > 2.2) want = 0; else want = m * this.lim * (Math.abs(d) > 1.2 ? 0.35 : 1);
        turn = d;
      } else { want = -VBACK * m; const r = ja + Math.PI - this.h; turn = Math.atan2(Math.sin(r), Math.cos(r)); } // backing up: the boot towards the stick
    }
    // speed: gas, brakes, rolling to a stop
    const acc = want > this.v ? (this.v < 0 ? 7 : 3.2) : want < this.v ? (want === 0 && !(m > 0.15) ? 2.2 : 7) : 0;
    if (want > this.v) this.v = Math.min(want, this.v + acc * dt); else if (want < this.v) this.v = Math.max(want, this.v - acc * dt);
    // steering: a car turns only while it rolls, tighter when slow
    const rate = Math.min(1.9, Math.max(this.stuck > 0 && m > 0.15 ? 1 : 0, Math.abs(this.v) * 0.42)) * dt; // stuck against a kerb: you can still work the wheel round
    if (this.stuck > 0) this.stuck -= dt;
    if (turn) this.h += Math.max(-rate, Math.min(rate, turn));
    return this.jamCheck(this.move(dt, others), dt, m > 0.15);
  }
  jamCheck(ok, dt, pushing) { // pushed for seconds and not one metre gained (wedged in a dead end off the map's roads): back onto the nearest road
    if (ok || !pushing) { if (ok) this.jam = 0; return ok; }
    if ((this.jam = (this.jam || 0) + dt) < 2.5) return ok;
    this.jam = 0;
    for (let r = 2; r <= 45; r += 1.5) for (let a = 0; a < 16; a++) {
      const px = this.x + Math.cos(a / 16 * 6.283) * r, py = this.y + Math.sin(a / 16 * 6.283) * r;
      if (!drivable(px, py)) continue;
      for (const h of [this.h, this.h + Math.PI, this.h + Math.PI / 2, this.h - Math.PI / 2]) {
        const dx = Math.cos(h), dy = Math.sin(h);
        if (drivable(px + dx * 2.6, py + dy * 2.6) && drivable(px - dx * 2.6, py - dy * 2.6)) { this.x = px; this.y = py; this.h = h; this.v = 0; this.sync(); this.rescued = true; return true; }
      }
    }
    return ok;
  }
  move(dt, others, route = false) { // route: on the autopilot's way (it knows the gaps the map leaves between two drives): only the houses stop it
    this.sync();
    // move, unless the bonnet (or the boot) would hit a house, leave the road, or touch another car
    const s = this.v * dt, nx = this.x + this.dx * s, ny = this.y + this.dy * s, sg = this.v >= 0 ? 1 : -1;
    const fx = nx + this.dx * 1.8 * sg, fy = ny + this.dy * 1.8 * sg;
    const wall = (x, y) => inHouse(x, y) && !roadAt(x, y, 2.5);
    let hit = route === 'free' ? false : route ? wall(nx, ny) || wall(fx, fy) : !drivable(nx, ny) || !drivable(fx, fy); // right on the route line (an arch the map has no road through): on it goes
    if (!hit && others) for (const o of others) { const ex = o.x - fx, ey = o.y - fy; if (ex * ex + ey * ey < (o.type ? 4.4 : 1.4) && (o.x - this.x) * this.dx * sg + (o.y - this.y) * this.dy * sg > 0) { hit = true; break; } }
    if (hit) { if (Math.abs(this.v) > 3) this.bump = 0.35; this.v = 0; this.sp = 0; this.stuck = 0.6; return false; }
    this.x = nx; this.y = ny; this.sp = Math.max(0, this.v);
    if (this.bump > 0) this.bump -= dt;
    return true;
  }
  kmh() { return Math.round(Math.abs(this.v) * 3.6); }
}
function seedFor(model) { // drawVehicle picks the model by (seed >>> 3) % CAR_MODELS.length (kr/cars.js): a seed that lands on it
  const L = ['lanos', 'aveo', 'vaz', 'prius', 'lanos', 'vaz', 'octavia', 'passat', 'logan', 'tucson', 'niva', 'tavria', 'lanos', 'logan', 'octavia', 'aveo'];
  const k = Math.max(0, L.indexOf(model)); return k << 3;
}

// ---------------------------------------------------------------- the autopilot: a route along the roads
// The roads of the box between here and there become a graph (the OSM nodes they share are the junctions; one-way
// streets only one way), A* finds the way, and the car follows it on the right-hand side, slowing for the bends and
// for whoever is in front. No traffic lights: it only keeps its distance.
const CAR_OK = new Set(['pri', 'sec', 'ter', 'res', 'svc']);
export class RoadGraph {
  constructor() { this.X = []; this.Y = []; this.adj = []; this.ix = new Map(); }
  node(x, y) {
    const k = Math.round(x * 2) + ',' + Math.round(y * 2); // OSM nodes shared by two ways land on the same half-metre
    let i = this.ix.get(k); if (i != null) return i;
    i = this.X.length; this.X.push(x); this.Y.push(y); this.adj.push([]); this.ix.set(k, i); return i;
  }
  static async build(x0, y0, x1, y1, load) {
    const G = new RoadGraph(), seen = new Set();
    const tiles = tilesIn(x0, y0, x1, y1);
    if (load) await load(tiles);
    let n = 0; const segs = [], ends = [];
    for (const [i, j] of tiles) {
      const t = getTile(i, j); if (!t) continue;
      for (const r of t.roads) {
        if (!CAR_OK.has(r.cls) || seen.has(r)) continue; seen.add(r);
        const p = r.pts, one = !!(r.flags & 8);
        const cost = r.cls === 'svc' ? 1.6 : r.cls === 'res' ? 1.15 : 1;
        let prev = G.node(p[0], p[1]); ends.push([prev, n]);
        for (let k = 2; k < p.length; k += 2) {
          const cur = G.node(p[k], p[k + 1]), L = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]) * cost;
          if (cur !== prev) { G.adj[prev].push(cur, L, r.w); if (!one) G.adj[cur].push(prev, L, r.w); segs.push([prev, cur, r.w, one, cost, n]); }
          prev = cur;
        }
        ends.push([prev, n]);
        if (++n % 400 === 0) await new Promise(res => setTimeout(res, 0));
      }
    }
    // a drive that ends on the side of a street (the map keeps no shared node there): joined to the street at that point
    const sg = new Map(), sc = (x, y) => Math.floor(x / 20) * 100003 + Math.floor(y / 20);
    segs.forEach((q, k) => { const [a, b] = q, L = Math.hypot(G.X[b] - G.X[a], G.Y[b] - G.Y[a]), n = Math.max(1, Math.ceil(L / 8)), cs = new Set(); for (let t = 0; t <= n; t++) cs.add(sc(G.X[a] + (G.X[b] - G.X[a]) * t / n, G.Y[a] + (G.Y[b] - G.Y[a]) * t / n)); for (const c of cs) (sg.get(c) || sg.set(c, []).get(c)).push(k); });
    for (const [e, rid] of ends) {
      const x = G.X[e], y = G.Y[e], gx = Math.floor(x / 20), gy = Math.floor(y / 20); let best = null;
      for (let a = gx - 1; a <= gx + 1; a++) for (let b = gy - 1; b <= gy + 1; b++) for (const k of sg.get(a * 100003 + b) || []) {
        const [p, q, w, , , sr] = segs[k]; if (p === e || q === e || sr === rid) continue;
        const ax = G.X[p], ay = G.Y[p], dx = G.X[q] - ax, dy = G.Y[q] - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
        const d = Math.hypot(ax + dx * u - x, ay + dy * u - y);
        if (d < w / 2 + 6 && (!best || d < best.d)) best = { k, u, d };
      }
      if (!best) continue;
      const [p, q, , one, cost] = segs[best.k], px = G.X[p] + (G.X[q] - G.X[p]) * best.u, py = G.Y[p] + (G.Y[q] - G.Y[p]) * best.u;
      const m = G.node(px, py);
      const L = Math.hypot(G.X[q] - G.X[p], G.Y[q] - G.Y[p]) * cost;
      if (m !== p) { G.adj[p].push(m, L * best.u, 4); if (!one) G.adj[m].push(p, L * best.u, 4); }
      if (m !== q) { G.adj[m].push(q, L * (1 - best.u), 4); if (!one) G.adj[q].push(m, L * (1 - best.u), 4); }
      if (m !== e) { G.adj[e].push(m, best.d, 4); G.adj[m].push(e, best.d, 4); }
    }
    // a dead end that stops short of another way (the map simplified the joint away): joined across a gap of up to 18 m
    const eg = new Map(); for (const q of ends) { const c = sc(G.X[q[0]], G.Y[q[0]]); (eg.get(c) || eg.set(c, []).get(c)).push(q); }
    for (const [e, rid] of ends) {
      if (G.adj[e].length > 3) continue;
      let bj = -1, bd = 18; const gx = Math.floor(G.X[e] / 20), gy = Math.floor(G.Y[e] / 20), cand = [];
      for (let a = gx - 1; a <= gx + 1; a++) for (let b = gy - 1; b <= gy + 1; b++) for (const q of eg.get(a * 100003 + b) || []) cand.push(q);
      for (const [f, fr] of cand) { if (fr === rid || f === e) continue; const d = Math.hypot(G.X[f] - G.X[e], G.Y[f] - G.Y[e]); if (d < bd) { bd = d; bj = f; } }
      if (bj >= 0 && !G.adj[e].some((v, k) => k % 3 === 0 && v === bj)) { G.adj[e].push(bj, bd * 1.3, 4); G.adj[bj].push(e, bd * 1.3, 4); }
    }
    // the tile cut a way in two: ends within 1.5 m of each other are joined
    const grid = new Map(), cell = (x, y) => Math.floor(x / 3) * 100003 + Math.floor(y / 3);
    for (let i = 0; i < G.X.length; i++) { const c = cell(G.X[i], G.Y[i]); (grid.get(c) || grid.set(c, []).get(c)).push(i); }
    for (let i = 0; i < G.X.length; i++) {
      if (G.adj[i].length > 3) continue;
      const gx = Math.floor(G.X[i] / 3), gy = Math.floor(G.Y[i] / 3);
      for (let a = gx - 1; a <= gx + 1; a++) for (let b = gy - 1; b <= gy + 1; b++) for (const j of grid.get(a * 100003 + b) || []) {
        if (j <= i) continue; const d = Math.hypot(G.X[i] - G.X[j], G.Y[i] - G.Y[j]);
        if (d < 1.5) { G.adj[i].push(j, d, 4); G.adj[j].push(i, d, 4); }
      }
    }
    return G;
  }
  nearest(x, y, maxD = 60) {
    let best = -1, bd = maxD;
    for (let i = 0; i < this.X.length; i++) { const d = Math.hypot(this.X[i] - x, this.Y[i] - y); if (d < bd && this.adj[i].length) { bd = d; best = i; } }
    return best;
  }
  path(s, e) { // A*: node ids, or null
    const N = this.X.length, g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const h = i => Math.hypot(this.X[i] - this.X[e], this.Y[i] - this.Y[e]);
    const heap = [[h(s), s]]; g[s] = 0;
    const push = (f, i) => { heap.push([f, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    while (heap.length) {
      const [, u] = pop(); if (done[u]) continue; done[u] = 1;
      if (u === e) { const out = []; for (let v = e; v >= 0; v = from[v]) out.push(v); return out.reverse(); }
      const A = this.adj[u];
      for (let k = 0; k < A.length; k += 3) { const v = A[k], ng = g[u] + A[k + 1]; if (ng < g[v]) { g[v] = ng; from[v] = u; push(ng + h(v), v); } }
    }
    return null;
  }
  // the route as points on the right-hand side of the way: [{ x, y }]
  route(ids) {
    const P = [];
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k], a = ids[Math.max(0, k - 1)], b = ids[Math.min(ids.length - 1, k + 1)];
      let dx = this.X[b] - this.X[a], dy = this.Y[b] - this.Y[a]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      let w = 4; const A = this.adj[i]; for (let q = 0; q < A.length; q += 3) if (A[q] === b || A[q] === a) w = Math.max(w, A[q + 2]);
      const off = Math.min(1.8, w / 4); // keep right: the right of (dx, dy) on the map is (-dy, dx)
      P.push({ x: this.X[i] - dy * off, y: this.Y[i] + dx * off });
    }
    return P;
  }
}
// one autopilot step: -> { ang, want } for Car.step, or { done: true }
export function pilot(C, R, others) {
  const P = R.pts;
  // where along the route am I: the segment nearest the car (searching on from the last one), and the foot on it
  let bi = R.i, sd = Infinity, fu = 0;
  for (let k = Math.max(0, R.i - 1); k < Math.min(P.length - 1, R.i + 40); k++) {
    const ax = P[k].x, ay = P[k].y, dx = P[k + 1].x - ax, dy = P[k + 1].y - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((C.x - ax) * dx + (C.y - ay) * dy) / L2));
    const d = Math.hypot(ax + dx * u - C.x, ay + dy * u - C.y);
    if (d < sd - 0.01) { sd = d; bi = k; fu = u; }
  }
  R.i = bi;
  const segL = k => Math.hypot(P[k + 1].x - P[k].x, P[k + 1].y - P[k].y);
  let left = segL(bi) * (1 - fu); for (let k = bi + 1; k < P.length - 1; k++) left += segL(k);
  if (left < 6) return { done: true };
  // the point to steer at: a few metres ahead of the foot along the route
  const look = 3.5 + Math.abs(C.v) * 0.45;
  let tx = P[P.length - 1].x, ty = P[P.length - 1].y, acc = -segL(bi) * fu;
  for (let k = bi; k < P.length - 1; k++) {
    const sx = P[k + 1].x - P[k].x, sy = P[k + 1].y - P[k].y, L = Math.hypot(sx, sy);
    if (acc + L >= look) { const u = (look - acc) / L; tx = P[k].x + sx * u; ty = P[k].y + sy * u; break; }
    acc += L;
  }
  // how fast: the bend ahead, the end of the way, the car in front
  let want = C.lim;
  let s = -segL(bi) * fu; // metres from the car to each vertex ahead (the first one: what is left of this segment)
  for (let k = bi + 1; k < P.length - 1 && s < 60; k++) {
    const ax = P[k].x - P[k - 1].x, ay = P[k].y - P[k - 1].y, bx = P[k + 1].x - P[k].x, by = P[k + 1].y - P[k].y, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    s += la; if (la < 0.01 || lb < 0.01) continue;
    const turn = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb))));
    if (turn > 0.35) { const vb = Math.max(3.2, 12 - turn * 7); want = Math.min(want, Math.sqrt(vb * vb + 2 * 2.5 * Math.max(0, s - 3))); } // brake in time to take the bend at vb
  }
  want = Math.min(want, Math.max(2, Math.sqrt(2 * 2.5 * Math.max(0, left - 4))));
  // traffic lights on the way: the junctions the route passes in the next 60 m (looked up twice a second)
  const now = performance.now();
  if (!R.ctT || now - R.ctT > 500) {
    R.ctT = now; R.ct = [];
    const ahead = []; let a2 = -segL(bi) * fu; for (let k = bi + 1; k < P.length && a2 < 60; k++) { a2 += Math.hypot(P[k].x - P[k - 1].x, P[k].y - P[k - 1].y); ahead.push(P[k]); }
    for (const [i, j] of tilesIn(C.x - 60, C.y - 60, C.x + 60, C.y + 60)) { const t = getTile(i, j); if (!t) continue;
      for (const c of controllersOf(t)) if (!R.ct.includes(c) && ahead.some(q => Math.hypot(q.x - c.x, q.y - c.y) < c.mw + 6)) R.ct.push(c); }
  }
  const hd = Math.atan2(C.dy, C.dx);
  for (const c of R.ct) for (const p of c.poles) {
    if (Math.cos(p.ang - hd) < 0.75) continue; // a pole for my direction of travel
    const ex = p.x - C.x, ey = p.y - C.y, along = ex * C.dx + ey * C.dy, lat = Math.abs(ex * C.dy - ey * C.dx);
    if (along < 0.5 || along > 55 || lat > 9) continue;
    const l = carLight(c, p.ang); if (l === 'g') continue;
    if (l === 'y' && C.v * C.v / 7 > along - 1) continue; // amber and too close to stop: go on
    want = Math.min(want, Math.max(0, Math.sqrt(2 * 3 * Math.max(0, along - 1.5)) - 0.5));
  }
  for (const o of others || []) {
    const ex = o.x - C.x, ey = o.y - C.y, along = ex * C.dx + ey * C.dy, lat = Math.abs(ex * C.dy - ey * C.dx);
    if (along > 0 && along < 7 + Math.abs(C.v) * 1.2 && lat < (o.type ? 1.9 : 1.3)) want = Math.min(want, Math.max(0, (along - 5.5) * 1.2));
  }
  return { ang: Math.atan2(ty - C.y, tx - C.x), want, onRoute: sd < 2.5 };
}
