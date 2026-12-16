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
  // the city arms on top, in a white frame: a shield parted green and red, a silver Cossack powder horn, a golden oak
  // trefoil with two acorns above it (the 1990s arms)
  const cx = x + 0.1, cy = top - 2.0, hw = 1.5;
  ctx.fillStyle = '#f1f3f6'; ctx.fillRect(cx - hw - 0.35, cy - 2.1, 2 * hw + 0.7, 4.3); // the frame
  ctx.fillStyle = '#cfd5dd'; ctx.fillRect(cx + hw + 0.35, cy - 2.4, 0.55, 4.6);
  ctx.fillStyle = '#b9c0c9'; ctx.fillRect(cx - hw - 0.35, cy + 2.0, 2 * hw + 0.7, 0.2);
  const shield = (r) => { ctx.beginPath(); ctx.moveTo(cx - r, cy - 1.7); ctx.lineTo(cx + r, cy - 1.7); ctx.lineTo(cx + r, cy + 0.4); ctx.quadraticCurveTo(cx + r, cy + 1.75, cx, cy + 1.85); ctx.quadraticCurveTo(cx - r, cy + 1.75, cx - r, cy + 0.4); ctx.closePath(); };
  ctx.fillStyle = '#d9a92e'; shield(hw - 0.05); ctx.fill(); // the gold rim
  ctx.save(); shield(hw - 0.28); ctx.clip();
  ctx.fillStyle = '#2f8a4c'; ctx.fillRect(cx - hw, cy - 2, hw, 4);
  ctx.fillStyle = '#c8322f'; ctx.fillRect(cx, cy - 2, hw, 4);
  ctx.restore();
  { // the powder horn: a silver horn lying across the shield, its point down-left, the wide capped mouth up-right
    const q = (t, o) => { const px = cx - 0.85 + 1.7 * t, py = cy + 0.75 - 0.55 * t + 0.27 * Math.sin(Math.PI * t); return [px - o * 0.55, py - o]; };
    ctx.fillStyle = night > 0.5 ? '#b8bec8' : '#eef1f4'; ctx.beginPath();
    for (let i = 0; i <= 10; i++) { const t = i / 10, [px, py] = q(t, 0.05 + 0.3 * t); ctx.lineTo(px, py); }
    for (let i = 10; i >= 0; i--) { const t = i / 10, [px, py] = q(t, -(0.05 + 0.3 * t)); ctx.lineTo(px, py); }
    ctx.fill();
    ctx.fillStyle = '#e4b53a'; for (const t of [0.35, 0.7]) { const [ax, ay] = q(t, 0.06 + 0.3 * t), [bx, by] = q(t, -(0.06 + 0.3 * t)); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineWidth = 0.13; ctx.strokeStyle = '#e4b53a'; ctx.stroke(); }
    const [mx, my] = q(1, 0); ctx.beginPath(); ctx.ellipse(mx + 0.05, my, 0.2, 0.36, 0.5, 0, 7); ctx.fill(); // the cap on the mouth
  }
  ctx.fillStyle = '#e4b53a'; // the oak trefoil and acorns
  for (const [dx, dy, r] of [[0, -1.05, 0.3], [-0.38, -0.75, 0.27], [0.38, -0.75, 0.27]]) { ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, r * 0.8, r, dx * 0.9, 0, 7); ctx.fill(); }
  ctx.fillRect(cx - 0.06, cy - 0.7, 0.12, 0.45);
  for (const dx of [-0.62, 0.62]) { ctx.beginPath(); ctx.ellipse(cx + dx, cy - 0.35, 0.14, 0.18, 0, 0, 7); ctx.fill(); }
  ctx.lineCap = 'butt';
  ring(0, Math.PI);
  if (night > 0.3) { const g = ctx.createRadialGradient(x, top - 2, 0.3, x, top - 2, 5); g.addColorStop(0, `rgba(255,220,150,${0.35 * night})`); g.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = g; ctx.fillRect(x - 5, top - 6.6, 10, 10); } // floodlit arms
  ctx.restore();
}
