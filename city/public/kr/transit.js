// Mini KR public transport for a player who rides it: real lines, route numbers, the next stop, arrivals.
// The lines are the city's OSM route relations (tools/transit_extract.py -> <map>/transit.json): the trolleybus
// network and the bus/minibus lines mapped there, each a polyline with its named stops. A trolleybus or bus of the
// traffic sim (kr/traffic.js) that drives along such a line takes it on: at every junction it turns where the line
// goes (c.pick, a hook in continueOnto) and keeps its number. Buses where no line is mapped become marshrutkas with
// a number of their street (deterministic: the same street, the same number) that keep to the main road.
// The vehicles still run on the sim's own rules (lights, give way, IDM, body physics) and call at every stop pole.
import { getTile, hasTile, requestTile, tilesIn, pointAt, MAP_BASE } from './data.js';
import { dwellingAt, nextBusStop, continueOnto, laneOffset, project, drivable } from './traffic.js';

const KIND = { trolley: ['троллейбус', '🚎'], bus: ['автобус', '🚌'], mini: ['маршрутка', '🚐'] };
const GC = 50; // grid cell (m) of the line index
const hashS = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const shortSt = s => String(s || '').replace(/^вулиця\s/i, 'вул. ').replace(/^проспект\s/i, 'пр. ').replace(/\sпроспект$/i, ' пр.').replace(/^провулок\s/i, 'пров. ').replace(/^бульвар\s/i, 'бул. ').replace(/^площа\s/i, 'пл. ').replace(/^майдан\s/i, 'м. ').replace(/^мікрорайон\s/i, 'мкр ');
const cleanName = s => String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/[^\p{L}\p{N} .,'’«»"\-№]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 34);

function nearestRoad(x, y, R, test) {
  let best = null, bq = null;
  for (const [i, j] of tilesIn(x - R, y - R, x + R, y + R)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) { if (!test(r)) continue; const q = project(r.pts, x, y), d = q.dist - r.w / 2; if (q.dist < r.w / 2 + R && (!bq || d < bq.dd)) { best = r; bq = { ...q, dd: d }; } }
  }
  return best ? { r: best, q: bq } : null;
}
export function roadNameNear(x, y) { const n = nearestRoad(x, y, 30, r => !!r.name && drivable(r)); return n ? n.r.name : ''; }

export class Transit {
  constructor() {
    this.lines = []; this.grid = new Map(); this.stopNames = []; this.ready = false; this.t = 0;
    this.load();
  }
  async load() {
    try {
      const d = await fetch(MAP_BASE + 'transit.json').then(r => r.ok ? r.json() : { lines: [] });
      for (const l of d.lines || []) {
        const n = l.pts.length / 2, X = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n);
        let x = 0, y = 0;
        for (let i = 0; i < n; i++) { x += l.pts[2 * i]; y += l.pts[2 * i + 1]; X[i] = x / 2; Y[i] = y / 2; if (i) S[i] = S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]); }
        const L = { id: l.id, t: l.t, ref: l.ref || '?', to: cleanName(l.to || (l.stops[l.stops.length - 1] || [])[1]), X, Y, S, n, stops: [] };
        for (const [s, nm] of l.stops) { const k = this.idxAt(L, s), k1 = Math.min(n - 1, k + 1), u = S[k1] > S[k] ? Math.max(0, Math.min(1, (s - S[k]) / (S[k1] - S[k]))) : 0, sx = X[k] + (X[k1] - X[k]) * u, sy = Y[k] + (Y[k1] - Y[k]) * u; L.stops.push({ s, i: k, x: sx, y: sy, name: cleanName(nm) }); if (nm) this.stopNames.push({ x: sx, y: sy, name: cleanName(nm) }); } // the stop lies between two points of the line
        const li = this.lines.length; this.lines.push(L);
        for (let i = 0; i < n; i += 4) { const k = Math.floor(X[i] / GC) * 65536 + Math.floor(Y[i] / GC), a = this.grid.get(k); if (a) a.push(li, i); else this.grid.set(k, [li, i]); }
      }
    } catch (e) { console.warn('transit', e); }
    this.ready = true;
  }
  idxAt(L, s) { let lo = 0, hi = L.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L.S[m] <= s) lo = m; else hi = m; } return lo; }
  // nearest point of line L to (x, y) between point indices i0..i1 -> { i, d, s, tx, ty }
  projL(L, x, y, i0 = 0, i1 = L.n - 1) {
    i0 = Math.max(1, i0 | 0); i1 = Math.min(L.n - 1, i1 | 0);
    let bd = 1e18, bi = i0, bs = 0, tx = 1, ty = 0;
    for (let i = i0; i <= i1; i++) {
      const ax = L.X[i - 1], ay = L.Y[i - 1], ex = L.X[i] - ax, ey = L.Y[i] - ay, L2 = ex * ex + ey * ey || 1e-9;
      const k = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / L2)), px = ax + ex * k - x, py = ay + ey * k - y, d = px * px + py * py;
      if (d < bd) { bd = d; bi = i; bs = L.S[i - 1] + k * Math.sqrt(L2); const l = Math.sqrt(L2); tx = ex / l; ty = ey / l; }
    }
    return { i: bi, d: Math.sqrt(bd), s: bs, tx, ty };
  }
  // lines passing within R of (x, y): [{ L, i, d, s, tx, ty }] (each line once, its nearest pass)
  linesNear(x, y, R = 30) {
    const out = new Map(), r = Math.ceil(R / GC);
    const gx = Math.floor(x / GC), gy = Math.floor(y / GC);
    for (let a = gx - r; a <= gx + r; a++) for (let b = gy - r; b <= gy + r; b++) {
      const l = this.grid.get(a * 65536 + b); if (!l) continue;
      for (let k = 0; k < l.length; k += 2) {
        const L = this.lines[l[k]], q = this.projL(L, x, y, l[k + 1] - 4, l[k + 1] + 5);
        if (q.d > R) continue;
        const o = out.get(L); if (!o || q.d < o.d) out.set(L, { L, ...q });
      }
    }
    return [...out.values()];
  }
  stopName(x, y, L) {
    let best = null, bd = 70;
    if (L) for (const s of L.stops) { const d = Math.hypot(s.x - x, s.y - y); if (s.name && d < bd) { bd = d; best = s.name; } }
    if (!best) for (const s of this.stopNames) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s.name; } }
    if (best) return best;
    const rn = roadNameNear(x, y); return rn ? shortSt(rn) : 'остановка';
  }

  // ------------------------------------------------------------ a vehicle takes on a line
  label(c) {
    const tl = this.lineOf(c); if (!tl) return null;
    const k = KIND[tl.t] || KIND.bus;
    return { kind: k[0], icon: k[1], ref: tl.ref, to: tl.L ? tl.L.to : '', t: tl.t, text: k[0] + (tl.ref ? ' №' + tl.ref : '') };
  }
  lineOf(c) {
    if (c.tl) return c.tl;
    if (c.type !== 'bus' && c.type !== 'trolley') return null;
    if (!this.ready) return null;
    const want = c.type === 'trolley' ? ['trolley'] : ['bus', 'mini'];
    let best = null;
    for (const o of this.linesNear(c.x, c.y, 14)) { if (!want.includes(o.L.t) || o.tx * c.dx + o.ty * c.dy < 0.8) continue; if (!best || o.d < best.d) best = o; }
    if (best) c.tl = { L: best.L, i: best.i, t: best.L.t, ref: best.L.ref, lostT: 0 };
    else { // no mapped line here: a marshrutka of this street (a trolleybus off the mapped lines goes to the depot)
      const rn = (c.r && c.r.name) || roadNameNear(c.x, c.y) || 'x';
      c.tl = c.type === 'trolley' ? { t: 'trolley', ref: '', depot: true } : { t: 'mini', ref: String(201 + hashS(rn) % 79), syn: true };
    }
    c.pick = pickFor;
    return c.tl;
  }
  // each frame: keep the progress of line vehicles; pinned ones keep their tiles loaded
  step(life, dt) {
    if (!this.ready) return;
    this.t += dt;
    for (const c of life.cars) {
      if (c.type !== 'bus' && c.type !== 'trolley') continue;
      const tl = this.lineOf(c); if (!tl || !tl.L) continue;
      const q = this.projL(tl.L, c.x, c.y, tl.i - 15, tl.i + 120);
      if (q.d < 25) { if (q.i >= tl.i - 3) tl.i = q.i; tl.lostT = 0; tl.lost = false; }
      else if ((tl.lostT += dt) > 5 && !tl.lost) { // off its line (a detour, a missed turn): find it again near here, or drive on as a street marshrutka
        const o = this.linesNear(c.x, c.y, 20).find(o => o.L === tl.L && o.tx * c.dx + o.ty * c.dy > 0.7);
        if (o) { tl.i = o.i; tl.lostT = 0; } else tl.lost = true;
      }
    }
    if ((this.tk = (this.tk || 0) - dt) <= 0) { // tiles ahead of pinned vehicles (the one you ride leaves the screen's tiles)
      this.tk = 1;
      for (const c of life.cars) if (c.pin) for (const [i, j] of tilesIn(c.x - 260, c.y - 260, c.x + 260, c.y + 260)) if (!getTile(i, j)) requestTile(i, j);
    }
  }
  // the next stops of a vehicle along its way: [{ st, r, x, y, dist, name }] (a ghost runs ahead through the junctions
  // exactly as the vehicle will: the same pick, the same stop poles)
  nextStops(c, n = 2, maxD = 3000) {
    const tl = this.lineOf(c);
    const g = { r: c.r, d: c.d, dirn: c.dirn, type: c.type, seed: c.seed, vk: c.vk, laneK: 0, lane: c.lane, dx: c.dx, dy: c.dy, tl: tl ? { ...tl } : null, pick: c.pick };
    const out = [];
    let acc = 0, served = c.served;
    for (let k = 0; k < 30 && acc < maxD && out.length < n; k++) {
      if (!g.r || g.r.pts.length > 6 && Math.hypot(g.r.pts[0] - g.r.pts[g.r.pts.length - 2], g.r.pts[1] - g.r.pts[g.r.pts.length - 1]) < 0.5) break; // a roundabout: the ghost stops guessing
      let d = g.d;
      while (out.length < n) {
        const s = nextBusStop(g.r, d, g.dirn, served);
        if (!s || acc + (s.d - g.d) * g.dirn > maxD) break;
        served = s; d = s.d;
        const p = pointAt(g.r.pts, s.d), off = (g.r.w / 2 + (s.bay ? 5.1 : 1.6)) * Math.sign(s.side), x = p.x - p.dy * off, y = p.y + p.dx * off;
        out.push({ st: s, r: g.r, x, y, dist: acc + (s.d - g.d) * g.dirn, name: this.stopName(x, y, tl && tl.L) });
      }
      if (out.length >= n) break;
      acc += g.dirn > 0 ? g.r.len - g.d : g.d;
      const e = pointAt(g.r.pts, g.dirn > 0 ? g.r.len : 0); g.dx = e.dx * g.dirn; g.dy = e.dy * g.dirn;
      if (g.tl && g.tl.L) { const q = this.projL(g.tl.L, e.x, e.y, g.tl.i - 10, g.tl.i + 250); if (q.d < 25) g.tl.i = q.i; }
      g.d = g.dirn > 0 ? g.r.len + 0.01 : -0.01;
      if (!continueOnto(g)) break;
      served = null;
    }
    return out;
  }

  // ------------------------------------------------------------ stops
  // the bus / trolleybus stop pole nearest (x, y) within R: { x, y, px, py, name, lines: [{ L, s, i }], road, side }
  stopNear(x, y, R = 30) {
    let best = null, bd = R;
    for (const [i, j] of tilesIn(x - R, y - R, x + R, y + R)) { const t = getTile(i, j); if (!t) continue; for (const p of t.pts) if (p.kind === 'bus_stop') { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } }
    return best ? this.stopInfo(best) : null;
  }
  stopsIn(v) { // stop poles in a view rectangle
    const out = [];
    for (const [i, j] of tilesIn(v.x0, v.y0, v.x1, v.y1)) { const t = getTile(i, j); if (!t) continue; for (const p of t.pts) if (p.kind === 'bus_stop' && p.x > v.x0 && p.x < v.x1 && p.y > v.y0 && p.y < v.y1) out.push(p); }
    return out;
  }
  stopInfo(p) {
    if (p._ti && p._ti.ready === this.ready) return p._ti;
    const nr = nearestRoad(p.x, p.y, 14, r => drivable(r) && r.cls !== 'res');
    let side = 0, road = null, kx = p.x, ky = p.y, fx = 0, fy = 1;
    if (nr) {
      road = nr.r; const a = pointAt(road.pts, nr.q.d); side = ((p.x - a.x) * -a.dy + (p.y - a.y) * a.dx) >= 0 ? 1 : -1;
      const off = road.w / 2 + (p.bay != null ? 5 : 1.5); kx = a.x - a.dy * off * side; ky = a.y + a.dx * off * side; fx = a.dy * side; fy = -a.dx * side; // on the kerb, facing the road
    }
    // lines that call here: they pass the pole with the stop on their right (vehicles stop on their own side)
    const lines = [];
    for (const o of this.linesNear(p.x, p.y, 28)) {
      const sd = (p.x - o.L.X[o.i]) * -o.ty + (p.y - o.L.Y[o.i]) * o.tx;
      if (sd < 0.5) continue;
      if (lines.some(q => q.L.ref === o.L.ref && q.L.t === o.L.t)) continue;
      lines.push({ L: o.L, s: o.s, i: o.i });
    }
    lines.sort((a, b) => (a.L.t < b.L.t ? 1 : a.L.t > b.L.t ? -1 : 0) || parseInt(a.L.ref) - parseInt(b.L.ref));
    const name = this.stopName(p.x, p.y, lines[0] && lines[0].L);
    return (p._ti = { p, x: kx, y: ky, px: p.x, py: p.y, fx, fy, name, lines, road, side, ready: this.ready, syn: road && road.name ? String(201 + hashS(road.name) % 79) : null });
  }
  dwellingAt(c, S) { return dwellingAt(c, S); }
  // what comes to stop S: [{ c, lab, eta (s), dist, here }], nearest first
  arrivals(S, life) {
    const out = [];
    for (const c of life.cars) {
      if (c.type !== 'bus' && c.type !== 'trolley') continue;
      const lab = this.label(c); if (!lab || (c.tl && c.tl.depot)) continue;
      if (this.dwellingAt(c, S)) { out.push({ c, lab, eta: 0, dist: 0, here: true }); continue; }
      if (Math.hypot(c.x - S.px, c.y - S.py) > 2600) continue;
      if (!c._ns || this.t - c._nsT > 1) { c._ns = this.nextStops(c, 6, 2600); c._nsT = this.t; }
      const hit = c._ns.find(o => (S.road !== o.r || S.side === Math.sign(o.st.side)) && Math.hypot(o.x - S.px, o.y - S.py) < 10);
      if (hit) out.push({ c, lab, eta: hit.dist / 6.5 + 4, dist: hit.dist, here: false });
    }
    return out.sort((a, b) => a.eta - b.eta);
  }

  // ------------------------------------------------------------ bring a vehicle of a line to a stop
  // a line vehicle starts upstream of stop S (out of sight), pinned until it has passed the stop
  spawnFor(S, life, quick = false, onlyRef = null) {
    const made = [];
    const cl = S.cool || {}, L0 = S.lines.filter(o => !onlyRef || o.L.ref === onlyRef).sort((a, b) => (cl[a.L.t + a.L.ref] || 0) - (cl[b.L.t + b.L.ref] || 0)); // every line in turn: the one that came longest ago first
    const coming = life.cars.filter(c => c.pinFor === S).length;
    for (const o of L0) {
      if (coming + made.length >= 2) break; // two on their way at a time; the next lines follow as these arrive
      const key = o.L.t + o.L.ref; S.cool = S.cool || {};
      if (S.cool[key] > this.t) continue;
      const D = quick ? 140 + (made.length * 90) : 260 + (hashS(key) % 6) * 90;
      const s = Math.max(0, o.s - D), i = this.idxAt(o.L, s);
      const x = o.L.X[i], y = o.L.Y[i], ni = Math.min(o.L.n - 1, i + 3), tx = o.L.X[ni] - x, ty = o.L.Y[ni] - y, tl = Math.hypot(tx, ty) || 1;
      const c = this.place(life, x, y, tx / tl, ty / tl, o.L.t === 'trolley' ? 'trolley' : 'bus');
      if (!c) { S.cool[key] = this.t + 3; continue; } // tiles not in yet: try again soon
      c.tl = { L: o.L, i, t: o.L.t, ref: o.L.ref, lostT: 0 }; c.pick = pickFor; c.pin = true; c.pinFor = S; c.pinT = this.t;
      S.cool[key] = this.t + 75; made.push(c);
    }
    if (!S.lines.length && S.road && !onlyRef && coming < 2) { // no mapped line: a street marshrutka from up the road
      S.cool = S.cool || {};
      if (!(S.cool.syn > this.t)) {
        const r = S.road, q = project(r.pts, S.px, S.py), dirn = S.side; // it stops at poles on its right: it runs this way
        const back = quick ? 120 : 220, d0 = q.d - dirn * back;
        const g = { r, d: Math.max(5, Math.min(r.len - 5, d0)), dirn: -dirn, type: 'bus', seed: 1, laneK: 0, dx: 0, dy: 0, tl: { t: 'mini', syn: true }, pick: pickFor };
        if (d0 < 5 || d0 > r.len - 5) { // run back along the street through the junction(s) behind
          let left = dirn > 0 ? back - q.d : back - (r.len - q.d); g.d = q.d;
          for (let k = 0; k < 6 && left > 0; k++) {
            const e = pointAt(g.r.pts, g.dirn > 0 ? g.r.len : 0); g.dx = e.dx * g.dirn; g.dy = e.dy * g.dirn;
            g.d = g.dirn > 0 ? g.r.len + 0.01 : -0.01;
            if (!continueOnto(g)) break;
            const room = g.dirn > 0 ? g.r.len - g.d : g.d;
            if (room > left + 5) { g.d += g.dirn * left; left = 0; } else left -= room;
          }
        }
        const p = pointAt(g.r.pts, g.d);
        const c = this.place(life, p.x, p.y, -p.dx * g.dirn, -p.dy * g.dirn, 'bus', g.r);
        if (c) { c.tl = { t: 'mini', ref: S.syn || '201', syn: true }; c.pick = pickFor; c.pin = true; c.pinFor = S; c.pinT = this.t; made.push(c); }
        S.cool.syn = this.t + (c ? 75 : 3);
      }
    }
    return made;
  }
  // a new bus / trolleybus on the road at (x, y) heading (hx, hy)
  place(life, x, y, hx, hy, type, road = null) {
    for (const [i, j] of tilesIn(x - 30, y - 30, x + 30, y + 30)) if (hasTile(i, j) && !getTile(i, j)) { requestTile(i, j); return null; }
    let best = null, bq = null;
    if (road) { best = road; bq = project(road.pts, x, y); }
    else for (const [i, j] of tilesIn(x - 12, y - 12, x + 12, y + 12)) {
      const t = getTile(i, j); if (!t) continue;
      for (const r of t.roads) {
        if (!drivable(r) || r.len < 20) continue;
        const q = project(r.pts, x, y); if (q.dist > r.w / 2 + 4 || Math.abs(q.dx * hx + q.dy * hy) < 0.7) continue;
        if ((r.flags & 8) && q.dx * hx + q.dy * hy < 0) continue;
        const sc = q.dist + (type === 'trolley' && !(r.flags & 4) ? 6 : 0);
        if (!bq || sc < bq.sc) { best = r; bq = { ...q, sc }; }
      }
    }
    if (!best) return null;
    const dirn = bq.dx * hx + bq.dy * hy >= 0 ? 1 : -1;
    if ((best.flags & 8) && dirn < 0) return null;
    const d = Math.max(3, Math.min(best.len - 3, bq.d));
    const lane = laneOffset(best, 0), p = pointAt(best.pts, d), off = lane * dirn;
    const cx = p.x - p.dy * off, cy = p.y + p.dx * off;
    if (life.cars.some(o => Math.abs(o.x - cx) < 14 && Math.abs(o.y - cy) < 14)) return null; // never on top of another
    const c = { r: best, d, dirn, sp: 9, type, seed: (Math.random() * 1e6) | 0, col: '#f2c230', laneK: 0, lane, x: cx, y: cy, dx: p.dx * dirn, dy: p.dy * dirn, v: 4 };
    life.cars.push(c);
    return c;
  }
}

// at a junction: the option that follows the line (the ghost of nextStops uses the same)
function pickFor(c, opts) {
  const tl = c.tl; if (!tl) return null;
  if (tl.L && (!tl.lost || c.rider || c.pin)) { // off the line with a passenger (or bound for a stop): the turn that leads back to it
    const T = pickFor.T; if (!T) return null;
    let best = null, bd = 14, back = null, bb = 1e9;
    for (const o of opts) {
      const left = o.dirn > 0 ? o.r.len - o.d : o.d, k = Math.min(18, Math.max(2, left - 1));
      const p = pointAt(o.r.pts, o.d + o.dirn * k), q = T.projL(tl.L, p.x, p.y, tl.i - 5, tl.i + (tl.lost ? 400 : 250));
      if (q.i < tl.i - 2) continue;
      if (q.d < bd) { bd = q.d; best = o; }
      if (q.d < bb) { bb = q.d; back = o; }
    }
    if (best || !tl.lost) return best || (c.rider ? back : null);
    if (back) return back;
  }
  // a street marshrutka: straight on along the main road, the same every time
  let best = null;
  for (const o of opts) if (!best || o.w > best.w + 1e-6 || (Math.abs(o.w - best.w) < 1e-6 && (o.r.name || '') < (best.r.name || ''))) best = o;
  return best;
}
export function bindTransit(T) { pickFor.T = T; }
