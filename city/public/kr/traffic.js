// Traffic: real signalised junctions and crossings from the map (OSM highway=traffic_signals,
// crossing=traffic_signals, zebras), working lights, cars that queue at the stop line on red,
// give way to people on a zebra, and pedestrians who cross on green.
import { getTile, tilesIn, pointAt } from './data.js';

const K = 0.8;
export const CYCLE = 36; // seconds
const REG = []; // every controller built so far, across tiles
const CAR_CLS = new Set(['pri', 'sec', 'ter', 'res']);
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
    const c = { x, y, axis: ax, junction, hw, off: hash(Math.floor(x / 300), Math.floor(y / 300)) % CYCLE, crossings: grp.filter(q => q.kind === 'crossing_sig'), poles: [] };
    // poles on the right kerb of every approach, just before the junction / crossing
    const seen = [];
    for (const { r, q } of roads) {
      for (const sg of [1, -1]) {
        const hx = q.dx * sg, hy = q.dy * sg, ang = Math.atan2(hy, hx);
        if (seen.some(a => Math.cos(a - ang) > 0.85)) continue;
        seen.push(ang);
        const back = junction ? (Math.abs(Math.sin(ang - ax)) > 0.5 ? r.w / 2 : hw) + 2.5 : 3;
        const kerb = r.w / 2 + 0.7;
        const px = x - hx * back - hy * kerb, py = y - hy * back + hx * kerb;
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
    if (p.kind === 'crossing_sig' && out.some(c => c.junction && Math.hypot(c.x - p.x, c.y - p.y) < 45)) continue;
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
    const t = getTile(i, j); if (!t) continue;
    for (const c of controllersOf(t)) {
      const q = project(r.pts, c.x, c.y);
      if (q.dist > r.w / 2 + 9 || st.some(s => s.ctrl && Math.abs(s.d - q.d) < 5)) continue;
      const along = Math.abs(Math.cos(Math.atan2(q.dy, q.dx) - c.axis)) > 0.707;
      st.push({ d: q.d, ctrl: c, gap: c.junction ? (along ? c.hw : r.w / 2) + 3 : 3 });
    }
    for (const p of t.pts) if (p.kind === 'crossing') {
      const q = project(r.pts, p.x, p.y);
      if (q.dist < r.w / 2 + 1 && !st.some(s => Math.abs(s.d - q.d) < 4)) st.push({ d: q.d, zebra: p, gap: 3 });
    }
  }
  return (r._stops = st);
}

// ---------------------------------------------------------------- cars
export function stepCars(life, dt, inV) {
  const now = clock();
  const cars = life.cars;
  for (const c of cars) {
    if (c.v === undefined) c.v = c.sp;
    const hx = c.dx || 1, hy = c.dy || 0, ang = Math.atan2(hy, hx);
    let target = c.sp;
    for (const s of stopsOf(c.r)) {
      const ahead = (s.d - c.d) * c.dirn, stopAt = ahead - s.gap;
      if (ahead < 0 || stopAt < -0.6 || stopAt > 70) continue;
      let stop = false;
      if (s.ctrl) { const l = carLight(s.ctrl, ang, now); stop = l === 'r' || (l === 'y' && stopAt > 7); }
      else if (s.zebra) stop = life.crossers.some(w => w.cr === s.zebra && w.state === 'cross');
      if (stop) target = Math.min(target, stopAt < 0.4 ? 0 : Math.sqrt(2 * 3.2 * stopAt));
    }
    for (const o of cars) { // keep the distance to the car in front
      if (o === c) continue;
      const ex = o.x - c.x, ey = o.y - c.y, along = ex * hx + ey * hy, lat = Math.abs(ex * hy - ey * hx);
      if (along > 0 && along < 40 && lat < 1.6 && (o.dx * hx + o.dy * hy) > 0.5) {
        const gap = along - (c.type === 'bus' || o.type === 'bus' ? 9 : 6.2);
        target = Math.min(target, gap < 0.4 ? 0 : Math.sqrt(2 * 4 * gap));
      }
    }
    c.v += Math.max(-9 * dt, Math.min(2.6 * dt, target - c.v));
    c.v = Math.max(0, c.v);
    c.d += c.dirn * c.v * dt;
    if (c.d < 0 || c.d > c.r.len) { if (!continueOnto(c)) { c.gone = true; continue; } }
    const p = pointAt(c.r.pts, Math.max(0, Math.min(c.r.len, c.d)));
    const off = c.lane * c.dirn;
    c.dx = p.dx * c.dirn; c.dy = p.dy * c.dirn;
    c.x = p.x - p.dy * off; c.y = p.y + p.dx * off;
  }
  life.cars = cars.filter(c => !c.gone && inV(c.x, c.y, 150));
}
// at the end of a road piece carry on along the next one (straight on, or turning)
function continueOnto(c) {
  const ex = c.x + c.dx * 2, ey = c.y + c.dy * 2, opts = [];
  for (const [i, j] of tilesIn(ex - 6, ey - 6, ex + 6, ey + 6)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) {
      if (r === c.r || !CAR_CLS.has(r.cls) || r.flags & 2) continue;
      const q = project(r.pts, ex, ey); if (q.dist > 4) continue;
      const dot = q.dx * c.dx + q.dy * c.dy, dirn = dot >= 0 ? 1 : -1;
      if (Math.abs(dot) < 0.25) { // a turn: only from the very end of the street
        for (const dn of [1, -1]) { const left = dn > 0 ? r.len - q.d : q.d; if (left > 15) opts.push({ r, d: q.d, dirn: dn, w: 0.5 }); }
        continue;
      }
      const left = dirn > 0 ? r.len - q.d : q.d;
      if (left > 6) opts.push({ r, d: q.d, dirn, w: Math.abs(dot) * 3 + (r.cls === c.r.cls ? 1 : 0) });
    }
  }
  if (!opts.length) return false;
  let sum = opts.reduce((a, o) => a + o.w, 0), k = Math.random() * sum, o = opts[0];
  for (const q of opts) { k -= q.w; if (k <= 0) { o = q; break; } }
  c.r = o.r; c.d = o.d; c.dirn = o.dirn; c.lane = Math.max(1.2, o.r.w / 4);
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
    const ctrl = p.kind === 'crossing_sig' ? controllersOf(t).find(c => Math.hypot(c.x - p.x, c.y - p.y) < 45) : null;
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
      else go = !life.cars.some(c => { const ex = w.cr.x - c.x, ey = w.cr.y - c.y, d = Math.hypot(ex, ey); return d < 22 && (ex * c.dx + ey * c.dy) > 2 && c.v > 1; });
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
export function drawSign(ctx, s) {
  const { x, y } = s, H = 2.6;
  ctx.fillStyle = '#7d848b'; ctx.fillRect(x - 0.05, y - H * K, 0.1, H * K);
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
  ctx.fillStyle = '#111'; const m = s.kind === 'ped_r' ? 1 : -1; // the walking man, mirrored on the far side
  ctx.fillRect(sx + 0.3, sy + 0.24, 0.06, 0.06); ctx.fillRect(sx + 0.29, sy + 0.31, 0.06, 0.13);
  ctx.fillRect(sx + 0.32 + 0.04 * m, sy + 0.44, 0.04, 0.1); ctx.fillRect(sx + 0.3 - 0.05 * m, sy + 0.44, 0.04, 0.1);
  ctx.fillStyle = '#f2f6f9'; ctx.fillRect(sx - 0.04, sy - 0.1, 0.72, 0.07); // snow cap
}
