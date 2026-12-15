// Mini KR: your own car. A player who has one (the `cars` table, worker/presence.js) finds it parked in the yard;
// "Гулять" -> walk up to it -> "В машину" and you drive it with the stick: the stick points where to go, how far you
// push it is the gas; pull it the other way to brake and then back up. The car keeps to the carriageways, the yard
// drives and the car parks (never into a house, a park or onto a pavement), and stops short of other cars; the city
// traffic sees it too and waits behind it (life.solid, kr/traffic.js). "Припарковаться" leaves it where it stands, for
// everybody: the position goes to the server with the presence reports (mode 'car').
import { getTile, tilesIn } from './data.js';
import { project } from './traffic.js';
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
      if (FOOT.has(r.cls) || (r.flags & 2)) continue;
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
  if (inHouse(x, y)) return false;
  return !!roadAt(x, y, 1.2) || inParking(x, y); // a little over the kerb: the yards' parking pockets are rarely mapped
}
// the street the car is on, for the status line
export function streetAt(x, y) { const r = roadAt(x, y, 1); return r ? { name: r.name || '', main: MAIN.has(r.cls), cls: r.cls } : null; }
// where a car can stand near (x, y): the nearest drivable spot (the yard drive by the entrance)
export function parkSpot(x, y, R = 45) {
  for (let r = 0; r <= R; r += 1) for (let k = 0; k < Math.max(1, Math.round(r * 1.5)); k++) {
    const a = k / Math.max(1, Math.round(r * 1.5)) * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (drivable(px, py)) {
      let dx = 1, dy = 0; const rd = roadAt(px, py, 1); if (rd) { const q = project(rd.pts, px, py); dx = q.dx; dy = q.dy; }
      return { x: px, y: py, dx, dy };
    }
  }
  return null;
}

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
  step(dt, joy, others) {
    let want = 0, turn = 0;
    const m = joy ? Math.min(1, Math.hypot(joy.x, joy.y)) : 0;
    const st = streetAt(this.x, this.y); this.lim = st && st.main ? VMAX : st && st.cls === 'res' ? VMAX * 0.75 : VYARD; // the yard drives and car parks: 20 km/h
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
    this.sync();
    // move, unless the bonnet (or the boot) would hit a house, leave the road, or touch another car
    const s = this.v * dt, nx = this.x + this.dx * s, ny = this.y + this.dy * s, sg = this.v >= 0 ? 1 : -1;
    const fx = nx + this.dx * 1.8 * sg, fy = ny + this.dy * 1.8 * sg;
    let hit = !drivable(nx, ny) || !drivable(fx, fy);
    if (!hit && others) for (const o of others) { const ex = o.x - fx, ey = o.y - fy; if (ex * ex + ey * ey < 4.4 && (o.x - this.x) * this.dx * sg + (o.y - this.y) * this.dy * sg > 0) { hit = true; break; } }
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
