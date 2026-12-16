// Landmarks modelled after photos of the real buildings (sources in the comments). Each one replaces the
// generic facade: own walls, cladding, canopies, signs, roof and grounds.
import { K, P, quad, fq, box, shade } from './facade.js';
import { kyivOffset } from './schedule.js';
import { WEATHER } from './weather.js';

export const LM_HEIGHT = { 1: 4.6, 2: 5.2, 3: 3.6, 5: 11 };
export const LM_PAD = { 1: 9, 2: 6, 3: 14, 4: 4, 5: 8 };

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
  if (b.lm === 5) return theatre(ctx, b, walls.map(prep), s, emi);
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
      if (w === main) { const nw0 = (w.x1 + w.y1) <= (w.x1 + w.ux * w.L + w.y1 + w.uy * w.L); wallText(ctx, w, nw0 ? w.L * 0.86 : w.L * 0.14, 3.98, "McDonald's", 0.75, '#ffffff'); }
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
      // after the LIGA photo of the SW front: the tower group at the NW end, the charcoal M box about 0.35 L from it,
      // big reddish-brown louvred hats and the terrace on the SE half, "McDonald's" on the dark fascia near the SE end
      const nw0 = (w.x1 + w.y1) <= (w.x1 + w.ux * w.L + w.y1 + w.uy * w.L), tf = t => nw0 ? t : w.L - t;
      const M = (a, c) => { const u = tf(a), v = tf(c); return [Math.min(u, v), Math.max(u, v)]; };
      for (let k = 0; k < 2; k++) { // mansard hats 5.5 m wide above the parapet line
        const [h0, h1] = M(w.L * 0.5 + k * 6.5, w.L * 0.5 + k * 6.5 + 5.5); if (Math.max(h0, h1) > w.L - 0.5) continue;
        box(ctx, w, h0, h1, 3.0, 5.3, 1.3, shade('#7a3e2c', L), shade('#62301f', L), '#eef2f5');
        if (s >= 4) for (let q = h0 + 0.2; q < h1; q += 0.35) fq(ctx, 'rgba(0,0,0,.28)', w, q, q + 0.09, 3.05, 5.25, 1.3);
      }
      const tc = tf(w.L * 0.35);                                               // entrance under the M box: glass doors, white canopy
      fq(ctx, '#2e3134', w, tc - 1.1, tc + 1.1, 0, 2.6); fq(ctx, '#7c97a6', w, tc - 1.0, tc + 1.0, 0.05, 2.5); fq(ctx, '#2e3134', w, tc - 0.03, tc + 0.03, 0, 2.5);
      box(ctx, w, tc - 1.5, tc + 1.5, 2.65, 2.85, 1.4, '#f1f3f4', '#d9dcde', '#f6f8fa');
      box(ctx, w, tc - 1.7, tc + 1.7, 2.9, H + 1.0, 0.35, shade('#26282b', L), shade('#1c1e20', L), '#eef2f5'); // charcoal box 1 m above the roof
      const [mx, my] = P(w, tc, 4.25, 0.36); goldenM(ctx, mx, my, 1.35);
      wallText(ctx, w, tf(w.L * 0.86), 3.98, "McDonald's", 0.75, '#ffffff');
    }
  }
  // the NW tower group: grey vertical timber boards, a big brown louvred hipped canopy round the corner with white
  // letters and a small yellow M
  if (main && !emi) {
    const nw0 = (main.x1 + main.y1) <= (main.x1 + main.ux * main.L + main.y1 + main.uy * main.L);
    const W = Math.min(4.2, main.L * 0.18), T0 = nw0 ? 0 : main.L - W, T1 = T0 + W, TH = 6.6, L = lightOf(main);
    box(ctx, main, T0, T1, 0, TH, 0.6, shade('#8f9295', L), shade('#76797c', L), '#eef2f5');
    if (s >= 4) for (let t = T0 + 0.2; t < T1; t += 0.28) fq(ctx, 'rgba(0,0,0,.14)', main, t, t + 0.06, 0, TH, 0.6);
    const c0 = nw0 ? T1 : T0 - 5.5, c1 = nw0 ? T1 + 5.5 : T0;                // the louvred canopy next to the tower
    box(ctx, main, c0, c1, 3.0, 5.4, 1.4, shade('#7a3e2c', L), shade('#62301f', L), '#eef2f5');
    if (s >= 4) for (let q = c0 + 0.2; q < c1; q += 0.35) fq(ctx, 'rgba(0,0,0,.28)', main, q, q + 0.09, 3.05, 5.35, 1.4);
    wallText(ctx, main, (c0 + c1) / 2, 4.1, "McDonald's", 0.6, '#ffffff', true, 1.45);
    const [mx, my] = P(main, (T0 + T1) / 2, 5.6, 0.62); goldenM(ctx, mx, my, 0.8);
  }
  if (!emi) {
    flatRoofTop(ctx, b, H, '#5b5e62');
    const c = centroid(b.rings[0]);
    ctx.fillStyle = '#9ea4aa'; ctx.fillRect(c.x - 1.4, c.y - (H + 0.9) * K, 2.8, 0.9 * K); ctx.fillStyle = '#eef2f5'; ctx.fillRect(c.x - 1.4, c.y - (H + 0.95) * K, 2.8, 0.25);
    // the terrace along the SE half of the front, dark metal railings, furniture taken in for winter
    if (main && s >= 2) {
      const nw0 = (main.x1 + main.y1) <= (main.x1 + main.ux * main.L + main.y1 + main.uy * main.L);
      const D = 4.5, t0 = nw0 ? main.L * 0.55 : main.L * 0.08, t1 = nw0 ? main.L * 0.92 : main.L * 0.45;
      const a = P(main, t0, 0, 0.3), bb = P(main, t1, 0, 0.3), c2 = P(main, t1, 0, D), d = P(main, t0, 0, D);
      ctx.fillStyle = '#dfe6ec'; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...bb); ctx.lineTo(...c2); ctx.lineTo(...d); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2c2f33'; ctx.lineWidth = 0.08;
      for (const z of [0.45, 0.95]) { ctx.beginPath(); for (const [t, dd] of [[t0, 0.3], [t0, D], [t1, D], [t1, 0.3]]) { const q = P(main, t, z, dd); ctx.lineTo(q[0], q[1]); } ctx.stroke(); }
      ctx.fillStyle = '#2c2f33'; for (let t = t0; t <= t1 + 0.01; t += (t1 - t0) / 6) { const q = P(main, t, 0, D); ctx.fillRect(q[0] - 0.05, q[1] - 0.95 * K, 0.1, 0.95 * K); }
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
  for (const w of walls) { if (w.inner) continue; const dx = b.lmAt.x - w.x1, dy = b.lmAt.y - w.y1, t = dx * w.ux + dy * w.uy, d = Math.abs(dx * w.nx + dy * w.ny); if (t > -12 && t < w.L + 12 && w.L > 10 && (!best || d < best.d)) best = { w, t: Math.max(8, Math.min(w.L - 8, t)), d }; }
  if (!best || best.d > 45) return; // the unit faces the street: put it on the nearest wall the viewer sees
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
  const Rp = Math.sqrt(Math.abs(area) / 2 / Math.PI), Hp = 3.6;
  // pavilion: a cylinder of glass and blue poster panels
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    if (Math.sin((a0 + a1) / 2) < -0.05) continue; // only the front half shows
    const x0 = c.x + Math.cos(a0) * Rp, y0 = c.y + Math.sin(a0) * Rp, x1 = c.x + Math.cos(a1) * Rp, y1 = c.y + Math.sin(a1) * Rp;
    const L = 0.75 + 0.25 * Math.sin((a0 + a1) / 2) - 0.1 * Math.cos((a0 + a1) / 2);
    if (emi) { // night: only the glazed doors and a few lit poster boxes glow, inset in their panel
      if ((i % 7 !== 3 && i % 4 !== 1) || Math.sin((a0 + a1) / 2) < 0.6) continue;
      const ix0 = x0 + (x1 - x0) * 0.2, iy0 = y0 + (y1 - y0) * 0.2, ix1 = x0 + (x1 - x0) * 0.8, iy1 = y0 + (y1 - y0) * 0.8;
      ctx.fillStyle = i % 7 === 3 ? 'rgba(255,214,150,.8)' : 'rgba(150,200,255,.55)';
      ctx.beginPath(); ctx.moveTo(ix0, iy0 - 0.3 * K); ctx.lineTo(ix1, iy1 - 0.3 * K); ctx.lineTo(ix1, iy1 - 2.6 * K); ctx.lineTo(ix0, iy0 - 2.6 * K); ctx.closePath(); ctx.fill();
      continue;
    }
    ctx.fillStyle = shade(i % 2 === 0 ? '#e8ecef' : i % 7 === 3 ? '#4f6f82' : '#2f6db5', L); // white pilasters, blue poster panels, glazed doors
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - Hp * K); ctx.lineTo(x0, y0 - Hp * K); ctx.closePath(); ctx.fill();
  }
  drawClockDial(ctx, b, emi);
  return true;
}
export function drawClockDial(ctx, b, emi) {
  // after the Wikimedia photos and the satellite: the dial faces east, toward просп. Металургів; 12 and the LED board
  // are at the high west edge, tilted about 11°, and every label reads from the road; winter dress: dark green, snowflakes
  const r = b.rings[0], c = centroid(r), Hp = 3.6, R = 11, tilt = 0.19, ct = Math.cos(tilt), st = Math.sin(tilt);
  // a point on the dial: clock angle a (clockwise from 12), radius rr; 12 is west, 3 is north (as seen from the road)
  const dial = (a, rr, lift = 0) => { const u = Math.cos(a) * rr, v = Math.sin(a) * rr, z = Hp + 0.6 + (u + R) * st + lift; return [c.x - u * ct, c.y - v - z * K]; };
  const road = (x, y, f) => { ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2); f(); ctx.restore(); }; // "up" points west
  const ring = (rr, lift = 0) => { ctx.beginPath(); for (let k = 0; k <= 64; k++) ctx.lineTo(...dial(k / 64 * Math.PI * 2, rr, lift)); ctx.closePath(); };
  if (!emi) {
    const ms = Date.now(), now = new Date(ms + kyivOffset(ms) * 60000);
    // the 9 m LED board on two posts above the high (west) edge, facing the road: date, time and the real temperature
    { const zb = Hp + 0.6 + 2 * R * st, top = zb + 2.2, bx = c.x - R * ct - 2.3, Y = v => c.y + v - top * K;
      ctx.fillStyle = '#5f656a'; for (const v of [-3.6, 3.6]) ctx.fillRect(bx - 0.09, Y(v), 0.18, (top - zb + 0.6) * K);
      ctx.fillStyle = '#2a2f33'; ctx.fillRect(bx - 0.85, Y(-4.6), 1.7, 9.2);
      ctx.fillStyle = '#111417'; ctx.fillRect(bx - 0.75, Y(-4.5), 1.5, 9);
      const t = Math.round(WEATHER.t ?? 0), dt = `${String(now.getUTCDate()).padStart(2, '0')}.${String(now.getUTCMonth() + 1).padStart(2, '0')}  ${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}  ${t > 0 ? '+' : ''}${t}°C`;
      road(bx, Y(0), () => { ctx.fillStyle = '#ff8a2a'; ctx.font = 'bold 0.85px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(dt, 0, 0); }); }
    ctx.fillStyle = '#7d8388'; ring(R + 0.6); ctx.fill();             // grey rim fascia, 0.6 m
    ctx.fillStyle = '#1d3326'; ring(R); ctx.fill();                   // winter dial: near-black green
    ctx.fillStyle = 'rgba(240,245,250,.18)'; ring(R); ctx.fill();     // a dusting of snow
    ctx.fillStyle = '#f4f8fb';                                        // white snowflake motifs
    for (let k = 0; k < 26; k++) { const a = k * 2.399, rr = 2.2 + ((k * 37) % 80) / 10; const [x, y] = dial(a, rr, 0.05); ctx.fillRect(x - 0.35, y - 0.06, 0.7, 0.12); ctx.fillRect(x - 0.06, y - 0.3, 0.12, 0.6); ctx.fillRect(x - 0.22, y - 0.22, 0.12, 0.12); ctx.fillRect(x + 0.1, y + 0.1, 0.12, 0.12); }
    ctx.strokeStyle = '#2f5f9e'; ctx.lineWidth = 0.14; ring(R - 0.4, 0.1); ctx.stroke();         // blue garland
    ctx.strokeStyle = '#2c5a3c'; ctx.lineWidth = 0.3; ring(7, 0.3); ctx.stroke();                // monorail ring for the hands
    for (let h = 0; h < 12; h++) {                                    // 3D yellow numerals 12/3/6/9, yellow pucks between
      const a = h / 12 * Math.PI * 2, [x, y] = dial(a, R - 1.6, 0);
      if (h % 3 === 0) {
        const tx = String(h || 12); ctx.font = 'bold 2.4px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        road(x, y, () => { ctx.fillStyle = '#a88a00'; ctx.fillText(tx, 0.12, 0.1); ctx.fillStyle = '#ffd200'; ctx.fillText(tx, 0, -0.25); });
      } else {
        ctx.fillStyle = '#b39300'; ctx.beginPath(); ctx.ellipse(x, y, 0.65, 0.55, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffd200'; ctx.beginPath(); ctx.ellipse(x, y - 0.3, 0.65, 0.55, 0, 0, 7); ctx.fill();
      }
    }
    // the city arms: a white-bordered shield below the hub (toward 6)
    { const [x, y] = dial(Math.PI, 2.6, 0.2); road(x, y, () => { ctx.fillStyle = '#ffffff'; ctx.fillRect(-1.25, -1.5, 2.5, 2.6); ctx.fillStyle = '#2f8a3a'; ctx.fillRect(-1.05, -1.3, 1.05, 2.0); ctx.fillStyle = '#c42f2f'; ctx.fillRect(0, -1.3, 1.05, 2.0); }); }
    // white box hands showing the real time in Kryvyi Rih
    const hand = (ang, len, wid) => { ctx.fillStyle = '#f6f6f2'; ctx.beginPath(); ctx.moveTo(...dial(ang - Math.PI / 2, wid, 0.6)); ctx.lineTo(...dial(ang, len, 0.6)); ctx.lineTo(...dial(ang + Math.PI / 2, wid, 0.6)); ctx.lineTo(...dial(ang + Math.PI, 1.2, 0.6)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 0.06; ctx.stroke(); };
    hand(((now.getUTCHours() % 12) + now.getUTCMinutes() / 60) / 12 * Math.PI * 2, 7.6, 0.6);
    hand((now.getUTCMinutes() + now.getUTCSeconds() / 60) / 60 * Math.PI * 2, 10.2, 0.45);
    { const [x, y] = dial(0, 0, 0.7); ctx.fillStyle = '#d9dcde'; ctx.beginPath(); ctx.ellipse(x, y, 0.5, 0.45, 0, 0, 7); ctx.fill(); }
  } else {
    ctx.strokeStyle = '#ff2a2a'; ctx.lineWidth = 0.2; ring(R + 0.6, 0.05); ctx.stroke();       // red LED strip along the rim
    for (let k = 0; k < 64; k++) { const [x, y] = dial(k / 64 * Math.PI * 2, R - 0.4, 0.15); ctx.fillStyle = ['#7ad0ff', '#ffffff'][k % 2]; ctx.fillRect(x - 0.1, y - 0.1, 0.2, 0.2); } // blue garland lights
  }
}

// ------------------------------------------------------------------ Театр ім. Т. Шевченка, Поштовий просп. 23
// After the 2021 renovation photos (informator, Wikimedia) and the satellite: a grey-blue stucco hall under a long
// gabled roof, its pediment at the east end over the avenue with a two-storey arched loggia under it; round white
// columns along the front either side of the arch and down the long south side; a white cornice; the low wings
// behind under flat roofs.
const THR = { A: [10568, 23766], B: [10622, 23783], C: [10610, 23818], D: [10557, 23800] }; // the hall under the gable
function theatre(ctx, b, walls, s, emi) {
  const H = 11, CT = 9.6, D = 2.6;
  const front = walls.find(w => !w.inner && w.L > 25 && w.ny < 0.6 && w.nx > 0.6); // the east front
  const side = walls.find(w => !w.inner && w.L > 40 && w.ny > 0.85); // the long south side
  const midT = front ? front.L / 2 : 0, archW = 4.2;
  const cols = (t0, t1) => { const n = Math.max(1, Math.round((t1 - t0) / 4.4)), out = []; for (let i = 0; i <= n; i++) out.push(t0 + (t1 - t0) * i / n); return out; };
  const runs = w => w === side ? [[2, side.L - 2]] : w === front ? [[1.5, midT - archW - 1.6], [midT + archW + 1.6, front.L - 1.5]] : null;
  if (emi) {
    for (const w of walls) if (!w.inner) {
      const rr = runs(w);
      if (rr) { for (const [t0, t1] of rr) { const c = cols(t0, t1); for (let i = 0; i + 1 < c.length; i++) { const m = (c[i] + c[i + 1]) / 2; fq(ctx, 'rgba(255,214,150,.7)', w, m - 0.6, m + 0.6, 1.4, 7.0); } } continue; }
      for (let t = 2; t + 1.4 < w.L; t += 4.4) fq(ctx, 'rgba(255,214,150,.75)', w, t, t + 1.4, 1.4, 7.4);
    }
    if (front) { ctx.fillStyle = 'rgba(255,214,150,.85)'; arch(ctx, front, midT, archW - 0.6, 0.6, 8.4, 0.05); ctx.fill(); }
    return true;
  }
  for (const w of walls) {
    const L = lightOf(w);
    fq(ctx, shade(w.inner ? '#a5acb0' : '#aab3b8', L), w, 0, w.L, 0, H);
    fq(ctx, shade('#8b8f90', L), w, 0, w.L, 0, 0.8); // the plinth
    if (!w.inner && runs(w)) { for (const [t0, t1] of runs(w)) { const c = cols(t0, t1); for (let i = 0; i + 1 < c.length; i++) { const m = (c[i] + c[i + 1]) / 2; fq(ctx, '#56606b', w, m - 0.6, m + 0.6, 1.4, 7.0); } } }
    else if (!w.inner) for (let t = 2; t + 1.4 < w.L; t += 4.4) { // tall windows
      fq(ctx, '#56606b', w, t, t + 1.4, 1.4, 7.4); fq(ctx, shade('#eeeae2', L), w, t - 0.15, t + 1.55, 7.4, 7.7);
      if (s >= 4) fq(ctx, '#7c8a96', w, t + 0.15, t + 0.55, 4.4, 7.3);
    }
    fq(ctx, shade('#eeeae2', L), w, 0, w.L, CT, H); // the white entablature
    fq(ctx, '#f2f6f9', w, 0, w.L, H - 0.05, H + 0.15, 0.05);
  }
  const colonnade = (w, ranges) => {
    const L = lightOf(w);
    for (const [t0, t1] of ranges) {
      box(ctx, w, t0 - 0.6, t1 + 0.6, 0, 0.75, D + 1.4, shade('#9a9ea0', L), shade('#83878a', L), '#dfe5ea'); // the steps
      for (const t of cols(t0, t1)) {
        box(ctx, w, t - 0.45, t + 0.45, 0.75, CT - 0.5, D, shade('#f3f0e8', L), shade('#cfcac0', L), null);
        if (s >= 4) fq(ctx, shade('#ffffff', L), w, t - 0.3, t - 0.1, 0.8, CT - 0.6, D + 0.01);
        box(ctx, w, t - 0.6, t + 0.6, CT - 0.5, CT, D + 0.1, shade('#e9e4da', L), shade('#c8c2b6', L), null); // the capital
      }
      box(ctx, w, t0 - 0.7, t1 + 0.7, CT, H, D + 0.25, shade('#eeeae2', L), shade('#cbc5ba', L), '#eef2f5'); // the entablature on the columns
    }
  };
  // the gabled hall roof: ridge from the west to the east end, the pediment on the east
  const z = H * K, R = 4.8 * K, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const { A, B, C, D: Dd } = THR, rW = mid(A, Dd), rE = mid(B, C);
  const tri = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); for (const [x, y, h] of pts) ctx.lineTo(x, y - h); ctx.closePath(); ctx.fill(); };
  flatRoofTop(ctx, b, H, '#6f7368');
  tri([[...A, z], [...B, z], [...rE, z + R], [...rW, z + R]], '#7d8276'); // the north slope
  tri([[...A, z], [...rW, z + R], [...Dd, z]], '#5f6359');
  tri([[...Dd, z], [...C, z], [...rE, z + R], [...rW, z + R]], '#696e63'); // the south slope
  ctx.save(); ctx.beginPath(); for (const [x, y, h] of [[...Dd, z], [...C, z], [...rE, z + R], [...rW, z + R]]) ctx.lineTo(x, y - h); ctx.closePath(); ctx.clip();
  ctx.strokeStyle = 'rgba(238,242,246,.55)'; ctx.lineWidth = 0.35; ctx.beginPath(); // snow caught along the standing seams
  for (let i = 1; i < 24; i++) { const f = i / 24, x0 = Dd[0] + (C[0] - Dd[0]) * f, y0 = Dd[1] + (C[1] - Dd[1]) * f - z, x1 = rW[0] + (rE[0] - rW[0]) * f, y1 = rW[1] + (rE[1] - rW[1]) * f - z - R; ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); }
  ctx.stroke(); ctx.fillStyle = 'rgba(238,242,246,.85)'; ctx.beginPath(); for (const [x, y, h] of [[...Dd, z + 0.6], [...C, z + 0.6], [...C, z], [...Dd, z]]) ctx.lineTo(x, y - h); ctx.fill(); ctx.restore(); // and along the eaves
  if (side) colonnade(side, [[2, side.L - 2]]);
  if (front) {
    colonnade(front, [[1.5, midT - archW - 1.6], [midT + archW + 1.6, front.L - 1.5]]);
    const L = lightOf(front);
    box(ctx, front, midT - archW - 1.2, midT + archW + 1.2, 0, H + 0.6, 1.2, shade('#b3bbc0', L), shade('#9aa2a7', L), null); // the arch block
    ctx.fillStyle = '#e9e4da'; arch(ctx, front, midT, archW, 0.6, 9.0, 1.21); ctx.fill();
    ctx.fillStyle = '#39424c'; arch(ctx, front, midT, archW - 0.5, 0.6, 8.5, 1.22); ctx.fill(); // the deep loggia
    ctx.fillStyle = '#6c7c8c'; arch(ctx, front, midT, archW - 1.4, 2.6, 7.6, 1.23); ctx.fill(); // its glazing
    if (s >= 4) { ctx.strokeStyle = 'rgba(30,36,44,.5)'; ctx.lineWidth = 0.1; ctx.beginPath(); for (let k = -2; k <= 2; k++) { const q0 = P(front, midT + k * 1.1, 2.6, 1.24), q1 = P(front, midT + k * 1.1, 6.6 - Math.abs(k) * 0.5, 1.24); ctx.moveTo(...q0); ctx.lineTo(...q1); } ctx.stroke(); }
    fq(ctx, '#2c3035', front, midT - 1.4, midT + 1.4, 0.6, 3.0, 1.25); // the doors
    // the pediment: the east gable over the front
    tri([[...B, z], [...C, z], [...rE, z + R]], shade('#b7bfc4', L));
    ctx.strokeStyle = '#efebe3'; ctx.lineWidth = 0.35; ctx.beginPath(); for (const [x, y, h] of [[...B, z], [...rE, z + R], [...C, z]]) ctx.lineTo(x, y - h); ctx.closePath(); ctx.stroke();
    const c = P(front, midT, H + 2.4, 0.1); ctx.fillStyle = '#e9e4da'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 1.0, 0.8, 0, 0, 7); ctx.fill(); // the cartouche
  }
  return true;
}
function arch(ctx, w, tc, r, z0, z1, d) { // a round-headed opening, spring line at z1 - r
  ctx.beginPath(); const zs = z1 - r;
  const a = P(w, tc - r, z0, d); ctx.moveTo(...a);
  for (let i = 0; i <= 16; i++) { const an = Math.PI - Math.PI * i / 16, q = P(w, tc + Math.cos(an) * r, zs + Math.sin(an) * r, d); ctx.lineTo(...q); }
  const e = P(w, tc + r, z0, d); ctx.lineTo(...e); ctx.closePath();
}
