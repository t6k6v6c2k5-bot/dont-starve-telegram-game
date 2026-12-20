// Vehicles as small polygonal models in the oblique projection (z up = -y * K): any heading, real proportions.
// Body box, tapered glass house, wheels, lights, plates; marshrutka, bus, truck, trolleybus with its two poles,
// tram, and the Patrol Police (white with the blue band and the light bar).
import { drawHeavy } from './heavy.js';
import { ASSET_V } from './assetv.js';
import { drawCarBody, drawPolicePrius, drawLightBar, CAR_MODELS, MODEL_DIMS } from './cars.js';
const K = 0.8;
const DARK = '#1f262e';

function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export function shade(hex, k) { const [r, g, b] = hexRgb(hex), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; }

// local frame: a = along the heading (forward +), b = to the right; returns ground point
export const G = (c, a, b) => [c.x + c.dx * a - c.dy * b, c.y + c.dy * a + c.dx * b];
export const S = (p, z) => [p[0], p[1] - z * K];

// a frustum between two rectangles (front/back extents along a, half width), z0 -> z1
export function block(ctx, c, f0, r0, w0, f1, r1, w1, z0, z1, side, top, opts = {}) {
  const bot = [G(c, f0, -w0), G(c, f0, w0), G(c, r0, w0), G(c, r0, -w0)];
  const tp = [G(c, f1, -w1), G(c, f1, w1), G(c, r1, w1), G(c, r1, -w1)];
  const faces = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, ex = bot[j][0] - bot[i][0], ey = bot[j][1] - bot[i][1];
    // outward normal of a clockwise (screen) quad
    const nx = ey, ny = -ex, L = Math.hypot(nx, ny) || 1, cx = (bot[0][0] + bot[2][0]) / 2, cy = (bot[0][1] + bot[2][1]) / 2;
    const mx = (bot[i][0] + bot[j][0]) / 2 - cx, my = (bot[i][1] + bot[j][1]) / 2 - cy;
    const sgn = (nx * mx + ny * my) > 0 ? 1 : -1;
    if (ny * sgn / L <= 0.02) continue; // turned away from the viewer
    faces.push({ i, j, lit: 0.78 + 0.22 * ((-nx * sgn * 0.5 + ny * sgn * 0.85) / L), kind: i % 2 === 0 ? 'end' : 'side' });
  }
  for (const f of faces) {
    ctx.fillStyle = typeof side === 'function' ? side(f) : shade(side, f.lit);
    ctx.beginPath(); ctx.moveTo(...S(bot[f.i], z0)); ctx.lineTo(...S(bot[f.j], z0)); ctx.lineTo(...S(tp[f.j], z1)); ctx.lineTo(...S(tp[f.i], z1)); ctx.closePath(); ctx.fill();
    if (opts.glass && f.kind === 'side') { // windows along the side with pillars
      const n = opts.glass, a0 = Math.min(f1, r1), a1 = Math.max(f1, r1);
      const sideB = f.i === 1 ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const ga = a1 - (a1 - a0) * (k + 0.1) / n, gb = a1 - (a1 - a0) * (k + 0.9) / n;
        const za = z0 + (z1 - z0) * 0.12, zb = z1 - (z1 - z0) * 0.1, wa = w0 + (w1 - w0) * 0.12, wb = w0 + (w1 - w0) * 0.9;
        ctx.fillStyle = opts.glassCol || '#34485a';
        ctx.beginPath(); ctx.moveTo(...S(G(c, ga, wa * sideB), za)); ctx.lineTo(...S(G(c, gb, wa * sideB), za)); ctx.lineTo(...S(G(c, gb, wb * sideB), zb)); ctx.lineTo(...S(G(c, ga, wb * sideB), zb)); ctx.closePath(); ctx.fill();
      }
    }
  }
  if (top) { ctx.fillStyle = top; ctx.beginPath(); tp.forEach((p, k) => k ? ctx.lineTo(...S(p, z1)) : ctx.moveTo(...S(p, z1))); ctx.closePath(); ctx.fill(); }
  return faces;
}
function wheels(ctx, c, len, w, r = 0.33) {
  ctx.fillStyle = '#15181b';
  for (const a of [len * 0.32, -len * 0.32]) for (const b of [-w, w]) { const [x, y] = S(G(c, a, b), r); ctx.beginPath(); ctx.ellipse(x, y, r * 0.95, r * 0.8, 0, 0, 7); ctx.fill(); }
}
export function shadowOf(ctx, c, len, w) {
  ctx.fillStyle = 'rgba(40,55,80,.28)'; ctx.beginPath();
  for (const [a, b] of [[len / 2, -w], [len / 2, w], [-len / 2, w], [-len / 2, -w]]) { const p = G(c, a, b); ctx.lineTo(p[0] + 0.5, p[1] - 0.15); }
  ctx.closePath(); ctx.fill();
}
// which way the car is turning: +1 right, -1 left, 0 straight on. On the junction curve (c.bz), or about to take
// the one it has planned (c.jplan) when close to the mouth; the sign of the heading change along the curve.
export function turnSide(c) {
  if (c.blink !== undefined) return c.blink; // set by its driver (kr/convoy.js): 1 right, -1 left, 2 the hazard lights
  const b = c.bz || (c.jplan && c.jplan.bz); if (!b || !b.p) return 0;
  const p = b.p, ax = p[2] - p[0], ay = p[3] - p[1], bx = p[6] - p[4], by = p[7] - p[5];
  const La = Math.hypot(ax, ay), Lb = Math.hypot(bx, by); if (!La || !Lb) return 0;
  const cr = (ax * by - ay * bx) / (La * Lb); // y down: positive = clockwise = to the right
  return cr > 0.35 ? 1 : cr < -0.35 ? -1 : 0;
}
// the amber indicator lamps at the four corners on the side of the turn, blinking at 1.5 Hz
function indicators(ctx, c, len, w, z, now) {
  const ts = turnSide(c); if (!ts || Math.floor(now * 3 + ((c.seed | 0) % 5) * 0.2) % 2) return;
  ctx.fillStyle = '#ffb21e';
  for (const sd of ts === 2 ? [1, -1] : [ts]) for (const a of [len / 2 - 0.05, -len / 2 + 0.05]) { const p = S(G(c, a, sd * w), z); ctx.fillRect(p[0] - 0.13, p[1] - 0.09, 0.26, 0.18); }
}
function lamps(ctx, c, len, w, zf, night, braking) {
  const fr = (c.dy > -0.2), bk = (c.dy < 0.2); // front lamps face down-screen when heading south, etc.
  for (const b of [-w * 0.7, w * 0.7]) {
    const f = S(G(c, len / 2 + 0.02, b), zf), r = S(G(c, -len / 2 - 0.02, b), zf);
    if (fr || night) { ctx.fillStyle = night ? '#fff6d8' : '#e9eef0'; ctx.fillRect(f[0] - 0.13, f[1] - 0.09, 0.26, 0.18); }
    if (bk || night) { ctx.fillStyle = braking || night ? '#ff2a1a' : '#a3201b'; ctx.fillRect(r[0] - 0.13, r[1] - 0.09, 0.26, 0.18); }
  }
  indicators(ctx, c, len, w * 1.05, zf, performance.now() / 1000);
}

// ---- vehicles modelled in Sculta (tools/models, rendered by tools/render3d.py): one picture per 360/n degrees of heading,
// anchored at the centre; cars carry a paint mask so one model takes any body colour
export const VEH = { ready: false, info: {}, pages: [], tint: new Map() };
export async function loadVehicles(base) {
  try {
    VEH.info = await fetch(base + 'veh/veh.json?v=' + ASSET_V).then(r => r.json());
    const n = VEH.info._pages || 1;
    for (let i = 0; i < n; i++) { const img = new Image(); img.src = base + 'veh/atlas' + (i ? i : '') + '.webp?v=' + ASSET_V; img.decode().then(() => { VEH.pages[i] = img; VEH.ready = true; }, () => {}); }
  } catch (e) { console.warn('vehicles', e); }
}
function vehFrame(name, c, col) {
  const m = VEH.ready && VEH.info[name]; if (!m || !m.f) return null;
  const n = m.f.length, hh = -Math.atan2(c.dy, c.dx) / (Math.PI * 2) * n, kr = Math.round(hh), k = ((kr % n) + n) % n, f = m.f[k];
  VEH.rest = (kr - hh) * Math.PI * 2 / n; // what the nearest of the n pictures is short of the true heading (screen radians, y down)
  if (!f) return null;
  const [x, y, w, h, mx, my, pg] = f, img = VEH.pages[pg || 0];
  if (!img) return null; // that atlas page is still on its way
  if (!col || mx < 0) return { src: img, sx: x, sy: y, w, h, ppm: m.ppm };
  const key = name + k + col;
  let cv = VEH.tint.get(key);
  if (!cv) { // the grey body, the colour multiplied in through the paint mask
    cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.drawImage(img, x, y, w, h, 0, 0, w, h);
    const l = document.createElement('canvas'); l.width = w; l.height = h;
    const lg = l.getContext('2d'); lg.fillStyle = col; lg.fillRect(0, 0, w, h); lg.globalCompositeOperation = 'destination-in'; lg.drawImage(img, mx, my, w, h, 0, 0, w, h);
    g.globalCompositeOperation = 'multiply'; g.drawImage(l, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(img, x, y, w, h, 0, 0, w, h);
    VEH.tint.set(key, cv); if (VEH.tint.size > 600) VEH.tint.delete(VEH.tint.keys().next().value);
  }
  return { src: cv, sx: 0, sy: 0, w, h, ppm: m.ppm };
}
// draw a Sculta vehicle centred on (x, y); false if not loaded
export function drawVeh(ctx, name, c, col) {
  const fr = vehFrame(name, c, col); if (!fr) return false;
  const W = fr.w / fr.ppm, H = fr.h / fr.ppm;
  const bx = c.sbx || 0, by = (c.sby || 0) - (c.sbz || 0) * K; // the body on its springs (traffic.js carPhysics)
  const rest = VEH.rest;
  if (Math.abs(rest) > 0.004) { // turned the rest of the way: the footprint is drawn true to scale, so a small turn of the picture is exact for it
    ctx.save(); ctx.translate(c.x + bx, c.y + by); ctx.rotate(rest); ctx.drawImage(fr.src, fr.sx, fr.sy, fr.w, fr.h, -W / 2, -H / 2, W, H); ctx.restore();
  } else ctx.drawImage(fr.src, fr.sx, fr.sy, fr.w, fr.h, c.x + bx - W / 2, c.y + by - H / 2, W, H);
  return true;
}


// rotating beacons: two lights on the roof at distance a from the centre, height z, alternating
function flashers(ctx, c, a, z, cols, now, hz) {
  const ph = Math.floor(now * hz) % 2;
  for (const [k, b] of [[0, -0.45], [1, 0.45]]) {
    const p = S(G(c, a, b), z), on = ph === k;
    ctx.fillStyle = on ? cols[k] : '#4a5560'; ctx.fillRect(p[0] - 0.14, p[1] - 0.12, 0.28, 0.2);
    if (on) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 2.6); g.addColorStop(0, cols[k] + '99'); g.addColorStop(1, cols[k] + '00'); ctx.fillStyle = g; ctx.fillRect(p[0] - 2.6, p[1] - 2.6, 5.2, 5.2); ctx.globalCompositeOperation = 'source-over'; }
  }
}
// the plough throws a fan of snow off the right end of its blade
function snowSpray(ctx, c) {
  const now = performance.now() / 1000;
  ctx.fillStyle = 'rgba(248,251,253,.9)';
  for (let i = 0; i < 26; i++) {
    const u = ((now * 1.7 + i * 0.137) % 1), side = 1.9 + u * 2.6, fw = 4.6 + u * 1.2 - (i % 3) * 0.3;
    const p = S(G(c, fw - 1.2, side), 0.9 + Math.sin(u * Math.PI) * 1.4), r = 0.12 + (1 - u) * 0.1;
    ctx.globalAlpha = 0.9 * (1 - u); ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}
// ---- passenger cars: lofted models (cars.js) baked into sprites per model, colour, heading (64 steps) and scale
const carSprites = new Map(); let carPx = 0;
const HB = 64;
function carSprite(model, col, police, snowy, hb, sc) {
  const key = model + col + (police ? 'P' : '') + (snowy ? 'S' : '') + hb + '@' + sc;
  let sp = carSprites.get(key);
  if (sp) { carSprites.delete(key); carSprites.set(key, sp); return sp; }
  const ang = hb / HB * Math.PI * 2, c = { dx: Math.cos(ang), dy: Math.sin(ang), snowy };
  const X0 = -2.7, Y0 = -2.7 - 1.75 * K, w = 5.4, h = 5.4 + 1.75 * K;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * sc); cv.height = Math.ceil(h * sc);
  const g = cv.getContext('2d'); g.setTransform(sc, 0, 0, sc, -X0 * sc, -Y0 * sc);
  if (police) drawPolicePrius(g, c, 0); else drawCarBody(g, model, c, col);
  sp = { cv, X0, Y0, w, h };
  carSprites.set(key, sp); carPx += cv.width * cv.height;
  while (carPx > 4e6 && carSprites.size > 20) { const [k0, v0] = carSprites.entries().next().value; carSprites.delete(k0); carPx -= v0.cv.width * v0.cv.height; }
  return sp;
}
function carShadow(ctx, c, L, W, h) { // the footprint and its copy pushed along the sun, joined: a long low-sun shadow
  if (c.still) { ctx.fillStyle = 'rgba(40,55,80,.26)'; ctx.fill(c._sh || (c._sh = shadowPath(c, L, W, h))); return; } // a parked car: its shadow is worked out once
  ctx.fillStyle = 'rgba(40,55,80,.26)'; ctx.fill(shadowPath(c, L, W, h));
}
function shadowPath(c, L, W, h) {
  const sx = 1.6 * h, sy = -1.32 * h, pts = [];
  for (const [a, b] of [[L / 2, -W], [L / 2, W], [-L / 2, W], [-L / 2, -W]]) { const p = G(c, a, b); pts.push(p, [p[0] + sx, p[1] + sy]); }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1)), path = new Path2D();
  hull.forEach((p, k) => k ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); path.closePath();
  return path;
}
export function drawVehicle(ctx, c, night, now = performance.now() / 1000) {
  const t = c.type;
  if (t === 'trolley') return trolleybus(ctx, c, night);
  if (t === 'bus') return marshrutka(ctx, c, night);
  if (t === 'truck') return truck(ctx, c, night);
  const police = t === 'police', model = police ? 'prius' : CAR_MODELS[(c.seed >>> 3) % CAR_MODELS.length];
  const [L, W] = MODEL_DIMS[model], col = police ? '#f6f8f9' : (c.col || '#8a9aa8');
  carShadow(ctx, c, L - 0.2, W - 0.05, 1.2);
  const m = ctx.getTransform(), scr = Math.hypot(m.a, m.b);
  let d = null;
  if (drawVeh(ctx, police ? 'car_police' : 'car_' + model, c, police ? null : col)) { /* the Sculta model */ }
  else if (scr > 60 && c.v > 0.05) { // close up and moving: drawn live, every degree of a turn (parked cars stay sprites)
    ctx.save(); ctx.translate(c.x, c.y);
    d = police ? drawPolicePrius(ctx, c, now) : drawCarBody(ctx, model, { dx: c.dx, dy: c.dy, snowy: c.snowy }, col);
    ctx.restore();
  } else {
    const sc = Math.min(64, Math.max(2, Math.pow(2, Math.round(Math.log2(scr))))); // octaves: far fewer sprites to bake
    const hb = ((Math.round(Math.atan2(c.dy, c.dx) / (Math.PI * 2) * HB) % HB) + HB) % HB;
    const sp = carSprite(model, col, police, !!c.snowy, hb, sc);
    ctx.drawImage(sp.cv, c.x + sp.X0, c.y + sp.Y0, sp.w, sp.h);
  }
  // live: lamps at night and the brake lights, the light bar
  const braking = c.brake !== undefined ? c.brake : c.v !== undefined && c.v < 2 && c.sp > 0;
  if (night > 0.3 || braking) {
    const fr = c.dy > 0.02, bk = c.dy < -0.02;
    for (const b of [-W * 0.62, W * 0.62]) {
      if (night > 0.3 && (fr || Math.abs(c.dy) <= 0.02)) { const p = S(G(c, L / 2, b), 0.7); ctx.fillStyle = '#fff6d8'; ctx.fillRect(p[0] - 0.12, p[1] - 0.07, 0.24, 0.14); }
      if (bk || Math.abs(c.dy) <= 0.02) { const p = S(G(c, -L / 2, b), 0.88); ctx.fillStyle = braking ? '#ff2a1a' : '#d0281c'; ctx.fillRect(p[0] - 0.12, p[1] - 0.06, 0.24, 0.12); }
    }
  }
  indicators(ctx, c, L, W * 0.98, 0.75, now);
  if (police) {
    const P = (a, b, z) => S(G(c, a, b), z);
    drawLightBar(ctx, c, now, { P });
  }
}
function lightBar(ctx, c, f1, r1, z, now) {
  const a = (f1 + r1) / 2, mode = c.lights; // 'blue' | 'redblue' | undefined
  const p1 = S(G(c, a, -0.45), z + 0.12), p2 = S(G(c, a, 0.45), z + 0.12);
  ctx.strokeStyle = '#2b2f33'; ctx.lineWidth = 0.22; ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke();
  if (!mode) return;
  const ph = Math.floor(now * 7) % 4, on1 = ph === 0 || ph === 2, on2 = ph === 1 || ph === 3;
  const left = mode === 'redblue' ? '#ff2b2b' : '#2f7bff', right = '#2f7bff';
  for (const [p, on, col] of [[p1, on1, left], [p2, on2, right]]) {
    ctx.fillStyle = on ? col : '#4a5560'; ctx.fillRect(p[0] - 0.18, p[1] - 0.14, 0.36, 0.22);
    if (on) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 3.2); g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00'); ctx.fillStyle = g; ctx.fillRect(p[0] - 3.2, p[1] - 3.2, 6.4, 6.4); ctx.globalCompositeOperation = 'source-over'; }
  }
}
function marshrutka(ctx, c, night) { // Bogdan A092 on the Isuzu chassis, in the city's yellow
  shadowOf(ctx, c, 7.05, 1.2);
  if (!drawVeh(ctx, 'bus_a092', c)) { ctx.save(); ctx.translate(c.x, c.y); drawHeavy(ctx, 'a092', c); ctx.restore(); }
  lamps(ctx, c, 7.05, 1.0, 0.8, night, c.v !== undefined && c.v < 2);
}
// the city's working trucks, by seed: the snowplough-gritter (it is December), the garbage truck, the GAZelle, the ambulance
const TRUCKS = ['truck_plow', 'truck_plow', 'truck_plow', 'truck_garbage', 'truck_garbage', 'truck_gazel', 'truck_gazel', 'truck_gazel', 'truck_amb', 'truck_plow'];
export const truckKind = c => TRUCKS[(c.seed >>> 4) % TRUCKS.length];
function truck(ctx, c, night) {
  const kind = truckKind(c), Lk = kind === 'truck_gazel' ? 5.5 : kind === 'truck_amb' ? 5.6 : 8;
  if (VEH.ready && VEH.info[kind]) {
    shadowOf(ctx, c, Lk, 1.2);
    if (kind === 'truck_plow' && c.v > 1) snowSpray(ctx, c);
    if (drawVeh(ctx, kind, c, kind === 'truck_gazel' ? '#f2f3f4' : null)) {
      const now = performance.now() / 1000;
      if (kind === 'truck_amb') flashers(ctx, c, 1.4, 2.75, ['#3a6bff', '#3a6bff'], now, 6);
      else if (kind !== 'truck_gazel') flashers(ctx, c, kind === 'truck_plow' ? 2.2 : 2.6, kind === 'truck_plow' ? 3.35 : 3.25, ['#ffa020', '#ffa020'], now + c.seed % 7, 2.2);
      lamps(ctx, c, Lk, 1.0, 0.8, night, c.v !== undefined && c.v < 2);
      return;
    }
  }
  const L = 7.6, W = 1.2;
  shadowOf(ctx, c, L, W + 0.1); wheels(ctx, c, L, W, 0.45);
  block(ctx, c, -0.6, -L / 2, W, -0.6, -L / 2, W, 0.6, 3.0, '#c9cdd1', '#eef2f5');           // box body
  block(ctx, c, L / 2, 1.2, W, L / 2 - 0.3, 1.3, W * 0.95, 0.5, 2.5, f => f.kind === 'side' ? shade('#3a6ea5', f.lit) : '#30404f', '#eef2f5', { glass: 1 });
  lamps(ctx, c, L, W, 0.8, night, false);
}
// trolleybus: LAZ E183, 12 m, its two poles trailing back and up to the pair of contact wires at 5.8 m
function trolleybus(ctx, c, night) {
  shadowOf(ctx, c, 12, 1.35);
  if (!drawVeh(ctx, 'bus_laz', c)) { ctx.save(); ctx.translate(c.x, c.y); drawHeavy(ctx, 'laz', c); ctx.restore(); }
  lamps(ctx, c, 12, 1.05, 0.9, night, c.v !== undefined && c.v < 2);
}
export function drawTramModel(ctx, t) { // Tatra T3SU, 14 m, cream and red, the pantograph to the single wire
  const c = { x: t.x, y: t.y, dx: t.dx, dy: t.dy }, L = 14;
  shadowOf(ctx, c, L, 1.35);
  if (!drawVeh(ctx, 'tram_t3', c)) { ctx.save(); ctx.translate(c.x, c.y); drawHeavy(ctx, 't3', c); ctx.restore(); }
  // the driver in the front cab window (a woman in a red-orange vest, as most Kryvyi Rih tram drivers), passengers inside
  if (!(c.dy > 0.02)) return; const dr = S(G(c, L / 2 - 1.0, 0), 2.2); // only through the windscreen we see
  ctx.fillStyle = '#e8c3a0'; ctx.fillRect(dr[0] - 0.16, dr[1] - 0.32, 0.32, 0.3); ctx.fillStyle = '#e0602a'; ctx.fillRect(dr[0] - 0.24, dr[1] - 0.03, 0.48, 0.35);
}
// a patrol officer: navy uniform, cap, reflective stripes; facing the car window when talking
export function drawOfficer(ctx, o, now) {
  ctx.save(); ctx.translate(o.x, o.y); ctx.scale(1.6, 1.6); ctx.translate(-o.x, -o.y); // same figure scale as the walkers' sprites
  drawOfficer0(ctx, o, now); ctx.restore();
}
function drawOfficer0(ctx, o, now) {
  const { x, y } = o, step = o.walking ? Math.sin(now * 9) * 0.08 : 0;
  ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.beginPath(); ctx.ellipse(x + 0.3, y, 0.45, 0.18, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#141a22'; ctx.fillRect(x - 0.17, y - 0.75 * K - step, 0.14, 0.75 * K); ctx.fillRect(x + 0.03, y - 0.75 * K + step, 0.14, 0.75 * K);
  ctx.fillStyle = '#1d2633'; ctx.fillRect(x - 0.25, y - 1.45 * K, 0.5, 0.75 * K);       // jacket
  ctx.fillStyle = '#c8d23a'; ctx.fillRect(x - 0.25, y - 1.05 * K, 0.5, 0.05);         // reflective band
  ctx.fillStyle = '#e8c3a0'; ctx.fillRect(x - 0.14, y - 1.72 * K, 0.28, 0.24);          // face
  ctx.fillStyle = '#16202c'; ctx.fillRect(x - 0.18, y - 1.82 * K, 0.36, 0.12);          // cap
  if (o.talking) { // a speech bubble with dots
    const bx = x + 0.4, by = y - 2.3 * K, k = Math.floor(now * 2) % 4;
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.ellipse(bx + 0.5, by, 0.75, 0.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#334'; for (let i = 0; i < k; i++) ctx.fillRect(bx + 0.15 + i * 0.28, by - 0.05, 0.12, 0.12);
  }
}

// ---------------------------------------------------------------- BelAZ-75131 haul truck (130 t), 11.5 x 6.4 x 5.9 m
// yellow frame and cab on the left upper deck, the dump body with a canopy over the cab, red ore heaped when loaded.
// The pit's other members come through here too: the rope shovel (kind 'exc') and the spoil heap at the tip ('heap').
const ORE = ['#7f3e29', '#8e4630', '#6a3222', '#a4553a', '#5c2c1e'];
function hrand(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }
// the ore in the body: a lumpy load over the body floor, as much as has been put in
function oreLoad(ctx, c, fill, a0, a1, w, z0, seed) {
  if (fill <= 0.02) return;
  const zt = z0 + 1.6 * Math.min(1, fill), am = (a0 + a1) / 2, ah = (a0 - a1) / 2 * (0.55 + 0.45 * Math.min(1, fill * 1.3)), wh = w * (0.6 + 0.4 * Math.min(1, fill * 1.3));
  ctx.fillStyle = '#6a3222'; ctx.beginPath(); // the base of the load, filling the body
  for (const [a, b] of [[am + ah, -wh], [am + ah, wh], [am - ah, wh], [am - ah, -wh]]) ctx.lineTo(...S(G(c, a, b), z0 + 0.3));
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 46 * Math.min(1, fill); i++) { // lumps: higher in the middle, heaped
    const u = hrand(seed + i * 3) * 2 - 1, v = hrand(seed + i * 3 + 1) * 2 - 1, r = 1 - Math.max(Math.abs(u), Math.abs(v)) * 0.8;
    const p = S(G(c, am + u * ah, v * wh), z0 + 0.3 + (zt - z0) * r * (0.7 + 0.3 * hrand(seed + i * 3 + 2))), sz = 0.35 + hrand(seed + i) * 0.4;
    ctx.fillStyle = ORE[(seed + i) % ORE.length]; ctx.fillRect(p[0] - sz, p[1] - sz * 0.7, sz * 2, sz * 1.4);
  }
  if (fill > 0.7) { ctx.fillStyle = 'rgba(240,244,248,.35)'; for (let i = 0; i < 6; i++) { const p = S(G(c, am + (hrand(seed + 90 + i) - 0.5) * ah, (hrand(seed + 99 + i) - 0.5) * wh), zt); ctx.fillRect(p[0] - 0.4, p[1] - 0.2, 0.8, 0.4); } }
}
function quad(ctx, pts, col) { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }
// the dump body raised about the hinge at the tail: floor, sides, front wall with the canopy, ore sliding out
function tippedBody(ctx, c, t, col) {
  const L = 11.5, W = 3.25, th = t.tip * 0.85, ah = -L / 2 - 0.3, zh = 2.8, len = 8.6, ht = 2.9;
  const P = (s, b, h) => { // s along the body from the hinge forward, h up from the floor
    const a = ah + s * Math.cos(th) - h * Math.sin(th), z = zh + s * Math.sin(th) + h * Math.cos(th); return S(G(c, a, b), z); };
  // hoist cylinders under it
  ctx.strokeStyle = '#5a5e62'; ctx.lineWidth = 0.35; for (const b of [-1.4, 1.4]) { const p0 = S(G(c, 1.6, b), 2.6), p1 = P(len * 0.62, b, 0); ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...p1); ctx.stroke(); }
  const faces = [];
  faces.push({ z: -1, pts: [P(0, -W, 0), P(len, -W, 0), P(len, W, 0), P(0, W, 0)], col: shade(col, 0.6) });            // underside
  for (const sg of [-1, 1]) faces.push({ pts: [P(0, sg * W, 0), P(len, sg * W, 0), P(len, sg * W, ht), P(0, sg * W, ht * 0.6)], col: shade(col, sg * c.dx > 0 ? 0.95 : 0.78), b: sg });
  faces.push({ pts: [P(len, -W, 0), P(len, W, 0), P(len, W, ht + 0.4), P(len, -W, ht + 0.4)], col: shade(col, 0.85) }); // front wall
  faces.push({ pts: [P(len, -W, ht + 0.4), P(len, W, ht + 0.4), P(len + 2.3, W, ht + 0.6), P(len + 2.3, -W, ht + 0.6)], col: shade(col, 1.05) }); // canopy over the cab
  // inside first (the floor seen from above), then the near side last
  quad(ctx, [P(0, -W, 0.05), P(len, -W, 0.05), P(len, W, 0.05), P(0, W, 0.05)], shade(col, 0.55));
  if (t.fill > 0.02) { // what is left of the load, slid down to the tail
    const f = t.fill; quad(ctx, [P(0, -W + 0.2, 0.1), P(len * f * 0.8, -W + 0.2, 0.1), P(len * f * 0.6, 0, 1.0 + f), P(len * f * 0.8, W - 0.2, 0.1), P(0, W - 0.2, 0.1), P(0, 0, 1.2)], '#7f3e29');
  }
  const far = faces.filter(f => f.b !== undefined && f.b * c.dx <= 0), near = faces.filter(f => f.b !== undefined && f.b * c.dx > 0);
  for (const f of far) quad(ctx, f.pts, f.col);
  quad(ctx, faces[3].pts, faces[3].col); quad(ctx, faces[4].pts, faces[4].col);
  for (const f of near) quad(ctx, f.pts, f.col);
  // the stream of ore off the tail and onto the heap
  if (t.fill > 0.05 && t.tip > 0.6) {
    const now = performance.now() / 1000, tail = P(0, 0, 0.3);
    for (let i = 0; i < 30; i++) { const u = (now * 1.6 + i * 0.173) % 1, bb = (hrand(i * 7) - 0.5) * 4.6, g = S(G(c, ah - 0.8 - u * 1.8, bb), zh * (1 - u * u) + 0.2); ctx.fillStyle = ORE[i % ORE.length]; ctx.fillRect(g[0] - 0.3, g[1] - 0.25, 0.6, 0.5); }
    void tail;
  }
}
function drawDust(ctx, list) {
  for (const p of list) { const k = p.t / p.T; ctx.globalAlpha = 0.38 * (1 - k) * Math.min(1, p.t * 4); ctx.fillStyle = '#a88a78'; ctx.beginPath(); ctx.ellipse(p.x, p.y - p.z * K, p.r * 1.3, p.r, 0, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}
export function drawBelaz(ctx, t) {
  if (t.kind === 'exc') return drawShovel(ctx, t);
  if (t.kind === 'heap') return drawSpoil(ctx, t);
  const c = { x: t.x, y: t.y, dx: t.dx, dy: t.dy }, L = 11.5, W = 3.2;
  if (t.dust && t.dust.length) drawDust(ctx, t.dust.filter(p => p.y < t.y));
  shadowOf(ctx, c, L, W + 0.2);
  const fill = t.fill !== undefined ? t.fill : t.loaded ? 1 : 0;
  if (drawVeh(ctx, 'belaz', c)) { // the Sculta model; the load and the raised body go on live
    if (t.tip > 0.01) {
      // cover the lowered body of the picture with the frame under it, then draw the body raised on its hoists
      const hull = [[-L / 2 - 0.4, -W - 0.1], [1.7, -W - 0.1], [1.7, W + 0.1], [-L / 2 - 0.4, W + 0.1]];
      ctx.fillStyle = '#34373a'; ctx.beginPath(); for (const [a, b] of hull) ctx.lineTo(...S(G(c, a, b), 2.9)); ctx.closePath(); ctx.fill();
      tippedBody(ctx, c, t, '#d4a81e');
    } else oreLoad(ctx, c, fill, 1.2, -5.3, 2.6, 4.9, (t.seed | 0) % 1000);
  } else {
    ctx.fillStyle = '#111316'; // six huge tyres, 3.2 m
    for (const a of [3.6, -2.6, -4.3]) for (const b of [-W + 0.5, W - 0.5]) { const p = S(G(c, a, b), 1.6); ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.55, 1.35, 0, 0, 7); ctx.fill(); }
    block(ctx, c, L / 2, -L / 2, W - 0.4, L / 2, -L / 2, W - 0.4, 1.0, 2.6, '#3a3d40', null);                 // chassis
    block(ctx, c, L / 2, L / 2 - 2.2, W, L / 2 - 0.2, L / 2 - 2.2, W, 2.6, 3.6, '#f0b400', '#f6c21a');          // front deck with the radiator
    block(ctx, c, L / 2 - 0.4, L / 2 - 2.0, -0.2, L / 2 - 0.5, L / 2 - 2.0, -0.2, 3.6, 5.4, f => f.kind === 'side' ? shade('#f0b400', f.lit) : '#2b3a46', '#f6c21a', { glass: 1, glassCol: '#22303b' }); // cab on the left
    if (t.tip > 0.01) tippedBody(ctx, c, t, t.col || '#c8a018');
    else {
      block(ctx, c, L / 2 - 0.2, -L / 2 - 0.4, W + 0.1, L / 2 + 0.3, -L / 2 - 0.6, W + 0.2, 2.9, 5.9, f => shade(t.col || '#c8a018', f.lit * (f.kind === 'end' ? 0.85 : 1)), null);
      ctx.fillStyle = '#4a2a20'; ctx.beginPath(); for (const [a, b] of [[L / 2 - 1, -W + 0.3], [L / 2 - 1, W - 0.3], [-L / 2, W - 0.3], [-L / 2, -W + 0.3]]) ctx.lineTo(...S(G(c, a, b), 5.6)); ctx.closePath(); ctx.fill();
      oreLoad(ctx, c, fill, L / 2 - 1, -L / 2 + 0.3, W - 0.4, 5.4, (t.seed | 0) % 1000);
    }
    const hl = S(G(c, L / 2 + 0.05, -1.6), 3.3), hr = S(G(c, L / 2 + 0.05, 1.6), 3.3); ctx.fillStyle = '#fff4cc'; ctx.fillRect(hl[0] - 0.25, hl[1] - 0.18, 0.5, 0.36); ctx.fillRect(hr[0] - 0.25, hr[1] - 0.18, 0.5, 0.36);
  }
  // the amber beacon on the cab roof turns while the truck works
  const now = performance.now() / 1000, on = Math.floor(now * 2.5 + (t.seed | 0) % 7) % 2 === 0, bc = S(G(c, 3.6, -0.6), 5.6);
  ctx.fillStyle = on ? '#ffb020' : '#8a5a14'; ctx.fillRect(bc[0] - 0.18, bc[1] - 0.24, 0.36, 0.26);
  if (t.dust && t.dust.length) drawDust(ctx, t.dust.filter(p => p.y >= t.y));
}
// ЭКГ-10 rope shovel: crawlers, the turning house with the cab and the counterweight, the A-frame, the boom with the
// sheave at its point, the dipper on its handle, hoist ropes. e.ang is the house heading, e.dig 0..1 crowding into the face.
function drawShovel(ctx, e) {
  const fx = { x: e.x, y: e.y, dx: e.ox === undefined ? 1 : -e.oy, dy: e.ox === undefined ? 0 : e.ox }; // crawlers parallel to the face
  const c = { x: e.x, y: e.y, dx: Math.cos(e.ang), dy: Math.sin(e.ang) };
  const P = (a, b, z) => S(G(c, a, b), z);
  shadowOf(ctx, c, 12, 4.2);
  for (const sg of [-1, 1]) block(ctx, { ...fx, x: e.x + -fx.dy * sg * 2.9, y: e.y + fx.dx * sg * 2.9 }, 4.2, -4.2, 0.85, 4.0, -4.0, 0.85, 0, 1.4, '#2c2f33', '#3c4045'); // tracks
  block(ctx, c, 2.6, -2.6, 2.6, 2.6, -2.6, 2.6, 1.4, 1.9, '#3a3e42', '#4a4e53');                                   // turntable
  // the boom and the handle are behind the house when it faces away from us: draw them first then
  const back = c.dy < 0, ph = e.ph || 0;
  const lift = ph < 0.35 ? (e.dig || 0) : ph < 0.55 ? 1 : ph < 0.72 ? 1 : ph < 0.92 ? 1 - (ph - 0.72) / 0.2 * 0.6 : 0.4 - (ph - 0.92) / 0.08 * 0.4;
  const bA = 2.8, bZ = 4.2, tA = 13.5, tZ = 15.5;                                                   // boom foot and point
  const reach = 7.5 + ((e.rd || 12) - 2.4 - 7.5) * lift, bucketZ = 1.0 + 8.0 * lift, open = ph > 0.58 && ph < 0.74;
  const arm = () => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d8a020'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(...P(bA, 0, bZ)); ctx.lineTo(...P(tA, 0, tZ)); ctx.stroke(); // boom
    ctx.strokeStyle = '#b88618'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(...P(bA, 0, bZ + 0.6)); ctx.lineTo(...P(tA - 0.4, 0, tZ + 0.4)); ctx.stroke();
    const sh = P(tA, 0, tZ); ctx.fillStyle = '#2b2f33'; ctx.beginPath(); ctx.arc(sh[0], sh[1], 0.7, 0, 7); ctx.fill();               // sheave
    const hm = P(6.5, 0, 8.2), bk = P(reach + 2.2, 0, bucketZ + 1.6);
    ctx.strokeStyle = '#6b6f73'; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(...P(4.5, 0, 6.6)); ctx.lineTo(...bk); ctx.stroke(); void hm; // dipper handle
    ctx.strokeStyle = '#1c1f22'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(...P(reach + 2.6, 0, bucketZ + 2.6)); ctx.stroke(); // hoist ropes
    // the dipper: a box with teeth, its door hanging open when it drops the load
    block(ctx, c, reach + 3.6, reach + 1.2, 1.3, reach + 3.6, reach + 1.2, 1.3, bucketZ, bucketZ + 2.6, '#c8901c', open ? null : '#6a3222');
    if (open) { ctx.fillStyle = '#9a6e16'; quad(ctx, [P(reach + 3.6, -1.3, bucketZ), P(reach + 3.6, 1.3, bucketZ), P(reach + 4.4, 1.3, bucketZ - 1.6), P(reach + 4.4, -1.3, bucketZ - 1.6)], '#9a6e16'); }
    ctx.fillStyle = '#d9dde0'; for (let b = -1.1; b <= 1.1; b += 0.55) { const p = P(reach + 3.7, b, bucketZ + 0.1); ctx.fillRect(p[0] - 0.08, p[1] - 0.2, 0.16, 0.2); }
  };
  if (back) arm();
  // the house: machinery room, the cab at the front left, the counterweight under the tail, the A-frame on the roof
  block(ctx, c, 3.0, -4.6, 2.7, 3.0, -4.6, 2.7, 1.9, 6.2, '#e0a62a', '#cfd3d6');
  block(ctx, c, -3.6, -5.4, 2.6, -3.6, -5.4, 2.6, 1.9, 3.6, '#3a3e42', '#4a4e53');                             // counterweight
  block(ctx, c, 4.4, 2.6, -1.4, 4.3, 2.6, -1.4, 3.6, 6.4, f => f.kind === 'side' ? shade('#e0a62a', f.lit) : '#2b3a46', '#cfd3d6', { glass: 1, glassCol: '#2a3a48' }); // cab
  ctx.strokeStyle = '#8b8f93'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(...P(-3.5, -1.8, 6.2)); ctx.lineTo(...P(-1.5, 0, 10.5)); ctx.lineTo(...P(-3.5, 1.8, 6.2)); ctx.moveTo(...P(-1.5, 0, 10.5)); ctx.lineTo(...P(1.2, 0, 6.2)); ctx.stroke(); // A-frame
  ctx.strokeStyle = '#1c1f22'; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.moveTo(...P(-1.5, 0, 10.5)); ctx.lineTo(...P(tA, 0, tZ)); ctx.stroke(); // boom suspension
  if (!back) arm();
  // the ore dropping from the dipper into the body
  for (const p of e.drop || []) { const q = [p.x, p.y - p.z * K]; ctx.fillStyle = p.c; ctx.fillRect(q[0] - 0.3, q[1] - 0.3, 0.6, 0.6); }
}
// the spoil / ore heap at the tipping point: red ore over grey, fresh ore on top as trucks tip
function drawSpoil(ctx, h) {
  const s = h.seed | 0, H = 7 + 3 * h.fresh, R = 9.5, steps = 9;
  for (let k = 0; k < steps; k++) { // stacked rings: a cone of ore, darker at the foot
    const u = k / steps, r = R * (1 - u * 0.85), z = H * u, l = 0.72 + 0.3 * u;
    ctx.fillStyle = shade('#7a3b26', l); ctx.beginPath(); ctx.ellipse(h.x, h.y - z * K, r, r * 0.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = shade('#7a3b26', l + 0.12); ctx.beginPath(); ctx.ellipse(h.x - r * 0.25, h.y - z * K - r * 0.12, r * 0.6, r * 0.32, 0, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 60; i++) { // lumps rolled down the slopes
    const a = hrand(s + i * 5) * 6.283, d = Math.sqrt(hrand(s + i * 5 + 1)), z = H * (1 - d) * 0.95;
    const x = h.x + Math.cos(a) * R * d * 0.95, y = h.y + Math.sin(a) * R * d * 0.57 - z * K, w = 0.3 + hrand(s + i) * 0.4;
    ctx.fillStyle = ORE[i % ORE.length]; ctx.fillRect(x - w, y - w * 0.7, w * 2, w * 1.4);
  }
  ctx.fillStyle = 'rgba(240,244,248,.4)'; // snow on the old side away from the trucks
  for (let i = 0; i < 9; i++) { const a = Math.atan2(h.oy, h.ox) + (hrand(s + 300 + i) - 0.5) * 2.2, d = 0.3 + hrand(s + 320 + i) * 0.6; ctx.beginPath(); ctx.ellipse(h.x + Math.cos(a) * R * d, h.y + Math.sin(a) * R * d * 0.57 - H * (1 - d) * K, 1.3, 0.5, 0, 0, 7); ctx.fill(); }
}

// ---------------------------------------------------------------- railway: TEM2 shunter, ore hoppers (думпкар), EPL9 commuter car
const RAIL = { loco: 'rail_loco', hopper: 'rail_hopper', ladle: 'rail_ladle', emu: 'rail_emu' };
export function drawRailCar(ctx, rc, night) {
  const c = { x: rc.x, y: rc.y, dx: rc.dx, dy: rc.dy }, L = rc.len, W = 1.55;
  shadowOf(ctx, c, L, W);
  const nm = rc.kind === 'emu' && rc.front ? 'rail_emu_f' : RAIL[rc.kind];
  if (nm && drawVeh(ctx, nm, c)) { // the Sculta model; live on top: the ore load, the driver, the lit windows at night
    if (rc.kind === 'hopper' && rc.load) oreLoad(ctx, c, 0.85, L / 2 - 0.9, -L / 2 + 0.9, 1.35, 2.7, ((rc.x * 13) | 0) % 997 + 1); // the ore heaped in the dump car
    if (rc.kind === 'ladle') moltenTop(ctx, c, night);
    if (night && rc.kind === 'emu') { ctx.fillStyle = 'rgba(255,226,168,.55)'; for (let a = -9; a <= 9; a += 1.8) { const p = S(G(c, a, 1.56), 2.7); ctx.fillRect(p[0] - 0.5, p[1] - 0.35, 1.0, 0.7); } }
    return;
  }
  ctx.fillStyle = '#1b1e22'; for (const a of [L / 2 - 2.2, -L / 2 + 2.2]) { const p = S(G(c, a, 0), 0.5); ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.3, 0.55, Math.atan2(c.dy, c.dx), 0, 7); ctx.fill(); } // bogies
  if (rc.kind === 'loco') { // TEM2: long hood, cab at one end, green with a yellow-red stripe
    block(ctx, c, L / 2, -L / 2, W, L / 2, -L / 2, W, 1.0, 1.4, '#2b2f33', '#3a3f44');                   // frame and walkway
    block(ctx, c, L / 2 - 0.6, -L / 2 + 4.5, W - 0.45, L / 2 - 0.6, -L / 2 + 4.5, W - 0.45, 1.4, 3.6, f => shade(f.kind === 'side' ? '#2f5d43' : '#e7b21c', f.lit), '#f1f5f8'); // the hood
    block(ctx, c, -L / 2 + 4.5, -L / 2 + 0.8, W - 0.05, -L / 2 + 4.5, -L / 2 + 0.8, W - 0.05, 1.4, 4.3, f => f.kind === 'side' ? shade('#2f5d43', f.lit) : '#283746', '#eef2f5', { glass: 2, glassCol: night ? '#ffd9a0' : '#2d3d4b' }); // the cab
    const st = S(G(c, 0, W - 0.44), 2.2); ctx.fillStyle = '#d9a41a'; // a stripe along the hood
    ctx.beginPath(); ctx.moveTo(...S(G(c, L / 2 - 0.6, W - 0.44), 2.1)); ctx.lineTo(...S(G(c, -L / 2 + 4.5, W - 0.44), 2.1)); ctx.lineTo(...S(G(c, -L / 2 + 4.5, W - 0.44), 2.4)); ctx.lineTo(...S(G(c, L / 2 - 0.6, W - 0.44), 2.4)); ctx.fill(); void st;
    const ex = S(G(c, L / 2 - 3, 0), 3.9); ctx.fillStyle = '#20242a'; ctx.fillRect(ex[0] - 0.25, ex[1] - 0.3, 0.5, 0.35); // exhaust stack
    if (rc.driver) { const d = S(G(c, -L / 2 + 2.5, W - 0.1), 3.0); ctx.fillStyle = '#e8c3a0'; ctx.fillRect(d[0] - 0.14, d[1] - 0.3, 0.28, 0.28); ctx.fillStyle = '#334'; ctx.fillRect(d[0] - 0.2, d[1] - 0.02, 0.4, 0.3); } // the driver at the window
  } else if (rc.kind === 'hopper') { // 2VS-105 dump car with ore
    block(ctx, c, L / 2, -L / 2, W, L / 2, -L / 2, W, 0.9, 1.4, '#2b2f33', null);
    block(ctx, c, L / 2 - 0.3, -L / 2 + 0.3, W - 0.1, L / 2 - 0.1, -L / 2 + 0.1, W + 0.15, 1.4, 3.0, f => shade('#6d4a3a', f.lit), null);
    ctx.fillStyle = rc.load ? '#7f3e29' : '#3e2a22'; ctx.beginPath(); for (const [a, b] of [[L / 2 - 0.3, -W], [L / 2 - 0.3, W], [-L / 2 + 0.3, W], [-L / 2 + 0.3, -W]]) ctx.lineTo(...S(G(c, a, b), rc.load ? 3.3 : 2.4)); ctx.closePath(); ctx.fill();
    if (rc.load) { ctx.fillStyle = 'rgba(240,244,248,.55)'; const p = S(G(c, 0, 0), 3.5); ctx.beginPath(); ctx.ellipse(p[0], p[1], 2.2, 0.6, Math.atan2(c.dy, c.dx), 0, 7); ctx.fill(); }
  } else if (rc.kind === 'ladle') { // slag / hot-metal ladle car: a pot glowing at the rim
    block(ctx, c, L / 2, -L / 2, W, L / 2, -L / 2, W, 0.9, 1.5, '#2b2f33', null);
    const p = S(G(c, 0, 0), 1.5); ctx.fillStyle = '#3b3632'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 1.2, 2.0, 1.9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 2.7, 1.5, 0.6, 0, 0, 7); ctx.fill();
  } else { // commuter car EPL9T: blue-grey with a yellow band, windows
    block(ctx, c, L / 2, -L / 2, W, L / 2, -L / 2, W, 1.0, 4.2, f => f.kind === 'side' ? shade('#4a6b8c', f.lit) : shade(rc.front ? '#e9c02c' : '#4a6b8c', f.lit), '#dfe6ec', { glass: 8, glassCol: night ? '#ffe2a8' : '#2e3e4d' });
    ctx.fillStyle = '#e9c02c'; ctx.beginPath(); ctx.moveTo(...S(G(c, L / 2, W), 1.6)); ctx.lineTo(...S(G(c, -L / 2, W), 1.6)); ctx.lineTo(...S(G(c, -L / 2, W), 1.9)); ctx.lineTo(...S(G(c, L / 2, W), 1.9)); ctx.fill();
    if (rc.front) { const d = S(G(c, L / 2 - 1.0, 0.5), 3.0); ctx.fillStyle = '#e8c3a0'; ctx.fillRect(d[0] - 0.14, d[1] - 0.3, 0.28, 0.28); }
  }
}

// the hot-metal ladle's mouth: a bright pour under a drifting dark crust, and the air shimmering above it
function moltenTop(ctx, c, night) {
  const now = performance.now() / 1000, p = S(G(c, 0, 0), 3.4), sd = (c.x * 7 + c.y * 3) | 0;
  const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 1.9);
  g.addColorStop(0, '#fff2a8'); g.addColorStop(0.45, '#ffb43a'); g.addColorStop(1, '#e0521c');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.9, 1.55, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(70,40,30,.75)'; // crust floes drifting round
  for (let i = 0; i < 4; i++) { const a = now * (0.12 + 0.1 * hrand(sd + i * 5)) + hrand(sd + i * 9) * 6.28, r = 0.5 + 0.9 * hrand(sd + i), w = 0.25 + 0.4 * hrand(sd + i * 3); ctx.beginPath(); ctx.ellipse(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * 0.75, w, w * 0.6, a * 2, 0, 7); ctx.fill(); }
  ctx.strokeStyle = night ? 'rgba(255,190,120,.35)' : 'rgba(255,255,255,.28)'; ctx.lineWidth = 0.14; // heat haze
  for (let i = 0; i < 4; i++) {
    const u = (now * 0.7 + i * 0.25) % 1, x0 = p[0] + (i - 1.5) * 0.8, y0 = p[1] - 0.6 - u * 5;
    ctx.globalAlpha = Math.sin(u * Math.PI); ctx.beginPath();
    for (let k = 0; k <= 6; k++) { const y = y0 - k * 0.4, x = x0 + Math.sin(now * 6 + k * 1.3 + i * 2) * 0.22; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
// a guard at the lift gate / in the booth door: grey-black uniform, cap, a hi-vis vest at night
export function drawGuard(ctx, x, y, now, night) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 1.6); ctx.translate(-x, -y);
  const sw = Math.sin(now * 0.7) * 0.05;
  ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.beginPath(); ctx.ellipse(x + 0.3, y, 0.45, 0.18, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1a1d22'; ctx.fillRect(x - 0.17, y - 0.75 * K, 0.14, 0.75 * K); ctx.fillRect(x + 0.03, y - 0.75 * K, 0.14, 0.75 * K);
  ctx.fillStyle = '#2f3540'; ctx.fillRect(x - 0.26 + sw, y - 1.45 * K, 0.52, 0.75 * K);
  if (night) { ctx.fillStyle = '#d9e83a'; ctx.fillRect(x - 0.24 + sw, y - 1.3 * K, 0.48, 0.3); }
  ctx.fillStyle = '#e8c3a0'; ctx.fillRect(x - 0.14 + sw, y - 1.72 * K, 0.28, 0.24);
  ctx.fillStyle = '#20252c'; ctx.fillRect(x - 0.18 + sw, y - 1.82 * K, 0.36, 0.12);
  ctx.restore();
}
