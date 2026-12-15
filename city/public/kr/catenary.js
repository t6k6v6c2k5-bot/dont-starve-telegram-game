// Overhead contact network: trolleybus wires over the roads that carry them in OSM (route=trolleybus,
// trolley_wire=yes) and tram wires over the tram tracks. Built by the rules of the real thing:
// trolleybus = two wires 0.6 m apart over each direction's lane at 5.8 m, steel poles on both kerbs every
// ~34 m with a cross-span between them and droppers to the wires; tram = one wire over each track on
// bracket arms from poles beside the track.
import { laneOffset, onCarriageway } from './traffic.js';
const K = 0.8, ZW = 5.8, ZS = 7.3, ZP = 8.2, SPAN = 34;

function offsetLine(p, o) { // polyline offset to the right by o (y-down screen coords)
  const out = [], n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1], L = Math.hypot(dx, dy) || 1;
    out.push(p[2 * i] - dy / L * o, p[2 * i + 1] + dx / L * o);
  }
  return out;
}
function along(p, d) {
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], L = Math.hypot(dx, dy);
    if (d <= L || i === p.length - 2) { const k = L ? Math.min(1, d / L) : 0; return { x: p[i - 2] + dx * k, y: p[i - 1] + dy * k, dx: L ? dx / L : 1, dy: L ? dy / L : 0 }; }
    d -= L;
  }
  return { x: p[0], y: p[1], dx: 1, dy: 0 };
}
export function catenaryOf(t) {
  if (t._cat) return t._cat;
  const poles = [], spans = [], wires = [], arms = [];
  const nearCrossing = (x, y) => t.pts.some(q => (q.kind === 'crossing' || q.kind === 'crossing_sig') && Math.abs(q.x - x) < 5 && Math.abs(q.y - y) < 5);
  for (const r of t.roads) {
    if (!(r.flags & 4) || r.flags & 2) continue;
    const lane = laneOffset(r, 0), offsets = [lane - 0.3, lane + 0.3];
    if (!(r.flags & 8)) offsets.unshift(-lane - 0.3, -lane + 0.3);
    for (const o of offsets) wires.push(offsetLine(r.pts, o));
    for (let d = 12; d < r.len - 4; d += SPAN) {
      const q = along(r.pts, d), kb = r.w / 2 + 0.7;
      const L = [q.x + q.dy * kb, q.y - q.dx * kb], Rr = [q.x - q.dy * kb, q.y + q.dx * kb];
      if (nearCrossing(q.x, q.y)) continue;
      const okL = !onCarriageway(L[0], L[1], 0.2), okR = !onCarriageway(Rr[0], Rr[1], 0.2);
      if (!okL && !okR) continue;
      const drops = offsets.map(o => [q.x - q.dy * o, q.y + q.dx * o]);
      if (okL && okR) { poles.push({ x: L[0], y: L[1] }, { x: Rr[0], y: Rr[1] }); spans.push({ a: L, b: Rr, drops }); }
      else { // one kerb is the other half of a dual carriageway: a cantilever bracket from the free side, as on the real prospects
        const a = okL ? L : Rr, far = okL ? lane + 0.6 : offsets[0] - 0.3;
        poles.push({ x: a[0], y: a[1] }); spans.push({ a, b: [q.x - q.dy * far, q.y + q.dx * far], drops, cant: true });
      }
    }
  }
  for (const r of t.rails) {
    if ((r.cls !== 'tram' && r.cls !== 'lrt') || r.flags & 2) continue;
    wires.push(r.pts.slice());
    for (let d = 10; d < r.len - 4; d += SPAN) {
      const q = along(r.pts, d), P = [q.x - q.dy * 3.2, q.y + q.dx * 3.2];
      if (nearCrossing(q.x, q.y) || onCarriageway(P[0], P[1], 0.2)) continue;
      poles.push({ x: P[0], y: P[1] });
      arms.push({ a: P, b: [q.x, q.y] });
    }
  }
  return (t._cat = { poles, spans, wires, arms });
}
export function drawCatPole(ctx, p) {
  ctx.fillStyle = 'rgba(40,55,80,.22)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 3.2, p.y - 1.2); ctx.lineTo(p.x + 3.25, p.y - 1.05); ctx.lineTo(p.x + 0.1, p.y + 0.1); ctx.fill(); // shadow to the north-west
  ctx.fillStyle = '#7b8288'; ctx.fillRect(p.x - 0.09, p.y - ZP * K, 0.18, ZP * K);
  ctx.fillStyle = '#5d6369'; ctx.fillRect(p.x - 0.16, p.y - 0.5 * K, 0.32, 0.5 * K); // the foot
  ctx.fillStyle = '#f2f6f9'; ctx.fillRect(p.x - 0.16, p.y - 0.55 * K, 0.32, 0.07);  // snow on the foot
}
export function drawCatWires(ctx, cat, s) {
  const lw = Math.max(0.05, 0.75 / s);
  ctx.lineWidth = lw; ctx.strokeStyle = 'rgba(32,36,42,.85)'; ctx.beginPath();
  for (const w of cat.wires) { ctx.moveTo(w[0], w[1] - ZW * K); for (let i = 2; i < w.length; i += 2) ctx.lineTo(w[i], w[i + 1] - ZW * K); }
  ctx.stroke();
  ctx.lineWidth = lw * 0.8; ctx.strokeStyle = 'rgba(45,50,58,.75)'; ctx.beginPath();
  for (const sp of cat.spans) { // cross-span with a little sag, droppers to each wire
    const ax = sp.a[0], ay = sp.a[1] - ZS * K, bx = sp.b[0], by = sp.b[1] - ZS * K;
    ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 0.35, bx, by);
    for (const [x, y] of sp.drops) { const k = ((x - sp.a[0]) * (sp.b[0] - sp.a[0]) + (y - sp.a[1]) * (sp.b[1] - sp.a[1])) / ((sp.b[0] - sp.a[0]) ** 2 + (sp.b[1] - sp.a[1]) ** 2 || 1), sag = 4 * k * (1 - k) * 0.35 * 0.5; ctx.moveTo(x, y - ZW * K); ctx.lineTo(x, y - ZS * K + sag); }
  }
  for (const a of cat.arms) { ctx.moveTo(a.a[0], a.a[1] - 6.6 * K); ctx.lineTo(a.b[0], a.b[1] - 6.3 * K); ctx.lineTo(a.b[0], a.b[1] - ZW * K); }
  ctx.stroke();
}
