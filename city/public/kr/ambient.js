// Ambient life and small interactions around the camera:
//  - the act sheet (assets/people_act.*: sitting, waving, talking, a phone, a cigarette, a shovel, feeding the birds),
//    drawn in each person's own colours (the same models and palettes as the walking sheet in life.js);
//  - yard scenes made up from the map: people on the benches, a smoker or a pair chatting at the entrance, a resident
//    clearing the snow, a babushka feeding pigeons that scatter when someone passes, kids playing tag at the
//    playground, a cat crossing the yard; walkers who stop to look at their phone;
//  - details: footprints and tyre tracks fading in the snow, steam from manholes in the frost, breath in the cold air,
//    bus doors opening at stops, sparks from the trolleybus poles at night, street lamps warming up (a few flicker),
//    rooms lighting up and going dark in the evening, rain and puddles, fog;
//  - taps: a passer-by says something and waves, a car honks and flashes, a tree shakes off its snow, the pigeons
//    fly up, a window lights up or the curtain is drawn. ambientTap() only takes a tap that hit one of these.
import { K, mkCanvas, drawSpr } from './draw.js';
import { drawPerson, PEOPLE_KIT, HOOKS, pixelsOf, rectOf } from './life.js';
import { getTile, tilesIn, pointAt } from './data.js';
import { G } from './vehicles.js';
import { onCarriageway } from './traffic.js';
import { WEATHER, snowy } from './weather.js';
import { nowMs } from './routine.js';
import { kyivTime } from './schedule.js';
import { phrasesFor } from './phrases.js';
import { triggerSound } from './sound.js';
import { ASSET_V } from './assetv.js';
import { queueBubble } from './bubbles.js';

const R = Math.random;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const params = new URLSearchParams(location.search);
const FORCE_RAIN = params.has('rain') ? parseFloat(params.get('rain') || '0.7') : null;
const OFF = params.has('noamb'); // A/B: the city without these extras
const FORCE_FOG = params.has('fog') ? parseFloat(params.get('fog') || '0.6') : null;
function h32(x, y, k = 0) {
  let h = (Math.imul(Math.round(x * 4), 73856093) ^ Math.imul(Math.round(y * 4), 19349663) ^ Math.imul(k + 1, 83492791)) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return (h ^ (h >>> 15)) >>> 0;
}

// ---------------------------------------------------------------- the act sheet
const ACT = { meta: null, col: null, msk: null, tints: new Map(), loading: false };
export async function loadActs() { // started by app.js with the people atlas: no use before it, and the boot downloads come first
  if (ACT.loading) return; ACT.loading = true;
  try {
    const base = 'assets/', v = '?v=' + ASSET_V, img = s => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = base + s + v; });
    const [meta, col, msk] = await Promise.all([fetch(base + 'people_act.json' + v).then(r => r.json()), img('people_act.webp'), img('people_act_mask.png')]);
    ACT.col = pixelsOf(col); ACT.msk = pixelsOf(msk, true); ACT.meta = meta; // plain pixels, not canvases (life.js pixelsOf)
  } catch (e) { console.warn('people acts', e); }
}
// a person's own copy of their model's act block, recoloured exactly like life.js personBlock
function actBlock(m, seed, coatOver) {
  const { PPL, palFor, mix32, hexRgb, hueMat } = PEOPLE_KIT, M = PPL.meta, A = ACT.meta, RG = M.regions, pal = palFor(m), pick = {};
  let key = m.i + ':';
  for (const r in RG) { if (!RG[r] || !pal[r]) continue; const l = pal[r]; pick[r] = r === 'coat' && coatOver && !m.has.has('worker') ? coatOver : l[mix32(seed, RG[r] * 31) % l.length]; key += pick[r] + ','; }
  let cv = ACT.tints.get(key);
  if (cv) { ACT.tints.delete(key); ACT.tints.set(key, cv); return cv; }
  const [bx, by] = A.models[m.name], nf = Object.values(A.acts).reduce((s, a) => s + a[1], 0), bw = A.cw * nf, bh = A.ch * A.rows.length;
  const d = rectOf(ACT.col, bx, by, bw, bh), px = d.data, mk = rectOf(ACT.msk, bx, by, bw, bh), byId = [];
  for (const r in RG) {
    const id = RG[r]; if (!id || pick[r] === undefined) continue;
    const v = pick[r]; byId[id] = r === 'skin' ? { mul: v } : r === 'hue' ? { mat: hueMat(v) } : { rgb: hexRgb(v), ref: m.ref[r] || 160 };
  }
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const t = byId[(mk[i >> 2] + 8) >> 4]; if (!t) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    if (t.rgb) { const k = (r * 0.3 + g * 0.59 + b * 0.11) / t.ref; px[i] = t.rgb[0] * k; px[i + 1] = t.rgb[1] * k; px[i + 2] = t.rgb[2] * k; }
    else if (t.mul) { px[i] = r * t.mul; px[i + 1] = g * t.mul; px[i + 2] = b * t.mul; }
    else { const q = t.mat; px[i] = q[0] * r + q[1] * g + q[2] * b; px[i + 1] = q[3] * r + q[4] * g + q[5] * b; px[i + 2] = q[6] * r + q[7] * g + q[8] * b; }
  }
  cv = mkCanvas(bw, bh); cv.getContext('2d').putImageData(d, 0, 0);
  ACT.tints.set(key, cv); if (ACT.tints.size > 40) ACT.tints.delete(ACT.tints.keys().next().value);
  return cv;
}
// draw a person doing an act at (x, y): frame f of the act, dir 'down' / 'left' / 'right'; opts as drawPerson
// (kid, old, worker, coat, scale) plus lift (metres up; negative = lower, for sitting). Falls back to standing.
export function drawAct(ctx, x, y, seed, act, f, dir, opts = {}) {
  seed = seed >>> 0;
  const { PPL, modelFor } = PEOPLE_KIT, M = PPL.meta, A = ACT.meta;
  if (!M || !A || !A.acts[act]) return drawPerson(ctx, x, y - (opts.lift || 0), seed, dir === 'up' ? 'down' : dir, 0, { ...opts, idle: true });
  const m = modelFor(seed, opts);
  if (!A.models[m.name]) return drawPerson(ctx, x, y, seed, dir, 0, { ...opts, idle: true });
  const img = actBlock(m, seed, opts.coat), [a0, n] = A.acts[act], col = a0 + (((f % n) + n) % n), row = dir === 'left' || dir === 'right' ? 1 : 0;
  const k = (m.has.has('kid') ? (opts.scale || 0.66) / 0.66 : opts.scale || 1) * M.disp / M.ppm, w = A.cw * k, h = A.ch * k, ay = M.ay * k, ly = y - (opts.lift || 0);
  if (!opts.noShadow) { ctx.fillStyle = 'rgba(40,55,80,.22)'; ctx.beginPath(); ctx.ellipse(x + 0.15, y, w * 0.22, w * 0.085, 0, 0, 7); ctx.fill(); }
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  if (dir === 'left') { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, col * A.cw, row * A.ch, A.cw, A.ch, -w / 2, ly - ay, w, h); ctx.restore(); }
  else ctx.drawImage(img, col * A.cw, row * A.ch, A.cw, A.ch, x - w / 2, ly - ay, w, h);
  ctx.imageSmoothingEnabled = sm;
  return m;
}
// where the right hand is, per act frame, in metres from the anchor (for the cigarette, the phone screen, the seeds)
const HAND = {
  smoke: { down: [[-0.37, -1.0], [-0.25, -1.5], [-0.12, -2.05], [-0.25, -1.5]], right: [[0.17, -1.0], [0.25, -1.5], [0.12, -2.05], [0.25, -1.5]] },
  phone: { down: [[-0.2, -1.45], [-0.2, -1.47]], right: [[0.38, -1.45], [0.38, -1.47]] },
  feed: { down: [[-0.25, -1.25], [-0.3, -1.45], [-0.3, -1.7], [-0.28, -1.35]], right: [[0.45, -1.25], [0.55, -1.45], [0.62, -1.7], [0.5, -1.35]] },
};
function handAt(act, f, dir, x, y, sc = 1) {
  const t = HAND[act]; if (!t) return [x, y - 1.2 * sc];
  const l = t[dir === 'down' || dir === 'up' ? 'down' : 'right'], p = l[f % l.length];
  return [x + p[0] * sc * (dir === 'left' ? -1 : 1), y + p[1] * sc];
}

// ---------------------------------------------------------------- state
const ST = new Map();          // per scene: timers, flock, the shoveller's place
const SAY = [];                // speech bubbles
const MARKS = [];              // footprints and tyre tracks
const PARTS = [];              // steam, breath, smoke from the smokers, snow off a shaken tree, seeds, sparks
const SHAKE = new Map();       // tree -> tap time
export const WIN_TAPS = new Map(); // room -> tap time (draw.js drawWinLife)
let dbgLife = null, people = [], winBlds = [], cat = null, catT = 8, rain = [], lastTime = 0;
// Only taps need dialogue. Keep scene roles stable across cache refreshes.
let sayUntil = 0, sayLines;
function pickSay(role, seed) {
  const now = performance.now();
  if (now >= sayUntil) {
    sayUntil = now + 60000;
    let ctx = {};
    try {
      const { day, min } = kyivTime(nowMs()), date = new Date(day * 864e5);
      ctx = { hour: min / 60, month: date.getUTCMonth() + 1, day: date.getUTCDate() };
    } catch { /* Kyiv time unavailable */ }
    if (WEATHER.loaded) ctx.weather = WEATHER.kind;
    sayLines = {};
    for (const voice of ['adult', 'reply', 'kid', 'old', 'smoke']) sayLines[voice] = phrasesFor(voice, ctx);
  }
  const lines = sayLines[role];
  return lines[(seed >>> 3) % lines.length];
}

const PENDING = [];            // an answer from the one standing next to them, a moment later
let sayN = 0;
// where a speaker is now: a walker, or a scene person (ref is its persistent state; .p is this frame's figure)
const spk = ref => ref.p || ref;
// a tap starts a little dialogue: whoever was talking nearby falls quiet, only the tapped one speaks
function say(ref, text, time, hgt = 2.9, reply = false) {
  const a = spk(ref);
  for (let i = SAY.length - 1; i >= 0; i--) { const b = SAY[i], o = spk(b.ref); if (b.ref === ref || (!reply && Math.hypot(o.x - a.x, o.y - a.y) < 7)) SAY.splice(i, 1); }
  if (!reply) for (let i = PENDING.length - 1; i >= 0; i--) { const o = spk(PENDING[i].ref); if (Math.hypot(o.x - a.x, o.y - a.y) < 7) PENDING.splice(i, 1); }
  SAY.push({ ref, text, t0: time, T: reply ? 3 : 3.6, hgt, reply, id: ++sayN }); if (SAY.length > 6) SAY.shift();
}
const st = (key, init) => { let s = ST.get(key); if (!s) { s = init(); ST.set(key, s); } s.seen = lastTime; return s; };

// ---------------------------------------------------------------- per frame: the scenes in view
const DOORS_MAX = 40;
function scenes(tilesV, v, z, night, time, life) {
  const out = [], inV = (x, y, m = 4) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m, day = night < 0.55;
  let nd = 0; const sceneSlot = Math.floor(kyivTime(nowMs()).min / 120); // who stands at which door: a new cast every two hours
  for (const t of tilesV) {
    for (const b of t.blds) {
      if (!b._doors || b.bb[2] < v.x0 || b.bb[0] > v.x1 || b.bb[1] > v.y1 + 4 || b.bb[3] < v.y0) continue;
      for (const d of b._doors) {
        if (!inV(d.x, d.y) || nd++ >= DOORS_MAX) continue;
        const h = h32(d.x, d.y, 1 + sceneSlot), r = h % 14, ux = -d.ny, uy = d.nx, dy = d.ny > 0 ? b.bb[3] + 0.02 : undefined; // in front of the wall: drawn after the building
        if (r <= 1 && (day || r === 0)) out.push({ kind: 'smoker', dy, x: d.x + ux * 1.15 + d.nx * 0.3, y: d.y + uy * 1.15 + d.ny * 0.3, seed: h, d, key: 's' + h });
        else if (r === 2 && day) out.push({ kind: 'pair', dy, x: d.x + d.nx * 2.2, y: d.y + d.ny * 2.2, ux, uy, seed: h, key: 'p' + h });
        else if (r === 3 && day && snowy()) out.push({ kind: 'shovel', dy, x: d.x + d.nx * 2.6, y: d.y + d.ny * 2.6, ux, uy, seed: h, key: 'v' + h });
        else if (r === 4 && night < 0.8) out.push({ kind: 'phone', dy, x: d.x - ux * 1.3 + d.nx * 0.6, y: d.y - uy * 1.3 + d.ny * 0.6, seed: h, key: 'f' + h });
      }
    }
    for (const p of t.pts) {
      if (!inV(p.x, p.y, 6)) continue;
      if (p.kind === 'bench' && p.n % 3 === 0 && day) {
        const h = h32(p.x, p.y, 2);
        if (h % 5 < (WEATHER.rainRate > 0 ? 0 : WEATHER.t <= -4 ? 1 : 3)) out.push({ kind: 'bench', x: p.x, y: p.y, n: 1 + (h >>> 4) % 2, seed: h, key: 'b' + h });
        else if (h % 5 === 3) out.push({ kind: 'feeder', x: p.x + 1.6, y: p.y + 1.4, seed: h, key: 'g' + h });
      } else if ((p.kind === 'play' || p.kind === 'sandbox' || p.kind === 'slide') && day && z >= 3) {
        const h = h32(p.x, p.y, 3);
        if (h % 3) out.push({ kind: 'tag', x: p.x, y: p.y + 2.2, n: 2 + (h >>> 5) % 2, seed: h, key: 't' + h });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- step (after life.update)
export function ambientStep(life, dt, v, z, night, time, tilesV) {
  lastTime = time; dbgLife = life; if (OFF) return;
  stepSay(time);
  const inV = (x, y, m = 10) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  HOOKS.walker = drawWalkerAct; HOOKS.car = carExtras;
  // walkers who stop for a while: the phone, or a wave when tapped
  for (const w of life.walkers) {
    const a = w._act;
    if (a) {
      a.t += dt; w.x = a.x; w.y = a.y; if (a.d !== undefined) w.d = a.d; w.idle = true;
      if (a.t > a.T) { w._act = null; w.idle = false; }
      continue;
    }
    if (z >= 4 && w.kind === 'walk' && !w.pair && !w.link && !w.waitBus && !(w.slip > 0) && w.seed % 11 && inV(w.x, w.y, 0) && R() < dt / 50)
      w._act = { a: 'phone', t: 0, T: 4 + R() * 6, x: w.x, y: w.y, d: w.d };
  }
  // footprints and tyre tracks (only close enough to see them)
  if (z >= 3) {
    for (const w of life.walkers) {
      if (w.idle || !inV(w.x, w.y, 2)) continue;
      const L = w._fp ? Math.hypot(w.x - w._fp[0], w.y - w._fp[1]) : 9;
      if (L > 0.5) { const sd = (w._fs = -(w._fs || 1)), dx = w.dx || 1, dy = w.dy || 0; if (L < 3) MARKS.push({ f: 1, x: w.x - dy * 0.14 * sd, y: w.y + dx * 0.14 * sd * 0.6 + 0.05, t: time }); w._fp = [w.x, w.y]; }
    }
    for (const c of life.cars) {
      if (!inV(c.x, c.y, 4) || c.z) continue;
      const L = c._tp ? Math.hypot(c.x - c._tp[0], c.y - c._tp[1]) : 9;
      if (L > 1.4) { if (L < 6) MARKS.push({ f: 0, x0: c._tp[0], y0: c._tp[1], x1: c.x, y1: c.y, dx: c.dx, dy: c.dy, wd: c.type === 'car' || c.type === 'police' ? 0.75 : 1.0, t: time }); c._tp = [c.x, c.y]; }
    }
  }
  while (MARKS.length && (MARKS.length > 700 || time - MARKS[0].t > (MARKS[0].f ? 30 : 18))) MARKS.shift();
  // breath in the frost
  if (z >= 6 && WEATHER.t < 3) for (const w of life.walkers) if (inV(w.x, w.y, 0) && R() < dt / 2.6) {
    const s = w.old ? 0.95 : 1, fx = (w.dx || 0) * 0.3;
    PARTS.push({ k: 'b', x: w.x + fx, y: w.y, hgt: 2.05 * s, vx: (w.dx || 0) * 0.3 + 0.1, vh: 0.15, r: 0.1, gr: 0.3, t: 0, T: 1.3 });
  }
  // manhole steam
  if (z >= 2.5 && WEATHER.t < 4) for (const t of tilesV) for (const r of t.roads) {
    if (!r._mh) manholes(r);
    for (const m of r._mh) if (inV(m.x, m.y, 2) && R() < dt * (night > 0.5 ? 2.2 : 1.6)) PARTS.push({ k: 's', x: m.x + (R() - 0.5) * 0.4, y: m.y, hgt: 0.1, vx: 0.25 + WEATHER.windX * 0.08, vh: 0.7 + R() * 0.4, r: 0.25, gr: 0.55, t: 0, T: 2.6 + R() });
  }
  // scene timers: smokers exhale, the flock at the feeder takes off when someone passes and comes back
  for (const s of people) if (s.step) s.step(dt, time, life);
  // tree snow, sparks, seeds, puffs
  const drag = Math.pow(0.985, dt * 60);
  for (const p of PARTS) {
    p.t += dt;
    if (p.k === 'n') { p.vh -= 6 * dt; p.hgt += p.vh * dt; p.x += p.vx * dt; if (p.hgt < 0) p.t = p.T; }
    else if (p.k === 'k') { p.vh -= 12 * dt; p.hgt += p.vh * dt; p.x += p.vx * dt; }
    else { p.x += p.vx * dt; p.hgt += p.vh * dt; p.vh *= drag; p.r += p.gr * dt; }
  }
  for (let i = PARTS.length - 1; i >= 0; i--) if (PARTS[i].t >= PARTS[i].T) PARTS.splice(i, 1);
  if (PARTS.length > 400) PARTS.splice(0, PARTS.length - 400);
  // the cat crossing the yard
  if (cat) { cat.t += dt; if (cat.t > cat.T) cat = null; }
  else if (z >= 4 && (catT -= dt) <= 0) {
    catT = 15 + R() * 30;
    const ds = []; for (const t of tilesV) for (const b of t.blds) if (b._doors) for (const d of b._doors) if (inV(d.x, d.y, -6)) ds.push(d);
    if (ds.length) {
      const d = ds[R() * ds.length | 0], a = R() * 6.28, L = 7 + R() * 12, x0 = d.x + d.nx * 3, y0 = d.y + d.ny * 3;
      cat = { x0, y0, x1: x0 + Math.cos(a) * L, y1: y0 + Math.abs(Math.sin(a)) * L * Math.sign(d.ny || 1) * 0.7, t: 0, T: L / 1.7, seed: (R() * 1e6) | 0 };
    }
  }
  for (const [k, s] of ST) if (time - s.seen > 30) ST.delete(k);
  for (const [k, t0] of SHAKE) if (time - t0 > 3) SHAKE.delete(k);
  for (const [k, t0] of WIN_TAPS) if (time - t0 > 8) WIN_TAPS.delete(k);
}
function manholes(r) {
  r._mh = [];
  if (!['res', 'ter', 'sec', 'pri'].includes(r.cls) || r.len < 40 || (r.flags & 2)) return;
  for (let d = 18 + h32(r.len, r.w || 0, 5) % 30; d < r.len - 10; d += 60) {
    const h = h32(d, r.len, 6); if (h % 3 === 0) continue;
    const p = pointAt(r.pts, d), off = ((h & 1) ? 1 : -1) * (r.w || 6) * 0.22;
    r._mh.push({ x: p.x - p.dy * off, y: p.y + p.dx * off });
  }
}

// ---------------------------------------------------------------- drawables for the sorted item list
export function ambientItems(items, life, v, z, night, time, tilesV) {
  if (z < 3 || OFF) { people = []; return; }
  const sc = scenes(tilesV, v, z, night, time, life);
  people = [];
  for (const s of sc) {
    const S = st(s.key, () => ({}));
    if (s.kind === 'smoker') {
      const dir = s.d.ny > 0.3 ? 'down' : s.d.nx > 0 ? 'right' : 'left', cyc = 9 + (s.seed % 5), e = (time + (s.seed % 97)) % cyc;
      const f = S.wave > time ? -1 : e < 3 ? 0 : e < 3.4 ? 1 : e < 5 ? 2 : e < 5.4 ? 3 : 0;
      const cycle = Math.floor((time + s.seed % 97) / cyc);
      if (e >= 5.6 && e < 5.85 && S.ex !== cycle) { S.ex = cycle; const [hx, hy] = handAt('smoke', 2, dir, s.x, s.y); for (let i = 0; i < 3; i++) PARTS.push({ k: 'p', x: hx + (dir === 'left' ? -0.2 : 0.2), y: s.y, hgt: s.y - hy + 0.05, vx: (dir === 'left' ? -0.4 : 0.4) + R() * 0.2, vh: 0.25, r: 0.08, gr: 0.35, t: i * 0.1, T: 2.2 }); }
      const p = { x: s.x, y: s.y, scene: s, S, say: 'smoke', f, dir, act: f < 0 ? 'wave' : 'smoke', s: 1 };
      p.draw = ctx => { const fr = p.f < 0 ? Math.floor(time * 5) % 4 : p.f; drawAct(ctx, p.x, p.y, s.seed, p.act, fr, dir, {}); if (p.f >= 0) { const [hx, hy] = handAt('smoke', fr, dir, p.x, p.y); ctx.fillStyle = '#ff7a2a'; ctx.fillRect(hx - 0.05, hy - 0.05, 0.1, 0.1); } };
      p.night = ctx => { if (p.f < 0) return; const [hx, hy] = handAt('smoke', p.f, dir, p.x, p.y); ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 6 + s.seed); ctx.drawImage(glow('#ff7a2a'), hx - 0.4, hy - 0.4, 0.8, 0.8); ctx.globalAlpha = 1; };
      people.push(p);
    } else if (s.kind === 'pair') {
      for (let i = 0; i < 2; i++) {
        const sd = i ? 1 : -1, x = s.x + s.ux * 0.55 * sd, y = s.y + s.uy * 0.55 * sd, dir = (s.ux * -sd) > 0 ? 'right' : 'left', seed = (s.seed * (i + 3)) >>> 0;
        const turn = Math.floor((time + (s.seed % 13)) / 3.2) % 2 === i; // they take turns talking
        const p = { x, y, scene: s, S: st(s.key + i, () => ({})), say: 'adult', s: 1 };
        p.draw = ctx => p.S.wave > time ? drawAct(ctx, p.x, p.y, seed, 'wave', Math.floor(time * 5), dir, {})
          : drawAct(ctx, p.x, p.y, seed, 'talk', turn ? Math.floor(time * 2.6 + i) : 3, dir, {}); // the other one listens, hands still
        people.push(p);
      }
    } else if (s.kind === 'shovel') {
      if (S.u === undefined) { S.u = 0; S.dir = 1; }
      const cyc = (time * 0.9 + (s.seed % 7)) % 4, f = Math.floor(cyc) % 4, still = (time + s.seed % 11) % 14 > 12;
      const elapsed = Math.min(0.25, Math.max(0, time - (S.last ?? time)));
      S.last = time;
      if (!still) {
        S.u += S.dir * 0.96 * elapsed;
        if (Math.abs(S.u) > 2.2) { S.u = S.dir * 4.4 - S.u; S.dir *= -1; }
      }
      if (f === 2 && !still && S.th !== Math.floor(time * 0.9)) { // the shovelful goes over the side
        S.th = Math.floor(time * 0.9);
        const x = s.x + s.ux * S.u, y = s.y + s.uy * S.u, side = S.dir;
        for (let i = 0; i < 7; i++) PARTS.push({ k: 'k', x: x + side * 0.6, y, hgt: 1.2, vx: side * (1.2 + R() * 1.4), vh: 2 + R() * 1.5, t: 0, T: 0.6, w: 1 });
      }
      const dir = S.dir * s.ux > 0 ? 'right' : 'left';
      const p = { x: s.x + s.ux * S.u, y: s.y + s.uy * S.u, scene: s, S, say: 'adult', s: 1 };
      p.draw = ctx => {
        ctx.fillStyle = 'rgba(120,135,155,.28)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 0.2, 2.8, 0.55, Math.atan2(s.uy, s.ux), 0, 7); ctx.fill(); // the cleared strip
        drawAct(ctx, p.x, p.y, s.seed, S.wave > time ? 'wave' : 'shovel', S.wave > time ? Math.floor(time * 5) : still ? 0 : f, dir, { worker: (s.seed & 1) ? 'janitor' : undefined, coat: (s.seed & 1) ? '#e8772e' : undefined });
      };
      people.push(p);
    } else if (s.kind === 'phone') {
      const dir = (s.seed & 2) ? 'down' : (s.seed & 1) ? 'left' : 'right';
      const p = { x: s.x, y: s.y, scene: s, S, say: 'adult', s: 1 };
      p.draw = ctx => drawAct(ctx, p.x, p.y, s.seed, S.wave > time ? 'wave' : 'phone', S.wave > time ? Math.floor(time * 5) : Math.floor(time * 0.7) % 2, dir, {});
      p.night = ctx => { if (S.wave > time) return; const [hx, hy] = handAt('phone', 0, dir, p.x, p.y); ctx.globalAlpha = 0.9; ctx.drawImage(glow('#9fd0ff'), hx - 0.55, hy - 0.75, 1.1, 1.1); ctx.globalAlpha = 1; };
      people.push(p);
    } else if (s.kind === 'bench') {
      for (let i = 0; i < s.n; i++) {
        const x = s.x + (s.n === 1 ? ((s.seed & 4) ? 0.35 : -0.35) : i ? 0.5 : -0.5), seed = (s.seed * (i + 7)) >>> 0, talk = s.n === 2 && Math.floor((time + s.seed % 9) / 2.7) % 2 === i;
        const p = { x, y: s.y + 0.02, scene: s, S: st(s.key + i, () => ({})), say: (seed & 1) ? 'old' : 'adult', s: 1, old: (seed % 3) === 0 };
        p.draw = ctx => p.S.wave > time ? drawAct(ctx, p.x, p.y + 0.15, seed, 'wave', Math.floor(time * 5), 'down', { old: p.old })
          : drawAct(ctx, p.x, p.y, seed, 'sit', talk && Math.floor(time * 2) % 2 ? 1 : 0, 'down', { old: p.old, lift: -0.62, noShadow: true });
        p.hitLift = -0.62;
        people.push(p);
      }
    } else if (s.kind === 'feeder') {
      if (!S.birds) { S.birds = []; for (let i = 0; i < 7; i++) S.birds.push({ ox: -1.2 - R() * 2.2, oy: (R() - 0.5) * 1.4, x: 0, y: 0, z: 0, face: R() < 0.5, ph: R() * 6, peck: R() }); S.st = 'ground'; S.t = 0; for (const b of S.birds) { b.x = s.x + b.ox; b.y = s.y + b.oy; } }
      const p = { x: s.x, y: s.y, scene: s, S, say: 'old', s: 1, old: true, flock: S };
      p.step = (dt, time, life) => feederStep(s, S, dt, time, life);
      p.draw = ctx => {
        const f = Math.floor((time * 2.2 + s.seed % 5)) % 4;
        drawAct(ctx, s.x, s.y, s.seed, S.wave > time ? 'wave' : 'feed', S.wave > time ? Math.floor(time * 5) : f, 'left', { old: true });
        if (f === 2 && S.st === 'ground') { ctx.fillStyle = '#e8d9a8'; const [hx, hy] = handAt('feed', 2, 'left', s.x, s.y); for (let i = 0; i < 4; i++) { const u = ((time * 2.2) % 1); ctx.fillRect(hx - 0.3 - u * (0.6 + i * 0.3), hy + u * u * (s.y - hy) * 0.9 + i * 0.05, 0.07, 0.07); } }
      };
      items.push({ y: s.y + 0.3, fn: ctx => drawFeederBirds(ctx, S, time) });
      people.push(p);
    } else if (s.kind === 'tag') {
      const T = 7 + s.seed % 4;
      for (let i = 0; i < s.n; i++) {
        const sp = (s.seed & 1 ? 1 : -1) * (0.75 + 0.1 * i), a = time * sp + i * 2.2 + (i === 0 ? -0.6 : 0) + Math.sin(time * 0.7 + i) * 0.3;
        const rx = 3 + (i % 2) * 0.6, ry = 1.7 + (i % 2) * 0.4, x = s.x + Math.cos(a) * rx, y = s.y + Math.sin(a) * ry, dx = -Math.sin(a) * rx * sp, dy = Math.cos(a) * ry * sp;
        const seed = (s.seed * (i + 11)) >>> 0, stop = ((time + i * 3.3) % T) > T - 1.2;
        const p = { x: stop ? s.x + Math.cos(a - sp * ((time + i * 3.3) % T - T + 1.2)) * rx : x, y: stop ? s.y + Math.sin(a - sp * ((time + i * 3.3) % T - T + 1.2)) * ry : y, scene: s, S: st(s.key + i, () => ({})), say: 'kid', s: 0.66, kid: true };
        const d = PEOPLE_KIT.dirOf(dx || 0.01, dy);
        p.draw = ctx => p.S.wave > time || stop ? drawAct(ctx, p.x, p.y, seed, 'wave', Math.floor(time * 6), d === 'up' ? 'down' : d, { kid: true, scale: 0.66 })
          : drawPerson(ctx, p.x, p.y, seed, d, 0, { kid: true, scale: 0.66, f6: Math.floor(time * 13 + i) % 6, lift: Math.abs(Math.sin(time * 6.5 + i)) * 0.12 });
        people.push(p);
      }
    }
  }
  for (const p of people) { p.S.p = p; items.push({ y: Math.max(p.y, p.scene.dy || -1e9), fn: p.draw }); }
  if (cat) { const c = cat, k = c.t / c.T; items.push({ y: c.y0 + (c.y1 - c.y0) * k, fn: ctx => drawRunningCat(ctx, c, time) }); }
}
function feederStep(s, S, dt, time, life) {
  S.t += dt;
  if (S.st === 'ground') { // someone comes past (not the babushka): up they go
    const near = (x, y, r) => Math.abs(x - s.x + 1.8) < r && Math.abs(y - s.y) < r * 0.8;
    if (life.walkers.some(w => near(w.x, w.y, 3.2)) || life.cars.some(c => near(c.x, c.y, 5)) || (life.dogs || []).some(d => near(d.x, d.y, 4))) scare(S);
  } else if (S.st === 'fly' && S.t > 7 + (s.seed % 6)) { S.st = 'ground'; S.t = 0; }
  for (const b of S.birds) {
    let tx, ty, tz;
    if (S.st === 'ground') { b.peck -= dt; if (b.peck < 0) { b.peck = 0.4 + R() * 1.5; b.face = R() < 0.5; } tx = s.x + b.ox; ty = s.y + b.oy; tz = 0; }
    else { const a = time * 0.9 + b.ph; tx = s.x - 2 + Math.cos(a) * 9; ty = s.y - 3 + Math.sin(a) * 4; tz = 6 + Math.sin(b.ph + time * 2) * 0.8; }
    const k = Math.min(1, dt * (S.st === 'ground' ? 1.5 : 1.8)), dx = tx - b.x;
    b.x += dx * k; b.y += (ty - b.y) * k; b.z += (tz - b.z) * Math.min(1, dt * (tz > b.z ? 2.5 : 1.2)); if (Math.abs(dx) > 0.05) b.face = dx > 0;
  }
}
function scare(S) { if (S.st === 'fly') return; S.st = 'fly'; S.t = 0; triggerSound('flap', 0.03); }
function drawFeederBirds(ctx, S, time) {
  for (const b of S.birds) {
    if (b.z < 0.15) { if (!drawSpr(ctx, 'pigeon', b.x, b.y + (b.peck < 0.2 ? 0.05 : 0), { flip: b.face })) { ctx.fillStyle = '#6b7380'; ctx.fillRect(b.x - 0.18, b.y - 0.22, 0.36, 0.2); } continue; }
    ctx.fillStyle = 'rgba(50,65,90,.15)'; ctx.fillRect(b.x - 0.2, b.y - 0.05, 0.4, 0.1);
    const sy = b.y - b.z * K, fl = Math.sin(time * 16 + b.ph * 5);
    ctx.fillStyle = '#5d6672'; ctx.fillRect(b.x - 0.2, sy - 0.07, 0.4, 0.14);
    ctx.fillStyle = '#7d8794'; ctx.beginPath(); ctx.moveTo(b.x - 0.05, sy); ctx.lineTo(b.x - 0.45, sy - 0.35 * fl); ctx.lineTo(b.x - 0.3, sy + 0.05); ctx.moveTo(b.x + 0.05, sy); ctx.lineTo(b.x + 0.45, sy - 0.35 * fl); ctx.lineTo(b.x + 0.3, sy + 0.05); ctx.fill();
  }
}
const CATS = [['#e08a3c', '#f2b067'], ['#2a2a2e', '#3c3c44'], ['#8d8f96', '#b3b5bb'], ['#6b5a4a', '#9a836d'], ['#f2efe8', '#ffffff']];
function drawRunningCat(ctx, c, time) {
  const k = c.t / c.T, x = c.x0 + (c.x1 - c.x0) * k, y = c.y0 + (c.y1 - c.y0) * k, fl = c.x1 < c.x0 ? -1 : 1, [dk, lt] = CATS[c.seed % CATS.length];
  const a = Math.min(1, c.t / 0.4, (c.T - c.t) / 0.4), ph = Math.sin(time * 14), s = 1.6;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(fl * s, s);
  ctx.fillStyle = 'rgba(40,55,80,.2)'; ctx.beginPath(); ctx.ellipse(0, 0, 0.3, 0.07, 0, 0, 7); ctx.fill();
  ctx.fillStyle = dk;
  ctx.fillRect(-0.2 + ph * 0.04, -0.14, 0.05, 0.14); ctx.fillRect(0.12 - ph * 0.04, -0.14, 0.05, 0.14); // legs
  ctx.beginPath(); ctx.ellipse(0, -0.2, 0.24, 0.085, 0, 0, 7); ctx.fill(); // the body
  ctx.strokeStyle = dk; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.22, -0.22); ctx.quadraticCurveTo(-0.38, -0.3, -0.34, -0.46 + ph * 0.03); ctx.stroke(); // tail up
  ctx.fillStyle = lt; ctx.beginPath(); ctx.arc(0.25, -0.29, 0.085, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.2, -0.34); ctx.lineTo(0.22, -0.43); ctx.lineTo(0.26, -0.36); ctx.moveTo(0.27, -0.35); ctx.lineTo(0.31, -0.43); ctx.lineTo(0.33, -0.33); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- hooks for life.js
function drawWalkerAct(ctx, w, time) {
  const a = w._act; let dir = PEOPLE_KIT.dirOf(w.dx || 1, w.dy || 0); if (dir === 'up') dir = 'down';
  const fr = a.a === 'wave' ? Math.floor(time * 5) : Math.floor(time * 0.7) % 2;
  if (w.kind === 'dog' || w.kind === 'sled' || w.kind === 'janitor') return false;
  drawAct(ctx, w.x, w.y, w.seed, a.a, fr, dir, { old: w.old });
  if (a.a === 'phone') w._phone = [dir]; else w._phone = null;
  return true;
}
function carExtras(ctx, c, night) {
  const now = performance.now() / 1000;
  if ((c.type === 'bus' || c.type === 'trolley') && c.dwell > 0 && c.dwell0 && c.dx > 0.12) { // the doors on the kerb side, when that side faces us
    const e = c.dwell0 - c.dwell, open = clamp01(e / 0.7) * clamp01(c.dwell / 0.7);
    if (open > 0.02) {
      const W = c.type === 'trolley' ? 1.27 : 1.06, doors = c.type === 'trolley' ? [4.6, 0.2, -3.6] : [2.6, -0.4], bx = c.sbx || 0, by = (c.sby || 0) - (c.sbz || 0) * K;
      ctx.fillStyle = night > 0.4 ? '#d9b874' : '#1a2028';
      for (const a of doors) {
        const p0 = G(c, a - 0.55 * open, W), p1 = G(c, a + 0.55 * open, W), z0 = 0.35, z1 = c.type === 'trolley' ? 2.45 : 2.2;
        ctx.beginPath(); ctx.moveTo(p0[0] + bx, p0[1] + by - z0 * K); ctx.lineTo(p1[0] + bx, p1[1] + by - z0 * K); ctx.lineTo(p1[0] + bx, p1[1] + by - z1 * K); ctx.lineTo(p0[0] + bx, p0[1] + by - z1 * K); ctx.closePath(); ctx.fill();
      }
    }
  }
  if (c._flash && now - c._flash < 0.9 && Math.floor((now - c._flash) * 7) % 2 === 0) { // tapped: a flash of the headlights
    const L = c.type === 'car' || c.type === 'police' ? 4.3 : c.type === 'trolley' ? 12 : 7;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const b of [-0.6, 0.6]) { const p = G(c, L / 2, b); ctx.drawImage(glow('#fff2c8'), p[0] - 1.1, p[1] - 0.7 * K - 1.1, 2.2, 2.2); }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- drawing passes
const glowC = new Map();
function glow(col) {
  let c = glowC.get(col); if (c) return c;
  c = mkCanvas(32, 32); const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, col); r.addColorStop(0.35, col + '88'); r.addColorStop(1, col + '00'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); glowC.set(col, c); return c;
}
function puff() {
  if (puff.c) return puff.c;
  const c = puff.c = mkCanvas(32, 32), g = c.getContext('2d'), r = g.createRadialGradient(14, 13, 1, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(236,240,245,.7)'); r.addColorStop(1, 'rgba(220,228,236,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c;
}
// on the ground, under everything: tracks in the snow, manhole covers, puddles and rain splashes
const GLINT = new Map(); // 2.5 m cells: is there snow (not a carriageway) for a glint
function sparkle(ctx, v, z, time, night) {
  if (night > 0.35 || z < 4 || rainK() > 0 || WEATHER.t > 1.5) return;
  const C = 2.5, a0 = (1 - night / 0.35) * (WEATHER.overcast > 0.8 ? 0.6 : 1), sz = 2.2 / z;
  ctx.fillStyle = '#ffffff';
  for (let cy = Math.floor(v.y0 / C); cy <= Math.floor(v.y1 / C); cy++) for (let cx = Math.floor(v.x0 / C); cx <= Math.floor(v.x1 / C); cx++) {
    const h = h32(cx, cy, 21); if (h % 7) continue; // one cell in seven may glint
    const ph = ((time * (0.35 + (h >>> 8) % 50 / 100) + (h >>> 3) % 97 / 97) % 1); if (ph > 0.12) continue; // a short twinkle now and then
    const k = cx * 100003 + cy; let ok = GLINT.get(k);
    const x = cx * C + ((h >>> 12) % 100) / 100 * C, y = cy * C + ((h >>> 19) % 100) / 100 * C;
    if (ok === undefined) { ok = !onCarriageway(x, y, 0.5); GLINT.set(k, ok); if (GLINT.size > 20000) GLINT.clear(); }
    if (!ok) continue;
    const b = Math.sin(ph / 0.12 * Math.PI); ctx.globalAlpha = a0 * b * 0.95;
    ctx.fillRect(x - sz * 1.5 * b, y - sz * 0.25, sz * 3 * b, sz * 0.5); ctx.fillRect(x - sz * 0.25, y - sz * 1.5 * b, sz * 0.5, sz * 3 * b);
  }
  ctx.globalAlpha = 1;
}
export function drawAmbientGround(ctx, v, z, time, tilesV, night = 0) {
  if (z < 2.5 || OFF) return;
  sparkle(ctx, v, z, time, night);
  const inV = (x, y, m = 3) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  ctx.fillStyle = 'rgb(95,115,145)';
  for (const m of MARKS) {
    if (m.f) { if (!inV(m.x, m.y)) continue; ctx.globalAlpha = 0.22 * (1 - (time - m.t) / 30); ctx.fillRect(m.x - 0.07, m.y - 0.045, 0.14, 0.09); }
  }
  ctx.lineWidth = 0.2; ctx.strokeStyle = 'rgb(80,92,110)';
  for (const m of MARKS) {
    if (m.f || !inV(m.x1, m.y1)) continue;
    ctx.globalAlpha = 0.16 * (1 - (time - m.t) / 18);
    const nx = -m.dy * m.wd, ny = m.dx * m.wd; ctx.beginPath();
    ctx.moveTo(m.x0 + nx, m.y0 + ny); ctx.lineTo(m.x1 + nx, m.y1 + ny); ctx.moveTo(m.x0 - nx, m.y0 - ny); ctx.lineTo(m.x1 - nx, m.y1 - ny); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const wet = rainK();
  for (const t of tilesV) for (const r of t.roads) {
    if (!r._mh) manholes(r);
    for (const m of r._mh) {
      if (!inV(m.x, m.y)) continue;
      ctx.fillStyle = '#4a4f57'; ctx.beginPath(); ctx.ellipse(m.x, m.y, 0.42, 0.3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#5e646d'; ctx.beginPath(); ctx.ellipse(m.x, m.y, 0.3, 0.21, 0, 0, 7); ctx.fill();
      if (wet > 0 || WEATHER.t > 0.5) { // a puddle beside it
        const h = h32(m.x, m.y, 9), px = m.x + ((h & 3) - 1.5) * 1.2, py = m.y + 1.4, rw = 1.1 + (h % 7) * 0.2;
        ctx.fillStyle = 'rgba(70,86,108,.45)'; ctx.beginPath(); ctx.ellipse(px, py, rw, rw * 0.4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(200,215,235,.25)'; ctx.beginPath(); ctx.ellipse(px - rw * 0.25, py - rw * 0.1, rw * 0.5, rw * 0.12, 0, 0, 7); ctx.fill();
        if (wet > 0) { const u = (time * 1.3 + h % 10 / 10) % 1; ctx.strokeStyle = `rgba(220,232,245,${0.5 * (1 - u)})`; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.ellipse(px + ((h >> 4) % 5 - 2) * 0.2, py, u * 0.6, u * 0.24, 0, 0, 7); ctx.stroke(); }
      }
    }
  }
  if (wet > 0) { // splashes all over the view
    ctx.strokeStyle = 'rgba(225,235,248,.55)'; ctx.lineWidth = Math.max(0.04, 0.8 / z); ctx.beginPath();
    const n = Math.min(160, (v.x1 - v.x0) * (v.y1 - v.y0) / 40 * wet);
    for (let i = 0; i < n; i++) {
      const sd = Math.floor(time * 4) * 977 + i * 131, x = v.x0 + ((h32(sd, i, 11) % 10000) / 10000) * (v.x1 - v.x0), y = v.y0 + ((h32(i, sd, 12) % 10000) / 10000) * (v.y1 - v.y0), u = (time * 4) % 1;
      ctx.moveTo(x + u * 0.3, y); ctx.ellipse(x, y, u * 0.3, u * 0.12, 0, 0, 7);
    }
    ctx.stroke();
  }
}
// over the items, before the night: steam, breath, snow and seeds in the air
export function drawAmbientAir(ctx, v, z, time) {
  if (z < 2.5) return;
  const pf = puff();
  for (const p of PARTS) {
    if (p.x < v.x0 - 5 || p.x > v.x1 + 5 || p.y < v.y0 - 5 || p.y > v.y1 + 20) continue;
    const y = p.y - p.hgt;
    if (p.k === 'n' || p.k === 'k') { ctx.globalAlpha = 1 - p.t / p.T * 0.5; ctx.fillStyle = p.leaf ? '#8a6238' : '#f6f9fc'; ctx.fillRect(p.x - 0.07, y - 0.07, 0.14, 0.14); continue; }
    ctx.globalAlpha = (p.k === 's' ? 0.32 : p.k === 'b' ? 0.42 : 0.4) * Math.min(1, p.t * 4) * (1 - p.t / p.T);
    ctx.drawImage(pf, p.x - p.r, y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;
}
// in the night pass ('lighter' compositing is set by the caller): embers, phone screens, trolleybus sparks
export function drawAmbientNight(ctx, life, night, time, inV) {
  if (night < 0.2) return;
  ctx.globalCompositeOperation = 'lighter';
  for (const p of people) if (p.night) { ctx.globalAlpha = night; p.night(ctx); }
  for (const w of life.walkers) if (w._act && w._phone && inV(w.x, w.y, 2)) { const [hx, hy] = handAt('phone', 0, w._phone[0], w.x, w.y); ctx.globalAlpha = night * 0.9; ctx.drawImage(glow('#9fd0ff'), hx - 0.55, hy - 0.75, 1.1, 1.1); }
  for (const c of life.cars) {
    if (c.type !== 'trolley' || !inV(c.x, c.y, 15)) continue;
    const dt = Math.max(0, Math.min(0.25, time - (c._sparkTime ?? (time - 1 / 60))));
    c._sparkTime = time;
    if (c._spk == null || time - c._spk > 4) {
      const chance = c.v > 3 && c.v < 6 ? 0.016 : 0.006;
      if (R() >= 1 - Math.pow(1 - chance, 60 * dt)) continue;
      c._spk = time;
    }
    const e = time - c._spk; if (e > 0.5) continue;
    for (const b of [-0.3, 0.3]) {
      if ((c._spk * 10 | 0) % 2 && b < 0) continue;
      const p = G(c, -4.9, b), x = p[0], y = p[1] - 5.8 * K, fl = Math.random();
      ctx.globalAlpha = night * (1 - e / 0.5) * (0.6 + 0.4 * fl); ctx.drawImage(glow('#bfe0ff'), x - 4, y - 4, 8, 8);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 0.15, y - 0.15, 0.3, 0.3);
      ctx.fillStyle = '#ffe9a8'; for (let i = 0; i < 5; i++) ctx.fillRect(x + (Math.random() - 0.5) * 1.6, y + e * 6 * Math.random() + i * 0.2, 0.1, 0.1);
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
// a street lamp's brightness: they come on one by one at dusk, warming up; a few old ones flicker
export function lampK(l, time, night) {
  const h = l._h ?? (l._h = h32(l.x, l.y, 7)), th = 0.22 + (h % 1000) / 1000 * 0.34;
  let k = clamp01((night - th) / 0.14);
  if (k > 0 && h % 13 === 0) { const f = Math.sin(time * 13 + h) * Math.sin(time * 7.3 + (h >> 3)); if (f > 0.45 || ((time * 0.31 + h % 50) % 9) < 0.7) k *= 0.12; }
  return k;
}
export const treeShake = (p, time) => { const t0 = SHAKE.get(p); if (t0 === undefined) return 0; const e = time - t0; return Math.sin(e * 28) * 0.16 * Math.exp(-e * 2.6); };

// ---------------------------------------------------------------- screen space: rain, fog
function rainK() { return FORCE_RAIN ?? WEATHER.rainRate ?? 0; }
export function drawAmbientScreen(ctx, W, H, dt, night, time, camDx = 0, camDy = 0) {
  const rk = rainK();
  camDx = Math.max(-60, Math.min(60, camDx || 0)); camDy = Math.max(-60, Math.min(60, camDy || 0));
  if (rk > 0) {
    const want = Math.min(20000, Math.max(0, Math.round(W * H / 2400 * rk) || 0));
    while (rain.length < want) rain.push({ x: R() * W, y: R() * H, l: 10 + R() * 14, s: 0.7 + R() * 0.5 });
    rain.length = Math.min(rain.length, want);
    const wx = (WEATHER.windX || 0) * 18;
    ctx.strokeStyle = night > 0.4 ? 'rgba(170,185,210,.4)' : 'rgba(96,116,148,.42)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (const p of rain) {
      p.y += 700 * p.s * dt - camDy; p.x += wx * dt - camDx;
      if (p.y > H) { p.y -= H + 20; p.x = R() * W; } if (p.y < -30) p.y += H + 30; if (p.x < -20) p.x += W + 40; if (p.x > W + 20) p.x -= W + 40;
      ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - wx * 0.03 * p.l / 14, p.y - p.l);
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(40,55,75,${0.08 * rk})`; ctx.fillRect(0, 0, W, H); // wet, grey
  }
  const fog = FORCE_FOG ?? WEATHER.fog ?? 0;
  if (fog > 0) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    const c = night > 0.5 ? '120,125,140' : '214,219,226';
    g.addColorStop(0, `rgba(${c},${0.62 * fog})`); g.addColorStop(0.55, `rgba(${c},${0.38 * fog})`); g.addColorStop(1, `rgba(${c},${0.24 * fog})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
}
// speech bubbles, queued for the shared layout over everything (kr/bubbles.js); called with the world transform set
export function drawAmbientTop(ctx, time) {
  for (let i = SAY.length - 1; i >= 0; i--) {
    const b = SAY[i], e = time - b.t0; if (e > b.T) { SAY.splice(i, 1); continue; }
    const r = spk(b.ref), wx = r.x, wy = r.y - b.hgt * (r.s || 1);
    queueBubble(ctx, wx, wy, b.text, { style: 'say', alpha: Math.min(1, e / 0.15, (b.T - e) / 0.3), t: e, prio: b.reply ? 2 : 3, key: 'a' + b.id });
  }
}
// the buildings whose lit windows were drawn this frame (for a tap on a window)
export function noteLitBuildings(list) { winBlds = list; }

// the nearest one standing with the tapped person answers after a moment (one answer, never a chorus)
function answer(ref, x, y, time) {
  let best = null, bd = 3.4;
  for (const q of people) { if (q.S === ref) continue; const d = Math.hypot(q.x - x, q.y - y); if (d > 0.3 && d < bd) { bd = d; best = { ref: q.S, hgt: q.hitLift ? 2.3 : 2.9, say: q.kid ? 'kid' : 'reply', seed: q.scene.seed } } }
  if (!best && dbgLife) for (const w of dbgLife.walkers) { if (w === ref) continue; const d = Math.hypot(w.x - x, w.y - y); if (d > 0.3 && d < Math.min(bd, 2.4)) { bd = d; best = { ref: w, hgt: 2.9, say: 'reply', seed: w.seed } } }
  if (best) PENDING.push({ ref: best.ref, text: pickSay(best.say, ((best.seed >>> 0) + Math.floor(time * 7)) >>> 0), hgt: best.hgt, at: time + 1.5 });
}
function stepSay(time) {
  for (let i = PENDING.length - 1; i >= 0; i--) { const q = PENDING[i]; if (time < q.at) continue; PENDING.splice(i, 1); say(q.ref, q.text, time, q.hgt, true); }
}
// ---------------------------------------------------------------- taps
export function ambientTap(p, z, life, time, night = 0) {
  if (OFF || z < 2.5) return false;
  const tol = Math.max(0.25, 10 / z);
  // a person: the one in front (largest y) whose figure covers the tap
  let best = null, by = -1e9;
  const test = (x, y, s, lift, ref) => { const hw = 0.5 * s + tol, top = y - 2.6 * s - (lift || 0) - tol, bot = y + tol * 0.6 - (lift || 0); if (Math.abs(p.x - x) < hw && p.y > top && p.y < bot && y > by) { by = y; best = ref; } };
  for (const pp of people) test(pp.x, pp.y, pp.s, pp.hitLift, { scene: pp });
  for (const w of life.walkers) if (!(w.slip > 0) && w.kind !== 'sled') test(w.x, w.y, w.old ? 0.95 : 1, 0, { w });
  if (best) {
    if (best.w) {
      const w = best.w; w._act = { a: 'wave', t: 0, T: 2.4, x: w.x, y: w.y, d: w.d }; say(w, pickSay(w.old ? 'old' : 'adult', (w.seed + Math.floor(time)) >>> 0), time);
      answer(w, w.x, w.y, time);
    } else {
      const pp = best.scene; pp.S.wave = time + 2.2; say(pp.S, pickSay(pp.say, (pp.scene.seed + Math.floor(time * 3)) >>> 0), time, pp.hitLift ? 2.3 : 2.9);
      answer(pp.S, pp.x, pp.y, time);
      if (pp.flock) scare(pp.flock);
    }
    return true;
  }
  // pigeons on the ground
  for (const f of life.flocks || []) if (f.st === 'ground' && f.birds.some(b => Math.hypot(b.x - p.x, (b.y - 0.15) - p.y) < 0.9 + tol)) { f.st = 'fly'; f.t = 8 + R() * 8; triggerSound('flap', 0.05); return true; }
  for (const pp of people) if (pp.flock && pp.flock.st === 'ground' && pp.flock.birds.some(b => Math.hypot(b.x - p.x, b.y - 0.15 - p.y) < 0.9 + tol)) { scare(pp.flock); return true; }
  // a vehicle (the body stands ~1 m up on screen)
  for (const c of life.cars) {
    const L = c.type === 'trolley' ? 12 : c.type === 'bus' || c.type === 'truck' ? 7.5 : 4.4;
    for (const oy of [0, 0.9]) {
      const ex = p.x - c.x, ey = p.y + oy - c.y + (c.z || 0) * 0.8, along = ex * c.dx + ey * c.dy, lat = -ex * c.dy + ey * c.dx;
      if (Math.abs(along) < L / 2 + tol && Math.abs(lat) < 1.3 + tol) { c._flash = performance.now() / 1000; triggerSound('honk', 0.08); return true; }
    }
  }
  // a window at night: a dark one lights up, a lit one has its curtain drawn
  if (night > 0.3 && z >= 5) {
    for (const b of winBlds) for (const list of [b._lit, b._off]) for (const o of list || []) {
      const w = o.w, ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L, P = (t, zz) => [w.x1 + ux * t, w.y1 + uy * t - zz * K];
      const q = [P(o.t0, o.f * 3 + 0.5), P(o.t1, o.f * 3 + 0.5), P(o.t1, o.f * 3 + 2.7), P(o.t0, o.f * 3 + 2.7)];
      let sg = 0, ok = true;
      for (let i = 0; i < 4; i++) { const a = q[i], c = q[(i + 1) % 4], cr = (c[0] - a[0]) * (p.y - a[1]) - (c[1] - a[1]) * (p.x - a[0]); if (Math.abs(cr) < 1e-9) continue; const s = Math.sign(cr); if (!sg) sg = s; else if (s !== sg) { ok = false; break; } }
      if (ok) { WIN_TAPS.set(o, time); return true; }
    }
  }
  // a tree: it shakes and the snow comes down
  let tb = null, td = 1e9;
  for (const [i, j] of tilesIn(p.x - 3, p.y - 2, p.x + 3, p.y + 12)) {
    const t = getTile(i, j); if (!t) continue;
    for (const q of t.pts) {
      if (q.kind !== 'tree' && q.kind !== 'yard_tree') continue;
      const rw = Math.max(1.4, Math.min(3.5, (q.r || 2.5) * 0.7)), dy = q.y - p.y;
      if (Math.abs(p.x - q.x) < rw && dy > -0.5 && dy < rw * 2 + 2.5) { const d = Math.abs(p.x - q.x) + Math.abs(dy - rw); if (d < td) { td = d; tb = q; } }
    }
  }
  if (tb) {
    SHAKE.set(tb, time);
    const rw = Math.max(1.6, Math.min(5, (tb.r || 2.5) * 0.8)), snowy = WEATHER.kind !== 'rain' && WEATHER.t < 2;
    for (let i = 0; i < 26; i++) PARTS.push({ k: 'n', x: tb.x + (R() - 0.5) * rw * 1.8, y: tb.y + (R() - 0.5) * 0.8, hgt: rw * 1.1 + R() * rw * 1.6, vx: (R() - 0.5) * 0.6, vh: R() * 0.8, t: 0, T: 3, leaf: !snowy });
    return true;
  }
  return false;
}
export function litBuildingsHint() { return winBlds.length; }
// for tests: what is in the scene now
export const ambientDebug = () => ({ cars: dbgLife ? dbgLife.cars.map(c => [c.x, c.y, c.type, !!c._flash]) : [], walkers: dbgLife ? dbgLife.walkers.map(w => [w.x, w.y, w._act && w._act.a]) : [], flocks: dbgLife ? (dbgLife.flocks || []).map(f => [f.cx, f.cy, f.st]) : [], shake: SHAKE.size, people: people.map(p => [p.scene.kind, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]), parts: PARTS.length, marks: MARKS.length, say: SAY.length, cat: !!cat });
