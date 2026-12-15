// Mini KR: a player who left the game out in the city goes on living from there. The server keeps the last spot and
// moment (worker/presence.js: mode 'away', or a player who simply stopped reporting); from that, every client plays
// the same way home: near home — walking there along the pavements (the routine.js pedestrian graph); far, or when
// they left on board — standing at the stop for a few minutes, then a marshrutka ride home (out of sight). Home again,
// the daily routine (kr/routine.js) takes over. A function of the spot, the moment and the map: everybody sees the same.
import { getTile, requestTile, tilesIn } from './data.js';
import { Graph } from './routine.js';

const WALK = 1.3, NEAR = 1800, RIDE = 7; // m/s on foot; on foot up to 1.8 km; the marshrutka, stops included
const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

async function loadAround(x, y, R) {
  const wait = [];
  for (const [i, j] of tilesIn(x - R, y - R, x + R, y + R)) if (!getTile(i, j)) { const p = requestTile(i, j); if (p && p.then) wait.push(p); }
  if (wait.length) await Promise.all(wait);
}
function posAt(P, t) {
  if (t <= 0) return { x: P[0][0], y: P[0][1], dx: 0, dy: 1, moving: false };
  let lo = 0, hi = P.length - 1;
  if (t >= P[hi][2]) return { x: P[hi][0], y: P[hi][1], dx: 0, dy: 1, moving: false };
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][2] <= t) lo = m; else hi = m; }
  const a = P[lo], b = P[hi], k = (t - a[2]) / Math.max(1e-6, b[2] - a[2]);
  if (a[0] === b[0] && a[1] === b[1]) return { x: a[0], y: a[1], dx: 0, dy: 1, moving: false };
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: b[0] - a[0], dy: b[1] - a[1], moving: true };
}

export class Away {
  constructor() { this.plans = new Map(); this.queue = []; this.building = false; }
  // rec: { n, x, y, t0 (ms, this clock), was: 'walk'|'wait'|'ride'|'car' }; h: the home ({ ex, ey, nx, ny })
  // -> null (home: the routine shows them) | { hidden: true, text } | { x, y, dir, step, text }
  at(rec, h, now) {
    if (!h || h.ex == null) return null;
    const G = rec.goal, door = G ? { x: G.x, y: G.y } : { x: h.ex + (h.nx || 0) * 2.2, y: h.ey + (h.ny || 0) * 2.2 }; // "Дойти и ждать": on to the goal, not home
    const key = rec.n + '|' + (rec.ts ?? rec.t0) + '|' + rec.x + '|' + rec.y + (G ? '|' + G.x + '|' + G.y : ''); // the server's ts, so every viewer waits as long
    let P = this.plans.get(key);
    if (!P) {
      const D = Math.hypot(rec.x - door.x, rec.y - door.y), far = rec.was === 'ride' || D > NEAR;
      P = { D, far, st: far ? 'ok' : 'new' };
      if (far) { P.wait = rec.was === 'ride' ? 0 : 90 + hash(key) % 200; P.T = P.wait + D / RIDE + 40; }
      if (D < 12) { P.st = 'ok'; P.far = false; P.P = [[rec.x, rec.y, 0], [door.x, door.y, D / WALK]]; P.T = D / WALK; }
      this.plans.set(key, P);
      if (this.plans.size > 1200) this.plans.delete(this.plans.keys().next().value);
    }
    const t = (now - rec.t0) / 1000;
    if (P.st === 'new') { P.st = 'wait'; this.queue.push(() => this.plan(rec, door, P).catch(e => { P.st = 'fail'; throw e; })); this.work(); }
    const L = G && G.l ? G.l : '', to = G ? (L ? ': ' + L : ' по делам') : ' домой';
    if (P.st === 'wait' || P.st === 'fail') { // the way is being worked out (or there is none): they stand where they were for now
      if (P.st === 'fail' && t > P.D / WALK + 30) return G ? { x: door.x, y: door.y, dir: 'down', step: 0, text: 'ждёт на месте' + (L ? ': ' + L : '') } : null;
      return { x: rec.x, y: rec.y, dir: 'down', step: 0, text: G ? 'собирается в путь' : 'собирается домой' };
    }
    if (t > P.T) return G ? { x: door.x, y: door.y, dir: 'down', step: 0, text: 'ждёт на месте' + (L ? ': ' + L : '') } : null; // the presence row ages out after 3 h: then home
    if (P.far) {
      if (t < P.wait) return { x: rec.x, y: rec.y, dir: 'down', step: 0, text: 'ждёт маршрутку' + (G ? '' : ' домой') };
      return { hidden: true, text: 'едет на маршрутке' + to };
    }
    const p = posAt(P.P, t), step = p.moving ? Math.floor(now / 200) % 4 : 0;
    return { x: p.x, y: p.y, dir: p.moving ? dirOf(p.dx, p.dy) : 'down', step, text: 'идёт' + to };
  }
  work() {
    if (this.building || !this.queue.length) return;
    this.building = true;
    const job = this.queue.shift();
    Promise.resolve(job()).catch(e => { console.warn('away plan', e); }).finally(() => { this.building = false; this.work(); });
  }
  async plan(rec, door, P) {
    const cx = (rec.x + door.x) / 2, cy = (rec.y + door.y) / 2, R = Math.min(1100, P.D / 2 + 90);
    await loadAround(cx, cy, R + 40);
    const G = new Graph(cx, cy, R), it = G.build();
    for (let done = false; !done;) {
      const s0 = performance.now();
      while (performance.now() - s0 < 5) if (it.next().done) { done = true; break; }
      if (!done) await new Promise(r => setTimeout(r, 0));
    }
    const a = G.anchor('a', rec.x, rec.y), b = G.anchor('b', door.x, door.y);
    const ids = a >= 0 && b >= 0 ? G.path(a, b) : null;
    const pts = [[rec.x, rec.y, 0]];
    const add = (x, y, pause = 0) => { const L = pts[pts.length - 1]; let t = L[2] + Math.hypot(x - L[0], y - L[1]) / WALK; if (pause) { pts.push([L[0], L[1], L[2] + pause]); t += pause; } pts.push([x, y, t]); };
    add(rec.x, rec.y, 4); // a moment to set off
    if (ids) for (let k = 0; k < ids.length; k++) add(G.X[ids[k]], G.Y[ids[k]], k && G.isCross(ids[k - 1], ids[k]) ? 2.5 : 0);
    else if (P.D < 60) add(door.x, door.y);
    else { P.st = 'fail'; return; }
    add(door.x, door.y);
    P.P = pts; P.T = pts[pts.length - 1][2]; P.st = 'ok';
  }
}
