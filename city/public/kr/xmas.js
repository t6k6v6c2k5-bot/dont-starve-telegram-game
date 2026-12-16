// The city's main New Year tree: in Park Heroes on Metalurhiv Avenue, in the middle of the round square north-west
// of the flower clock (1kr.ua, Nov 2025; the square as players know it).
// A 22 m spruce with snow on its tiers, a garland of bulbs in spirals, a star on top and a low fence round it;
// at night the bulbs twinkle and the tree throws a warm glow on the snow. Shown from 1 December to 19 January.
const K = 0.8; // the oblique projection (kr/draw.js)

export const XMAS = { x: 14224, y: 23702, h: 22, r: 5.4 };
export function xmasSeason(d = new Date()) { const m = d.getMonth() + 1, day = d.getDate(); return m === 12 || (m === 1 && day <= 19); }

// "Ялинкове містечко": the stalls stand both sides of the park path that runs east from the tree's square to
// Metalurhiv Avenue (OSM footway); St Nicholas' house opens the row by the avenue. [x of the middle, y of the front edge,
// width, depth, kind] - kind < 0: the house; back: the south row, which faces the path and shows us its back.
const PP = [[14238, 23702], [14245, 23703], [14273, 23700], [14332, 23691], [14356, 23690]]; // the path as mapped
export const pathY = x => { for (let k = 1; k < PP.length; k++) if (x <= PP[k][0] || k === PP.length - 1) { const [ax, ay] = PP[k - 1], [bx, by] = PP[k]; return ay + (by - ay) * Math.max(0, Math.min(1, (x - ax) / (bx - ax))); } };
export const PATH = { x0: 14247, x1: 14355, y: 23697, y1: 23690, w: 2 };
const row = (xs, dy, back, k0) => xs.map((x, i) => back ? [x, Math.round((pathY(x) + dy) * 10) / 10, 3.6, 2.2, i + k0, true] : [x, Math.round((pathY(x) + dy) * 10) / 10, 3.6, 2.2, i + k0]);
const step = (a, b) => Array.from({ length: Math.floor((b - a) / 5) + 1 }, (_, i) => a + i * 5);
// as photographed from the air (Lumiere, Jan 2022): a handful of stalls by the tree, a tunnel of white light nets
// over the path, white LED spruces, a walk-through glowing bauble at the avenue end
export const FAIR = [
  [14278, Math.round((pathY(14278) - 1.6) * 10) / 10, 6.5, 4.2, -1],
  ...row([14258, 14264, 14270], -1.6, false, 0),
  ...row([14259, 14265], 3.8, true, 3),
];
export const TUNNEL = { x0: 14284, x1: 14344, hw: 2.6, h: 3.4 };
export const LEDS = [[14250, 23694.5], [14251, 23711], [14328, 23685.5], [14331, 23700]];
export const BAUBLE = { x: 14350, r: 2.3 };
const NET = (() => { const out = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 900; k++) out.push([rnd(), rnd(), rnd()]); return out; })(); // light dots: [along, across, phase]
function tunnelPt(u, v, h) { const x = TUNNEL.x0 + u * (TUNNEL.x1 - TUNNEL.x0); return [x, pathY(x) + (v * 2 - 1) * TUNNEL.hw - h * K]; }
export function drawTunnel(ctx, side, i) { // one 6 m bay; side 0: its far post, 1: its near post and the net on top (by day: wires and unlit bulbs)
  const { x0, x1, hw, h } = TUNNEL, xa = x0 + i * 6, xb = Math.min(x1, xa + 6), ua = (xa - x0) / (x1 - x0), ub = (xb - x0) / (x1 - x0);
  ctx.fillStyle = '#4a4f58';
  for (const x of i === Math.ceil((x1 - x0) / 6) - 1 ? [xa, xb] : [xa]) { const y = pathY(x) + (side ? hw : -hw); ctx.fillRect(x - 0.07, y - h * K, 0.14, h * K); }
  if (!side) return;
  ctx.strokeStyle = 'rgba(70,76,88,.55)'; ctx.lineWidth = 0.05; ctx.beginPath();
  for (let v = 0; v <= 1.001; v += 0.25) { const [ax, ay] = tunnelPt(ua, v, h), [bx, by] = tunnelPt(ub, v, h); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
  for (const u of [ua, ub]) { const [ax, ay] = tunnelPt(u, 0, h), [bx, by] = tunnelPt(u, 1, h); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(225,232,240,.8)'; for (let k = 0; k < NET.length; k += 3) if (NET[k][0] >= ua && NET[k][0] < ub) { const [px, py] = tunnelPt(NET[k][0], NET[k][1], h); ctx.fillRect(px - 0.04, py - 0.04, 0.08, 0.08); }
}
export const TUNNEL_BAYS = Array.from({ length: Math.ceil((TUNNEL.x1 - TUNNEL.x0) / 6) }, (_, i) => i);
export function drawLed(ctx, L) { // a white LED spruce: a cone of frosted wire
  const [x, y] = L, H = 6.5 * K;
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(x, y, 1.6, 0.8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e4ebf3'; ctx.beginPath(); ctx.moveTo(x, y - H); ctx.lineTo(x + 1.5, y - 0.1); ctx.lineTo(x - 1.5, y - 0.1); ctx.fill();
  ctx.fillStyle = '#c3cdda'; ctx.beginPath(); ctx.moveTo(x, y - H); ctx.lineTo(x + 1.5, y - 0.1); ctx.lineTo(x + 0.2, y - 0.1); ctx.fill();
  ctx.fillStyle = '#9aa6b6'; for (let n = 0; n < 70; n++) { const f = Math.sqrt((n * 0.618034) % 1), w = 1.4 * f * (((n * 0.7548777) % 1) * 2 - 1); ctx.fillRect(x + w - 0.05, y - 0.2 - (H - 0.2) * (1 - f) - 0.05, 0.1, 0.1); } // the unlit bulbs
}
export function drawBauble(ctx) { // the walk-through glowing bauble at the avenue end
  const { x, r } = BAUBLE, y = pathY(x), cy = y - r * K;
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#d8dfe8'; ctx.lineWidth = 0.12;
  for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(x, cy, Math.abs(Math.cos(k / 6 * Math.PI)) * r + 0.05, r, 0, 0, 7); ctx.stroke(); }
  for (const f of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.ellipse(x, cy + f * r, r * Math.sqrt(1 - f * f), 0.2, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#c9a54a'; ctx.fillRect(x - 0.35, cy - r - 0.45, 0.7, 0.45); // the cap
  ctx.fillStyle = 'rgba(40,46,58,.55)'; ctx.beginPath(); ctx.moveTo(x - 0.8, y); ctx.lineTo(x - 0.8, y - 1.6 * K); ctx.quadraticCurveTo(x, y - 2.3 * K, x + 0.8, y - 1.6 * K); ctx.lineTo(x + 0.8, y); ctx.fill(); // the way through
}
function lightsGlow(ctx, time, k) {
  const { h } = TUNNEL;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let x = TUNNEL.x0; x < TUNNEL.x1; x += 4) { const g = ctx.createRadialGradient(x, pathY(x), 0.2, x, pathY(x), 4); g.addColorStop(0, `rgba(170,200,255,${0.16 * k})`); g.addColorStop(1, 'rgba(170,200,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - 4, pathY(x) - 4, 8, 8); }
  for (const [u, v, ph] of NET) { const [px, py] = tunnelPt(u, v, h), tw = 0.55 + 0.45 * Math.sin(time * 3 + ph * 40);
    ctx.fillStyle = `rgba(${ph < 0.12 ? '255,214,140' : '215,232,255'},${k * tw})`; ctx.fillRect(px - 0.07, py - 0.07, 0.14, 0.14); }
  for (const [x, y] of LEDS) { const H = 6.5 * K; for (let n = 0; n < 90; n++) { const f = Math.sqrt(((n * 0.618034) % 1)), w = 1.5 * f * (((n * 0.7548777) % 1) * 2 - 1), px = x + w, py = y - 0.2 - (H - 0.2) * (1 - f);
      const tw = 0.6 + 0.4 * Math.sin(time * 2.2 + n); ctx.fillStyle = `rgba(230,240,255,${k * tw})`; ctx.fillRect(px - 0.08, py - 0.08, 0.16, 0.16); }
    const g = ctx.createRadialGradient(x, y - 1.5, 0.3, x, y - 1.5, 4); g.addColorStop(0, `rgba(200,220,255,${0.25 * k})`); g.addColorStop(1, 'rgba(200,220,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - 4, y - 5.5, 8, 8); }
  const { x, r } = BAUBLE, cy = pathY(x) - r * K;
  for (let n = 0; n < 90; n++) { const a = n * 2.39996, z = 1 - 2 * ((n + 0.5) / 90), q = Math.sqrt(1 - z * z), px = x + Math.cos(a) * q * r, py = cy + z * r;
    const tw = 0.6 + 0.4 * Math.sin(time * 2.6 + n * 1.7); ctx.fillStyle = `rgba(${n % 5 ? '235,240,255' : '255,210,120'},${k * tw})`; ctx.fillRect(px - 0.08, py - 0.08, 0.16, 0.16); }
  const g = ctx.createRadialGradient(x, cy, 0.5, x, cy, r * 2.2); g.addColorStop(0, `rgba(200,215,255,${0.3 * k})`); g.addColorStop(1, 'rgba(200,215,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
  ctx.restore();
}
// the park's own trees give way to it: the plaza round the tree, the path and the stalls either side
const cleared = p => Math.hypot(p.x - XMAS.x, (p.y - XMAS.y) * 1.1) < 13 || (p.x > 14243 && p.x < 14358 && p.y - pathY(p.x) > -9 && p.y - pathY(p.x) < 14);
const SEASON = xmasSeason();
export const xmasCleared = (x, y) => SEASON && cleared({ x, y }); // for the baked park fill (kr/draw.js)
export function xmasClear(t) {
  if (!xmasSeason()) return;
  const { x, y } = XMAS;
  if (t.pts.some(p => (Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 60) || (Math.abs(p.x - 14300) < 75 && Math.abs(p.y - PATH.y) < 40))) t.pts = t.pts.filter(p => !(((p.kind === 'tree' || p.kind === 'yard_tree' || p.kind === 'bench' || p.kind === 'lamp') && cleared(p)) || Math.hypot(p.x - x, p.y - y) < 6.5)); // the square's middle is the tree's
  if (t.lines) t.lines = t.lines.filter(l => !(l.bb[0] > x - 8 && l.bb[2] < x + 8 && l.bb[1] > y - 8 && l.bb[3] < y + 8)); // the flowerbed's little fence in the middle
}

const PLANK = ['#b5652f', '#9c5428', '#a8693a'], SIGN = ['#b8312f', '#2f6b45', '#b8312f', '#d0a23a', '#2f6b45', '#b8312f', '#3a5a9c', '#2f6b45'];
const GOODS = [['#e8c36a', '#c7343a', '#f2efe6'], ['#7a3a22', '#c98a4a', '#f0d9a8'], ['#d8dde6', '#3a6fc7', '#c7343a'], ['#6b2a2a', '#e7a43a', '#fff1d0']];
// one stall, its front on y (the counter faces the path to the south), drawn in world metres
export function drawPath(ctx) { // trodden, swept paving along the mapped path between the rows
  ctx.strokeStyle = 'rgba(150,160,176,.75)'; ctx.lineWidth = PATH.w + 0.6; ctx.lineJoin = 'round';
  ctx.beginPath(); for (let x = PATH.x0 - 6; x <= PATH.x1; x += 4) ctx.lineTo(x, pathY(x)); ctx.stroke();
}
export function drawFairStall(ctx, S, time, night) {
  const [cx, y, w, d, i, back] = S, x0 = cx - w / 2, x1 = cx + w / 2;
  if (i < 0) return house(ctx, S, night);
  if (back) return backOf(ctx, S, time);
  const wall = 2.3 * K, ridge = y - d / 2 - 3.2 * K;
  ctx.fillStyle = 'rgba(150,160,175,.35)'; ctx.fillRect(x0 - 0.3, y - 0.2, w + 0.6, 0.7); // trodden snow in front
  ctx.fillStyle = PLANK[i % 3]; ctx.fillRect(x0, y - wall, w, wall); // the front wall
  ctx.fillStyle = 'rgba(60,30,15,.35)'; for (let k = 1; k < 5; k++) ctx.fillRect(x0, y - wall + k * wall / 5, w, 0.05); // planks
  // the counter window: lit inside at night, goods on the shelf, the seller behind
  const wx0 = x0 + 0.35, wx1 = x1 - 0.35, wy0 = y - 2.0 * K, wy1 = y - 0.95 * K;
  ctx.fillStyle = night > 0.3 ? '#5a3a1e' : '#2a1d14'; ctx.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  ctx.fillStyle = ['#d8b48a', '#c99a72', '#e0c09a'][i % 3]; ctx.beginPath(); ctx.arc(cx + ((i * 0.37) % 1 - 0.5) * 1.2, wy1 - 0.62, 0.2, 0, 7); ctx.fill(); // the seller's head
  ctx.fillStyle = ['#7a2a2a', '#2a3f6a', '#3a5a3a'][i % 3]; ctx.fillRect(cx + ((i * 0.37) % 1 - 0.5) * 1.2 - 0.25, wy1 - 0.42, 0.5, 0.42);
  ctx.fillStyle = '#6d4524'; ctx.fillRect(wx0 - 0.1, wy1, wx1 - wx0 + 0.2, 0.16); // the counter board
  const G = GOODS[i % 4]; for (let k = 0; k < 7; k++) { ctx.fillStyle = G[k % 3]; ctx.fillRect(wx0 + 0.15 + k * (wx1 - wx0 - 0.3) / 6.5, wy1 - 0.2, 0.26, 0.2); }
  ctx.fillStyle = SIGN[i % SIGN.length]; ctx.fillRect(x0 + 0.5, y - 2.3 * K - 0.02, w - 1, 0.3); // the name plank under the eave
  // the gable roof seen from the front: one slope up to the ridge, snow on it
  ctx.fillStyle = '#5b3b26'; ctx.beginPath(); ctx.moveTo(x0 - 0.35, y - wall + 0.15); ctx.lineTo(x1 + 0.35, y - wall + 0.15); ctx.lineTo(x1 + 0.2, ridge); ctx.lineTo(x0 - 0.2, ridge); ctx.fill();
  ctx.fillStyle = '#eef3f9'; ctx.beginPath(); ctx.moveTo(x0 - 0.3, y - wall); ctx.lineTo(x1 + 0.3, y - wall); ctx.lineTo(x1 + 0.2, ridge); ctx.lineTo(x0 - 0.2, ridge); ctx.fill();
  ctx.fillStyle = '#cfd9e6'; ctx.fillRect(x0 - 0.3, y - wall - 0.12, w + 0.6, 0.14);
  eaveBulbs(ctx, x0 - 0.3, x1 + 0.3, y - wall + 0.05, time, 0, i);
}
function backOf(ctx, S, time) { // the south row seen from behind: a plank wall, the roof's back slope, the garland on the far eave
  const [cx, y, w, d, i] = S, x0 = cx - w / 2, x1 = cx + w / 2, wall = 2.3 * K, ridge = y - d / 2 - 3.2 * K;
  ctx.fillStyle = '#eef3f9'; ctx.beginPath(); ctx.moveTo(x0 - 0.2, ridge); ctx.lineTo(x1 + 0.2, ridge); ctx.lineTo(x1 + 0.3, y - d - wall + 0.1); ctx.lineTo(x0 - 0.3, y - d - wall + 0.1); ctx.fill(); // the far slope's top edge
  eaveBulbs(ctx, x0 - 0.3, x1 + 0.3, y - d - wall + 0.1, time, 0, i);
  ctx.fillStyle = PLANK[(i + 1) % 3]; ctx.fillRect(x0, y - wall, w, wall);
  ctx.fillStyle = 'rgba(60,30,15,.35)'; for (let k = 1; k < 5; k++) ctx.fillRect(x0, y - wall + k * wall / 5, w, 0.05);
  ctx.fillStyle = '#5b3b26'; ctx.beginPath(); ctx.moveTo(x0 - 0.35, y - wall + 0.15); ctx.lineTo(x1 + 0.35, y - wall + 0.15); ctx.lineTo(x1 + 0.2, ridge); ctx.lineTo(x0 - 0.2, ridge); ctx.fill();
  ctx.fillStyle = '#eef3f9'; ctx.beginPath(); ctx.moveTo(x0 - 0.3, y - wall); ctx.lineTo(x1 + 0.3, y - wall); ctx.lineTo(x1 + 0.2, ridge); ctx.lineTo(x0 - 0.2, ridge); ctx.fill();
}
function house(ctx, S, night) { // St Nicholas' log house: a door, two warm windows, a chimney, the red sign
  const [cx, y, w, d] = S, x0 = cx - w / 2, x1 = cx + w / 2, wall = 3 * K, ridge = y - d / 2 - 5 * K;
  ctx.fillStyle = 'rgba(150,160,175,.35)'; ctx.fillRect(x0 - 0.5, y - 0.2, w + 1, 1);
  ctx.fillStyle = '#8a4f2a'; ctx.fillRect(x0, y - wall, w, wall);
  ctx.fillStyle = 'rgba(50,25,10,.4)'; for (let k = 1; k < 7; k++) ctx.fillRect(x0, y - wall + k * wall / 7, w, 0.06); // logs
  ctx.fillStyle = '#3a2416'; ctx.fillRect(cx - 0.5, y - 2.1 * K, 1, 2.1 * K); ctx.fillStyle = '#d8b04a'; ctx.fillRect(cx + 0.25, y - 1.1 * K, 0.1, 0.1);
  for (const wx of [x0 + 1.1, x1 - 2.1]) { ctx.fillStyle = night > 0.3 ? '#ffcf7a' : '#3b5874'; ctx.fillRect(wx, y - 2.2 * K, 1, 0.9); ctx.fillStyle = '#f2efe6'; ctx.fillRect(wx + 0.46, y - 2.2 * K, 0.08, 0.9); ctx.fillRect(wx, y - 2.2 * K + 0.42, 1, 0.07); }
  ctx.fillStyle = '#5a2e1c'; ctx.fillRect(x1 - 1.6, ridge - 0.2, 0.6, 1.6); // chimney
  ctx.fillStyle = '#4a2c1c'; ctx.beginPath(); ctx.moveTo(x0 - 0.5, y - wall + 0.2); ctx.lineTo(x1 + 0.5, y - wall + 0.2); ctx.lineTo(x1 + 0.3, ridge); ctx.lineTo(x0 - 0.3, ridge); ctx.fill();
  ctx.fillStyle = '#eef3f9'; ctx.beginPath(); ctx.moveTo(x0 - 0.45, y - wall); ctx.lineTo(x1 + 0.45, y - wall); ctx.lineTo(x1 + 0.3, ridge); ctx.lineTo(x0 - 0.3, ridge); ctx.fill();
  ctx.fillStyle = '#b8312f'; ctx.fillRect(cx - 1.6, y - wall - 0.55, 3.2, 0.5); ctx.fillStyle = '#f2d36a'; for (let k = 0; k < 6; k++) ctx.fillRect(cx - 1.3 + k * 0.5, y - wall - 0.36, 0.25, 0.1); // the sign, its letters a gold dash
}
function eaveBulbs(ctx, x0, x1, y, time, lit, i) { // a sagging string of bulbs along the eave
  const n = Math.round((x1 - x0) / 0.45), cols = ['#ffd75a', '#ff5a4f', '#6fd0ff', '#b7ff7a'];
  for (let k = 0; k <= n; k++) { const u = k / n, bx = x0 + u * (x1 - x0), by = y + Math.sin(u * Math.PI * 2 % Math.PI) * 0.18;
    const tw = 0.5 + 0.5 * Math.sin(time * 2.4 + k * 1.3 + i * 2.1);
    ctx.globalAlpha = lit ? lit * (0.4 + 0.6 * tw) : 0.85; ctx.fillStyle = lit ? cols[(k + i) % 4] : '#c9b27a'; const q = lit ? 0.13 : 0.09; ctx.fillRect(bx - q, by - q, 2 * q, 2 * q); }
  ctx.globalAlpha = 1;
}

const BULBS = (() => { // garland bulbs along spirals: [height share, angle, colour]
  const out = [], cols = ['#ffd75a', '#ff5a4f', '#6fd0ff', '#ffd75a', '#b7ff7a', '#ff8fd2'];
  for (let s = 0; s < 4; s++) for (let k = 0; k < 26; k++) { const f = 0.08 + (k / 26) * 0.84; out.push([f, s * 1.6 + k * 0.55, cols[(s * 7 + k) % cols.length]]); }
  return out;
})();

export function drawXmasTree(ctx, time, night) {
  const { x, y, h, r } = XMAS, top = y - h * K;
  ctx.save();
  // the trodden plaza and the low fence
  ctx.fillStyle = 'rgba(176,188,204,.55)'; ctx.beginPath(); ctx.ellipse(x, y, 7.5, 4, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3c4a5a'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.ellipse(x, y - 0.35, r + 0.5, (r + 0.5) * 0.5, 0, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y - 0.05, r + 0.5, (r + 0.5) * 0.5, 0, 0, 7); ctx.stroke();
  for (let a = 0; a < 6.28; a += 0.45) { const px = x + Math.cos(a) * (r + 0.5), py = y + Math.sin(a) * (r + 0.5) * 0.5; if (Math.sin(a) > -0.2) { ctx.fillStyle = '#3c4a5a'; ctx.fillRect(px - 0.06, py - 0.45, 0.12, 0.45); } }
  // trunk
  ctx.fillStyle = '#4a3324'; ctx.fillRect(x - 0.3, y - 1.3 * K, 0.6, 1.3 * K);
  // tiers: from the bottom up, each a dark cone with a lighter lit side and snow on the tips
  const T = 7;
  for (let i = 0; i < T; i++) {
    const f0 = 0.1 + i * 0.12, f1 = Math.min(1, f0 + 0.24), w = r * (1 - f0 * 0.92), yb = y - h * K * f0, yt = y - h * K * f1;
    ctx.fillStyle = '#1f4a34'; ctx.beginPath(); ctx.moveTo(x - w, yb); ctx.lineTo(x, yt); ctx.lineTo(x + w, yb); ctx.quadraticCurveTo(x, yb + w * 0.32, x - w, yb); ctx.fill();
    ctx.fillStyle = '#2d6847'; ctx.beginPath(); ctx.moveTo(x - w * 0.15, yb + w * 0.15); ctx.lineTo(x, yt); ctx.lineTo(x + w, yb); ctx.quadraticCurveTo(x + w * 0.4, yb + w * 0.28, x - w * 0.15, yb + w * 0.15); ctx.fill();
    ctx.fillStyle = 'rgba(240,246,252,.9)'; // snow on the tips of the tier
    for (let k = -3; k <= 3; k++) { const sx = x + (k / 3.5) * w, sy = yb + (1 - (k / 3.5) ** 2) * w * 0.3 - 0.15; ctx.fillRect(sx - 0.25, sy - 0.12, 0.5, 0.18); }
  }
  // garland: bulbs on the front half of the spirals; at night they glow and twinkle in waves
  const on = night > 0.25;
  bulbs(ctx, time, on ? 0.35 : 0);
  ctx.globalAlpha = 1;
  // baubles, big and few, the same by day and night
  BAUBLES(ctx);
  // the star
  star(ctx, time, on);
  ctx.restore();
}
function bulbs(ctx, time, lit) { // lit: 0 by day (unlit bulbs), up to 1 in the light layer at night
  const { x, y, h, r } = XMAS;
  for (let i = 0; i < BULBS.length; i++) {
    const [f, a0, c] = BULBS[i], a = a0 + time * 0.15; if (Math.sin(a) < -0.1) continue;
    const w = r * (1 - f * 0.92) * 0.92, bx = x + Math.cos(a) * w, by = y - h * K * f + Math.sin(a) * w * 0.3;
    const tw = 0.55 + 0.45 * Math.sin(time * 3.1 + i * 1.7 + Math.sin(time * 0.7 + i) * 2);
    ctx.globalAlpha = lit ? lit * (0.45 + 0.55 * tw) : 0.9; ctx.fillStyle = lit ? c : '#c9b27a';
    const q = lit ? 0.2 : 0.14; ctx.fillRect(bx - q, by - q, 2 * q, 2 * q);
  }
  ctx.globalAlpha = 1;
}
function BAUBLES(ctx) {
  const { x, y, h, r } = XMAS;
  for (let i = 0; i < 22; i++) { const f = 0.13 + (i / 21) * 0.72, w = r * (1 - f * 0.92) * 0.85, u = (i * 0.618034 % 1) * 1.9 - 0.95;
    ctx.fillStyle = ['#c7343a', '#e8b43a', '#3a6fc7', '#d8dde6'][i % 4]; ctx.beginPath(); ctx.arc(x + u * w, y - h * K * f + (1 - u * u) * w * 0.3, 0.42, 0, 7); ctx.fill(); }
}
function star(ctx, time, on) {
  const { x, y, h } = XMAS, top = y - h * K;
  const sy = top - 0.4, R0 = 0.9 + (on ? 0.12 * Math.sin(time * 2) : 0);
  ctx.fillStyle = on ? '#fff1a8' : '#f2c84a'; ctx.beginPath();
  for (let k = 0; k < 10; k++) { const rr = k % 2 ? R0 * 0.45 : R0, an = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(x + Math.cos(an) * rr, sy + Math.sin(an) * rr); }
  ctx.closePath(); ctx.fill();
}

// the warm light of the tree at night, drawn into the light layer ('lighter')
export function drawXmasGlow(ctx, time, night) {
  if (night < 0.25) return;
  const { x, y, h } = XMAS, k = Math.min(1, (night - 0.25) * 2);
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55); // a round pool of warm light on the snow
  const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 12);
  g.addColorStop(0, `rgba(255,190,110,${0.32 * k})`); g.addColorStop(0.6, `rgba(255,190,110,${0.1 * k})`); g.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = g; ctx.fillRect(-12, -12, 24, 24); ctx.restore();
  bulbs(ctx, time, k); star(ctx, time, true);
  const s = ctx.createRadialGradient(x, y - h * K - 0.4, 0.2, x, y - h * K - 0.4, 3.5);
  s.addColorStop(0, `rgba(255,240,170,${0.55 * k})`); s.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = s; ctx.beginPath(); ctx.arc(x, y - h * K - 0.4, 3.5, 0, 7); ctx.fill();
  lightsGlow(ctx, time, k);
  for (const S of FAIR) { // the stalls: lit counters, their garlands, warm light spilling on the snow
    const [cx, y0, w, d, i, back] = S, wall = (i < 0 ? 3 : 2.3) * K, sy = back ? y0 - d - 0.5 : y0;
    const g2 = ctx.createRadialGradient(cx, sy, 0.3, cx, sy, w * 1.2); g2.addColorStop(0, `rgba(255,190,110,${0.4 * k})`); g2.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g2; ctx.fillRect(cx - w, sy - w, 2 * w, 2 * w);
    if (back) eaveBulbs(ctx, cx - w / 2 - 0.3, cx + w / 2 + 0.3, y0 - d - wall + 0.1, time, k, i);
    else if (i >= 0) { ctx.fillStyle = `rgba(255,200,120,${0.45 * k})`; ctx.fillRect(cx - w / 2 + 0.35, sy - 2 * K, w - 0.7, 1.05 * K); eaveBulbs(ctx, cx - w / 2 - 0.3, cx + w / 2 + 0.3, sy - wall + 0.05, time, k, i); }
  }
}

// people strolling the fair: down the path to the tree, a while looking up at it, back to the avenue.
// Driven by the clock alone, so every player sees the same crowd in the same places.
export const FAIR_WALK = Array.from({ length: 11 }, (_, i) => ({ seed: 90001 + i * 7919, i, x: PATH.x1, y: PATH.y }));
export function stepFairWalkers(time, hour) {
  const L = PATH.x1 - PATH.x0 - 1.5, out = [];
  if (hour >= 1 && hour < 7) return out; // the fair is shut, the square empty
  const busy = hour >= 16 && hour < 21 ? 11 : hour >= 10 ? 7 : 4;
  for (const w of FAIR_WALK) {
    if (w.i >= busy) continue;
    const r = ((w.seed * 2654435761) >>> 0) / 4294967296, v = 0.75 + r * 0.5, P = 6 + r * 10, C = 2 * L / v + 2 * P;
    let u = (time + r * 500) % C, x, dx = 0, dy = 0;
    if (w.i % 2 === 1) { // a slow turn round the tree on the square's ring, now and then a stop to look up
      const R = 8 + (w.i % 3) * 1.3, a = (time * v / R * (w.i % 4 === 1 ? 1 : -1) + r * 6.28), stop = Math.sin(time * 0.21 + r * 9) > 0.8;
      const ca = stop ? Math.round(a * 4) / 4 : a;
      w.x = XMAS.x + Math.cos(ca) * R; w.y = XMAS.y + Math.sin(ca) * R * 0.9; w.dx = stop ? 0 : -Math.sin(a) * (w.i % 4 === 1 ? 1 : -1); w.dy = stop ? (w.y < XMAS.y ? 1 : -1) : Math.cos(a) * (w.i % 4 === 1 ? 1 : -1); w.idle = stop;
      out.push(w); continue;
    }
    const lane = (w.i % 3 - 1) * 0.6; let idle = false;
    if (u < L / v) { x = PATH.x1 - u * v; dx = -1; } // towards the tree
    else if ((u -= L / v) < P) { x = PATH.x0 + 0.2 + (w.i % 4) * 0.5; dx = -1; idle = true; } // stands and looks up at it
    else if ((u -= P) < L / v) { x = PATH.x0 + u * v; dx = 1; } // back past the stalls
    else { x = PATH.x1 - (w.i % 3) * 0.4; dx = 1; idle = true; } // at the gate on the avenue
    const sl = (pathY(x + 1) - pathY(x - 1)) / 2;
    w.x = x; w.y = pathY(x) + lane; w.dx = dx; w.dy = dx * sl; w.idle = idle;
    out.push(w);
  }
  return out;
}
