// Working city: trains on the real tracks (shunters with ore hoppers and ladle cars on the plant and quarry sidings,
// commuter trains on the main line), trams that carry on from one track piece to the next, and BelAZ haul trucks
// climbing the benches of the open pits (ЦГЗК, НКГЗК, ПівдГЗК, ...).
import { getTile, tilesIn, pointAt, META, quarryBands } from './data.js';
import { K } from './draw.js';
import { project, carPhysics } from './traffic.js';

// ---------------------------------------------------------------- following a track across pieces
// A vehicle has r (piece), d, dirn. At the end of a piece it continues on the piece whose line passes the end point
// in the same direction (pieces are cut at tile edges and at junctions); if none, it reverses (a dead-end siding).
export function railNext(m, kinds) {
  const e = pointAt(m.r.pts, m.dirn > 0 ? m.r.len : 0), hx = e.dx * m.dirn, hy = e.dy * m.dirn;
  const ex = e.x + hx * 1.5, ey = e.y + hy * 1.5, opts = [];
  for (const [i, j] of tilesIn(ex - 4, ey - 4, ex + 4, ey + 4)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.rails) {
      if (r === m.r || !kinds.includes(r.cls) || r.flags & 2) continue;
      const q = project(r.pts, ex, ey); if (q.dist > 2.2) continue;
      const dot = q.dx * hx + q.dy * hy; if (Math.abs(dot) < 0.7) continue;
      const dn = dot > 0 ? 1 : -1, left = dn > 0 ? r.len - q.d : q.d; if (left < 3) continue;
      const d = project(r.pts, e.x, e.y).d;
      if ((dn > 0 ? r.len - d : d) >= 3) opts.push({ r, d, dn });
    }
  }
  if (!opts.length) return false;
  const o = opts[Math.random() * opts.length | 0];
  // Ease out tile-edge rounding error over the first few metres of the new piece.
  const start = pointAt(o.r.pts, o.d);
  m.ox = e.x - start.x; m.oy = e.y - start.y;
  m.r = o.r; m.entry = m.d = o.d; m.dirn = o.dn;
  return true;
}
// Reserve braking distance even after this frame's trapezoidal step:
// (v + u) dt / 2 + u² / (2B) <= remaining.
function roll(m, dt, target, accel, brake, remaining) {
  if (!dt) return 0;
  const v = m.v, h = brake * dt / 2, room = Math.max(0, remaining);
  const safe = Math.sqrt(Math.max(0, h * h + 2 * brake * room - 2 * h * v)) - h;
  m.v = Math.max(0, v - brake * dt, Math.min(target, v + accel * dt, safe));
  const step = (v + m.v) * dt / 2;
  return m.v < 1e-8 && room - step < 1e-8 ? room : Math.min(room, step);
}

// Reuse sample storage and index long polylines once for the bogies and curve preview.
const front = {}, rear = {}, mid = {};
function sample(r, d, out) {
  const p = r.pts;
  if (!r.arc) {
    const arc = r.arc = new Float64Array(p.length / 2);
    for (let i = 1; i < arc.length; i++) arc[i] = arc[i - 1] + Math.hypot(p[2*i] - p[2*i-2], p[2*i+1] - p[2*i-1]);
  }
  const a = r.arc;
  let lo = 0, hi = a.length - 1;
  while (hi - lo > 1) { const i = (lo + hi) >> 1; if (a[i] < d) lo = i; else hi = i; }
  const k = Math.max(0, Math.min(1, (d - a[lo]) / (a[hi] - a[lo] || 1)));
  out.x = p[2*lo] + (p[2*hi] - p[2*lo]) * k;
  out.y = p[2*lo+1] + (p[2*hi+1] - p[2*lo+1]) * k;
}
const trainRails = ['rail'], tramRails = ['tram', 'lrt'];
function endDist(p) { return p.dirn > 0 ? p.r.len - p.d : p.d; }
// Commit to a branch once, far enough ahead to stop even on a chain of short pieces.
function preview(m, kinds, horizon) {
  let p = m, left = endDist(p);
  while (left <= horizon) {
    if (p.next === undefined) {
      const q = { r: p.r, dirn: p.dirn };
      p.next = railNext(q, kinds) ? q : null;
    }
    if (!p.next) return left;
    p = p.next; left += endDist(p);
  }
  return Infinity;
}
function railSample(p, d, out) {
  sample(p.r, d, out);
  if (p.ox || p.oy) {
    const k = Math.max(0, 1 - Math.abs(d - p.entry) / 3);
    out.x += p.ox * k; out.y += p.oy * k;
  }
}
function along(m, s, out) {
  let p = m;
  if (s < 0 && m.prev && -s > Math.abs(m.d - m.entry)) {
    s += Math.abs(m.d - m.entry); p = m.prev;
  } else {
    while (p.next && s > endDist(p)) { s -= endDist(p); p = p.next; }
  }
  railSample(p, p.d + p.dirn * s, out);
}
function advance(m, dist) {
  while (m.next && dist >= endDist(m)) {
    dist -= endDist(m);
    const q = m.next;
    m.prev = { r: m.r, d: m.dirn > 0 ? m.r.len : 0, dirn: m.dirn, entry: m.entry, ox: m.ox, oy: m.oy };
    m.ox = q.ox; m.oy = q.oy;
    m.r = q.r; m.entry = m.d = q.d; m.dirn = q.dirn; m.next = q.next;
  }
  m.d = Math.max(0, Math.min(m.r.len, m.d + m.dirn * dist));
  railSample(m, m.d, mid);
  m.x = mid.x; m.y = mid.y;
}
function heading(m) {
  const x = front.x - rear.x, y = front.y - rear.y, L = Math.hypot(x, y);
  if (L > 1e-6) { m.dx = x / L; m.dy = y / L; }
}
const tramPhysics = { steer: false, kind: 'tram', len: 14 };
export function stepTram(t, dt, R) {
  if (t.stop == null) t.stop = 350 + R() * 350;
  if (t.wait > 0) t.wait -= dt;
  else {
    const end = preview(t, tramRails, 54);
    // Sample beyond 30 m too: from 10 m/s the service brake needs 38 m to reach 3.
    let target = t.sp;
    along(t, -6, rear); along(t, 0, mid);
    let ax = mid.x - rear.x, ay = mid.y - rear.y;
    for (let s = 0; s <= 42; s += 6) {
      along(t, s + 6, front);
      const bx = front.x - mid.x, by = front.y - mid.y;
      const k = (ax || ay) && (bx || by) ? Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) / 6 : 0;
      if (k > 0) target = Math.min(target, Math.sqrt(Math.max(9, 1 / k) + 2.4 * Math.max(0, s - 6)));
      ax = bx; ay = by; mid.x = front.x; mid.y = front.y;
    }
    const step = roll(t, dt, target, 1, 1.2, Math.min(end, t.stop));
    t.stop -= step; advance(t, step);
    if (!t.v && (t.stop <= 0 || step >= end)) {
      if (step >= end) { t.dirn *= -1; t.next = undefined; t.prev = null; t.ox = t.oy = 0; }
      t.wait = 8 + R() * 7; t.stop = 350 + R() * 350;
    }
  }
  along(t, 3.4, front); along(t, -3.4, rear); heading(t);
  carPhysics(t, dt, tramPhysics);
}
// Keep the head live between fixed trail samples. Recycle the oldest point every metre.
function trail(m) {
  const tr = m.trail, last = tr[tr.length - 1];
  if (Math.hypot(last.x - m.x, last.y - m.y) >= 1) {
    const p = tr.shift();
    p.x = m.x; p.y = m.y; p.r = m.r; p.d = m.d; p.dirn = m.dirn;
    tr.push(p);
  }
}
// Walk the trail once, front to back, interpolating each coupler and the exact tail.
function behind(m, d, out) {
  const tr = m.trail;
  while (m.index >= 0) {
    const a = tr[m.index + 1] || m, b = tr[m.index], L = Math.hypot(b.x - a.x, b.y - a.y);
    if (m.back + L >= d && L) {
      const k = (d - m.back) / L;
      out.x = a.x + (b.x - a.x) * k; out.y = a.y + (b.y - a.y) * k;
      return;
    }
    m.back += L; m.index--;
  }
  out.x = tr[0].x; out.y = tr[0].y;
}
function placeCars(m) {
  m.index = m.trail.length - 1; m.back = 0;
  let back = 0;
  for (const c of m.cars) {
    behind(m, back, front); behind(m, back + c.len, rear);
    back += c.len + 1.2;
    c.x = (front.x + rear.x) / 2; c.y = (front.y + rear.y) / 2;
    heading(c);
  }
}
function reverseTrain(m) {
  // The old tail becomes the head. Discard surplus history beyond it.
  const tr = m.trail, i = Math.max(0, m.index), p = tr[i];
  const q = project(p.r.pts, rear.x, rear.y);
  const old = { x: m.x, y: m.y, r: m.r, d: m.d, dirn: m.dirn };
  m.r = p.r; m.d = q.d; m.dirn = -p.dirn; m.next = undefined; m.prev = null; m.ox = m.oy = 0;
  advance(m, 0);
  tr.reverse();
  for (let j = tr.length - 1; j >= 0; j--) {
    Object.assign(tr[j], j <= i ? old : tr[j - i - 1]);
    tr[j].dirn *= -1;
  }
  m.cars.reverse();
}
// The haul and rail drawers copy only x/y and heading. Keep the wheel position
// separate so idle frames never accumulate body displacement.
function bodyPosition(c, dt, physics) {
  c.groundX = c.x; c.groundY = c.y;
  carPhysics(c, dt, physics);
  c.x += c.sbx || 0; c.y += (c.sby || 0) - K * (c.sbz || 0);
}
const trainPhysics = { steer: false, kind: 'train' };
// ---------------------------------------------------------------- spawning
function railsIn(v, pred) {
  const out = [];
  for (const [i, j] of tilesIn(v.x0 - 80, v.y0 - 80, v.x1 + 80, v.y1 + 80)) { const t = getTile(i, j); if (t) for (const r of t.rails) if (pred(r)) out.push(r); }
  return out;
}
export function makeTrain(r, industrial, R) {
  const m = { r, v: 0, d: R() * r.len, dirn: R() < 0.5 ? 1 : -1, sp: industrial ? 3 + R() * 3 : 14 + R() * 6, cars: [], x: 0, y: 0, dx: 1, dy: 0 };
  if (industrial) {
    const hot = R() < 0.25;
    m.cars.push({ kind: 'loco', len: 17, driver: true });
    const n = 2 + (R() * 7 | 0), load = R() < 0.6;
    for (let k = 0; k < n; k++) m.cars.push(hot ? { kind: 'ladle', len: 9 } : { kind: 'hopper', len: 12.4, load });
  } else {
    const n = 4 + (R() * 3 | 0);
    for (let k = 0; k < n; k++) m.cars.push({ kind: 'emu', len: 21.5, front: k === 0 });
  }
  // Fit the consist on its starting piece, with some room to pull away.
  let length = m.cars.reduce((a, c) => a + c.len + 1.2, -1.2);
  while (length + 5 > r.len && m.cars.length > 1) length -= m.cars.pop().len + 1.2;
  m.d = m.dirn > 0 ? Math.max(length, m.d) : Math.min(r.len - length, m.d);
  advance(m, 0);
  // lay the trail back along the piece so the train starts whole
  const need = length + 5;
  m.trail = [];
  for (let s = Math.ceil(need); s >= 0; s--) {
    const d = Math.max(0, Math.min(r.len, m.d - m.dirn * s));
    const p = pointAt(r.pts, d);
    m.trail.push({ x: p.x, y: p.y, r, d, dirn: m.dirn });
    if (!s) for (const c of m.cars) { c.dx = p.dx * m.dirn; c.dy = p.dy * m.dirn; }
  }
  placeCars(m);
  return m;
}

// ---------------------------------------------------------------- the pits: haul routes along the benches
function benchRoutes(a) {
  if (a._routes) return a._routes;
  const r = a.rings[0], n = r.length / 2, routes = [];
  let sa = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; sa += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; }
  const sgn = sa > 0 ? 1 : -1; // y-down screen: positive = clockwise; inward normal follows from it
  const { bands, bw } = quarryBands(a);
  for (let k = 2; k < bands; k += 4) {
    const D = (k - 0.27) * bw, pts = [];
    for (let i = 0; i < n; i += Math.max(1, Math.round(n / 160))) {
      const a0 = (i - 1 + n) % n, a1 = (i + 1) % n, dx = r[2 * a1] - r[2 * a0], dy = r[2 * a1 + 1] - r[2 * a0 + 1], L = Math.hypot(dx, dy) || 1;
      pts.push(r[2 * i] - dy / L * D * sgn, r[2 * i + 1] + dx / L * D * sgn);
    }
    pts.push(pts[0], pts[1]);
    let len = 0; for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    if (len > 0) routes.push({ pts, len });
  }
  return (a._routes = routes);
}

// ---------------------------------------------------------------- the haul cycle
// Each pit gets a plan: rope shovels (ЭКГ) on a deep bench, a ramp up to the rim road, a tipping point on the rim
// with its spoil heap. A BelAZ drives empty down the ramp, waits its turn under a shovel, takes four buckets,
// climbs the ramp loaded in its own dust, turns and backs up to the berm, tips the body and drives off again.
function loopDelta(rt, from, to) { const L = rt.len; return ((to - from) % L + L) % L; } // forward distance on the loop
function quarryPlan(a) {
  if (a._plan) return a._plan;
  const routes = benchRoutes(a), cx = (a.bb[0] + a.bb[2]) / 2, cy = (a.bb[1] + a.bb[3]) / 2;
  const j = routes.length > 1 ? 1 : 0, r0 = routes[0], rj = routes[j];
  const out = (p, k) => { const ox = p.x - cx, oy = p.y - cy, L = Math.hypot(ox, oy) || 1; return { x: p.x + ox / L * k, y: p.y + oy / L * k, ox: ox / L, oy: oy / L }; };
  // work sites around the pit, each a short haul: a ramp, a shovel or two on the deep bench, a tipping point on the rim
  const sites = [], ns = Math.max(1, Math.min(4, Math.round(r0.len / 1500)));
  for (let k = 0; k < ns; k++) {
    const d0 = r0.len * (0.1 + k / ns), P0 = pointAt(r0.pts, d0);
    let dj = d0, ramp = null;
    if (j) { const q = project(rj.pts, P0.x, P0.y); dj = (q.d + 70) % rj.len; ramp = { d0, dj, P0, Pj: pointAt(rj.pts, dj) }; } // the ramp runs down across the benches at a slant
    const excs = [];
    for (const off of a.area > 2e6 ? [130, 260] : [150]) {
      const d = (dj + off) % rj.len, p = pointAt(rj.pts, d), o = out(p, 19);
      excs.push({ kind: 'exc', a, d, x: o.x, y: o.y, ox: o.ox, oy: o.oy, t: Math.random() * 7, truck: null, ang: Math.atan2(o.oy, o.ox), drop: [], seed: k * 77 + off });
    }
    const dd = (d0 - 160 + r0.len) % r0.len, pd = pointAt(r0.pts, dd), oh = out(pd, 19);
    const heap = { kind: 'heap', a, x: oh.x, y: oh.y, ox: oh.ox, oy: oh.oy, fresh: 0.3, seed: ((a.area | 0) + k * 131) % 997 };
    sites.push({ ramp, excs, dump: { d: dd, busy: null, heap }, d0, dj });
  }
  return (a._plan = { routes, j, sites });
}
// the next leg: drive along the bench road to a point, or along the ramp, or work at a station
function nextLeg(b) {
  const P = b.plan, S = b.site, rt = P.routes[b.ri];
  const go = (to, then) => { const f = loopDelta(rt, b.d, to); b.dirn = f <= rt.len / 2 ? 1 : -1; b.left = b.dirn > 0 ? f : rt.len - f; b.leg = b.left; b.then = then; b.ph = 'drive'; };
  if (!b.loaded) {
    if (b.ri !== P.j) { if (S.ramp) go(S.ramp.d0, 'rampDown'); else b.ri = P.j; return; }
    const e = S.excs.reduce((m, e) => (!m || (e.q || 0) < (m.q || 0) ? e : m), null); b.exc = e; e.q = (e.q || 0) + 1;
    go(e.d, 'load');
  } else {
    if (b.ri !== 0) { go(S.ramp.dj, 'rampUp'); return; }
    go(S.dump.d, 'dump');
  }
}
function arrive(b) {
  const S = b.site, P = b.plan;
  if (b.then === 'rampDown' || b.then === 'rampUp') {
    const up = b.then === 'rampUp', A = up ? S.ramp.Pj : S.ramp.P0, B = up ? S.ramp.P0 : S.ramp.Pj;
    b.ph = 'ramp'; b.line = { h0: Math.atan2(b.dy, b.dx), ax: A.x, ay: A.y, bx: B.x, by: B.y, L: Math.hypot(B.x - A.x, B.y - A.y), s: 0, ri: up ? 0 : P.j, d: up ? S.ramp.d0 : S.ramp.dj };
  } else nextLeg(b);
}
const belazPhysics = { steer: false, kind: 'belaz', len: 11 }, belazSteer = { kind: 'belaz', len: 11 }; // on the haul road and the ramps the body turns as it rolls (a tractrix); at the tipping point its turn is scripted
function turnInto(b, h0, h1, u) { // the heading eased from h0 to h1 as u runs 0..1
  u = Math.max(0, Math.min(1, u)); u = u * u * (3 - 2 * u);
  let d = h1 - h0; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; const a = h0 + d * u;
  b.dx = Math.cos(a); b.dy = Math.sin(a);
}
function placeOnRoute(b) {
  const rt = b.plan.routes[b.ri], h = 2.5 * b.dirn;
  sample(rt, (b.d + h + rt.len) % rt.len, front);
  sample(rt, (b.d - h + rt.len) % rt.len, rear);
  heading(b); sample(rt, b.d, mid);
  if (b.hin != null) { const u = ((b.leg ?? 0) - b.left) / 8; if (u >= 1) b.hin = null; else turnInto(b, b.hin, Math.atan2(b.dy, b.dx), u); } // off a ramp: onto the road over 8 m
  // Merge back into the lane from a ramp or loading point without a lateral jump.
  const lane = 2.6 * Math.min(1, b.left / 12, ((b.leg ?? b.left + 12) - b.left) / 12);
  b.x = mid.x - b.dy * lane; b.y = mid.y + b.dx * lane;
}
function dustAt(b, a, k, R) { // a puff of red-grey dust behind the wheels
  const rx = b.x - b.dx * a, ry = b.y - b.dy * a;
  (b.dust || (b.dust = [])).push({ x: rx + (R() - 0.5) * 5, y: ry + (R() - 0.5) * 3, z: 0.6 + R(), vx: (R() - 0.5) * 0.8 + 0.6, vz: 0.4 + R() * 0.5, r: 0.8 + R() * 0.6 * k, t: 0, T: 2.5 + R() * 2 * k });
}
function stepBelaz(life, dt, v, z, R, inV) {
  life.belaz = (life.belaz || []).filter(b => inV(b.x, b.y, 300));
  if (z >= 0.8) for (const a of META.big || []) {
    if (a.cls !== 'quarry' || a.area < 300000 || a.bb[2] < v.x0 - 50 || a.bb[0] > v.x1 + 50 || a.bb[3] < v.y0 - 50 || a.bb[1] > v.y1 + 50) continue;
    const routes = benchRoutes(a); if (!routes.length) continue;
    const P = quarryPlan(a);
    for (const S of P.sites) for (const e of [...S.excs, S.dump.heap]) if (!life.belaz.includes(e) && inV(e.x, e.y, 300)) life.belaz.push(e);
    const mine = life.belaz.filter(b => b.a === a && b.kind === 'truck').length, want = Math.min(10, Math.round(a.area / 400000) + 2);
    if (mine < want && R() < 0.1) {
      const S = P.sites.reduce((m, S) => { const q = pointAt(routes[0].pts, S.d0), dd = Math.hypot(q.x - (v.x0 + v.x1) / 2, q.y - (v.y0 + v.y1) / 2); return !m || dd < m[1] ? [S, dd] : m; }, null)[0]; // the site nearest the view
      const loaded = R() < 0.5, ri = R() < 0.5 ? 0 : P.j, rt = routes[ri], dc = ri ? S.dj : S.d0;
      const b = { kind: 'truck', v: 0, a, plan: P, site: S, ri, d: (dc + (R() - 0.3) * 300 + rt.len) % rt.len, dirn: 1, sp: 7 + R() * 3, loaded, fill: loaded ? 1 : 0, tip: 0, x: 0, y: 0, dx: 1, dy: 0, col: R() < 0.8 ? '#c8a018' : '#b8b2a6', seed: R() * 1e6 | 0 };
      nextLeg(b); placeOnRoute(b);
      if (inV(b.x, b.y, -10) && (life.age || 0) > 3) continue; // do not pop up in plain sight
      life.belaz.push(b);
    }
  }
  const trucks = life.belaz.filter(b => b.kind === 'truck');
  for (const e of life.belaz) if (e.kind === 'exc') { e.q = trucks.filter(b => b.exc === e && b.ph !== 'load').length; if (e.truck && !trucks.includes(e.truck)) e.truck = null; }
  for (const S of new Set(trucks.map(b => b.site))) if (S.dump.busy && !trucks.includes(S.dump.busy)) S.dump.busy = null;
  for (const b of trucks) {
    const P = b.plan, sp = b.sp * (b.loaded ? 0.65 : 1);
    if (b.groundX !== undefined) { b.x = b.groundX; b.y = b.groundY; }
    b.mv = 0;
    if (b.ph === 'drive') {
      const rt = P.routes[b.ri];
      // keep distance behind a truck ahead going the same way (the queue at a shovel or at the tipping point)
      let gap = Infinity;
      for (const o of trucks) if (o !== b && o.plan === P && o.ri === b.ri && o.ph === 'drive' && o.dirn === b.dirn) { const f = b.dirn > 0 ? loopDelta(rt, b.d, o.d) : loopDelta(rt, o.d, b.d); if (f > 0 && f < gap) gap = f; }
      const st = b.then === 'load' ? b.exc && b.exc.truck && b.exc.truck !== b : b.then === 'dump' ? b.site.dump.busy && b.site.dump.busy !== b : false;
      let lim = gap - 20; if (st) lim = Math.min(lim, b.left - 20);
      const step = roll(b, dt, sp, b.loaded ? 0.3 : 0.5, 1.2, Math.min(lim, b.left));
      b.d = ((b.d + b.dirn * step) % rt.len + rt.len) % rt.len; b.left -= step; b.mv = b.v;
      placeOnRoute(b);
      if (!b.v && b.left <= 0) {
        if (b.then === 'load') { if (!b.exc.truck) { b.exc.truck = b; b.ph = 'load'; } }
        else if (b.then === 'dump') { if (!b.site.dump.busy) { b.site.dump.busy = b; b.ph = 'dump'; b.tt = 0; b.h0 = Math.atan2(b.dy, b.dx); } }
        else arrive(b);
      }
    } else if (b.ph === 'ramp') {
      const l = b.line;
      l.s = Math.min(l.L, l.s + roll(b, dt, sp * (b.loaded ? 0.75 : 1), b.loaded ? 0.3 : 0.5, 1.2, l.L - l.s));
      b.mv = b.v;
      if (l.L > 0) {
        const k = l.s / l.L; b.x = l.ax + (l.bx - l.ax) * k; b.y = l.ay + (l.by - l.ay) * k;
        turnInto(b, l.h0, Math.atan2(l.by - l.ay, l.bx - l.ax), l.s / 8); // swings onto the ramp over its first 8 m
      }
      if (!b.v && l.s >= l.L) { b.hin = Math.atan2(b.dy, b.dx); b.ri = l.ri; b.d = l.d; b.line = null; nextLeg(b); placeOnRoute(b); }
    } else if (b.ph === 'load') {
      if (b.fill >= 1) { b.loaded = true; b.exc.truck = null; b.exc = null; nextLeg(b); }
    } else if (b.ph === 'dump') { // turn and back up to the berm, raise the body, pour, lower it, turn back
      b.tt += dt; const t = b.tt, h = b.site.dump.heap, hin = Math.atan2(-h.oy, -h.ox); // face into the pit, the tail to the berm
      let dh = ((hin - b.h0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const turn = t < 3 ? t / 3 : t < 12 ? 1 : Math.max(0, 1 - (t - 12) / 2.5), ang = b.h0 + dh * (turn * turn * (3 - 2 * turn));
      b.dx = Math.cos(ang); b.dy = Math.sin(ang);
      const rt = P.routes[b.ri], p = pointAt(rt.pts, b.d), back = 4.5 * turn; b.x = p.x + h.ox * back; b.y = p.y + h.oy * back;
      b.tip = t < 3.5 ? 0 : t < 6 ? (t - 3.5) / 2.5 : t < 9.5 ? 1 : t < 12 ? 1 - (t - 9.5) / 2.5 : 0;
      if (t > 5 && t < 9.5) { b.fill = Math.max(0, b.fill - dt / 4); h.fresh = Math.min(1, h.fresh + dt / 30); if (R() < dt * 8) { const rx = b.x - b.dx * 7, ry = b.y - b.dy * 7; (b.dust || (b.dust = [])).push({ x: rx + (R() - 0.5) * 6, y: ry + (R() - 0.5) * 3, z: 1 + R() * 2, vx: 0.6 + (R() - 0.5), vz: 1 + R(), r: 1.4 + R(), t: 0, T: 4 + R() * 2 }); } }
      if (t > 14.5) { b.loaded = false; b.fill = 0; b.tip = 0; b.site.dump.busy = null; nextLeg(b); placeOnRoute(b); }
      if (turn > 0 && turn < 1) b.mv = 2;
    }
    bodyPosition(b, dt, b.ph === 'dump' || b.ph === 'load' ? belazPhysics : belazSteer);
    // dust: always some off the haul road, a cloud behind a loaded truck on the ramp
    if (b.mv > 1) { const k = b.ph === 'ramp' && b.loaded ? 3 : b.loaded ? 1.2 : 0.6; if (R() < dt * 5 * k) dustAt(b, 5.5, k, R); }
    if (b.dust) { for (const p of b.dust) { p.t += dt; p.x += p.vx * dt; p.z += p.vz * dt; p.vz *= 0.98; p.r += 0.9 * dt; } b.dust = b.dust.filter(p => p.t < p.T); }
  }
  // the shovels: dig into the face, swing over the body, open the dipper, swing back; four passes to a truck
  for (const e of life.belaz) {
    if (e.kind === 'heap') { e.fresh = Math.max(0.15, e.fresh - dt / 400); continue; }
    if (e.kind !== 'exc') continue;
    const T = 7.5, tr = e.truck;
    e.t += dt * (tr ? 1 : 0.6);
    const ph = (e.t % T) / T, face = Math.atan2(e.oy, e.ox);
    let to = face;
    if (tr) to = Math.atan2(tr.y - e.y, tr.x - e.x);
    const sw = ph < 0.35 ? 0 : ph < 0.55 ? (ph - 0.35) / 0.2 : ph < 0.72 ? 1 : ph < 0.92 ? 1 - (ph - 0.72) / 0.2 : 0;
    const s = sw * sw * (3 - 2 * sw); let dA = ((to - face + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (!tr) dA = 0.5;
    e.ang = face + dA * s; e.ph = ph; e.dig = ph < 0.35 ? ph / 0.35 : 0;
    e.rd = tr ? Math.max(10, Math.min(17, Math.hypot(tr.x - e.x, tr.y - e.y))) : 12;
    const dumping = tr && ph > 0.58 && ph < 0.72;
    if (dumping && R() < dt * 40) { const bx = e.x + Math.cos(e.ang) * e.rd, by = e.y + Math.sin(e.ang) * e.rd; e.drop.push({ x: bx + (R() - 0.5) * 2.4, y: by + (R() - 0.5) * 1.6, z: 8 + R() * 1.5, vz: -R() * 2, t: 0, c: R() < 0.6 ? '#7f3e29' : R() < 0.5 ? '#5c2c1e' : '#a4553a' }); }
    if (tr && e.lastPh !== undefined && e.lastPh < 0.72 && ph >= 0.72) tr.fill = Math.min(1, tr.fill + 0.26);
    e.lastPh = ph;
    for (const p of e.drop) { p.t += dt; p.vz -= 22 * dt; p.z += p.vz * dt; }
    e.drop = e.drop.filter(p => p.z > 5.2);
  }
}

// ---------------------------------------------------------------- per frame
export function stepIndustry(life, dt, v, z) {
  const R = Math.random, inV = (x, y, m) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  // trains
  life.trains = (life.trains || []).filter(m => inV(m.x, m.y, 600));
  const wantTr = z >= 0.6 ? Math.min(5, Math.round((v.x1 - v.x0) * (v.y1 - v.y0) / 250000) + 1) : 0;
  if (life.trains.length < wantTr && R() < 0.05) {
    const pool = railsIn(v, r => r.cls === 'rail' && !(r.flags & 2) && r.len > 40);
    if (pool.length) { const r = pool[R() * pool.length | 0]; life.trains.push(makeTrain(r, !!(r.flags & 4) || R() < 0.5, R)); }
  }
  for (const m of life.trains) {
    const was = m.wait > 0;
    if (m.wait > 0) { m.wait -= dt; m.mv = 0; }
    else {
      const end = preview(m, trainRails, m.sp * m.sp + m.sp * dt + 1);
      const step = roll(m, dt, m.sp, 0.25, 0.5, end);
      advance(m, step); m.odo = (m.odo || 0) + step; m.mv = m.v;
      trail(m); placeCars(m);
      m.rev = !m.v && step >= end;
      if (m.rev) { m.wait = 6 + R() * 10; m.notch = 0; reverseTrain(m); }
    }
    if (was && !(m.wait > 0)) m.notch = 3; // pulling away: the diesel opens up
    m.notch = Math.max(0, (m.notch || 0) - dt);
    for (const c of m.cars) {
      if (was && c.groundX !== undefined) { c.x = c.groundX; c.y = c.groundY; }
      c.odo = m.odo || 0; c.mv = m.mv; c.hot = c.kind === 'ladle'; c.v = m.v;
      bodyPosition(c, dt, trainPhysics);
    }
    // the shunter's exhaust: lazy puffs idling, a dark burst when it pulls away
    const lc = m.cars.find(c => c.kind === 'loco');
    if (lc && z >= 1.5 && inV(lc.x, lc.y, 40)) {
      const rate = m.notch > 0 ? 9 : m.mv > 0 ? 3 : 1;
      if (R() < dt * rate) { const ex = lc.x + lc.dx * 3, ey = lc.y + lc.dy * 3; life.smoke.push({ x: ex + (R() - 0.5) * 0.3, y: ey, z: 4.6, vx: 0.6 + R() * 0.6 - lc.dx * m.mv * 0.3, vz: m.notch > 0 ? 2.6 : 1.2 + R() * 0.5, r: m.notch > 0 ? 0.55 : 0.35, gr: m.notch > 0 ? 1.1 : 0.6, t: 0, T: m.notch > 0 ? 3.5 : 2.5, big: false }); }
    }
  }
  stepBelaz(life, dt, v, z, R, inV);
}

// ---------------------------------------------------------------- night: lights that must shine through the dark
// Called after the night multiply: headlamps and their pools, beacons, ladle glow, tail and turn lamps of the cars.
const glows = new Map();
function glowSprite(rgb) {
  let c = glows.get(rgb); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, `rgba(${rgb},1)`); rg.addColorStop(0.35, `rgba(${rgb},.35)`); rg.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  glows.set(rgb, c); return c;
}
const glow = (ctx, rgb, x, y, rx, ry, a) => { ctx.globalAlpha = a; ctx.drawImage(glowSprite(rgb), x - rx, y - ry, rx * 2, ry * 2); };
const PT = (c, a, b, z) => [c.x + c.dx * a - c.dy * b, c.y + c.dy * a + c.dx * b - z * 0.8];
function beam(ctx, c, a0, len, w0, w1, alpha) { // a pool of headlight on the ground ahead
  const hx = c.dx, hy = c.dy, nx = -hy, ny = hx, gx = c.x + hx * a0, gy = c.y + hy * a0, ex = gx + hx * len, ey = gy + hy * len;
  const g = ctx.createLinearGradient(gx, gy, ex, ey); g.addColorStop(0, `rgba(255,238,195,${alpha})`); g.addColorStop(1, 'rgba(255,230,180,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(gx + nx * w0, gy + ny * w0); ctx.lineTo(ex + nx * w1, ey + ny * w1); ctx.lineTo(ex - nx * w1, ey - ny * w1); ctx.lineTo(gx - nx * w0, gy - ny * w0); ctx.fill();
}
import { turnSide } from './vehicles.js';
export function drawIndustryLights(ctx, life, night, time, inV) {
  if (!(night > 0.05)) return;
  const n = Math.min(1, night);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // the cars: tail lamps, brake lamps, the blinking indicator on the side of the turn
  for (const c of life.cars || []) {
    if (!inV(c.x, c.y, 10) || (c.fade !== undefined && c.fade < 0.3)) continue;
    const L = c.type === 'trolley' ? 12 : c.type === 'bus' ? 7 : c.type === 'truck' ? 7 : 4.3, W = c.type === 'car' || c.type === 'police' ? 0.75 : 1.05, lift = (c.z || 0) * 0.8;
    const brake = c.v !== undefined && c.v < 2 && c.sp > 0;
    if (c.type === 'car' || c.type === 'police') for (const sg of [-1, 1]) { // the bus/truck tails are lit by the street pass already
      const p = PT(c, -L / 2, sg * W * 0.8, 0.85); p[1] -= lift;
      glow(ctx, '255,40,30', p[0], p[1], brake ? 1.3 : 0.8, brake ? 0.9 : 0.55, (brake ? 0.95 : 0.6) * n);
      if (c.dy < 0.1) { ctx.globalAlpha = n; ctx.fillStyle = brake ? '#ff4a3a' : '#c8301e'; ctx.fillRect(p[0] - 0.12, p[1] - 0.06, 0.24, 0.12); }
    }
    const ts = turnSide(c);
    if (ts && Math.floor(time * 3 + (c.seed % 5) * 0.2) % 2 === 0) for (const a of [L / 2, -L / 2]) {
      const p = PT(c, a, ts * W * 0.95, 0.8); p[1] -= lift;
      glow(ctx, '255,170,40', p[0], p[1], 1.2, 0.8, 0.9 * n); ctx.globalAlpha = n; ctx.fillStyle = '#ffc04a'; ctx.fillRect(p[0] - 0.12, p[1] - 0.08, 0.24, 0.16);
    }
  }
  // trains: the shunter's headlamp and its pool on the sleepers, red marker lamps on the tail, ladles glowing
  for (const m of life.trains || []) for (let i = 0; i < m.cars.length; i++) {
    const c = m.cars[i]; if (!inV(c.x, c.y, 30)) continue;
    const L = c.len;
    if (c.kind === 'loco' || (c.kind === 'emu' && i === 0)) {
      beam(ctx, c, L / 2, 26, 1.2, 4.5, 0.32 * n);
      for (const b of [-0.6, 0.6]) { const p = PT(c, L / 2 + 0.05, b, 1.6); glow(ctx, '255,244,214', p[0], p[1], 1.6, 1.1, 0.9 * n); }
      const p = PT(c, L / 2 + 0.05, 0, 4.0); glow(ctx, '255,244,214', p[0], p[1], 1.4, 1.0, 0.8 * n);
    }
    if (i === m.cars.length - 1) for (const b of [-0.9, 0.9]) { const p = PT(c, -L / 2 - 0.05, b, 1.4); glow(ctx, '255,40,30', p[0], p[1], 0.9, 0.6, 0.8 * n); }
    if (c.kind === 'emu') for (let a = -L / 2 + 2; a <= L / 2 - 2; a += 2.2) { const p = PT(c, a, c.dx >= 0 ? 1.56 : -1.56, 2.6); glow(ctx, '255,220,160', p[0], p[1], 1.1, 0.7, 0.35 * n); }
    if (c.kind === 'ladle') { // the pot's mouth and the heat around it, flickering; light thrown on the snow
      const f = 0.85 + 0.15 * Math.sin(time * 9 + c.x) * Math.sin(time * 5.3 + c.y), p = PT(c, 0, 0, 3.4), g = PT(c, 0, 0, 0);
      glow(ctx, '255,110,30', g[0], g[1], 9, 5, 0.55 * n * f);
      glow(ctx, '255,150,50', p[0], p[1], 3.6, 2.6, 0.9 * n * f);
      glow(ctx, '255,220,120', p[0], p[1] - 0.2, 1.4, 0.7, n * f);
    }
  }
  // the pit: BelAZ headlamps and beacons, floodlights on the shovels, the hot spot where trucks tip
  for (const b of life.belaz || []) {
    if (!inV(b.x, b.y, 30)) continue;
    if (b.kind === 'exc') {
      const ca = Math.cos(b.ang), sa = Math.sin(b.ang), c = { x: b.x, y: b.y, dx: ca, dy: sa };
      const g = PT(c, 10, 0, 0); glow(ctx, '255,236,190', g[0], g[1], 10, 6, 0.45 * n);
      for (const bb of [-2.2, 2.2]) { const p = PT(c, 2.0, bb, 6.6); glow(ctx, '255,240,205', p[0], p[1], 1.6, 1.1, 0.9 * n); }
      continue;
    }
    if (b.kind !== 'truck') continue;
    const c = { x: b.x, y: b.y, dx: b.dx, dy: b.dy };
    if (b.mv > 0 || b.ph === 'load') beam(ctx, c, 6, 30, 2.6, 7, 0.34 * n);
    for (const bb of [-1.7, 1.7]) { const p = PT(c, 5.8, bb, 3.3); glow(ctx, '255,244,214', p[0], p[1], 1.5, 1.0, n); }
    for (const bb of [-2.6, 2.6]) { const p = PT(c, -5.9, bb, 2.2); glow(ctx, '255,40,30', p[0], p[1], 1.0, 0.7, 0.8 * n); }
    if (Math.floor(time * 2.5 + (b.seed || 0) % 7) % 2 === 0) { const p = PT(c, 3.6, -0.6, 5.6); glow(ctx, '255,160,30', p[0], p[1], 2.4, 1.8, 0.9 * n); }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- lift gates with the guard booth
// barrier=lift_gate on a road: the striped boom across the carriageway on a post at the kerb, the booth beside it
// with its window and lamp, the guard at the door; the boom rises when a vehicle comes up to it.
import { drawGuard } from './vehicles.js';
const KK = 0.8;
export function drawLiftGate(ctx, p, life, now, night) {
  const a = p.n / 256 * Math.PI, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux; // u along the road, n across
  const W = 3.6, px = p.x + nx * W, py = p.y + ny * W;                                     // the post on the right kerb
  const near = (life.cars || []).some(c => Math.hypot(c.x - p.x, c.y - p.y) < 11) || (life.belaz || []).some(c => Math.hypot(c.x - p.x, c.y - p.y) < 16);
  p._lift = Math.max(0, Math.min(1, (p._lift || 0) + (near ? 0.03 : -0.015)));
  // booth: 2 x 2 m, 2.5 m high, white with a blue band, a window toward the road, a flat roof with snow
  const bx = px + nx * 2.2 - ux * 1.5, by = py + ny * 2.2 - uy * 1.5, h = 2.5;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [bx + ux * i + nx * j, by + uy * i + ny * j]);
  const faces = [];
  for (let i = 0; i < 4; i++) { const p0 = corners[i], p1 = corners[(i + 1) % 4], ex = p1[0] - p0[0], ey = p1[1] - p0[1], cx = (p0[0] + p1[0]) / 2 - bx, cy = (p0[1] + p1[1]) / 2 - by; if (cy > 0.05 || (Math.abs(cy) < 0.05 && false)) faces.push({ p0, p1, lit: 0.8 + 0.2 * (cy - cx * 0.4) }); void ex; void ey; }
  for (const f of faces) {
    const q = (z0, z1, t0 = 0, t1 = 1, col) => { const ax = f.p0[0] + (f.p1[0] - f.p0[0]) * t0, ay = f.p0[1] + (f.p1[1] - f.p0[1]) * t0, cx = f.p0[0] + (f.p1[0] - f.p0[0]) * t1, cy = f.p0[1] + (f.p1[1] - f.p0[1]) * t1; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax, ay - z0 * KK); ctx.lineTo(cx, cy - z0 * KK); ctx.lineTo(cx, cy - z1 * KK); ctx.lineTo(ax, ay - z1 * KK); ctx.closePath(); ctx.fill(); };
    const l = Math.round(235 * Math.min(1, f.lit)); q(0, h, 0, 1, `rgb(${l},${l + 4},${l + 8})`);
    q(0, 0.35, 0, 1, '#8c96a0'); q(1.9, 2.15, 0, 1, '#2f62a8');
    q(1.0, 1.8, 0.2, 0.8, night ? '#ffd58a' : '#3b4c5c');
    if (!night) q(1.0, 1.8, 0.45, 0.62, 'rgba(232,195,160,.9)'); // the guard's face in the window when he is inside
  }
  ctx.fillStyle = '#f2f6f9'; ctx.beginPath(); corners.forEach((c, k) => k ? ctx.lineTo(c[0], c[1] - h * KK) : ctx.moveTo(c[0], c[1] - h * KK)); ctx.closePath(); ctx.fill();
  if (night) { ctx.fillStyle = 'rgba(255,214,140,.9)'; ctx.fillRect(bx - 0.12, by - (h + 0.2) * KK, 0.24, 0.2); }
  // the post and the boom: red and white stripes, 0.9 m high pivot, raised up to 80°
  ctx.fillStyle = '#d9dde0'; ctx.fillRect(px - 0.14, py - 1.1 * KK, 0.28, 1.1 * KK); ctx.fillStyle = '#c8282a'; ctx.fillRect(px - 0.14, py - 0.7 * KK, 0.28, 0.2);
  const lift = p._lift * 1.35, L = 2 * W - 0.4, segs = 8;
  ctx.lineWidth = 0.16; ctx.lineCap = 'butt';
  for (let k = 0; k < segs; k++) {
    const s0 = L * k / segs, s1 = L * (k + 1) / segs;
    const P = s => [px - nx * s * Math.cos(lift), py - ny * s * Math.cos(lift) - (0.95 + s * Math.sin(lift)) * KK];
    ctx.strokeStyle = k % 2 ? '#f4f4f4' : '#d42a2a'; ctx.beginPath(); ctx.moveTo(...P(s0)); ctx.lineTo(...P(s1)); ctx.stroke();
  }
  if (!near && ((p.n * 7 + Math.floor(now / 30)) % 3 === 0)) drawGuard(ctx, px + ux * 1.2 + nx * 1.0, py + uy * 1.2 + ny * 1.0, now, night); // sometimes he stands outside
}
