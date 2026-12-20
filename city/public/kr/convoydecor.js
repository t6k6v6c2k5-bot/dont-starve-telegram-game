// The rally cars' decorations, as on the photos of the real New Year rallies (Кривий Ріг «Вогні великого міста»,
// Дніпро «Підсвіти місто»): cars wrapped bonnet to boot in strings of small multicoloured LEDs, or outlined along every
// edge, or a net of bulbs over the bonnet and roof; tinsel round the bonnet; a plush bear, a fir, a pile of presents,
// a snowman or a giant Santa hat strapped to the roof; flags on the windows. At night the column is a river of light.
// The bulbs are laid once per car on its body (a along it, b to its right, z up; kr/cars.js ROOFS gives the shape),
// sorted by colour, and drawn per frame as a few batched fills: only the faces turned to the viewer.
import { G, S, shade, block } from './vehicles.js';

const K = 0.8;
export const PALS = [
  ['#ff3b3b', '#ffd23f', '#3bd16f', '#3fa9ff', '#ff6ad5'], // the classic multicolour string
  ['#4f7bff', '#b45cff', '#ffffff', '#3fd0ff'],            // blue and violet with white (the wrapped BMW in Dnipro)
  ['#ffe6a8'],                                            // warm white
  ['#bfe8ff', '#ffffff', '#5aa8ff'],                       // icy white and blue
  ['#ff3048', '#ffffff'],                                  // red and white, candy cane
  ['#ffcf3a', '#ff8a2a', '#fff1b8'],                       // gold
  ['#3bd16f', '#ff3b3b', '#ffd23f'],                       // green, red, gold
];
const DIM = PALS.map(p => p.map(c => shade(c, 0.32)));
const STYLES = ['wrap', 'wrap', 'outline', 'outline', 'net', 'net', 'tinsel'];
const TOYS = ['bear', 'tree', 'gifts', 'hat', 'snowman', 'tree', 'bear', 'star', 'deer', null, 'gifts', null];

// a participant's look, from the rally's seeded random (kr/convoy.js fleet)
export function makeDecor(R, first) {
  const d = { style: STYLES[R() * STYLES.length | 0], pal: R() * PALS.length | 0, mode: R() * 4 | 0, toy: TOYS[R() * TOYS.length | 0], tinsel: R() < 0.45, flags: R() < 0.35, bear: R() < 0.5 ? '#f3ece0' : '#b07a4a', tcol: R() < 0.5 ? '#e8c35a' : '#d9dee3' };
  if (d.style === 'tinsel') { d.tinsel = true; if (!d.toy) d.toy = 'gifts'; }
  if (d.toy === 'deer') d.flags = false;
  if (first) { d.santa = true; d.toy = null; d.style = 'wrap'; d.pal = 5; d.flags = false; } // Дід Мороз waves from the first car
  return d;
}

// ---- the bulbs on the body: [a, b, z, face, colour, phase] × n; face 0 top, ±1 the right/left side, 2 front, -2 back
function layBulbs(c) {
  const g = c.roof, d = c.decor, pal = PALS[d.pal], out = [];
  const front = g.front, back = g.back, sd = g.side + 0.015, belt = g.belt, hatch = g.r < -1.1;
  const aW = Math.min(front - 0.7, g.f + (g.z - belt) * 1.05), aR = Math.max(back + 0.25, g.r - (g.z - belt) * (hatch ? 0.3 : 0.8));
  const af = front - 0.8, ar = back + 0.76, arch = (a, z) => (Math.hypot(a - af, z - 0.3) < 0.44 || Math.hypot(a - ar, z - 0.3) < 0.44);
  let k = 0;
  const put = (a, b, z, face) => { out.push(a, b, z, face, 0, 0); k++; };
  const grid = (a0, a1, b0, b1, st, fz, face) => { // a patch of bulbs in rows (a staggered net)
    const na = Math.max(1, Math.round((a1 - a0) / st)), nb = Math.max(1, Math.round((b1 - b0) / st));
    for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const a = a0 + (a1 - a0) * i / na, b = b0 + (b1 - b0) * (j + (i & 1) * 0.5) / nb; if (b <= b1 + 1e-6) put(a, b, fz(a), face); }
  };
  const line = (a0, b0, z0, a1, b1, z1, st, face) => { const n = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0, z1 - z0) / st)); for (let i = 0; i <= n; i++) put(a0 + (a1 - a0) * i / n, b0 + (b1 - b0) * i / n, z0 + (z1 - z0) * i / n, face); };
  const bonZ = a => belt - 0.03 - 0.1 * (a - aW) / Math.max(0.3, front - aW), bootZ = () => belt - 0.01;
  if (d.style === 'wrap') { // all over: bonnet, roof, boot, both sides below the windows, the front and the back
    const st = 0.15;
    grid(aW + 0.04, front - 0.06, -sd + 0.08, sd - 0.08, st, bonZ, 0);
    grid(g.r + 0.02, g.f - 0.02, -g.w + 0.03, g.w - 0.03, st, () => g.z + 0.015, 0);
    grid(back + 0.06, aR - 0.04, -sd + 0.08, sd - 0.08, st, bootZ, 0);
    for (const s of [1, -1]) { const na = Math.round((front - back - 0.2) / st), nz = Math.max(2, Math.round((belt - 0.36) / 0.13)); for (let i = 0; i <= na; i++) for (let j = 0; j <= nz; j++) { const a = back + 0.1 + (front - back - 0.2) * i / na, z = 0.34 + (belt - 0.38) * (j + (i & 1) * 0.5) / nz; if (z <= belt - 0.03 && !arch(a, z)) put(a, s * sd, z, s); } }
    for (const [a, f] of [[front + 0.01, 2], [back - 0.01, -2]]) for (let j = 0; j <= 3; j++) line(a, -sd + 0.12, 0.38 + j * 0.13, a, sd - 0.12, 0.38 + j * 0.13, st, f);
  } else if (d.style === 'outline') { // every edge picked out: the belt, the sill, round the roof, the bonnet's edge, the arches
    const st = 0.17;
    for (const s of [1, -1]) {
      line(back + 0.05, s * sd, belt - 0.02, front - 0.05, s * sd, belt - 0.05, st, s);
      line(back + 0.25, s * sd, 0.36, ar - 0.46, s * sd, 0.36, st, s); line(ar + 0.46, s * sd, 0.36, af - 0.46, s * sd, 0.36, st, s); line(af + 0.46, s * sd, 0.36, front - 0.2, s * sd, 0.36, st, s);
      for (const ax of [af, ar]) for (let i = 0; i <= 6; i++) { const t = Math.PI * i / 6; put(ax + Math.cos(t) * 0.47, s * sd, 0.3 + Math.sin(t) * 0.47, s); }
      line(g.r, s * g.w, g.z + 0.01, g.f, s * g.w, g.z + 0.01, st, 0);                    // the roof's sides
      line(g.f, s * g.w, g.z, aW, s * (sd - 0.06), belt, st, 0);                         // the A pillars
      line(g.r, s * g.w, g.z, aR, s * (sd - 0.06), belt, st, 0);                         // the C pillars
    }
    line(g.f, -g.w, g.z + 0.01, g.f, g.w, g.z + 0.01, st, 0); line(g.r, -g.w, g.z + 0.01, g.r, g.w, g.z + 0.01, st, 0);
    line(front - 0.03, -sd + 0.06, belt - 0.12, front - 0.03, sd - 0.06, belt - 0.12, st, 0); // the bonnet's front edge
    line(back + 0.03, -sd + 0.06, belt - 0.02, back + 0.03, sd - 0.06, belt - 0.02, st, 0);
    line(front + 0.01, -sd + 0.1, 0.42, front + 0.01, sd - 0.1, 0.42, st, 2); line(back - 0.01, -sd + 0.1, 0.5, back - 0.01, sd - 0.1, 0.5, st, -2);
  } else if (d.style === 'net') { // a net over the bonnet and the roof (the Alfa in Dnipro), a string along the belt
    grid(aW + 0.06, front - 0.08, -sd + 0.1, sd - 0.1, 0.2, bonZ, 0);
    grid(g.r + 0.04, g.f - 0.04, -g.w + 0.05, g.w - 0.05, 0.2, () => g.z + 0.015, 0);
    for (const s of [1, -1]) line(back + 0.1, s * sd, belt - 0.04, front - 0.1, s * sd, belt - 0.06, 0.2, s);
  } else { // tinsel cars: a few bulbs round the roof only
    for (const s of [1, -1]) line(g.r, s * g.w, g.z + 0.01, g.f, s * g.w, g.z + 0.01, 0.22, 0);
  }
  // colours: neighbours differ, as on a real string; phases for the chase run along the car
  const n = out.length / 6, idx = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < n; i++) { out[i * 6 + 4] = (i * 7 + (Math.round(out[i * 6] * 6) + Math.round(out[i * 6 + 1] * 6))) % pal.length; out[i * 6 + 5] = Math.round((out[i * 6] - back) / 0.3); }
  idx.sort((p, q) => out[p * 6 + 4] - out[q * 6 + 4]);
  const B = new Float32Array(n * 6), ranges = new Int32Array(pal.length + 1);
  idx.forEach((p, i) => { for (let j = 0; j < 6; j++) B[i * 6 + j] = out[p * 6 + j]; });
  for (let i = 0, ci = 0; ci <= pal.length; ci++) { while (i < n && B[i * 6 + 4] < ci) i++; ranges[ci] = i; }
  return (c._bl = { B, ranges, n });
}
// is bulb i lit now: 0 steady with the odd twinkle, 1 a chase running down the car, 2 random sparkle, 3 colours by turns
function lit(mode, i, col, ph, t) {
  if (mode === 0) return ((i * 2654435761 + Math.floor(t * 2.3) * 40503) >>> 0) % 11 !== 0;
  if (mode === 1) return ((ph + Math.floor(t * 6)) % 4) !== 0;
  if (mode === 2) return ((i * 2654435761 ^ Math.floor(t * 4) * 2246822519) >>> 0) % 5 > 1;
  return ((col + Math.floor(t * 1.6)) & 1) === 0;
}
const visible = (c, f) => f === 0 || (f === 1 ? c.dx > 0.03 : f === -1 ? c.dx < -0.03 : f === 2 ? c.dy > 0.03 : c.dy < -0.03);

function drawBulbs(ctx, c, t, scr, night) {
  const bl = c._bl || layBulbs(c), d = c.decor, pal = PALS[d.pal], dim = DIM[d.pal], B = bl.B;
  const sz = Math.max(0.065, (scr < 12 ? 1.6 : 1.15) / scr), h = sz / 2, skip = scr < 6 ? 2 : 1, cx = c.x, cy = c.y, dx = c.dx, dy = c.dy;
  for (let ci = 0; ci < pal.length; ci++) for (let on = 0; on < 2; on++) {
    if (!on && night > 0.3) continue; // a dark bulb is lost in the night
    ctx.fillStyle = on ? pal[ci] : night > 0.3 ? dim[ci] : '#3c4238'; ctx.beginPath();
    for (let i = bl.ranges[ci]; i < bl.ranges[ci + 1]; i += skip) {
      const o = i * 6, f = B[o + 3]; if (!visible(c, f)) continue;
      if ((lit(d.mode, i, ci, B[o + 5], t) ? 1 : 0) !== on) continue;
      const a = B[o], b = B[o + 1], x = cx + dx * a - dy * b, y = cy + dy * a + dx * b - B[o + 2] * K;
      ctx.rect(x - h, y - h, sz, sz);
    }
    ctx.fill();
  }
}

// tinsel: a fat shiny strand in loops round the bonnet's edge and along the belt
function drawTinsel(ctx, c, t) {
  const g = c.roof, d = c.decor, sd = g.side + 0.03, aW = Math.min(g.front - 0.7, g.f + (g.z - g.belt) * 1.05), P = (a, b, z) => S(G(c, a, b), z);
  const sideB = c.dx > 0.03 ? 1 : c.dx < -0.03 ? -1 : 0, col = d.tcol, hi = '#fffdf0';
  ctx.lineCap = 'round';
  const strand = (pts) => { ctx.strokeStyle = shade(col, 0.7); ctx.lineWidth = 0.11; ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 0.06; ctx.stroke(); };
  const loop = []; // round the bonnet: down one side, across the nose, back up the other
  for (let k = 0; k <= 6; k++) loop.push(P(aW + (g.front - 0.1 - aW) * k / 6, -sd + 0.04, g.belt - 0.05 - 0.04 * (k & 1)));
  for (let k = 1; k <= 6; k++) loop.push(P(g.front - 0.06, -sd + 0.04 + (2 * sd - 0.08) * k / 6, g.belt - 0.14 - 0.05 * (k & 1)));
  for (let k = 5; k >= 0; k--) loop.push(P(aW + (g.front - 0.1 - aW) * k / 6, sd - 0.04, g.belt - 0.05 - 0.04 * (k & 1)));
  strand(loop);
  if (sideB) { const pts = []; for (let k = 0; k <= 12; k++) pts.push(P(g.front - 0.4 - (g.front - g.back - 0.8) * k / 12, sideB * sd, g.belt - 0.08 - 0.07 * (k & 1))); strand(pts); }
  for (let k = 0; k < loop.length; k += 3) if (((k + Math.floor(t * 5)) % 4) === 0) { ctx.fillStyle = hi; ctx.fillRect(loop[k][0] - 0.05, loop[k][1] - 0.05, 0.1, 0.1); }
}

// what rides on the roof
function drawToy(ctx, c, t) {
  const g = c.roof, d = c.decor, am = (g.f + g.r) / 2, P = (a, b, z) => S(G(c, a, b), z), Z = g.z + 0.02;
  const sway = Math.sin(t * 2.2 + c.seed) * 0.025 * Math.min(1, (c.v || 0) / 4);
  const ell = (x, y, rx, ry, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
  const straps = () => { ctx.strokeStyle = '#26282b'; ctx.lineWidth = 0.035; for (const da of [-0.2, 0.2]) { const p = P(am + da, -g.w - 0.02, Z), q = P(am + da, g.w + 0.02, Z); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } };
  switch (d.toy) {
    case 'bear': { // a big plush bear sitting on the roof, a red bow at its neck
      const o = P(am, 0, Z), fur = d.bear, dk = shade(fur, 0.82);
      straps();
      ell(o[0], o[1] - 0.26, 0.27, 0.28, dk); ell(o[0] + 0.02, o[1] - 0.3, 0.22, 0.24, fur);           // body
      ell(o[0] - 0.2, o[1] - 0.06, 0.1, 0.07, dk); ell(o[0] + 0.2, o[1] - 0.06, 0.1, 0.07, dk);         // feet
      ell(o[0] - 0.25, o[1] - 0.34, 0.08, 0.13, dk); ell(o[0] + 0.25 + sway, o[1] - 0.36, 0.08, 0.13, dk); // arms
      const hy = o[1] - 0.68 + sway;
      ell(o[0] - 0.16, hy - 0.15, 0.08, 0.08, dk); ell(o[0] + 0.16, hy - 0.15, 0.08, 0.08, dk);           // ears
      ell(o[0], hy, 0.2, 0.18, fur); ell(o[0], hy + 0.06, 0.09, 0.065, shade(fur, 1.08));               // head, snout
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(o[0] - 0.09, hy - 0.04, 0.04, 0.04); ctx.fillRect(o[0] + 0.05, hy - 0.04, 0.04, 0.04); ctx.fillRect(o[0] - 0.025, hy + 0.03, 0.05, 0.035);
      ctx.fillStyle = '#d3142a'; ctx.beginPath(); ctx.moveTo(o[0], o[1] - 0.47); ctx.lineTo(o[0] - 0.13, o[1] - 0.53); ctx.lineTo(o[0] - 0.13, o[1] - 0.41); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(o[0], o[1] - 0.47); ctx.lineTo(o[0] + 0.13, o[1] - 0.53); ctx.lineTo(o[0] + 0.13, o[1] - 0.41); ctx.closePath(); ctx.fill();
      break;
    }
    case 'tree': { // a real fir tied down, baubles, a string of bulbs round it, the star
      straps();
      const base = P(am, 0, Z), H = 1.15;
      ctx.fillStyle = '#4a3020'; ctx.fillRect(base[0] - 0.045, base[1] - 0.18, 0.09, 0.18);
      [[0.14, 0.55, 0.45], [0.42, 0.85, 0.35], [0.7, H, 0.24]].forEach(([z0, z1, hw], k) => {
        const b0 = P(am, 0, Z + z0), tp = P(am, 0, Z + z1);
        ctx.fillStyle = k & 1 ? '#1f6b3a' : '#195c31'; ctx.beginPath(); ctx.moveTo(tp[0] + sway, tp[1]); ctx.lineTo(b0[0] + hw, b0[1]); ctx.quadraticCurveTo(b0[0], b0[1] + 0.07, b0[0] - hw, b0[1]); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(240,246,250,.85)'; ctx.fillRect(b0[0] - hw * 0.8, b0[1] - 0.03, hw * 0.55, 0.03);
      });
      const cols = PALS[0];
      for (let k = 0; k < 12; k++) { const z = 0.2 + (k / 12) * 0.85, w = 0.42 * (1 - k / 14), p = P(am, 0, Z + z), on = ((k + Math.floor(t * 4)) % 3) !== 0; ctx.fillStyle = on ? cols[k % 5] : shade(cols[k % 5], 0.4); ctx.fillRect(p[0] + Math.sin(k * 2.4) * w - 0.04, p[1] - 0.04, 0.08, 0.08); }
      const top = P(am, 0, Z + H);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r0 = k & 1 ? 0.06 : 0.14; ctx.lineTo(top[0] + sway + Math.cos(a) * r0, top[1] - 0.07 + Math.sin(a) * r0); } ctx.closePath(); ctx.fill();
      break;
    }
    case 'gifts': { // three wrapped boxes, ribbons crossed
      const boxes = [[am + 0.18, -0.2, 0.22, 0.32, '#d3142a', '#ffd23f'], [am - 0.22, 0.18, 0.2, 0.26, '#1f6b3a', '#ff3048'], [am + 0.05, 0.12, 0.15, 0.22, '#2f62c8', '#ffffff']];
      let zt = Z;
      boxes.forEach(([a, b, hw, hz, col, rib], k) => {
        const z0 = k === 2 ? Z + 0.26 : Z, o = { x: c.x + c.dx * (a - am) - c.dy * b + c.dx * am, y: c.y + c.dy * (a - am) + c.dx * b + c.dy * am, dx: c.dx, dy: c.dy };
        block(ctx, o, hw, -hw, hw, hw, -hw, hw, z0, z0 + hz, col, shade(col, 1.15));
        const p = S(G(o, 0, 0), z0 + hz);
        ctx.fillStyle = rib; ctx.fillRect(p[0] - 0.025, p[1] - hz * K - 0.02, 0.05, hz * K + 0.06); ctx.fillRect(p[0] - hw, p[1] - 0.02, hw * 2, 0.04);
        ell(p[0] - 0.06, p[1] - 0.05, 0.06, 0.04, rib); ell(p[0] + 0.06, p[1] - 0.05, 0.06, 0.04, rib); zt = Math.max(zt, z0 + hz);
      });
      break;
    }
    case 'hat': { // a giant Santa hat pulled over the roof
      const o = P(am, 0, Z), tip = P(am - 0.6, 0, Z + 0.9);
      ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.moveTo(o[0] - 0.46, o[1] - 0.05); ctx.quadraticCurveTo(o[0] - 0.32, o[1] - 0.75, tip[0] + sway * 3, tip[1] + 0.12); ctx.quadraticCurveTo(o[0] + 0.15, o[1] - 0.6, o[0] + 0.46, o[1] - 0.05); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9e0c24'; ctx.beginPath(); ctx.moveTo(o[0] + 0.1, o[1] - 0.1); ctx.quadraticCurveTo(o[0] + 0.05, o[1] - 0.48, tip[0] + sway * 3, tip[1] + 0.12); ctx.quadraticCurveTo(o[0] + 0.26, o[1] - 0.42, o[0] + 0.46, o[1] - 0.05); ctx.closePath(); ctx.fill();
      ell(o[0], o[1] - 0.04, 0.52, 0.15, '#f7f7f2'); ell(tip[0] + sway * 3, tip[1] + 0.12, 0.12, 0.12, '#f7f7f2');
      break;
    }
    case 'snowman': { // an inflatable snowman, carrot nose, a scarf
      straps(); const o = P(am, 0, Z);
      ell(o[0], o[1] - 0.28, 0.3, 0.28, '#dfe6ec'); ell(o[0] + 0.03, o[1] - 0.31, 0.25, 0.24, '#fbfdff');
      const hy = o[1] - 0.76 + sway; ell(o[0], hy, 0.2, 0.19, '#dfe6ec'); ell(o[0] + 0.02, hy - 0.02, 0.17, 0.16, '#fbfdff');
      ctx.fillStyle = '#d3142a'; ctx.fillRect(o[0] - 0.2, o[1] - 0.6, 0.4, 0.08); ctx.fillRect(o[0] + 0.08, o[1] - 0.6, 0.08, 0.26);
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(o[0] - 0.08, hy - 0.06, 0.04, 0.04); ctx.fillRect(o[0] + 0.05, hy - 0.06, 0.04, 0.04);
      for (const z of [0.2, 0.34]) ctx.fillRect(o[0] - 0.02, o[1] - z - 0.02, 0.04, 0.04);
      ctx.fillStyle = '#f08a1c'; ctx.beginPath(); ctx.moveTo(o[0] - 0.01, hy); ctx.lineTo(o[0] + 0.2, hy + 0.03); ctx.lineTo(o[0] - 0.01, hy + 0.05); ctx.fill();
      ctx.fillStyle = '#2b2b2b'; ctx.fillRect(o[0] - 0.15, hy - 0.2, 0.3, 0.05); ctx.fillRect(o[0] - 0.1, hy - 0.42, 0.2, 0.23);
      break;
    }
    case 'star': { // a big lit star on a mast
      const base = P(am, 0, Z), top = P(am, 0, Z + 0.95);
      ctx.strokeStyle = '#555b60'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
      ctx.fillStyle = ((Math.floor(t * 3)) & 1) ? '#ffe066' : '#ffd23f'; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5 + sway, r0 = k & 1 ? 0.13 : 0.32; ctx.lineTo(top[0] + Math.cos(a) * r0, top[1] + Math.sin(a) * r0); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 0.025; ctx.stroke();
      break;
    }
    case 'deer': { // antlers on the front windows and a red nose on the grille
      for (const sdn of [-1, 1]) {
        const b = sdn * (g.w + 0.05), a = g.f - 0.05, z = g.z - 0.1, base = P(a, b, z), top = P(a - 0.05, b + sdn * 0.06, z + 0.5 + sway);
        ctx.strokeStyle = '#7a4b25'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
        ctx.lineWidth = 0.055; for (const [z0, da, z1] of [[0.22, 0.13, 0.4], [0.36, -0.2, 0.55]]) { const p = P(a - 0.02, b + sdn * 0.03, z + z0), q = P(a + da, b + sdn * 0.12, z + z1 + sway); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
      }
      if (c.dy > 0.03) { const n = P(g.front + 0.04, 0, 0.56); ell(n[0], n[1], 0.12, 0.12, '#e0141e'); ctx.fillStyle = '#ff9a9a'; ctx.fillRect(n[0] - 0.06, n[1] - 0.07, 0.04, 0.03); }
      break;
    }
  }
}

function drawFlags(ctx, c, t) { // Ukrainian flags on the rear windows, flapping with the speed
  const g = c.roof, P = (a, b, z) => S(G(c, a, b), z), flap = Math.min(1, (c.v || 0) / 5);
  for (const sdn of [-1, 1]) {
    const b = sdn * (g.w + 0.08), base = P(g.r + 0.15, b, g.z - 0.25), top = P(g.r - 0.1, b, g.z + 0.5);
    ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
    for (const [z0, z1, col] of [[0.5, 0.33, '#1f5fc4'], [0.33, 0.16, '#ffd500']]) {
      ctx.fillStyle = col; ctx.beginPath();
      for (let k = 0; k <= 5; k++) { const u = k / 5, a = g.r - 0.1 - u * 0.5 * (0.55 + 0.45 * flap), w = Math.sin(t * 9 + u * 4 + sdn) * 0.04 * flap * u, sag = (1 - flap) * u * 0.14, p = P(a, b + w, g.z + z0 - sag); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
      for (let k = 5; k >= 0; k--) { const u = k / 5, a = g.r - 0.1 - u * 0.5 * (0.55 + 0.45 * flap), w = Math.sin(t * 9 + u * 4 + sdn) * 0.04 * flap * u, sag = (1 - flap) * u * 0.14, p = P(a, b + w, g.z + z1 - sag); ctx.lineTo(p[0], p[1]); }
      ctx.fill();
    }
  }
}

function drawSanta(ctx, c, t) { // Дід Мороз out of the sunroof, waving; a sack of presents behind him
  const g = c.roof, am = (g.f + g.r) / 2, o = S(G(c, am + 0.12, 0), g.z), wave = Math.sin(t * 5) * 0.5, sk = S(G(c, g.r + 0.15, 0), g.z);
  ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.ellipse(sk[0], sk[1] - 0.2, 0.24, 0.22, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#6b4320'; ctx.fillRect(sk[0] - 0.06, sk[1] - 0.46, 0.12, 0.08);
  ctx.fillStyle = '#c8102e'; ctx.fillRect(o[0] - 0.22, o[1] - 0.55, 0.44, 0.55);
  ctx.fillStyle = '#f7f7f2'; ctx.fillRect(o[0] - 0.22, o[1] - 0.09, 0.44, 0.09); ctx.fillRect(o[0] - 0.035, o[1] - 0.55, 0.07, 0.46);
  ctx.fillStyle = '#f1c7a8'; ctx.beginPath(); ctx.arc(o[0], o[1] - 0.72, 0.16, 0, 7); ctx.fill();
  ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.moveTo(o[0] - 0.16, o[1] - 0.7); ctx.quadraticCurveTo(o[0], o[1] - 0.3, o[0] + 0.16, o[1] - 0.7); ctx.fill();
  ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.moveTo(o[0] - 0.17, o[1] - 0.8); ctx.lineTo(o[0] + 0.17, o[1] - 0.8); ctx.lineTo(o[0] + 0.26, o[1] - 1.06); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f7f7f2'; ctx.fillRect(o[0] - 0.18, o[1] - 0.83, 0.36, 0.06); ctx.beginPath(); ctx.arc(o[0] + 0.27, o[1] - 1.06, 0.055, 0, 7); ctx.fill();
  const sh = [o[0] + 0.2, o[1] - 0.46], hand = [sh[0] + 0.22 + Math.sin(wave) * 0.12, sh[1] - 0.34 - Math.cos(wave) * 0.06];
  ctx.strokeStyle = '#c8102e'; ctx.lineWidth = 0.11; ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(hand[0], hand[1]); ctx.stroke();
  ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.arc(hand[0], hand[1], 0.065, 0, 7); ctx.fill();
}

// the whole decoration of one car, on top of its body (ctx already at the body's spring offset)
export function drawDecor(ctx, c, t, scr, night) {
  const d = c.decor;
  if (d.tinsel && scr >= 7) drawTinsel(ctx, c, t);
  drawBulbs(ctx, c, t, scr, night);
  if (scr < 6) return;
  if (d.flags) drawFlags(ctx, c, t);
  if (d.toy) drawToy(ctx, c, t);
  if (d.santa) drawSanta(ctx, c, t);
}

// at night, on the light layer: the car's own glow (a halo in its colours and the light it throws on the snow and the
// road), and every third lit bulb blooming; the tree's star and the deer's nose
const glows = new Map();
function glowSprite(col) {
  let cv = glows.get(col); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, col); gr.addColorStop(0.3, col + 'aa'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  glows.set(col, cv); return cv;
}
const hex = c => c.length === 7 ? c : '#ffffff';
export function drawDecorLights(lc, c, t, scr, night) {
  const d = c.decor, pal = PALS[d.pal], bl = c._bl || layBulbs(c), B = bl.B, g = c.roof;
  const ga = lc.globalAlpha;
  // the halo: the car stands in a pool of its own light
  lc.globalAlpha = ga * (scr < 12 ? 0.65 : 0.45) * night;
  const L = g.front - g.back, cx = c.x, cy = c.y - 0.5 * K;
  lc.drawImage(glowSprite(hex(pal[0])), cx - L * 0.85, cy - L * 0.6, L * 1.7, L * 1.2);
  if (pal.length > 2) lc.drawImage(glowSprite(hex(pal[2])), cx - L * 0.6 + c.dx * 0.8, cy - L * 0.45 + c.dy * 0.8, L * 1.2, L * 0.9);
  // the bulbs bloom
  if (scr >= 5) {
    lc.globalAlpha = ga * 0.6 * night; const R0 = Math.max(0.1, 1.6 / scr), step = d.style === 'wrap' ? 3 : 2;
    for (let ci = 0; ci < pal.length; ci++) {
      const sp = glowSprite(hex(pal[ci]));
      for (let i = bl.ranges[ci]; i < bl.ranges[ci + 1]; i += step) {
        const o = i * 6; if (!visible(c, B[o + 3]) || !lit(d.mode, i, ci, B[o + 5], t)) continue;
        const a = B[o], b = B[o + 1], x = cx + c.dx * a - c.dy * b, y = c.y + c.dy * a + c.dx * b - B[o + 2] * K;
        lc.drawImage(sp, x - R0, y - R0, R0 * 2, R0 * 2);
      }
    }
  }
  lc.globalAlpha = ga * 0.9 * night;
  if (d.toy === 'tree' || d.toy === 'star') { const p = S(G(c, (g.f + g.r) / 2, 0), g.z + (d.toy === 'tree' ? 1.15 : 0.95)); lc.drawImage(glowSprite('#ffd23f'), p[0] - 0.8, p[1] - 0.8, 1.6, 1.6); }
  if (d.toy === 'deer' && c.dy > 0.03) { const p = S(G(c, g.front + 0.04, 0), 0.56); lc.drawImage(glowSprite('#ff2020'), p[0] - 0.45, p[1] - 0.45, 0.9, 0.9); }
  lc.globalAlpha = ga;
}
