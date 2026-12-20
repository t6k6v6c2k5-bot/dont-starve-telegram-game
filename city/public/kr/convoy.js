// The New Year motor rally (автопробіг). An admin starts it (public/admin.html → /api/adm/convoy); every viewer plays
// the same column from the start time: decorated cars between police escorts gather on вул. Віталія Матусевича by the
// Kozak Rih monument, stand 20 s with the hazard lights on, then drive to the 44th kvartal along kr/convoy_route.json
// (tools/convoy-route.mjs: the right-hand lane of the real roads, corners rounded like a turning car).
// The column is simulated once when the rally is seen (car following on one lane, a fixed step, seeded models and
// decorations), so it is the same for everyone and a frame costs only an interpolation. Traffic around it yields:
// life.convoy.gate() holds cars short of its path while the police close the way, cars ahead in its lane leave it,
// people wait at the crossings (kr/traffic.js), and the column is solid for everyone else's car following.
import { drawVehicle } from './vehicles.js';
import { makeDecor, drawDecor, drawDecorLights } from './convoydecor.js';
import { bodyPhysics } from './physics.js';
import { CAR_MODELS, MODEL_DIMS, roofOf } from './cars.js';
import { ASSET_V } from './assetv.js';

const K = 0.8, DT = 0.1, REC = 0.5, GATHER = 20, STAND = 20, FADE = 2.5, STOP_FADE = 2;
const V_CRUISE = 10, A_LAT = 1.3, V_MIN = 3.2, A_MAX = 1.0, B_COMF = 1.5, B_MAX = 4, S0 = 2.6, T_HEAD = 0.5, B_PLAN = 0.8;
const WIN_AHEAD = 120, WIN_BEHIND = 8; // the stretch the police keep closed: from the last car to 120 m ahead of the first
const PART = ['lanos', 'aveo', 'vaz', 'octavia', 'passat', 'logan', 'tucson', 'niva', 'tavria', 'prius', 'lanos', 'vaz', 'octavia', 'logan'];
const COLS = ['#c8102e', '#f2f4f5', '#1c1f24', '#b9c0c6', '#1f4f9a', '#8e1f2a', '#e7e1d2', '#2f6b3f', '#d9a21b', '#5d2d48', '#0f6c8c', '#c9ced3', '#7a1418', '#e9ecef'];

const mulberry = a => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const wrap = a => a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;

// ---- the route: 2 m samples, unit tangents, the speed a car can take each point at, the turn ahead (indicators)
function prepRoute(j) {
  const p = j.pts, n = p.length >> 1, X = new Float64Array(n), Y = new Float64Array(n), Z = new Float32Array(n), HX = new Float32Array(n), HY = new Float32Array(n), A = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = p[2 * i]; Y[i] = p[2 * i + 1]; Z[i] = j.z ? j.z[i] : 0; }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X[b] - X[a], dy = Y[b] - Y[a], L = Math.hypot(dx, dy) || 1; HX[i] = dx / L; HY[i] = dy / L; A[i] = Math.atan2(dy, dx); }
  const vcap = new Float32Array(n), turn = new Int8Array(n), blink = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3), k = Math.abs(wrap(A[b] - A[a])) / Math.max(2, (b - a) * 2);
    vcap[i] = Math.max(V_MIN, Math.min(V_CRUISE, Math.sqrt(A_LAT / Math.max(1e-5, k))));
    const c = Math.max(0, i - 5), d = Math.min(n - 1, i + 5), dh = wrap(A[d] - A[c]);
    turn[i] = Math.abs(dh) > 0.35 ? (dh > 0 ? 1 : -1) : 0; // y grows down: a positive heading change turns right
  }
  vcap[n - 1] = 0; // the finish: brake gently to a stop there
  for (let i = n - 2; i >= 0; i--) vcap[i] = Math.min(vcap[i], Math.sqrt(vcap[i + 1] * vcap[i + 1] + 2 * B_PLAN * 2));
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i; k < Math.min(n, i + 18) && !s; k++) s = turn[k]; blink[i] = s; } // signal 36 m before the turn and through it
  const L2 = new Float32Array(n), room = new Float32Array(n); // the second lane's offset (m, to the right) and how much of it is left ahead
  if (j.l2) for (let i = 0; i < n; i++) L2[i] = j.l2[i] / 10;
  for (let i = n - 1; i >= 0; i--) room[i] = L2[i] ? (i < n - 1 ? room[i + 1] : 0) + 2 : 0;
  const grid = new Map();
  for (let i = 0; i < n; i++) { const key = Math.floor(X[i] / 16) * 4096 + Math.floor(Y[i] / 16); let l = grid.get(key); if (!l) grid.set(key, l = []); l.push(i); }
  return { n, X, Y, Z, HX, HY, vcap, blink, grid, L2, room, L: (n - 1) * 2, names: j.names || [] };
}
const sampleAt = (R, s) => Math.max(0, Math.min(R.n - 1.0001, s / 2));
function nearest(R, x, y, r) { // the closest route sample within r metres, or -1
  const cx = Math.floor(x / 16), cy = Math.floor(y / 16); let best = -1, bd = r * r;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = R.grid.get((cx + i) * 4096 + cy + j); if (l) for (const k of l) { const dx = R.X[k] - x, dy = R.Y[k] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = k; } } }
  return best;
}

// ---- the column: a patrol car ahead, the participants, a patrol car behind
function fleet(n, seed) {
  const R = mulberry(seed * 2654435761 + 17), F = [];
  const cop = (lights) => ({ type: 'police', model: 'prius', len: MODEL_DIMS.prius[0], seed: (CAR_MODELS.indexOf('prius') + 16 * (1 + (R() * 50 | 0))) << 3, lights, col: '#f6f8f9' });
  F.push(cop('redblue'));
  for (let i = 0; i < n; i++) {
    const model = PART[R() * PART.length | 0], mi = CAR_MODELS.indexOf(model);
    const d = makeDecor(R, i === 0);
    F.push({ type: undefined, model, len: MODEL_DIMS[model][0], seed: (mi + CAR_MODELS.length * (1 + (R() * 900 | 0))) << 3 | (R() * 8 | 0), col: COLS[R() * COLS.length | 0], decor: d });
  }
  F.push(cop('redblue'));
  return F;
}

// IDM along the route: everyone keeps the speed the road allows (vcap: corners, the finish) and a safe gap to the car ahead
// in its lane. Where the road has a second lane in our direction (R.L2) the column rides two abreast, staggered: every
// other participant pulls out to the right-hand lane and closes up beside the car ahead, the patrol cars straddle both
// lanes to hold them. Before the second lane ends the whole column falls back into single file: the gaps open first
// (everyone keeps its distance to the car before it in the line, whatever its lane), then the outer cars pull back in.
const LANE_IN = 170, LANE_OUT = 150, LAT_V = 1.1, LAT_A = 0.6, OVERLAP = 2.3, STAGGER = 4;
function simulate(R, F) {
  const N = F.length, s = new Float64Array(N), v = new Float64Array(N), lat = new Float64Array(N), lv = new Float64Array(N), W = new Uint8Array(N);
  let q = 6; for (let k = N - 1; k > 0; k--) q += (F[k].len + F[k - 1].len) / 2 + S0; // the queue's length behind the first car
  s[0] = Math.min(R.L * 0.5, q); for (let k = 1; k < N; k++) s[k] = s[k - 1] - (F[k].len + F[k - 1].len) / 2 - S0;
  const end = R.L - 0.5, at = (A, x) => { const f = sampleAt(R, x), i = f | 0, u = f - i; return A[i] + (A[Math.min(R.n - 1, i + 1)] - A[i]) * u; };
  const recS = [], recV = [], recL = [], every = Math.round(REC / DT), sqAB = 2 * Math.sqrt(A_MAX * B_COMF);
  const idm = (k, j, gap, vk) => -A_MAX * ((S0 + Math.max(0, vk * T_HEAD + vk * (vk - v[j]) / sqAB)) / Math.max(0.1, gap)) ** 2;
  let t = 0, tick = 0, leadStop = -1;
  for (; t < 5400; tick++, t = tick * DT) {
    if (tick % every === 0) { for (let k = 0; k < N; k++) { recS.push(s[k]); recV.push(v[k]); recL.push(lat[k]); } }
    if (t >= GATHER) for (let k = 0; k < N; k++) {
      const vk = v[k], room = at(R.room, s[k]), l2 = R.L2[Math.round(sampleAt(R, s[k]))];
      W[k] = (k ? W[k - 1] : 1) && (W[k] ? room > LANE_OUT : room > LANE_IN && vk > 2) ? 1 : 0; // two abreast only behind a car that is
      const cop = F[k].type === 'police', out = !cop && (k & 1) === 0; // participants 2, 4, ... (k even) take the outer lane
      // the lane it wants: in, out, or (a patrol car) astride; back in only once the gap ahead is open, or when the lane ends
      let tgt = W[k] ? (cop ? l2 / 2 : out ? l2 : 0) : 0;
      if (!W[k] && lat[k] > 0.05 && k && room > 60) { const g = s[k - 1] - s[k] - (F[k].len + F[k - 1].len) / 2; if (g < S0 + vk * T_HEAD * 0.8) tgt = lat[k]; }
      const d = tgt - lat[k], want = vk > 1.5 ? Math.sign(d) * Math.min(LAT_V, Math.sqrt(2 * LAT_A * 0.8 * Math.abs(d))) : 0;
      lv[k] += Math.max(-LAT_A * DT, Math.min(LAT_A * DT, want - lv[k])); lat[k] = Math.max(0, lat[k] + lv[k] * DT);
      if (lat[k] === 0 && lv[k] < 0) lv[k] = 0;
      // the car it follows: in single file the one before it; two abreast the nearest ahead that shares its lane
      let ld = -1;
      if (k) { if (!W[k]) ld = k - 1; else for (let j = k - 1; j >= 0; j--) if (Math.abs(lat[j] - lat[k]) < OVERLAP) { ld = j; break; } }
      const v0 = k ? at(R.vcap, s[k]) * 1.15 + 0.3 : Math.max(0.3, at(R.vcap, s[k])); // the others may go a little faster to close up
      let a = vk <= v0 ? A_MAX * (1 - (vk / Math.max(0.1, v0)) ** 4) : -Math.min(B_MAX, (vk - v0) * 1.5 + 0.3);
      if (ld >= 0) a += idm(k, ld, s[ld] - s[k] - (F[k].len + F[ld].len) / 2, vk);
      if (k && ld !== k - 1) a -= A_MAX * ((1 + vk * 0.2) / Math.max(0.1, s[k - 1] - s[k] - STAGGER)) ** 2; // staggered: never level with the car beside
      a = Math.max(-B_MAX, Math.min(A_MAX, a));
      v[k] = Math.max(0, vk + a * DT); s[k] += v[k] * DT;
      if (k) { // never into the car ahead, never past the one before it in the line
        let mx = s[k - 1] - STAGGER + 1; if (ld >= 0) mx = Math.min(mx, s[ld] - (F[k].len + F[ld].len) / 2 - 1.2);
        if (s[k] > mx) { s[k] = mx; v[k] = Math.min(v[k], v[ld >= 0 ? ld : k - 1]); }
      } else if (s[0] >= end) { s[0] = end; v[0] = 0; if (leadStop < 0) leadStop = t; }
    }
    if (leadStop >= 0 && t > leadStop + 2 && v.every(x => x < 0.01) && lat.every(x => x < 0.01)) break;
  }
  for (let k = 0; k < N; k++) { recS.push(s[k]); recV.push(0); recL.push(lat[k]); }
  return { N, S: Float32Array.from(recS), V: Float32Array.from(recV), Lt: Float32Array.from(recL), ns: recS.length / N, tDrive: t, tEnd: t + STAND, s0: Float64Array.from({ length: N }, (_, k) => recS[k]) };
}

// ---- the rally as the page sees it
export class Convoy {
  constructor(o) { this.o = o; this.ev = null; this.sim = null; this.R = null; this.cars = []; this.active = false; this.pollT = 0; this.follow = false; this.key = ''; this.life = null; this.skew = 0; this.ui(); }
  ui() {
    const b = document.createElement('button'); b.id = 'convoyPill'; b.className = 'panel'; b.hidden = true; b.textContent = '🎄 Новогодний автопробег'; document.body.appendChild(b);
    const st = document.createElement('style'); st.textContent = '#convoyPill{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--top, 0px) + 64px);padding:7px 14px;border-radius:999px;font-size:13px;font-weight:600;box-shadow:var(--sh);z-index:6;white-space:nowrap}#convoyPill.on{background:#c8102e;color:#fff}body.ctl #convoyPill{top:calc(var(--top, 0px) + 104px)}'; document.head.appendChild(st);
    b.onclick = () => { if (this.follow) { this.stopFollow(); return; } const h = this.cars[this.cars.length >> 1]; if (!h) return; this.follow = true; b.classList.add('on'); b.textContent = '🎄 Автопробег · не следить ✕'; this.o.fly(h.x, h.y, Math.max(this.o.cam.z, 5)); };
    this.pill = b;
  }
  stopFollow() { if (!this.follow) return; this.follow = false; this.pill.classList.remove('on'); this.pill.textContent = '🎄 Новогодний автопробег'; }
  async poll() {
    const dbg = new URLSearchParams(location.search).get('convoy'); // ?convoy=n,seed,seconds-in: a local preview without the server
    if (dbg) { if (!this.ev) { const [n, seed, t] = dbg.split(',').map(Number); this.ev = { start: Date.now() - (t || 0) * 1000, n: n || 30, seed: seed || 1 }; } if (!this.R) this.R = prepRoute(await (await fetch('kr/convoy_route.json?v=' + ASSET_V)).json()); return; }
    const seq = this.seq = (this.seq || 0) + 1, t0 = Date.now();
    try {
      const r = await fetch('/api/convoy', { cache: 'no-store' }); if (!r.ok || seq !== this.seq) return; const j = await r.json(); if (seq !== this.seq || !j) return; // a late answer never overrides a newer one
      if (j.now) { const sk = j.now - (t0 + Date.now()) / 2; this.skew = this.skew == null || Math.abs(sk - this.skew) > 3000 ? sk : this.skew + (sk - this.skew) * 0.25; } // half the round trip; small jitter eased in
      if (j.start) this.ev = j;
      else if (this.ev && !this.ev.stop) this.ev = { ...this.ev, stop: j.now || Date.now() + (this.skew || 0) }; // gone on the server between two polls: fade out, never pop
    } catch { /* offline: keep what we have */ }
    if (this.ev && !this.R) { try { this.R = prepRoute(await (await fetch('kr/convoy_route.json?v=' + ASSET_V)).json()); } catch (e) { console.warn('convoy route', e); this.ev = null; } }
  }
  // per frame: where every car of the column is (t: seconds since the start, by the clock every viewer shares)
  step(dt, life) {
    this.life = life;
    this.pollT -= dt; if (this.pollT <= 0) { this.pollT = this.ev ? 8 : 15; this.poll(); }
    const ev = this.ev, now = Date.now() + (this.skew || 0); // the server's clock: every viewer at the same moment of the rally
    if (!ev || !this.R) return this.off(life);
    const key = ev.start + ':' + ev.n + ':' + ev.seed;
    if (this.key !== key) { this.key = key; this.F = fleet(ev.n, ev.seed); this.sim = simulate(this.R, this.F); this.cars = this.F.map((f, k) => ({ ...f, convoy: true, k, x: 0, y: 0, dx: 1, dy: 0, z: 0, v: 0, sp: V_CRUISE, roof: roofOf(f.model) })); }
    const t = (now - ev.start) / 1000, sim = this.sim;
    let fade = Math.min(1, Math.max(0, t / FADE));
    if (t > sim.tEnd) fade = Math.min(fade, 1 - (t - sim.tEnd) / FADE);
    if (ev.stop) fade = Math.min(fade, 1 - (now - ev.stop) / 1000 / STOP_FADE);
    if (t < 0 || fade <= 0) { if (fade <= 0 && (ev.stop || t > sim.tEnd)) this.ev = null; return this.off(life); }
    const R = this.R, N = sim.N, f = Math.min(sim.ns - 1.0001, t / REC), i0 = f | 0, u = f - i0, u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    let sHead = -1e9, sTail = 1e9;
    for (let k = 0; k < N; k++) {
      const c = this.cars[k], a = i0 * N + k, b = a + N;
      const s0 = sim.S[a], s1 = sim.S[b], v0 = sim.V[a], v1 = sim.V[b];
      // Bound both Hermite tangents to keep rounded, near-stationary samples monotone.
      const limit = 3 * (s1 - s0);
      const s = Math.min(s1, Math.max(s0, h00 * s0 + h10 * Math.min(limit, REC * v0) + h01 * s1 + h11 * Math.min(limit, REC * v1))), v = v0 + (v1 - v0) * u, acc = (v1 - v0) / REC;
      // the body follows its path: the heading from a point behind to a point ahead of the centre
      // shifted across to its lane, turned into the lane change by the sideways speed
      const pa = this.at(s - 1.3), pb = this.at(s + 1.3), tx = (pb[0] - pa[0]), ty = (pb[1] - pa[1]), L = Math.hypot(tx, ty) || 1, hx = tx / L, hy = ty / L;
      const la = sim.Lt[a] + (sim.Lt[b] - sim.Lt[a]) * u, lr = (sim.Lt[b] - sim.Lt[a]) / REC, yaw = Math.atan2(lr, Math.max(v, 1.5)), cy = Math.cos(yaw), sy = Math.sin(yaw);
      c.x = (pa[0] + pb[0]) / 2 - hy * la; c.y = (pa[1] + pb[1]) / 2 + hx * la; c.dx = hx * cy - hy * sy; c.dy = hy * cy + hx * sy; c.lat = la;
      c.z = (pa[2] + pb[2]) / 2; c.v = v; c.s = s; c.fade = fade;
      const moving = t >= GATHER && t < sim.tDrive + 1;
      bodyPhysics(c, dt, { steer: false, kind: c.type === 'police' ? 'police' : 'car' });
      c.blink = c.type !== 'police' && (!moving || t > sim.tDrive) ? 2 : v > 0.5 || moving ? R.blink[Math.round(sampleAt(R, s))] : 0; // hazards while they stand, the indicator before a turn
      c.brake = moving && (acc < -0.35 || v < 0.3);
      sHead = Math.max(sHead, s); sTail = Math.min(sTail, s);
    }
    this.sHead = sHead; this.sTail = sTail; this.active = true; this.pill.hidden = false;
    if (this.follow) { const m = this.cars[N >> 1], cam = this.o.cam, k = Math.min(1, dt * 1.5); cam.x += (m.x - cam.x) * k; cam.y += (m.y - cam.y) * k; }
    // the window the police hold, as a bounding box for a quick reject
    const i0w = Math.max(0, Math.floor((sTail - WIN_BEHIND) / 2)), i1w = Math.min(R.n - 1, Math.ceil((sHead + WIN_AHEAD) / 2));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = i0w; i <= i1w; i += 4) { x0 = Math.min(x0, R.X[i]); x1 = Math.max(x1, R.X[i]); y0 = Math.min(y0, R.Y[i]); y1 = Math.max(y1, R.Y[i]); }
    this.bb = [x0 - 50, y0 - 50, x1 + 50, y1 + 50];
    life.convoy = this;
  }
  off(life) { if (this.active) { this.active = false; this.pill.hidden = true; this.stopFollow(); } if (life && life.convoy === this) life.convoy = null; }
  at(s) { const R = this.R, f = sampleAt(R, s), i = f | 0, u = f - i, j = Math.min(R.n - 1, i + 1); return [R.X[i] + (R.X[j] - R.X[i]) * u, R.Y[i] + (R.Y[j] - R.Y[i]) * u, R.Z[i] + (R.Z[j] - R.Z[i]) * u]; }
  get solid() { return this.active ? this.cars : null; }
  inWin(i) { const s = i * 2; return s >= this.sTail - WIN_BEHIND && s <= this.sHead + WIN_AHEAD; }
  // what a car of the city's traffic does about the column (kr/traffic.js): a distance to stand at, -1 to leave the road
  // (it is in the column's lane ahead of it), or null
  gate(c) {
    if (!this.active || c.convoy) return null;
    const bb = this.bb; if (c.x < bb[0] || c.x > bb[2] || c.y < bb[1] || c.y > bb[3]) return null;
    const R = this.R, j = nearest(R, c.x, c.y, 8.5);
    if (j >= 0 && this.inWin(j)) {
      const dot = c.dx * R.HX[j] + c.dy * R.HY[j], lat = (c.x - R.X[j]) * -R.HY[j] + (c.y - R.Y[j]) * R.HX[j], l2 = R.L2[j]; // lat: to the right of the column's lane
      if (dot > 0.6 && (Math.abs(lat) < 2.3 || (l2 && lat > 0 && lat < l2 + 2.3))) return j * 2 <= this.sTail - 2 ? null : j * 2 < this.sHead + 6 ? -2 : l2 ? -3 : -1; // in its lanes: ahead of the column it moves over (-1) or, where the column takes both lanes, pulls off (-3); amid the column (it came out of a yard) it is gone at once (-2); behind, it just follows
      if (dot < -0.6) return null; // the oncoming lane
    }
    for (let d = 2; d <= 40; d += 2) { // heading into its path: stop short of it while the police hold the junction
      const k = nearest(R, c.x + c.dx * d, c.y + c.dy * d, 3.6); if (k < 0) continue;
      if (!this.inWin(k)) return null;
      if (Math.abs(c.dx * R.HX[k] + c.dy * R.HY[k]) > 0.85) continue; // alongside it (the next lane, the other way)
      return Math.max(0, d - 4.6 - R.L2[k]); // short of both its lanes
    }
    return null;
  }
  near(x, y) { if (!this.active) return false; const bb = this.bb; if (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3]) return false; const k = nearest(this.R, x, y, 9); return k >= 0 && this.inWin(k); }
  // frame items (app.js): each car with its decorations; the bulbs glow on the light layer at night
  items(items, inV, night, time) {
    if (!this.active) return;
    const now = performance.now() / 1000;
    for (const c of this.cars) if (inV(c.x, c.y, 12)) items.push({ y: c.y, fn: ctx => this.draw(ctx, c, night, now), lit: night > 0.05 && c.decor ? lc => this.light(lc, c, night, now) : null });
  }
  draw(ctx, c, night, now) {
    ctx.save(); if (c.z) ctx.translate(0, -c.z * K); if (c.fade < 1) ctx.globalAlpha = Math.max(0, c.fade);
    drawVehicle(ctx, c, night, now);
    if (c.decor) { const m = ctx.getTransform(); ctx.translate(c.sbx || 0, (c.sby || 0) - (c.sbz || 0) * K); drawDecor(ctx, c, now, Math.hypot(m.a, m.b), night); } // on the body, which rides its springs
    ctx.restore();
  }
  light(lc, c, night, now) {
    lc.save(); const m = lc.getTransform(); if (c.fade < 1) lc.globalAlpha *= Math.max(0, c.fade);
    lc.translate(c.sbx || 0, (c.sby || 0) - (c.sbz || 0) * K - (c.z || 0) * K);
    drawDecorLights(lc, c, now, Math.hypot(m.a, m.b), Math.min(1, night * 1.3)); lc.restore();
  }
}
// for tests (tools, Playwright): the pure parts
export const _test = { prepRoute, fleet, simulate, GATHER };
