// Working city: trains on the real tracks (shunters with ore hoppers and ladle cars on the plant and quarry sidings,
// commuter trains on the main line), trams that carry on from one track piece to the next, and BelAZ haul trucks
// climbing the benches of the open pits (ЦГЗК, НКГЗК, ПівдГЗК, ...).
import { getTile, tilesIn, pointAt, META, quarryBands } from './data.js';
import { project } from './traffic.js';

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
      opts.push({ r, d: q.d, dn });
    }
  }
  if (!opts.length) return false;
  const o = opts[Math.random() * opts.length | 0];
  m.r = o.r; m.d = o.d; m.dirn = o.dn;
  return true;
}
function advance(m, dist, kinds) {
  m.d += m.dirn * dist;
  if (m.d < 0 || m.d > m.r.len) {
    const over = m.d < 0 ? -m.d : m.d - m.r.len;
    if (railNext(m, kinds)) m.d += m.dirn * over;
    else { m.d = Math.max(0, Math.min(m.r.len, m.d)); m.dirn *= -1; m.rev = true; } // end of the siding: change direction
  }
  const p = pointAt(m.r.pts, m.d);
  m.x = p.x; m.y = p.y; m.dx = p.dx * m.dirn; m.dy = p.dy * m.dirn;
}
// the trail of the head: the cars follow it, so a train bends through curves and across piece joints
function trail(m) {
  const tr = m.trail || (m.trail = []);
  if (!tr.length || Math.hypot(tr[tr.length - 1][0] - m.x, tr[tr.length - 1][1] - m.y) > 0.8) tr.push([m.x, m.y]);
  if (m.rev && tr.length > 2) { // the train backs out of the siding: the last car leads now, from where it stands
    m.rev = false;
    const [tx, ty] = tr[0], hx = tr[0][0] - tr[1][0], hy = tr[0][1] - tr[1][1];
    let best = null;
    for (const [i, j] of tilesIn(tx - 3, ty - 3, tx + 3, ty + 3)) { const t = getTile(i, j); if (t) for (const r of t.rails) { if (r.cls !== m.r.cls) continue; const q = project(r.pts, tx, ty); if (q.dist < 2.5 && (!best || q.dist < best.q.dist)) best = { r, q }; } }
    if (best) {
      m.r = best.r; m.d = best.q.d; m.dirn = best.q.dx * hx + best.q.dy * hy >= 0 ? 1 : -1;
      m.cars.reverse(); tr.reverse();
      const p = pointAt(m.r.pts, m.d); m.x = p.x; m.y = p.y; m.dx = p.dx * m.dirn; m.dy = p.dy * m.dirn;
    } else m.dead = true;
  }
  const need = m.cars.reduce((a, c) => a + c.len + 1.2, 0) + 4;
  let L = 0; for (let i = tr.length - 1; i > 0; i--) { L += Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]); if (L > need) { tr.splice(0, i - 1); break; } }
}
function placeCars(m) {
  const tr = m.trail; let back = 0;
  for (const c of m.cars) {
    const at = d => { // the point d metres back along the trail from the head
      let acc = 0;
      for (let i = tr.length - 1; i > 0; i--) { const L = Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]); if (acc + L >= d) { const k = (d - acc) / (L || 1); return [tr[i][0] + (tr[i - 1][0] - tr[i][0]) * k, tr[i][1] + (tr[i - 1][1] - tr[i][1]) * k]; } acc += L; }
      return tr.length ? tr[0] : [m.x, m.y];
    };
    const a = at(back), b = at(back + c.len); back += c.len + 1.2;
    const dx = a[0] - b[0], dy = a[1] - b[1], L = Math.hypot(dx, dy) || 1;
    c.x = (a[0] + b[0]) / 2; c.y = (a[1] + b[1]) / 2; c.dx = L > 0.5 ? dx / L : m.dx; c.dy = L > 0.5 ? dy / L : m.dy;
  }
}

// ---------------------------------------------------------------- spawning
function railsIn(v, pred) {
  const out = [];
  for (const [i, j] of tilesIn(v.x0 - 80, v.y0 - 80, v.x1 + 80, v.y1 + 80)) { const t = getTile(i, j); if (t) for (const r of t.rails) if (pred(r)) out.push(r); }
  return out;
}
function makeTrain(r, industrial, R) {
  const m = { r, d: R() * r.len, dirn: R() < 0.5 ? 1 : -1, sp: industrial ? 3 + R() * 3 : 14 + R() * 6, cars: [], x: 0, y: 0, dx: 1, dy: 0 };
  if (industrial) {
    const hot = R() < 0.25;
    m.cars.push({ kind: 'loco', len: 17, driver: true });
    const n = 2 + (R() * 7 | 0), load = R() < 0.6;
    for (let k = 0; k < n; k++) m.cars.push(hot ? { kind: 'ladle', len: 9 } : { kind: 'hopper', len: 12.4, load });
  } else {
    const n = 4 + (R() * 3 | 0);
    for (let k = 0; k < n; k++) m.cars.push({ kind: 'emu', len: 21.5, front: k === 0 });
  }
  advance(m, 0, ['rail']);
  // lay the trail back along the piece so the train starts whole
  const need = m.cars.reduce((a, c) => a + c.len + 1.2, 0) + 4;
  m.trail = [];
  for (let s = need; s >= 0; s -= 1) { const p = pointAt(r.pts, Math.max(0, Math.min(r.len, m.d - m.dirn * s))); m.trail.push([p.x, p.y]); }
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
    routes.push({ pts, len });
  }
  return (a._routes = routes);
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
    if (m.wait > 0) { m.wait -= dt; continue; }
    advance(m, m.sp * dt, ['rail']);
    if (m.rev) m.wait = 6 + R() * 10; // a shunter stops at the end of the siding before pulling back
    trail(m); placeCars(m);
  }
  life.trains = life.trains.filter(m => !m.dead);
  // haul trucks in the quarries
  life.belaz = (life.belaz || []).filter(b => inV(b.x, b.y, 300));
  if (z >= 0.8) for (const a of META.big || []) {
    if (a.cls !== 'quarry' || a.area < 300000 || a.bb[2] < v.x0 - 50 || a.bb[0] > v.x1 + 50 || a.bb[3] < v.y0 - 50 || a.bb[1] > v.y1 + 50) continue;
    const routes = benchRoutes(a); if (!routes.length) continue;
    const mine = life.belaz.filter(b => b.a === a).length, want = Math.min(10, Math.round(a.area / 400000) + 2);
    if (mine < want && R() < 0.1) {
      const rt = routes[R() * routes.length | 0];
      life.belaz.push({ a, rt, d: R() * rt.len, dirn: R() < 0.5 ? 1 : -1, sp: 6 + R() * 4, loaded: R() < 0.5, x: 0, y: 0, dx: 1, dy: 0, col: R() < 0.8 ? '#c8a018' : '#b8b2a6' });
    }
  }
  for (const b of life.belaz) {
    b.d = (b.d + b.dirn * b.sp * (b.loaded ? 0.7 : 1) * dt + b.rt.len) % b.rt.len;
    const p = pointAt(b.rt.pts, b.d); b.x = p.x; b.y = p.y; b.dx = p.dx * b.dirn; b.dy = p.dy * b.dirn;
    b.cycle = (b.cycle || 40 + R() * 60) - dt;
    if (b.cycle <= 0) { b.loaded = !b.loaded; b.cycle = 60 + R() * 80; } // loaded at the excavator face, emptied at the crusher
  }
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
