// The New Year motor rally's route (kr/convoy.js): from the Kozak Rih monument to the 44th kvartal along the real
// roads of build/map, in its own lane, corners rounded the way a car takes them. Writes public/kr/convoy_route.json.
//   node tools/convoy-route.mjs [x0 y0 x1 y1]
import fs from 'node:fs';
const B = new URL('../build/map/', import.meta.url).pathname, OUT = new URL('../public/kr/convoy_route.json', import.meta.url).pathname;
const M = JSON.parse(fs.readFileSync(B + 'meta.json')), TS = M.ts, Q = M.q;
const [X0, Y0, X1, Y1] = process.argv.length > 5 ? process.argv.slice(2, 6).map(Number) : [14560, 23700, 20330, 10180];
const COST = { pri: 1, sec: 1.1, ter: 1.35, res: 2.6 }; // keep to the big roads, as a parade would
const lanesOf = r => Math.max(1, Math.floor((r.flags & 8 ? r.w : r.w / 2) / 3.2));
// the lane the column keeps, right of the way's line: the only lane on a narrow road, else the one next to the centre
// (an escorted column keeps out of the kerb lane, which is left to the traffic it passes)
const laneOff = r => { const n = lanesOf(r), k = n - 1; return r.flags & 8 ? r.w / 2 - (k + 0.5) * r.w / n : Math.max(1.2, r.w / 2 - (k + 0.5) * (r.w / 2) / n); };

// --- the graph: every vertex a node (snapped within 1.2 m across pieces and tile seams), every segment an edge
const nodes = [], grid = new Map(), adj = [];
const gk = (x, y) => Math.floor(x / 4) + ',' + Math.floor(y / 4);
function node(x, y) {
  const cx = Math.floor(x / 4), cy = Math.floor(y / 4);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of grid.get((cx + i) + ',' + (cy + j)) || []) if (Math.hypot(nodes[n][0] - x, nodes[n][1] - y) < 1.2) return n;
  const id = nodes.length; nodes.push([x, y]); adj.push([]);
  const k = gk(x, y); (grid.get(k) || grid.set(k, []).get(k)).push(id); return id;
}
const lo = Math.min(X0, X1) - 2500, hi = Math.max(X0, X1) + 2500, lo2 = Math.min(Y0, Y1) - 2500, hi2 = Math.max(Y0, Y1) + 2500;
const segs = [], ends = [], sgrid = new Map(); let pieces = 0;
for (let i = Math.floor(lo / TS); i <= Math.floor(hi / TS); i++) for (let j = Math.floor(lo2 / TS); j <= Math.floor(hi2 / TS); j++) {
  let raw; try { raw = JSON.parse(fs.readFileSync(`${B}t/${i}_${j}.json`)); } catch { continue; }
  for (const a of raw.r) {
    const cls = M.roads[a[0]], flags = a[2];
    if (!COST[cls] || flags & 2 || flags & 16) continue;
    const r = { id: pieces++, cls, w: a[1] / 2, flags, name: a[3] >= 0 ? raw.n[a[3]] : null }, pts = [];
    let x = 0, y = 0; for (let k = 4; k < a.length; k += 2) { x += a[k]; y += a[k + 1]; pts.push([i * TS + x / Q, j * TS + y / Q]); }
    ends.push([pts[0], r], [pts[pts.length - 1], r]);
    for (let k = 1; k < pts.length; k++) {
      const sg = { a: pts[k - 1], b: pts[k], r, cuts: [] }; segs.push(sg);
      const x0 = Math.min(sg.a[0], sg.b[0]) - 12, x1 = Math.max(sg.a[0], sg.b[0]) + 12, y0 = Math.min(sg.a[1], sg.b[1]) - 12, y1 = Math.max(sg.a[1], sg.b[1]) + 12;
      for (let cx = Math.floor(x0 / 16); cx <= Math.floor(x1 / 16); cx++) for (let cy = Math.floor(y0 / 16); cy <= Math.floor(y1 / 16); cy++) { const kk = cx + ',' + cy; (sgrid.get(kk) || sgrid.set(kk, []).get(kk)).push(sg); }
    }
  }
}
// a side street that ends on the main road's interior (the shared vertex was simplified away): cut the main road there
for (const [[x, y], r] of ends) for (const sg of sgrid.get(Math.floor(x / 16) + ',' + Math.floor(y / 16)) || []) {
  if (sg.r === r) continue;
  const dx = sg.b[0] - sg.a[0], dy = sg.b[1] - sg.a[1], L2 = dx * dx + dy * dy; if (!L2) continue;
  const u = ((x - sg.a[0]) * dx + (y - sg.a[1]) * dy) / L2; if (u <= 0.02 || u >= 0.98) continue;
  const px = sg.a[0] + dx * u, py = sg.a[1] + dy * u, d = Math.hypot(px - x, py - y);
  if (d < Math.max(1.5, sg.r.w / 2 + 0.5)) sg.cuts.push({ u, p: [px, py], end: [x, y], r });
}
const link = (u, v, L, r, both) => { if (u === v) return; adj[u].push({ v, L, c: L * COST[r.cls], r }); if (both) adj[v].push({ v: u, L, c: L * COST[r.cls], r }); };
for (const sg of segs) {
  const chain = [sg.a, ...sg.cuts.sort((p, q) => p.u - q.u).map(c => c.p), sg.b].map(p => node(...p));
  const P = [sg.a, ...sg.cuts.map(c => c.p), sg.b];
  for (let k = 1; k < chain.length; k++) link(chain[k - 1], chain[k], Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]), sg.r, !(sg.r.flags & 8));
  for (const c of sg.cuts) { const e = node(...c.end), m = node(...c.p); link(e, m, Math.hypot(c.end[0] - c.p[0], c.end[1] - c.p[1]), c.r, true); }
}
const nearest = (x, y) => { let b = -1, bd = 1e9; nodes.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd && adj[i].length) { bd = d; b = i; } }); return b; };
const s = nearest(X0, Y0), t = nearest(X1, Y1);
// --- A* on node->node with a turn penalty (no U-turns, sharp turns cost): state = (node, previous node)
const H = n => Math.hypot(nodes[n][0] - X1, nodes[n][1] - Y1);
const heap = [], push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].f < heap[m].f) m = l; if (r < heap.length && heap[r].f < heap[m].f) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
const best = new Map(), from = new Map();
push({ n: s, p: -1, g: 0, f: H(s) }); best.set(s + ':-1', 0);
let goal = null;
while (heap.length) {
  const cur = pop(), key = cur.n + ':' + cur.p;
  if (cur.g > best.get(key)) continue;
  if (cur.n === t) { goal = key; break; }
  for (const e of adj[cur.n]) {
    if (e.v === cur.p) continue; // no U-turn
    let turn = 0;
    if (cur.p >= 0) {
      const [ax, ay] = nodes[cur.p], [bx, by] = nodes[cur.n], [cx, cy] = nodes[e.v];
      const d1x = bx - ax, d1y = by - ay, d2x = cx - bx, d2y = cy - by, l1 = Math.hypot(d1x, d1y), l2 = Math.hypot(d2x, d2y);
      const cos = (d1x * d2x + d1y * d2y) / (l1 * l2 || 1);
      if (cos < -0.3) continue; // nothing sharper than ~110 degrees
      if (cos < 0.7) turn = 60 + (0.7 - cos) * 80;
    }
    const g = cur.g + e.c + turn, k2 = e.v + ':' + cur.n;
    if (g < (best.get(k2) ?? Infinity)) { best.set(k2, g); from.set(k2, { key, e }); push({ n: e.v, p: cur.n, g, f: g + H(e.v) }); }
  }
}
if (!goal) { console.error('no route', pieces, nodes.length, s, t); process.exit(1); }
const steps = []; for (let k = goal; from.has(k); k = from.get(k).key) steps.push({ to: +k.split(':')[0], e: from.get(k).e, fromN: +from.get(k).key.split(':')[0] });
steps.reverse();
// --- the lane line: each segment shifted right of the way's direction to the kerb lane's centre
const raw = []; // [x, y, bridge]
for (const st of steps) {
  const [ax, ay] = nodes[st.fromN], [bx, by] = nodes[st.to], L = st.e.L, dx = (bx - ax) / L, dy = (by - ay) / L, off = laneOff(st.e.r);
  const nx = -dy, ny = dx; // screen y grows downwards: (-dy, dx) is to the driver's right
  const n2 = lanesOf(st.e.r), l2 = n2 >= 2 ? (st.e.r.flags & 8 ? st.e.r.w / n2 : st.e.r.w / 2 / n2) : 0; // a second lane right of the column's: its offset
  const br = (st.e.r.flags & 1 ? 1 : 0) + 2 * Math.round(l2 * 10); // bit 0 a bridge, the rest the second lane's offset in dm
  for (let k = 0; k < Math.ceil(L); k++) { const u = k / Math.ceil(L); raw.push([ax + (bx - ax) * u + nx * off, ay + (by - ay) * u + ny * off, br, st.e.r.name || '']); }
}
raw.push([...raw[raw.length - 1]]);
// resample to 1 m, smooth (a ~9 m window rounds the junction corners like a turning car), resample to 2 m
function resample(P, step) {
  const out = [P[0]]; let acc = 0;
  for (let i = 1; i < P.length; i++) {
    let [px, py] = out[out.length - 1]; const [x, y] = P[i];
    let d = Math.hypot(x - P[i - 1][0], y - P[i - 1][1]); acc += d;
    while (acc >= step) { const k = 1 - (acc - step) / d; const nx = P[i - 1][0] + (x - P[i - 1][0]) * k, ny = P[i - 1][1] + (y - P[i - 1][1]) * k; out.push([nx, ny, P[i][2], P[i][3], P[i][4]]); acc -= step; }
  }
  out.push(P[P.length - 1]); return out;
}
let P = resample(raw, 1);
for (let it = 0; it < 3; it++) { const W = 4; P = P.map((p, i) => { let sx = 0, sy = 0, n = 0; for (let k = -W; k <= W; k++) { const q = P[Math.max(0, Math.min(P.length - 1, i + k))]; sx += q[0]; sy += q[1]; n++; } return [sx / n, sy / n, p[2], p[3]]; }); }
// a right turn hugs the kerb: swing out up to 1.4 m toward the road's middle before it and turn tighter (R >= 5.5 m),
// so the car's inner side clears the kerb corner the way a driver's does; left turns cross the junction wide (R >= 9 m)
{
  const n = P.length, hd = i => { const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  let o = new Float64Array(n);
  for (let i = 6; i < n - 6; i++) { let d = hd(i + 6) - hd(i - 6); d = Math.atan2(Math.sin(d), Math.cos(d)); o[i] = d > 0 ? 1.4 * Math.max(0, Math.min(1, (d - 0.25) / 0.5)) : 0; } // y grows down: a right turn turns the heading up
  for (let it = 0; it < 2; it++) { const q = new Float64Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let k = -10; k <= 10; k++) m = Math.max(m, o[Math.max(0, Math.min(n - 1, i + k))] * (1 - Math.abs(k) / 11)); q[i] = m; } o = q; }
  P = P.map((p, i) => { const h = hd(i), hx = Math.cos(h), hy = Math.sin(h); return [p[0] + hy * o[i], p[1] - hx * o[i], p[2], p[3], o[i] > 0.3 ? 5.5 : 9]; }); // (hy, -hx) is the driver's left
}
// no corner tighter than a car turns at a junction (R >= 9 m): relax the points of any sharper bend toward their neighbours
const kAt = i => { const a = P[i - 3], b = P[i], c = P[i + 3], h1 = Math.atan2(b[1] - a[1], b[0] - a[0]), h2 = Math.atan2(c[1] - b[1], c[0] - b[0]); let d = Math.abs(h2 - h1); if (d > Math.PI) d = 2 * Math.PI - d; return d / 3; }; // chord midpoints are 3 m apart
for (let it = 0, sharp = 1; it < 3000 && sharp; it++) {
  sharp = 0;
  for (let i = 3; i < P.length - 3; i++) if (kAt(i) > 1 / (P[i][4] || 9)) {
    sharp++;
    for (let k = Math.max(1, i - 6); k <= Math.min(P.length - 2, i + 6); k++) { P[k] = [(P[k - 1][0] + P[k][0] * 2 + P[k + 1][0]) / 4, (P[k - 1][1] + P[k][1] * 2 + P[k + 1][1]) / 4, P[k][2], P[k][3], P[k][4]]; }
  }
  P = resample(P, 1);
}
{ let mx = 0, ml = 0; for (let i = 3; i < P.length - 3; i++) { mx = Math.max(mx, kAt(i)); if (P[i][4] !== 5.5) ml = Math.max(ml, kAt(i)); } console.log('tightest radius', (1 / mx).toFixed(1), 'm; outside right turns', (1 / ml).toFixed(1), 'm'); }
if (process.env.DUMP1) fs.writeFileSync(process.env.DUMP1, JSON.stringify(P));
P = resample(P, 2);
// bridge decks: a run of bridge samples rises 6 m with 28 m ramps
const z = new Array(P.length).fill(0);
for (let i = 0; i < P.length;) {
  if (!(P[i][2] & 1)) { i++; continue; }
  let j = i; while (j < P.length && (P[j][2] & 1)) j++;
  const n = j - i, R = Math.min(14, n * 0.4);
  for (let k = i; k < j; k++) { const u = Math.max(0, Math.min(1, Math.min(k - i, j - 1 - k) / R)); z[k] = Math.round(6 * u * u * (3 - 2 * u) * 10) / 10; }
  i = j;
}
// the second lane: where the road has one in our direction for a good stretch (no junction turns in it), the column
// may ride two abreast; trimmed 30 m at each end so the cars have room to pull out and back in. l2: offset in dm, or 0
const l2 = P.map(p => p[2] >> 1);
{
  const n = P.length, hd = i => { const a = P[Math.max(0, Math.min(n - 1, i - 3))], b = P[Math.max(0, Math.min(n - 1, i + 3))]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  for (let i = 0; i < n; i++) { let d = hd(i + 8) - hd(i - 8); d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.25 || P[i][4] === 5.5 || z[i]) l2[i] = 0; } // bends and bridges: one file
  for (let i = 0; i < n;) {
    if (!l2[i]) { i++; continue; }
    let j = i; while (j < n && l2[j]) j++;
    const lo = Math.min(...l2.slice(i, j));
    for (let k = i; k < j; k++) l2[k] = j - i >= 110 && k - i >= 15 && j - 1 - k >= 15 ? lo : 0; // 220 m at least, 30 m trimmed off each end
    i = j;
  }
}
// the street names along the way (for the caption: "проезжают ...")
const names = []; P.forEach((p, i) => { if (p[3] && (!names.length || names[names.length - 1][1] !== p[3])) names.push([i, p[3]]); });
const out = { from: 'Козак Ріг', to: '44 квартал', step: 2, pts: P.flatMap(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), z: z.some(v => v) ? z : undefined, l2: l2.some(v => v) ? l2 : undefined, names: names.filter((n, k) => k === 0 || n[0] - names[k - 1][0] > 15) };
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('pieces', pieces, 'nodes', nodes.length, 'route', (P.length - 1) * 2, 'm, samples', P.length, 'bridges', z.filter(v => v).length, 'names', out.names.length);
console.log(out.names.map(n => n[0] * 2 + 'm ' + n[1]).join('\n'));
