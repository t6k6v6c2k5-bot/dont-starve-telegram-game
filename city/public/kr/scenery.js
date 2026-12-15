// Scenery models built from real map features: the aviation museum's aircraft (historic=aircraft, by type),
// staffed street stands where the map has a florist or a shawarma place, cemetery plots, market stall rows.
import { block, G, S, shade, shadowOf } from './vehicles.js';
import { getTile, hasTile, requestTile, tilesIn } from './data.js';
import { drawPerson } from './life.js';

const K = 0.8;
const poly = (ctx, c, pts, col) => { ctx.fillStyle = col; ctx.beginPath(); for (const [a, b, z] of pts) ctx.lineTo(...S(G(c, a, b), z)); ctx.closePath(); ctx.fill(); };

// ---------------------------------------------------------------- aircraft (museum exhibits, real dimensions)
// idx: 0 Mi-8, 1 Tu-154, 2 Tu-134/Yak-42, 3 An-12, 4 An-24/26, 5 Tu-114, 6 Yak-40
const AC = [
  null,
  { L: 47.9, span: 37.6, R: 1.9, wing: 0.05, low: true, sweep: 9, tail: 'T', eng: 'rear3', col: '#eef1f4', band: '#1f5fa8' },
  { L: 36.4, span: 29.0, R: 1.45, wing: 0.05, low: true, sweep: 7, tail: 'T', eng: 'rear2', col: '#eef1f4', band: '#1f5fa8' },
  { L: 33.1, span: 38.0, R: 1.75, wing: 0.1, low: false, sweep: 2, tail: 'low', eng: 'prop4', col: '#8d9688', band: null },
  { L: 23.5, span: 29.2, R: 1.4, wing: 0.08, low: false, sweep: 1.5, tail: 'low', eng: 'prop2', col: '#e9edf0', band: '#2a64a8' },
  { L: 54.1, span: 51.1, R: 2.1, wing: 0.05, low: true, sweep: 10, tail: 'low', eng: 'prop4', col: '#eef1f4', band: '#1f5fa8' },
  { L: 20.4, span: 25.0, R: 1.2, wing: 0.1, low: true, sweep: 1.5, tail: 'T', eng: 'rear3', col: '#eef1f4', band: '#1f5fa8' },
];
export function drawAircraft(ctx, p) {
  const idx = p.n >> 5, ang = (p.n & 31) / 32 * Math.PI * 2;
  const c = { x: p.x, y: p.y, dx: Math.cos(ang), dy: Math.sin(ang) };
  if (idx === 0) return drawMi8(ctx, c);
  const m = AC[idx] || AC[4], L = m.L, R = m.R, zc = R + 1.4; // on its gear, the belly 1.4 m above the snow
  // shadow: fuselage and wings
  ctx.fillStyle = 'rgba(45,60,90,.25)';
  ctx.beginPath(); for (const [a, b] of [[L / 2, 0], [L * 0.4, R], [-L / 2, R * 0.3], [-L / 2, -R * 0.3], [L * 0.4, -R]]) { const q = G(c, a, b); ctx.lineTo(q[0] + zc * 1.1, q[1] - zc * 0.9 + zc * K); } ctx.fill();
  const wa = L * m.wing, wz = m.low ? zc - R * 0.6 : zc + R * 0.85, cr = L * 0.16, sw = m.sweep;
  { // the wings' shadow on the snow
    ctx.beginPath();
    for (const [a, b] of [[wa + cr / 2, -R], [wa - cr / 2 - sw, -m.span / 2], [wa - cr / 2 - sw - cr * 0.35, -m.span / 2], [wa - cr / 2, 0], [wa - cr / 2 - sw - cr * 0.35, m.span / 2], [wa - cr / 2 - sw, m.span / 2], [wa + cr / 2, R]]) { const q = G(c, a, b); ctx.lineTo(q[0] + wz * 1.1, q[1] - wz * 0.9); }
    ctx.fill();
  }
  const wing = (z, col) => poly(ctx, c, [[wa + cr / 2, -R, z], [wa - cr / 2 - sw * 0.3, -m.span / 2, z], [wa - cr / 2 - sw * 0.3 - cr * 0.35, -m.span / 2, z], [wa - cr / 2, -R, z],
    [wa - cr / 2, R, z], [wa - cr / 2 - sw * 0.3 - cr * 0.35, m.span / 2, z], [wa - cr / 2 - sw * 0.3, m.span / 2, z], [wa + cr / 2, R, z]].map(([a, b, zz]) => [a - (Math.abs(b) > R ? sw * (Math.abs(b) - R) / (m.span / 2) : 0), b, zz]), col);
  // main gear legs
  ctx.fillStyle = '#2a2e33';
  for (const [a, b] of [[wa - cr * 0.3, -R * 1.6], [wa - cr * 0.3, R * 1.6], [L * 0.38, 0]]) { const q = S(G(c, a, b), 0); ctx.fillRect(q[0] - 0.25, q[1] - zc * K * 0.85, 0.5, zc * K * 0.85); ctx.beginPath(); ctx.ellipse(q[0], q[1] - 0.4, 0.55, 0.45, 0, 0, 7); ctx.fill(); }
  if (m.low) { wing(wz - 0.15, '#8f979f'); wing(wz, shade(m.col, 0.93)); }
  // fuselage: lower half, upper half (rounded), nose and tail cones
  const nose = L / 2, tail = -L / 2, body0 = L / 2 - R * 2.2, body1 = -L / 2 + R * 3.5;
  block(ctx, c, body0, body1, R * 0.7, body0, body1, R, zc - R, zc, f => shade('#b9c0c7', f.lit), null);
  block(ctx, c, body0, body1, R, body0, body1, R * 0.65, zc, zc + R * 0.9, f => shade(m.col, f.lit), shade(m.col, 1.02));
  block(ctx, c, nose, body0, 0.25, nose - 0.4, body0, R * 0.75, zc - R * 0.4, zc + R * 0.7, f => shade(m.col, f.lit), shade(m.col, 0.98)); // nose cone
  block(ctx, c, body1, tail, R * 0.85, body1, tail, 0.3, zc - R * 0.5, zc + R * 0.9, f => shade(m.col, f.lit * 0.97), shade(m.col, 0.98));  // tail cone, swept up
  // cheat line and windows
  if (m.band) for (const sg of [-1, 1]) {
    poly(ctx, c, [[body0, sg * R, zc + 0.05], [body1, sg * R, zc + 0.05], [body1, sg * R, zc + 0.4], [body0, sg * R, zc + 0.4]], m.band);
    ctx.fillStyle = '#22303c';
    for (let a = body0 - 1.5; a > body1 + 1; a -= 1.0) { const q = S(G(c, a, sg * R * 0.99), zc + 0.62); ctx.fillRect(q[0] - 0.12, q[1] - 0.14, 0.24, 0.22); }
  }
  // cockpit glazing (and the glazed navigator's nose of the An-12 / Tu-134)
  poly(ctx, c, [[nose - 1.2, -R * 0.55, zc + 0.5], [nose - 1.2, R * 0.55, zc + 0.5], [nose - 2.4, R * 0.7, zc + R * 0.75], [nose - 2.4, -R * 0.7, zc + R * 0.75]], '#2a3846');
  if (idx === 3 || idx === 2) poly(ctx, c, [[nose, -0.3, zc], [nose, 0.3, zc], [nose - 1.0, 0.7, zc - 0.3], [nose - 1.0, -0.7, zc - 0.3]], '#4d6475');
  if (!m.low) { wing(wz + 0.3, shade(m.col, 0.97)); poly(ctx, c, [[wa + cr / 2, -R * 0.6, wz + 0.3], [wa + cr / 2, R * 0.6, wz + 0.3], [wa - cr / 2, R * 0.6, zc + R * 0.6], [wa - cr / 2, -R * 0.6, zc + R * 0.6]], shade(m.col, 0.9)); }
  // engines
  const nac = (a, b, z, len, r, col = '#c9cfd5') => block(ctx, c, a + len / 2, a - len / 2, r, a + len / 2, a - len / 2, r, z - r, z + r, f => shade(col, f.lit), shade(col, 1.03));
  if (m.eng === 'prop4' || m.eng === 'prop2') {
    const bs = m.eng === 'prop4' ? [-m.span * 0.17, -m.span * 0.33, m.span * 0.17, m.span * 0.33] : [-m.span * 0.2, m.span * 0.2];
    for (const b of bs) {
      const a = wa + cr * 0.55 - sw * Math.abs(b) / (m.span / 2);
      nac(a, b, m.low ? wz : wz - 0.2, cr * 1.2, 0.65, idx === 3 ? '#7f897c' : '#c9cfd5');
      ctx.strokeStyle = '#2c2f33'; ctx.lineWidth = 0.18; const h = S(G(c, a + cr * 0.6 + 0.1, b), m.low ? wz : wz - 0.2); // 4-blade propeller, still
      ctx.beginPath(); ctx.moveTo(h[0] - 1.9, h[1] + 0.4); ctx.lineTo(h[0] + 1.9, h[1] - 0.4); ctx.moveTo(h[0] + 0.3, h[1] - 1.6); ctx.lineTo(h[0] - 0.3, h[1] + 1.6); ctx.stroke();
    }
  } else {
    for (const sg of [-1, 1]) nac(body1 + 1.0, sg * (R + 0.75), zc + 0.4, R * 2.4, 0.7);
    if (m.eng === 'rear3') nac(body1 + 0.6, 0, zc + R + 0.35, R * 2, 0.6);
  }
  // fin and tailplane
  const fa = tail + 0.8, fh = R * 2.6 + L * 0.06;
  ctx.fillStyle = shade(m.col, 0.88); ctx.beginPath();
  for (const [a, z] of [[fa + L * 0.15, zc + R * 0.8], [fa + L * 0.04, zc + R * 0.8 + fh], [fa - 0.3, zc + R * 0.8 + fh], [fa - 0.6, zc + R * 0.4]]) ctx.lineTo(...S(G(c, a, 0), z));
  ctx.closePath(); ctx.fill();
  if (m.band) { ctx.fillStyle = m.band; ctx.beginPath(); for (const [a, z] of [[fa + L * 0.09, zc + R + fh * 0.35], [fa + L * 0.06, zc + R + fh * 0.6], [fa, zc + R + fh * 0.6], [fa, zc + R + fh * 0.35]]) ctx.lineTo(...S(G(c, a, 0), z)); ctx.fill(); }
  const tz = m.tail === 'T' ? zc + R * 0.8 + fh : zc + R * 0.3, ts = m.span * 0.33;
  poly(ctx, c, [[fa + 1.2, -0.4, tz], [fa - 0.6, -ts / 2, tz], [fa - 1.8, -ts / 2, tz], [fa - 1.0, 0, tz], [fa - 1.8, ts / 2, tz], [fa - 0.6, ts / 2, tz], [fa + 1.2, 0.4, tz]], shade(m.col, 0.94));
  // snow on the upper surfaces
  ctx.fillStyle = 'rgba(248,250,252,.85)';
  { const q0 = S(G(c, body0, 0), zc + R * 0.9), q1 = S(G(c, body1, 0), zc + R * 0.9); ctx.lineWidth = R * 0.7; ctx.strokeStyle = 'rgba(248,250,252,.8)'; ctx.beginPath(); ctx.moveTo(...q0); ctx.lineTo(...q1); ctx.stroke(); }
}
function drawMi8(ctx, c) { // Mi-8T: 18.3 m fuselage, five-blade 21.3 m rotor, tail boom with the tail rotor, green-grey
  const col = '#6f7a5e';
  shadowOf(ctx, c, 17, 1.3);
  ctx.fillStyle = '#23272b'; for (const [a, b] of [[4.2, 0], [-1.0, -1.6], [-1.0, 1.6]]) { const q = S(G(c, a, b), 0.4); ctx.beginPath(); ctx.ellipse(q[0], q[1], 0.45, 0.4, 0, 0, 7); ctx.fill(); }
  block(ctx, c, -3.0, -10.5, 0.35, -3.0, -10.5, 0.25, 1.9, 2.7, f => shade(col, f.lit), shade(col, 1.03)); // tail boom
  ctx.fillStyle = shade(col, 0.9); ctx.beginPath(); for (const [a, z] of [[-9.6, 2.5], [-11.0, 5.0], [-12.0, 5.0], [-11.2, 2.4]]) ctx.lineTo(...S(G(c, a, 0), z)); ctx.fill(); // tail pylon
  block(ctx, c, 4.8, -3.6, 1.15, 4.8, -3.6, 1.15, 0.6, 2.5, f => shade(col, f.lit), null); // cabin lower
  block(ctx, c, 4.8, -3.6, 1.15, 4.0, -3.4, 0.9, 2.5, 3.3, f => shade(col, f.lit), shade(col, 1.04));
  block(ctx, c, 6.6, 4.8, 0.6, 6.4, 4.8, 0.9, 0.9, 2.9, f => f.kind === 'end' ? '#2c3a47' : shade(col, f.lit), '#344656'); // glazed nose
  block(ctx, c, 2.8, -1.8, 0.8, 2.6, -1.6, 0.7, 3.3, 4.2, f => shade('#5e6852', f.lit), shade('#5e6852', 1.05)); // engine cowling
  for (const sg of [-1, 1]) { ctx.fillStyle = '#2d3a46'; for (const a of [1.5, 0, -1.5]) { const q = S(G(c, a, sg * 1.16), 2.1); ctx.beginPath(); ctx.ellipse(q[0], q[1], 0.28, 0.25, 0, 0, 7); ctx.fill(); } }
  const hub = S(G(c, 0.4, 0), 4.6);
  ctx.strokeStyle = '#2b2f2a'; ctx.lineWidth = 0.42;
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3, e = S(G(c, Math.cos(a) * 10.6, Math.sin(a) * 10.6), 4.3); ctx.beginPath(); ctx.moveTo(...hub); ctx.lineTo(...e); ctx.stroke(); }
  ctx.fillStyle = '#20231f'; ctx.fillRect(hub[0] - 0.4, hub[1] - 0.6, 0.8, 0.7);
  const tr = S(G(c, -11.6, 0.3), 4.6); ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(tr[0] - 0.4, tr[1] - 1.6); ctx.lineTo(tr[0] + 0.4, tr[1] + 1.6); ctx.stroke();
}

// ---------------------------------------------------------------- staffed street stands
// a pavilion 3.2 x 2.4 m with the counter window towards the street; inside: back wall, shelves, the worker; then the glass
export function drawStand(ctx, p, now, night) {
  const ang = p.n / 256 * Math.PI * 2, c = { x: p.x, y: p.y, dx: Math.cos(ang), dy: Math.sin(ang) }; // a = out of the window
  const fl = p.kind === 'florist', L = 2.4, W = 1.6, H = 2.7;
  shadowOf(ctx, c, L + 0.3, W + 0.2);
  const wall = fl ? '#cfe0d2' : '#d8c9a8', trim = fl ? '#3f8a4f' : '#b8352b';
  // the front faces the street: front face visible when the window looks down-screen (south-ish)
  const frontVis = c.dy > -0.15;
  const drawWorker = () => {
    const q = G(c, L / 2 - 0.4, 0.15);
    const lean = Math.sin(now * (fl ? 0.6 : 1.7) + p.x) * 0.06;
    drawPerson(ctx, q[0] + lean, q[1], (p.x * 7 + p.y * 13) | 0, Math.abs(c.dx) > Math.abs(c.dy) * 0.8 ? (c.dx > 0 ? 'right' : 'left') : (c.dy > 0 ? 'down' : 'up'), 0, { scale: 0.66 });
    if (!fl) { ctx.fillStyle = '#f4f4f4'; ctx.fillRect(q[0] + lean - 0.2, q[1] - 1.78, 0.4, 0.2); } // the white cap
  };
  block(ctx, c, L / 2, -L / 2, W, L / 2, -L / 2, W, 0, H, wall, null);
  if (frontVis) {
    // the counter window: the dark inside, the worker, then the counter and the glass
    poly(ctx, c, [[L / 2, -W + 0.2, 0.95], [L / 2, W - 0.2, 0.95], [L / 2, W - 0.2, 2.2], [L / 2, -W + 0.2, 2.2]], night ? '#f0d9a0' : '#7a6650');
    ctx.save(); ctx.beginPath(); for (const [b, z] of [[-W + 0.2, 0.95], [W - 0.2, 0.95], [W - 0.2, 2.2], [-W + 0.2, 2.2]]) ctx.lineTo(...S(G(c, L / 2, b), z)); ctx.closePath(); ctx.clip();
    if (!fl) { // the vertical spit glowing behind the worker
      const sp = S(G(c, L / 2 - 0.9, -W * 0.55), 1.0); ctx.fillStyle = '#ff7a2a'; ctx.fillRect(sp[0] - 0.25, sp[1] - 1.1, 0.5, 1.1); ctx.fillStyle = '#a8603a'; ctx.fillRect(sp[0] - 0.16, sp[1] - 1.0, 0.32, 0.9);
    } else { // shelves of flowers in vases inside
      for (let k = 0; k < 6; k++) { const q = S(G(c, L / 2 - 1.0, -W + 0.4 + k * 0.5), 1.3 + (k & 1) * 0.3); ctx.fillStyle = ['#d33a4f', '#f0e04a', '#f2f2f2', '#e36aa8', '#ff7a3a', '#b23ad3'][k]; ctx.fillRect(q[0] - 0.18, q[1] - 0.18, 0.36, 0.3); }
    }
    drawWorker();
    ctx.restore();
    poly(ctx, c, [[L / 2 + 0.15, -W, 0.9], [L / 2 + 0.15, W, 0.9], [L / 2 + 0.35, W, 1.0], [L / 2 + 0.35, -W, 1.0]], '#cfd5da'); // counter shelf
    poly(ctx, c, [[L / 2, -W + 0.2, 1.0], [L / 2, W - 0.2, 1.0], [L / 2, W - 0.2, 2.2], [L / 2, -W + 0.2, 2.2]], night ? 'rgba(255,240,200,.1)' : 'rgba(190,215,230,.12)'); // glass
  }
  // roof, a lit sign board over the window
  block(ctx, c, L / 2 + 0.25, -L / 2 - 0.1, W + 0.15, L / 2 + 0.25, -L / 2 - 0.1, W + 0.15, H, H + 0.18, f => shade('#8b939a', f.lit), '#f2f5f8');
  if (frontVis) {
    poly(ctx, c, [[L / 2 + 0.27, -W, 2.3], [L / 2 + 0.27, W, 2.3], [L / 2 + 0.27, W, 2.7], [L / 2 + 0.27, -W, 2.7]], trim);
    const a = S(G(c, L / 2 + 0.28, 0), 2.5);
    let bx = -c.dy, by = c.dx; if (bx < 0) { bx = -bx; by = -by; } // read left to right
    ctx.save(); ctx.translate(a[0], a[1]); ctx.transform(bx, by, 0, 1, 0, 0);
    ctx.fillStyle = night ? '#fffbe0' : '#ffffff'; ctx.font = 'bold 0.3px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(fl ? 'КВІТИ 24' : 'ШАУРМА', 0, 0); ctx.restore();
  }
  if (fl) { // buckets of roses and chrysanthemums outside, sheltered by a clear film curtain in winter
    for (let k = 0; k < 5; k++) { const q = S(G(c, L / 2 + 0.7, -W + 0.3 + k * 0.62), 0); ctx.fillStyle = '#3e5b8a'; ctx.fillRect(q[0] - 0.18, q[1] - 0.4, 0.36, 0.4); ctx.fillStyle = ['#c8243c', '#f3f0e8', '#e8d23a', '#d84d8f', '#ff8040'][(k + p.n) % 5]; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 0.55, 0.3, 0.22, 0, 0, 7); ctx.fill(); }
  } else if (Math.sin(now * 0.9 + p.y) > 0) { // steam from the grill vent on the roof
    const v = S(G(c, -0.6, W * 0.5), H + 0.3); ctx.fillStyle = 'rgba(240,244,248,.5)';
    for (let k = 0; k < 3; k++) { const t = (now * 0.6 + k / 3) % 1; ctx.beginPath(); ctx.arc(v[0] + t * 0.8, v[1] - t * 2.4, 0.25 + t * 0.4, 0, 7); ctx.fill(); }
  }
}

// ---------------------------------------------------------------- cemeteries (baked into the ground at close range)
// rows of fenced plots along the cemetery's long axis: black granite headstones, crosses, artificial flowers, alleys
function axisOf(ring) {
  let best = 0, ang = 0;
  for (let i = 0; i + 3 < ring.length; i += 2) { const dx = ring[i + 2] - ring[i], dy = ring[i + 3] - ring[i + 1], L = dx * dx + dy * dy; if (L > best) { best = L; ang = Math.atan2(dy, dx); } }
  return ang;
}
// even-odd over all rings in plain JS: isPointInPath on a Path2D costs a canvas round trip per grave
function inRings(rings, x, y) {
  let c = false;
  for (const r of rings) for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const yi = r[2 * i + 1], yj = r[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < (r[2 * j] - r[2 * i]) * (y - yi) / (yj - yi) + r[2 * i]) c = !c;
  }
  return c;
}
export function bakeCemeteries(ctx, areas, x0, y0, cm, s, inPath) {
  for (const a of areas) {
    if (a.cls !== 'cem') continue;
    const ang = a._ang ?? (a._ang = axisOf(a.rings[0])), ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;
    const RW = 2.4, PW = 1.7; // row pitch, plot pitch
    // the visible chunk in (u, v) coordinates
    const cs = [[x0 - 4, y0 - 4], [x0 + cm + 4, y0 - 4], [x0 - 4, y0 + cm + 6], [x0 + cm + 4, y0 + cm + 6]].map(([x, y]) => [x * ux + y * uy, x * vx + y * vy]);
    const u0 = Math.min(...cs.map(q => q[0])), u1 = Math.max(...cs.map(q => q[0])), v0 = Math.min(...cs.map(q => q[1])), v1 = Math.max(...cs.map(q => q[1]));
    const plots = [];
    for (let j = Math.floor(v0 / RW); j <= Math.ceil(v1 / RW); j++) {
      if (((j % 7) + 7) % 7 === 0) continue; // a cross alley every 7 rows
      for (let i = Math.floor(u0 / PW); i <= Math.ceil(u1 / PW); i++) {
        if (((i % 16) + 16) % 16 === 0) continue; // and an alley every 16 plots
        const h = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ (a.area | 0)) >>> 0;
        if ((h & 7) < 2) continue; // empty ground, a tree pit
        const u = i * PW + 0.85 + (((h >>> 9) & 7) - 3.5) * 0.06, v = j * RW + 1.2 + (((h >>> 27) & 7) - 3.5) * 0.08, x = u * ux + v * vx, y = u * uy + v * vy;
        if (x < a.bb[0] || x > a.bb[2] || y < a.bb[1] || y > a.bb[3] || x < x0 - 3 || x > x0 + cm + 3 || y < y0 - 3 || y > y0 + cm + 6) continue;
        if (!inRings(a.rings, x, y)) continue;
        plots.push({ x, y, h });
      }
    }
    plots.sort((p, q) => p.y - q.y);
    ctx.fillStyle = '#edf1f4'; ctx.fill(a.path, 'evenodd'); // plain snow under the plots (no ground texture), alleys trodden darker
    ctx.strokeStyle = 'rgba(150,160,172,.35)'; ctx.lineWidth = 1.4; ctx.beginPath();
    for (let j = Math.floor(v0 / RW / 7) * 7; j <= v1 / RW; j += 7) { const v = j * RW + 1.2; ctx.moveTo(u0 * ux + v * vx, u0 * uy + v * vy); ctx.lineTo(u1 * ux + v * vx, u1 * uy + v * vy); }
    for (let i = Math.floor(u0 / PW / 16) * 16; i <= u1 / PW; i += 16) { const u = i * PW + 0.85; ctx.moveTo(u * ux + v0 * vx, u * uy + v0 * vy); ctx.lineTo(u * ux + v1 * vx, u * uy + v1 * vy); }
    ctx.save(); ctx.clip(a.path, 'evenodd'); ctx.stroke(); ctx.restore();
    if (s <= 2) { // from afar a grave is a dot of granite and a fleck of colour: one path, no per-grave detail
      ctx.fillStyle = '#2a2e33'; ctx.beginPath(); for (const p of plots) if ((p.h >>> 4) % 10 < 8) ctx.rect(p.x - vx * 0.95 - 0.3, p.y - vy * 0.95 - 0.8, 0.6, 0.8); ctx.fill();
      ctx.fillStyle = '#c94a5a'; ctx.beginPath(); for (const p of plots) if (p.h & 16) ctx.rect(p.x - 0.3, p.y - 0.2, 0.6, 0.4); ctx.fill();
      continue;
    }
    const c0 = { dx: ux, dy: uy };
    for (const p of plots) {
      const c = { x: p.x, y: p.y, dx: vx, dy: vy }, h = p.h; void c0;
      // the mound under snow, its edging
      ctx.fillStyle = '#eef2f5'; ctx.beginPath(); for (const [aa, bb] of [[0.9, -0.45], [0.9, 0.45], [-0.9, 0.45], [-0.9, -0.45]]) ctx.lineTo(...S(G(c, aa, bb), 0.12)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,130,140,.5)'; ctx.lineWidth = 0.06; ctx.stroke();
      // flowers on the grave (bright artificial wreaths are everywhere)
      if (h & 16) { ctx.fillStyle = ['#d42a3a', '#e8c63a', '#e05a9a', '#3a8ad4', '#f07a2a'][(h >>> 8) % 5]; const q = S(G(c, -0.2, 0), 0.2); ctx.beginPath(); ctx.ellipse(q[0], q[1], 0.32, 0.2, 0, 0, 7); ctx.fill(); }
      // the headstone at the head end (towards -a): black granite, a cross, or a metal obelisk with a star
      const kind = (h >>> 4) % 10, hd = S(G(c, -0.95, 0), 0);
      if (kind < 6) { // black granite stele, polished top highlight
        const w = 0.55 + ((h >>> 12) & 3) * 0.08, tH = 0.9 + ((h >>> 14) & 3) * 0.12;
        ctx.fillStyle = '#1d2024'; ctx.fillRect(hd[0] - w / 2, hd[1] - tH * K, w, tH * K);
        ctx.fillStyle = '#4a525b'; ctx.fillRect(hd[0] - w / 2, hd[1] - tH * K, w, 0.07);
        ctx.fillStyle = 'rgba(210,214,218,.5)'; ctx.fillRect(hd[0] - w * 0.25, hd[1] - tH * K * 0.75, w * 0.5, 0.18); // the etched portrait
        ctx.fillStyle = '#f2f5f8'; ctx.fillRect(hd[0] - w / 2, hd[1] - tH * K - 0.05, w, 0.07);
      } else if (kind < 9) { // an Orthodox cross
        ctx.fillStyle = kind === 8 ? '#5b4636' : '#2a2d31';
        ctx.fillRect(hd[0] - 0.05, hd[1] - 1.4 * K, 0.1, 1.4 * K); ctx.fillRect(hd[0] - 0.3, hd[1] - 1.1 * K, 0.6, 0.08); ctx.fillRect(hd[0] - 0.16, hd[1] - 1.3 * K, 0.32, 0.06);
        ctx.save(); ctx.translate(hd[0], hd[1] - 0.6 * K); ctx.rotate(-0.35); ctx.fillRect(-0.18, -0.03, 0.36, 0.06); ctx.restore();
      } else { // a painted metal obelisk with a star (Soviet-era graves)
        ctx.fillStyle = '#5a6f86'; ctx.beginPath(); ctx.moveTo(hd[0] - 0.2, hd[1]); ctx.lineTo(hd[0] + 0.2, hd[1]); ctx.lineTo(hd[0] + 0.06, hd[1] - 1.3 * K); ctx.lineTo(hd[0] - 0.06, hd[1] - 1.3 * K); ctx.fill();
        ctx.fillStyle = '#c3302a'; ctx.fillRect(hd[0] - 0.07, hd[1] - 1.42 * K, 0.14, 0.12);
      }
      // the railing around the plot (most plots are fenced), painted black, silver or blue
      if ((h >>> 20) % 10 < 7) {
        ctx.strokeStyle = ['#202326', '#8d959c', '#3c5c7a', '#202326'][(h >>> 24) & 3]; ctx.lineWidth = 0.05;
        const cr = [[1.05, -0.6], [1.05, 0.6], [-1.1, 0.6], [-1.1, -0.6]].map(([aa, bb]) => G(c, aa, bb));
        ctx.beginPath(); for (const q of cr) ctx.lineTo(q[0], q[1] - 0.55 * K); ctx.closePath(); ctx.stroke(); // top rail
        ctx.beginPath(); for (const q of cr) { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], q[1] - 0.55 * K); } ctx.stroke();
        if (s >= 6) { ctx.beginPath(); for (let k = 0; k < 4; k++) for (let m = 1; m < 6; m++) { const A = cr[k], B = cr[(k + 1) % 4], x = A[0] + (B[0] - A[0]) * m / 6, y = A[1] + (B[1] - A[1]) * m / 6; ctx.moveTo(x, y); ctx.lineTo(x, y - 0.5 * K); } ctx.lineWidth = 0.03; ctx.stroke(); }
        if ((h >>> 26) & 1) { const q = S(G(c, 0.6, 0.42), 0); ctx.fillStyle = '#4a4f55'; ctx.fillRect(q[0] - 0.25, q[1] - 0.45 * K, 0.5, 0.1); ctx.fillRect(q[0] - 0.22, q[1] - 0.45 * K, 0.06, 0.45 * K); ctx.fillRect(q[0] + 0.16, q[1] - 0.45 * K, 0.06, 0.45 * K); } // a little bench inside
      }
    }
  }
}

// ---------------------------------------------------------------- markets: rows of stalls with striped awnings, sellers behind the counters
const NO_STALLS = [];
export function marketStalls(a, ok) {
  if (a._stalls) return a._stalls;
  // ok calls onCarriageway within the market polygon, with a 1 m tile margin.
  const [x0, y0, x1, y1] = a.bb;
  let ready = true;
  for (const [i, j] of tilesIn(x0 - 1, y0 - 1, x1 + 1, y1 + 1)) {
    if (hasTile(i, j) && !getTile(i, j)) { requestTile(i, j); ready = false; }
  }
  if (!ready) return NO_STALLS;
  const ring = a.rings[0]; let best = 0, ang = 0;
  for (let i = 0; i + 3 < ring.length; i += 2) { const dx = ring[i + 2] - ring[i], dy = ring[i + 3] - ring[i + 1], L = dx * dx + dy * dy; if (L > best) { best = L; ang = Math.atan2(dy, dx); } }
  const ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux, out = [];
  const cs = [[a.bb[0], a.bb[1]], [a.bb[2], a.bb[1]], [a.bb[0], a.bb[3]], [a.bb[2], a.bb[3]]].map(([x, y]) => [x * ux + y * uy, x * vx + y * vy]);
  const u0 = Math.min(...cs.map(q => q[0])), u1 = Math.max(...cs.map(q => q[0])), v0 = Math.min(...cs.map(q => q[1])), v1 = Math.max(...cs.map(q => q[1]));
  // double rows back to back (2 x 2.2 m deep), 3.6 m aisles between, stalls 2.6 m wide, a cross aisle every 8 stalls
  for (let v = Math.ceil(v0 / 8) * 8 + 4; v < v1 - 2; v += 8) for (const side of [-1, 1]) {
    let k = 0;
    for (let u = u0 + 3; u < u1 - 2; u += 2.6, k++) {
      if (k % 9 === 8) continue;
      const vv = v + side * 1.1, x = u * ux + vv * vx, y = u * uy + vv * vy;
      if (!ok(x, y) || !ok(x + vx * side * 2.5, y + vy * side * 2.5) || !ok(x - vx * side * 1.5, y - vy * side * 1.5)) continue;
      const h = (Math.imul(Math.round(x * 3), 73856093) ^ Math.imul(Math.round(y * 3), 19349663)) >>> 0;
      out.push({ x, y, dx: vx * side, dy: vy * side, ux, uy, h }); // d = towards the aisle (the counter side)
    }
  }
  a._stalls = out;
  return out;
}
const AWN = [['#2f66b3', '#f2f4f6'], ['#c4362f', '#f2f4f6'], ['#2f8a4a', '#f2f4f6'], ['#e2b62a', '#3a64a8'], ['#7a4fa3', '#f2f4f6']];
export function drawStall(ctx, st, now, night) {
  const c = { x: st.x, y: st.y, dx: st.dx, dy: st.dy }, D = 1.0, W = 1.25, h = st.h;
  shadowOf(ctx, c, 2 * D + 0.4, W);
  const back = () => block(ctx, c, -D * 0.2, -D, W, -D * 0.2, -D, W, 0, 2.3, f => shade('#8e969d', f.lit), null); // the back container / tarp wall
  const goods = ['veg', 'meat', 'clothes', 'fish', 'sweets', 'household'][h % 6];
  const facing = c.dy > -0.1; // counter towards the viewer
  const seller = () => { const q = G(c, -0.45, ((h >>> 3) & 1) ? 0.3 : -0.3); drawPerson(ctx, q[0] + Math.sin(now * 0.5 + h) * 0.04, q[1], h, c.dy > 0 ? 'down' : c.dy < -0.5 ? 'up' : c.dx > 0 ? 'right' : 'left', 0, { scale: 0.66 }); };
  if (facing) { back(); seller(); } else seller();
  // the counter with goods
  block(ctx, c, D, D * 0.15, W, D, D * 0.15, W, 0, 0.95, f => shade('#6b5a48', f.lit), '#9b8a74');
  const gc = { veg: ['#d8452a', '#e7a23a', '#6e9a3a', '#c8b04a'], meat: ['#b9483f', '#e9b9a8', '#c55'], clothes: ['#344a6a', '#7a2b3a', '#3a3f45', '#8a7a5a'], fish: ['#9fb0bd', '#c9d2d8', '#7d8f9c'], sweets: ['#d86aa8', '#f0d04a', '#8a4a2a', '#e8e0d0'], household: ['#3a7ad4', '#e2e6ea', '#e0a020', '#4a4f55'] }[goods];
  for (let k = 0; k < 6; k++) { const q = S(G(c, D * 0.3 + (k % 2) * 0.35, -W + 0.3 + (k >> 1) * 0.8), 0.98); ctx.fillStyle = gc[(k + h) % gc.length]; ctx.fillRect(q[0] - 0.22, q[1] - 0.16, 0.44, 0.2); }
  if (goods === 'clothes') { ctx.fillStyle = gc[(h >>> 5) % 4]; for (const b of [-0.7, 0, 0.7]) { const q = S(G(c, -D * 0.3, b), 2.0); ctx.fillRect(q[0] - 0.2, q[1], 0.4, 0.75); } } // coats hung on the frame
  if (!facing) back();
  // the striped awning sloping out over the aisle
  const [c1, c2] = AWN[(h >>> 7) % AWN.length];
  for (let k = 0; k < 6; k++) {
    const b0 = -W - 0.1 + k * (2 * W + 0.2) / 6, b1 = b0 + (2 * W + 0.2) / 6;
    poly(ctx, c, [[-D, b0, 2.45], [-D, b1, 2.45], [D + 0.2, b1, 2.25], [D + 0.2, b0, 2.25]], k & 1 ? c2 : c1);
  }
  poly(ctx, c, [[-D, -W - 0.1, 2.47], [-D, W + 0.1, 2.47], [D * 0.3, W + 0.1, 2.27], [D * 0.3, -W - 0.1, 2.27]], 'rgba(246,249,251,.7)'); // snow on the upper half
  for (const b of [-W, W]) { const q = S(G(c, D + 0.15, b), 0); ctx.fillStyle = '#4b5056'; ctx.fillRect(q[0] - 0.04, q[1] - 2.25 * K, 0.08, 2.25 * K); } // awning poles
  if (night) { const q = S(G(c, D * 0.4, 0), 2.1); ctx.fillStyle = 'rgba(255,230,160,.9)'; ctx.fillRect(q[0] - 0.1, q[1] - 0.05, 0.2, 0.15); }
}
