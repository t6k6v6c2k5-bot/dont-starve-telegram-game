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
  { name: 'Доменна піч №9', ...at(47.8424812, 33.4078145), R: 10.5, H: 66, top: 104, stoves: { dx: -44, dy: -30, step: [15, -6] }, conv: { dx: -95, dy: 200 }, dust: { dx: 34, dy: -18 } },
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
  // the cast house round the foot, the conveyor gallery on its trestles in front
  box(ctx, x - 34, y + R - 2, x + 30, y + R + 22, 0, 20, '#6e655e', snow ? '#e6ebf0' : '#7d746d');
  const g0 = [sx + 10, sy - 14, 16], g1 = [x - 2, y + 2, H + 2], L = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]);
  for (let k = 1; k < 7; k++) { const t = k / 7, px = g0[0] + (g1[0] - g0[0]) * t, py = g0[1] + (g1[1] - g0[1]) * t, pz = g0[2] + (g1[2] - g0[2]) * t; if (py > y + R + 22 || py < y - R) line(ctx, px, py, 0, px, py, pz, 0.8, '#3c3838'); }
  ctx.strokeStyle = '#8a8178'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(g0[0], g0[1] - g0[2] * K); ctx.lineTo(g1[0], g1[1] - g1[2] * K); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,35,35,.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(g0[0], g0[1] - g0[2] * K + 1.3); ctx.lineTo(g1[0], g1[1] - g1[2] * K + 1.3); ctx.stroke();
  if (L < 1) return;
  // night: the cast house windows and the tapping glow (the iron runs for a while every half hour or so)
  if (night > 0.2) {
    const tap = 0.5 + 0.5 * Math.sin(time / 300 + P.x), a = night * (0.35 + 0.65 * Math.max(0, tap)) * (0.85 + 0.15 * Math.sin(time * 7));
    const g = ctx.createRadialGradient(x - 4, y + R + 10, 1, x - 4, y + R + 10, 46);
    g.addColorStop(0, `rgba(255,190,90,${a})`); g.addColorStop(0.4, `rgba(255,120,40,${a * 0.5})`); g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 50, y + R - 36, 92, 92);
    ctx.fillStyle = `rgba(255,200,120,${0.75 * night})`; for (let i = 0; i < 9; i++) ctx.fillRect(x - 31 + i * 6.6, y + R + 22 - 12 * K, 3.2, 3 * K);
    ctx.fillStyle = `rgba(255,70,50,${night})`; ctx.fillRect(x - 0.6, y - 2 - (top + 1) * K, 1.2, 1.2); // the aviation light
  }
}

// items for the frame's y-sorted list (app.js draws { fn }), and the steam sources
export function plantItems(v, items, smoke, s, night, time, snow) {
  for (const P of PLANTS) {
    if (P.x1 < v.x0 || P.x0 > v.x1 || P.y1 < v.y0 || P.y0 - 110 > v.y1) continue;
    items.push({ y: P.y + P.R + 22, fn: ctx => drawPlant(ctx, P, s, night, time, snow) });
    if (smoke) { smoke.push([P.x, P.y - 2, P.top, true]); smoke.push([P.x - 4, P.y + P.R + 10, 22, true]); }
  }
}
