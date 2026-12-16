// Landmarks the map has no data for, drawn from aerial photos.
// 95 Kvartal ("П'ятак"): the roundabout's lawn island (Ø ~52 m) with paths crossing it diagonally and four round
// flowerbeds, the city stele in the middle: a white square column ~26 m with a red stripe, a screen box low down, the
// city's arms on top, standing in an open ring (Informator 2021, viz-arch 2010 aerials).
const K = 0.8;
export const K95 = { x: 14302, y: 23174.5, R: 25.5 };
const PATHS = [-0.95, 0.45, 2.2, 3.6]; // the diagonal paths' directions from the middle (radians, world)
const BEDS = [0.1, 1.45, 2.9, 4.6];

export function k95Clear(t) { // the island is an open lawn: no trees, benches or lamps on it
  const { x, y, R } = K95;
  if (!t.pts.some(p => Math.abs(p.x - x) < R + 5 && Math.abs(p.y - y) < R + 5)) return;
  t.pts = t.pts.filter(p => !(Math.hypot(p.x - x, p.y - y) < R - 1 && p.kind !== 'car'));
  t.blds = t.blds.filter(b => !(b.bb[2] - b.bb[0] < 9 && Math.hypot((b.bb[0] + b.bb[2]) / 2 - x, (b.bb[1] + b.bb[3]) / 2 - y) < 6)); // OSM maps the stele's base as a shed
}
export const k95Cleared = (x, y) => Math.hypot(x - K95.x, y - K95.y) < K95.R; // for the baked fill (kr/draw.js)

export function drawK95Lawn(ctx, night) { // on the ground: the swept paths and the snowed-over flowerbeds
  const { x, y, R } = K95;
  ctx.save();
  ctx.strokeStyle = night > 0.5 ? 'rgba(120,130,150,.55)' : 'rgba(150,160,176,.8)'; ctx.lineWidth = 1.4; ctx.lineCap = 'butt';
  ctx.beginPath(); for (const a of PATHS) { ctx.moveTo(x + Math.cos(a) * 5.5, y + Math.sin(a) * 5.5); ctx.lineTo(x + Math.cos(a) * (R - 0.6), y + Math.sin(a) * (R - 0.6)); } ctx.stroke();
  for (const a of BEDS) { const bx = x + Math.cos(a) * 14, by = y + Math.sin(a) * 14;
    ctx.fillStyle = '#7a5a4a'; ctx.beginPath(); ctx.ellipse(bx, by, 3.3, 3.3, 0, 0, 7); ctx.fill(); // the kerb of the bed
    ctx.fillStyle = '#f4f7fb'; ctx.beginPath(); ctx.ellipse(bx, by - 0.15, 3.0, 3.0, 0, 0, 7); ctx.fill(); // snow heaped on it
    ctx.fillStyle = 'rgba(160,175,195,.35)'; ctx.beginPath(); ctx.ellipse(bx + 0.5, by + 0.5, 2.2, 2.2, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(150,160,176,.8)'; ctx.beginPath(); ctx.ellipse(x, y, 7, 7, 0, 0, 7); ctx.fill(); // the paved circle round the stele
  ctx.restore();
}

export function drawK95Stele(ctx, night, part) { // part 0: the back half of the ring; 1: the column and the front of the ring
  const { x, y } = K95, rr = 5.2, zb = 1.2, zt = 3.0;
  const ring = (a0, a1) => { // the open ring: a white band on thin posts
    ctx.fillStyle = '#e3e8ee'; ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr - zt * K); }
    for (let i = 24; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 24; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr - (zt - 1.2) * K); }
    ctx.fill(); ctx.strokeStyle = '#6f7a88'; ctx.lineWidth = 0.18; ctx.stroke();
    ctx.strokeStyle = '#3f9a52'; ctx.lineWidth = 0.32; ctx.beginPath(); // the bank's green lettering band
    for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr - (zt - 0.75) * K); } ctx.stroke();
    ctx.fillStyle = '#2f6fd0'; for (let i = 0; i < 24; i += 3) { const a = a0 + (a1 - a0) * (i + 1) / 24; ctx.fillRect(x + Math.cos(a) * rr - 0.5, y + Math.sin(a) * rr - (zt - 0.35) * K - 0.2, 1, 0.22); } // the lettering
    ctx.strokeStyle = '#9aa4b0'; ctx.lineWidth = 0.1; ctx.beginPath();
    for (let i = 0; i <= 24; i += 2) { const a = a0 + (a1 - a0) * i / 24, px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; ctx.moveTo(px, py); ctx.lineTo(px, py - (zt - 1.2) * K); ctx.moveTo(px, py - zb * K); ctx.lineTo(x + Math.cos(a) * (rr - 1.2), y + Math.sin(a) * (rr - 1.2) - (zt - 0.3) * K); }
    ctx.stroke();
  };
  ctx.save();
  if (part === 0) { ring(Math.PI, Math.PI * 2); ctx.restore(); return; }
  // the column: a white square shaft, its front and its lit side
  const w = 1.1, H = 17, top = y - H * K;
  ctx.fillStyle = 'rgba(40,50,70,.18)'; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w + 9, y - 6); ctx.lineTo(x - w + 9, y - 6.6); ctx.fill(); // its shadow on the snow
  ctx.fillStyle = '#f1f3f6'; ctx.fillRect(x - w, top, 2 * w, H * K);
  ctx.fillStyle = '#cfd5dd'; ctx.fillRect(x + w, top - 0.35, 0.7, H * K + 0.35); // the east face
  ctx.fillStyle = '#c8322f'; ctx.fillRect(x - 0.28, top + 4.2, 0.56, H * K - 10); // the red stripe down the front
  ctx.fillStyle = '#2b3442'; ctx.fillRect(x - w - 0.5, y - 7.2 * K, 2 * w + 1.0, 3.2 * K); // the screen box low on the shaft
  ctx.fillStyle = night > 0.3 ? '#5fe08a' : '#3c4656'; ctx.fillRect(x - w - 0.2, y - 6.9 * K, 2 * w + 0.4, 2.4 * K);
  // the city arms on top: two shields side by side, red and green with gold
  for (const [sx, c] of [[-0.75, '#c8322f'], [0.75, '#2f8a4c']]) {
    const cx = x + sx, cy = top - 1.6;
    ctx.fillStyle = '#e4b53a'; ctx.beginPath(); ctx.moveTo(cx - 0.85, cy - 1.3); ctx.lineTo(cx + 0.85, cy - 1.3); ctx.lineTo(cx + 0.85, cy + 0.4); ctx.quadraticCurveTo(cx, cy + 1.6, cx - 0.85, cy + 0.4); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx - 0.65, cy - 1.1); ctx.lineTo(cx + 0.65, cy - 1.1); ctx.lineTo(cx + 0.65, cy + 0.3); ctx.quadraticCurveTo(cx, cy + 1.3, cx - 0.65, cy + 0.3); ctx.fill();
    ctx.fillStyle = '#e4b53a'; ctx.fillRect(cx - 0.22, cy - 0.6, 0.44, 0.9);
  }
  ctx.fillStyle = '#f1f3f6'; ctx.fillRect(x - 1.7, top - 0.25, 3.4, 0.4);
  ring(0, Math.PI);
  if (night > 0.3) { const g = ctx.createRadialGradient(x, top - 1.6, 0.3, x, top - 1.6, 5); g.addColorStop(0, `rgba(255,220,150,${0.35 * night})`); g.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = g; ctx.fillRect(x - 5, top - 6.6, 10, 10); } // floodlit arms
  ctx.restore();
}
