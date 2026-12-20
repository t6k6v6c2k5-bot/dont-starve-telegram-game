// Traffic: real signalised junctions and crossings from the map (OSM highway=traffic_signals,
// crossing=traffic_signals, zebras), working lights, cars that queue at the stop line on red,
// give way to people on a zebra, and pedestrians who cross on green.
import { getTile, hasTile, tileKey, onTileLoaded, tilesIn, pointAt, liftAt } from './data.js';

const K = 0.8;
export const CYCLE = 36; // seconds
const REG = []; // every controller built so far, across tiles
const CAR_CLS = new Set(['pri', 'sec', 'ter', 'res']);
// lanes: a two-way road has floor(w/2 / 3.2) lanes each way, a one-way floor(w / 3.2); k counts from the kerb side
export function lanesOf(r) { return Math.max(1, Math.floor((r.flags & 8 ? r.w : r.w / 2) / 3.2)); }
export function laneOffset(r, k) {
  const n = lanesOf(r), kk = Math.max(0, Math.min(n - 1, k | 0));
  if (r.flags & 8) return r.w / 2 - (kk + 0.5) * r.w / n;           // one-way: the kerb lane on the right
  return Math.max(1.2, r.w / 2 - (kk + 0.5) * (r.w / 2) / n);       // two-way: lanes right of the centre line
}
export const drivable = r => CAR_CLS.has(r.cls) && !(r.flags & 2) && !(r.flags & 16); // 16: private / driveway / parking aisle
const RANK = { pri: 4, sec: 3, ter: 2, res: 1 };
const isRing = r => (r.flags & 32) || (r.pts.length > 6 && Math.hypot(r.pts[0] - r.pts[r.pts.length - 2], r.pts[1] - r.pts[r.pts.length - 1]) < 0.5);
// Remember incomplete road lookups until the missing tile arrives, including cached nulls.
const pendingRoads = new Map();
function trafficTile(i, j, r) {
  const t = getTile(i, j);
  if (!t && hasTile(i, j)) {
    const k = tileKey(i, j);
    if (!pendingRoads.has(k)) pendingRoads.set(k, new Set());
    pendingRoads.get(k).add(r);
  }
  return t;
}
onTileLoaded(t => {
  const roads = pendingRoads.get(t.key);
  if (!roads) return;
  pendingRoads.delete(t.key);
  // Both junctions cache signal status from the road's stop lines.
  for (const r of roads) r._stops = r._j0 = r._j1 = undefined;
});
// the far end of a road piece is a junction when other drivable pieces meet there (OSM splits ways at junctions,
// or a side street ends on the main road's interior); pieces cut by the tile edge are not junctions
function junctionAt(r, end) {
  const key = end ? '_j1' : '_j0';
  if (r[key] !== undefined) return r[key];
  const n = r.pts.length, x = end ? r.pts[n - 2] : r.pts[0], y = end ? r.pts[n - 1] : r.pts[1];
  let deg = 0, onInterior = false, w = 0, ring = false;
  for (const [i, j] of tilesIn(x - 2, y - 2, x + 2, y + 2)) {
    const t = trafficTile(i, j, r); if (!t) continue;
    for (const o of t.roads) {
      if (o === r || !drivable(o)) continue;
      const m = o.pts.length, e0 = Math.hypot(o.pts[0] - x, o.pts[1] - y) < 1.2, e1 = Math.hypot(o.pts[m - 2] - x, o.pts[m - 1] - y) < 1.2;
      if (e0 || e1) { if (o.cls !== r.cls || o.name !== r.name || true) { deg++; w = Math.max(w, o.w); if (isRing(o)) ring = true; } continue; }
      const q = project(o.pts, x, y);
      if (q.dist < Math.max(1.5, o.w / 2)) { onInterior = true; w = Math.max(w, o.w); if (isRing(o)) ring = true; }
    }
  }
  // two pieces end to end (a way split, a tile seam) is a plain continuation unless a third joins
  const j = onInterior || deg >= 2 ? { x, y, w, ring } : null;
  return (r[key] = j);
}
const clock = () => Date.now() / 1000; // shared by every viewer: the same light is red for everyone

// nearest point of a polyline
export function project(p, x, y) {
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
// is (x, y) on a carriageway (within m metres of the kerb)? Used to keep poles, lamps and people off the lanes.
const FOOTWAYS = new Set(['foot', 'path', 'ped', 'steps', 'cycle', 'track']);
export function onCarriageway(x, y, m = 0.3, svc = false) { // svc: service roads and drives count too
  for (const [i, j] of tilesIn(x - 1, y - 1, x + 1, y + 1)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) {
      if ((svc ? FOOTWAYS.has(r.cls) : !CAR_CLS.has(r.cls)) || r.flags & 2) continue;
      const q = project(r.pts, x, y);
      if (q.dist < r.w / 2 + m) return true;
    }
  }
  return false;
}
// near the end of a road piece (a junction): people and lamps keep clear
export function nearRoadEnd(x, y, m) {
  for (const [i, j] of tilesIn(x - 1, y - 1, x + 1, y + 1)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) {
      if (!CAR_CLS.has(r.cls) || r.flags & 2) continue;
      const n = r.pts.length;
      for (const [ex, ey] of [[r.pts[0], r.pts[1]], [r.pts[n - 2], r.pts[n - 1]]]) if (Math.hypot(ex - x, ey - y) < m + r.w / 2) return true;
    }
  }
  return false;
}
const hash = (a, b) => { let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

function nearestRoad(t, x, y, maxD, filter) {
  let best = null;
  for (const r of t.roads) {
    if (filter && !filter(r)) continue;
    const q = project(r.pts, x, y);
    if (q.dist < maxD && (!best || q.dist - r.w * 0.1 < best.q.dist - best.r.w * 0.1)) best = { r, q };
  }
  return best;
}

// ---------------------------------------------------------------- controllers
// One controller per junction (signals clustered within 40 m) or per signalised mid-block crossing.
export function controllersOf(t) {
  if (t._ctrl) return t._ctrl;
  const sig = t.pts.filter(p => (p.kind === 'signal' || p.kind === 'crossing_sig') && !REG.some(c => Math.hypot(c.x - p.x, c.y - p.y) < 55 && (c.members.add(p), true)));
  const used = new Set(), out = [];
  for (const p of sig) {
    if (used.has(p)) continue;
    const grp = sig.filter(q => !used.has(q) && Math.hypot(q.x - p.x, q.y - p.y) < 55);
    grp.forEach(q => used.add(q));
    const nodes = grp.filter(q => q.kind === 'signal');
    const src = nodes.length ? nodes : grp;
    const x = src.reduce((a, q) => a + q.x, 0) / src.length, y = src.reduce((a, q) => a + q.y, 0) / src.length;
    // roads through it: the widest one sets the main axis
    const roads = [];
    for (const r of t.roads) { if (!CAR_CLS.has(r.cls)) continue; const q = project(r.pts, x, y); if (q.dist < r.w / 2 + 9) roads.push({ r, q }); }
    if (!roads.length) continue;
    roads.sort((a, b) => b.r.w - a.r.w);
    const ax = Math.atan2(roads[0].q.dy, roads[0].q.dx);
    const cross = roads.filter(o => Math.abs(Math.sin(Math.atan2(o.q.dy, o.q.dx) - ax)) > 0.5);
    const junction = nodes.length > 0 && cross.length > 0;
    const hw = junction ? Math.max(...cross.map(o => o.r.w)) / 2 : 0;
    const c = { x, y, axis: ax, junction, hw, mw: roads[0].r.w / 2, off: hash(Math.floor(x / 300), Math.floor(y / 300)) % CYCLE, crossings: grp.filter(q => q.kind === 'crossing_sig'), poles: [] };
    // poles on the right kerb of every approach, just before the junction / crossing
    for (const { r, q } of roads) {
      for (const sg of [1, -1]) {
        const hx = q.dx * sg, hy = q.dy * sg, ang = Math.atan2(hy, hx);
        const back = junction ? (Math.abs(Math.sin(ang - ax)) > 0.5 ? r.w / 2 : hw) + 2.5 : 3;
        const dd = q.d - sg * back;
        if (dd < 0 || dd > r.len) continue;
        const o = pointAt(r.pts, dd), kerb = r.w / 2 + 0.8; // from this road's own centreline, not the junction centre
        const px = o.x - hy * kerb, py = o.y + hx * kerb;
        if (onCarriageway(px, py, 0.2) || c.poles.some(p => Math.hypot(p.x - px, p.y - py) < 4)) continue; // a dual carriageway: no pole in the other roadway
        c.poles.push({ x: px, y: py, ang, ctrl: c, ped: !junction ? false : true });
      }
    }
    c.members = new Set(grp); REG.push(c);
    out.push(c);
  }
  // a junction split between tiles is one controller: share it with this tile
  for (const c of REG) if (!out.includes(c) && [...c.members].some(m => t.pts.includes(m))) out.push(c);
  // signs: pedestrian crossing signs (5.35.1 / 5.35.2) on both sides of every crossing that is not part of a junction
  t._signs = [];
  for (const p of t.pts) {
    if (p.kind !== 'crossing' && p.kind !== 'crossing_sig') continue;
    if (out.some(c => c.junction && Math.hypot(c.x - p.x, c.y - p.y) < (p.kind === 'crossing_sig' ? 45 : 35))) continue; // at a signalled junction the lights rule, no zebra signs
    const nr = nearestRoad(t, p.x, p.y, 8);
    if (!nr || nr.r.cls === 'foot' || nr.r.cls === 'path') continue;
    const { dx, dy } = nr.q, kerb = nr.r.w / 2 + 0.6;
    t._signs.push({ x: p.x - dx * 1.6 - dy * kerb, y: p.y - dy * 1.6 + dx * kerb, kind: 'ped_r' });
    t._signs.push({ x: p.x + dx * 1.6 + dy * kerb, y: p.y + dy * 1.6 - dx * kerb, kind: 'ped_l' });
  }
  for (const p of t.pts) { // give way / stop signs mapped in OSM, on the kerb of the minor road
    if (p.kind !== 'sign_give' && p.kind !== 'sign_stop') continue;
    const nr = nearestRoad(t, p.x, p.y, 8), a = p.n / 256 * Math.PI, dx = Math.cos(a), dy = Math.sin(a), kerb = (nr ? nr.r.w / 2 : 3) + 0.6, sd = (p.n & 1) ? 1 : -1;
    t._signs.push({ x: p.x - dy * kerb * sd, y: p.y + dx * kerb * sd, kind: p.kind === 'sign_give' ? 'give' : 'stop' });
  }
  // a sign stands on the kerb, never in a lane: push it out of any carriageway, or drop it
  t._signs = t._signs.filter(sg => !onCarriageway(sg.x, sg.y, 0.2));
  return (t._ctrl = out);
}
export function signsOf(t) { controllersOf(t); return t._signs; }

// light for traffic heading `ang` at controller c: 'g' | 'y' | 'r'
export function carLight(c, ang, now = clock()) {
  const k = (now + c.off) % CYCLE;
  if (!c.junction) return k < 20 ? 'g' : k < 23 ? 'y' : 'r';
  const main = Math.abs(Math.cos(ang - c.axis)) > 0.707;
  if (main) return k < 14 ? 'g' : k < 17 ? 'y' : 'r';
  return k < 18 ? 'r' : k < 32 ? 'g' : k < 35 ? 'y' : 'r';
}
// pedestrians crossing a road whose direction is `roadAng`: 'g' | 'f' (flashing) | 'r'
export function pedLight(c, roadAng, now = clock()) {
  const k = (now + c.off) % CYCLE;
  if (!c.junction) return k >= 24 && k < 33 ? 'g' : k >= 33 && k < 35 ? 'f' : 'r';
  const main = Math.abs(Math.cos(roadAng - c.axis)) > 0.707;
  const [g0, g1] = main ? [18, 29] : [0, 11];
  return k >= g0 && k < g1 ? 'g' : k >= g1 && k < g1 + 2 ? 'f' : 'r';
}

// ---------------------------------------------------------------- stop lines along a road piece
function stopsOf(r) {
  if (r._stops) return r._stops;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < r.pts.length; i += 2) { x0 = Math.min(x0, r.pts[i]); x1 = Math.max(x1, r.pts[i]); y0 = Math.min(y0, r.pts[i + 1]); y1 = Math.max(y1, r.pts[i + 1]); }
  const st = [];
  for (const [i, j] of tilesIn(x0 - 30, y0 - 30, x1 + 30, y1 + 30)) {
    const t = trafficTile(i, j, r); if (!t) continue;
    for (const c of controllersOf(t)) {
      const q = project(r.pts, c.x, c.y);
      if (q.dist > r.w / 2 + 9 || st.some(s => s.ctrl && Math.abs(s.d - q.d) < 5)) continue;
      const along = Math.abs(Math.cos(Math.atan2(q.dy, q.dx) - c.axis)) > 0.707;
      // the stop line is before the far road: the cross road's half width for the main road, the main road's for a side road
      st.push({ d: q.d, ctrl: c, gap: c.junction ? (along ? c.hw : c.mw || r.w / 2) + 3.2 : 5.2 });
      // every crossing of the controller gets its own stop line: turning cars and late walkers are let across (ПДР 16.6, 16.7)
      for (const m of [...c.members].filter(m => m.kind === 'crossing' || m.kind === 'crossing_sig')) {
        const qm = project(r.pts, m.x, m.y);
        if (qm.dist < r.w / 2 + 1 && !st.some(s => s.xing === m)) st.push({ d: qm.d, ctrl: c, xing: m, gap: 5.2 });
      }
    }
    for (const p of t.pts) if (p.kind === 'crossing') {
      const q = project(r.pts, p.x, p.y);
      if (q.dist < r.w / 2 + 1 && !st.some(s => Math.abs(s.d - q.d) < 4)) st.push({ d: q.d, zebra: p, gap: 5.2 }); // the car's front 3 m before the stripes
    }
  }
  return (r._stops = st);
}

// ---------------------------------------------------------------- cars
// car following by the Intelligent Driver Model, city settings: b comfortable braking, s0 jam gap, T time headway;
// winter: no braking harder than B_MAX unless something is about to be hit
const IDM_B = 2.0, IDM_S0 = 2.0, IDM_T = 1.2, B_MAX = 4, B_EMERG = 8, CROSS = 2.6;
const BUS_LEN = 11;
const lenOf = c => c.type === 'bus' || c.type === 'trolley' ? BUS_LEN : c.type === 'truck' ? 8 : 4.6;
// the junction registry: which cars are on a curve through which junction. Junctions are keyed by a 6 m cell of their
// centre (every road meeting there has its own J object); it is rebuilt each frame, so cars that left or were removed drop out
const jkey = J => Math.round(J.x / 6) + ',' + Math.round(J.y / 6);
function near(map, jk) {
  const [i, j] = jk.split(',').map(Number), out = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = map.get((i + a) + ',' + (j + b)); if (l) out.push(...l); }
  return out;
}
const addTo = (map, jk, c) => { const l = map.get(jk); if (l) l.push(c); else map.set(jk, [c]); };
// do two curves through a junction come within CROSS of each other (from t0 on along the second one)?
// cars going opposite ways in neighbouring lanes pass closer than that: they only count when really overlapping
function crosses(sa, sb, t0 = 0) {
  for (let i = 0; i < sa.length; i++) for (let k = Math.max(0, Math.floor(t0 * 8)); k < sb.length; k++) {
    const p = sa[i], q = sb[k], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (d < (p[2] * q[2] + p[3] * q[3] < -0.9 ? 1.8 : CROSS)) return true;
  }
  return false;
}
let SEQ = 0;
export function stepCars(life, dt, inV) {
  const now = clock();
  const cars = life.cars;
  const occ = new Map(); // junction cell -> cars on their curve through it
  for (const c of cars) if (c.bz && c.bz.jk) addTo(occ, c.bz.jk, c);
  const waitPrev = life._jwait || new Map(), waitNext = new Map(); life._jwait = waitNext; // cars waiting at a junction mouth
  for (const c of cars) { c.jw0 = c.jwait || 0; if (c.v === undefined) c.v = c.sp; }
  const cv = life.convoy && life.convoy.solid; // the New Year rally's column (kr/convoy.js) is in everyone's way too
  const solid = (life.solid && life.solid.length) || cv ? cars.concat(life.solid || [], cv || []) : cars; // waiting times as of the frame start: the priority order between two waiting cars must not flip mid-frame
  for (const c of cars) {
    const hx = c.dx ?? 1, hy = c.dy ?? 0, ang = Math.atan2(hy, hx);
    let v0 = c.sp, halt = !!c.hold;
    const myLen = lenOf(c), nose = Math.max(0, myLen / 2 - 2.3); // stop lines are for the front bumper
    const acc0 = c.type === 'bus' || c.type === 'trolley' || c.type === 'truck' ? 0.8 : 1.2;
    // The free-road term is common to all obstacles. Keep only the strongest IDM penalty.
    let penalty = 0, emerg = false, room = Infinity;
    const obstacle = (s, dv) => {
      if (!(s < 1e8)) return;
      const gap = Math.max(0.1, s);
      const target = IDM_S0 + Math.max(0, c.v * IDM_T + c.v * dv / (2 * Math.sqrt(acc0 * IDM_B)));
      penalty = Math.max(penalty, (target / gap) ** 2);
      if (s < 1.2 || (dv > 0 && dv * dv / (2 * gap) > B_MAX)) emerg = true;
    };
    const standAt = g => obstacle(g + IDM_S0 - 0.4, c.v);
    c.cvWait = false;
    if (life.convoy) { // the rally: the police hold the way across its path; in its lane ahead of it, move over or turn off
      const g = life.convoy.gate(c);
      if (g < 0 && c.pin) { /* a bus a player rides never vanishes: it keeps going ahead of the column */ }
      else if (g === -2) { c.fade = (c.fade ?? 1) - dt / 0.35; if (c.fade <= 0) { c.gone = true; continue; } }
      else if (g === -1) { if (lanesOf(c.r) >= 2 && !c.bz && (c.laneK | 0) !== 0) { c.laneK = 0; c.laneT = laneOffset(c.r, 0); } else if (lanesOf(c.r) >= 2 && !c.bz) { /* already moving over */ } else { c.fade = (c.fade ?? 1) - dt / 1.2; if (c.fade <= 0) { c.gone = true; continue; } } }
      else if (g != null) { standAt(g); c.cvWait = true; }
    }
    c.latV = 0;
    if (c.laneT !== undefined) { const dl = (c.laneT - c.lane) * Math.min(1, dt * 1.2); c.lane += dl; c.latV = dl / Math.max(dt, 1e-3); } // pulling over to the kerb / back out
    if (c.stopBehind) { // the patrol pulls in 7 m behind the car it stopped, never past it
      const o = c.stopBehind, gap = (o.x - c.x) * hx + (o.y - c.y) * hy - 7;
      v0 = Math.min(v0, 6); standAt(gap);
    }
    if (!c.ignoreLights) for (const s of stopsOf(c.r)) {
      const ahead = (s.d - c.d) * c.dirn, stopAt = ahead - s.gap - nose;
      if (ahead < 0 || stopAt < -0.6 || stopAt > 70) continue;
      let stop = false;
      if (s.xing) stop = life.crossers.some(w => w.cr === s.xing && w.state === 'cross') || (() => { const l = carLight(s.ctrl, ang, now); return l === 'r' || (l === 'y' && c.v * c.v / 7 < stopAt); })();
      else if (s.ctrl) { const l = carLight(s.ctrl, ang, now); stop = l === 'r' || (l === 'y' && c.v * c.v / 7 < stopAt); } // amber: stop if it can (3.5 m/s²)
      else if (s.zebra) stop = life.crossers.some(w => w.cr === s.zebra && w.state === 'cross');
      if (stop) standAt(stopAt);
    }
    // buses and trolleybuses call at their stops: the front at the pole, doors open 10-25 s
    if ((c.type === 'bus' || c.type === 'trolley') && !c.ignoreLights) {
      if (c.dwell > 0) { c.dwell -= dt; halt = true; }
      else {
        const st = nextBusStop(c.r, c.d, c.dirn, c.served);
        if (st) {
          const ahead = (st.d - c.d) * c.dirn - myLen / 2;
          if (ahead < 0.6 && c.v < 0.4) { c.dwell = c.dwell0 = 12 + Math.random() * 12; c.served = st; halt = true; }
          else if (ahead <= 45) standAt(Math.max(0, ahead));
        }
      }
    }
    // the garbage truck pulls up level with the bins of a yard: the crew rolls them out and tips them (life.js finds the bins)
    if (c.type === 'truck') {
      if (c.dwell > 0) { c.dwell -= dt; halt = true; if (c.dwell <= 0) c.gbin = null; }
      else if (c.binD != null) {
        const ahead = (c.binD - c.d) * c.dirn;
        if (ahead < -3) c.binD = null;
        else if (ahead < 0.6 && c.v < 0.4) { c.dwell = c.dwell0 = 16; c.binD = null; halt = true; }
        else standAt(Math.max(0, ahead));
      }
    }
    for (const o of solid) { // players' own cars (kr/drive.js) are in the way like any other
      if (o === c) continue;
      const ex = o.x - c.x, ey = o.y - c.y;
      if (ex * ex + ey * ey > 1600) continue;
      const along = ex * hx + ey * hy, lat = Math.abs(ex * hy - ey * hx), hd = o.dx * hx + o.dy * hy;
      const oLen = lenOf(o), gap = along - (myLen + oLen) / 2;
      if (along > 0 && along < 40 && lat < 1.7 && hd > 0.5) {
        obstacle(gap, c.v - (o.v ?? 0) * hd);
        room = Math.min(room, Math.max(0, gap)); // even emergency braking can overshoot in a long frame
      }
      else if (along > 0 && along < (myLen + oLen) / 2 + 3.5 + c.v * 0.6 && lat < 2.4 && !(c.bz && o.jblk && gap > 0.5) && !(-(ex * o.dx + ey * o.dy) > 0 && Math.abs(ex * o.dy - ey * o.dx) < 2.4 && (c.seed | 0) < (o.seed | 0))) obstacle(gap + 0.8, c.v - (o.v ?? 0) * hd); // anything across the bonnet: never drive through it (a car on its curve does not stop for one waiting at the mouth)
    }
    // on the curve: keep the distance to a car that entered the junction earlier and stands on the rest of my path
    if (c.bz && c.bz.jk) {
      const b = c.bz;
      for (const o of near(occ, b.jk)) {
        if (o === c || !o.bz || o.bz.seq > b.seq) continue;
        for (let k = Math.ceil(b.t * 8); k < b.s.length; k++) {
          const q = b.s[k];
          if (Math.hypot(q[0] - o.x, q[1] - o.y) > CROSS || q[2] * o.dx + q[3] * o.dy < -0.9) continue;
          obstacle((k / 8 - b.t) * b.len - (myLen + lenOf(o)) / 2, c.v - o.v * (o.dx * hx + o.dy * hy));
          break;
        }
      }
    }
    // junction ahead: give way (main road over side road, a car from the right when equal, the ring over cars entering it)
    const toEnd = c.dirn > 0 ? c.r.len - c.d : c.d;
    const J = toEnd < 45 && !c.ignoreLights ? junctionAt(c.r, c.dirn > 0) : null;
    const endD = c.dirn > 0 ? c.r.len : 0;
    const signalled = J ? J._sig ?? (J._sig = stopsOf(c.r).some(s => s.ctrl && Math.abs(s.d - endD) < 35)) : false; // lights rule there, not priority
    const giveWayAt = J ? toEnd - (J.w / 2 + 2.2) - nose : 0;
    if (J && !isRing(c.r)) {
      c.wait = c.wait || 0;
      if (giveWayAt > -0.5) {
        const mine = RANK[c.r.cls] || 1;
        let yieldTo = false;
        for (const o of cars) {
          if (o === c || o.r === c.r) continue;
          const jx = J.x - o.x, jy = J.y - o.y, dj = jx * o.dx + jy * o.dy, lj = Math.abs(jx * o.dy - jy * o.dx), dist = Math.hypot(jx, jy);
          if (dist < J.w / 2 + 1 && o.v > 0.3 && (o.dx * hx + o.dy * hy) < 0.8 && c.wait < 20) { yieldTo = true; break; } // someone is in the junction now
          if (dj < 0 || dj > 40 || lj > J.w / 2 + 3 || o.v < 0.5) continue;                       // not heading through it
          if (Math.abs(o.dx * hx + o.dy * hy) > 0.85 && (o.dx * hx + o.dy * hy) > 0) continue;     // going my way
          const theirs = isRing(o.r) ? 9 : RANK[o.r.cls] || 1;
          const fromRight = (o.x - J.x) * -hy + (o.y - J.y) * hx > 0;
          const prio = signalled ? false : J.ring ? theirs === 9 : theirs > mine || (theirs === mine && fromRight && c.wait < 7);
          if (prio && dj / Math.max(o.v, 1) < 5 && (J.ring ? c.wait < 30 || dj < 12 : c.wait < 14)) { yieldTo = true; break; } // never force onto a ring into a near gap
        }
        if (yieldTo) { standAt(giveWayAt); if (c.v < 0.5) c.wait += dt; } else c.wait = 0;
      }
    }
    // junction reservation (no lights there): the turn is chosen in advance; the car enters only when its curve
    // crosses no curve of a car already in the junction, and no car that has waited longer at another mouth wants a crossing one
    let blocked = false;
    // Road and direction identify the approach even after a tile refresh.
    if (c.bz || !J || isRing(c.r) || (c.jplan && (c.jplan.r0 !== c.r || c.jplan.dirn0 !== c.dirn))) c.jplan = null;
    if (J && !c.bz && !isRing(c.r) && !signalled) {
      const toEntry = toEnd - Math.max(3, J.w / 2 + 1);
      if (toEntry < Math.max(8, c.v * 2.5)) {
        if (!c.jplan) c.jplan = planTurn(c, J);
        const pl = c.jplan;
        if (pl) {
          const pr = c.jwait || 0;
          blocked = near(occ, pl.jk).some(o => o !== c && o.bz && !(o.r === pl.after.r && o.dirn === pl.after.dirn) && crosses(pl.bz.s, o.bz.s, o.bz.t - 0.15))
            || near(waitPrev, pl.jk).some(o => o !== c && o.jplan && o.jblk && !o.gone && (o.jw0 > c.jw0 || (o.jw0 === c.jw0 && (o.seed | 0) < (c.seed | 0))) && crosses(pl.bz.s, o.jplan.bz.s));
          if (blocked && pr > 25) blocked = false; // last resort: it has waited long enough, it goes
          if (blocked) {
            standAt(Math.max(giveWayAt, toEntry - nose - 0.5));
            if (c.v < 0.5) c.jwait = pr + dt;
            if (toEntry < 10) addTo(waitNext, pl.jk, c);
          }
        }
      }
    }
    c.jblk = blocked;
    // slow for the corner when it comes, follow the curve through the junction
    for (const bd of bumpsOf(c.r)) { const ahead = (bd - c.d) * c.dirn; if (ahead > -2 && ahead < 14) v0 = Math.min(v0, 2.2 + Math.max(0, ahead - 3) * 0.5); } // over the speed bump at a crawl
    if (c.bz) v0 = Math.min(v0, c.bz.vmax);
    else if (J && !isRing(c.r)) v0 = Math.min(v0, 6.5 + toEnd * 0.3);
    c.stuck = c.v < 0.3 && !c.hold && !c.cvWait && !(c.dwell > 0) && !(c.stopBehind && c.stopBehind.hold) ? (c.stuck || 0) + dt : 0;
    if (c.stuck > 45 && !inV(c.x, c.y, 5) && !c.pin) { c.gone = true; continue; } // a jam nobody sees clears itself
    if (c.stuck > 30 && c.pin) c.jwait = Math.max(c.jwait || 0, 30); // a vehicle a player rides (kr/transit.js) never vanishes: it pushes through
    else if (c.stuck > 30) { c.fade = (c.fade ?? 1) - dt / 1.5; if (c.fade <= 0) { c.gone = true; continue; } } // a deadlock on screen: the car turns off into a yard
    // IDM toward the nearest of: the car ahead, a stop line, a bus stop, the junction mouth (winter: gentle starts, no hard stops on snow)
    let acc;
    if (halt) acc = -Math.min(B_MAX, c.v / Math.max(dt, 1e-3));
    else {
      const ratio = c.v / Math.max(0.1, v0);
      acc = acc0 * (1 - ratio * ratio * ratio * ratio - penalty);
      acc = Math.max(emerg ? -B_EMERG : -B_MAX, Math.min(acc0, acc));
    }
    c.v = Math.max(0, c.v + acc * dt);
    let travel = c.v * dt;
    if (travel > room) { travel = room; c.v = room / dt; }
    if (c.bz) {
      const b = c.bz; b.t += travel / b.len;
      if (b.t < 1) { const [x, y, tx, ty] = bez(b, b.t), L = Math.hypot(tx, ty) || 1; c.x = x; c.y = y; c.dx = tx / L; c.dy = ty / L; c.z = 0; continue; }
      const l = occ.get(b.jk); if (l) l.splice(l.indexOf(c) >>> 0, l.includes(c) ? 1 : 0); // out of the junction: off the registry
      travel = (b.t - 1) * b.len;
      c.bz = null;
    } else if (J && !c.ignoreLights && toEnd < Math.max(3, J.w / 2 + 1) && !isRing(c.r)) {
      if (blocked) { travel = Math.min(travel, Math.max(0, toEnd - 0.3)); if (dt > 0) c.v = travel / dt; } // wait at the mouth, never past the road end
      else if (c.jplan ? commitTurn(c, c.jplan) : startTurn(c, J)) { addTo(occ, c.bz.jk, c); continue; }
    }
    const d0 = c.d;
    c.d += c.dirn * travel;
    if (isRing(c.r)) { // on the roundabout: leave by a chosen exit after some way round
      c.ringRun = (c.ringRun || 0) + Math.abs(c.d - d0);
      if (c.ringGoal === undefined) c.ringGoal = 12 + Math.random() * Math.max(10, c.r.len * 0.75);
      if (c.ringRun > c.ringGoal && takeExit(c)) { c.ringRun = 0; c.ringGoal = undefined; c.wait = 0; continue; }
    } else c.ringRun = 0;
    if (c.d < 0 || c.d > c.r.len) { if (!continueOnto(c)) { c.gone = true; continue; } }
    const p = pointAt(c.r.pts, Math.max(0, Math.min(c.r.len, c.d)));
    const off = c.lane * c.dirn;
    c.dx = p.dx * c.dirn; c.dy = p.dy * c.dirn;
    if (c.latV) { // drifting across lanes (to a stop, to the kerb, a lane change): the body turns into the move, never crabs sideways
      const a = Math.max(-0.45, Math.min(0.45, Math.atan2(c.latV, Math.max(c.v, 1.5)))), ca = Math.cos(a), sa = Math.sin(a);
      const tx = c.dx, ty = c.dy; c.dx = tx * ca - ty * sa; c.dy = ty * ca + tx * sa;
    }
    c.x = p.x - p.dy * off; c.y = p.y + p.dx * off;
    c.z = liftAt(c.r, c.d);
  }
  for (const c of cars) if (!c.gone) carPhysics(c, dt);
  life.cars = cars.filter(c => !c.gone && (c.pin || inV(c.x, c.y, 150))); // pinned: ridden or called to a stop by kr/transit.js
}
// ---- body physics, for the picture only (the lane logic never sees it):
// the body turns with a steering limit (no snapping at the bends of a street polyline), and sits on springs:
// it squats under acceleration, dives under braking, leans out of a turn, bounces over speed bumps.
// c.sbx/c.sby: the body pushed off its wheels on the ground (m), c.sbz: lifted (m); drawVeh draws the body there.
// per kind: [spring rate (rad/s), damping ratio, body travel per m/s² (m)]; heavier and taller sway slower and further
const PHYS = { car: [10, 0.32, 0.045], police: [10, 0.32, 0.045], bus: [6.5, 0.28, 0.06], trolley: [5.5, 0.26, 0.07], truck: [7, 0.3, 0.05], tram: [6, 0.4, 0.025], belaz: [3.8, 0.3, 0.06], train: [5, 0.45, 0.015] };
// o.steer === false: the caller turns the body itself (the player's car, a rail vehicle, the rally on its path): springs only.
// o.kind / o.len override the type and the length (c.len is used when set)
export function carPhysics(c, dt, o) {
  if (!(dt > 0)) return;
  const elapsed = dt;
  dt = Math.min(dt, 0.05);
  const [w, zeta, gain] = PHYS[o && o.kind || c.type] || PHYS.car, L = o && o.len || c.len || lenOf(c);
  // heading: turn toward the lane's direction no faster than the wheels allow (bicycle model, ~32° lock)
  // the front axle rides the lane a half wheelbase ahead of the centre; the rear axle is towed behind it, a wheelbase back
  // (a tractrix): the body points from the rear axle to the front one, so it swings round only as fast as it rolls,
  // the tail cuts inside a bend like a real car's, and a standing car never turns on the spot
  const wb = L * 0.6, fx = c.x + c.dx * wb / 2, fy = c.y + c.dy * wb / 2;
  if (o && o.steer === false) { c.hdx = c.dx; c.hdy = c.dy; }
  else if (c.hdx === undefined || c.rax === undefined) { c.hdx = c.dx; c.hdy = c.dy; c.rax = fx - c.dx * wb; c.ray = fy - c.dy * wb; c.yaw = 0; }
  else {
    let ex = fx - c.rax, ey = fy - c.ray, e = Math.hypot(ex, ey);
    if (e < wb * 0.4 || e > wb * 1.8 || ex * c.dx + ey * c.dy < e * 0.35) { ex = c.dx * wb; ey = c.dy * wb; e = wb; } // a jump, a new road far off or a U-turn: set it down straight
    c.rax = fx - ex / e * wb; c.ray = fy - ey / e * wb;
    const have = Math.atan2(c.hdy, c.hdx), a = Math.atan2(ey, ex); let da = a - have; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI;
    c.hdx = ex / e; c.hdy = ey / e; c.yaw = da / elapsed;
  }
  c.dx = c.hdx; c.dy = c.hdy; // drawn turned this way
  // acceleration of the wheels on the ground (world m/s²), from the change of velocity; jumps between roads are ignored
  const vx = (c.v || 0) * c.hdx, vy = (c.v || 0) * c.hdy;
  let ax = 0, ay = 0;
  if (c.pvx !== undefined) { ax = (vx - c.pvx) / elapsed; ay = (vy - c.pvy) / elapsed; const m = Math.hypot(ax, ay); if (m > 9) { ax *= 9 / m; ay *= 9 / m; } }
  c.pvx = vx; c.pvy = vy;
  // the body lags behind the wheels: a damped spring pulled by -a (inertia), per axis; and a vertical spring
  c.sbx = c.sbx || 0; c.sby = c.sby || 0; c.sbz = c.sbz || 0; c.svx = c.svx || 0; c.svy = c.svy || 0; c.svz = c.svz || 0;
  const tx = -ax * gain, ty = -ay * gain;
  c.svx += (w * w * (tx - c.sbx) - 2 * zeta * w * c.svx) * dt; c.sbx += c.svx * dt;
  c.svy += (w * w * (ty - c.sby) - 2 * zeta * w * c.svy) * dt; c.sby += c.svy * dt;
  // over a speed bump: a kick up as the axles cross it; a little road roughness at speed
  if (c.r && !c.bz && c.v > 0.4) for (const bd of bumpsOf(c.r)) { const u = (bd - c.d) * c.dirn; if (Math.abs(u) < c.v * dt * 1.5 + 0.05 || Math.abs(u + L * 0.6) < c.v * dt * 1.5 + 0.05) c.svz += 0.5 + c.v * 0.18; }
  if (c.v > 6 && Math.random() < dt * 2) c.svz += (Math.random() - 0.5) * 0.08;
  c.svz += (w * w * (0 - c.sbz) - 2 * 0.22 * w * c.svz) * dt; c.sbz += c.svz * dt;
  const lim = 0.28; c.sbx = Math.max(-lim, Math.min(lim, c.sbx)); c.sby = Math.max(-lim, Math.min(lim, c.sby)); c.sbz = Math.max(-0.12, Math.min(0.25, c.sbz));
}
// a cubic curve from the car's lane to the lane of the next street, tangent to both
function bez(b, t) {
  const u = 1 - t, a = u * u * u, bb = 3 * u * u * t, cc = 3 * u * t * t, d = t * t * t;
  const x = a * b.p[0] + bb * b.p[2] + cc * b.p[4] + d * b.p[6], y = a * b.p[1] + bb * b.p[3] + cc * b.p[5] + d * b.p[7];
  const tx = 3 * u * u * (b.p[2] - b.p[0]) + 6 * u * t * (b.p[4] - b.p[2]) + 3 * t * t * (b.p[6] - b.p[4]);
  const ty = 3 * u * u * (b.p[3] - b.p[1]) + 6 * u * t * (b.p[5] - b.p[3]) + 3 * t * t * (b.p[7] - b.p[5]);
  return [x, y, tx, ty];
}
// the curve from (x0,y0) heading (dx0,dy0) onto the planned street; s: 9 samples [x, y, tangent x, tangent y]
function buildBz(x0, y0, dx0, dy0, af) {
  const p = pointAt(af.r.pts, af.d), off = af.lane * af.dirn, dx1 = p.dx * af.dirn, dy1 = p.dy * af.dirn;
  const x1 = p.x - p.dy * off, y1 = p.y + p.dx * off, D = Math.hypot(x1 - x0, y1 - y0);
  if (D < 0.5) return null;
  const k = D * 0.45, cos = dx0 * dx1 + dy0 * dy1;
  const b = { p: [x0, y0, x0 + dx0 * k, y0 + dy0 * k, x1 - dx1 * k, y1 - dy1 * k, x1, y1], t: 0, len: 0, vmax: cos > 0.9 ? 99 : cos > 0.3 ? 7 : 5, s: [] };
  let px = x0, py = y0;
  for (let i = 0; i <= 8; i++) {
    const [qx, qy, tx, ty] = bez(b, i / 8), L = Math.hypot(tx, ty) || 1;
    b.s.push([qx, qy, tx / L, ty / L]);
    if (i) b.len += Math.hypot(qx - px, qy - py); px = qx; py = qy;
  }
  return b;
}
// choose the next street at junction J (without moving the car) and the curve the car would take from the mouth
function planTurn(c, J) {
  const keep = { r: c.r, d: c.d, dirn: c.dirn, lane: c.lane, laneK: c.laneK, laneT: c.laneT, sp: c.sp, served: c.served };
  const clear = Math.max(3, J.w / 2 + 1);
  c.d = c.dirn > 0 ? c.r.len + 0.01 : -0.01; // pick the next street as if at the end
  let after = null;
  if (continueOnto(c)) after = { r: c.r, d: Math.max(0, Math.min(c.r.len, c.d + c.dirn * clear)), dirn: c.dirn, lane: c.lane, laneK: c.laneK, laneT: c.laneT, sp: c.sp };
  Object.assign(c, keep);
  if (!after) return null;
  const ed = Math.max(0, Math.min(c.r.len, c.dirn > 0 ? c.r.len - clear : clear)), p = pointAt(c.r.pts, ed), off = c.lane * c.dirn;
  const bz = buildBz(p.x - p.dy * off, p.y + p.dx * off, p.dx * c.dirn, p.dy * c.dirn, after);
  return bz ? { jk: jkey(J), r0: c.r, dirn0: c.dirn, after, bz } : null;
}
// onto the planned curve from where the car is now
function commitTurn(c, pl) {
  const b = buildBz(c.x, c.y, c.dx, c.dy, pl.after);
  c.jplan = null;
  if (!b) return false;
  const a = pl.after;
  c.r = a.r; c.d = a.d; c.dirn = a.dirn; c.lane = a.lane; c.laneK = a.laneK; if (c.laneT !== undefined) c.laneT = a.laneT; c.sp = a.sp; c.served = null;
  b.jk = pl.jk; b.seq = ++SEQ; c.bz = b; c.jwait = 0;
  return true;
}
function startTurn(c, J) {
  const pl = planTurn(c, J);
  return pl ? commitTurn(c, pl) : false;
}
// roads that leave a roundabout from where the car is now (their end touches the ring)
function takeExit(c) {
  const p = pointAt(c.r.pts, Math.max(0, Math.min(c.r.len, c.d)));
  for (const [i, j] of tilesIn(p.x - 8, p.y - 8, p.x + 8, p.y + 8)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) {
      if (r === c.r || isRing(r) || !drivable(r)) continue;
      if (c.type === 'trolley' && !(r.flags & 4)) continue;
      const n = r.pts.length;
      for (const [ex, ey, dn] of [[r.pts[0], r.pts[1], 1], [r.pts[n - 2], r.pts[n - 1], -1]]) {
        if (Math.hypot(ex - p.x, ey - p.y) > 3.5) continue;
        if ((r.flags & 8) && dn < 0) continue; // a one-way that runs into the ring is an entry
        if (r.len < 12) continue;
        c.r = r; c.d = dn > 0 ? 0.5 : r.len - 0.5; c.dirn = dn;
        c.lane = laneOffset(r, 0); c.laneK = 0; if (c.laneT !== undefined && !c.pull) c.laneT = c.lane;
        roadSpeed(c); return true;
      }
    }
  }
  return false;
}
export const kerbLaneOnly = c => c.type === 'bus' || c.type === 'trolley' || c.type === 'truck';
// a speed for the street: avenues ~50 km/h, yards ~20; each driver keeps a personal factor; police and chases keep theirs
const CLS_V = { pri: 13, sec: 12, ter: 10, res: 6, svc: 4.5, liv: 4 };
function roadSpeed(c) {
  if (c.type === 'police' || c.flee || c.pull) return;
  if (c.vk === undefined) c.vk = 0.85 + ((c.seed >>> 3) % 100) / 330;
  c.sp = (isRing(c.r) ? 7 : CLS_V[c.r.cls] || 8) * c.vk * (c.type === 'bus' || c.type === 'trolley' || c.type === 'truck' ? 0.85 : 1);
}
// bus and tram stops along a road piece, with the side of the road they stand on
export function busStopsOf(r) {
  if (r._bs) return r._bs;
  const out = [], n = r.pts.length;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n; i += 2) { x0 = Math.min(x0, r.pts[i]); x1 = Math.max(x1, r.pts[i]); y0 = Math.min(y0, r.pts[i + 1]); y1 = Math.max(y1, r.pts[i + 1]); }
  for (const [i, j] of tilesIn(x0 - 12, y0 - 12, x1 + 12, y1 + 12)) {
    if (!hasTile(i, j)) continue;
    const t = getTile(i, j); if (!t) return []; // not all loaded yet: ask again later
    for (const p of t.pts) {
      if (p.kind !== 'bus_stop' && p.kind !== 'tram_stop') continue;
      const q = project(r.pts, p.x, p.y);
      if (q.dist > r.w / 2 + 6 || q.d < 6 || q.d > r.len - 6) continue;
      const a = pointAt(r.pts, q.d), side = (p.x - a.x) * -a.dy + (p.y - a.y) * a.dx;
      out.push({ d: q.d, side });
    }
  }
  return (r._bs = out);
}
// is vehicle c standing with open doors at stop S?
export function dwellingAt(c, S) {
  if (!(c.dwell > 0) || !c.served || !c.r) return false;
  if (S.road === c.r && S.side !== Math.sign(c.served.side)) return false;
  const p = pointAt(c.r.pts, c.served.d), off = (c.r.w / 2 + 1.6) * Math.sign(c.served.side);
  // its doors on its own kerb, by the pole or by another pole of the same stop (OSM often maps two, 20 m apart and on
  // different pieces of the street): along the kerb within 28 m, never across the road
  const dx = S.px - (p.x - p.dy * off), dy = S.py - (p.y + p.dx * off);
  return Math.abs(dx * p.dx + dy * p.dy) < 28 && Math.abs(-dx * p.dy + dy * p.dx) < 6;
}
// Both the driver and the arrival forecast use the same front bumper and duplicate-pole rule.
export function nextBusStop(r, d, dirn, served) {
  let best = null;
  for (const st of busStopsOf(r)) {
    if (Math.sign(st.side) !== dirn || (served && Math.abs(st.d - served.d) < 20)) continue;
    if ((st.d - d) * dirn - BUS_LEN / 2 < -2) continue;
    if (!best || (st.d - best.d) * dirn < 0) best = st;
  }
  return best;
}
// at the end of a road piece carry on along the next one (straight on, or turning)
export function continueOnto(c) {
  const rp = c.r.pts, n = rp.length, closed = n > 6 && Math.hypot(rp[0] - rp[n - 2], rp[1] - rp[n - 1]) < 0.5;
  if (closed) { c.d = ((c.d % c.r.len) + c.r.len) % c.r.len; return true; } // a ring (roundabout): keep going round
  const e = pointAt(rp, c.dirn > 0 ? c.r.len : 0), ex = e.x + c.dx * 2, ey = e.y + c.dy * 2, opts = []; // from the centreline: wide roads have lanes far from it
  for (const [i, j] of tilesIn(ex - 6, ey - 6, ex + 6, ey + 6)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) {
      if (r === c.r || !drivable(r)) continue;
      if (c.type === 'trolley' && !(r.flags & 4) && !(c.tl && c.tl.L && !c.tl.lost)) continue; // a trolleybus stays under its wires (one on a mapped line follows the line)
      const q = project(r.pts, ex, ey); if (q.dist > 4) continue;
      const dot = q.dx * c.dx + q.dy * c.dy, dirn = dot >= 0 ? 1 : -1;
      if (Math.abs(dot) < 0.25) { // a turn: only from the very end of the street
        for (const dn of [1, -1]) { if (r.flags & 8 && dn < 0) continue; const left = dn > 0 ? r.len - q.d : q.d; if (left > 15) opts.push({ r, d: q.d, dirn: dn, w: 0.5 }); }
        continue;
      }
      if (r.flags & 8 && dirn < 0) continue; // no entry against a one-way street
      const left = dirn > 0 ? r.len - q.d : q.d;
      if (left > 6) opts.push({ r, d: q.d, dirn, w: Math.abs(dot) * 3 + (r.cls === c.r.cls ? 1 : 0) });
    }
  }
  if (!opts.length) return false;
  let sum = opts.reduce((a, o) => a + o.w, 0), k = Math.random() * sum, o = opts[0];
  for (const q of opts) { k -= q.w; if (k <= 0) { o = q; break; } }
  if (c.pick) o = c.pick(c, opts) || o; // a bus on its line turns where the line goes (kr/transit.js)
  c.r = o.r; c.d = o.d; c.dirn = o.dirn; c.laneK = kerbLaneOnly(c) ? 0 : Math.min(c.laneK || 0, lanesOf(o.r) - 1); c.lane = laneOffset(o.r, c.laneK); if (c.laneT !== undefined && !c.pull) c.laneT = c.lane;
  roadSpeed(c); c.served = null;
  return true;
}

// ---------------------------------------------------------------- pedestrians at crossings
export function stepCrossers(life, dt, v, z) {
  if (!life.crossers) life.crossers = [];
  const tilesV = z >= 2.5 ? tilesIn(v.x0 - 10, v.y0 - 10, v.x1 + 10, v.y1 + 10).map(([i, j]) => getTile(i, j)).filter(Boolean) : [];
  const now = clock(), R = Math.random;
  if (z >= 2.5) for (const t of tilesV) for (const p of t.pts) {
    if (p.kind !== 'crossing' && p.kind !== 'crossing_sig') continue;
    if (p.x < v.x0 - 10 || p.x > v.x1 + 10 || p.y < v.y0 - 10 || p.y > v.y1 + 10) continue;
    p._cd = (p._cd ?? R() * 6) - dt;
    if (p._cd > 0) continue;
    p._cd = 5 + R() * 14;
    if (life.crossers.filter(w => w.cr === p).length >= 4) continue;
    const nr = nearestRoad(t, p.x, p.y, 8); if (!nr) continue;
    const ctrl = controllersOf(t).find(c => Math.hypot(c.x - p.x, c.y - p.y) < (p.kind === 'crossing_sig' ? 45 : 35)) || null; // a plain crossing at a signalled junction goes with its lights
    const { dx, dy } = nr.q, side = R() < 0.5 ? 1 : -1, half = nr.r.w / 2 + 1.0, u = (R() - 0.5) * 1.6;
    const sx = p.x + dx * u - dy * half * side, sy = p.y + dy * u + dx * half * side;
    life.crossers.push({ cr: p, ctrl, road: nr.r, roadAng: Math.atan2(dy, dx), x: sx - dy * 4 * side, y: sy + dx * 4 * side, tx: sx, ty: sy, ex: p.x + dx * u + dy * half * side, ey: p.y + dy * u - dx * half * side,
      state: 'approach', sp: 1.1 + R() * 0.5, seed: (R() * 4e9) >>> 0, kind: 'walk', slip: 0, dx: -dy * side, dy: dx * side, wait: 0 });
  }
  for (const w of life.crossers) {
    if (w.state === 'approach' || w.state === 'cross') {
      const gx = w.state === 'approach' ? w.tx : w.ex, gy = w.state === 'approach' ? w.ty : w.ey, ddx = gx - w.x, ddy = gy - w.y, L = Math.hypot(ddx, ddy);
      if (L < 0.15) { w.state = w.state === 'approach' ? 'wait' : 'done'; continue; }
      const st = Math.min(L, w.sp * (w.state === 'cross' && w.ctrl && pedLight(w.ctrl, w.roadAng, now) !== 'g' ? 1.6 : 1) * dt);
      w.x += ddx / L * st; w.y += ddy / L * st; w.dx = ddx / L; w.dy = ddy / L;
    } else if (w.state === 'wait') {
      w.wait += dt;
      let go;
      if (w.ctrl) go = pedLight(w.ctrl, w.roadAng, now) === 'g';
      else go = !life.cars.some(c => { const ex = w.cr.x - c.x, ey = w.cr.y - c.y, d = Math.hypot(ex, ey); if (d < 18 && c.stuck > 6) c.zgo = now + 8; return d < 22 && (ex * c.dx + ey * c.dy) > 2 && (c.v > 1 || (d < 18 && c.zgo > now)); }); // a car that has waited at the zebra a while gets its turn (8 s to pull away)
      if (go && life.convoy && life.convoy.near(w.cr.x, w.cr.y)) go = false; // the police keep people on the pavement while the rally goes by
      if (go) { w.state = 'cross'; w.dx = (w.ex - w.x); w.dy = (w.ey - w.y); }
    } else if (w.state === 'done') { // join the people on the pavement on the other side
      const q = project(w.road.pts, w.x, w.y), p0 = pointAt(w.road.pts, q.d);
      const sd = ((w.x - p0.x) * -p0.dy + (w.y - p0.y) * p0.dx) >= 0 ? 1 : -1;
      life.walkers.push({ r: w.road, side: sd * (w.road.w / 2 + (w.road.cls === 'res' ? 1.3 : 2.4)), d: q.d, dirn: Math.random() < 0.5 ? 1 : -1, sp: w.sp, seed: w.seed, x: w.x, y: w.y, kind: 'walk', slip: 0, slipT: 20 + Math.random() * 40, fall: 1 });
      w.state = 'gone';
    }
  }
  life.crossers = life.crossers.filter(w => w.state !== 'gone' && w.x > v.x0 - 60 && w.x < v.x1 + 60 && w.y > v.y0 - 60 && w.y < v.y1 + 60);
}

// ---------------------------------------------------------------- drawing
const LAMP = { r: '#ff3b2f', y: '#ffc21a', g: '#36e070' };
export function drawSignalPole(ctx, p, night, now = clock()) {
  const { x, y } = p, H = 3.6;
  ctx.fillStyle = 'rgba(40,50,70,.18)'; ctx.beginPath(); ctx.ellipse(x + 0.5, y - 0.1, 0.9, 0.3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5f666d'; ctx.fillRect(x - 0.07, y - H * K, 0.14, H * K);
  // head turned toward the oncoming cars: three lamps, one lit
  const l = carLight(p.ctrl, p.ang, now), hx = x - 0.24, hy = y - H * K - 0.1;
  ctx.fillStyle = '#20252a'; ctx.fillRect(hx, hy, 0.48, 1.25);
  ctx.fillStyle = '#f2f6f9'; ctx.fillRect(hx - 0.02, hy - 0.08, 0.52, 0.1); // snow on the visor
  ['r', 'y', 'g'].forEach((k, i) => {
    const on = l === k, cy = hy + 0.22 + i * 0.4;
    ctx.fillStyle = on ? LAMP[k] : '#3a3f44'; ctx.beginPath(); ctx.arc(x, cy, 0.14, 0, 7); ctx.fill();
    if (on) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = LAMP[k] + (night > 0.3 ? '66' : '33'); ctx.beginPath(); ctx.arc(x, cy, night > 0.3 ? 0.9 : 0.4, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  });
  if (p.ped || !p.ctrl.junction) { // the little man for pedestrians, lower on the same pole
    const pl = pedLight(p.ctrl, p.ang, now), blink = pl === 'f' && (now * 2 % 1) < 0.5;
    const py = y - 2.2 * K;
    ctx.fillStyle = '#20252a'; ctx.fillRect(x + 0.08, py, 0.36, 0.7);
    ctx.fillStyle = pl === 'r' ? LAMP.r : '#3a3f44'; ctx.fillRect(x + 0.16, py + 0.07, 0.2, 0.22);
    ctx.fillStyle = (pl === 'g' || (pl === 'f' && !blink)) ? LAMP.g : '#3a3f44'; ctx.fillRect(x + 0.16, py + 0.4, 0.2, 0.22);
  }
}
// signs are drawn about 1.8x life size so they read on a phone screen; the pole is a bit taller to carry them
const SIGN_SC = 1.8, SIGN_POLE = 3.2;
export function drawSign(ctx, s) {
  const { x, y } = s;
  ctx.fillStyle = '#6f767d'; ctx.fillRect(x - 0.07, y - SIGN_POLE * K, 0.14, SIGN_POLE * K);
  ctx.fillStyle = 'rgba(40,55,80,.22)'; ctx.beginPath(); ctx.ellipse(x + 0.1, y, 0.35, 0.14, 0, 0, 7); ctx.fill();
  const top = y - SIGN_POLE * K, H = 2.6;
  ctx.save(); ctx.translate(x, top); ctx.scale(SIGN_SC, SIGN_SC); ctx.translate(-x, -(y - H * K) - 0.15);
  drawSignPlate(ctx, s, H);
  ctx.restore();
}
function drawSignPlate(ctx, s, H) {
  const { x, y } = s;
  if (s.kind === 'give') { // 2.1 inverted triangle, red border
    const cy = y - H * K - 0.2;
    ctx.fillStyle = '#d42a2a'; ctx.beginPath(); ctx.moveTo(x - 0.42, cy - 0.3); ctx.lineTo(x + 0.42, cy - 0.3); ctx.lineTo(x, cy + 0.42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - 0.27, cy - 0.21); ctx.lineTo(x + 0.27, cy - 0.21); ctx.lineTo(x, cy + 0.24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2f6f9'; ctx.fillRect(x - 0.42, cy - 0.36, 0.84, 0.07); return;
  }
  if (s.kind === 'stop') { // 2.2 red octagon
    const cy = y - H * K - 0.1; ctx.fillStyle = '#d42a2a'; ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; ctx.lineTo(x + Math.cos(a) * 0.4, cy + Math.sin(a) * 0.4); }
    ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x - 0.25, cy - 0.04, 0.5, 0.08); return;
  }
  const sx = x - 0.32, sy = y - H * K - 0.55;
  ctx.fillStyle = '#f4f6f8'; ctx.fillRect(sx - 0.04, sy - 0.04, 0.72, 0.72);
  ctx.fillStyle = '#1f5fbf'; ctx.fillRect(sx, sy, 0.64, 0.64);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(sx + 0.32, sy + 0.06); ctx.lineTo(sx + 0.6, sy + 0.58); ctx.lineTo(sx + 0.04, sy + 0.58); ctx.closePath(); ctx.fill();
  const m = s.kind === 'ped_r' ? 1 : -1, cx = sx + 0.32; // the walking man on the zebra (5.35.1), mirrored on the far side
  ctx.fillStyle = '#111'; ctx.fillRect(sx + 0.12, sy + 0.52, 0.40, 0.035); // the zebra under his feet
  for (let i = 0; i < 4; i++) ctx.fillRect(sx + 0.14 + i * 0.1, sy + 0.475, 0.05, 0.035);
  ctx.beginPath(); ctx.arc(cx + 0.03 * m, sy + 0.2, 0.04, 0, 7); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 0.045; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(cx + 0.02 * m, sy + 0.26); ctx.lineTo(cx - 0.01 * m, sy + 0.36);       // body
  ctx.moveTo(cx - 0.01 * m, sy + 0.36); ctx.lineTo(cx + 0.06 * m, sy + 0.46);       // front leg
  ctx.moveTo(cx - 0.01 * m, sy + 0.36); ctx.lineTo(cx - 0.08 * m, sy + 0.45);       // back leg
  ctx.moveTo(cx + 0.015 * m, sy + 0.28); ctx.lineTo(cx + 0.08 * m, sy + 0.34);      // arms
  ctx.moveTo(cx + 0.015 * m, sy + 0.28); ctx.lineTo(cx - 0.06 * m, sy + 0.33);
  ctx.stroke(); ctx.lineCap = 'butt';
  ctx.fillStyle = '#f2f6f9'; ctx.fillRect(sx - 0.04, sy - 0.1, 0.72, 0.07); // snow cap
}

// ---------------------------------------------------------------- Patrol Police
// patrol with blue lights; a traffic stop (pull over, the officer walks to the driver's window and talks);
// a chase with red-blue lights behind a speeding car.
export function stepPolice(life, dt, v, z, inV) {
  if (!life.officers) { life.officers = []; life.nextCop = 4; }
  const R = Math.random;
  life.nextCop -= dt;
  const cops = life.cars.filter(c => c.type === 'police');
  if (life.nextCop <= 0 && z >= 1.5) {
    life.nextCop = 18 + R() * 25;
    const roll = R(), cand = life.cars.filter(c => c.type === 'car' && !c.hold && !c.pull && !c.flee && inV(c.x, c.y, -20) && (c.r.cls === 'pri' || c.r.cls === 'sec' || c.r.cls === 'ter'));
    if (cops.length < 3) {
      if (roll < 0.35 && cand.length) {          // traffic stop: a patrol car comes up behind a car and signals it to pull over
        const x = cand[R() * cand.length | 0], cop = spawnBehind(life, x, 24, 'stop', inV);
        if (cop) { cop.lights = 'blue'; cop.target = x; }
      } else if (roll < 0.55 && cand.length) {   // chase
        const x = cand[R() * cand.length | 0];
        const cop = spawnBehind(life, x, 30, 'chase', inV);
        if (cop) { x.flee = true; x.sp = 17; x.ignoreLights = true; cop.lights = 'redblue'; cop.sp = 18; cop.ignoreLights = true; cop.target = x; }
      } else {                                     // plain patrol with the blue lights on
        const r = cand.length ? cand[R() * cand.length | 0] : null;
        if (r) { const cop = spawnBehind(life, r, 45, 'patrol', inV); if (cop) { cop.lights = R() < 0.5 ? 'blue' : undefined; cop.sp = 8; } }
      }
    }
  }
  for (const cop of cops) {
    const x = cop.target && life.cars.includes(cop.target) ? cop.target : null;
    if (cop.mode === 'stop' && x) {
      const gap = Math.hypot(x.x - cop.x, x.y - cop.y);
      if (cop.phase === undefined && gap < 16 && safeToPull(x)) { cop.phase = 'pull'; x.pull = true; x.laneT = x.r.w / 2 - 1.1; cop.laneT = x.laneT; x.ignoreLights = cop.ignoreLights = true; x.sp = 6; cop.stopBehind = x; }
      if (cop.phase === 'pull' && Math.abs(x.lane - x.laneT) < 0.35) x.hold = true;
      if (cop.phase === 'pull' && x.hold && cop.v < 0.2) { // stopped: the officer gets out
        cop.phase = 'talk'; cop.hold = true;
        const side = -1; // the driver sits on the left
        const door = Gp(cop, 0.6, side * 1.3), win = Gp(x, 0.4, side * 1.4);
        life.officers.push({ x: door[0], y: door[1], to: win, back: door, state: 'go', t: 0, cop, walking: true });
      }
    }
    if (cop.mode === 'stop' && cop.phase === undefined) { cop.chaseT = (cop.chaseT || 0) + dt; if (cop.chaseT > 20) cop.target = null; } // lost it: give up
    if (cop.mode === 'stop' && !(cop.target && life.cars.includes(cop.target)) && cop.phase !== 'talk') { cop.mode = 'patrol'; cop.lights = undefined; cop.stopBehind = null; }
  }
  for (const o of life.officers) {
    o.t += dt;
    if (o.state === 'go' || o.state === 'return') {
      const [tx, ty] = o.state === 'go' ? o.to : o.back, dx = tx - o.x, dy = ty - o.y, L = Math.hypot(dx, dy);
      if (L < 0.1) { if (o.state === 'go') { o.state = 'talk'; o.talking = true; o.walking = false; o.t = 0; } else { o.state = 'done'; } }
      else { const st = Math.min(L, 1.3 * dt); o.x += dx / L * st; o.y += dy / L * st; }
    } else if (o.state === 'talk' && o.t > (o.dur ??= 10 + R() * 10)) { o.state = 'return'; o.talking = false; o.walking = true; }
    if (o.state === 'done' || !inV(o.x, o.y, 80)) { // drive on: the driver first, then the patrol
      const cop = o.cop, x = cop.target;
      if (x) { x.hold = false; x.pull = false; x.laneT = Math.max(1.2, x.r.w / 4); x.ignoreLights = false; x.sp = 9 + R() * 4; }
      cop.hold = false; cop.stopBehind = null; cop.phase = 'gone'; cop.mode = 'patrol'; cop.lights = undefined; cop.ignoreLights = false; cop.laneT = Math.max(1.2, cop.r.w / 4); cop.sp = 9;
      o.state = 'gone';
    }
  }
  life.officers = life.officers.filter(o => o.state !== 'gone');
}
const Gp = (c, a, b) => [c.x + c.dx * a - c.dy * b, c.y + c.dy * a + c.dx * b];
function safeToPull(x) { // never on a ring, a one-way, in a junction or at a stop line
  if (isRing(x.r) || x.r.flags & 8) return false;
  if (x.d < 40 || x.r.len - x.d < 40) return false;
  return !stopsOf(x.r).some(s => (s.ctrl || s.zebra || s.xing) && Math.abs(s.d - x.d) < 30);
}
function spawnBehind(life, x, back, mode, inV) {
  const d = x.d - x.dirn * back;
  if (d < 0 || d > x.r.len) return null;
  const p = pointAt(x.r.pts, d), off = x.lane * x.dirn;
  const sx = p.x - p.dy * off, sy = p.y + p.dx * off;
  if (inV && inV(sx, sy, 8)) return null; // it drives in, it does not appear
  if (life.cars.some(o => Math.hypot(o.x - sx, o.y - sy) < 8)) return null;
  const cop = { r: x.r, d, dirn: x.dirn, sp: Math.max(10, x.sp + 2), v: x.v || 8, type: 'police', seed: 3, col: '#f4f6f8', lane: x.lane, laneT: x.lane, mode,
    x: p.x - p.dy * off, y: p.y + p.dx * off, dx: p.dx * x.dirn, dy: p.dy * x.dirn };
  life.cars.push(cop);
  return cop;
}

// speed bumps (лежачие полицейские): OSM has almost none here, so by rule — the yard and housing-estate streets
// get them every 70–110 m away from the junctions, the drives in the yards one in the middle; deterministic per road
export function bumpsOf(r) {
  if (r._bumps) return r._bumps;
  const out = [];
  if ((r.cls === 'res' || r.cls === 'svc') && !(r.flags & 3)) {
    let h = 0; for (let i = 0; i < Math.min(r.pts.length, 6); i++) h = (Math.imul(h ^ Math.round(r.pts[i] * 10), 2654435761) >>> 0);
    const rr = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
    if (r.cls === 'svc' ? r.len > 45 && rr() < 0.45 : r.len > 70 && rr() < 0.7) {
      if (r.cls === 'svc') out.push(r.len / 2);
      else for (let d = 16 + rr() * 30; d < r.len - 16; d += 70 + rr() * 40) out.push(d);
    }
  }
  return (r._bumps = out);
}
