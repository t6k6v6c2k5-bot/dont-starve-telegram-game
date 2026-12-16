// The city's squares made to match their photos and the satellite, where OSM has too little.
// Площа Захисників України (до 2024 — площа Визволення): a roundabout round a dense square of spruces, pines and
// poplars (planted 1938); in the middle an open oval with the T-34 «23» on a sloping grey pedestal on a grassy mound
// (Wikimedia 2019 photos, satellite).
import { hash2 } from './data.js';
export const LIB = { x: 10697, y: 23387, rx: 15, ry: 11 };
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const yi = r[i + 1], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (r[j] - r[i]) * (y - yi) / (yj - yi) + r[i]) c = !c; } return c; };
const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)); return Math.hypot(ax + dx * u - px, ay + dy * u - py); };
export const libClearing = (x, y) => ((x - LIB.x) / LIB.rx) ** 2 + ((y - LIB.y) / LIB.ry) ** 2 < 1;
export function squaresFix(t) {
  const parks = t.areas.filter(a => a.cls === 'park' && a.bb[0] < LIB.x + 90 && a.bb[2] > LIB.x - 90 && a.bb[1] < LIB.y + 80 && a.bb[3] > LIB.y - 80);
  if (!parks.length) return;
  const foot = t.roads.filter(r => r.cls === 'foot');
  const nearFoot = (x, y, d) => foot.some(r => { for (let k = 2; k < r.pts.length; k += 2) if (segD(x, y, r.pts[k - 2], r.pts[k - 1], r.pts[k], r.pts[k + 1]) < d) return true; return false; });
  t.pts = t.pts.filter(p => !(p.kind === 'tree' && libClearing(p.x, p.y)));
  const trees = t.pts.filter(p => p.kind === 'tree');
  for (const p of trees) if (parks.some(a => inRing(a.rings[0], p.x, p.y)) && (p.n & 1)) p.n = (p.n % 18) + (p.n & 2 ? 100 : 0); // half the square's trees are conifers
  for (const a of parks) {
    const r = a.rings[0], D = 5.2;
    for (let gy = Math.floor(a.bb[1] / D); gy * D < a.bb[3]; gy++) for (let gx = Math.floor(a.bb[0] / D); gx * D < a.bb[2]; gx++) {
      const h = hash2(gx * 7 + 3, gy * 13 + 5), x = (gx + 0.15 + (h & 255) / 360) * D, y = (gy + 0.15 + ((h >>> 8) & 255) / 360) * D;
      if (!inRing(r, x, y) || libClearing(x, y) || ((x - LIB.x) / (LIB.rx + 3)) ** 2 + ((y - LIB.y) / (LIB.ry + 3)) ** 2 < 1 && (h & 4)) continue;
      if (nearFoot(x, y, 2.2) || trees.some(q => Math.abs(q.x - x) < 3 && Math.abs(q.y - y) < 3)) continue;
      const n = (h >>> 16) & 255, pine = (h >>> 24) % 10 < 5;
      t.pts.push({ kind: 'tree', x, y, n: pine ? n % 18 + (n & 1 ? 100 : 0) : 20 + n % 80, r: 2.4 + ((h >>> 20) & 7) * 0.25 });
    }
  }
}
// the tank memorial: a grassy mound, a long grey pedestal rising to the front, the T-34 on it, its gun to the west
export function drawTankMemorial(ctx, x, y, night, prism, rectPts) {
  const K = 0.8, poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); };
  ctx.fillStyle = '#9aa1a8'; ctx.beginPath(); ctx.ellipse(x, y, LIB.rx - 1, LIB.ry - 1, 0, 0, 7); ctx.fill(); // the paved oval
  ctx.fillStyle = '#e2e7ec'; ctx.beginPath(); ctx.ellipse(x, y - 0.1, LIB.rx - 1.6, LIB.ry - 1.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d4dbe2'; ctx.beginPath(); ctx.ellipse(x, y - 0.5, 8, 5.5, 0, 0, 7); ctx.fill(); // the snowed mound
  ctx.fillStyle = '#eef2f6'; ctx.beginPath(); ctx.ellipse(x - 0.5, y - 1.1, 6.5, 4.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(40,50,70,.2)'; ctx.beginPath(); ctx.moveTo(x - 4, y + 1); ctx.lineTo(x + 4, y + 1); ctx.lineTo(x + 9, y - 2.5); ctx.lineTo(x + 1, y - 2.5); ctx.fill();
  const g = y - 1.0 * K; // the pedestal: 7.5 m long, 2 m high at the back, 3.4 m at the front (west)
  const zb = 2.0, zf = 3.4, x0 = x - 3.6, x1 = x + 3.6, d = 0.9;
  poly([x0, g + d, x1, g + d, x1, g + d - zb * K, x0, g + d - zf * K], '#8d9196'); // the south face
  poly([x0, g + d - zf * K, x1, g + d - zb * K, x1 + 0.3, g - d - zb * K, x0 + 0.3, g - d - zf * K], '#a2a7ac'); // the sloping top
  poly([x0 - 0.7, g + d, x0, g + d, x0, g + d - zf * K, x0 - 0.5, g + d - zf * K + 0.3], '#a3a8ad');
  ctx.fillStyle = 'rgba(30,35,40,.25)'; ctx.fillRect(x - 1.6, g + d - 1.6 * K, 3.2, 0.12);
  // the T-34 tilted nose-up on the slope
  ctx.save(); ctx.translate(x, g - 0.2 - 2.7 * K); ctx.rotate(0.15); ctx.scale(1.1, 1.1);
  const G = night > 0.5 ? '#2e3d30' : '#3e5a40', Gd = night > 0.5 ? '#222c23' : '#2d4230', Gl = night > 0.5 ? '#3c4e3e' : '#557a58';
  poly([-3, 0, 3, 0, 3.3, -0.55, 2.6, -1.1, -2.7, -1.1, -3.3, -0.5], '#2b2d2c'); // the tracks
  ctx.fillStyle = '#4a4d4a'; for (let i = -2.4; i <= 2.5; i += 0.97) { ctx.beginPath(); ctx.arc(i, -0.55, 0.38, 0, 7); ctx.fill(); }
  poly([-3.1, -1.05, 3.1, -1.05, 2.6, -1.75, -2.9, -1.75], G); // the hull
  poly([-2.9, -1.75, 2.6, -1.75, 2.4, -1.9, -2.7, -1.9], Gl);
  poly([-1.4, -1.85, 1.0, -1.85, 0.8, -2.65, -1.1, -2.7], Gd); // the turret
  poly([-1.1, -2.7, 0.8, -2.65, 0.6, -2.8, -0.9, -2.85], Gl);
  ctx.fillStyle = Gd; ctx.save(); ctx.translate(-1.2, -2.3); ctx.rotate(0.12); ctx.fillRect(-4.2, -0.11, 4.2, 0.22); ctx.restore(); // the gun up to the west
  ctx.fillStyle = '#f0f2f4'; ctx.font = 'bold 0.55px Arial'; ctx.fillText('23', -0.3, -2.1);
  ctx.fillStyle = 'rgba(240,244,248,.85)'; ctx.fillRect(-2.8, -1.95, 5.2, 0.14); ctx.fillRect(-1.0, -2.92, 1.6, 0.12); // snow on the hull and turret
  ctx.restore();
}
