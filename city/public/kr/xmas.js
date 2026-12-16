// The city's main New Year tree: in Park Heroes on Metalurhiv Avenue, beside the flower clock (1kr.ua, Nov 2025).
// A 22 m spruce with snow on its tiers, a garland of bulbs in spirals, a star on top and a low fence round it;
// at night the bulbs twinkle and the tree throws a warm glow on the snow. Shown from 1 December to 19 January.
const K = 0.8; // the oblique projection (kr/draw.js)

export const XMAS = { x: 14343, y: 23775, h: 22, r: 5.4 };
export function xmasSeason(d = new Date()) { const m = d.getMonth() + 1, day = d.getDate(); return m === 12 || (m === 1 && day <= 19); }

// the park's own trees give way to it (a ring 7 m round is the plaza people stand on)
export function xmasClear(t) {
  if (!xmasSeason()) return;
  const { x, y } = XMAS;
  if (t.pts.some(p => Math.abs(p.x - x) < 40 && Math.abs(p.y - y) < 40)) t.pts = t.pts.filter(p => !((p.kind === 'tree' || p.kind === 'yard_tree' || p.kind === 'bench' || p.kind === 'lamp') && Math.hypot(p.x - x, (p.y - y) * 1.1) < 13));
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
  ctx.strokeStyle = '#3c4a5a'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.ellipse(x, y - 0.35, r + 0.9, (r + 0.9) * 0.5, 0, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y - 0.05, r + 0.9, (r + 0.9) * 0.5, 0, 0, 7); ctx.stroke();
  for (let a = 0; a < 6.28; a += 0.45) { const px = x + Math.cos(a) * (r + 0.9), py = y + Math.sin(a) * (r + 0.9) * 0.5; if (Math.sin(a) > -0.2) { ctx.fillStyle = '#3c4a5a'; ctx.fillRect(px - 0.06, py - 0.45, 0.12, 0.45); } }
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
}
