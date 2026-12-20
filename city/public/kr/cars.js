// Passenger cars as lofted bodies: each model is a list of cross-sections along the car (from measured dimensions),
// joined into faces, back faces culled in 3D against the oblique view, the rest sorted by depth and filled.
// Decals (livery, lamps, plates) are laid on the body surface. Baked into sprites per heading and scale.
const K = 0.8;
// view vector toward the camera for the oblique projection (x, y - K z): (0, K, 1)
const VY = K / Math.hypot(K, 1), VZ = 1 / Math.hypot(K, 1);
// the low December sun from the south-west (matches the building shadows)
const SL = Math.hypot(1.6, 1.32, 1.1), SX = -1.6 / SL, SY = 1.32 / SL, SZ = 1.1 / SL;

function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
const shadeCache = new Map();
function shade(hex, k) {
  const key = hex + k.toFixed(2);
  let s = shadeCache.get(key);
  if (!s) { const [r, g, b] = hexRgb(hex), f = v => Math.max(0, Math.min(255, Math.round(v * k))); s = `rgb(${f(r)},${f(g)},${f(b)})`; if (shadeCache.size > 4000) shadeCache.clear(); shadeCache.set(key, s); }
  return s;
}

// station: [a, w0,z0, w1,z1, w2,z2, w3,z3, crown, top-kind of the stretch to the next station, side-kind]
// top: h = bonnet/boot (paint), w = windscreen glass, r = roof, g = rear glass, s = spoiler/deck
// side (between belt and top edge): b = paint, g = side glass
const MODELS = {
  prius: { // Toyota Prius XW30: 4.48 x 1.745 x 1.49, wheelbase 2.70
    axles: [1.315, -1.385], r: 0.317, st: [
      [2.24, .50, .30, .52, .48, .48, .58, .42, .62, 0, 'h', 'b'],
      [2.16, .74, .24, .80, .50, .78, .66, .70, .70, 0, 'h', 'b'],
      [1.90, .83, .22, .86, .55, .85, .74, .76, .78, 0, 'h', 'b'],
      [1.32, .86, .22, .872, .58, .865, .86, .74, .90, 0, 'h', 'b'],
      [1.00, .865, .22, .872, .60, .865, .92, .72, .97, 0, 'w', 'g'],
      [0.50, .865, .22, .872, .60, .865, .95, .67, 1.24, .01, 'w', 'g'],
      [0.00, .865, .22, .872, .62, .865, .98, .63, 1.45, .03, 'r', 'g'],
      [-0.25, .865, .22, .872, .62, .865, .99, .62, 1.49, .03, 'r', 'g'],
      [-0.90, .862, .22, .87, .63, .86, 1.02, .61, 1.45, .03, 'r', 'g'],
      [-1.385, .86, .22, .865, .64, .855, 1.05, .60, 1.36, .02, 'r', 'b'],
      [-1.62, .85, .22, .86, .65, .84, 1.06, .60, 1.27, .01, 'g', 'b'],
      [-2.10, .80, .26, .82, .66, .80, 1.03, .68, 1.05, 0, 's', 'b'],
      [-2.22, .74, .28, .77, .60, .76, .86, .74, 1.02, 0, 's', 'b'],
    ], head: [1.85, 2.20, .66, .76], tail: [-2.0, -2.22, .84, .98], plateF: .33, plateR: .55,
  },
  lanos: { // Daewoo Lanos T100 saloon
    axles: [1.29, -1.23], r: 0.29, st: [
      [2.12, .60, .32, .64, .50, .62, .62, .55, .66, 0, 'h', 'b'],
      [2.02, .78, .26, .82, .52, .81, .72, .72, .76, 0, 'h', 'b'],
      [1.29, .83, .24, .84, .56, .835, .80, .70, .84, 0, 'h', 'b'],
      [0.80, .83, .24, .84, .58, .835, .86, .68, .90, 0, 'w', 'g'],
      [0.10, .83, .24, .84, .60, .835, .90, .60, 1.40, .03, 'r', 'g'],
      [-0.85, .83, .24, .84, .60, .83, .92, .59, 1.41, .02, 'g', 'g'],
      [-1.45, .825, .24, .835, .60, .825, .95, .66, .99, 0, 'h', 'b'],
      [-2.02, .78, .28, .80, .58, .80, .94, .70, .97, 0, 'h', 'b'],
      [-2.12, .62, .34, .65, .55, .64, .88, .58, .92, 0, 'h', 'b'],
    ], head: [1.95, 2.12, .60, .70], tail: [-1.98, -2.12, .72, .88], plateF: .36, plateR: .50,
  },
  aveo: { // Chevrolet Aveo T250 hatchback
    axles: [1.16, -1.32], r: 0.29, st: [
      [1.96, .58, .32, .62, .48, .60, .60, .52, .65, 0, 'h', 'b'],
      [1.85, .79, .26, .82, .52, .81, .74, .70, .80, 0, 'h', 'b'],
      [1.16, .83, .24, .84, .56, .84, .84, .68, .90, 0, 'h', 'b'],
      [0.85, .83, .24, .84, .58, .84, .90, .66, .95, 0, 'w', 'g'],
      [0.05, .83, .24, .84, .60, .84, .98, .60, 1.47, .03, 'r', 'g'],
      [-1.55, .82, .24, .83, .60, .83, 1.02, .60, 1.45, .02, 'g', 'b'],
      [-1.88, .79, .26, .80, .58, .80, 1.00, .66, 1.06, 0, 's', 'b'],
      [-1.96, .70, .32, .72, .52, .72, .90, .62, .95, 0, 's', 'b'],
    ], head: [1.78, 1.96, .66, .78], tail: [-1.82, -1.96, .80, 1.0], plateF: .34, plateR: .52,
  },
  vaz: { // VAZ-2107: square, chrome bumpers
    axles: [1.2, -1.22], r: 0.29, chrome: true, st: [
      [2.07, .62, .34, .66, .50, .64, .80, .60, .84, 0, 'h', 'b'],
      [2.00, .82, .28, .84, .50, .84, .84, .80, .86, 0, 'h', 'b'],
      [0.62, .84, .26, .84, .55, .84, .88, .78, .90, 0, 'w', 'g'],
      [0.05, .84, .26, .84, .58, .84, .92, .66, 1.44, .02, 'r', 'g'],
      [-0.95, .84, .26, .84, .58, .84, .92, .66, 1.44, .02, 'g', 'g'],
      [-1.30, .84, .26, .84, .58, .84, .93, .78, .98, 0, 'h', 'b'],
      [-2.00, .82, .30, .83, .56, .83, .92, .80, .96, 0, 'h', 'b'],
      [-2.07, .64, .36, .66, .52, .66, .86, .62, .90, 0, 'h', 'b'],
    ], head: [1.98, 2.07, .62, .74], tail: [-1.96, -2.07, .62, .80], plateF: .40, plateR: .52,
  },
};
// the outline of a section: right bottom -> right top -> crown -> left top -> left bottom
function ring(s) {
  return [[s[1], s[2]], [s[3], s[4]], [s[5], s[6]], [s[7], s[8]], [0, s[8] + s[9]], [-s[7], s[8]], [-s[5], s[6]], [-s[3], s[4]], [-s[1], s[2]]];
}
// half-width of the body at a station-interpolated (a, z) on the side
function sideW(M, a, z) {
  const st = M.st;
  let i = 0; while (i < st.length - 2 && st[i + 1][0] > a) i++;
  const s0 = st[i], s1 = st[i + 1], u = Math.max(0, Math.min(1, (s0[0] - a) / ((s0[0] - s1[0]) || 1)));
  const L = k => s0[k] + (s1[k] - s0[k]) * u;
  const pts = [[L(1), L(2)], [L(3), L(4)], [L(5), L(6)], [L(7), L(8)]];
  if (z <= pts[0][1]) return pts[0][0];
  for (let k = 0; k < 3; k++) if (z <= pts[k + 1][1]) { const t = (z - pts[k][1]) / ((pts[k + 1][1] - pts[k][1]) || 1); return pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t; }
  return pts[3][0];
}
function topZ(M, a) {
  const st = M.st;
  let i = 0; while (i < st.length - 2 && st[i + 1][0] > a) i++;
  const s0 = st[i], s1 = st[i + 1], u = Math.max(0, Math.min(1, (s0[0] - a) / ((s0[0] - s1[0]) || 1)));
  return s0[8] + s0[9] + (s1[8] + s1[9] - s0[8] - s0[9]) * u;
}

// draw in the car's local frame: x along +dx, y; the caller sets ctx so that world = (cx, cy) at origin
export function drawCarBody(ctx, model, c, col, opts = {}) {
  const M = typeof model === 'object' ? model : MODELS[model] || MODELS.lanos, dx = c.dx, dy = c.dy;
  const P = (a, b, z) => [dx * a - dy * b, dy * a + dx * b - z * K];
  const vis = (na, nb, nz) => (dy * na + dx * nb) * VY + nz * VZ;           // > 0: turned to the camera
  const lit = (na, nb, nz) => { const wx = dx * na - dy * nb, wy = dy * na + dx * nb, L = Math.hypot(wx, wy, nz) || 1; return 0.7 + 0.34 * Math.max(0, (wx * SX + wy * SY + nz * SZ) / L) - 0.1 * Math.max(0, -nz / L); };
  const rightVis = dx > 0.02, leftVis = dx < -0.02, frontVis = dy > 0.02, rearVis = dy < -0.02; // a side faces the camera when its normal has +y
  const glass = '#1e2a35', glassHi = '#4d6275', roofCol = c.snowy ? '#f2f6f9' : null;
  const faces = [];
  const rings = M.st.map(ring);
  const nr = rings[0].length;
  // faces between stations
  for (let i = 0; i + 1 < M.st.length; i++) {
    const a0 = M.st[i][0], a1 = M.st[i + 1][0], top = M.st[i][10], sideK = M.st[i][11], R0 = rings[i], R1 = rings[i + 1];
    for (let k = 0; k < nr - 1; k++) {
      const p = [[a0, ...R0[k]], [a0, ...R0[k + 1]], [a1, ...R1[k + 1]], [a1, ...R1[k]]];
      // normal = (p1 - p0) x (p3 - p0), oriented outward from the car's axis
      // Newell normal of the (possibly twisted) quad = cross of its diagonals; outward for this winding
      const d1 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]], d2 = [p[3][0] - p[1][0], p[3][1] - p[1][1], p[3][2] - p[1][2]];
      const na = -(d1[1] * d2[2] - d1[2] * d2[1]), nb = -(d1[2] * d2[0] - d1[0] * d2[2]), nz = -(d1[0] * d2[1] - d1[1] * d2[0]);
      if (Math.hypot(na, nb, nz) < 1e-6) continue;
      if (vis(na, nb, nz) <= 0.001) continue;
      let fill;
      const zone = (M.zones || ['low', 'low', 'side', 'top'])[k < 4 ? k : 7 - k];
      if (zone === 'low') fill = shade(col, lit(na, nb, nz) * (k === 0 || k === 7 ? 0.92 : 1));
      else if (zone === 'side') fill = sideK === 'g' ? shade(glass, 0.9 + 0.3 * lit(na, nb, nz)) : shade(col, lit(na, nb, nz));
      else fill = top === 'w' || top === 'g' ? shade(nz > 0.6 * Math.hypot(na, nb, nz) ? glassHi : glass, lit(na, nb, nz)) : top === 'd' ? '#15181b' : roofCol && top === 'r' ? roofCol : shade(top === 'r' && M.roofCol ? M.roofCol : col, lit(na, nb, nz) * 1.02);
      const ctr = p.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4, s[2] + q[2] / 4], [0, 0, 0]);
      faces.push({ pts: p.map(q => P(q[0], q[1], q[2])), d: (dy * ctr[0] + dx * ctr[1]) * VY + ctr[2] * VZ, fill });
    }
  }
  // end caps
  for (const [i, sg] of [[0, 1], [M.st.length - 1, -1]]) {
    if (vis(sg, 0, 0) <= 0) continue;
    const a = M.st[i][0];
    faces.push({ pts: rings[i].map(q => P(a, q[0], q[1])), d: dy * a * VY + (rings[i].reduce((t, q) => t + q[1], 0) / rings[i].length) * VZ, fill: shade(col, lit(sg, 0, 0) * 0.95) });
  }
  faces.sort((f, g) => f.d - g.d);
  // far wheels first (they peek out under the sill)
  const wheel = (a, sgn, front) => {
    const b = sgn * (sideW(M, a, M.r) - 0.1), r = M.r, n = 14;
    const ell = (rr, col2) => { ctx.fillStyle = col2; ctx.beginPath(); for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2, q = P(a + Math.cos(t) * rr, b, r + Math.sin(t) * rr); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.fill(); };
    if (front !== undefined) { ell(r + 0.05, '#101214'); }
    ell(r, '#16191c'); ell(r * 0.56, c.snowy ? '#9aa3aa' : '#aab3ba'); ell(r * 0.2, '#5d666e');
  };
  const nearSide = rightVis ? 1 : leftVis ? -1 : 0;
  for (const a of M.axles) { if (nearSide !== 1) wheel(a, 1); if (nearSide !== -1) wheel(a, -1); }
  ctx.lineWidth = 0.025; ctx.lineJoin = 'round';
  for (const f of faces) { ctx.fillStyle = ctx.strokeStyle = f.fill; ctx.beginPath(); ctx.moveTo(f.pts[0][0], f.pts[0][1]); for (let k = 1; k < f.pts.length; k++) ctx.lineTo(f.pts[k][0], f.pts[k][1]); ctx.closePath(); ctx.fill(); ctx.stroke(); } // the stroke closes hairline seams between faces
  if (M.heavy) { // buses, trolleybuses, trams: their own livery decals, no car lamps or plates
    const sideDecal = (sgn, poly, fill) => { ctx.fillStyle = fill; ctx.beginPath(); poly.forEach(([a, z], k) => { const q = P(a, sgn * (sideW(M, a, z) + 0.012), z); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fill(); };
    const endDecal = (a, poly, fill) => { ctx.fillStyle = fill; ctx.beginPath(); poly.forEach(([b, z], k) => { const q = P(a, b, z); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fill(); };
    return { sideDecal, endDecal, sides: [rightVis ? 1 : 0, leftVis ? -1 : 0].filter(Boolean), frontVis, rearVis, P, M, wheel, nearSide };
  }

  // decals on a side: polygon given in (a, z), pushed onto the side surface
  const sideDecal = (sgn, poly, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    poly.forEach(([a, z], k) => { const q = P(a, sgn * (sideW(M, a, z) + 0.012), z); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
    ctx.closePath(); ctx.fill();
  };
  const topDecal = (poly, fill) => { // on the bonnet/roof: (a, b), z from the top line
    ctx.fillStyle = fill; ctx.beginPath();
    poly.forEach(([a, b], k) => { const q = P(a, b, topZ(M, a) + 0.012); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
    ctx.closePath(); ctx.fill();
  };
  const endDecal = (a, poly, fill) => { ctx.fillStyle = fill; ctx.beginPath(); poly.forEach(([b, z], k) => { const q = P(a, b, z); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fill(); };
  const sides = [rightVis ? 1 : 0, leftVis ? -1 : 0].filter(Boolean);
  const [hA0, hA1, hZ0, hZ1] = M.head, [tA0, tA1, tZ0, tZ1] = M.tail, a0 = M.st[0][0], aN = M.st[M.st.length - 1][0];
  for (const sg of sides) {
    // door shut lines and handles, the sill
    const dl = shade(col, 0.62);
    sideDecal(sg, [[a0 - 0.05, M.st[0][2] + 0.02], [aN + 0.05, M.st[M.st.length - 1][2] + 0.02], [aN + 0.05, M.st[M.st.length - 1][2] + 0.09], [a0 - 0.05, M.st[0][2] + 0.09]], shade(col, 0.72));
    for (const a of [M.axles[0] - M.r - 0.35, (M.axles[0] + M.axles[1]) / 2 - 0.05, M.axles[1] + M.r + 0.1]) sideDecal(sg, [[a, 0.34], [a - 0.03, 0.34], [a - 0.03, 0.9], [a, 0.9]], dl);
    sideDecal(sg, [[0.2, 0.8], [0.0, 0.8], [0.0, 0.84], [0.2, 0.84]], dl);
    // lamps wrapping round the corners
    sideDecal(sg, [[hA1, hZ0 + 0.03], [hA0, hZ0], [hA0, hZ1 - 0.02], [hA1, hZ1]], '#dfe6ea');
    sideDecal(sg, [[tA1, tZ0], [tA0, tZ0 + 0.02], [tA0, tZ1], [tA1, tZ1]], '#a3201b');
  }
  const chrome = M.chrome ? '#c9ced2' : null;
  if (frontVis) {
    const s = M.st[0];
    for (const sg of [1, -1]) endDecal(a0 + 0.005, [[sg * s[1] * 0.55, hZ0], [sg * s[3] * 0.98, hZ0], [sg * s[3] * 0.98, hZ1], [sg * s[1] * 0.55, hZ1]], '#e6ecef');
    endDecal(a0 + 0.006, [[-s[1] * 0.45, hZ0 - 0.02], [s[1] * 0.45, hZ0 - 0.02], [s[1] * 0.45, hZ0 - 0.1], [-s[1] * 0.45, hZ0 - 0.1]], '#22272c'); // grille
    if (chrome) endDecal(a0 + 0.007, [[-s[1], 0.36], [s[1], 0.36], [s[1], 0.46], [-s[1], 0.46]], chrome);
    if (!opts.noPlate) endDecal(a0 + 0.008, [[-0.26, M.plateF], [0.26, M.plateF], [0.26, M.plateF + 0.11], [-0.26, M.plateF + 0.11]], opts.plate || '#eef0f2');
  }
  if (rearVis) {
    const s = M.st[M.st.length - 1];
    for (const sg of [1, -1]) endDecal(aN - 0.005, [[sg * s[1] * 0.55, tZ0], [sg * s[3] * 0.98, tZ0], [sg * s[3] * 0.98, tZ1], [sg * s[1] * 0.55, tZ1]], '#b02219');
    if (chrome) endDecal(aN - 0.007, [[-s[1], 0.38], [s[1], 0.38], [s[1], 0.48], [-s[1], 0.48]], chrome);
    if (!opts.noPlate) endDecal(aN - 0.008, [[-0.26, M.plateR], [0.26, M.plateR], [0.26, M.plateR + 0.11], [-0.26, M.plateR + 0.11]], opts.plate || '#eef0f2');
  }
  // mirrors
  const mirror = sg => { const b0 = sg * 0.87, b1 = sg * 1.02, aa = M.st[0][0] > 2.1 ? 0.92 : 0.8; ctx.fillStyle = opts.mirror || shade(col, 0.95); ctx.beginPath(); const q = [P(aa, b0, 0.98), P(aa, b1, 1.0), P(aa - 0.2, b1, 1.0), P(aa - 0.2, b1, 1.1), P(aa, b1, 1.12), P(aa, b0, 1.1)]; q.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); };
  for (const sg of [1, -1]) if (sides.includes(sg) || frontVis) mirror(sg);
  // near wheels in their arches
  for (const a of M.axles) if (nearSide) wheel(a, nearSide, true);
  return { sideDecal, topDecal, endDecal, sides, frontVis, rearVis, P, M };
}

// Ukrainian patrol police Prius: white, blue-over-yellow band along the sill that sweeps up the rear quarter,
// ПОЛІЦІЯ on the front doors and the bonnet, the blue bonnet panel with the star, white mirrors, blue plates
export function drawPolicePrius(ctx, c, now) {
  const W = '#f6f8f9';
  const d = drawCarBody(ctx, 'prius', c, W, { plate: '#1f4fa8', mirror: '#f2f4f6' });
  const blue = '#1d3f95', yel = '#f4c400', ink = '#1a1c20';
  for (const sg of d.sides) {
    // the band: yellow under blue, z 0.42-0.58 along the doors, rising over the rear arch to the C-pillar
    d.sideDecal(sg, [[2.15, 0.50], [-1.15, 0.42], [-1.55, 0.62], [-1.80, 1.17], [-1.72, 1.17], [-1.47, 0.70], [-1.12, 0.50], [2.15, 0.58]], yel);
    d.sideDecal(sg, [[2.15, 0.58], [-1.12, 0.50], [-1.47, 0.70], [-1.72, 1.17], [-1.66, 1.25], [-1.40, 0.79], [-1.08, 0.58], [2.15, 0.66]], blue);
    // ПОЛІЦІЯ on the front door, the star on the rear door, the fleet number on the wing
    for (let k = 0; k < 7; k++) { const a = 0.88 - k * 0.11; d.sideDecal(sg, [[a, 0.70], [a - 0.08, 0.70], [a - 0.08, 0.80], [a, 0.80]], ink); }
    d.sideDecal(sg, [[-0.48, 0.74], [-0.66, 0.74], [-0.66, 0.88], [-0.48, 0.88]], '#8e8f7c');
    d.sideDecal(sg, [[1.28, 0.78], [0.98, 0.78], [0.98, 0.86], [1.28, 0.86]], blue);
  }
  // bonnet: the blue panel with the star at the windscreen, ПОЛІЦІЯ, yellow lines from the lamps to the pillars
  d.topDecal([[1.32, -0.62], [1.32, 0.62], [1.62, 0.4], [1.62, -0.4]], blue);
  d.topDecal([[1.43, -0.08], [1.43, 0.08], [1.53, 0.08], [1.53, -0.08]], '#c9c8b0');
  for (let k = 0; k < 7; k++) { const b = -0.39 + k * 0.115; d.topDecal([[1.95, b], [1.95, b + 0.08], [1.82, b + 0.08], [1.82, b]], ink); }
  for (const sg of [1, -1]) d.topDecal([[2.12, sg * 0.66], [2.12, sg * 0.74], [1.32, sg * 0.76], [1.32, sg * 0.68]], yel);
  if (d.frontVis) for (const sg of [1, -1]) d.endDecal(2.245, [[sg * 0.08, 0.5], [sg * 0.42, 0.62], [sg * 0.42, 0.66], [sg * 0.08, 0.54]], yel);
  return d;
}
// the light bar across the roof over the B-pillar: blue domes, flashing red and blue on a call
export function drawLightBar(ctx, c, now, d) {
  const P = d.P, z0 = 1.5, z1 = 1.64, a0 = -0.06, a1 = -0.34;
  const quad = (q, f) => { ctx.fillStyle = f; ctx.beginPath(); q.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); };
  const mode = c.lights, ph = Math.floor(now * 7) % 4;
  const domes = [[-0.6, -0.04], [0.04, 0.6]];
  domes.forEach(([b0, b1], k) => {
    const on = mode && (k === 0 ? ph === 0 || ph === 2 : ph === 1 || ph === 3), col = on ? (k === 0 && mode === 'redblue' ? '#ff2b2b' : '#3f8bff') : '#2a5bd7';
    const ae = c.dy < 0 ? a1 : a0; // the end facing the camera: the rear when driving away
    quad([P(ae, b0, z0), P(ae, b1, z0), P(ae, b1, z1), P(ae, b0, z1)], shade(col, 0.75));
    const sb = c.dx > 0 ? b1 : b0;
    quad([P(a0, sb, z0), P(a1, sb, z0), P(a1, sb, z1), P(a0, sb, z1)], shade(col, 0.85));
    quad([P(a0, b0, z1), P(a0, b1, z1), P(a1, b1, z1), P(a1, b0, z1)], col);
    if (on) {
      const [x, y] = P((a0 + a1) / 2, (b0 + b1) / 2, z1);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 0, x, y, 1.8); g.addColorStop(0, col + '99'); g.addColorStop(1, col + '00');
      ctx.fillStyle = g; ctx.fillRect(x - 1.8, y - 1.8, 3.6, 3.6); ctx.globalCompositeOperation = 'source-over';
    }
  });
}
// what Kryvyi Rih drives: lots of Lanos and Zhiguli, Logans and Octavias, an old Passat estate, a Niva, a Tavria, a crossover
// the roof of a model for things carried on it (kr/convoy.js): its front and rear ends along the car, half width, height;
// the belt line (bottom of the side windows) and the body's widest half width
// written from tools/car_models.py (the models of the vehicle atlas): roof panel ends and half width, its top,
// the belt line, the body's half width at the roof, the widest half width, the bumpers
const ROOFS = {"prius":{"f":0.1,"r":-0.76,"w":0.58,"z":1.53,"belt":0.93,"bw":0.87,"side":0.87,"front":2.24,"back":-2.24},"lanos":{"f":0.0,"r":-0.63,"w":0.55,"z":1.44,"belt":0.88,"bw":0.84,"side":0.84,"front":2.12,"back":-2.12},"aveo":{"f":-0.04,"r":-1.4,"w":0.57,"z":1.52,"belt":0.95,"bw":0.84,"side":0.84,"front":1.96,"back":-1.96},"vaz":{"f":0.0,"r":-0.96,"w":0.57,"z":1.44,"belt":0.9,"bw":0.81,"side":0.81,"front":2.07,"back":-2.07},"octavia":{"f":0.04,"r":-0.83,"w":0.59,"z":1.49,"belt":0.94,"bw":0.89,"side":0.89,"front":2.29,"back":-2.29},"passat":{"f":0.04,"r":-0.88,"w":0.61,"z":1.5,"belt":0.94,"bw":0.91,"side":0.91,"front":2.34,"back":-2.34},"logan":{"f":0.0,"r":-0.8,"w":0.61,"z":1.55,"belt":0.96,"bw":0.87,"side":0.87,"front":2.12,"back":-2.12},"tucson":{"f":0.04,"r":-1.6,"w":0.65,"z":1.65,"belt":1.09,"bw":0.92,"side":0.92,"front":2.17,"back":-2.17},"niva":{"f":0.1,"r":-1.64,"w":0.61,"z":1.65,"belt":1.03,"bw":0.84,"side":0.84,"front":1.87,"back":-1.87},"tavria":{"f":-0.04,"r":-1.13,"w":0.54,"z":1.43,"belt":0.91,"bw":0.78,"side":0.78,"front":1.85,"back":-1.85}};
export function roofOf(model) { return ROOFS[model] || ROOFS.lanos; }
export const CAR_MODELS = ['lanos', 'aveo', 'vaz', 'prius', 'lanos', 'vaz', 'octavia', 'passat', 'logan', 'tucson', 'niva', 'tavria', 'lanos', 'logan', 'octavia', 'aveo'];
export const MODEL_DIMS = { prius: [4.48, 0.87], lanos: [4.24, 0.84], aveo: [3.92, 0.84], vaz: [4.15, 0.84],
  octavia: [4.57, 0.885], passat: [4.68, 0.87], logan: [4.25, 0.87], tucson: [4.33, 0.915], niva: [3.74, 0.84], tavria: [3.71, 0.775] };
