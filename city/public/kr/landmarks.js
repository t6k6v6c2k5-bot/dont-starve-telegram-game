// Landmarks modelled after photos of the real buildings (sources in the comments). Each one replaces the
// generic facade: own walls, cladding, canopies, signs, roof and grounds.
import { K, P, quad, fq, box, shade } from './facade.js';

export const LM_HEIGHT = { 1: 4.6, 2: 5.2, 3: 4.2 };
export const LM_PAD = { 1: 9, 2: 6, 3: 14, 4: 4 };

const prep = w => Object.assign({}, w, { ux: (w.x2 - w.x1) / w.L, uy: (w.y2 - w.y1) / w.L });
const lightOf = w => 0.74 + 0.26 * (w.ny * 0.9 - w.nx * 0.45);
// text written on a wall (readable: visible walls run right-to-left, so write from the far end)
function wallText(ctx, w, tc, z, text, h, col, bold = true, d = 0.05) {
  ctx.save();
  const flip = w.ux < 0, ax = flip ? -w.ux : w.ux, ay = flip ? -w.uy : w.uy;
  const [ox, oy] = P(w, tc, z, d);
  ctx.transform(ax, ay, 0, K, ox, oy);
  ctx.font = `${bold ? 'bold ' : ''}${h}px Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = col; ctx.fillText(text, 0, 0);
  ctx.restore();
}
function goldenM(ctx, x, y, h, col = '#ffc72c') { // the golden arches as two humps
  ctx.strokeStyle = col; ctx.lineWidth = h * 0.18; ctx.lineCap = 'butt'; ctx.beginPath();
  ctx.moveTo(x - h * 0.5, y + h * 0.5); ctx.bezierCurveTo(x - h * 0.5, y - h * 0.65, x - h * 0.02, y - h * 0.65, x, y + h * 0.15);
  ctx.bezierCurveTo(x + h * 0.02, y - h * 0.65, x + h * 0.5, y - h * 0.65, x + h * 0.5, y + h * 0.5); ctx.stroke();
}
function flatRoofTop(ctx, b, z, col, snow = '#e8edf2') {
  const r = b.rings[0];
  ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < r.length; i += 2) ctx.lineTo(r[i], r[i + 1] - z * K); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = snow; ctx.beginPath(); for (let i = 0; i < r.length; i += 2) ctx.lineTo(r[i], r[i + 1] - z * K + 0.35); ctx.closePath(); ctx.fill();
  ctx.restore();
}
const longest = walls => walls.filter(w => !w.inner).reduce((a, w) => (!a || w.L * (0.4 + w.ny) > a.L * (0.4 + a.ny) ? w : a), null);

export function drawLandmark(ctx, b, walls, s, emi) {
  if (b.lm === 1) return mcdUniversytetskyi(ctx, b, walls.map(prep), s, emi);
  if (b.lm === 2) return mcdSpaska(ctx, b, walls.map(prep), s, emi);
  if (b.lm === 3) return flowerClock(ctx, b, s, emi);
  return false;
}
export function drawLandmarkOverlay(ctx, b, walls, s, emi) {
  if (b.lm === 4 && b.lmAt) kfcDrive(ctx, b, walls.map(prep), s, emi);
}

// ------------------------------------------------------------------ McDonald's, Університетський просп. 2
// Reopened 1 June 2023 (McDonald's Ukraine newsroom; LIGA, veskr photos): long low pavilion, brown wood-look
// panels with big dark-framed glazing, dark grey fascia with white "McDonald's", white box with the yellow M
// over the door, sloped brown louvred hats, a taller grey timber corner tower, a fenced front terrace.
function mcdUniversytetskyi(ctx, b, walls, s, emi) {
  const H = 4.6, main = longest(walls);
  for (const w of walls) {
    const L = lightOf(w);
    if (emi) { // the dining hall lit up, signs glowing
      for (let t = 1; t + 2.2 < w.L; t += 3.2) fq(ctx, '#ffe2a8', w, t, t + 2.2, 0.5, 3.0);
      if (w === main) { wallText(ctx, w, w.L * 0.78, 3.95, "McDonald's", 0.8, '#ffffff'); }
      continue;
    }
    fq(ctx, shade('#8c5a3a', L), w, 0, w.L, 0, 3.4);                       // wood-look panels
    if (s >= 4) { ctx.fillStyle = 'rgba(40,20,10,.18)'; for (let t = 0.3; t < w.L; t += 0.35) { ctx.beginPath(); quad(ctx, w, t, t + 0.05, 0.2, 3.4); ctx.fill(); } }
    for (let t = 1; t + 2.2 < w.L; t += 3.2) {                               // big dark-framed windows
      fq(ctx, '#2e3134', w, t, t + 2.2, 0.35, 3.05);
      fq(ctx, '#55707f', w, t + 0.08, t + 2.12, 0.43, 2.97);
      if (s >= 4) { fq(ctx, '#7c97a6', w, t + 0.1, t + 0.7, 1.6, 2.95); fq(ctx, '#2e3134', w, t + 1.08, t + 1.12, 0.43, 2.97); }
    }
    fq(ctx, shade('#3a3d40', L), w, 0, w.L, 3.4, H);                          // dark grey fascia
    fq(ctx, '#f2f6f9', w, 0, w.L, H - 0.05, H + 0.12, 0.05);                   // snow on the coping
    fq(ctx, 'rgba(25,30,40,.14)', w, 0, w.L, 0, 0.4);
    if (w === main && w.L > 10) {
      for (let t = 2; t + 5 < w.L * 0.62; t += 7) {                            // sloped louvred hats
        box(ctx, w, t, t + 5, 3.0, 3.35, 1.0, shade('#6e4535', L), shade('#5a382b', L), '#eef2f5');
        if (s >= 4) for (let k = t + 0.25; k < t + 5; k += 0.4) fq(ctx, 'rgba(0,0,0,.25)', w, k, k + 0.08, 3.0, 3.35, 1.0);
      }
      const tc = w.L * 0.5;                                                    // entrance: glass doors, white box with the M
      fq(ctx, '#2e3134', w, tc - 1.1, tc + 1.1, 0, 2.6); fq(ctx, '#7c97a6', w, tc - 1.0, tc + 1.0, 0.05, 2.5); fq(ctx, '#2e3134', w, tc - 0.03, tc + 0.03, 0, 2.5);
      box(ctx, w, tc - 1.6, tc + 1.6, 3.2, 5.6, 0.3, shade('#e9ecee', L), shade('#cfd3d6', L), '#f4f7fa');
      const [mx, my] = P(w, tc, 4.45, 0.32); goldenM(ctx, mx, my, 1.3);
      wallText(ctx, w, w.L * 0.8, 3.98, "McDonald's", 0.75, '#ffffff');
    }
  }
  // corner tower of vertical grey timber boards with its own sloped hat and sign (left end of the long front)
  if (main && !emi) {
    const T0 = 0, T1 = Math.min(4.2, main.L * 0.18), TH = 6.6, L = lightOf(main);
    box(ctx, main, T0, T1, 0, TH, 0.6, shade('#8f9295', L), shade('#76797c', L), '#eef2f5');
    if (s >= 4) for (let t = T0 + 0.2; t < T1; t += 0.28) fq(ctx, 'rgba(0,0,0,.14)', main, t, t + 0.06, 0, TH, 0.6);
    box(ctx, main, T0 - 0.3, T1 + 0.3, TH, TH + 0.35, 1.2, shade('#6e4535', L), shade('#5a382b', L), '#eef2f5');
    const [mx, my] = P(main, (T0 + T1) / 2, 5.4, 0.62); goldenM(ctx, mx, my, 1.0);
  }
  if (!emi) {
    flatRoofTop(ctx, b, H, '#5b5e62');
    // roof plant behind the parapet
    const c = centroid(b.rings[0]);
    ctx.fillStyle = '#9ea4aa'; ctx.fillRect(c.x - 1.4, c.y - (H + 0.9) * K, 2.8, 0.9 * K); ctx.fillStyle = '#eef2f5'; ctx.fillRect(c.x - 1.4, c.y - (H + 0.95) * K, 2.8, 0.25);
    // fenced terrace in front of the long side: light wood slats between orange-brown posts, furniture taken in for winter
    if (main && s >= 2) {
      const D = 4.5, t0 = main.L * 0.22, t1 = main.L * 0.46;
      const a = P(main, t0, 0, 0.3), bb = P(main, t1, 0, 0.3), c2 = P(main, t1, 0, D), d = P(main, t0, 0, D);
      ctx.fillStyle = '#dfe6ec'; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...bb); ctx.lineTo(...c2); ctx.lineTo(...d); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c9a77c'; ctx.lineWidth = 0.12;
      for (const z of [0.35, 0.65, 0.95]) { ctx.beginPath(); for (const [t, dd] of [[t0, 0.3], [t0, D], [t1, D], [t1, 0.3]]) { const q = P(main, t, z, dd); ctx.lineTo(q[0], q[1]); } ctx.stroke(); }
      ctx.fillStyle = '#b5652e'; for (const [t, dd] of [[t0, D], [t1, D], [(t0 + t1) / 2, D], [t0, D / 2], [t1, D / 2]]) { const q = P(main, t, 0, dd); ctx.fillRect(q[0] - 0.07, q[1] - 1.1 * K, 0.14, 1.1 * K); }
      // black-and-white lamp posts
      for (const t of [t0 - 2, t1 + 3]) { const q = P(main, t, 0, D + 1.5); ctx.fillStyle = '#1e1e1e'; ctx.fillRect(q[0] - 0.08, q[1] - 4 * K, 0.16, 4 * K); ctx.fillStyle = '#f2f2f2'; ctx.fillRect(q[0] - 0.08, q[1] - 2.6 * K, 0.16, 0.5); ctx.fillRect(q[0] - 0.25, q[1] - 4 * K - 0.25, 0.5, 0.3); }
    }
  }
  return true;
}

// ------------------------------------------------------------------ McDonald's #2, Спаська × просп. 200-річчя КР
// Building finished Nov 2024 (veskr, krivbass.city photos); opening not confirmed, so no signage is drawn.
// Dark green standing-seam sloped fascia alternating with white panels, terracotta louvred brise-soleil,
// orange-brown wood-look lower walls, copper corner fins, full-height glazing in anthracite frames, stone end wall.
function mcdSpaska(ctx, b, walls, s, emi) {
  const H = 5.2, main = longest(walls);
  for (const w of walls) {
    const L = lightOf(w);
    if (emi) continue; // not open yet: dark at night
    const end = w !== main && w.L < 20;
    if (end) { fq(ctx, shade('#8d8f8e', L), w, 0, w.L, 0, H); if (s >= 4) { ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let z = 0.3; z < H; z += 0.3) { ctx.beginPath(); quad(ctx, w, 0, w.L, z, z + 0.03); ctx.fill(); } } }
    else {
      fq(ctx, shade('#b8642e', L), w, 0, w.L, 0, 3.6);
      if (s >= 4) { ctx.fillStyle = 'rgba(30,15,5,.2)'; for (let z = 0.25; z < 3.6; z += 0.25) { ctx.beginPath(); quad(ctx, w, 0, w.L, z, z + 0.03); ctx.fill(); } }
      const g0 = w.L * 0.2, g1 = w.L * 0.8; // the glazing strip
      fq(ctx, '#3b3d3f', w, g0, g1, 0, 3.6); fq(ctx, '#56707e', w, g0 + 0.1, g1 - 0.1, 0.1, 3.5);
      if (s >= 4) for (let t = g0 + 1.5; t < g1; t += 1.5) fq(ctx, '#3b3d3f', w, t - 0.04, t + 0.04, 0.1, 3.5);
      for (let t = g0; t + 2 < g1; t += 3) { // terracotta louvres angled out over the glass
        box(ctx, w, t, t + 2.6, 3.3, 3.6, 0.9, shade('#c8643a', L), shade('#a65030', L), '#eef2f5');
      }
      for (const t of [0.2, w.L - 1.4]) for (let k = 0; k < 1.2; k += 0.2) fq(ctx, shade('#c0612b', L * (k % 0.4 ? 0.85 : 1)), w, t + k, t + k + 0.12, 0, H, 0.15); // copper fins
    }
    // sloped fascia: dark green standing seam alternating with white panels
    for (let t = 0, i = 0; t < w.L; t += 3, i++) {
      const t1 = Math.min(w.L, t + 3), col = i % 3 === 2 ? '#ecece6' : '#2f5a4e';
      ctx.fillStyle = shade(col, L * 1.05); ctx.beginPath(); const a = P(w, t, 3.6, 0.4), c = P(w, t1, 3.6, 0.4), d = P(w, t1, H, 0), e = P(w, t, H, 0); ctx.moveTo(...a); ctx.lineTo(...c); ctx.lineTo(...d); ctx.lineTo(...e); ctx.closePath(); ctx.fill();
      if (col === '#ecece6') fq(ctx, '#2f5a4e', w, t + 1.2, t + 1.8, 4.1, 4.6, 0.2);
      else if (s >= 4) { ctx.fillStyle = 'rgba(0,0,0,.15)'; for (let k = t + 0.3; k < t1; k += 0.4) { ctx.beginPath(); const p1 = P(w, k, 3.6, 0.4), p2 = P(w, k, H, 0); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.lineTo(p2[0] + 0.05, p2[1]); ctx.lineTo(p1[0] + 0.05, p1[1]); ctx.fill(); } }
    }
    fq(ctx, '#f2f6f9', w, 0, w.L, H - 0.05, H + 0.1);
  }
  if (!emi) {
    flatRoofTop(ctx, b, H, '#4d5155');
    if (main) { const q = P(main, -2, 0, 4); ctx.fillStyle = '#c9ced2'; ctx.fillRect(q[0] - 0.05, q[1] - 9 * K, 0.1, 9 * K); } // flagpole
  }
  return true;
}

// ------------------------------------------------------------------ KFC Drive in Victory Plaza (opened 22.06.2024, ua-retail photo)
function kfcDrive(ctx, b, walls, s, emi) {
  let best = null;
  for (const w of walls) { if (w.inner) continue; const dx = b.lmAt.x - w.x1, dy = b.lmAt.y - w.y1, t = dx * w.ux + dy * w.uy, d = Math.abs(dx * w.nx + dy * w.ny); if (t > -3 && t < w.L + 3 && (!best || d < best.d)) best = { w, t: Math.max(4, Math.min(w.L - 4, t)), d }; }
  if (!best || best.d > 25) return;
  const { w, t } = best, L = lightOf(w), t0 = Math.max(0, t - 8), t1 = Math.min(w.L, t + 8);
  if (emi) { fq(ctx, 'rgba(255,60,70,.9)', w, t0, t1, 3.3, 4.1, 1.2); wallText(ctx, w, t, 4.75, 'KFC  DRIVE', 1.0, '#ffffff'); return; }
  fq(ctx, '#ffe9c4', w, t0 + 0.5, t1 - 0.5, 0.3, 3.1); // the restaurant glazing
  box(ctx, w, t0, t1, 3.2, 4.1, 1.2, shade('#e4002b', L), shade('#b80022', L), '#f2f6f9'); // red curved canopy band
  wallText(ctx, w, t, 4.75, 'KFC  DRIVE', 1.0, '#e4002b');
  fq(ctx, '#f4f6f8', w, t1 - 0.2, t1 + 0.9, 1.2, 6.2, 0.3); fq(ctx, '#e4002b', w, t1 - 0.1, t1 + 0.8, 1.4, 6.0, 0.32); // vertical sign on the corner
}

// ------------------------------------------------------------------ Квітковий годинник (opened 22.08.2011)
// 22 m dial tilted on the roof of a round one-storey pavilion with glass and blue poster panels; white stepped
// hands (hour 8 m, minute 12 m), the city arms at the centre, gold 12/3/6/9 and yellow discs, steel rim railing,
// green rings, an LED board over the top edge. Winter: green artificial dial, festive lights.
function centroid(r) { let x = 0, y = 0; const n = r.length / 2; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; } return { x: x / n, y: y / n }; }
function flowerClock(ctx, b, s, emi) {
  const r = b.rings[0], c = centroid(r);
  let area = 0; for (let i = 0, n = r.length / 2; i < n; i++) { const j = (i + 1) % n; area += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; }
  const Rp = Math.sqrt(Math.abs(area) / 2 / Math.PI), Hp = 4.2, R = 11, tilt = 0.42;
  // pavilion: a cylinder of glass and blue poster panels
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    if (Math.sin((a0 + a1) / 2) < -0.05) continue; // only the front half shows
    const x0 = c.x + Math.cos(a0) * Rp, y0 = c.y + Math.sin(a0) * Rp, x1 = c.x + Math.cos(a1) * Rp, y1 = c.y + Math.sin(a1) * Rp;
    const L = 0.75 + 0.25 * Math.sin((a0 + a1) / 2) - 0.1 * Math.cos((a0 + a1) / 2);
    ctx.fillStyle = emi ? (i % 3 ? '#ffe6b0' : 'rgba(0,0,0,0)') : shade(i % 3 === 0 ? '#2f6db5' : '#5d7f93', L);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - Hp * K); ctx.lineTo(x0, y0 - Hp * K); ctx.closePath(); ctx.fill();
  }
  drawClockDial(ctx, b, emi);
  return true;
}
export function drawClockDial(ctx, b, emi) {
  const r = b.rings[0], c = centroid(r), Hp = 4.2, R = 11, tilt = 0.42;
  // the tilted dial: higher at the back (north), facing the square in front
  const dial = (u, v, lift = 0) => { const z = Hp + 0.6 + (R - v) / (2 * R) * 2 * R * Math.sin(tilt) * 0.5 + lift; return [c.x + u, c.y + v * Math.cos(tilt) - z * K]; };
  const ring = (rr, lift = 0) => { ctx.beginPath(); for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2; ctx.lineTo(...dial(Math.cos(a) * rr, Math.sin(a) * rr, lift)); } ctx.closePath(); };
  if (!emi) {
    ctx.fillStyle = '#8a9095'; ring(R + 0.3); ctx.fill();              // rim edge
    ctx.fillStyle = '#5f8f4e'; ring(R); ctx.fill();                    // green artificial winter dial
    ctx.fillStyle = 'rgba(240,245,250,.35)'; ring(R); ctx.fill();      // a dusting of snow
    ctx.strokeStyle = '#3f6b3a'; ctx.lineWidth = 0.12; for (const rr of [3.2, 6.4, 9.3]) { ring(rr); ctx.stroke(); }
    ctx.strokeStyle = '#c9ced2'; ctx.lineWidth = 0.16; ring(R + 0.15, 0.7); ctx.stroke(); // steel tube railing
    for (let h = 0; h < 12; h++) { // gold numerals at 12/3/6/9, yellow discs elsewhere
      const a = h / 12 * Math.PI * 2 - Math.PI / 2, [x, y] = dial(Math.cos(a) * (R - 1.4), Math.sin(a) * (R - 1.4), 0.2);
      if (h % 3 === 0) { ctx.fillStyle = '#f2c230'; ctx.font = 'bold 1.9px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(h || 12), x, y); }
      else { ctx.fillStyle = '#ffd21f'; ctx.beginPath(); ctx.ellipse(x, y, 0.5, 0.5 * Math.cos(tilt), 0, 0, 7); ctx.fill(); }
    }
    // hands showing the real time in Kryvyi Rih
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Kyiv' }));
    const hand = (ang, len, wid) => { const a = ang - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), pa = -sa, pb = ca; ctx.fillStyle = '#f6f6f2'; ctx.beginPath(); ctx.moveTo(...dial(pa * wid, pb * wid, 0.4)); ctx.lineTo(...dial(ca * len, sa * len, 0.4)); ctx.lineTo(...dial(-pa * wid, -pb * wid, 0.4)); ctx.lineTo(...dial(-ca * 1.2, -sa * 1.2, 0.4)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.06; ctx.stroke(); };
    hand(((now.getHours() % 12) + now.getMinutes() / 60) / 12 * Math.PI * 2, 8 * 0.95, 0.55);
    hand((now.getMinutes() + now.getSeconds() / 60) / 60 * Math.PI * 2, 10.6, 0.4);
    const [ax, ay] = dial(0, 0, 0.5); // the city arms at the centre
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ax - 0.75, ay - 0.9, 1.5, 1.5); ctx.fillStyle = '#2f8a3a'; ctx.fillRect(ax - 0.6, ay - 0.75, 0.6, 1.1); ctx.fillStyle = '#c42f2f'; ctx.fillRect(ax, ay - 0.75, 0.6, 1.1);
    // LED board on a frame over the top edge
    const [bx, by] = dial(0, -R - 0.6, 1.8);
    ctx.fillStyle = '#6d7378'; ctx.fillRect(bx - 3.2, by, 0.15, 2.2); ctx.fillRect(bx + 3.05, by, 0.15, 2.2);
    ctx.fillStyle = '#111417'; ctx.fillRect(bx - 3.3, by - 1.2, 6.6, 1.4);
    ctx.fillStyle = '#ff8a2a'; ctx.font = 'bold 0.9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}  ${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}`, bx, by - 0.5);
  } else {
    for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2, [x, y] = dial(Math.cos(a) * (R + 0.15), Math.sin(a) * (R + 0.15), 0.7); ctx.fillStyle = ['#ffd27a', '#ff6b6b', '#7ad0ff', '#9dff8a'][k % 4]; ctx.fillRect(x - 0.1, y - 0.1, 0.2, 0.2); }
  }
}
