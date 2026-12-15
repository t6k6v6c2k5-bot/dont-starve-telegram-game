// Proposed section tables: zones = materials of the ring segments P0-P1, P1-P2, P2-P3, P3-crown
// (low = paint, side = side kind of the station: g glass / b paint, top = top kind: w windscreen, g rear glass, r roof, d black display, h paint)
import { drawCarBody } from './cars.js';
const Z = ['low', 'side', 'low', 'top'];
export const HEAVY = {
  // LAZ E183D1 trolleybus: 11.97 x 2.50 x 3.05 body (3.45 over the equipment pod), wheelbase 5.85, wheels 275/70R22.5
  laz: { heavy: true, zones: Z, axles: [3.36, -2.49], r: 0.48, st: [
    [ 5.985, 1.10, .32, 1.14, .90, 1.13, .95, 1.08, 1.00, .02, 'w', 'g'], // front panel/bumper (cap); next stretch = raked windscreen
    [ 5.82, 1.22, .30, 1.25, .95, 1.25, 2.60, 1.16, 2.66, .03, 'd', 'b'],  // windscreen top; next = destination display
    [ 5.76, 1.25, .30, 1.25, .95, 1.25, 2.62, 1.18, 2.98, .04, 'r', 'g'],  // roof front edge, driver window from here
    [ 4.56, 1.25, .30, 1.25, .95, 1.25, 2.62, 1.18, 2.98, .04, 'r', 'g'],
    [ 4.54, 1.25, .30, 1.25, 1.12, 1.25, 2.62, 1.18, 2.98, .04, 'r', 'g'], // sill steps up to the saloon windows
    [-5.76, 1.25, .32, 1.25, 1.12, 1.25, 2.62, 1.18, 2.98, .04, 'r', 'b'],
    [-5.92, 1.22, .34, 1.24, 1.12, 1.24, 2.62, 1.14, 2.96, .03, 'r', 'b'],
    [-5.985, 1.16, .36, 1.18, 1.12, 1.18, 2.60, 1.08, 2.92, .02, 'r', 'b'], // rear wall (cap): rear window z 1.75-2.55
  ] },
  lazPod: { heavy: true, axles: [], r: .1, st: [ // traction equipment fairing on the roof
    [ 1.10, .70, 2.99, .80, 3.06, .78, 3.14, .55, 3.18, 0, 'h', 'b'],
    [ 0.70, .95, 2.99, .97, 3.12, .95, 3.38, .80, 3.44, .01, 'h', 'b'],
    [-4.00, .95, 2.99, .97, 3.12, .95, 3.38, .80, 3.44, .01, 'h', 'b'],
    [-4.40, .70, 2.99, .80, 3.06, .78, 3.18, .55, 3.24, 0, 'h', 'b'],
  ] },
  // Tatra T3SU: 14.00 x 2.50 x 3.06, bogie centres +-3.20, bogie wheelbase 1.90, wheels 0.70
  t3: { heavy: true, zones: Z, axles: [4.15, 2.25, -2.25, -4.15], r: 0.35, st: [
    [ 7.00, .70, .45, .78, 1.05, .74, 1.20, .62, 1.25, .05, 'w', 'g'], // nose (cap): headlamps z ~1.0; next = raked windscreen
    [ 6.62, 1.08, .40, 1.15, 1.30, 1.10, 2.40, .98, 2.62, .08, 'r', 'b'],
    [ 6.10, 1.22, .38, 1.25, 1.45, 1.24, 2.45, 1.12, 2.95, .08, 'r', 'g'],
    [ 5.40, 1.25, .38, 1.25, 1.50, 1.25, 2.45, 1.14, 3.02, .04, 'r', 'g'],
    [-5.40, 1.25, .38, 1.25, 1.50, 1.25, 2.45, 1.14, 3.02, .04, 'r', 'g'],
    [-6.10, 1.22, .38, 1.25, 1.45, 1.24, 2.45, 1.12, 2.95, .08, 'r', 'b'],
    [-6.62, 1.08, .40, 1.15, 1.30, 1.10, 2.40, .98, 2.62, .08, 'g', 'g'],
    [-7.00, .70, .45, .78, 1.05, .74, 1.20, .62, 1.25, .05, 'g', 'g'],
  ] },
  // Bogdan A092 (Isuzu NQR chassis): 7.05 x 2.28 x 2.90, wheelbase 3.815, wheels 215/75R17.5
  a092: { heavy: true, zones: Z, axles: [2.30, -1.515], r: 0.385, st: [
    [ 3.525, 1.00, .38, 1.06, 1.05, 1.04, 1.10, .98, 1.14, .02, 'w', 'g'], // grille/bumper (cap); next = windscreen
    [ 3.22, 1.12, .36, 1.14, 1.12, 1.13, 2.30, 1.06, 2.42, .03, 'd', 'b'],
    [ 3.12, 1.14, .36, 1.14, 1.12, 1.14, 2.35, 1.08, 2.80, .04, 'r', 'g'],  // destination box front
    [ 2.00, 1.14, .36, 1.14, 1.30, 1.14, 2.30, 1.06, 2.72, .04, 'r', 'g'],
    [-3.40, 1.14, .42, 1.14, 1.30, 1.14, 2.30, 1.06, 2.72, .04, 'r', 'b'],
    [-3.525, 1.08, .45, 1.10, 1.30, 1.10, 2.28, 1.02, 2.68, .03, 'r', 'b'], // rear wall (cap): window z 1.45-2.25
  ] },
};
const DK = '#1e2a35';
function doors(d, list, z0, z1, frame) { // right side (+b) doors: dark glazed leaves with a seam
  if (!d.sides.includes(1)) return;
  for (const [a0, a1, n] of list) { d.sideDecal(1, [[a0, z0], [a1, z0], [a1, z1], [a0, z1]], frame); const w = (a0 - a1) / n; for (let k = 0; k < n; k++) d.sideDecal(1, [[a0 - k * w - 0.03, z0 + 0.05], [a0 - (k + 1) * w + 0.03, z0 + 0.05], [a0 - (k + 1) * w + 0.03, z1 - 0.05], [a0 - k * w - 0.03, z1 - 0.05]], DK); }
}
function pillars(d, from, to, step, z0, z1, col) { for (const sg of d.sides) for (let a = from; a > to; a -= step) d.sideDecal(sg, [[a, z0], [a - 0.07, z0], [a - 0.07, z1], [a, z1]], col); }
function wheelsNear(d) { if (d.nearSide) for (const a of d.M.axles) d.wheel(a, d.nearSide, true); }
export function drawHeavy(ctx, kind, c) {
  const P = (a, b, z) => [c.dx * a - c.dy * b, c.dy * a + c.dx * b - z * 0.8];
  if (kind === 'laz') {
    const d = drawCarBody(ctx, HEAVY.laz, c, '#e9ece8');
    for (const sg of d.sides) d.sideDecal(sg, [[5.9, .32], [-5.9, .32], [-5.9, .62], [5.9, .62]], '#2f6db5'); // skirt band
    pillars(d, 4.0, -5.6, 1.45, 1.12, 2.62, '#2a3138');
    doors(d, [[5.62, 4.62, 2], [0.62, -0.62, 2], [-3.30, -4.50, 2]], .34, 2.55, '#2a3138');
    if (d.rearVis) d.endDecal(-5.99, [[-.9, 1.75], [.9, 1.75], [.9, 2.55], [-.9, 2.55]], DK);
    if (d.frontVis) { for (const sg of [1, -1]) d.endDecal(5.99, [[sg * .75, .55], [sg * 1.05, .55], [sg * 1.05, .72], [sg * .75, .72]], '#e6ecef'); d.endDecal(5.99, [[-.26, .40], [.26, .40], [.26, .51], [-.26, .51]], '#eef0f2'); }
    wheelsNear(d);
    drawCarBody(ctx, HEAVY.lazPod, c, '#d9dee2');
    ctx.strokeStyle = '#22272c'; ctx.lineWidth = 0.08;
    for (const b of [-0.3, 0.3]) { const p0 = P(0.5, b, 3.46), p1 = P(-4.9, b, 5.8); ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...p1); ctx.stroke(); }
  } else if (kind === 't3') {
    const d = drawCarBody(ctx, HEAVY.t3, c, '#ece3c8');
    for (const sg of d.sides) { d.sideDecal(sg, [[6.6, .40], [-6.6, .40], [-6.6, 1.25], [6.6, 1.25]], '#c4372f'); d.sideDecal(sg, [[6.0, 2.55], [-6.0, 2.55], [-6.0, 2.68], [6.0, 2.68]], '#c4372f'); }
    pillars(d, 5.3, -5.4, 1.55, 1.50, 2.45, '#ece3c8');
    doors(d, [[5.35, 4.15, 2], [0.62, -0.62, 2], [-4.15, -5.35, 2]], .40, 2.42, '#c4372f');
    if (d.frontVis) for (const sg of [1, -1]) d.endDecal(7.005, [[sg * .30, .92], [sg * .48, .92], [sg * .48, 1.04], [sg * .30, 1.04]], '#f4f1dc');
    wheelsNear(d);
    // pantograph (folded diamond to the wire at 5.9)
    ctx.strokeStyle = '#22272c'; ctx.lineWidth = 0.08; const q = [P(0.9, 0, 3.08), P(1.5, 0, 4.5), P(0.5, 0, 5.9), P(-0.5, 0, 4.5), P(0.1, 0, 3.08)];
    ctx.beginPath(); q.forEach((p, k) => k ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.stroke();
    const h0 = P(0.5, -0.7, 5.9), h1 = P(0.5, 0.7, 5.9); ctx.beginPath(); ctx.moveTo(...h0); ctx.lineTo(...h1); ctx.stroke();
  } else {
    const d = drawCarBody(ctx, HEAVY.a092, c, '#f2c230');
    pillars(d, 1.10, -3.3, 1.1, 1.30, 2.30, '#2a3138');
    doors(d, [[1.98, 1.06, 1]], .45, 2.25, '#2a3138');
    if (d.frontVis) { for (const sg of [1, -1]) d.endDecal(3.53, [[sg * .55, .78], [sg * .95, .78], [sg * .95, .94], [sg * .55, .94]], '#e6ecef'); d.endDecal(3.53, [[-.26, .45], [.26, .45], [.26, .56], [-.26, .56]], '#eef0f2'); }
    if (d.rearVis) d.endDecal(-3.53, [[-.85, 1.45], [.85, 1.45], [.85, 2.25], [-.85, 2.25]], DK);
    wheelsNear(d);
  }
}
