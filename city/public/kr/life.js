// Life on the streets: walkers who slip on ice, kids' snowball fights, cars, trams, smoke,
// fireworks, falling snow, and the cut-away flats where residents watch TV on the sofa.
import { dwellingAt, stepCars, stepCrossers, stepPolice, onCarriageway, lanesOf, laneOffset, project } from './traffic.js';
import { drawVehicle, drawTramModel, truckKind, G } from './vehicles.js';
import { stepIndustry, railNext } from './industry.js';
import { hash, pointAt, getTile, tilesIn, liftAt } from './data.js';
import { K, mkCanvas, prism, rectPts, pick, SPR, drawSpr } from './draw.js';
import { ASSET_V } from './assetv.js';
import { carSnow, hitsBuilding } from './yard.js';
import { snowy, icy } from './weather.js';

const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const R = Math.random;

// ---------------------------------------------------------------- people sprites
// Street people are 18 Sculta models (tools/build_people.py -> assets/people.webp + people_mask.png + people.json):
// a babushka, an office man, a steelworker, kids in snowsuits... each 4 directions x (standing + 6 walking frames).
// Every pixel carries its region (coat, hat, trousers, bag, hair, skin, a printed pattern) in the mask, and each
// person gets their own colours per region from the palettes in people.json, picked by the seed.
// Until that atlas arrives (or if it fails) the old grey sheet tinted per person stands in.
let sheetImg = null, FW = 24, FH = 36;
const PPL = { meta: null, col: null, msk: null, pools: null, tints: new Map() };
export function setPeopleSheet(img, m) {
  tints.clear(); sheetImg = img; FW = m.frameW; FH = m.frameH;
  if (!PPL.meta && !PPL.loading) loadPeople(m.image.replace(/[^/]*$/, '')); // the people atlas sits next to the old sheet
}
// the atlases kept as plain pixels, not as canvases: they are only ever read, and a canvas of their size counts against
// the WebView's canvas memory cap (iOS) for nothing. mask: one channel (the region id in red)
export function pixelsOf(im, mask) {
  const c = mkCanvas(im.width, im.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height); c.width = c.height = 1;
  if (!mask) return { w: d.width, h: d.height, data: d.data, ch: 4 };
  const a = d.data, out = new Uint8Array(a.length >> 2); for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = a[i];
  return { w: d.width, h: d.height, data: out, ch: 1 };
}
// a sub-rectangle as getImageData would give it (an ImageData for colour, a bare channel for a mask; outside reads 0)
export function rectOf(P, x, y, w, h) {
  const ch = P.ch, out = ch === 4 ? new ImageData(w, h) : null, o = out ? out.data : new Uint8Array(w * h);
  const x0 = Math.max(0, x), x1 = Math.min(P.w, x + w);
  if (x1 > x0) for (let r = 0; r < h; r++) { const sy = y + r; if (sy < 0 || sy >= P.h) continue; o.set(P.data.subarray((sy * P.w + x0) * ch, (sy * P.w + x1) * ch), (r * w + x0 - x) * ch); }
  return out || o;
}
async function loadPeople(base) {
  PPL.loading = true;
  try {
    const v = '?v=' + ASSET_V, img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = base + src + v; });
    const [meta, col, msk] = await Promise.all([fetch(base + 'people.json' + v).then(r => r.json()), img('people.webp'), img('people_mask.png')]);
    PPL.col = pixelsOf(col); PPL.msk = pixelsOf(msk, true);
    const pools = { adult: [], old: [], kid: [], worker: [], janitor: [] };
    meta.models.forEach((m, i) => {
      const t = m.tags; m.i = i; m.has = new Set(t);
      if (t.includes('kid')) pools.kid.push(m);
      else if (t.includes('worker')) (m.name === 'janitor' ? pools.janitor : pools.worker).push(m);
      else { if (t.includes('old')) pools.old.push(m); else pools.adult.push(m); }
    });
    if (!pools.janitor.length) pools.janitor = pools.worker;
    PPL.pools = pools; PPL.meta = meta;
  } catch (e) { PPL.failed = true; }
}
const mix32 = (a, b) => { let h = (a ^ Math.imul(b + 0x9e3779b9, 0x85ebca6b)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
// which model a person is: kids, the elderly and workers have their own; everyone else from the street pool
// (now and then an old person in it too, for the people at stops and stalls)
function modelFor(seed, opts) {
  const P = PPL.pools, h = mix32(seed, 7);
  const pool = opts.kid ? P.kid : opts.worker === 'janitor' ? P.janitor : opts.worker || opts.coat ? P.worker
    : opts.old ? P.old : (h % 9 === 0 ? P.old : P.adult);
  return (pool.length ? pool : P.adult)[(h >>> 4) % (pool.length || P.adult.length)];
}
function palFor(m) {
  const pal = PPL.meta.pal, out = Object.assign({}, pal.default);
  const t = m.tags.find(t => pal[t]); if (t) Object.assign(out, pal[t]);
  return out;
}
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
function hueMat(deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [0.299 + 0.701 * c + 0.168 * s, 0.587 - 0.587 * c + 0.330 * s, 0.114 - 0.114 * c - 0.497 * s,
    0.299 - 0.299 * c - 0.328 * s, 0.587 + 0.413 * c + 0.035 * s, 0.114 - 0.114 * c + 0.292 * s,
    0.299 - 0.3 * c + 1.25 * s, 0.587 - 0.588 * c - 1.05 * s, 0.114 + 0.886 * c - 0.203 * s];
}
// the person's own copy of their model's block, recoloured region by region (cached: a few dozen people on screen)
function personBlock(m, seed, coatOver) {
  const pal = palFor(m), M = PPL.meta, R = M.regions, pick = {};
  let key = m.i + ':';
  for (const r in R) { if (!R[r] || !pal[r]) continue; const l = pal[r]; pick[r] = r === 'coat' && coatOver && !m.has.has('worker') ? coatOver : l[mix32(seed, R[r] * 31) % l.length]; key += pick[r] + ','; }
  let cv = PPL.tints.get(key);
  if (cv) { PPL.tints.delete(key); PPL.tints.set(key, cv); return cv; } // most recently used last
  const bw = M.cw * (1 + M.walk), bh = M.ch * 4;
  const d = rectOf(PPL.col, m.x, m.y, bw, bh), px = d.data;
  const mk = rectOf(PPL.msk, m.x, m.y, bw, bh);
  const byId = [];
  for (const r in R) {
    const id = R[r]; if (!id || pick[r] === undefined) continue;
    const v = pick[r];
    byId[id] = r === 'skin' ? { mul: v } : r === 'hue' ? { mat: hueMat(v) } : { rgb: hexRgb(v), ref: m.ref[r] || 160 };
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
  PPL.tints.set(key, cv);
  if (PPL.tints.size > 64) PPL.tints.delete(PPL.tints.keys().next().value); // drop the longest unused
  return cv;
}

// the old fallback: one grey sheet, hat and coat tinted by hue
const COATS = ['#2c3340', '#5a2a35', '#3b4a3a', '#6b4a33', '#24415f', '#7a2f2f', '#4d4d55', '#8a6a3c', '#2f5d6b', '#b8463d', '#d9a441', '#5f4b8b'];
const HATS = ['#b8463d', '#2c3340', '#e9e2cf', '#3a6ea5', '#d9a441', '#6b4a33', '#4f7a4c', '#c0c4ca'];
const tints = new Map();
export function personSheet(seed, coatOver) {
  seed = seed >>> 0;
  const key = (seed % HATS.length) + ':' + (coatOver || (seed >>> 8) % COATS.length);
  let cv = tints.get(key);
  if (cv || !sheetImg) return cv || null;
  cv = mkCanvas(sheetImg.width, sheetImg.height);
  const c = cv.getContext('2d'); c.drawImage(sheetImg, 0, 0);
  const d = c.getImageData(0, 0, cv.width, cv.height), px = d.data;
  const hat = hexRgb(HATS[seed % HATS.length]), coat = hexRgb(coatOver || COATS[(seed >>> 8) % COATS.length]);
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 10) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b), lum = (r + g + b) / 3;
    if (sat > 28 || lum < 70) continue;
    const y = ((i / 4) / cv.width | 0) % FH;
    const col = y < FH * 0.4 ? hat : y > FH * 0.74 ? [58, 60, 70] : coat, k = lum / 200; // trousers and boots below the coat
    px[i] = Math.min(255, col[0] * k); px[i + 1] = Math.min(255, col[1] * k); px[i + 2] = Math.min(255, col[2] * k);
  }
  c.putImageData(d, 0, 0);
  tints.set(key, cv); if (tints.size > 128) tints.delete(tints.keys().next().value);
  return cv;
}
const PERSON_H = 2.7; // metres covered by a frame of the old sheet
const ROW = { down: 0, left: 1, right: 2, up: 3 };
// draw a person standing at (x, y). frame: 0-3 as the callers count steps (0 = standing / mid-step);
// opts: scale, coat (a colour: work clothes), rot (fallen over), lift, and for the model choice kid / old / worker,
// ph (the walk phase 0..1: one cycle of both legs, see walkPhase; f6 = a sixth of it, the old callers), idle (standing
// still). Returns the model drawn (or null).
export function drawPerson(ctx, x, y, seed, dir, frame, opts = {}) {
  seed = seed >>> 0;
  const row = ROW[dir] || 0, M = PPL.meta;
  let img, sx, sy, fw, fh, w, h, ax, ay, m = null;
  if (M) {
    m = modelFor(seed, opts);
    img = personBlock(m, seed, opts.coat);
    const ph = opts.ph != null ? opts.ph : opts.f6 != null ? opts.f6 / 6 : null, nw = M.walk;
    const col = opts.idle ? 0 : 1 + (ph != null ? ((Math.floor(ph * nw) % nw) + nw) % nw : Math.round((frame & 3) * nw / 4) % nw);
    const k = (m.has.has('kid') ? (opts.scale || 0.66) / 0.66 : opts.scale || 1) * M.disp / M.ppm; // kid models are small already: callers' kid scale (~0.66) is their full size
    fw = M.cw; fh = M.ch; sx = col * fw; sy = row * fh; w = fw * k; h = fh * k; ax = w / 2; ay = M.ay * k;
  } else {
    img = personSheet(seed, opts.coat); if (!img) return null;
    const k = (opts.scale || 1) * PERSON_H / FH;
    fw = FW; fh = FH; sx = (frame & 3) * FW; sy = row * FH; w = fw * k; h = fh * k; ax = w / 2; ay = h;
  }
  const sw = M ? w * 0.7 : w;
  ctx.fillStyle = 'rgba(40,55,80,.22)'; ctx.beginPath(); ctx.ellipse(x + 0.15, y, sw * 0.32, sw * 0.12, 0, 0, 7); ctx.fill();
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; // pixel art: crisp when the camera is close
  if (opts.rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(opts.rot);
    ctx.drawImage(img, sx, sy, fw, fh, -ax, -ay, w, h);
    ctx.restore();
  } else ctx.drawImage(img, sx, sy, fw, fh, x - ax, y - ay - (opts.lift || 0), w, h);
  ctx.imageSmoothingEnabled = sm;
  return m;
}
// the walk phase of someone moving (o keeps the state: o._wx, o._wy, o._wt, o._wp, o._ws): it advances with the distance
// actually covered, one cycle of both legs per stride metres, so the feet never slide whatever the speed; moving = false
// once they have not moved for a moment (then draw the standing frame)
export function walkPhase(o, x, y, time, stride = 1.5) {
  const t = o._wt, d = Math.hypot(x - (o._wx ?? x), y - (o._wy ?? y));
  o._wx = x; o._wy = y; o._wt = time;
  if (o._wp == null) o._wp = ((o.seed || 0) & 7) / 8;
  if (t == null || time < t || d > 6) { o._ws = 0.3; return { ph: o._wp, moving: false }; } // first sight, a jump
  if (d > 1e-4) { o._wp = (o._wp + d / stride) % 1; o._ws = 0; } else o._ws = (o._ws || 0) + (time - t);
  return { ph: o._wp, moving: o._ws < 0.25 };
}
const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
// for ./ambient.js: the act sheet (sitting, waving, smoking...) shares the people's models and colours; HOOKS.walker draws a
// walker who stopped to do something, HOOKS.car adds to a vehicle (bus doors, a flash of the lights)
export const PEOPLE_KIT = { PPL, modelFor, palFor, mix32, hexRgb, hueMat, dirOf };
export const HOOKS = { walker: null, car: null };

// ---------------------------------------------------------------- the simulation
function farFromView(v, x, y) {
  const mx = (v.x1 - v.x0) * 1.5, my = (v.y1 - v.y0) * 1.5;
  return x < v.x0 - mx || x > v.x1 + mx || y < v.y0 - my || y > v.y1 + my;
}
function sceneDt(scene, dt, far) {
  const elapsed = (scene.pending || 0) + dt;
  if (far && elapsed < 1) { scene.pending = elapsed; return 0; }
  scene.pending = 0;
  return elapsed;
}
export class Life {
  constructor() {
    this.walkers = []; this.cars = []; this.trams = []; this.groups = new Map(); this.smoke = []; this.fx = []; this.snow = [];
    this.balls = []; this.fireworks = []; this.crossers = []; this.view = null; this.lastCam = null;
  }
  routesNear(v, kinds) {
    const out = [];
    for (const [i, j] of tilesIn(v.x0 - 60, v.y0 - 60, v.x1 + 60, v.y1 + 60)) {
      const t = getTile(i, j); if (!t) continue;
      if (kinds === 'rail') { for (const r of t.rails) if ((r.cls === 'tram' || r.cls === 'lrt') && r.len > 60 && !(r.flags & 2)) out.push(r); }
      else for (const r of t.roads) if (kinds.includes(r.cls) && r.len > 25 && !(r.flags & 2) && !(r.flags & 16)) out.push(r);
    }
    return out;
  }
  update(dt, v, z, now) {
    this.view = v;
    const area = (v.x1 - v.x0) * (v.y1 - v.y0);
    const pad = 40, inV = (x, y, m = pad) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
    // walkers
    const wantW = z >= 2.5 ? Math.max(1, Math.round(Math.min(14, Math.round(area / 9000) + 1) * (this.walkDensity ?? 1))) : 0; // only a handful of made-up passers-by: the real players are the life of the street
    this.walkers = this.walkers.filter(w => !w.gone && inV(w.x, w.y, 80));
    if (this.walkers.length < (this.started && z >= 3 ? wantW * 0.5 : wantW)) { // once the scene is set, most people come out of the entrances
      const routes = this.routesNear(v, ['res', 'ter', 'sec', 'pri', 'foot', 'ped', 'path']);
      for (let k = 0; k < 6 && routes.length && this.walkers.length < wantW; k++) {
        const r = routes[R() * routes.length | 0], side = r.cls === 'foot' || r.cls === 'path' || r.cls === 'ped' ? (R() - 0.5) * r.w * 0.6 : (R() < 0.5 ? -1 : 1) * (r.w / 2 + (r.cls === 'res' ? 1.3 : 2.4));
        const d = R() * r.len, p = pointAt(r.pts, d), x = p.x - p.dy * side, y = p.y + p.dx * side;
        if (!inV(x, y, 30) || blocked(null, x, y, x, y)) continue;
        // the pavement stretch this walker may use: from d both ways until the offset point runs onto a carriageway
        // (the other half of a dual carriageway, a crossing road at a junction) or the road ends
        const ok = (dd, mrg) => { const q = pointAt(r.pts, dd); return !onCarriageway(q.x - q.dy * side, q.y + q.dx * side, mrg); };
        if (!ok(d, 0.6)) continue;
        let d0 = d, d1 = d;
        while (d0 > 3 && ok(d0 - 3, 0.6)) d0 -= 3;
        while (d1 < r.len - 3 && ok(d1 + 3, 0.6)) d1 += 3;
        if (d1 - d0 < 6) continue;
        const kind = R() < 0.1 && snowy() ? 'sled' : R() < 0.08 ? 'dog' : R() < 0.07 && r.cls !== 'pri' && r.cls !== 'sec' ? 'janitor' : 'walk';
        this.walkers.push(vary({ r, side, d, d0, d1, dirn: R() < 0.5 ? 1 : -1, sp: kind === 'janitor' ? 0.3 : 0.9 + R() * 0.6, seed: (R() * 4e9) >>> 0, x, y, kind, slip: 0, slipT: 60 + R() * 240, fall: R() < 0.5 ? 1 : -1 }));
      }
    }
    // residents come out of their entrances and set off to the street
    if (z >= 3 && this.walkers.length < wantW && (this.doorT = (this.doorT || 0) - dt) <= 0) {
      this.doorT = 0.6 + R() * 1.2;
      const doors = [];
      for (const [i, j] of tilesIn(v.x0, v.y0, v.x1, v.y1)) { const t = getTile(i, j); if (t) for (const b of t.blds) if (b._doors) for (const d of b._doors) if (inV(d.x, d.y, -10)) doors.push(d); }
      for (let tries = 0; tries < 4 && doors.length; tries++) {
        const d = doors[R() * doors.length | 0];
        const w = vary({ x: d.x, y: d.y, dx: d.nx, dy: d.ny, sp: 0.9 + R() * 0.5, seed: (R() * 4e9) >>> 0, kind: R() < 0.06 ? 'dog' : 'walk', slip: 0, slipT: 60 + R() * 240, fall: R() < 0.5 ? 1 : -1, a: 0, side: 1e9 });
        const ox = d.x + d.nx * 2.5, oy = d.y + d.ny * 2.5; // first a few steps away from the door
        w.x = ox; w.y = oy;
        if (!nextPavement(w)) continue;
        const tx = w.link ? w.link.x1 : ox, ty = w.link ? w.link.y1 : oy;
        if (blocked(w, d.x + d.nx * 0.1, d.y + d.ny * 0.1, tx, ty)) continue;
        w.link = mkLink(d.x, d.y, tx, ty); w.x = d.x; w.y = d.y; this.walkers.push(w); break;
      }
    }
    for (const w of this.walkers) {
      if (w._act) { w.idle = true; continue; }
      if (w.slip > 0) { w.slip += dt; if (w.slip > 2.6) { w.slip = 0; w.slipT = 120 + R() * 300; } continue; }
      if (w.kind === 'janitor') { w.work = (w.work || 0) + dt; if (w.work % 9 > 7) continue; } // a breather now and then, leaning on the scraper
      w.slipT -= dt;
      if (w.slipT <= 0 && w.kind === 'walk') { if (!icy()) { w.slipT = 60 + R() * 120; } else { w.slip = 0.001; this.fx.push({ t: 0, x: w.x, y: w.y, kind: 'ice' }); continue; } } // only on ice, and seldom: a few a minute in a busy street, not one each 40 s
      w.a = Math.min(1, (w.a ?? 0) + dt); // fade in where they appear
      w.idle = false;
      if (w.link) { // walking over to the next pavement: round the corner, or across the street
        const L = w.link, ux = (L.x1 - L.x0) / L.len, uy = (L.y1 - L.y0) / L.len;
        if (L.cr && !L.go && L.t >= L.cr.t0) { // at the kerb: stand, look both ways, go only when no car is coming
          L.wt = (L.wt || 0) + dt; w.idle = true;
          if (L.wt > 0.8 && !carComing(this.cars, L)) { L.go = true; }
          else { const lk = Math.floor(L.wt / 1.1) & 1 ? 1 : -1; w.dx = -uy * lk; w.dy = ux * lk; continue; }
        }
        const brisk = L.cr && L.go && L.t < L.cr.t1 ? 1.7 : 1; // across the carriageway briskly
        L.t += w.sp * brisk * dt / L.len;
        if (L.cr && !L.go) L.t = Math.min(L.t, L.cr.t0);
        const k = Math.min(1, L.t); w.x = L.x0 + (L.x1 - L.x0) * k; w.y = L.y0 + (L.y1 - L.y0) * k; w.dx = ux; w.dy = uy;
        if (L.t >= 1) {
          w.link = null;
          if (L.board) { w.gone = true; continue; } // climbed aboard the bus
          if (L.stop) { w.waitBus = { t: 0, scan: 0, fx: L.stop.fx, fy: L.stop.fy, stop: L.stop }; }
        }
        continue;
      }
      if (w.waitBus) { // standing at the bus stop, facing the road
        const B = w.waitBus; B.t += dt; w.idle = true; w.dx = B.fx; w.dy = B.fy;
        if ((B.scan -= dt) <= 0) {
          B.scan = 0.5;
          const bus = this.cars.find(c => (c.type === 'bus' || c.type === 'trolley') && Math.abs(c.x - w.x) < 22 && Math.abs(c.y - w.y) < 22 && dwellingAt(c, B.stop));
          if (bus) { // walk up to the door on the kerb side
            const sd = ((w.x - bus.x) * -bus.dy + (w.y - bus.y) * bus.dx) > 0 ? 1 : -1, [gx, gy] = G(bus, (R() - 0.3) * 3, sd * 1.7);
            if (blocked(w, w.x, w.y, gx, gy)) continue;
            const L = Math.hypot(gx - w.x, gy - w.y) || 1;
            w.waitBus = null; w.link = { x0: w.x, y0: w.y, x1: gx, y1: gy, len: L, t: 0, board: true }; w.sp = Math.max(w.sp, 1.2);
            continue;
          }
        }
        if (B.t > 60) { // gave up: back to the pavement they came from
          w.waitBus = null; w.bus = false;
          const ret = B.stop.ret, L = Math.hypot(ret.x - w.x, ret.y - w.y) || 1;
          w.link = { x0: w.x, y0: w.y, x1: ret.x, y1: ret.y, len: L, t: 0 };
        }
        continue;
      }
      if (w.bus && w.r && (w.busScan = (w.busScan || 0) - dt) <= 0) { // heading for the bus: look for a stop close by
        w.busScan = 1.5;
        const st = findBusStop(w);
        if (st) { const L = Math.hypot(st.x - w.x, st.y - w.y) || 1; w.link = { x0: w.x, y0: w.y, x1: st.x, y1: st.y, len: L, t: 0, stop: st }; continue; }
      }
      const prevD = w.d, prevDir = w.dirn;
      w.d += w.dirn * w.sp * dt;
      const lo = w.d0 ?? 0, hi = w.d1 ?? w.r.len;
      if (w.d < lo || w.d > hi) {
        w.d = Math.max(lo, Math.min(hi, w.d));
        if (!nextPavement(w)) w.dirn *= -1; // a dead end: only then back the way they came
        if (w.link) continue;
      }
      const p = pointAt(w.r.pts, w.d), x = p.x - p.dy * w.side, y = p.y + p.dx * w.side;
      if (blocked(w, w.x, w.y, x, y)) { w.d = prevD; w.dirn = -prevDir; continue; }
      w.x = x; w.y = y; w.dx = p.dx * w.dirn; w.dy = p.dy * w.dirn;
    }
    // cars and marshrutkas
    const wantC = z >= 1.2 ? Math.round(Math.min(26, (area / 9000 + 2) * (this.density || 1))) : 0; // a car now and then: moments, not a jam
    if (this.cars.length < wantC) {
      const routes = this.routesNear(v, ['pri', 'sec', 'ter', 'res']);
      const major = routes.filter(r => r.cls !== 'res');
      for (let k = 0; k < 8 && routes.length && this.cars.length < wantC; k++) {
        const pool = major.length && R() < 0.8 ? major : routes, r = pool[R() * pool.length | 0], dirn = r.flags & 8 ? 1 : R() < 0.5 ? 1 : -1; // one-way: only along the way
        const type = (r.flags & 4) && R() < 0.3 ? 'trolley' : R() < 0.12 && r.cls !== 'res' ? 'bus' : R() < 0.06 ? 'truck' : 'car';
        if (r.len < 30) continue;
        // never inside a junction or just past a stop line
        let d0 = 14 + R() * (r.len - 28); { const p0 = pointAt(r.pts, d0); if (this.started && inV(p0.x, p0.y, 0)) continue; } // after the first frame new cars drive in from off screen
        { const p1 = pointAt(r.pts, d0); if (this.cars.some(o => Math.abs(o.x - p1.x) < 12 && Math.abs(o.y - p1.y) < 12)) continue; } // never on top of another car
        this.cars.push({ r, d: d0, dirn, sp: (r.cls === 'res' ? 5 : 9) + R() * 5, type, seed: (R() * 1e6) | 0, col: pick(CAR_COLS, (R() * 1e6) | 0), laneK: type === 'bus' || type === 'trolley' || type === 'truck' ? 0 : (R() * lanesOf(r)) | 0, x: 0, y: 0, dx: 1, dy: 0 });
        { const c = this.cars[this.cars.length - 1]; c.lane = laneOffset(r, c.laneK); const p = pointAt(r.pts, c.d), off = c.lane * dirn; c.dx = p.dx * dirn; c.dy = p.dy * dirn; c.x = p.x - p.dy * off; c.y = p.y + p.dx * off; c.v = c.sp * 0.6; }
      }
    }
    stepPolice(this, dt, v, z, inV);
    stepCars(this, dt, inV);
    this.binScan = (this.binScan || 0) - dt;
    if (this.binScan <= 0) { this.binScan = 0.4; for (const c of this.cars) if (c.type === 'truck' && !(c.dwell > 0) && c.binD == null && truckKind(c) === 'truck_garbage') findBins(c); } this.age = (this.age || 0) + dt; this.started = this.age > 1.5;
    stepCrossers(this, dt, v, z);
    stepIndustry(this, dt, v, z);
    // trams
    const wantT = z >= 0.8 ? Math.min(3, Math.round(area / 200000) + 1) : 0;
    this.trams = this.trams.filter(t => inV(t.x, t.y, 200));
    if (this.trams.length < wantT) {
      const routes = this.routesNear(v, 'rail');
      if (routes.length) { const r = routes[R() * routes.length | 0]; this.trams.push({ r, d: R() * r.len, dirn: R() < 0.5 ? 1 : -1, sp: 7 + R() * 3, x: 0, y: 0, dx: 1, dy: 0, col: R() < 0.6 ? 0 : 1 }); }
    }
    for (const t of this.trams) { // along the line from piece to piece; at a terminus loop it turns back
      t.d += t.dirn * t.sp * dt;
      if (t.d < 0 || t.d > t.r.len) { const over = t.d < 0 ? -t.d : t.d - t.r.len; t.d = Math.max(0, Math.min(t.r.len, t.d)); if (railNext(t, ['tram', 'lrt'])) t.d += t.dirn * over; else t.dirn *= -1; }
      const p = pointAt(t.r.pts, Math.max(0, Math.min(t.r.len, t.d)));
      t.x = p.x; t.y = p.y; t.dx = p.dx * t.dirn; t.dy = p.dy * t.dirn; t.z = liftAt(t.r, t.d);
    }
    // snowball fights
    for (const g of this.groups.values()) {
      const elapsed = sceneDt(g, dt, farFromView(v, g.p.x, g.p.y));
      if (!elapsed) continue;
      for (const k of g.kids) {
        if (k.throwT > 0) k.throwT -= elapsed;
        if (k.hitT > 0) k.hitT -= elapsed;
      }
      for (const k of g.kids) {
        k.cd -= elapsed;
        if (k.cd <= 0) {
          const target = g.kids[(g.kids.indexOf(k) + 1 + (R() * (g.kids.length - 1) | 0)) % g.kids.length];
          const age = -k.cd, T = 0.45 + R() * 0.3;
          if (age >= T) target.hitT = Math.max(target.hitT, 0.4 - (age - T));
          else if (target !== k) this.balls.push({ x0: k.x, y0: k.y, x1: target.x + (R() - 0.5) * 0.8, y1: target.y + (R() - 0.5) * 0.5, t: age - dt, T, hit: target });
          k.cd += 1.2 + R() * 2.5; k.throwT = 0.3 - age; k.face = target.x > k.x ? 'right' : 'left';
        }
      }
    }
    for (const b of this.balls) {
      b.t += dt;
      if (b.t >= b.T && !b.done) { b.done = true; b.hit.hitT = 0.4; for (let i = 0; i < 6; i++) this.fx.push({ kind: 'puff', t: 0, x: b.x1, y: b.y1, z: 1.1, vx: (R() - 0.5) * 2, vz: R() * 1.5, vy: (R() - 0.5) * 0.5 }); }
    }
    this.balls = this.balls.filter(b => !b.done);
    // particles
    for (const p of this.fx) { p.t += dt; if (p.kind === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 6 * dt; } }
    this.fx = this.fx.filter(p => p.t < (p.kind === 'ice' ? 3 : 0.7));
    const smokeDrag = Math.pow(0.995, 60 * dt), sparkDrag = Math.pow(0.985, 60 * dt);
    for (const s of this.smoke) { s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; s.vz *= smokeDrag; s.r += s.gr * dt; }
    this.smoke = this.smoke.filter(s => s.t < s.T);
    // fireworks
    for (const f of this.fireworks) {
      f.t += dt;
      if (f.phase === 0) { f.z += f.vz * dt; if (f.t > f.up) { f.phase = 1; f.t = 0; f.parts = burst(f); } }
      else for (const p of f.parts) { p.x += p.vx * dt; p.zz += p.vz * dt; p.vz -= 4 * dt; p.vx *= sparkDrag; p.vz *= sparkDrag; }
    }
    this.fireworks = this.fireworks.filter(f => !(f.phase === 1 && f.t > 2.4));
  }
  emitSmoke(x, y, z, big, dt) {
    for (let rate = Math.min(dt, 0.25) * (big ? 6 : 1.6); rate > 0; rate--) {
      if (R() > rate) break;
      this.smoke.push({ x: x + (R() - 0.5) * (big ? 1.5 : 0.2), y, z, vx: 1.4 + R() * 0.8, vz: big ? 3 + R() * 2 : 0.7 + R() * 0.4, r: big ? 2 : 0.35, gr: big ? 2.6 : 0.5, t: 0, T: big ? 9 : 4.5, big });
    }
  }
  launchFirework(x, y) {
    const pal = pick(FW_PAL, (R() * 1e6) | 0);
    this.fireworks.push({ x, y, z: 0, vz: 22 + R() * 10, up: 1.6 + R() * 0.8, t: 0, phase: 0, pal, kind: R() < 0.3 ? 'willow' : 'peony' });
  }
  ensureGroup(p) {
    if (this.groups.has(p)) return this.groups.get(p);
    const r = rng(p.n * 7919 + Math.round(p.x * 13) + Math.round(p.y * 7));
    const n = 2 + (r() * 3 | 0), kids = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + r(); kids.push({ x: p.x + Math.cos(a) * (2 + r() * 2.5), y: p.y + Math.sin(a) * (1.4 + r() * 1.5), seed: (r() * 4e9) >>> 0, cd: r() * 2, throwT: 0, hitT: 0, face: 'down' }); }
    const g = { p, kids };
    this.groups.set(p, g);
    if (this.groups.size > 80) this.groups.delete(this.groups.keys().next().value);
    return g;
  }
}
const CAR_COLS = ['#e9ecef', '#c9ced3', '#2b2f36', '#8e1f2a', '#2a4a7a', '#7d8589', '#e1e4e6', '#4b5a3c', '#b5432f', '#d8c7a0', '#1f3b56', '#5d2d48'];
const FW_PAL = [['#ff5a5a', '#ffd166', '#fff3c4'], ['#5ad1ff', '#c9f2ff', '#ffffff'], ['#b86bff', '#ff7ad9', '#ffe3fb'], ['#7dff8a', '#fff47a', '#ffffff'], ['#ffb347', '#ff6a3d', '#fff0d0']];
function burst(f) {
  const n = 46 + (R() * 30 | 0), parts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, sp = (f.kind === 'willow' ? 6 : 9) + R() * 3;
    parts.push({ x: f.x, zz: f.z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, c: f.pal[i % f.pal.length] });
  }
  return parts;
}

// ---------------------------------------------------------------- drawable pieces
export function drawCar(ctx, c, night) { const f = c.fade !== undefined && c.fade < 1; if (c.z || f) { ctx.save(); if (c.z) ctx.translate(0, -c.z * 0.8); if (f) ctx.globalAlpha = Math.max(0, c.fade); } drawVehicle(ctx, c, night); if (HOOKS.car) HOOKS.car(ctx, c, night); if (c.z || f) ctx.restore(); }
// lateral offset (to the right of the driving direction): two-way roads use the right half; a one-way carriageway
// spreads cars over all its lanes
export function laneFor(r, dirn) { return laneOffset(r, Math.random() * lanesOf(r) | 0); }
export function drawCarLights(ctx, c) {
  const len = c.type === 'bus' || c.type === 'trolley' ? (c.type === 'trolley' ? 12 : 7) : c.type === 'truck' ? 7 : 4.3;
  const hx = c.dx, hy = c.dy, nx = -hy, ny = hx, f = len / 2 - 0.3;
  // the beams lie on the road: a soft cone from 1 m to 9 m ahead, on the ground plane (no lift)
  const gx = c.x + hx * (len / 2 + 1), gy = c.y + hy * (len / 2 + 1), ex = c.x + hx * (len / 2 + 9), ey = c.y + hy * (len / 2 + 9);
  const g = ctx.createLinearGradient(gx, gy, ex, ey);
  g.addColorStop(0, 'rgba(255,238,195,.42)'); g.addColorStop(1, 'rgba(255,230,180,0)');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(gx + nx * 0.8, gy + ny * 0.8); ctx.lineTo(ex + nx * 2.6, ey + ny * 2.6); ctx.lineTo(ex - nx * 2.6, ey - ny * 2.6); ctx.lineTo(gx - nx * 0.8, gy - ny * 0.8); ctx.fill();
  // lamps on the body: two headlights at the front corners, two tail lights at the back, at bumper height
  if (c.type === 'car' || c.type === 'police') return; // the car model draws its own lamps on the visible end
  for (const sg of [-1, 1]) {
    const fx = c.x + hx * f + nx * 0.6 * sg, fy = c.y + hy * f + ny * 0.6 * sg - 0.6 * K;
    if (hy > -0.02) { ctx.fillStyle = '#fff6d8'; ctx.fillRect(fx - 0.14, fy - 0.12, 0.28, 0.24); } // headlamps only when the front faces us
    if (hy > 0.02) continue;
    const bx = c.x - hx * f + nx * 0.6 * sg, by = c.y - hy * f + ny * 0.6 * sg - 0.6 * K;
    ctx.fillStyle = c.v !== undefined && c.v < 0.5 ? 'rgba(255,45,40,1)' : 'rgba(255,60,50,.8)'; ctx.fillRect(bx - 0.13, by - 0.1, 0.26, 0.2); // brighter when braking / stopped
  }
}
export function drawTram(ctx, t) { if (t.z) { ctx.save(); ctx.translate(0, -t.z * 0.8); } drawTramModel(ctx, t); if (t.z) ctx.restore(); }
export function drawParkedCar(ctx, p) {
  let c = p._car; // it never moves: built once, with its shadow and snow (still)
  if (!c || c.x !== p.x || c.y !== p.y || c.pdx !== p.dx || c.pdy !== p.dy || c.seed !== p.n) {
    const a = (p.n / 256) * Math.PI, dx = p.dx !== undefined ? p.dx : Math.cos(a), dy = p.dy !== undefined ? p.dy : Math.sin(a), L = Math.hypot(dx, dy);
    c = p._car = { x: p.x, y: p.y, dx: dx / L, dy: dy / L, type: 'car', col: p.col || pick(CAR_COLS, p.n), snowy: !p.clean, still: true };
    c.seed = p.n; c.pdx = p.dx; c.pdy = p.dy;
  }
  drawVehicle(ctx, c, 0); if (!p.clean) carSnow(ctx, c, p.n); // the night's snow on the roof (kr/yard.js)
}
export function drawSnowman(ctx, x, y, n) {
  ctx.fillStyle = 'rgba(40,55,80,.2)'; ctx.beginPath(); ctx.ellipse(x + 0.5, y, 0.9, 0.35, 0, 0, 7); ctx.fill();
  const ball = (cy, r) => { const g = ctx.createRadialGradient(x - r * 0.35, cy - r * 0.35, r * 0.1, x, cy, r); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfdbe6'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy, r, 0, 7); ctx.fill(); };
  ball(y - 0.45, 0.5); ball(y - 1.1, 0.36); ball(y - 1.55, 0.26);
  ctx.fillStyle = '#e8772e'; ctx.beginPath(); ctx.moveTo(x + 0.05, y - 1.57); ctx.lineTo(x + 0.45, y - 1.52); ctx.lineTo(x + 0.05, y - 1.5); ctx.fill();
  ctx.fillStyle = '#1e1e1e'; ctx.fillRect(x - 0.12, y - 1.65, 0.06, 0.06); ctx.fillRect(x + 0.06, y - 1.65, 0.06, 0.06);
  for (let i = 0; i < 3; i++) ctx.fillRect(x - 0.03, y - 1.2 + i * 0.13, 0.06, 0.06);
  ctx.fillStyle = n & 1 ? '#3a6ea5' : '#b8463d'; ctx.fillRect(x - 0.2, y - 2.0, 0.4, 0.25); // bucket
  ctx.strokeStyle = '#5b4636'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(x - 0.3, y - 1.1); ctx.lineTo(x - 0.8, y - 1.4); ctx.moveTo(x + 0.3, y - 1.1); ctx.lineTo(x + 0.8, y - 1.35); ctx.stroke();
}
export function drawLamp(ctx, x, y) {
  if (drawSpr(ctx, 'lamp', x, y)) return;
  ctx.fillStyle = '#3a3f46'; ctx.fillRect(x - 0.08, y - 8 * K, 0.16, 8 * K);
  ctx.fillRect(x - 0.08, y - 8 * K, 1.2, 0.14);
  ctx.fillStyle = '#d9dde1'; ctx.fillRect(x + 0.8, y - 8 * K + 0.1, 0.6, 0.18);
  ctx.fillStyle = '#f4f7fa'; ctx.fillRect(x - 0.1, y - 8 * K - 0.06, 1.3, 0.07);
}
export function drawStack(ctx, x, y, h) { // red-and-white factory chimney
  const r = Math.max(1.6, h / 45), z = h;
  const bands = 6;
  for (let i = 0; i < bands * 2; i++) {
    const z0 = z * i / (bands * 2), z1 = z * (i + 1) / (bands * 2), rr = r * (1.25 - 0.35 * i / (bands * 2));
    ctx.fillStyle = i >= bands * 2 - 4 ? (i % 2 ? '#c4372f' : '#efe9e1') : (i % 2 ? '#9d9b97' : '#aaa8a3');
    ctx.fillRect(x - rr, y - z1 * K, rr * 2, (z1 - z0) * K + 0.05);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + rr * 0.3, y - z1 * K, rr * 0.7, (z1 - z0) * K + 0.05);
  }
  ctx.fillStyle = '#4a4a4a'; ctx.beginPath(); ctx.ellipse(x, y - z * K, r * 0.9, r * 0.35, 0, 0, 7); ctx.fill();
}

export function drawWalker(ctx, w, time) {
  const a = w.a ?? 1; if (a < 1) ctx.globalAlpha = a;
  drawWalker0(ctx, w, time);
  ctx.globalAlpha = 1;
}
function drawWalker0(ctx, w, time) {
  if (w._act && HOOKS.walker && HOOKS.walker(ctx, w, time)) return;
  if (w.slip > 0) {
    const t = w.slip, k = Math.min(1, t / 0.45);
    const rot = w.fall * (t < 1.9 ? k * k * 1.45 : Math.max(0, 1.45 * (1 - (t - 1.9) / 0.7)));
    ctx.fillStyle = 'rgba(200,230,250,.75)'; ctx.beginPath(); ctx.ellipse(w.x, w.y, 1.3, 0.5, 0, 0, 7); ctx.fill();
    drawPerson(ctx, w.x, w.y, w.seed, w.fall > 0 ? 'right' : 'left', 0, { rot, old: w.old });
    if (t > 0.45 && t < 1.9) { // stars
      ctx.fillStyle = '#ffd94a';
      for (let i = 0; i < 3; i++) { const a = time * 5 + i * 2.1; ctx.fillRect(w.x + w.fall * 1.1 + Math.cos(a) * 0.5, w.y - 0.6 + Math.sin(a) * 0.2, 0.18, 0.18); }
    }
    return;
  }
  if (w.seed % 11 === 0 && drawSpr(ctx, 'pram', w.x, w.y + 0.1, { flip: (w.dx || 1) > 0 })) return; // a young mum with the pram
  const dir = dirOf(w.dx || 1, w.dy || 0), fr = w.idle ? 0 : Math.floor(time * (w.old ? 3.5 : 6) + (w.seed & 7)) % 4;
  const wp = walkPhase(w, w.x, w.y, time, w.old ? 1.1 : 1.5), still = w.idle || !wp.moving, po = { old: w.old, idle: still, ph: wp.ph };
  if (w.kind === 'sled') { // a parent pulling a kid on a sled
    const bx = w.x - (w.dx || 1) * 1.6, by = w.y - (w.dy || 0) * 1.6;
    ctx.strokeStyle = '#5b4636'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(w.x, w.y - 0.7); ctx.lineTo(bx, by - 0.2); ctx.stroke();
    ctx.fillStyle = '#b8463d'; ctx.fillRect(bx - 0.6, by - 0.25, 1.2, 0.25);
    drawPerson(ctx, bx, by - 0.15, w.seed ^ 0x5555, 'down', 0, { scale: 0.55, kid: true, idle: true });
  }
  if (w.kind === 'janitor') { // the yard keeper in the orange vest pushing a wide scraper: a ridge of snow grows in front of it
    const dx = w.dx || 1, dy = w.dy || 0, still = (w.work || 0) % 9 > 7, bx = w.x + dx * 0.95, by = w.y + dy * 0.95, px = -dy, py = dx;
    const back = dy < 0; // walking away from us: the blade is behind him on screen
    const blade = () => {
      ctx.strokeStyle = '#6b5a45'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(w.x + dx * 0.2, w.y - 1.0); ctx.lineTo(bx, by - 0.15); ctx.stroke();
      ctx.fillStyle = '#eef3f8'; const hs = 0.25 + ((w.work || 0) % 9) * 0.03; ctx.beginPath(); ctx.ellipse(bx + dx * 0.25, by + dy * 0.2, 0.55 + Math.abs(dy) * 0.2, hs, 0, Math.PI, 0); ctx.fill(); // the snow ridge
      ctx.fillStyle = '#2f6fb0'; ctx.beginPath(); ctx.moveTo(bx + px * 0.55, by + py * 0.55 - 0.05); ctx.lineTo(bx - px * 0.55, by - py * 0.55 - 0.05); ctx.lineTo(bx - px * 0.55, by - py * 0.55 - 0.38); ctx.lineTo(bx + px * 0.55, by + py * 0.55 - 0.38); ctx.closePath(); ctx.fill();
    };
    if (back) blade();
    drawPerson(ctx, w.x, w.y, w.seed, dirOf(dx, dy), 0, { coat: '#e8772e', worker: 'janitor', idle: still || po.idle, ph: wp.ph });
    if (!back) blade();
    return;
  }
  if (w.kind === 'dog') {
    const bx = w.x + (w.dx || 1) * 1.4, by = w.y + (w.dy || 0) * 1.4 + 0.3;
    if (drawSpr(ctx, w.idle ? 'dog_sit' : 'dog_run_' + (Math.floor(time * 7 + (w.seed & 7)) % 6), bx, by, { w: 0.95, flip: (w.dx || 1) < 0 })) { // the yard dog's walk cycle, on a lead
      ctx.strokeStyle = 'rgba(60,40,30,.8)'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(w.x + (w.dx || 1) * 0.35, w.y - 1.05); ctx.quadraticCurveTo((w.x + bx) / 2, by - 0.2, bx + ((w.dx || 1) > 0 ? 0.25 : -0.25), by - 0.55); ctx.stroke();
    } else {
    ctx.fillStyle = (w.seed & 1) ? '#6b4a33' : '#2c2c2c';
    ctx.fillRect(bx - 0.35, by - 0.45, 0.7, 0.3); ctx.fillRect(bx + ((w.dx || 1) > 0 ? 0.25 : -0.45), by - 0.6, 0.22, 0.22);
    ctx.fillRect(bx - 0.3, by - 0.18, 0.08, 0.18 + (fr % 2) * 0.05); ctx.fillRect(bx + 0.2, by - 0.18, 0.08, 0.23 - (fr % 2) * 0.05);
    }
  }
  let m = null;
  if (w.pair) { // a couple walking side by side, 0.7 m apart
    const px = -(w.dy || 0) * 0.7, py = (w.dx || 1) * 0.7 * 0.6, fr2 = w.idle ? 0 : (fr + 2) % 4;
    const po2 = { idle: po.idle, ph: wp.ph + 0.5 };
    if (py < 0) { drawPerson(ctx, w.x + px, w.y + py, w.pair, dir, fr2, po2); m = drawPerson(ctx, w.x, w.y, w.seed, dir, fr, po); }
    else { m = drawPerson(ctx, w.x, w.y, w.seed, dir, fr, po); drawPerson(ctx, w.x + px, w.y + py, w.pair, dir, fr2, po2); }
  } else m = drawPerson(ctx, w.x, w.y, w.seed, dir, fr, po);
  if (w.old && !(m && m.has.has('stick'))) { // the model may have its own stick // a walking stick on the leading side
    const sx = w.x + (dir === 'left' ? -0.42 : 0.42), bob = w.idle ? 0 : (fr & 1) * 0.08;
    ctx.strokeStyle = '#4a3526'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(sx, w.y - 1.05); ctx.lineTo(sx + (dir === 'left' ? -0.12 : 0.12), w.y - bob); ctx.stroke();
  }
  if (w.bag && dir !== 'up' && !(m && m.has.has('bag'))) { // an ATB carrier bag at the hand: blue with the yellow band
    const hx = w.x + (dir === 'left' ? 0.38 : dir === 'right' ? -0.5 : (w.seed & 1 ? 0.42 : -0.62)), hy = w.y - 0.95 + (w.idle ? 0 : (fr & 1) * 0.05);
    ctx.fillStyle = '#1f4fa8'; ctx.fillRect(hx, hy, 0.2, 0.42);
    ctx.fillStyle = '#f2c230'; ctx.fillRect(hx, hy + 0.14, 0.2, 0.1);
  }
}
export function drawKid(ctx, k, time) {
  const lift = k.hitT > 0 ? Math.sin(k.hitT * 8) * 0.15 : 0;
  drawPerson(ctx, k.x, k.y, k.seed, k.throwT > 0 ? k.face : 'down', k.throwT > 0 ? 1 : 0, { scale: 0.68, lift, kid: true, idle: !(k.throwT > 0) });
  if (k.throwT > 0) { ctx.fillStyle = '#fff'; ctx.fillRect(k.x + (k.face === 'right' ? 0.25 : -0.4), k.y - 1.25, 0.16, 0.16); }
}
export function drawGrannies(ctx, p, time, night = 0) {
  if (night > 0.55) return; // home for the evening, the bench is empty
  // the generated sprite: two grannies on a green yard bench, in their winter coats and headscarves
  if (drawSpr(ctx, ['gran_a', 'gran_b', 'gran_c'][p.n % 3], p.x, p.y + 0.15, { w: 2.6, flip: (p.n & 8) === 8 })) {
    if (p.n % 4 === 1) for (let i = 0; i < 3; i++) { // pigeons pecking at the seeds she throws
      const a = time * 0.7 + i * 2.1 + p.n, x = p.x + Math.cos(a * 0.4) * 0.9 + (i - 1) * 0.6, y = p.y + 1.0 + Math.sin(a * 0.3 + i) * 0.35;
      drawSpr(ctx, 'pigeon', x, y + (Math.sin(time * 9 + i * 3) > 0.7 ? -0.05 : 0), { flip: Math.sin(a * 0.4) > 0 });
    }
    return;
  }
  for (let i = 0; i < 2; i++) {
    const x = p.x - 0.45 + i * 0.9, y = p.y - 0.15;
    const bob = Math.sin(time * 1.3 + i * 2 + p.n) * 0.03;
    drawPerson(ctx, x, y - 0.25 + bob, (p.n * 131 + i * 977) >>> 0, 'down', 0, { scale: 0.9, old: true, idle: true });
  }
}
export function drawBall(ctx, b) {
  const k = b.t / b.T, x = b.x0 + (b.x1 - b.x0) * k, y = b.y0 + (b.y1 - b.y0) * k, z = 1.2 + Math.sin(k * Math.PI) * 1.4;
  ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.fillRect(x - 0.07, y - 0.03, 0.14, 0.06);
  ctx.fillStyle = '#9fb3c8'; ctx.fillRect(x - 0.2, y - z * K - 0.2, 0.4, 0.4); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 0.16, y - z * K - 0.18, 0.32, 0.32);
}
export function drawFx(ctx, p) {
  if (p.kind === 'puff') { ctx.globalAlpha = 1 - p.t / 0.7; ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - 0.06, p.y - p.z * K - 0.06, 0.12, 0.12); ctx.globalAlpha = 1; }
}
function puffImg() {
  if (puffImg.c) return puffImg.c;
  const c = puffImg.c = mkCanvas(32, 32), g = c.getContext('2d'), r = g.createRadialGradient(13, 11, 1, 16, 16, 16);
  r.addColorStop(0, 'rgba(250,251,252,1)'); r.addColorStop(0.45, 'rgba(226,230,235,.85)'); r.addColorStop(0.8, 'rgba(200,206,214,.35)'); r.addColorStop(1, 'rgba(190,198,208,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c;
}
export function drawSmoke(ctx, s) {
  const a = Math.max(0, (1 - s.t / s.T)) * (s.big ? 0.55 : 0.5);
  ctx.globalAlpha = a;
  const pf = puffImg(); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.drawImage(pf, s.x - s.r * 1.3, s.y - s.z * K - s.r * 1.3, s.r * 2.6, s.r * 2.6); // a soft round puff, lit from above
  ctx.globalAlpha = 1;
}
export function drawFirework(ctx, f, night) {
  ctx.globalCompositeOperation = 'lighter';
  if (f.phase === 0) {
    ctx.fillStyle = '#ffe9b0'; ctx.fillRect(f.x - 0.2, f.y - f.z * K - 0.2, 0.4, 0.4);
    ctx.fillStyle = 'rgba(255,200,120,.4)'; ctx.fillRect(f.x - 0.08, f.y - f.z * K, 0.16, 3);
  } else {
    const a = Math.max(0, 1 - f.t / 2.4);
    for (const p of f.parts) {
      ctx.globalAlpha = a * (0.6 + 0.4 * night) * (f.t > 1.4 && Math.random() < 0.3 ? 0.3 : 1);
      ctx.fillStyle = p.c; ctx.fillRect(p.x - 0.25, f.y - p.zz * K - 0.25, 0.5, 0.5);
      ctx.globalAlpha *= 0.35; ctx.fillRect(p.x - 0.1, f.y - (p.zz - p.vz * 0.08) * K - 0.1, 0.2, 0.9);
    }
    if (f.t < 0.25) { // flash
      const g = ctx.createRadialGradient(f.x, f.y - f.z * K, 0, f.x, f.y - f.z * K, 30);
      g.addColorStop(0, `rgba(255,240,210,${0.5 * (1 - f.t / 0.25) * (0.3 + 0.7 * night)})`); g.addColorStop(1, 'rgba(255,240,210,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(f.x - 30, f.y - f.z * K - 30, 60, 60);
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- falling snow (screen space)
export class Snowfall {
  constructor() { this.p = []; this.wind = 0.3; }
  draw(ctx, w, h, dt, camDx, camDy, strength, night = 0) {
    camDx = Math.max(-60, Math.min(60, camDx)); camDy = Math.max(-60, Math.min(60, camDy));
    const want = Math.min(20000, Math.max(0, Math.round(w * h / 2600 * strength) || 0));
    while (this.p.length < want) this.p.push({ x: R() * w, y: R() * h, d: 0.3 + R() * 0.7, ph: R() * 6.28 });
    this.p.length = Math.min(this.p.length, want);
    ctx.fillStyle = night > 0.05 ? `rgb(${255 - 112 * night | 0},${255 - 99 * night | 0},${255 - 63 * night | 0})` : '#ffffff'; // flakes are not stars at night
    const t = performance.now() / 1000;
    for (const p of this.p) {
      p.y += (18 + 40 * p.d) * dt - camDy * p.d * 0.6;
      p.x += (Math.sin(t * 0.8 + p.ph) * 8 + this.wind * 25) * p.d * dt - camDx * p.d * 0.6;
      p.y = ((p.y + 6) % (h + 12) + (h + 12)) % (h + 12) - 6; // wrap, never bunch up after a camera jump
      p.x = ((p.x + 6) % (w + 12) + (w + 12)) % (w + 12) - 6;
      const s = p.d > 0.8 ? 3 : p.d > 0.5 ? 2 : 1.5;
      ctx.globalAlpha = 0.45 + p.d * 0.5;
      ctx.fillRect(p.x, p.y, s, s);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- the flat: a cut-away room
const RW = 96, RH = 48;
const WALLPAPER = ['#e9dcb9', '#d7e3c6', '#ead1c4', '#cfdce8', '#e8e2d0', '#d9cfe6'];
const SOFA = ['#6b4f8a', '#7a4b33', '#3f6b52', '#8a2f3a', '#4a5f80', '#9a7b4f'];
const SKIN = ['#f1c7a5', '#e0b08a', '#c98e66', '#f5d3b8'];
const HAIR = ['#3b2a20', '#6b4423', '#c99a5b', '#e8d28a', '#1f1f24', '#a33b2b', '#8c8c94', '#d86fa0'];
const SWEAT = ['#d9534f', '#3e7cc9', '#4caf50', '#f0ad4e', '#8e5ec9', '#2bb3a8', '#e9e2cf', '#33415c', '#e0679b', '#7a5230'];
const roomCanvas = new Map();
export function roomImage(seed, time, night, name, col) { // col: { skin, hair, sweat } of a player's character
  let c = roomCanvas.get(seed);
  if (!c) { c = mkCanvas(RW, RH); roomCanvas.set(seed, c); if (roomCanvas.size > 40) roomCanvas.delete(roomCanvas.keys().next().value); }
  else if (time >= c._t && time - c._t < 0.25 && Math.abs(night - (c._n || 0)) < 0.05) return c; // redraw a room at most 4 times a second
  c._t = time; c._n = night;
  const g = c.getContext('2d'), r = rng(seed);
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const wp = pick(WALLPAPER, seed), sofa = pick(SOFA, seed >>> 3), skin = col ? col.skin : pick(SKIN, seed >>> 5), hair = col ? col.hair : pick(HAIR, seed >>> 7), sweat = col ? col.sweat : pick(SWEAT, seed >>> 9);
  // box room in one-point perspective
  px(0, 0, RW, RH, '#6d655c');
  const bx0 = 10, by0 = 6, bx1 = RW - 10, by1 = RH - 9;
  g.fillStyle = '#c9bca4'; g.beginPath(); g.moveTo(0, RH); g.lineTo(bx0, by1); g.lineTo(bx1, by1); g.lineTo(RW, RH); g.fill(); // floor
  for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(120,80,50,.35)'; g.beginPath(); g.moveTo(i * RW / 5, RH); g.lineTo(bx0 + i * (bx1 - bx0) / 5, by1); g.stroke(); }
  g.fillStyle = '#9b6b45'; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(0, RH); g.lineTo(bx0, by1); g.lineTo(bx1, by1); g.lineTo(RW, RH); g.fill(); g.globalAlpha = 1;
  g.fillStyle = shadeHex(wp, 0.82); g.beginPath(); g.moveTo(0, 0); g.lineTo(bx0, by0); g.lineTo(bx0, by1); g.lineTo(0, RH); g.fill();
  g.fillStyle = shadeHex(wp, 0.78); g.beginPath(); g.moveTo(RW, 0); g.lineTo(bx1, by0); g.lineTo(bx1, by1); g.lineTo(RW, RH); g.fill();
  g.fillStyle = '#efe9df'; g.beginPath(); g.moveTo(0, 0); g.lineTo(RW, 0); g.lineTo(bx1, by0); g.lineTo(bx0, by0); g.fill(); // ceiling
  px(bx0, by0, bx1 - bx0, by1 - by0, wp);
  for (let x = bx0 + 2; x < bx1; x += 5) for (let y = by0 + 2; y < by1; y += 5) px(x, y, 1, 1, shadeHex(wp, 0.9));
  // window in the back wall with snow outside
  const wx = bx1 - 22, wy = by0 + 4;
  px(wx, wy, 14, 12, night > 0.5 ? '#1c2747' : '#bcd6ea'); px(wx + 6, wy, 2, 12, '#f2f2ee'); px(wx, wy + 5, 14, 1, '#f2f2ee');
  if (night > 0.5) for (let i = 0; i < 4; i++) px(wx + 1 + (r() * 12 | 0), wy + 1 + (r() * 10 | 0), 1, 1, '#ffd98e');
  else px(wx + 1, wy + 10, 12, 2, '#ffffff');
  px(wx - 1, wy - 1, 16, 1, '#e8e2d6'); px(wx - 1, wy + 12, 16, 2, '#e8e2d6');
  for (let i = 0; i < 6; i++) px(wx + 1 + i * 2, wy + 15, 1, 5, '#e9e6df'); px(wx, wy + 15, 14, 1, '#cfcac0'); // radiator
  // little table: Olivier salad and mandarins
  px(bx0 + 46, by1 - 7, 12, 2, '#7a5230'); px(bx0 + 47, by1 - 5, 1, 5, '#5b4636'); px(bx0 + 56, by1 - 5, 1, 5, '#5b4636');
  px(bx0 + 47, by1 - 9, 5, 2, '#f2ead0'); px(bx0 + 48, by1 - 10, 3, 1, '#e8d58a');
  px(bx0 + 53, by1 - 9, 2, 2, '#f08a24'); px(bx0 + 55, by1 - 9, 2, 2, '#e8771a'); px(bx0 + 54, by1 - 10, 2, 1, '#f39a3a');
  // the carpet on the wall
  const cx0 = bx0 + 6, cy0 = by0 + 3, cw = 34, ch = 16;
  px(cx0, cy0, cw, ch, '#8e2630'); px(cx0 + 1, cy0 + 1, cw - 2, ch - 2, '#a8323a');
  for (let x = 0; x < cw - 4; x += 3) for (let y = 0; y < ch - 4; y += 3) if (((x + y) / 3) % 2 === 0) px(cx0 + 2 + x, cy0 + 2 + y, 1, 1, (x + y) % 4 ? '#e2b04a' : '#2a1a1a');
  px(cx0 + cw / 2 - 3, cy0 + ch / 2 - 3, 6, 6, '#2a1a1a'); px(cx0 + cw / 2 - 2, cy0 + ch / 2 - 2, 4, 4, '#e2b04a');
  // sofa
  const sx = bx0 + 4, sy = by1 - 1;
  px(sx, sy - 14, 40, 7, shadeHex(sofa, 0.85)); px(sx, sy - 8, 40, 6, sofa); px(sx - 2, sy - 11, 4, 11, shadeHex(sofa, 0.7)); px(sx + 38, sy - 11, 4, 11, shadeHex(sofa, 0.7));
  px(sx + 2, sy - 2, 2, 2, '#3a2a20'); px(sx + 36, sy - 2, 2, 2, '#3a2a20');
  // the resident, sitting and watching TV
  const t = time + (seed % 100);
  const hx = sx + 22, hy = sy - 22 + (Math.sin(t * 0.7) > 0.95 ? 1 : 0);
  px(hx - 4, hy + 6, 9, 9, sweat); px(hx - 4, hy + 6, 9, 1, shadeHex(sweat, 1.15));
  px(hx - 3, hy, 7, 7, skin); px(hx - 3, hy - 1, 7, 3, hair); px(hx + 3, hy, 1, 4, hair);
  const blink = (t % 4) < 0.15;
  px(hx + 2, hy + 3, 1, blink ? 0 : 1, '#2b1d12');
  px(hx + 5, hy + 9, 4, 2, skin); px(hx + 8, hy + 8, 2, 1, '#222'); // hand with a remote
  px(hx - 3, hy + 14, 10, 3, '#3b4a6b'); px(hx + 5, hy + 15, 3, 6, '#3b4a6b'); px(hx + 5, hy + 20, 4, 2, '#5b4636');
  // cat on the armrest
  if ((seed >>> 11) % 3 === 0) { const cxx = sx + 37, cyy = sy - 14; px(cxx, cyy - 3, 6, 3, '#d98b3a'); px(cxx + 4, cyy - 5, 3, 3, '#d98b3a'); px(cxx + 4, cyy - 6, 1, 1, '#d98b3a'); px(cxx + 6, cyy - 6, 1, 1, '#d98b3a'); px(cxx - 1 + (Math.sin(t * 2) > 0 ? 0 : 1), cyy - 2, 2, 1, '#d98b3a'); }
  // TV on a stand
  const tx = bx1 - 18, ty = by1 - 20;
  px(tx - 2, ty + 12, 18, 8, '#6b4a33'); px(tx - 1, ty + 14, 7, 1, '#3a2a20'); px(tx + 8, ty + 14, 7, 1, '#3a2a20');
  px(tx, ty, 14, 11, '#1b1b1f');
  const ch2 = Math.floor(t * 1.7 + seed) % 5, flick = Math.sin(t * 9 + seed) * 0.5 + 0.5;
  const scr = [['#5ab0e8', '#e8f4ff'], ['#7ad17a', '#2f6b3a'], ['#e8c85a', '#c0562f'], ['#e8e8f0', '#8a8aa0'], ['#d86fa0', '#3a3a7a']][ch2];
  px(tx + 1, ty + 1, 12, 9, scr[0]); px(tx + 1 + (flick * 6 | 0), ty + 3, 4, 4, scr[1]); px(tx + 1, ty + 8, 12, 2, shadeHex(scr[0], 0.75));
  // New Year tree in the corner
  const nx = bx0 + 48, ny = by1;
  g.fillStyle = '#2f6b3a'; g.beginPath(); g.moveTo(nx - 6, ny - 3); g.lineTo(nx, ny - 21); g.lineTo(nx + 6, ny - 3); g.fill();
  px(nx - 1, ny - 3, 2, 3, '#5b4636'); px(nx - 1, ny - 23, 2, 2, '#ffd94a');
  const tw = Math.floor(t * 3) % 3;
  [[-3, -7], [2, -9], [-1, -13], [3, -5], [0, -17], [-4, -4]].forEach(([dx, dy], i) => px(nx + dx, ny + dy, 1, 1, ['#ff5a5a', '#5ad1ff', '#ffd94a'][(i + tw) % 3]));
  // lighting: warm lamp at night, TV glow
  if (night > 0.2) {
    g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgba(90,80,120,${0.45 * night})`; g.fillRect(0, 0, RW, RH);
    g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(tx + 7, ty + 6, 1, tx + 7, ty + 6, 34); gl.addColorStop(0, `rgba(120,170,255,${0.35 * night * (0.7 + 0.3 * flick)})`); gl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gl; g.fillRect(0, 0, RW, RH);
    const gl2 = g.createRadialGradient(RW / 2, 2, 1, RW / 2, 2, 50); gl2.addColorStop(0, `rgba(255,200,120,${0.25 * night})`); gl2.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gl2; g.fillRect(0, 0, RW, RH);
    g.globalCompositeOperation = 'source-over';
  }
  px(RW / 2 - 1, 0, 2, 3, '#3a3a3a'); px(RW / 2 - 3, 3, 6, 2, night > 0.2 ? '#ffe7a8' : '#f2e6c8'); // ceiling lamp
  return c;
}
function shadeHex(hex, k) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

// map the room onto the facade segment (ax,ay)-(bx,by), floors z0..z1
export function drawRoomOnWall(ctx, img, h, camMatrix) {
  const z0 = h.floor * 3 + 0.15, z1 = h.floor * 3 + 2.95;
  const a = (h.bx - h.ax) / RW, b = (h.by - h.ay) / RW, d = K * (z1 - z0) / RH;
  ctx.save();
  ctx.transform(a, b, 0, d, h.ax, h.ay - K * z1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  ctx.strokeStyle = '#4a4440'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, RW, RH); // concrete cut edge
  ctx.restore();
}

// ---------------------------------------------------------------- pigeon flocks
// A flock pecks on the snow, takes off all at once, circles over the yard and lands somewhere else in view.
// open ground for a flock: no house on the spot, none in front of it tall enough to hide it (the facade is drawn over
// the birds otherwise), and not the carriageway
function flockSpot(v, bldAt, cx0, cy0) {
  const clear = (x, y) => { if (bldAt(x, y) || onCarriageway(x, y, 1)) return false;
    for (let d = 1.5; d < 30; d += 1.5) { const b = bldAt(x, y + d); if (b && (b.h || 9) * K > d - 1) return false; }
    return true; };
  for (let k = 0; k < 10; k++) {
    const x = k || cx0 == null ? v.x0 + (0.12 + Math.random() * 0.76) * (v.x1 - v.x0) : cx0, y = k || cy0 == null ? v.y0 + (0.12 + Math.random() * 0.76) * (v.y1 - v.y0) : cy0;
    if (clear(x, y) && clear(x - 2, y) && clear(x + 2, y) && clear(x, y + 1.3) && clear(x, y - 1.3)) return [x, y];
  }
  return null;
}
export function stepFlocks(life, dt, v, z, night, bldAt) {
  const fl = life.flocks || (life.flocks = []);
  const want = z >= 3 && night < 0.5 ? Math.min(3, 1 + Math.floor((v.x1 - v.x0) * (v.y1 - v.y0) / 40000)) : 0;
  const inV = (x, y, m) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  // Retain one extra view of flocks for a pan back, without blocking local spawns.
  let nearby = 0, distant = 0;
  for (let i = fl.length - 1; i >= 0; i--) {
    const f = fl[i];
    f.remote = !inV(f.cx, f.cy, 120);
    if (!f.remote) nearby++;
    else if (++distant > 3) fl.splice(i, 1);
  }
  while (nearby++ < want) {
    const sp = flockSpot(v, bldAt); if (!sp) break;
    const [cx, cy] = sp, n = 7 + (Math.random() * 9 | 0);
    const birds = []; for (let k = 0; k < n; k++) birds.push({ ox: (Math.random() - 0.5) * 4, oy: (Math.random() - 0.5) * 2.5, x: cx, y: cy, z: 0, ph: Math.random() * 6, face: Math.random() < 0.5, peck: Math.random() * 3 });
    for (const b of birds) { b.x = cx + b.ox; b.y = cy + b.oy; }
    fl.push({ cx, cy, st: 'ground', t: 4 + Math.random() * 12, ang: Math.random() * 6.28, R: 10 + Math.random() * 12, H: 7 + Math.random() * 6, birds, tx: cx, ty: cy });
  }
  for (const f of fl) {
    const far = farFromView(v, f.cx, f.cy) && (f.st !== 'land' || farFromView(v, f.tx, f.ty));
    const elapsed = sceneDt(f, dt, far);
    if (!elapsed) continue;
    f.t -= elapsed;
    if (f.st === 'ground' && f.t <= 0) { f.st = 'fly'; f.t = 8 + Math.random() * 12; }
    else if (f.st === 'fly' && f.t <= 0) {
      const sp = far || f.remote ? [f.cx, f.cy] : flockSpot(v, bldAt);
      if (sp) { f.st = 'land'; f.tx = sp[0]; f.ty = sp[1]; } else f.t = 3; // nowhere open in sight: another round
    }
    if (f.st === 'fly') { f.ang += elapsed * 0.55; }
    for (const b of f.birds) {
      let tx, ty, tz;
      if (f.st === 'ground') { b.peck -= elapsed; if (b.peck < 0) { b.peck = 0.6 + Math.random() * 2.5; b.ox += (Math.random() - 0.5) * 0.5; b.oy += (Math.random() - 0.5) * 0.3; b.face = Math.random() < 0.5; } tx = f.cx + b.ox; ty = f.cy + b.oy; tz = 0; }
      else if (f.st === 'fly') { const a = f.ang + b.ph * 0.12; tx = f.cx + Math.cos(a) * f.R + b.ox * 1.5; ty = f.cy + Math.sin(a) * f.R * 0.7 + b.oy * 1.5; tz = f.H + Math.sin(b.ph + f.ang * 3) * 0.8; }
      else { tx = f.tx + b.ox; ty = f.ty + b.oy; tz = 0; }
      const k = Math.min(1, elapsed * (f.st === 'ground' ? 3 : 1.6));
      const dx = tx - b.x; b.x += dx * k; b.y += (ty - b.y) * k; b.z += (tz - b.z) * Math.min(1, elapsed * 1.4);
      if (Math.abs(dx) > 0.05) b.face = dx > 0;
    }
    if (f.st === 'land' && f.birds.every(b => Math.hypot(b.x - f.tx - b.ox, b.y - f.ty - b.oy) < 0.6 && b.z < 0.1)) { f.st = 'ground'; f.cx = f.tx; f.cy = f.ty; f.t = 6 + Math.random() * 16; }
  }
}
export function drawFlocks(ctx, life, time) {
  for (const f of life.flocks || []) if (!f.remote || f.st === 'land') for (const b of f.birds) {
    if (b.z < 0.15) { if (!drawSpr(ctx, 'pigeon', b.x, b.y + ((f.st === 'ground' && b.peck < 0.25) ? 0.05 : 0), { flip: b.face })) { ctx.fillStyle = '#6b7380'; ctx.fillRect(b.x - 0.18, b.y - 0.22, 0.36, 0.2); } continue; }
    ctx.fillStyle = 'rgba(50,65,90,.18)'; ctx.fillRect(b.x - 0.2, b.y - 0.05, 0.4, 0.1); // its shadow on the snow
    const sy = b.y - b.z * K, flap = Math.sin(time * 14 + b.ph * 5);
    ctx.fillStyle = '#5d6672'; ctx.fillRect(b.x - 0.2, sy - 0.07, 0.4, 0.14);
    ctx.fillStyle = '#7d8794'; ctx.beginPath(); ctx.moveTo(b.x - 0.05, sy); ctx.lineTo(b.x - 0.45, sy - 0.35 * flap); ctx.lineTo(b.x - 0.3, sy + 0.05); ctx.moveTo(b.x + 0.05, sy); ctx.lineTo(b.x + 0.45, sy - 0.35 * flap); ctx.lineTo(b.x + 0.3, sy + 0.05); ctx.fill();
  }
}

// ---------------------------------------------------------------- the garbage round: bins by the road on the right, ahead
function findBins(c) {
  const hx = c.dx || 1, hy = c.dy || 0, x = c.x + hx * 14, y = c.y + hy * 14;
  for (const [i, j] of tilesIn(x - 16, y - 16, x + 16, y + 16)) {
    const t = getTile(i, j); if (!t) continue;
    for (const p of t.pts) {
      if (p.kind !== 'bins') continue;
      const ex = p.x - c.x, ey = p.y - c.y, along = ex * hx + ey * hy, lat = -ex * hy + ey * hx;
      if (along < 6 || along > 28 || lat < 1.5 || lat > 14) continue;
      if ((c.done || (c.done = new Set())).has(p)) continue;
      c.done.add(p); c.binD = c.d + c.dirn * (along + 4.2); c.gbin = { x: p.x, y: p.y, n: p.n }; return;
    }
  }
}
const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const clamp01 = k => Math.max(0, Math.min(1, k));
const dirTo = (a, b) => dirOf(b[0] - a[0] || 0.01, b[1] - a[1]);
// the crew of the garbage truck: one rolls the container to the back and tips it into the hopper, the other works the lever
export function crewItems(c, time) {
  if (!(c.dwell > 0) || !c.gbin || !c.dwell0) return [];
  const e = c.dwell0 - c.dwell, R0 = G(c, -4.2, 1.0), B0 = [c.gbin.x + 0.9, c.gbin.y + 0.6], P = G(c, -5.0, 0.2), L = G(c, -4.4, -1.0);
  let a, bin = B0, z = 0, mv = true;
  if (e < 1) { a = R0; mv = false; }
  else if (e < 4) a = lerp(R0, B0, (e - 1) / 3);
  else if (e < 7) { a = lerp(B0, P, (e - 4) / 3); bin = lerp(B0, P, (e - 4) / 3); a = [a[0] + 0.5, a[1] + 0.3]; }
  else if (e < 10) { bin = P; a = [P[0] + 0.8, P[1] + 0.4]; z = Math.sin(clamp01((e - 7) / 3) * Math.PI) * 1.3; mv = false; }
  else if (e < 13) { a = lerp(P, B0, (e - 10) / 3); bin = lerp(P, B0, (e - 10) / 3); a = [a[0] + 0.5, a[1] + 0.3]; }
  else { a = lerp(B0, R0, clamp01((e - 13) / 2.5)); }
  const out = [], seed = c.seed * 31 >>> 0, fr = mv ? Math.floor(time * 6) % 4 : 0;
  const dirA = e < 4 ? dirTo(R0, B0) : e < 7 ? dirTo(B0, P) : e < 10 ? 'left' : e < 13 ? dirTo(P, B0) : dirTo(B0, R0);
  if (bin !== B0 || e < 4 || e >= 13) out.push({ y: bin[1], fn: ctx => { if (z > 0.05) { ctx.save(); ctx.translate(bin[0], bin[1] - z * K); ctx.rotate(-z * 0.5 * Math.sign(c.dx || 1)); drawSpr(ctx, 'wbin3d', 0, 0, { w: 1.4 }); ctx.restore(); } else drawSpr(ctx, 'wbin3d', bin[0], bin[1], { w: 1.4 }); } });
  out.push({ y: a[1], fn: ctx => drawPerson(ctx, a[0], a[1], seed, dirA, fr, { coat: '#e8772e' }) });
  out.push({ y: L[1], fn: ctx => drawPerson(ctx, L[0], L[1], seed ^ 0x9e37, 'up', 0, { coat: '#e8772e' }) });
  return out;
}
// ---------------------------------------------------------------- people getting off and on at a stop
export function riderItems(c, time) {
  if (!(c.dwell > 0) || !c.dwell0 || (c.type !== 'bus' && c.type !== 'trolley')) return [];
  const e = c.dwell0 - c.dwell, doors = c.type === 'trolley' ? [4.6, 0.2, -3.6] : [2.6, -0.4], out = [];
  const nA = 1 + c.seed % 3, nB = (c.seed >>> 3) % 4, fr = Math.floor(time * 6) % 4;
  for (let i = 0; i < nA; i++) {
    const t0 = 0.6 + i * 1.6, k = e - t0; if (k < 0 || k > 6) continue;
    const ad = doors[i % doors.length], sgn = (c.seed >>> i) & 1 ? 1 : -1, D = G(c, ad, 1.3), Kb = G(c, ad + sgn * 0.6, 3.4), F = G(c, ad + sgn * 7, 3.8);
    const p = k < 1.4 ? lerp(D, Kb, k / 1.4) : lerp(Kb, F, (k - 1.4) / 4.6), dir = k < 1.4 ? dirTo(D, Kb) : dirTo(Kb, F), sd = (c.seed * 7 + i * 101) >>> 0;
    out.push({ y: p[1], fn: ctx => { ctx.globalAlpha = k > 5.4 ? (6 - k) / 0.6 : 1; drawPerson(ctx, p[0], p[1], sd, dir, fr); ctx.globalAlpha = 1; } });
  }
  for (let j = 0; j < nB; j++) {
    const tb = 1.5 + nA * 1.6 + j * 1.6, k = e - tb; if (k > 1.6) continue;
    const ad = doors[0], W = G(c, ad - 1.2 - j * 0.9, 3.5 + (j & 1) * 0.5), D = G(c, ad, 1.3), sd = (c.seed * 13 + j * 977) >>> 0;
    const p = k < 0 ? W : lerp(W, D, k / 1.6), dir = k < 0 ? dirTo(W, D) : dirTo(W, D);
    out.push({ y: p[1], fn: ctx => drawPerson(ctx, p[0], p[1], sd, dir, k < 0 ? 0 : fr) });
  }
  return out;
}
// ---------------------------------------------------------------- yard dogs: a small pack runs about, sits, scatters the pigeons
const YARD = new Set(['bench', 'grannies', 'swing', 'play', 'sandbox', 'bins', 'kids']);
export function stepDogs(life, dt, v, z, night, inBld) {
  const ds = life.dogs || (life.dogs = []);
  const inV = (x, y, m) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  for (let i = ds.length - 1; i >= 0; i--) if (!inV(ds[i].ax, ds[i].ay, 100)) ds.splice(i, 1);
  const want = z >= 3 ? Math.min(6, 2 + Math.floor((v.x1 - v.x0) * (v.y1 - v.y0) / 30000)) : 0;
  if (ds.length < want && (life.dogT = (life.dogT || 0) - dt) <= 0) {
    life.dogT = 0.5;
    const anchors = [];
    for (const [i, j] of tilesIn(v.x0, v.y0, v.x1, v.y1)) { const t = getTile(i, j); if (t) for (const p of t.pts) if (YARD.has(p.kind) && inV(p.x, p.y, -5)) anchors.push(p); }
    if (anchors.length) {
      const a = anchors[R() * anchors.length | 0];
      if (!ds.some(d => Math.hypot(d.ax - a.x, d.ay - a.y) < 25)) {
        const n = 1 + (R() < 0.5 ? 1 : 0) + (R() < 0.2 ? 1 : 0);
        for (let k = 0; k < n; k++) ds.push({ ax: a.x, ay: a.y, x: a.x + (R() - 0.5) * 4, y: a.y + 2 + R() * 2, tx: a.x, ty: a.y, st: 'sit', t: R() * 4, sp: 3.2 + R() * 1.6, face: R() < 0.5, run: 0, lead: k ? ds[ds.length - k] : null });
      }
    }
  }
  const ok = (x, y) => !onCarriageway(x, y, 1) && !inBld(x, y);
  for (const d of ds) {
    d.t -= dt;
    if (d.st !== 'run' && d.t <= 0) {
      if (d.lead && R() < 0.6) { d.tx = d.lead.x + (R() - 0.5) * 2; d.ty = d.lead.y + (R() - 0.5) * 1.5; } // following the other dog
      else { const a = R() * 6.28, r = 3 + R() * 9; d.tx = d.ax + Math.cos(a) * r; d.ty = d.ay + Math.sin(a) * r * 0.7; }
      if (ok(d.tx, d.ty)) d.st = 'run'; else d.t = 0.5;
    }
    if (d.st === 'run') {
      const ex = d.tx - d.x, ey = d.ty - d.y, L = Math.hypot(ex, ey), st = Math.min(L, d.sp * dt);
      if (L < 0.2) { d.st = R() < 0.55 ? 'sit' : 'sniff'; d.t = 2 + R() * 7; }
      else { const nx = d.x + ex / L * st, ny = d.y + ey / L * st; if (ok(nx, ny)) { d.x = nx; d.y = ny; d.run += st; if (Math.abs(ex) > 0.05) d.face = ex > 0; } else { d.st = 'sniff'; d.t = 1 + R() * 2; } }
      for (const f of life.flocks || []) if (f.st === 'ground' && Math.hypot(f.cx - d.x, f.cy - d.y) < 4) { f.st = 'fly'; f.t = 8 + R() * 8; } // up go the pigeons
    }
  }
}
export function dogItems(life, time) {
  const out = [];
  for (const d of life.dogs || []) out.push({ y: d.y, fn: ctx => {
    ctx.fillStyle = 'rgba(40,55,80,.2)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 0.5, 0.15, 0, 0, 7); ctx.fill();
    if (d.st === 'run') drawSpr(ctx, 'dog_run_' + (Math.floor(d.run * 1.6) % 6), d.x, d.y, { flip: !d.face });
    else if (d.st === 'sit') drawSpr(ctx, 'dog_sit', d.x, d.y, { flip: !d.face });
    else drawSpr(ctx, 'dog_run_0', d.x, d.y + (Math.sin(time * 5) > 0.5 ? 0.04 : 0), { flip: !d.face });
  } });
  return out;
}
// ---------------------------------------------------------------- the playground in winter: kids build a snowman, sled down the snow hill
export function winterKidsItems(p, time) {
  const out = [], v = p.n % 3;
  if (v === 1) { // building a snowman: one rolls the big ball back and forth, it grows; another pats the snowman
    const T = 40, e = (time + p.n * 3) % T, grow = e / T, r = 0.18 + grow * 0.3;
    const sx = p.x, sy = p.y, u = Math.sin(e * 0.5), bx = sx - 2.4 + u * 1.2, by = sy + 0.8, fr = Math.floor(time * 5) % 4;
    out.push({ y: sy, fn: ctx => drawSnowman(ctx, sx, sy, p.n) });
    out.push({ y: by, fn: ctx => {
      const g = ctx.createRadialGradient(bx - r * 0.3, by - r * 1.2, r * 0.1, bx, by - r, r); g.addColorStop(0, '#fff'); g.addColorStop(1, '#cfdbe6'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by - r, r, 0, 7); ctx.fill();
      const dir = Math.cos(e * 0.5) > 0 ? 'right' : 'left'; drawPerson(ctx, bx + (dir === 'right' ? -r - 0.3 : r + 0.3), by + 0.05, p.n * 977 >>> 0, dir, fr, { scale: 0.68, kid: true });
    } });
    out.push({ y: sy + 0.3, fn: ctx => drawPerson(ctx, sx + 0.75, sy + 0.3, p.n * 131 >>> 0, 'left', Math.sin(time * 6) > 0 ? 1 : 0, { scale: 0.62, kid: true }) });
  } else if (v === 2) { // the snow hill: down on the sled in two seconds, back up pulling the sled
    const hx = p.x, hy = p.y + 3, H = 2.3;
    out.push({ y: hy - 1, fn: ctx => {
      const g = ctx.createLinearGradient(hx - 3, hy - H * K, hx + 3, hy); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#e3ebf3'); g.addColorStop(1, '#a8bacd');
      ctx.fillStyle = 'rgba(40,55,80,.18)'; ctx.beginPath(); ctx.ellipse(hx + 0.6, hy + 0.1, 3.4, 1.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(hx - 3.2, hy + 0.2); ctx.quadraticCurveTo(hx - 1.6, hy - H * K * 1.4, hx - 0.6, hy - H * K); ctx.lineTo(hx - 0.1, hy - H * K); ctx.quadraticCurveTo(hx + 1.5, hy - H * K * 0.4, hx + 4.6, hy + 0.3); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(120,145,175,.55)'; ctx.lineWidth = 0.08; ctx.stroke();
      ctx.fillStyle = 'rgba(110,135,170,.28)'; ctx.beginPath(); ctx.moveTo(hx - 3.2, hy + 0.2); ctx.quadraticCurveTo(hx - 1.6, hy - H * K * 1.4, hx - 0.6, hy - H * K); ctx.lineTo(hx - 0.9, hy + 0.25); ctx.closePath(); ctx.fill(); // the shaded steep side with the steps cut in it
      ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 1; k < 5; k++) { const sx = hx - 3.2 + k * 0.55, sy = hy + 0.2 - (H * K) * k / 5.2; ctx.fillRect(sx - 0.25, sy, 0.5, 0.08); }
      ctx.strokeStyle = 'rgba(170,200,225,.9)'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(hx - 0.3, hy - H * K + 0.1); ctx.quadraticCurveTo(hx + 1.6, hy - H * K * 0.3, hx + 4.4, hy + 0.25); ctx.stroke(); // the icy run
    } });
    for (let i = 0; i < 2; i++) {
      const T = 9, e = (time + i * 4.5 + p.n) % T, sd = (p.n * 7 + i * 4099) >>> 0;
      let x, y, onSled, dir;
      if (e < 2) { const k = e / 2, kk = k * k; x = hx - 0.3 + kk * 6.2; y = hy - H * K * (1 - k) * (1 - k) + 0.3 + k * 0.2; onSled = true; dir = 'right'; }
      else if (e < 3) { x = hx + 5.9; y = hy + 0.5; onSled = true; dir = 'right'; }
      else { const k = (e - 3) / (T - 3); x = hx + 5.9 - k * 8.6; y = hy + 0.5 - Math.sin(k * Math.PI) * 0.4 - k * 0.2; if (k > 0.75) { x = hx - 2.7 + (k - 0.75) * 4 * 2.4; y = hy + 0.3 - (k - 0.75) * 4 * H * K; } onSled = false; dir = k > 0.75 ? 'right' : 'left'; }
      const fx = x, fy = y, os = onSled, dd = dir, fr = Math.floor(time * 5 + i) % 4;
      out.push({ y: hy + 0.6 + i * 0.01, fn: ctx => {
        if (os) { ctx.fillStyle = i ? '#3a6ea5' : '#b8463d'; ctx.fillRect(fx - 0.55, fy - 0.22, 1.1, 0.22); drawPerson(ctx, fx, fy - 0.12, sd, dd, 0, { scale: 0.6, kid: true, idle: true }); }
        else { ctx.fillStyle = i ? '#3a6ea5' : '#b8463d'; const sx = fx + (dd === 'left' ? 1.2 : -1.2); ctx.fillRect(sx - 0.5, fy - 0.2, 1.0, 0.2); ctx.strokeStyle = '#5b4636'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(fx, fy - 0.6); ctx.lineTo(sx, fy - 0.15); ctx.stroke(); drawPerson(ctx, fx, fy, sd, dd, fr, { scale: 0.64, kid: true }); }
      } });
    }
  }
  return out;
}

// ---------------------------------------------------------------- pedestrians keep going: at the end of a pavement they turn the corner
// onto the next street, or cross over, instead of pacing back and forth
const WALK_CLS = new Set(['res', 'ter', 'sec', 'pri', 'foot', 'ped', 'path', 'svc']);
// Keep nearby footprints for short steps. Longer links are checked once, before setting off.
function blocked(w, x, y, tx, ty) {
  const short = w && Math.abs(tx - x) <= 2 && Math.abs(ty - y) <= 2;
  let list = short && w.nearB;
  if (!list || Math.abs(w.bx - x) > 10 || Math.abs(w.by - y) > 10) {
    const l = Math.min(x, tx) - 12, r = Math.max(x, tx) + 12, t = Math.min(y, ty) - 12, b = Math.max(y, ty) + 12;
    list = [];
    for (const [i, j] of tilesIn(l - 100, t - 100, r + 100, b + 100)) {
      const tile = getTile(i, j); if (!tile) continue;
      for (const o of tile.blds) if (o.bb[0] <= r && o.bb[2] >= l && o.bb[1] <= b && o.bb[3] >= t) list.push(o);
    }
    if (short) { w.nearB = list; w.bx = x; w.by = y; }
  }
  for (const o of list) if (hitsBuilding(o, x, y, tx, ty)) return true;
  return false;
}
function pavementSpan(r, side, d) {
  const ok = (dd, m) => { const q = pointAt(r.pts, dd); return !onCarriageway(q.x - q.dy * side, q.y + q.dx * side, m); };
  if (!ok(d, 0.6)) return null;
  let d0 = d, d1 = d;
  while (d0 > 3 && ok(d0 - 3, 0.6)) d0 -= 3;
  while (d1 < r.len - 3 && ok(d1 + 3, 0.6)) d1 += 3;
  return d1 - d0 >= 6 ? [d0, d1] : null;
}
const sideOf = r => r.cls === 'foot' || r.cls === 'path' || r.cls === 'ped' ? 0 : r.w / 2 + (r.cls === 'res' || r.cls === 'svc' ? 1.3 : 2.4);
function nextPavement(w) {
  const x = w.x, y = w.y, hx = w.dx || 0, hy = w.dy || 0, cands = [];
  for (const [i, j] of tilesIn(x - 25, y - 25, x + 25, y + 25)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) {
      if (!WALK_CLS.has(r.cls) || r.len < 10 || (r.flags & 2)) continue;
      for (const sg of r.cls === 'foot' || r.cls === 'path' || r.cls === 'ped' ? [0] : [-1, 1]) {
        const side = sg * sideOf(r);
        for (const [dd, dirn] of [[2, 1], [r.len - 2, -1]]) {
          if (r === w.r && Math.abs(side - w.side) < 0.1) continue;
          const q = pointAt(r.pts, dd), px = q.x - q.dy * side, py = q.y + q.dx * side, ex = px - x, ey = py - y, D = Math.hypot(ex, ey);
          if (D > (w.r ? 22 : 40) || D < 0.3) continue;
          const fwd = (q.dx * dirn) * hx + (q.dy * dirn) * hy; // prefer going on, not doubling back
          if (fwd < -0.5) continue;
          if (onCarriageway(px, py, 0.6)) continue;
          const sp = pavementSpan(r, side, dd + dirn * 1); if (!sp) continue;
          const ci = crossInfo(x, y, px, py, 2); // no jaywalking: over a big road only at a zebra
          if (ci && !ci.minor && !ci.zebra) continue;
          cands.push({ r, side, d: dd, dirn, sp, px, py, D, w8: (fwd + 1.2) / (1 + D * 0.15) * (ci ? 0.25 : 1) });
        }
      }
    }
  }
  if (!cands.length) return false;
  let tot = 0; for (const c of cands) tot += c.w8;
  let k = R() * tot, c = cands[0]; for (const o of cands) { k -= o.w8; if (k <= 0) { c = o; break; } }
  const d = Math.max(c.sp[0], Math.min(c.sp[1], c.d));
  const q = pointAt(c.r.pts, d), tx = q.x - q.dy * c.side, ty = q.y + q.dx * c.side, L = Math.hypot(tx - x, ty - y);
  if (blocked(w, x, y, tx, ty)) return false;
  w.r = c.r; w.side = c.side; w.d = d; w.dirn = c.dirn; w.d0 = c.sp[0]; w.d1 = c.sp[1];
  if (L > 0.4) w.link = mkLink(x, y, tx, ty);
  return true;
}
// ---------------------------------------------------------------- crossing the street, waiting for the bus, who is out walking
const BIG_CLS = new Set(['pri', 'sec', 'ter', 'res']); // what onCarriageway counts as a carriageway
// does the straight walk (x0,y0)->(x1,y1) run over a carriageway? -> { t0, t1 (link fractions of the kerbs), minor, zebra } or null
function crossInfo(x0, y0, x1, y1, step) {
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < 1) return null;
  const n = Math.max(2, Math.ceil(L / step));
  let t0 = -1, t1 = -1, minor = true;
  for (let i = 1; i < n; i++) {
    const t = i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
    if (!onCarriageway(px, py, 0.2)) continue;
    if (t0 < 0) t0 = t; t1 = t;
    if (minor) for (const [ti, tj] of tilesIn(px - 1, py - 1, px + 1, py + 1)) {
      const tl = getTile(ti, tj); if (!tl) continue;
      for (const r of tl.roads) if (BIG_CLS.has(r.cls) && !(r.flags & 2) && r.cls !== 'res' && project(r.pts, px, py).dist < r.w / 2 + 0.2) minor = false;
    }
  }
  if (t0 < 0) return null;
  t0 = Math.max(0, t0 - (step * 0.6 + 0.3) / L); t1 = Math.min(1, t1 + (step * 0.6 + 0.3) / L);
  const mx = x0 + (x1 - x0) * (t0 + t1) / 2, my = y0 + (y1 - y0) * (t0 + t1) / 2;
  let zebra = false;
  for (const [ti, tj] of tilesIn(mx - 12, my - 12, mx + 12, my + 12)) {
    const tl = getTile(ti, tj); if (!tl) continue;
    for (const p of tl.pts) if ((p.kind === 'crossing' || p.kind === 'crossing_sig') && Math.hypot(p.x - mx, p.y - my) < 12) { zebra = true; break; }
    if (zebra) break;
  }
  return { t0, t1, minor, zebra };
}
function mkLink(x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, L = { x0, y0, x1, y1, len, t: 0 };
  const ci = crossInfo(x0, y0, x1, y1, 0.5); if (ci) L.cr = ci;
  return L;
}
// a car within ~15 m of the crossing line and driving towards it (cars stopped at a light or the bus stop do not count)
function carComing(cars, L) {
  const ax = L.x0 + (L.x1 - L.x0) * L.cr.t0, ay = L.y0 + (L.y1 - L.y0) * L.cr.t0, bx = L.x0 + (L.x1 - L.x0) * L.cr.t1, by = L.y0 + (L.y1 - L.y0) * L.cr.t1;
  const ex = bx - ax, ey = by - ay, e2 = ex * ex + ey * ey || 1;
  for (const c of cars) {
    if (Math.abs(c.x - ax) > 25 || Math.abs(c.y - ay) > 25) continue;
    const k = Math.max(0, Math.min(1, ((c.x - ax) * ex + (c.y - ay) * ey) / e2)), qx = ax + ex * k - c.x, qy = ay + ey * k - c.y, D = Math.hypot(qx, qy);
    if (D < 3.5) return true; // on the line itself
    if (D < 15 && (c.v ?? c.sp ?? 0) > 0.5 && c.dx * qx + c.dy * qy > 0) return true;
  }
  return false;
}
// a bus stop within 30 m that can be reached without stepping onto a carriageway: where to stand and which way to face
function findBusStop(w) {
  let best = null, bd = 30;
  for (const [i, j] of tilesIn(w.x - 30, w.y - 30, w.x + 30, w.y + 30)) {
    const t = getTile(i, j); if (!t) continue;
    for (const p of t.pts) if (p.kind === 'bus_stop') { const D = Math.hypot(p.x - w.x, p.y - w.y); if (D < bd) { bd = D; best = p; } }
  }
  if (!best) return null;
  let nr = null, nq = null; // the road the stop serves
  for (const [i, j] of tilesIn(best.x - 15, best.y - 15, best.x + 15, best.y + 15)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) { if (!BIG_CLS.has(r.cls) || (r.flags & 2)) continue; const q = project(r.pts, best.x, best.y); if (!nq || q.dist - r.w / 2 < nq.dist - nr.w / 2) { nr = r; nq = q; } }
  }
  if (!nr || nq.dist - nr.w / 2 > 12) return null;
  const a = pointAt(nr.pts, nq.d), sg = ((best.x - a.x) * -a.dy + (best.y - a.y) * a.dx) >= 0 ? 1 : -1;
  const off = sg * Math.max(nq.dist, nr.w / 2 + 1.4) + (R() - 0.5) * 0.6, along = (R() - 0.5) * 3, b = pointAt(nr.pts, Math.max(0, Math.min(nr.len, nq.d + along)));
  const x = b.x - b.dy * off, y = b.y + b.dx * off;
  if (onCarriageway(x, y, 0.3) || blocked(w, w.x, w.y, x, y) || crossInfo(w.x, w.y, x, y, 1.5)) return null;
  w.bus = false; // one try per walker
  return { x, y, road: nr, side: sg, px: best.x, py: best.y, fx: b.dy * sg, fy: -b.dx * sg, ret: { x: w.x, y: w.y } };
}
// who is out: most just walk; some carry an ATB bag, a few walk in pairs, the elderly take it slow; some are off to the bus
function vary(w) {
  if (w.kind !== 'walk' || w.seed % 11 === 0) return w;
  const u = R();
  if (u < 0.12) { w.old = true; w.sp *= 0.55; }
  else if (u < 0.24) w.pair = (w.seed * 2654435761) >>> 0;
  if (R() < 0.22) w.bag = true;
  if (R() < 0.1) w.bus = true;
  return w;
}
