// ArcelorMittal Kryvyi Rih: the blast furnaces, modelled by hand where OpenStreetMap has nothing to extrude.
// Real places (wikimapia, checked against the satellite picture): ДП-9 (5034 m³, the world's biggest when lit in 1974,
// about 100 m with its top structure) and ДП-8. Each is a furnace shell in its frame, the top with the uptakes and
// downcomers, four Cowper stoves in a row, a dust catcher, the cast house round its foot and the long inclined
// conveyor gallery up from the stock house. At night the cast house glows when they tap the iron, steam rises.
// World units are metres; screen y = y - z * K (the oblique projection of kr/draw.js).
import { K } from './draw.js';

const LON0 = 33.2, LAT0 = 48.12, KX = 74588.6334365998, KY = 110574; // build/map/meta.json
const at = (lat, lon) => ({ x: (lon - LON0) * KX, y: (LAT0 - lat) * KY });
// one complex: the furnace, where its stoves stand, which way the conveyor climbs to it (from the stock house)
export const PLANTS = [
  { name: 'Доменна піч №9', ...at(47.8424812, 33.4078145), R: 10.5, H: 66, top: 104, stoves: { dx: -44, dy: -30, step: [15, -6] }, conv: { dx: -95, dy: 200 }, dust: { dx: 34, dy: -18 }, stack: [-70, 30, 120] },
  { name: 'Доменна піч №8', ...at(47.8807294, 33.4003157), R: 8.5, H: 56, top: 86, stoves: { dx: 30, dy: -34, step: [13, 6] }, conv: { dx: -120, dy: 70 }, dust: { dx: -30, dy: -16 } },
];
for (const P of PLANTS) { // the footprint, for culling: everything is within ~250 m of the furnace
  P.x0 = P.x - 160; P.x1 = P.x + 160; P.y0 = P.y - 120; P.y1 = P.y + 230;
}

const RUST = ['#8d5a3f', '#6d4331', '#4b2f25'], STEEL = ['#8f9499', '#6b7076', '#4a4e54'], DARK = '#2c2a2c';
function grad(ctx, x, r, c) { const g = ctx.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0, c[0]); g.addColorStop(0.5, c[1]); g.addColorStop(1, c[2]); return g; }
function cyl(ctx, x, y, r0, r1, z0, z1, col, cap) { // a (slightly tapered) upright drum
  ctx.fillStyle = grad(ctx, x, Math.max(r0, r1), col);
  ctx.beginPath(); ctx.moveTo(x - r1, y - z1 * K); ctx.lineTo(x - r0, y - z0 * K); ctx.ellipse(x, y - z0 * K, r0, r0, 0, Math.PI, 0, true); ctx.lineTo(x + r1, y - z1 * K); ctx.closePath(); ctx.fill();
  if (cap) { ctx.fillStyle = cap; ctx.beginPath(); ctx.ellipse(x, y - z1 * K, r1, r1, 0, 0, 7); ctx.fill(); }
}
function dome(ctx, x, y, r, z, col, snow) { // the round top of a Cowper stove
  ctx.fillStyle = grad(ctx, x, r, col); ctx.beginPath(); ctx.ellipse(x, y - z * K, r, r * 1.1, 0, Math.PI, 0); ctx.ellipse(x, y - z * K, r, r, 0, 0, Math.PI); ctx.fill();
  if (snow) { ctx.fillStyle = 'rgba(240,245,250,.85)'; ctx.beginPath(); ctx.ellipse(x - r * 0.1, y - z * K - r * 0.45, r * 0.75, r * 0.4, 0, 0, 7); ctx.fill(); }
}
function box(ctx, x0, y0, x1, y1, z0, z1, front, top) { // a block: its south face and its roof
  ctx.fillStyle = front; ctx.fillRect(x0, y1 - z1 * K, x1 - x0, (z1 - z0) * K);
  ctx.fillStyle = top; ctx.fillRect(x0, y0 - z1 * K, x1 - x0, y1 - y0);
}
function line(ctx, ax, ay, az, bx, by, bz, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax, ay - az * K); ctx.lineTo(bx, by - bz * K); ctx.stroke(); }
function lattice(ctx, x0, x1, y, z0, z1, col, s) { // a steel trestle face: two posts and the X bracing
  const w = Math.max(0.25, 0.9 / s * 2), n = Math.max(2, Math.round((z1 - z0) / (x1 - x0) * 1.2));
  line(ctx, x0, y, z0, x0, y, z1, w * 1.6, col); line(ctx, x1, y, z0, x1, y, z1, w * 1.6, col);
  for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n; line(ctx, x0, y, a, x1, y, b, w, col); line(ctx, x1, y, a, x0, y, b, w, col); line(ctx, x0, y, b, x1, y, b, w, col); }
}

// the parts, back to front: what stands north of the furnace first
function drawPlant(ctx, P, s, night, time, snow) {
  const { x, y, R, H, top } = P, st = P.stoves, cv = P.conv, du = P.dust;
  // the stock house and the conveyor gallery climbing to the furnace top
  const sx = x + cv.dx, sy = y + cv.dy;
  box(ctx, sx - 40, sy - 14, sx + 40, sy + 14, 0, 16, '#9a8f84', snow ? '#e9eef3' : '#8b8580');
  // Cowper stoves: a row of tall domed drums, each with its hot-blast main to the furnace
  for (let i = 0; i < 4; i++) {
    const cx = x + st.dx + st.step[0] * i, cy = y + st.dy + st.step[1] * i;
    line(ctx, cx, cy, 14, x, y, 14, 2.2, '#5d5853');
  }
  const stoves = [0, 1, 2, 3].map(i => [x + st.dx + st.step[0] * i, y + st.dy + st.step[1] * i]).sort((a, b) => a[1] - b[1]);
  for (const [cx, cy] of stoves) { cyl(ctx, cx, cy, 5.6, 5.6, 0, 46, STEEL); dome(ctx, cx, cy, 5.6, 46, STEEL, snow); if (s >= 2) for (let k = 1; k < 5; k++) { ctx.fillStyle = 'rgba(60,40,30,.35)'; ctx.fillRect(cx - 5.6, cy - (k * 9.5) * K, 11.2, 0.5); } }
  // the dust catcher on its legs, the downcomer from the top
  const dx = x + du.dx, dy = y + du.dy;
  for (const [ox, oy] of [[-3.5, -2], [3.5, -2], [-3.5, 2], [3.5, 2]]) line(ctx, dx + ox, dy + oy, 0, dx + ox * 0.6, dy + oy * 0.6, 14, 0.6, DARK);
  cyl(ctx, dx, dy, 2, 6, 10, 18, RUST); cyl(ctx, dx, dy, 6, 6, 18, 34, RUST, '#5b3a2c');
  // the furnace frame (four legs with bracing), then the shell inside it
  const f = R + 4;
  lattice(ctx, x - f, x + f, y - f, 0, H, '#3a3536', s);
  cyl(ctx, x, y, R * 1.05, R, 0, 14, ['#5d4a42', '#47372f', '#2f2420']); // the hearth, black with the tuyeres
  cyl(ctx, x, y, R, R * 1.12, 14, 24, RUST); // the bosh widens
  cyl(ctx, x, y, R * 1.12, R * 0.72, 24, H - 6, RUST, null); // the stack narrows to the top
  cyl(ctx, x, y, R * 0.72, R * 0.55, H - 6, H, RUST, '#4a3a33');
  if (s >= 1.5) for (let z = 18; z < H - 6; z += 5) { ctx.fillStyle = 'rgba(40,25,20,.4)'; const r = R * (1.12 - 0.4 * (z - 24) / (H - 30)); ctx.fillRect(x - r, y - z * K, r * 2, 0.45); } // cooling rings
  // the tuyere ring (the bustle main) round the bosh
  ctx.strokeStyle = '#6a625d'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(x, y - 17 * K, R + 3, R + 3, 0, 0, 7); ctx.stroke();
  // the top: a platform, the charging gear house, the uptakes and the bleeders
  box(ctx, x - R, y - R, x + R, y + R, H, H + 3, '#57514d', snow ? '#e3e8ee' : '#6d6762');
  box(ctx, x - 4, y - 4, x + 5, y + 3, H + 3, H + 12, '#7b726b', snow ? '#eef2f6' : '#8a817a');
  lattice(ctx, x - 6, x + 6, y + 1, H + 3, top, '#433d3c', s);
  for (const ox of [-4.5, -1.5, 1.5, 4.5]) { line(ctx, x + ox, y - 2, H, x + ox * 0.5, y - 2, top - 8, 1.6, '#6f5d52'); }
  line(ctx, x, y - 2, top - 8, dx, dy, 34, 2.4, '#6f5d52'); // the downcomer to the dust catcher
  for (const ox of [-2.5, 2.5]) line(ctx, x + ox, y - 2, top - 8, x + ox, y - 2, top, 0.9, '#57504c'); // bleeder stacks
  if (P.stack) { // the red-and-white chimney beside it (photo)
    const cx = x + P.stack[0], cy = y + P.stack[1], hh = P.stack[2];
    for (let k = 0; k < 8; k++) cyl(ctx, cx, cy, 3.2 - k * 0.15, 3.2 - (k + 1) * 0.15, k * hh / 8, (k + 1) * hh / 8, k % 2 ? ['#f2f2f0', '#d9d9d6', '#a9a9a6'] : ['#d4473c', '#b8342b', '#80231c'], k === 7 ? '#2a2626' : null);
    if (night > 0.2) { ctx.fillStyle = `rgba(255,60,40,${night})`; for (const z of [hh * 0.5, hh]) ctx.fillRect(cx - 0.7, cy - z * K - 0.7, 1.4, 1.4); }
  }
  // the cast house round the foot, the conveyor gallery on its trestles in front
  box(ctx, x - 34, y + R - 2, x + 30, y + R + 22, 0, 20, '#6e655e', snow ? '#e6ebf0' : '#7d746d');
  const g0 = [sx + 10, sy - 14, 16], g1 = [x - 2, y + 2, H + 2], L = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]);
  for (let k = 1; k < 7; k++) { const t = k / 7, px = g0[0] + (g1[0] - g0[0]) * t, py = g0[1] + (g1[1] - g0[1]) * t, pz = g0[2] + (g1[2] - g0[2]) * t; if (py > y + R + 22 || py < y - R) line(ctx, px, py, 0, px, py, pz, 0.8, '#3c3838'); }
  ctx.strokeStyle = '#8a8178'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(g0[0], g0[1] - g0[2] * K); ctx.lineTo(g1[0], g1[1] - g1[2] * K); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,35,35,.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(g0[0], g0[1] - g0[2] * K + 1.3); ctx.lineTo(g1[0], g1[1] - g1[2] * K + 1.3); ctx.stroke();
  if (L < 1) return;
}

// the night lights, drawn on the light layer (app.js, additive) so the dark of the night does not swallow them
function plantLights(ctx, P, night, time) {
  const { x, y, R, H, top } = P, st = P.stoves, f = R + 4;
  const stoves = [0, 1, 2, 3].map(i => [x + st.dx + st.step[0] * i, y + st.dy + st.step[1] * i]);
  // night: the cast house windows and the tapping glow (the iron runs for a while every half hour or so)
  {
    const tap = 0.5 + 0.5 * Math.sin(time / 300 + P.x), a = night * (0.35 + 0.65 * Math.max(0, tap)) * (0.85 + 0.15 * Math.sin(time * 7));
    const g = ctx.createRadialGradient(x - 4, y + R + 10, 1, x - 4, y + R + 10, 46);
    g.addColorStop(0, `rgba(255,190,90,${a})`); g.addColorStop(0.4, `rgba(255,120,40,${a * 0.5})`); g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 50, y + R - 36, 92, 92);
    ctx.fillStyle = `rgba(255,200,120,${0.75 * night})`; for (let i = 0; i < 9; i++) ctx.fillRect(x - 31 + i * 6.6, y + R + 22 - 12 * K, 3.2, 3 * K);
    ctx.fillStyle = `rgba(255,70,50,${night})`; ctx.fillRect(x - 0.6, y - 2 - (top + 1) * K, 1.2, 1.2); // the aviation light
    // the furnace is lit all over at night (photo): rows of orange lamps along every platform, a warm haze round it
    const hz = ctx.createRadialGradient(x, y - H * 0.55 * K, 4, x, y - H * 0.55 * K, H * 0.8);
    hz.addColorStop(0, `rgba(255,170,90,${0.28 * night})`); hz.addColorStop(1, 'rgba(255,150,80,0)'); ctx.fillStyle = hz; ctx.fillRect(x - H, y - H * 1.4 * K - 20, H * 2, H * 1.6);
    for (let z = 18; z < top - 4; z += 6.5) {
      const w = z < H ? f + 3 : 7;
      for (let px = x - w; px <= x + w; px += 2.2) { const h = Math.sin(px * 3.7 + z * 1.3) * 0.5 + 0.5; if (h < 0.25) continue;
        ctx.fillStyle = h > 0.9 ? `rgba(235,245,255,${night})` : `rgba(255,${160 + (h * 60 | 0)},80,${night})`; ctx.fillRect(px - 0.45, y + (z < H ? f : 3) - z * K, 0.9, 0.9); }
    }
    for (const [cx, cy] of stoves) for (let z = 8; z < 46; z += 9) { ctx.fillStyle = `rgba(255,190,100,${0.85 * night})`; ctx.fillRect(cx - 5.2, cy + 5 - z * K, 0.8, 0.8); ctx.fillRect(cx + 4.4, cy + 5 - z * K, 0.8, 0.8); }
    for (const [cx, cy] of stoves) { ctx.fillStyle = `rgba(255,70,50,${night})`; ctx.fillRect(cx - 0.5, cy - 47 * K - 6, 1, 1); }
  }
}

// the ТЕЦ cooling towers at the 3rd Uchastok (satellite ~60 m across; UNIAN and Wikimedia photos from the railway and
// просп. Металургів): dark grey towers clad in panels, a gently tapering cone flaring at the foot, a lighter band at the
// top; the other one stripped to its bare steel lattice, as tall, the sky seen through it
export const TOWERS = [{ x: 14263, y: 26378, R: 29, H: 66, shell: true }, { x: 14338, y: 26345, R: 28, H: 62, shell: false }];
const rOf = (T, z) => { const u = z / T.H; return T.R * (1 - 0.36 * u + 0.12 * u * u - 0.1 * Math.max(0, 0.12 - u) / 0.12 * 0); };
function drawTower(ctx, T, night, snow) {
  const { x, y, R, H } = T, N = night > 0.5;
  ctx.fillStyle = 'rgba(40,50,70,.18)'; ctx.beginPath(); ctx.ellipse(x + 20, y - 8, R * 1.05, R * 0.9, 0, 0, 7); ctx.fill(); // its shadow
  if (!T.shell) { // the bare lattice: rings, the criss-cross members, the back half fainter than the front
    ctx.strokeStyle = '#7d7870'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, y, R, R, 0, 0, 7); ctx.stroke(); // the footing
    const ring = z => rOf(T, z), n = 36, dz = H / 9;
    for (const front of [false, true]) {
      ctx.strokeStyle = front ? (N ? '#7c8290' : '#d6d9dc') : (N ? '#4c5260' : '#9ea3a8'); ctx.lineWidth = front ? 0.55 : 0.4; ctx.beginPath();
      for (let k = 0; k <= 9; k++) { const z = k * dz, r = ring(z); ctx.moveTo(x + r, y - z * K); ctx.ellipse(x, y - z * K, r, r, 0, 0, Math.PI, !front ? true : false); if (!front) { ctx.moveTo(x + r, y - z * K); } }
      for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) {
        const a0 = i / n * 6.283, a1 = (i + 1) / n * 6.283, sa = Math.sin((a0 + a1) / 2); if ((sa > 0) !== front) continue;
        const z0 = k * dz, z1 = z0 + dz, r0 = ring(z0), r1 = ring(z1);
        ctx.moveTo(x + Math.cos(a0) * r0, y + Math.sin(a0) * r0 - z0 * K); ctx.lineTo(x + Math.cos(a1) * r1, y + Math.sin(a1) * r1 - z1 * K);
        ctx.moveTo(x + Math.cos(a1) * r0, y + Math.sin(a1) * r0 - z0 * K); ctx.lineTo(x + Math.cos(a0) * r1, y + Math.sin(a0) * r1 - z1 * K);
      }
      ctx.stroke();
    }
    return;
  }
  const g = ctx.createLinearGradient(x - R, 0, x + R, 0);
  g.addColorStop(0, N ? '#4a505c' : '#7d8186'); g.addColorStop(0.4, N ? '#3c414c' : '#64686d'); g.addColorStop(1, N ? '#262a32' : '#3d4044');
  ctx.fillStyle = g;
  for (let z = 4; z <= H; z += 1.2) { const r = rOf(T, z); ctx.beginPath(); ctx.ellipse(x, y - z * K, r, r, 0, 0, 7); ctx.fill(); }
  // the cladding: vertical seams round the front, horizontal ones every few metres
  ctx.strokeStyle = N ? 'rgba(10,12,16,.45)' : 'rgba(30,32,36,.45)'; ctx.lineWidth = 0.25; ctx.beginPath();
  for (let i = 1; i < 40; i++) { const a = i / 40 * Math.PI; for (let z = 4; z < H; z += 4) { const r0 = rOf(T, z), r1 = rOf(T, z + 4); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 - z * K); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 - (z + 4) * K); } }
  for (let z = 8; z < H - 6; z += 4.5) { const r = rOf(T, z); ctx.moveTo(x + r, y - z * K); ctx.ellipse(x, y - z * K, r, r, 0, 0, Math.PI); }
  ctx.stroke();
  ctx.fillStyle = N ? 'rgba(90,96,108,.6)' : 'rgba(150,154,158,.55)'; for (let z = H - 5; z < H; z += 1) { const r = rOf(T, z); ctx.beginPath(); ctx.ellipse(x, y - z * K, r, r, 0, 0.1, Math.PI - 0.1); ctx.lineTo(x - r + 0.5, y - z * K); ctx.fill(); } // the lighter band at the top
  // the air inlet at the foot between the raking legs
  ctx.fillStyle = N ? '#14161b' : '#2a2c30'; ctx.beginPath(); ctx.ellipse(x, y, R + 0.6, R + 0.6, 0, 0, Math.PI); ctx.lineTo(x - R, y - 4 * K); ctx.ellipse(x, y - 4 * K, rOf(T, 4), rOf(T, 4), 0, Math.PI, 0, true); ctx.fill();
  ctx.strokeStyle = N ? '#3a3e48' : '#6d7075'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI, b = (i + 0.5) / 24 * Math.PI; ctx.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); ctx.lineTo(x + Math.cos(b) * rOf(T, 4), y + Math.sin(b) * rOf(T, 4) - 4 * K); } ctx.stroke();
  const rt = rOf(T, H), zt = y - H * K;
  ctx.fillStyle = N ? '#3a3f4a' : '#8d9195'; ctx.beginPath(); ctx.ellipse(x, zt, rt, rt, 0, 0, 7); ctx.fill(); // the rim
  ctx.fillStyle = '#16181c'; ctx.beginPath(); ctx.ellipse(x, zt, rt - 0.9, rt - 0.9, 0, 0, 7); ctx.fill(); // the dark mouth
  if (snow) { ctx.strokeStyle = 'rgba(240,245,250,.85)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(x, zt, rt - 0.3, rt - 0.3, 0, 3.4, 6.0); ctx.stroke(); }
  if (night > 0.3) { ctx.fillStyle = `rgba(255,60,40,${night})`; for (const a of [0.5, 2.6]) ctx.fillRect(x + Math.cos(a) * rt - 0.6, zt + Math.sin(a) * rt - 0.6, 1.2, 1.2); }
}
// items for the frame's y-sorted list (app.js draws { fn }), and the steam sources
export function plantItems(v, items, smoke, s, night, time, snow) {
  for (const T of TOWERS) if (!(T.x + T.R < v.x0 || T.x - T.R > v.x1 || T.y + T.R < v.y0 || T.y - T.R - T.H * K > v.y1)) { if (T.shell && smoke) smoke.push([T.x, T.y, T.H, true]); items.push({ y: T.y + T.R * 0.5, fn: ctx => drawTower(ctx, T, night, snow), occ: T.shell ? c => { c.fillStyle = '#000'; for (let z = 0; z <= T.H; z += 3) { const r = rOf(T, z); c.beginPath(); c.ellipse(T.x, T.y - z * K, r, r, 0, 0, 7); c.fill(); } } : null }); }
  for (const P of PLANTS) {
    if (P.x1 < v.x0 || P.x0 > v.x1 || P.y1 < v.y0 || P.y0 - 110 > v.y1) continue;
    items.push({ y: P.y + P.R + 22, fn: ctx => drawPlant(ctx, P, s, night, time, snow), lit: night > 0.2 ? c => plantLights(c, P, night, time) : null });
    if (smoke) { smoke.push([P.x, P.y - 2, P.top, true]); smoke.push([P.x - 4, P.y + P.R + 10, 22, true]); }
  }
}
