// The New Year motor rally (автопробіг). An admin starts it (public/admin.html → /api/adm/convoy); every viewer plays
// the same column from the start time: decorated cars between police escorts gather on вул. Віталія Матусевича by the
// Kozak Rih monument, stand 20 s with the hazard lights on, then drive to the 44th kvartal along kr/convoy_route.json
// (tools/convoy-route.mjs: the right-hand lane of the real roads, corners rounded like a turning car).
// The column is simulated once when the rally is seen (car following on one lane, a fixed step, seeded models and
// decorations), so it is the same for everyone and a frame costs only an interpolation. Traffic around it yields:
// life.convoy.gate() holds cars short of its path while the police close the way, cars ahead in its lane leave it,
// people wait at the crossings (kr/traffic.js), and the column is solid for everyone else's car following.
import { drawVehicle, G, S, shade } from './vehicles.js';
import { CAR_MODELS, MODEL_DIMS, roofOf } from './cars.js';
import { ASSET_V } from './assetv.js';

const K = 0.8, DT = 0.1, REC = 0.5, GATHER = 20, STAND = 20, FADE = 2.5, STOP_FADE = 2;
const V_CRUISE = 10, A_LAT = 1.3, V_MIN = 3.2, A_MAX = 1.0, B_COMF = 1.5, B_MAX = 4, S0 = 2.6, T_HEAD = 0.8, B_PLAN = 0.8;
const WIN_AHEAD = 120, WIN_BEHIND = 8; // the stretch the police keep closed: from the last car to 120 m ahead of the first
const PART = ['lanos', 'aveo', 'vaz', 'octavia', 'passat', 'logan', 'tucson', 'niva', 'tavria', 'prius', 'lanos', 'vaz', 'octavia', 'logan'];
const COLS = ['#c8102e', '#f2f4f5', '#1c1f24', '#b9c0c6', '#1f4f9a', '#8e1f2a', '#e7e1d2', '#2f6b3f', '#d9a21b', '#5d2d48', '#0f6c8c', '#c9ced3', '#7a1418', '#e9ecef'];
const ROOF_Z = { tucson: 1.66, niva: 1.64, logan: 1.52, octavia: 1.47, passat: 1.47, tavria: 1.40, aveo: 1.50, vaz: 1.44, lanos: 1.43, prius: 1.49 };
const BULBS = [['#ff3b3b', '#ffd23f', '#3bd16f', '#3fa9ff', '#ff6ad5'], ['#fff1b8'], ['#7fd3ff', '#ffffff'], ['#ff3b3b', '#ffffff'], ['#ffd23f', '#ff8a2a']];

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
  const grid = new Map();
  for (let i = 0; i < n; i++) { const key = Math.floor(X[i] / 16) * 4096 + Math.floor(Y[i] / 16); let l = grid.get(key); if (!l) grid.set(key, l = []); l.push(i); }
  return { n, X, Y, Z, HX, HY, vcap, blink, grid, L: (n - 1) * 2, names: j.names || [] };
}
const sampleAt = (R, s) => Math.max(0, Math.min(R.n - 1.0001, s / 2));
function nearest(R, x, y, r) { // the closest route sample within r metres, or -1
  const cx = Math.floor(x / 16), cy = Math.floor(y / 16); let best = -1, bd = r * r;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = R.grid.get((cx + i) * 4096 + cy + j); if (l) for (const k of l) { const dx = R.X[k] - x, dy = R.Y[k] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = k; } } }
  return best;
}

// ---- the column: two patrol cars ahead, the participants, two behind
function fleet(n, seed) {
  const R = mulberry(seed * 2654435761 + 17), F = [];
  const cop = (lights) => ({ type: 'police', model: 'prius', len: MODEL_DIMS.prius[0], seed: (CAR_MODELS.indexOf('prius') + 16 * (1 + (R() * 50 | 0))) << 3, lights, col: '#f6f8f9' });
  F.push(cop('redblue'), cop('blue'));
  for (let i = 0; i < n; i++) {
    const model = PART[R() * PART.length | 0], mi = CAR_MODELS.indexOf(model);
    const d = { roof: ['tree', 'hat', 'bow', 'tree', 'hat', null, 'tree', 'bow'][R() * 8 | 0], garland: R() < 0.75, side: R() < 0.45, antlers: R() < 0.28, tinsel: R() < 0.4, flakes: R() < 0.3, pal: BULBS[R() * BULBS.length | 0], mode: R() * 3 | 0 };
    d.flags = !d.antlers && R() < 0.4;
    if (i === 0) { d.santa = true; d.roof = null; d.garland = true; d.flags = false; } // Дід Мороз waves from the first car
    if (!d.garland && !d.side && !d.roof && !d.antlers && !d.tinsel && !d.flags) d.garland = d.tinsel = true; // nobody comes undecorated
    F.push({ type: undefined, model, len: MODEL_DIMS[model][0], seed: (mi + CAR_MODELS.length * (1 + (R() * 900 | 0))) << 3 | (R() * 8 | 0), col: COLS[R() * COLS.length | 0], decor: d });
  }
  F.push(cop('blue'), cop('redblue'));
  return F;
}

// IDM along one lane: everyone keeps the speed the road allows (vcap: corners, the finish) and a safe gap to the car ahead
function simulate(R, F) {
  const N = F.length, s = new Float64Array(N), v = new Float64Array(N);
  let q = 6; for (let k = N - 1; k > 0; k--) q += (F[k].len + F[k - 1].len) / 2 + S0; // the queue's length behind the first car
  s[0] = Math.min(R.L * 0.5, q); for (let k = 1; k < N; k++) s[k] = s[k - 1] - (F[k].len + F[k - 1].len) / 2 - S0;
  const end = R.L - 0.5, cap = x => { const f = sampleAt(R, x), i = f | 0, u = f - i; return R.vcap[i] + (R.vcap[Math.min(R.n - 1, i + 1)] - R.vcap[i]) * u; };
  const recS = [], recV = [], every = Math.round(REC / DT), sqAB = 2 * Math.sqrt(A_MAX * B_COMF);
  let t = 0, tick = 0, leadStop = -1;
  for (; t < 5400; tick++, t = tick * DT) {
    if (tick % every === 0) { for (let k = 0; k < N; k++) { recS.push(s[k]); recV.push(v[k]); } }
    if (t >= GATHER) for (let k = 0; k < N; k++) {
      const v0 = k ? cap(s[k]) * 1.15 + 0.3 : Math.max(0.3, cap(s[k])), vk = v[k]; // the others may go a little faster to close up
      let a = vk <= v0 ? A_MAX * (1 - (vk / Math.max(0.1, v0)) ** 4) : -Math.min(B_MAX, (vk - v0) * 1.5 + 0.3);
      if (k) {
        const gap = s[k - 1] - s[k] - (F[k].len + F[k - 1].len) / 2, ss = S0 + Math.max(0, vk * T_HEAD + vk * (vk - v[k - 1]) / sqAB);
        a -= A_MAX * (ss / Math.max(0.1, gap)) ** 2;
      }
      a = Math.max(-B_MAX, Math.min(A_MAX, a));
      v[k] = Math.max(0, vk + a * DT); s[k] += v[k] * DT;
      if (k) { const mx = s[k - 1] - (F[k].len + F[k - 1].len) / 2 - 1.2; if (s[k] > mx) { s[k] = mx; v[k] = Math.min(v[k], v[k - 1]); } } // never into the car ahead
      else if (s[0] >= end) { s[0] = end; v[0] = 0; if (leadStop < 0) leadStop = t; }
    }
    if (leadStop >= 0 && t > leadStop + 2 && v.every(x => x < 0.01)) break;
  }
  for (let k = 0; k < N; k++) { recS.push(s[k]); recV.push(0); }
  return { N, S: Float32Array.from(recS), V: Float32Array.from(recV), ns: recS.length / N, tDrive: t, tEnd: t + STAND, s0: Float64Array.from({ length: N }, (_, k) => recS[k]) };
}

// ---- drawing: the decorations, laid on the car's own frame (a along it, b to its right, z up)
const glows = new Map();
function glowSprite(col) { // a soft light, made once per colour
  let c = glows.get(col); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, col); gr.addColorStop(0.25, col + 'cc'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  glows.set(col, c); return c;
}
function roofRing(c) { // the bulbs round the roof's edge, front to back and round
  if (c._ring) return c._ring;
  const r = c.roof, out = [], step = 0.27, z = r.z + 0.03;
  const edge = (a0, b0, a1, b1) => { const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / step)); for (let k = 0; k < n; k++) out.push([a0 + (a1 - a0) * k / n, b0 + (b1 - b0) * k / n, z]); };
  edge(r.f, -r.w, r.f, r.w); edge(r.f, r.w, r.r, r.w); edge(r.r, r.w, r.r, -r.w); edge(r.r, -r.w, r.f, -r.w);
  return (c._ring = out);
}
const bulbOn = (c, k, now) => { const m = c.decor.mode, t = now * (m === 1 ? 2 : 5); return m === 0 ? (k + Math.floor(t)) % 3 !== 0 : m === 1 ? (k + Math.floor(t)) % 2 === 0 : ((k * 7919 + Math.floor(now * 3) * 104729) % 5) > 1; };
function drawDecor(ctx, c, now, scr) {
  const d = c.decor, r = c.roof, P = (a, b, z) => S(G(c, a, b), z), pal = d.pal;
  const rightVis = c.dx > 0.02, leftVis = c.dx < -0.02, frontVis = c.dy > 0.02, sideB = rightVis ? 1 : leftVis ? -1 : 0;
  const line = (pts, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
  const dot = (p, col, s) => { ctx.fillStyle = col; ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); };
  if (scr < 7) { if (d.garland) for (let k = 0; k < 6; k++) dot(P(r.f + (r.r - r.f) * k / 5, (k & 1 ? 1 : -1) * r.w, r.z), pal[k % pal.length], 0.3); return; } // far away: a few coloured specks
  const am = (r.f + r.r) / 2, sway = Math.sin(now * 2.2 + c.seed) * 0.03 * Math.min(1, c.v / 4);
  if (d.tinsel && sideB) { // a gold or silver strand along the belt line
    const pts = [], col = c.seed & 1 ? '#e8c35a' : '#d9dee3';
    for (let k = 0; k <= 16; k++) { const a = r.front - 0.35 - (r.front - r.back - 0.7) * k / 16; pts.push(P(a, sideB * (r.bw + 0.02), r.belt - 0.06 - (k & 1) * 0.05)); }
    line(pts, col, 0.07);
    for (let k = 0; k < 16; k += 3) if ((k + Math.floor(now * 4)) % 4 === 0) dot(pts[k], '#fffbe6', 0.12);
  }
  if (d.flakes && sideB) for (const a of [0.55, -0.2, -0.95]) { // snowflake stickers on the doors
    const o = P(a, sideB * (r.side + 0.01), 0.62), R0 = 0.11; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.035; ctx.beginPath();
    for (let k = 0; k < 3; k++) { const t = k * Math.PI / 3, ex = Math.cos(t) * R0, ey = Math.sin(t) * R0 * 0.8; ctx.moveTo(o[0] - ex, o[1] - ey); ctx.lineTo(o[0] + ex, o[1] + ey); }
    ctx.stroke();
  }
  if (d.side && sideB) { // a garland in scallops under the side windows
    const pts = [], n = 9;
    for (let k = 0; k <= n * 2; k++) { const a = r.f + 0.35 - (r.f + 0.35 - r.r + 0.1) * k / (n * 2); pts.push(P(a, sideB * (r.bw + 0.03), r.belt + 0.02 - (k & 1) * 0.09)); }
    line(pts, '#24301f', 0.03);
    for (let k = 1; k < pts.length; k += 2) dot(pts[k], bulbOn(c, k, now) ? pal[(k >> 1) % pal.length] : shade(pal[(k >> 1) % pal.length], 0.45), 0.12);
  }
  if (d.antlers) { // reindeer antlers clipped to the front windows and a red nose on the grille
    for (const sd of [-1, 1]) {
      const b = sd * (r.w + 0.05), a = r.f - 0.05, z = r.z - 0.1, base = P(a, b, z), top = P(a - 0.05, b + sd * 0.06, z + 0.48 + sway);
      line([base, top], '#7a4b25', 0.07);
      line([P(a - 0.02, b + sd * 0.03, z + 0.22), P(a + 0.12, b + sd * 0.12, z + 0.38 + sway)], '#7a4b25', 0.05);
      line([P(a - 0.04, b + sd * 0.05, z + 0.36), P(a - 0.2, b + sd * 0.1, z + 0.52 + sway)], '#7a4b25', 0.05);
    }
    if (frontVis) { const n = P(r.front + 0.04, 0, 0.56); ctx.fillStyle = '#e0141e'; ctx.beginPath(); ctx.arc(n[0], n[1], 0.1, 0, 7); ctx.fill(); ctx.fillStyle = '#ff8a8a'; ctx.fillRect(n[0] - 0.05, n[1] - 0.06, 0.04, 0.03); }
  }
  if (d.flags) for (const sd of [-1, 1]) { // little blue-and-yellow flags on the rear windows, flapping with the speed
    const b = sd * (r.w + 0.08), base = P(r.r + 0.15, b, r.z - 0.25), top = P(r.r - 0.1, b, r.z + 0.42);
    line([base, top], '#3a3a3a', 0.035);
    const flap = Math.min(1, c.v / 5), up = [], dn = [];
    for (let k = 0; k <= 5; k++) { const u = k / 5, a = r.r - 0.1 - u * 0.46 * (0.55 + 0.45 * flap), w = Math.sin(now * 9 + u * 4 + sd) * 0.04 * flap * u, sag = (1 - flap) * u * 0.14; up.push(P(a, b + w, r.z + 0.42 - sag)); dn.push(P(a, b + w, r.z + 0.14 - sag)); }
    const mid = up.map((p, k) => [(p[0] + dn[k][0]) / 2, (p[1] + dn[k][1]) / 2]);
    ctx.fillStyle = '#1f5fc4'; ctx.beginPath(); up.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let k = mid.length - 1; k >= 0; k--) ctx.lineTo(mid[k][0], mid[k][1]); ctx.fill();
    ctx.fillStyle = '#ffd500'; ctx.beginPath(); mid.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let k = dn.length - 1; k >= 0; k--) ctx.lineTo(dn[k][0], dn[k][1]); ctx.fill();
  }
  if (d.roof === 'bow') { // gift ribbon over the roof, a big bow on top
    const rb = 0.13, quad = (q, f) => { ctx.fillStyle = f; ctx.beginPath(); q.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); };
    quad([P(r.f + 0.02, -rb, r.z + 0.01), P(r.f + 0.02, rb, r.z + 0.01), P(r.r - 0.02, rb, r.z + 0.01), P(r.r - 0.02, -rb, r.z + 0.01)], '#d3142a');
    quad([P(am - rb, -r.w - 0.03, r.z + 0.01), P(am + rb, -r.w - 0.03, r.z + 0.01), P(am + rb, r.w + 0.03, r.z + 0.01), P(am - rb, r.w + 0.03, r.z + 0.01)], '#d3142a');
    const o = P(am, 0, r.z + 0.16);
    ctx.fillStyle = '#b30f22'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(o[0] + sd * 0.22, o[1] - 0.02 + sway, 0.22, 0.13, sd * 0.35, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ff3346'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(o[0] + sd * 0.2, o[1] - 0.05 + sway, 0.13, 0.07, sd * 0.35, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#d3142a'; ctx.beginPath(); ctx.arc(o[0], o[1], 0.09, 0, 7); ctx.fill();
  }
  if (d.garland) { // the bulbs round the roof
    const ring = roofRing(c);
    ctx.strokeStyle = '#1e2a1b'; ctx.lineWidth = 0.025; ctx.beginPath(); ring.forEach((q, k) => { const p = P(q[0], q[1], q[2]); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); ctx.stroke();
    ring.forEach((q, k) => { const col = pal[k % pal.length]; dot(P(q[0], q[1], q[2]), bulbOn(c, k, now) ? col : shade(col, 0.45), 0.11); });
  }
  if (d.roof === 'tree') { // a small fir tied to the roof: three tiers, baubles, the star
    for (const da of [-0.22, 0.22]) line([P(am + da, -r.w - 0.02, r.z), P(am + da, r.w + 0.02, r.z)], '#2b2b2b', 0.03);
    const base = P(am, 0, r.z), top = P(am, 0, r.z + 1.05);
    ctx.fillStyle = '#4a3020'; ctx.fillRect(base[0] - 0.04, base[1] - 0.16, 0.08, 0.16);
    const tiers = [[0.13, 0.5, 0.42], [0.38, 0.75, 0.33], [0.62, 1.02, 0.23]];
    tiers.forEach(([z0, z1, hw], k) => {
      const b0 = P(am, 0, r.z + z0), tp = P(am, 0, r.z + z1);
      ctx.fillStyle = k & 1 ? '#1f6b3a' : '#195c31'; ctx.beginPath(); ctx.moveTo(tp[0] + sway, tp[1]); ctx.lineTo(b0[0] + hw, b0[1]); ctx.quadraticCurveTo(b0[0], b0[1] + 0.06, b0[0] - hw, b0[1]); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(240,246,250,.85)'; ctx.fillRect(b0[0] - hw * 0.8, b0[1] - 0.03, hw * 0.5, 0.025); // snow on the tier
    });
    [[0.3, -0.2, '#ff3b3b'], [0.25, 0.18, '#ffd23f'], [0.55, 0.1, '#3fa9ff'], [0.52, -0.12, '#ff6ad5'], [0.8, 0.05, '#ffd23f']].forEach(([z, dx, col]) => { const p = P(am, 0, r.z + z); dot([p[0] + dx, p[1]], col, 0.08); });
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, R0 = k & 1 ? 0.05 : 0.12; ctx.lineTo(top[0] + sway + Math.cos(a) * R0, top[1] - 0.06 + Math.sin(a) * R0); } ctx.closePath(); ctx.fill();
  }
  if (d.roof === 'hat') { // a giant Santa hat over the roof
    const o = P(am, 0, r.z + 0.02), tip = P(am - 0.55, 0, r.z + 0.85);
    ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.moveTo(o[0] - 0.42, o[1] - 0.05); ctx.quadraticCurveTo(o[0] - 0.3, o[1] - 0.7, tip[0] + sway * 3, tip[1] + 0.12); ctx.quadraticCurveTo(o[0] + 0.15, o[1] - 0.55, o[0] + 0.42, o[1] - 0.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9e0c24'; ctx.beginPath(); ctx.moveTo(o[0] + 0.1, o[1] - 0.1); ctx.quadraticCurveTo(o[0] + 0.05, o[1] - 0.45, tip[0] + sway * 3, tip[1] + 0.12); ctx.quadraticCurveTo(o[0] + 0.25, o[1] - 0.4, o[0] + 0.42, o[1] - 0.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.ellipse(o[0], o[1] - 0.04, 0.48, 0.14, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(tip[0] + sway * 3, tip[1] + 0.12, 0.11, 0, 7); ctx.fill();
  }
  if (d.santa) { // Дід Мороз through the sunroof, waving
    const o = P(am + 0.15, 0, r.z), wave = Math.sin(now * 5) * 0.5;
    ctx.fillStyle = '#c8102e'; ctx.fillRect(o[0] - 0.2, o[1] - 0.5, 0.4, 0.5);
    ctx.fillStyle = '#f7f7f2'; ctx.fillRect(o[0] - 0.2, o[1] - 0.08, 0.4, 0.08); ctx.fillRect(o[0] - 0.03, o[1] - 0.5, 0.06, 0.42);
    ctx.fillStyle = '#f1c7a8'; ctx.beginPath(); ctx.arc(o[0], o[1] - 0.66, 0.15, 0, 7); ctx.fill();
    ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.moveTo(o[0] - 0.15, o[1] - 0.64); ctx.quadraticCurveTo(o[0], o[1] - 0.28, o[0] + 0.15, o[1] - 0.64); ctx.fill();
    ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.moveTo(o[0] - 0.16, o[1] - 0.74); ctx.lineTo(o[0] + 0.16, o[1] - 0.74); ctx.lineTo(o[0] + 0.24, o[1] - 0.98); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7f7f2'; ctx.fillRect(o[0] - 0.17, o[1] - 0.77, 0.34, 0.05); ctx.beginPath(); ctx.arc(o[0] + 0.25, o[1] - 0.98, 0.05, 0, 7); ctx.fill();
    const sh = [o[0] + 0.18, o[1] - 0.42], hand = [sh[0] + 0.2 + Math.sin(wave) * 0.12, sh[1] - 0.32 - Math.cos(wave) * 0.06];
    line([sh, hand], '#c8102e', 0.1); ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.arc(hand[0], hand[1], 0.06, 0, 7); ctx.fill();
  }
}
function drawLights(c, now) { // at night: every lit bulb glows on the light layer
  const d = c.decor; if (!d) return null;
  return lc => {
    const r = c.roof, P = (a, b, z) => S(G(c, a, b), z), glow = (p, col, R0) => lc.drawImage(glowSprite(col), p[0] - R0, p[1] - R0, R0 * 2, R0 * 2);
    const ga = lc.globalAlpha; lc.globalAlpha = ga * 0.75 * Math.max(0, Math.min(1, c.fade ?? 1));
    if (c.z) lc.translate(0, -c.z * K);
    if (d.garland) roofRing(c).forEach((q, k) => { if (bulbOn(c, k, now)) glow(P(q[0], q[1], q[2]), d.pal[k % d.pal.length], 0.3); });
    const sideB = c.dx > 0.02 ? 1 : c.dx < -0.02 ? -1 : 0;
    if (d.side && sideB) for (let k = 1; k <= 18; k += 2) if (bulbOn(c, k, now)) { const a = r.f + 0.35 - (r.f + 0.35 - r.r + 0.1) * k / 18; glow(P(a, sideB * (r.bw + 0.03), r.belt - 0.07), d.pal[(k >> 1) % d.pal.length], 0.28); }
    if (d.roof === 'tree') glow(P((r.f + r.r) / 2, 0, r.z + 1.0), '#ffd23f', 0.6);
    if (d.antlers && c.dy > 0.02) glow(P(r.front + 0.04, 0, 0.56), '#ff2020', 0.35);
    if (c.z) lc.translate(0, c.z * K);
    lc.globalAlpha = ga;
  };
}

// ---- the rally as the page sees it
export class Convoy {
  constructor(o) { this.o = o; this.ev = null; this.sim = null; this.R = null; this.cars = []; this.active = false; this.pollT = 0; this.follow = false; this.key = ''; this.life = null; this.skew = 0; this.ui(); }
  ui() {
    const b = document.createElement('button'); b.id = 'convoyPill'; b.className = 'panel'; b.hidden = true; b.textContent = '🎄 Новогодний автопробег'; document.body.appendChild(b);
    const st = document.createElement('style'); st.textContent = '#convoyPill{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--top, 0px) + 64px);padding:7px 14px;border-radius:999px;font-size:13px;font-weight:600;box-shadow:var(--sh);z-index:6;white-space:nowrap}#convoyPill.on{background:#c8102e;color:#fff}body.ctl #convoyPill{top:calc(var(--top, 0px) + 104px)}'; document.head.appendChild(st);
    b.onclick = () => { if (this.follow) { this.stopFollow(); return; } const h = this.cars[this.cars.length >> 1]; if (!h) return; this.follow = true; b.classList.add('on'); b.textContent = '🎄 Автопробег · не следить ✕'; this.o.fly(h.x, h.y, Math.max(this.o.cam.z, 3.4)); };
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
    if (this.key !== key) { this.key = key; this.F = fleet(ev.n, ev.seed); this.sim = simulate(this.R, this.F); this.cars = this.F.map((f, k) => ({ ...f, convoy: true, k, x: 0, y: 0, dx: 1, dy: 0, z: 0, v: 0, sp: V_CRUISE, roof: { ...roofOf(f.model), z: ROOF_Z[f.model] || 1.45 } })); }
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
      const s = Math.min(s1, Math.max(s0, h00 * s0 + h10 * REC * v0 + h01 * s1 + h11 * REC * v1)), v = v0 + (v1 - v0) * u, acc = (v1 - v0) / REC;
      // the body follows its path: the heading from a point behind to a point ahead of the centre
      const pa = this.at(s - 1.3), pb = this.at(s + 1.3), dx = pb[0] - pa[0], dy = pb[1] - pa[1], L = Math.hypot(dx, dy) || 1;
      c.x = (pa[0] + pb[0]) / 2; c.y = (pa[1] + pb[1]) / 2; c.dx = dx / L; c.dy = dy / L; c.z = (pa[2] + pb[2]) / 2; c.v = v; c.s = s; c.fade = fade;
      const moving = t >= GATHER && t < sim.tDrive + 1;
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
    const R = this.R, j = nearest(R, c.x, c.y, 5);
    if (j >= 0 && this.inWin(j)) {
      const dot = c.dx * R.HX[j] + c.dy * R.HY[j], lat = Math.abs((c.x - R.X[j]) * R.HY[j] - (c.y - R.Y[j]) * R.HX[j]);
      if (dot > 0.6 && lat < 2.3) return j * 2 <= this.sTail - 2 ? null : j * 2 < this.sHead + 6 ? -2 : -1; // in its lane: ahead of the column it turns off (-1); amid the column (it came out of a yard) it is gone at once (-2); behind, it just follows
      if (dot < -0.6) return null; // the oncoming lane
    }
    for (let d = 2; d <= 40; d += 2) { // heading into its path: stop short of it while the police hold the junction
      const k = nearest(R, c.x + c.dx * d, c.y + c.dy * d, 3.6); if (k < 0) continue;
      if (!this.inWin(k)) return null;
      if (Math.abs(c.dx * R.HX[k] + c.dy * R.HY[k]) > 0.85) continue; // alongside it (the next lane, the other way)
      return Math.max(0, d - 4.6);
    }
    return null;
  }
  near(x, y) { if (!this.active) return false; const bb = this.bb; if (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3]) return false; const k = nearest(this.R, x, y, 9); return k >= 0 && this.inWin(k); }
  // frame items (app.js): each car with its decorations; the bulbs glow on the light layer at night
  items(items, inV, night, time) {
    if (!this.active) return;
    const now = performance.now() / 1000;
    for (const c of this.cars) if (inV(c.x, c.y, 12)) items.push({ y: c.y, fn: ctx => this.draw(ctx, c, night, now), lit: night > 0.05 && c.decor ? drawLights(c, now) : null });
  }
  draw(ctx, c, night, now) {
    ctx.save(); if (c.z) ctx.translate(0, -c.z * K); if (c.fade < 1) ctx.globalAlpha = Math.max(0, c.fade);
    drawVehicle(ctx, c, night, now);
    if (c.decor) { const m = ctx.getTransform(); drawDecor(ctx, c, now, Math.hypot(m.a, m.b)); }
    ctx.restore();
  }
}
// for tests (tools, Playwright): the pure parts
export const _test = { prepRoute, fleet, simulate, GATHER };
