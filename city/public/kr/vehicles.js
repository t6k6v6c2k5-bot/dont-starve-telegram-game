// Vehicles as small polygonal models in the oblique projection (z up = -y * K): any heading, real proportions.
// Body box, tapered glass house, wheels, lights, plates; marshrutka, bus, truck, trolleybus with its two poles,
// tram, and the Patrol Police (white with the blue band and the light bar).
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
function lamps(ctx, c, len, w, zf, night, braking) {
  const fr = (c.dy > -0.2), bk = (c.dy < 0.2); // front lamps face down-screen when heading south, etc.
  for (const b of [-w * 0.7, w * 0.7]) {
    const f = S(G(c, len / 2 + 0.02, b), zf), r = S(G(c, -len / 2 - 0.02, b), zf);
    if (fr || night) { ctx.fillStyle = night ? '#fff6d8' : '#e9eef0'; ctx.fillRect(f[0] - 0.13, f[1] - 0.09, 0.26, 0.18); }
    if (bk || night) { ctx.fillStyle = braking || night ? '#ff2a1a' : '#a3201b'; ctx.fillRect(r[0] - 0.13, r[1] - 0.09, 0.26, 0.18); }
  }
}

const SEDAN = { len: 4.4, w: 0.88, z0: 0.28, zb: 0.92, zr: 1.45 };
export function drawVehicle(ctx, c, night, now = performance.now() / 1000) {
  const t = c.type;
  if (t === 'trolley') return trolleybus(ctx, c, night);
  if (t === 'bus') return marshrutka(ctx, c, night);
  if (t === 'truck') return truck(ctx, c, night);
  const police = t === 'police', hatch = police || (c.seed & 3) === 1, small = (c.seed & 7) === 5; // a Prius, a hatchback, a Lanos-sized car
  const L = small ? 3.9 : SEDAN.len, W = small ? 0.8 : SEDAN.w, col = police ? '#f4f6f8' : (c.col || '#8a9aa8');
  shadowOf(ctx, c, L, W + 0.1);
  wheels(ctx, c, L, W);
  // lower body, bonnet and boot
  block(ctx, c, L / 2, -L / 2, W, L / 2 - 0.15, -L / 2 + 0.1, W, SEDAN.z0, SEDAN.zb, col, shade(col, 1.08));
  if (police) { // the blue band with ПОЛІЦІЯ along the sides
    block(ctx, c, L / 2 - 0.05, -L / 2 + 0.05, W + 0.01, L / 2 - 0.08, -L / 2 + 0.08, W + 0.01, 0.5, 0.72, '#1d4fa3', null);
  }
  // glass house: tapered, set back; a hatch slopes to the very back
  const f0 = hatch ? 0.75 : 0.65, r0 = hatch ? -L / 2 + 0.25 : -1.15, f1 = hatch ? -0.05 : 0.1, r1 = hatch ? -L / 2 + 0.55 : -0.85;
  block(ctx, c, f0, r0, W * 0.94, f1, r1, W * 0.78, SEDAN.zb, SEDAN.zr, f => f.kind === 'side' ? shade(col, f.lit * 0.95) : '#3a4f63', c.snowy ? '#f4f7fa' : shade(col, 1.05), { glass: 2 });
  lamps(ctx, c, L, W, 0.7, night, c.v !== undefined && c.v < 2 && c.sp > 0);
  if (police) lightBar(ctx, c, f1, r1, SEDAN.zr, now);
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
function marshrutka(ctx, c, night) { // Bogdan / Sprinter-type marshrutka, yellow and white
  const L = 7.2, W = 1.15, col = '#f2c230';
  shadowOf(ctx, c, L, W + 0.1); wheels(ctx, c, L, W, 0.42);
  block(ctx, c, L / 2, -L / 2, W, L / 2 - 0.2, -L / 2, W, 0.35, 1.25, col, null);
  block(ctx, c, L / 2 - 0.2, -L / 2, W, L / 2 - 0.9, -L / 2, W * 0.97, 1.25, 2.75, f => f.kind === 'side' ? shade('#f4f4ef', f.lit) : '#2f3d4b', '#eef2f5', { glass: 4 });
  lamps(ctx, c, L, W, 0.8, night, c.v !== undefined && c.v < 2);
}
function truck(ctx, c, night) {
  const L = 7.6, W = 1.2;
  shadowOf(ctx, c, L, W + 0.1); wheels(ctx, c, L, W, 0.45);
  block(ctx, c, -0.6, -L / 2, W, -0.6, -L / 2, W, 0.6, 3.0, '#c9cdd1', '#eef2f5');           // box body
  block(ctx, c, L / 2, 1.2, W, L / 2 - 0.3, 1.3, W * 0.95, 0.5, 2.5, f => f.kind === 'side' ? shade('#3a6ea5', f.lit) : '#30404f', '#eef2f5', { glass: 1 });
  lamps(ctx, c, L, W, 0.8, night, false);
}
// trolleybus: 12 m body, two current-collector poles up to the pair of contact wires at 5.8 m
function trolleybus(ctx, c, night) {
  const L = 12, W = 1.25, col = '#f1f1ec';
  shadowOf(ctx, c, L, W + 0.1); wheels(ctx, c, L, W, 0.5);
  block(ctx, c, L / 2, -L / 2, W, L / 2, -L / 2, W, 0.35, 1.1, '#2f6db5', null);   // blue skirt
  block(ctx, c, L / 2, -L / 2, W, L / 2 - 0.15, -L / 2 + 0.1, W, 1.1, 2.95, f => f.kind === 'side' ? shade(col, f.lit) : '#2c3946', '#e8edf2', { glass: 6 });
  block(ctx, c, 1.5, -2.5, W * 0.7, 1.4, -2.4, W * 0.6, 2.95, 3.35, '#9aa3ab', '#eef2f5'); // roof equipment
  // poles: hinged at the back of the roof, sprung up and forward to the wires above the lane
  ctx.strokeStyle = '#22272c'; ctx.lineWidth = 0.09;
  for (const b of [-0.3, 0.3]) {
    const base = S(G(c, -2.6, b * 0.6), 3.35), tip = S(G(c, 2.4, b), 5.8);
    ctx.beginPath(); ctx.moveTo(...base); ctx.lineTo(...tip); ctx.stroke();
  }
  lamps(ctx, c, L, W, 0.9, night, c.v !== undefined && c.v < 2);
}
export function drawTramModel(ctx, t) { // a Tatra-type tram, 15 m, with its pantograph to the single wire
  const c = { x: t.x, y: t.y, dx: t.dx, dy: t.dy }, L = 15, W = 1.25, col = t.col ? '#d8b23a' : '#c4372f';
  shadowOf(ctx, c, L, W + 0.1);
  block(ctx, c, L / 2, -L / 2, W, L / 2, -L / 2, W, 0.35, 1.5, col, null);
  block(ctx, c, L / 2, -L / 2, W, L / 2 - 0.3, -L / 2 + 0.3, W * 0.95, 1.5, 3.1, f => f.kind === 'side' ? shade('#efe6cf', f.lit) : '#33404e', '#dfe5ea', { glass: 6 });
  ctx.strokeStyle = '#22272c'; ctx.lineWidth = 0.1;
  const a = S(G(c, 0.5, 0), 3.1), b = S(G(c, 1.3, 0), 4.6), d = S(G(c, -0.3, 0), 4.6), e = S(G(c, 0.5, 0), 5.8);
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...e); ctx.lineTo(...d); ctx.lineTo(...a); ctx.stroke();
  // the driver in the front cab window (a woman in a red-orange vest, as most Kryvyi Rih tram drivers), passengers inside
  const dr = S(G(c, L / 2 - 1.0, 0), 2.2); ctx.fillStyle = '#e8c3a0'; ctx.fillRect(dr[0] - 0.16, dr[1] - 0.32, 0.32, 0.3); ctx.fillStyle = '#e0602a'; ctx.fillRect(dr[0] - 0.24, dr[1] - 0.03, 0.48, 0.35);
  ctx.fillStyle = 'rgba(40,40,46,.55)';
  for (let k = 0; k < 5; k++) if (((t.seed || 7) >> k) & 1) { const pp = S(G(c, L / 2 - 3 - k * 2.3, (k % 2 ? 0.6 : -0.6)), 2.4); ctx.fillRect(pp[0] - 0.15, pp[1] - 0.25, 0.3, 0.3); }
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
// yellow frame and cab on the left upper deck, the dump body with a canopy over the cab, red ore heaped when loaded
export function drawBelaz(ctx, t) {
  const c = { x: t.x, y: t.y, dx: t.dx, dy: t.dy }, L = 11.5, W = 3.2;
  shadowOf(ctx, c, L, W + 0.2);
  ctx.fillStyle = '#111316'; // six huge tyres, 3.2 m
  for (const a of [3.6, -2.6, -4.3]) for (const b of [-W + 0.5, W - 0.5]) { const p = S(G(c, a, b), 1.6); ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.55, 1.35, 0, 0, 7); ctx.fill(); }
  block(ctx, c, L / 2, -L / 2, W - 0.4, L / 2, -L / 2, W - 0.4, 1.0, 2.6, '#3a3d40', null);                 // chassis
  block(ctx, c, L / 2, L / 2 - 2.2, W, L / 2 - 0.2, L / 2 - 2.2, W, 2.6, 3.6, '#f0b400', '#f6c21a');          // front deck with the radiator
  block(ctx, c, L / 2 - 0.4, L / 2 - 2.0, -0.2, L / 2 - 0.5, L / 2 - 2.0, -0.2, 3.6, 5.4, f => f.kind === 'side' ? shade('#f0b400', f.lit) : '#2b3a46', '#f6c21a', { glass: 1, glassCol: '#22303b' }); // cab on the left
  // the dump body: sloping floor, sides, the canopy reaching over the cab
  block(ctx, c, L / 2 - 0.2, -L / 2 - 0.4, W + 0.1, L / 2 + 0.3, -L / 2 - 0.6, W + 0.2, 2.9, 5.9, f => shade(t.col || '#c8a018', f.lit * (f.kind === 'end' ? 0.85 : 1)), null);
  if (t.loaded) { // a heap of red iron ore with snow on it
    ctx.fillStyle = '#7a3b26'; ctx.beginPath();
    for (const [a, b, z] of [[L / 2 - 1, -W, 5.9], [L / 2 - 1, W, 5.9], [-L / 2 + 0.3, W, 5.9], [-L / 2 + 0.3, -W, 5.9]]) ctx.lineTo(...S(G(c, a, b), z));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9b4a2f'; const p = S(G(c, -0.5, 0), 7.0); ctx.beginPath(); ctx.ellipse(p[0], p[1] + 0.6, 3.4, 1.8, Math.atan2(c.dy, c.dx), 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(240,244,248,.5)'; ctx.beginPath(); ctx.ellipse(p[0] - 0.4, p[1] + 0.2, 1.6, 0.8, Math.atan2(c.dy, c.dx), 0, 7); ctx.fill();
  } else { ctx.fillStyle = '#4a2a20'; ctx.beginPath(); for (const [a, b] of [[L / 2 - 1, -W + 0.3], [L / 2 - 1, W - 0.3], [-L / 2, W - 0.3], [-L / 2, -W + 0.3]]) ctx.lineTo(...S(G(c, a, b), 5.6)); ctx.closePath(); ctx.fill(); }
  const hl = S(G(c, L / 2 + 0.05, -1.6), 3.3), hr = S(G(c, L / 2 + 0.05, 1.6), 3.3); ctx.fillStyle = '#fff4cc'; ctx.fillRect(hl[0] - 0.25, hl[1] - 0.18, 0.5, 0.36); ctx.fillRect(hr[0] - 0.25, hr[1] - 0.18, 0.5, 0.36);
  const bc = S(G(c, L / 2 - 1.2, -0.2), 5.55); ctx.fillStyle = '#ff9a1a'; ctx.fillRect(bc[0] - 0.15, bc[1] - 0.2, 0.3, 0.2); // amber beacon on the cab roof
}

// ---------------------------------------------------------------- railway: TEM2 shunter, ore hoppers (думпкар), EPL9 commuter car
export function drawRailCar(ctx, rc, night) {
  const c = { x: rc.x, y: rc.y, dx: rc.dx, dy: rc.dy }, L = rc.len, W = 1.55;
  shadowOf(ctx, c, L, W);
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
