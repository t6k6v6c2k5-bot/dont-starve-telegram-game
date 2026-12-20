// The courtyard of a Soviet panel block, filled in: footways from the entrances that stop at the kerb, front gardens
// behind low pipe fences, a bench and an urn at every door, cars parked along the drives and in the car parks, a
// playground, the rubbish site, drying poles and a carpet rack, lamps, shell garages at the edges, and the paths
// trodden across the snow from the doors to the stops, the shops and the next block.
// Planned once per map tile from the tile and its neighbours (so every viewer gets the same yard), using OSM where it
// has the thing (playgrounds, car parks, bins) and filling in the rest. Also the close-up ground detail: snow grain,
// asphalt grain and kerb stones, drawn at the chunk's own resolution so the ground stays sharp at full zoom.
import { META, getTile, tileState, requestTile, tilesIn, hash2, pointAt } from './data.js';
import { sidewalk } from './lanes.js';
import { entrances } from './facade.js';
import { SPR, drawSpr, mkCanvas, SUN, wallGap, treeClear } from './draw.js';
import { G } from './vehicles.js';
import { MODEL_DIMS, CAR_MODELS } from './cars.js';

const K = 0.8;
const CAR_ROAD = new Set(['pri', 'sec', 'ter', 'res', 'svc']);
const FOOT_ROAD = new Set(['foot', 'path', 'ped']);
// occupancy grid flags (1 m cells)
const BLD = 1, NEAR = 2, ROAD = 4, FOOT = 8, PARK = 16, TAKEN = 32, TREE = 64, NOYARD = 128;
const NOYARD_AREAS = new Set(['ind', 'rail', 'cem', 'quarry', 'water', 'pitch', 'garages', 'allot', 'tail', 'rock', 'wood', 'farm', 'wet', 'school', 'market']);
const GM = 24, GN = 512 + GM * 2;

function inRing(r, x, y) {
  let c = false;
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const cross2 = (ax, ay, bx, by, cx, cy, dx, dy) => { // do segments ab and cd properly intersect?
  const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  return d1 * d2 < 0 && d3 * d4 < 0;
};
export function hitsBuilding(b, x0, y0, x1, y1) {
  if (Math.max(x0, x1) < b.bb[0] || Math.min(x0, x1) > b.bb[2] || Math.max(y0, y1) < b.bb[1] || Math.min(y0, y1) > b.bb[3]) return false;
  const r = b.rings[0];
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
    if (cross2(x0, y0, x1, y1, r[j], r[j + 1], r[i], r[i + 1])) return true;
  return inRing(r, (x0 + x1) / 2, (y0 + y1) / 2);
}
const dist = (ax, ay, bx, by) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
  return dist(px, py, ax + dx * u, ay + dy * u);
}

// ---------------------------------------------------------------- planning
// a tile's yard needs its neighbours too (a block or a road of the next tile reaches over the edge)
export function yardPlan(t) {
  if (t.yard !== undefined) return t.yard;
  let wait = false;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const i = t.i + di, j = t.j + dj; if (i < 0 || j < 0 || i >= META.nx || j >= META.ny) continue;
    const st = tileState(i, j);
    if (st === 'missing') { requestTile(i, j); wait = true; } else if (st === 'loading') wait = true;
  }
  if (wait) return null;
  t.yard = buildPlan(t);
  return t.yard;
}
// every tile whose yard can show in the chunk is planned (or the chunk waits)
export function yardReady(x0, y0, cm) {
  if (!META) return true;
  let ok = true;
  for (const [i, j] of tilesIn(x0 - 80, y0 - 80, x0 + cm + 80, y0 + cm + 120)) {
    const t = getTile(i, j);
    if (!t) { if (tileState(i, j) !== 'none') ok = false; continue; }
    if (!yardPlan(t)) ok = false;
  }
  return ok;
}

function buildPlan(t) {
  const ox = t.i * META.ts, oy = t.j * META.ts, gx0 = ox - GM, gy0 = oy - GM;
  const near = [t];
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) { const n = getTile(t.i + di, t.j + dj); if (n) near.push(n); }
  const X0 = gx0, Y0 = gy0, X1 = gx0 + GN, Y1 = gy0 + GN;
  const hits = bb => !(bb[0] > X1 || bb[2] < X0 || bb[1] > Y1 || bb[3] < Y0);
  const g = new Uint8Array(GN * GN);
  const cell = (x, y) => { const cx = Math.floor(x - gx0), cy = Math.floor(y - gy0); return cx < 0 || cy < 0 || cx >= GN || cy >= GN ? -1 : cy * GN + cx; };
  const at = (x, y) => { const k = cell(x, y); return k < 0 ? NOYARD : g[k]; };
  const fillRing = (r, bb, f) => {
    const a = Math.max(0, Math.floor(bb[0] - gx0)), b = Math.min(GN - 1, Math.floor(bb[2] - gx0)), c = Math.max(0, Math.floor(bb[1] - gy0)), d = Math.min(GN - 1, Math.floor(bb[3] - gy0));
    for (let cy = c; cy <= d; cy++) for (let cx = a; cx <= b; cx++) if (inRing(r, gx0 + cx + 0.5, gy0 + cy + 0.5)) g[cy * GN + cx] |= f;
  };
  const fillSeg = (ax, ay, bx, by, rad, f) => {
    const a = Math.max(0, Math.floor(Math.min(ax, bx) - rad - gx0)), b = Math.min(GN - 1, Math.floor(Math.max(ax, bx) + rad - gx0));
    const c = Math.max(0, Math.floor(Math.min(ay, by) - rad - gy0)), d = Math.min(GN - 1, Math.floor(Math.max(ay, by) + rad - gy0));
    for (let cy = c; cy <= d; cy++) for (let cx = a; cx <= b; cx++) if (segDist(gx0 + cx + 0.5, gy0 + cy + 0.5, ax, ay, bx, by) < rad) g[cy * GN + cx] |= f;
  };
  const fillLine = (p, rad, f) => { for (let k = 2; k < p.length; k += 2) fillSeg(p[k - 2], p[k - 1], p[k], p[k + 1], rad, f); };
  const blds = [], roads = [], pts = [], areas = [];
  for (const n of near) {
    for (const b of n.blds) if (hits(b.bb)) blds.push(b);
    for (const r of n.roads) if (!(r.flags & 2)) roads.push(r);
    for (const p of n.pts) if (p.x > X0 - 10 && p.x < X1 + 10 && p.y > Y0 - 10 && p.y < Y1 + 10) pts.push(p);
    for (const a of n.areas) if (hits(a.bb)) areas.push(a);
  }
  for (const a of areas) {
    if (NOYARD_AREAS.has(a.cls)) fillRing(a.rings[0], a.bb, NOYARD);
    else if (a.cls === 'parking') fillRing(a.rings[0], a.bb, PARK);
  }
  for (const b of blds) fillRing(b.rings[0], b.bb, BLD);
  // NEAR: within 1.5 m of a wall (a strip along the facade stays free: walkways, the drip line, the snow off the roof)
  { // a separable 5x5 dilation: rows, then columns
    const h = new Uint8Array(GN * GN);
    for (let cy = 0; cy < GN; cy++) { const o = cy * GN; let run = -9; for (let cx = 0; cx < GN + 2; cx++) { if (cx < GN && g[o + cx] & BLD) run = cx; if (cx - run <= 4 && cx - 2 >= 0 && cx - 2 < GN) h[o + cx - 2] = 1; } }
    for (let cx = 0; cx < GN; cx++) { let run = -9; for (let cy = 0; cy < GN + 2; cy++) { if (cy < GN && h[cy * GN + cx]) run = cy; if (cy - run <= 4 && cy - 2 >= 0 && cy - 2 < GN) g[(cy - 2) * GN + cx] |= NEAR; } }
  }
  for (const r of roads) {
    const p = r.pts; let bb = r._bb; if (!bb) { bb = [1e9, 1e9, -1e9, -1e9]; for (let k = 0; k < p.length; k += 2) { bb[0] = Math.min(bb[0], p[k]); bb[1] = Math.min(bb[1], p[k + 1]); bb[2] = Math.max(bb[2], p[k]); bb[3] = Math.max(bb[3], p[k + 1]); } r._bb = bb; }
    if (bb[0] > X1 + 20 || bb[2] < X0 - 20 || bb[1] > Y1 + 20 || bb[3] < Y0 - 20) continue;
    if (CAR_ROAD.has(r.cls)) fillLine(p, r.w / 2 + 0.72 + sidewalk(r), ROAD);
    else if (FOOT_ROAD.has(r.cls)) fillLine(p, r.w / 2 + 0.3, FOOT);
    else fillLine(p, r.w / 2 + 0.3, ROAD);
  }
  for (const p of pts) if (p.kind === 'bus_stop' && p.bay != null) {
    const dx = Math.cos(p.bay / 1000), dy = Math.sin(p.bay / 1000);
    fillSeg(p.x - dx * 24, p.y - dy * 24, p.x + dx * 12, p.y + dy * 12, 3, ROAD);
  }
  for (const n of near) for (const r of n.rails) if (!(r.flags & 2)) fillLine(r.pts, 2.5, NOYARD);
  for (const n of near) for (const l of n.lines || []) if (l.kind !== 'power' && hits(l.bb)) fillLine(l.pts, 0.6, TAKEN);
  // trees stand clear of the walls (most of the crown, at least 2 m): an OSM tree mapped into or against a block is
  // moved out along the nearest wall's normal, a generated one that cannot be moved onto open ground is dropped
  {
    const drop = new Set();
    const clash = (x, y, c) => { for (const b of blds) { if (x < b.bb[0] - c || x > b.bb[2] + c || y < b.bb[1] - c || y > b.bb[3] + c) continue; const g = wallGap(b.rings[0], x, y); if (g.d < c) return g; } return null; };
    for (const p of t.pts) {
      if (p.kind !== 'tree' && p.kind !== 'yard_tree') continue;
      if (at(p.x, p.y) & ROAD) { drop.add(p); continue; }
      const c = treeClear(p.r);
      let g = clash(p.x, p.y, c); if (!g) { if (!p.real && at(p.x, p.y) & (ROAD | FOOT)) drop.add(p); continue; } // a made-up tree never on a pavement or a drive
      let x = p.x, y = p.y;
      for (let k = 0; k < 4 && g; k++) { x = g.qx + g.ux * (c + 0.15); y = g.qy + g.uy * (c + 0.15); g = clash(x, y, c); }
      if (!g && !(at(x, y) & (ROAD | PARK | NOYARD))) { p.x = x; p.y = y; continue; }
      if (p.real && p.r > 2.2) { // a big real tree in a tight spot: a smaller crown where it stands clear, or it goes
        const gg = clash(p.x, p.y, 2); if (!gg) { p.r = Math.max(2.2, Math.min(p.r, 2 / 0.7)); continue; }
      }
      drop.add(p);
    }
    { // made-up trees do not grow into each other (a real one keeps its place, the other gives way)
      const tr = t.pts.filter(p => (p.kind === 'tree' || p.kind === 'yard_tree') && !drop.has(p));
      for (let i = 0; i < tr.length; i++) { const a = tr[i]; if (drop.has(a)) continue;
        for (let j = i + 1; j < tr.length; j++) { const b = tr[j]; if (drop.has(b) || Math.abs(a.x - b.x) > 6 || Math.abs(a.y - b.y) > 6) continue;
          if (dist(a.x, a.y, b.x, b.y) < 0.6 * ((a.r || 2) + (b.r || 2))) { if (!b.real) drop.add(b); else if (!a.real) { drop.add(a); break; } } } }
    }
    if (drop.size) { const keep = t.pts.filter(p => !drop.has(p)); t.pts.length = 0; for (const p of keep) t.pts.push(p); for (let i = pts.length - 1; i >= 0; i--) if (drop.has(pts[i])) pts.splice(i, 1); }
  }
  const free = (x, y, hw, hh, mask) => {
    for (let yy = Math.floor(y - hh); yy <= y + hh; yy += 1) for (let xx = Math.floor(x - hw); xx <= x + hw; xx += 1) if (at(xx, yy) & mask) return false;
    return true;
  };
  const take = (x, y, hw, hh) => { for (let yy = Math.floor(y - hh); yy <= y + hh; yy += 1) for (let xx = Math.floor(x - hw); xx <= x + hw; xx += 1) { const k = cell(xx, yy); if (k >= 0) g[k] |= TAKEN; } };
  // The first pass in data.js only knew its own tile. Check the full footprint against neighbours.
  for (const p of pts) if (p.kind === 'tree' || p.kind === 'yard_tree') fillSeg(p.x, p.y, p.x, p.y, Math.max(1, Math.min(2.2, (p.r || 2) * 0.4)), TREE);
  const blocked = new Set();
  for (const p of t.pts) {
    if (p.kind === 'garden') {
      const L = dist(p.x1, p.y1, p.x2, p.y2);
      for (let d = 0; d <= L + 0.5; d += 0.5) {
        const f = Math.min(d / L, 1), x = p.x1 + (p.x2 - p.x1) * f, y = p.y1 + (p.y2 - p.y1) * f;
        for (let h = 0.8; h <= 3; h += 0.5) if (at(x + p.nx * h, y + p.ny * h) & (BLD | ROAD | PARK | FOOT)) blocked.add(p);
      }
    } else if (p.kind === 'bench' || p.kind === 'bins') {
      const bins = p.kind === 'bins';
      if (!free(p.x, p.y - (bins ? 0.65 : 0.25), bins ? 2.4 : 1, bins ? 1.1 : 0.4, BLD | ROAD | FOOT | PARK | TREE)) blocked.add(p);
    }
  }
  if (blocked.size) {
    for (let i = pts.length - 1; i >= 0; i--) if (blocked.has(pts[i])) pts.splice(i, 1);
    for (let i = t.pts.length - 1; i >= 0; i--) if (blocked.has(t.pts[i])) t.pts.splice(i, 1);
  }
  for (const p of pts) {
    if (p.kind === 'tree' || p.kind === 'yard_tree' || p.kind === 'trail' || p.kind === 'garden' || p.kind === 'car') continue;
    else fillSeg(p.x, p.y, p.x, p.y, p.kind === 'bins' ? 3 : 1.5, TAKEN);
  }
  for (const a of areas) if (a.cls === 'play') fillRing(a.rings[0], a.bb, TAKEN);

  // a car's footprint, turned along (dx, dy)
  const carFree = (x, y, dx, dy, mask, L = 4.4, W = 1.9) => {
    for (let a = -L / 2; a <= L / 2 + 1e-6; a += L / 4) for (const b of [-W / 2, 0, W / 2]) if (at(x + dx * a - dy * b, y + dy * a + dx * b) & mask) return false;
    return true;
  };
  const carTake = (x, y, dx, dy, L = 4.6, W = 2.1) => { for (let a = -L / 2; a <= L / 2 + 1e-6; a += 0.8) for (let b = -W / 2; b <= W / 2 + 1e-6; b += 0.7) { const k = cell(x + dx * a - dy * b, y + dy * a + dx * b); if (k >= 0) g[k] |= TAKEN; } };
  const inTile = (x, y) => x >= ox && x < ox + META.ts && y >= oy && y < oy + META.ts;
  let seq = 0; const R = () => hash2(t.i * 7919 + t.j * 104729, 977 + ++seq * 2654435) / 4294967296;
  const add = [], plan = { paths: [], pads: [], n: 0 };

  // ---- the doors of this tile's blocks, with their footways
  const doors = [];
  const trails = t.pts.filter(p => p.kind === 'trail');
  for (const b of t.blds) {
    if (b.kind !== 'apt' || b.lv < 2) continue;
    const r = b.rings[0], n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
      if (L < 8) continue;
      const nx = dy / L, ny = -dx / L, ux = dx / L, uy = dy / L;
      for (const dt of entrances(b, { x1, y1, x2, y2, L, nx, ny, inner: false }).ts) {
        const x = x1 + ux * dt, y = y1 + uy * dt;
        const tr = trails.find(p => Math.abs(p.x - p.dx * p.len / 2 - x) < 0.3 && Math.abs(p.y - p.dy * p.len / 2 - y) < 0.3);
        doors.push({ b, x, y, nx, ny, ux, uy, tr });
      }
    }
  }
  for (const d of doors) {
    // out from the door until the kerb of a drive, a car park, a pavement or another house
    let len = 0, end = 'snow';
    for (let s = 1.2; s <= 18; s += 0.25) {
      const x = d.x + d.nx * s, y = d.y + d.ny * s;
      const f = at(x, y) | at(x - d.ux * 0.7, y - d.uy * 0.7) | at(x + d.ux * 0.7, y + d.uy * 0.7);
      if (f & (ROAD | PARK)) { len = s - 0.2; end = 'kerb'; break; }
      if (f & FOOT && s > 2) { len = s + 0.4; end = 'foot'; break; }
      if (f & BLD) { len = s - 1; end = 'wall'; break; }
    }
    if (end === 'snow' || end === 'wall') len = Math.min(d.tr ? d.tr.len : 9, end === 'wall' ? len : 11);
    d.len = Math.max(0, len); d.end = end; d.ex = d.x + d.nx * d.len; d.ey = d.y + d.ny * d.len;
    if (d.tr) { d.tr.fl = d.len; d.tr.paved = end !== 'snow' && end !== 'wall'; d.tr.fx = d.x; d.tr.fy = d.y; }
    fillSeg(d.x, d.y, d.ex, d.ey, 1.1, FOOT);
    fillSeg(d.x, d.y, d.x + d.nx * 1.5, d.y + d.ny * 1.5, 2.2, TAKEN); // the porch
  }
  // what yardify put there already: front gardens, benches, bins (taken); cars on a footway or a garden are moved off
  for (const p of t.pts) if (p.kind === 'garden') { fillSeg(p.x1 + p.nx * 1.6, p.y1 + p.ny * 1.6, p.x2 + p.nx * 1.6, p.y2 + p.ny * 1.6, 1.8, TAKEN); p.yard = 1; }
  const keep = [];
  for (const p of t.pts) {
    if (p.kind === 'car' && !p.real) {
      const L = Math.hypot(p.dx ?? 1, p.dy ?? 0), dx = L ? (p.dx ?? 1) / L : 1, dy = L ? (p.dy ?? 0) / L : 0;
      if (!carFree(p.x, p.y, dx, dy, FOOT | TAKEN | BLD | NEAR | TREE | ROAD | NOYARD)) continue;
      carTake(p.x, p.y, dx, dy);
    } else if (p.kind === 'car' && p.clean) carTake(p.x, p.y, p.dx, p.dy); // a showroom's forecourt (kr/dealers.js): the car park keeps off it
    keep.push(p);
  }
  t.pts.length = 0; for (const p of keep) t.pts.push(p);
  // Fill gaps by entrances, keeping the porch and the way out clear.
  for (const d of doors) {
    if (t.pts.some(p => p.kind === 'bench' && dist(p.x, p.y, d.x, d.y) < 4.5)) continue;
    const side = R() < 0.5 ? 1 : -1;
    for (const k of [side, -side]) {
      const x = d.x + d.nx * 2 + d.ux * k * 3.8, y = d.y + d.ny * 2 + d.uy * k * 3.8;
      if (!inTile(x, y) || !free(x, y, 1, 0.6, BLD | ROAD | FOOT | PARK | TREE | TAKEN)) continue;
      add.push({ kind: 'bench', x, y, n: R() * 256 | 0, yard: 1 }); take(x, y, 1, 0.6); break;
    }
  }
  // an urn beside every bench at a door
  for (const p of t.pts) if (p.kind === 'bench' && !p.yard) {
    const d = doors.find(q => dist(q.x, q.y, p.x, p.y) < 4.5); if (!d) continue;
    const side = ((p.x - d.x) * d.ux + (p.y - d.y) * d.uy) > 0 ? 1 : -1;
    const ux = p.x + d.ux * side * 1.35, uy = p.y + d.uy * side * 1.35;
    if (free(ux, uy, 0.3, 0.3, BLD | FOOT | ROAD)) add.push({ kind: 'urn', x: ux, y: uy + 0.05, n: (R() * 256 | 0) & ~7, yard: 1 });
  }
  // ---- the OSM car parks: rows of cars nose to the kerb, a few spaces empty
  for (const a of t.areas) {
    if (a.cls !== 'parking' || a.area > 25000 || a.area < 60) continue;
    const r = a.rings[0], n = r.length / 2;
    let bi = 0, bl = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, L = Math.hypot(r[2 * j] - r[2 * i], r[2 * j + 1] - r[2 * i + 1]); if (L > bl) { bl = L; bi = i; } }
    if (!bl) continue;
    const ax = r[2 * bi], ay = r[2 * bi + 1], bj = (bi + 1) % n, ux = (r[2 * bj] - ax) / bl, uy = (r[2 * bj + 1] - ay) / bl;
    let v0 = 1e9, v1 = -1e9, u0 = 1e9, u1 = -1e9;
    for (let i = 0; i < n; i++) { const qx = r[2 * i] - ax, qy = r[2 * i + 1] - ay, u = qx * ux + qy * uy, v = -qx * uy + qy * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const sg = Math.abs(v1) > Math.abs(v0) ? 1 : -1, depth = Math.abs(sg > 0 ? v1 : v0); // the side the lot lies on
    if (!Number.isFinite(depth)) continue;
    const occ = 0.55 + R() * 0.3;
    for (let row = 0; ; row++) {
      const vc = 2.75 + Math.floor(row / 2) * 16 + (row % 2) * 10.5; if (vc > depth - 2.4) break;
      for (let u = u0 + 1.6; u < u1 - 1.3; u += 2.65) {
        const x = ax + ux * u - uy * vc * sg, y = ay + uy * u + ux * vc * sg, dx = -uy * sg * (row % 2 ? -1 : 1), dy = ux * sg * (row % 2 ? -1 : 1);
        if (!inTile(x, y) || R() > occ) continue;
        let inside = true; for (const [p, q] of [[2.2, 0.9], [-2.2, 0.9], [2.2, -0.9], [-2.2, -0.9]]) if (!inRing(r, x + dx * p - dy * q, y + dy * p + dx * q)) inside = false;
        if (!inside || !carFree(x, y, dx, dy, BLD | ROAD | FOOT | TAKEN | TREE)) continue;
        const f = R() < 0.5 ? 1 : -1; // nose in or reversed in
        add.push({ kind: 'car', x, y, n: R() * 256 | 0, dx: dx * f, dy: dy * f, yard: 1 }); carTake(x, y, dx, dy);
      }
    }
  }
  // ---- cars on the verges of the yard drives, in runs, square to the drive
  for (const rd of t.roads) {
    if (rd.cls !== 'svc' || rd.len < 14 || rd.flags & 2) continue;
    const mid = pointAt(rd.pts, rd.len / 2);
    if (!doors.some(d => dist(d.x, d.y, mid.x, mid.y) < 60 + rd.len / 2)) continue; // only the drives of the blocks
    for (const side of [1, -1]) {
      let run = 0;
      for (let d = 3; d < rd.len - 3; d += 2.7) {
        if (run === 0) { run = R() < 0.42 ? 3 + (R() * 6 | 0) : -(2 + (R() * 5 | 0)); }
        if (run < 0) { run++; continue; }
        run--;
        if (R() < 0.18) continue;
        const p = pointAt(rd.pts, d), o = rd.w / 2 + 1.05 + 2.25, x = p.x - p.dy * o * side, y = p.y + p.dx * o * side;
        if (!inTile(x, y)) continue;
        const dx = -p.dy * side, dy = p.dx * side; // pointing away from the drive (nose to the verge)
        if (!carFree(x, y, dx, dy, BLD | NEAR | ROAD | FOOT | TAKEN | TREE | NOYARD | PARK, 4.4, 2.0)) continue;
        const f = R() < 0.7 ? 1 : -1;
        add.push({ kind: 'car', x, y, n: R() * 256 | 0, dx: dx * f, dy: dy * f, yard: 1 }); carTake(x, y, dx, dy);
        { const e = rd.w / 2, far = o + 2.6, hw = 1.3, ex = p.x + dx * e, ey = p.y + dy * e, fx = p.x + dx * far, fy = p.y + dy * far, ux = p.dx * hw, uy = p.dy * hw; // the rolled-snow pocket it stands in, from the drive
          const q = [ex - ux, ey - uy, fx - ux, fy - uy, fx + ux, fy + uy, ex + ux, ey + uy];
          plan.pads.push({ kind: 'pocket', pts: q, x0: Math.min(q[0], q[2], q[4], q[6]), y0: Math.min(q[1], q[3], q[5], q[7]), x1: Math.max(q[0], q[2], q[4], q[6]), y1: Math.max(q[1], q[3], q[5], q[7]) }); }
      }
    }
  }
  // ---- per block: playground, rubbish site, drying poles and the carpet rack, a lamp, shell garages
  const byB = new Map(); for (const d of doors) { if (!byB.has(d.b)) byB.set(d.b, []); byB.get(d.b).push(d); }
  const plays = [];
  for (const p of pts) if (p.kind === 'play' || p.kind === 'swing' || p.kind === 'slide') plays.push([p.x, p.y]);
  for (const a of areas) if (a.cls === 'play') plays.push([(a.bb[0] + a.bb[2]) / 2, (a.bb[1] + a.bb[3]) / 2]);
  const binsAt = []; for (const p of pts) if (p.kind === 'bins') binsAt.push([p.x, p.y]);
  const MASK = BLD | NEAR | ROAD | FOOT | TAKEN | PARK | NOYARD;
  // the yard of a block is on its own side of the street: never across a through road
  const bigRoads = roads.filter(r => r.cls === 'pri' || r.cls === 'sec' || r.cls === 'ter' || r.cls === 'res');
  const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false; const u = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return u > 0 && u < 1 && v > 0 && v < 1; };
  const overRoad = (ax, ay, bx, by) => { for (const r of bigRoads) { const p = r.pts; for (let k = 2; k < p.length; k += 2) if (cross(ax, ay, bx, by, p[k - 2], p[k - 1], p[k], p[k + 1])) return true; } return false; };
  for (const [b, ds] of byB) {
    if (b.lv < 3) continue;
    const cx = ds.reduce((s, d) => s + d.x, 0) / ds.length, cy = ds.reduce((s, d) => s + d.y, 0) / ds.length, d0 = ds[0];
    // the playground
    if (b.lv >= 4 && !plays.some(([x, y]) => dist(x, y, cx, cy) < 75)) {
      let best = null;
      const r0 = b.rings[0]; let back = 0; for (let k = 0; k < r0.length; k += 2) back = Math.max(back, -((r0[k] - cx) * d0.nx + (r0[k + 1] - cy) * d0.ny));
      const spots = [], side = R() < 0.5 ? 1 : -1;
      // Try both sides of the central walk in seeded order.
      for (const dd of [16, 21, 26, 31, 12]) for (const lat of [0, -8 * side, 8 * side, -16 * side, 16 * side, -24 * side, 24 * side]) spots.push([cx + d0.nx * dd + d0.ux * lat, cy + d0.ny * dd + d0.uy * lat]);
      for (const dd of [12, 17, 22, 28]) for (const lat of [0, -10, 10, -20, 20]) spots.push([cx - d0.nx * (back + dd) + d0.ux * lat, cy - d0.ny * (back + dd) + d0.uy * lat]);
      for (const [sx0, sy0] of spots) {
        const x = Math.round(sx0), y = Math.round(sy0);
        if (!inTile(x, y) || !free(x, y, 7, 5, MASK | TREE) || !free(x, y, 9, 7, ROAD | BLD) || overRoad(cx, cy, x, y)) continue;
        best = [x, y]; break;
      }
      if (!best) for (const dd of [12, 16, 20]) for (const lat of [0, -6, 6, -12, 12]) { // a small one
        if (best) break;
        const x = Math.round(cx + d0.nx * dd + d0.ux * lat), y = Math.round(cy + d0.ny * dd + d0.uy * lat);
        if (inTile(x, y) && free(x, y, 4.5, 3.5, MASK | TREE) && free(x, y, 6, 5, ROAD | BLD) && !overRoad(cx, cy, x, y)) best = [x, y, 1];
      }
      if (best) {
        const [x, y, small] = best, W = small ? 4.5 : 7, H = small ? 3.5 : 5;
        plan.pads.push({ kind: 'play', x0: x - W, y0: y - H, x1: x + W, y1: y + H, n: R() * 256 | 0 });
        plays.push([x, y]);
        const kit = small ? [['swing', -2, -1.2], ['play', 2, 0.4, 1], ['bench', -1.4, H + 1.25]] : // the benches outside the fence, by the gate
          [['swing', -4.2, -2.6], ['slide', 1.2, -2.6], ['play', -3.6, 2.3, 1], ['play', 2.6, 1.8, 0], ['play', 5.6, -1.6, R() < 0.5 ? 10 : 8], ['bench', -1.2, H + 1.25], ['bench', 4.4, H + 1.25], ['urn', 0.4, H + 1.25]];
        for (const [kind, ex, ey, idx] of kit) {
          const px = x + ex, py = y + ey;
          if (at(px, py) & (TREE | BLD | ROAD) || (kind === 'bench' || kind === 'urn') && !free(px, py, kind === 'bench' ? 0.9 : 0.4, 0.4, TREE | BLD | ROAD | PARK | NEAR | FOOT | NOYARD | TAKEN)) continue; // the whole bench clear, not on a parked car
          const n = idx !== undefined ? (idx << 3) | (R() < 0.5 ? 1 : 0) : (kind === 'urn' ? 0 : R() * 256 | 0);
          add.push({ kind, x: px, y: py, n, yard: 1 });
        }
        take(x, y + 1, W, H + 1);
        if (!small) add.push({ kind: 'lamp', x: x + W - 0.6, y: y - H + 0.8, yard: 1 });
      }
    }
    // the rubbish site by a drive, away from the doors
    if (!binsAt.some(([x, y]) => dist(x, y, cx, cy) < 55)) {
      let done = false;
      for (const rd of t.roads) {
        if (done || !CAR_ROAD.has(rd.cls) || rd.cls === 'pri' || rd.cls === 'sec' || rd.flags & 2) continue;
        for (let s = 4; s < rd.len - 4 && !done; s += 3) {
          const p = pointAt(rd.pts, s);
          if (dist(p.x, p.y, cx, cy) > 55) continue;
          for (const side of [1, -1]) {
            const o = rd.w / 2 + sidewalk(rd) + 1.4 + Math.abs(p.dy) * 3 + Math.abs(p.dx) * 1.8, x = p.x - p.dy * o * side, y = p.y + p.dx * o * side;
            if (!inTile(x, y) || overRoad(cx, cy, x, y) || ds.some(d => dist(d.x, d.y, x, y) < 12) || !free(x, y, 3, 1.8, MASK | TREE)) continue;
            add.push({ kind: 'bins', x, y: y + 0.6, n: R() * 256 | 0, yard: 1 }); plan.pads.push({ kind: 'bins', x0: x - 2.8, y0: y - 1.6, x1: x + 2.8, y1: y + 1.4 });
            take(x, y, 4.5, 2.2); binsAt.push([x, y]); done = true; break;
          }
        }
      }
    }
    // drying poles, a carpet rack
    for (const [kind, prob] of [['dryer', 0.75], ['rack', 0.5]]) {
      if (R() > prob) continue;
      let placed = false;
      for (const dd of [10, 14, 18, 24, 8]) { for (const lat of [-14, 14, -22, 22, -6, 6, -30, 30]) {
        const x = Math.round(cx + d0.nx * dd + d0.ux * lat), y = Math.round(cy + d0.ny * dd + d0.uy * lat);
        if (!inTile(x, y) || !free(x, y, kind === 'dryer' ? 3.4 : 2, 1.6, MASK | TREE) || !free(x, y, 4, 3, ROAD) || overRoad(cx, cy, x, y)) continue;
        if (kind === 'dryer') add.push(R() < 0.3 ? { kind: 'laundry', x, y, n: R() * 256 | 0, yard: 1 } : { kind: 'dryer', x, y, n: R() * 256 | 0, yard: 1 });
        else add.push({ kind: 'rack', x, y, n: (R() * 128 | 0) * 2, yard: 1 });
        take(x, y, 3.6, 1.8); placed = true; break;
      } if (placed) break; }
    }
    // shell garages along the yard's edge, behind the block or across the drive
    if (R() < 0.45) {
      const bx = (b.bb[0] + b.bb[2]) / 2, by = (b.bb[1] + b.bb[3]) / 2, hw = (b.bb[2] - b.bb[0]) / 2, hh = (b.bb[3] - b.bb[1]) / 2;
      const cands = [];
      for (const s of [-1, 1]) for (const o of [6, 10, 16]) {
        cands.push([bx + s * (hw + o), by - 4], [bx + s * (hw + o), by + 6], [bx - 12, by + s * (hh + o)], [bx + 12, by + s * (hh + o)]);
      }
      for (const [x0, y0] of cands) {
        const x = Math.round(x0), y = Math.round(y0);
        if (!inTile(x, y) || ds.some(d => dist(d.x, d.y, x, y) < 14) || !free(x, y, 8.5, 2.6, MASK | TREE)) continue;
        if (overRoad(cx, cy, x, y) || free(x, y + 8, 8.5, 5, ROAD)) continue; // a garage needs a drive in front of it
        add.push({ kind: 'garage_row', x, y: y + 1.2, n: R() * 256 | 0, yard: 1 }); take(x, y, 9, 3); break;
      }
    }
    // A few young trees along the edge, in gaps between the measured crowns.
    const count = 1 + (R() * 4 | 0), side = R() < 0.5 ? -1 : 1;
    for (let k = 0, planted = 0; k < 14 && planted < count; k++) {
      const lat = side * ((k % 7) - 3) * 8, depth = (k < 7 ? 13 : 25) + R() * 5;
      const x = Math.round(cx + d0.nx * depth + d0.ux * lat), y = Math.round(cy + d0.ny * depth + d0.uy * lat);
      if (!inTile(x, y) || !free(x, y, 3, 3, MASK | TREE) || overRoad(cx, cy, x, y)) continue;
      add.push({ kind: 'yard_tree', x, y, n: R() * 256 | 0, r: 1.6 + R() * 0.8, yard: 1 });
      fillSeg(x, y, x, y, 2, TREE); planted++;
    }
  }
  // ---- trodden paths over the snow: from the doors to the stops, the shops, the playground, the bins and the next block
  const targets = [];
  for (const p of pts) if (p.kind === 'bus_stop' || p.kind === 'tram_stop' || p.kind === 'kiosk' || p.kind === 'shop' || p.kind === 'pharmacy') targets.push([p.x, p.y, 'poi']);
  for (const b of blds) if (b.signs && b.signs.length || b.atb) targets.push([(b.bb[0] + b.bb[2]) / 2, b.bb[3] + 1.5, 'poi']);
  for (const [x, y] of plays) targets.push([x, y, 'play']);
  for (const [x, y] of binsAt) targets.push([x, y, 'bins']);
  const pathClear = (ax, ay, bx, by) => {
    const L = dist(ax, ay, bx, by), n = Math.ceil(L / 0.7); let snow = 0;
    for (let k = 1; k < n; k++) { const f = at(ax + (bx - ax) * k / n, ay + (by - ay) * k / n); if (f & (BLD | NOYARD)) return -1; if (!(f & (ROAD | FOOT | PARK))) snow++; }
    return snow / Math.max(1, n - 1);
  };
  const seen = new Set();
  for (const d of doors) {
    if (!inTile(d.x, d.y)) continue;
    const sx = d.ex, sy = d.ey, cand = [];
    for (const [x, y, k] of targets) { const D = dist(sx, sy, x, y); if (D > 8 && D < (k === 'poi' ? 220 : 70)) cand.push([D * (k === 'poi' ? 0.8 : 1), x, y, k]); }
    for (const e of doors) if (e.b !== d.b) { const D = dist(sx, sy, e.ex, e.ey); if (D > 10 && D < 90) cand.push([D * 1.1, e.ex, e.ey, 'door']); }
    cand.sort((a, b) => a[0] - b[0]);
    let made = 0;
    for (const [, x, y, k] of cand) {
      if (made >= 2) break;
      const key = k + Math.round(x) + '_' + Math.round(y) + '|' + Math.round(sx / 6) + '_' + Math.round(sy / 6);
      if (seen.has(key)) continue;
      const fr = pathClear(sx, sy, x, y); if (fr < 0.35) continue;
      seen.add(key); made++;
      // a gentle wander, never quite straight
      const L = dist(sx, sy, x, y), n = Math.max(2, Math.round(L / 5)), nx = -(y - sy) / L, ny = (x - sx) / L, q = new Float32Array((n + 1) * 2);
      const bend = (R() - 0.5) * Math.min(4, L * 0.06);
      for (let k2 = 0; k2 <= n; k2++) { const f = k2 / n, w = k2 && k2 < n ? (R() - 0.5) * 0.5 + bend * Math.sin(f * Math.PI) : 0; q[2 * k2] = sx + (x - sx) * f + nx * w; q[2 * k2 + 1] = sy + (y - sy) * f + ny * w; }
      // only the stretches over snow are trodden: over a drive, a car park or a pavement the path is just walked
      const pn = R() * 65536 | 0, pw = k === 'poi' || k === 'door' ? 1.0 : 0.8; // drawn narrower than this (trodden() in yardGround)
      let run = [];
      const flush = () => {
        if (run.length >= 4) {
          const pp = new Float32Array(run), bb = [1e9, 1e9, -1e9, -1e9];
          for (let k2 = 0; k2 < pp.length; k2 += 2) { bb[0] = Math.min(bb[0], pp[k2]); bb[1] = Math.min(bb[1], pp[k2 + 1]); bb[2] = Math.max(bb[2], pp[k2]); bb[3] = Math.max(bb[3], pp[k2 + 1]); }
          plan.paths.push({ pts: pp, bb, w: pw, n: pn });
        }
        run = [];
      };
      for (let k2 = 2; k2 < q.length; k2 += 2) {
        const ax = q[k2 - 2], ay = q[k2 - 1], bx = q[k2], by = q[k2 + 1], m = Math.max(1, Math.ceil(dist(ax, ay, bx, by) / 0.8));
        for (let u = k2 === 2 ? 0 : 1; u <= m; u++) {
          const x = ax + (bx - ax) * u / m, y = ay + (by - ay) * u / m;
          if (at(x, y) & (ROAD | PARK | FOOT | BLD | TREE | TAKEN)) flush(); else run.push(x, y);
        }
      }
      flush();
    }
  }
  for (const p of add) t.pts.push(p);
  if (add.some(p => p.kind === 'lamp')) t._lamps = null;
  plan.n = add.length;
  return plan;
}

// ---------------------------------------------------------------- ground (baked into the chunks)
let SHADOW = 0.42;
const DETAIL = new Map();
// a tile of close-up snow at exactly s px per metre: sparkle, blue specks, wind ripples, old footprints
function snowDetail(s, prints = true) { // prints: old footprints (on the ground; nobody walks on the roofs)
  const key = 'snow' + s + (prints ? '' : 'r'); let c = DETAIL.get(key); if (c) return c;
  const N = 256; c = mkCanvas(N, N); const g = c.getContext('2d');
  let seed = 9173; const r = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(((x % N) + N) % N, ((y % N) + N) % N, w, h); };
  for (let i = 0; i < N * N * 0.012; i++) px(r() * N | 0, r() * N | 0, r() < 0.5 ? 'rgba(170,186,204,.35)' : 'rgba(255,255,255,.55)');
  for (let i = 0; i < N * N * 0.0012; i++) px(r() * N | 0, r() * N | 0, '#ffffff'); // ice glints
  for (let i = 0; i < 26; i++) { // wind ripples (sastrugi): a light crest over a blue shadow
    const x = r() * N | 0, y = r() * N | 0, L = 4 + (r() * 9 | 0);
    px(x, y, 'rgba(255,255,255,.6)', L, 1); px(x + 1, y + 1, 'rgba(150,168,190,.28)', L - 1, 1);
  }
  const fp = Math.max(1, Math.round(s * 0.11)), fl = Math.max(1, Math.round(s * 0.26));
  for (let i = 0; i < (prints ? 3 : 0); i++) { // a line of old footprints
    let x = r() * N, y = r() * N; const a = r() * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a), st = 0.7 * s;
    for (let k = 0; k < 9; k++) { const sd = k % 2 ? 1 : -1; px(Math.round(x - uy * sd * 0.12 * s), Math.round(y + ux * sd * 0.12 * s), 'rgba(150,168,192,.35)', fp + 1, fl); x += ux * st; y += uy * st; }
  }
  if (DETAIL.size >= 16) DETAIL.delete(DETAIL.keys().next().value);
  DETAIL.set(key, c); return c;
}
function asphDetail(s) {
  let c = DETAIL.get('asph' + s); if (c) return c;
  const N = 256; c = mkCanvas(N, N); const g = c.getContext('2d');
  let seed = 5281; const r = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < N * N * 0.05; i++) { g.fillStyle = r() < 0.55 ? 'rgba(52,58,66,.32)' : 'rgba(205,211,218,.3)'; g.fillRect(r() * N | 0, r() * N | 0, 1, 1); }
  for (let i = 0; i < 9; i++) { // packed-snow patches and frozen slush
    const x = r() * N, y = r() * N, w = 4 + r() * 16, h = 2 + r() * 6;
    g.fillStyle = 'rgba(214,222,230,.22)'; g.beginPath(); g.ellipse(x, y, w, h, r() * 3, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(40,44,50,.35)'; g.lineWidth = 1;
  for (let i = 0; i < 4; i++) { let x = r() * N, y = r() * N; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 18; y += (r() - 0.5) * 18; g.lineTo(x | 0, y | 0); } g.stroke(); } // cracks
  if (DETAIL.size >= 16) DETAIL.delete(DETAIL.keys().next().value);
  DETAIL.set('asph' + s, c); return c;
}
const detailPat = (ctx, c, s) => { const p = ctx.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix([1 / s, 0, 0, 1 / s, 0, 0])); return p; };

// a path trodden across the snow: a narrow strip, ragged at the edges, thinning out at the ends
function trodden(ctx, pts, hw, n, s) {
  const L = [], m = pts.length / 2; // resample every ~0.6 m
  for (let k = 1; k < m; k++) {
    const ax = pts[2 * k - 2], ay = pts[2 * k - 1], bx = pts[2 * k], by = pts[2 * k + 1], d = Math.hypot(bx - ax, by - ay), c = Math.max(1, Math.round(d / 0.6));
    for (let i = k === 1 ? 0 : 1; i <= c; i++) L.push([ax + (bx - ax) * i / c, ay + (by - ay) * i / c, (by - ay) / (d || 1), (bx - ax) / (d || 1)]);
  }
  if (L.length < 2) return;
  const N = L.length, wid = (i, sd) => { const h = hash2(n + sd * 7919, i), e = Math.min(1, i / 3, (N - 1 - i) / 3); return hw * (0.45 + 0.35 * e + ((h & 255) / 255) * 0.5 * (0.4 + 0.6 * e)); };
  const strip = (k, col) => {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < N; i++) { const [x, y, dy, dx] = L[i], w = wid(i, 1) * k; ctx.lineTo(x - dy * w, y + dx * w); }
    for (let i = N - 1; i >= 0; i--) { const [x, y, dy, dx] = L[i], w = wid(i, 2) * k; ctx.lineTo(x + dy * w, y - dx * w); }
    ctx.closePath(); ctx.fill();
  };
  strip(1.35, 'rgba(184,198,215,.28)'); // the scuffed snow either side
  strip(1, 'rgba(192,205,220,.8)');
}
// after the area fills, before the roads: close-up snow, the trodden paths, playground and bin pads
export function yardGround(ctx, ts, x0, y0, cm, s, opts = {}) {
  SHADOW = opts.shadowAlpha ?? 0.42;
  if (s >= 8) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.fillStyle = detailPat(ctx, snowDetail(s), s); ctx.fillRect(x0, y0, cm, cm); ctx.restore(); }
  if (s < 2) return;
  const vis = bb => !(bb[0] > x0 + cm + 2 || bb[2] < x0 - 2 || bb[1] > y0 + cm + 2 || bb[3] < y0 - 2);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const t of ts) {
    const y = t.yard; if (!y) continue;
    for (const p of y.paths) {
      if (!vis(p.bb)) continue;
      trodden(ctx, p.pts, p.w * 0.32, p.n, s);
      if (s >= 8) { // boot prints down the middle
        ctx.fillStyle = 'rgba(150,166,188,.55)';
        for (let k = 2; k < p.pts.length; k += 2) {
          const ax = p.pts[k - 2], ay = p.pts[k - 1], bx = p.pts[k], by = p.pts[k + 1], L = dist(ax, ay, bx, by), ux = (bx - ax) / L, uy = (by - ay) / L;
          for (let d = 0.35, i = 0; d < L; d += 0.36, i++) { const sd = ((i + (p.n >> (i & 7))) & 1) ? 0.13 : -0.13, wob = ((hash2(p.n, k * 97 + i) & 255) / 255 - 0.5) * 0.12; ctx.fillRect(ax + ux * d - uy * (sd + wob) - 0.06, ay + uy * d + ux * (sd + wob) - 0.04, 0.12, 0.09); }
        }
      }
    }
    for (const q of y.pads) {
      if (!vis([q.x0, q.y0, q.x1, q.y1])) continue;
      if (q.kind === 'play') playPad(ctx, q, s);
      else if (q.kind === 'pocket') { // snow rolled flat by the wheels, a little grey from the exhaust
        const P = q.pts; ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let k = 2; k < 8; k += 2) ctx.lineTo(P[k], P[k + 1]); ctx.closePath();
        ctx.fillStyle = 'rgba(168,182,200,.45)'; ctx.fill();
        if (s >= 4) { ctx.lineWidth = 0.18; ctx.strokeStyle = 'rgba(245,248,251,.7)'; ctx.stroke(); } // the ridge of snow pushed aside
      }
      else if (q.kind === 'bins') { // a concrete slab, swept
        ctx.fillStyle = '#a9b0b7'; ctx.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0);
        ctx.fillStyle = '#8f979f'; ctx.fillRect(q.x0, q.y1 - 0.15, q.x1 - q.x0, 0.15);
        if (s >= 4) { ctx.fillStyle = 'rgba(236,241,245,.7)'; for (let i = 0; i < 14; i++) { const a = hash2(i, 77 + Math.round(q.x0)); ctx.fillRect(q.x0 + (a & 255) / 255 * (q.x1 - q.x0 - 0.3), q.y0 + ((a >>> 8) & 255) / 255 * (q.y1 - q.y0 - 0.2), 0.3, 0.12); } }
      }
    }
  }
  ctx.restore();
}
// after the roads: asphalt grain and the kerb stones, close up only
function offsetPl(p, o) {
  const n = p.length / 2, out = new Float32Array(p.length);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1], L = Math.hypot(dx, dy) || 1;
    out[2 * i] = p[2 * i] - dy / L * o; out[2 * i + 1] = p[2 * i + 1] + dx / L * o;
  }
  return out;
}
export function yardRoads(ctx, roads, s, x0, y0, cm) {
  if (s < 8) return;
  const paved = roads.filter(r => CAR_ROAD.has(r.cls));
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  ctx.strokeStyle = detailPat(ctx, asphDetail(s), s);
  for (const r of paved) { ctx.lineWidth = r.w; ctx.stroke(r.path); }
  // kerb stones: 1 m blocks, a light top and dark joints; never across the mouth of a joining road
  const segs = [];
  for (const r of paved) { const p = r.pts; for (let k = 2; k < p.length; k += 2) segs.push([p[k - 2], p[k - 1], p[k], p[k + 1], r.w / 2, r]); }
  const onOther = (x, y, r) => { for (const q of segs) if (q[5] !== r && Math.abs(q[0] - x) < 60 && segDist(x, y, q[0], q[1], q[2], q[3]) < q[4] + 0.05) return true; return false; };
  for (const r of paved) {
    if (r.cls === 'svc' && r.w < 3.2) continue;
    for (const sd of [1, -1]) {
      const q = offsetPl(r.pts, sd * (r.w / 2 + 0.13));
      for (let k = 2; k < q.length; k += 2) {
        const ax = q[k - 2], ay = q[k - 1], bx = q[k], by = q[k + 1], L = dist(ax, ay, bx, by); if (L < 0.05) continue;
        if (Math.max(ax, bx) < x0 - 2 || Math.min(ax, bx) > x0 + cm + 2 || Math.max(ay, by) < y0 - 2 || Math.min(ay, by) > y0 + cm + 2) continue;
        const ux = (bx - ax) / L, uy = (by - ay) / L;
        for (let d = 0; d < L; d += 1) {
          const e = Math.min(L, d + 1), mx = ax + ux * (d + e) / 2, my = ay + uy * (d + e) / 2;
          if (onOther(mx, my, r)) continue;
          ctx.strokeStyle = '#6e7780'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(ax + ux * d, ay + uy * d); ctx.lineTo(ax + ux * e, ay + uy * e); ctx.stroke();
          ctx.strokeStyle = '#c9cfd5'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(ax + ux * (d + 0.04), ay + uy * (d + 0.04) - 0.03); ctx.lineTo(ax + ux * (e - 0.04), ay + uy * (e - 0.04) - 0.03); ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- props
const FENCE_COL = ['#2f5e3d', '#2f5384', '#4d585f', '#2f6a6a'];
function dk(hex, k) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
// a low pipe fence in front of a garden: posts every 2 m with a cap of snow, two rails, hoops on the ones facing us,
// and its thin shadow on the snow (the low sun stretches it to the north-east)
function palisade(ctx, x1, y1, x2, y2, h, col, s) {
  const L = dist(x1, y1, x2, y2); if (L < 0.3) return;
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L, sx = SUN.sx * h * 0.9, sy = SUN.sy * h * 0.9;
  if (SHADOW > 0.01) { ctx.fillStyle = `rgba(70,92,128,${0.28 * SHADOW})`; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2 + sx, y2 + sy); ctx.lineTo(x1 + sx, y1 + sy); ctx.closePath(); ctx.fill(); }
  const pw = Math.max(0.09, 2 / s), rw = Math.max(0.06, 1.5 / s), face = Math.abs(ux) > 0.45;
  ctx.fillStyle = 'rgba(250,252,253,.95)'; ctx.beginPath(); ctx.moveTo(x1 - uy * 0.22, y1 + ux * 0.22); ctx.lineTo(x2 - uy * 0.22, y2 + ux * 0.22); ctx.lineTo(x2 + uy * 0.22, y2 - ux * 0.22); ctx.lineTo(x1 + uy * 0.22, y1 - ux * 0.22); ctx.closePath(); ctx.fill(); // snow banked along its foot
  ctx.strokeStyle = col; ctx.lineWidth = rw; ctx.beginPath();
  for (const z of [h, h * 0.45]) { ctx.moveTo(x1, y1 - z * K); ctx.lineTo(x2, y2 - z * K); }
  ctx.stroke();
  const np = Math.max(1, Math.round(L / 2));
  if (face && s >= 4) { // the hoops between the posts
    ctx.strokeStyle = dk(col, 1.15); ctx.lineWidth = rw * 0.9; ctx.beginPath();
    for (let i = 0; i < np * 2; i++) { const a = i / (np * 2) * L, b = (i + 1) / (np * 2) * L, mx = x1 + ux * (a + b) / 2, my = y1 + uy * (a + b) / 2, rx = (b - a) / 2; ctx.moveTo(x1 + ux * a, y1 + uy * a - 0.1 * K); ctx.ellipse(mx, my - 0.1 * K, rx, h * 0.7 * K, 0, Math.PI, 0); }
    ctx.stroke();
  }
  for (let i = 0; i <= np; i++) {
    const px = x1 + ux * L * i / np, py = y1 + uy * L * i / np;
    ctx.fillStyle = col; ctx.fillRect(px - pw / 2, py - h * K - 0.04, pw, h * K + 0.04);
    ctx.fillStyle = dk(col, 0.7); ctx.fillRect(px + pw * 0.15, py - h * K, pw * 0.35, h * K);
    ctx.fillStyle = '#f7fafc'; ctx.fillRect(px - pw, py - h * K - 0.12, pw * 2, 0.1);
  }
  ctx.fillStyle = 'rgba(247,250,252,.9)'; // a line of snow on the top rail
  ctx.beginPath(); ctx.moveTo(x1, y1 - h * K - 0.03); ctx.lineTo(x2, y2 - h * K - 0.03); ctx.lineTo(x2, y2 - h * K + 0.02); ctx.lineTo(x1, y1 - h * K + 0.02); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f7fa'; ctx.beginPath(); ctx.moveTo(x1, y1 + 0.06); ctx.lineTo(x2, y2 + 0.06); ctx.lineTo(x2, y2 - 0.12); ctx.lineTo(x1, y1 - 0.12); ctx.closePath(); ctx.fill(); // drifted at the foot
}
// ---- the playground: packed snow over rubber crumb, scuffed through under the swings and the slide, boot prints,
// a concrete kerb and a low painted pipe fence on posts with a gap for the gate (the benches stand outside it)
const PLAY_FENCE = ['#d8a531', '#3d6ea8', '#c4523e', '#4f7d5a'];
const CRUMB = ['rgba(164,87,74,.72)', 'rgba(79,127,92,.72)', 'rgba(90,111,154,.72)', 'rgba(164,87,74,.72)'];
function scuff(ctx, x, y, rx, ry, n, col, s) { // an irregular patch where the crumb shows through the snow
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, k = 0.6 + ((hash2(n, i) & 255) / 255) * 0.55; ctx.lineTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); }
  ctx.closePath(); ctx.fill();
  if (s >= 4) { ctx.fillStyle = 'rgba(236,242,247,.75)'; for (let i = 0; i < rx * ry * 9; i++) { const h = hash2(n + 7, i); ctx.fillRect(x + ((h & 255) / 255 - 0.5) * rx * 1.5, y + (((h >>> 8) & 255) / 255 - 0.5) * ry * 1.5, 0.14, 0.08); } }
}
function prints(ctx, x0, y0, x1, y1, n, k) { // boot prints scattered over the packed snow
  ctx.fillStyle = 'rgba(132,150,176,.42)';
  for (let i = 0; i < k; i++) { const h = hash2(n, 300 + i), x = x0 + 0.3 + (h & 1023) / 1023 * (x1 - x0 - 0.6), y = y0 + 0.3 + ((h >>> 10) & 1023) / 1023 * (y1 - y0 - 0.6); ctx.fillRect(x, y, 0.12, 0.09); ctx.fillRect(x + 0.2, y + 0.3 * (((h >>> 20) & 1) ? 1 : -1), 0.12, 0.09); }
}
function playPad(ctx, q, s) {
  const { x0, y0, x1, y1, n } = q, W = x1 - x0, H = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, small = W < 12, col = PLAY_FENCE[n & 3];
  // the kerb: a concrete edge round the surface
  ctx.fillStyle = '#aeb6be'; ctx.fillRect(x0 - 0.25, y0 - 0.25, W + 0.5, H + 0.5);
  ctx.fillStyle = '#8b949d'; ctx.fillRect(x0 - 0.25, y1 + 0.13, W + 0.5, 0.12); // its south face
  ctx.fillStyle = '#eef3f7'; ctx.fillRect(x0 - 0.25, y0 - 0.25, W + 0.5, 0.1); // snow on the north kerb
  // packed snow, a shade darker than the yard, lighter at the edges where nobody runs
  ctx.fillStyle = '#c9d3de'; ctx.fillRect(x0, y0, W, H);
  ctx.fillStyle = 'rgba(232,238,244,.8)'; ctx.fillRect(x0, y0, W, 0.35); ctx.fillRect(x0, y0, 0.3, H); ctx.fillRect(x1 - 0.3, y0, 0.3, H);
  if (s >= 2) {
    const cr = CRUMB[(n >> 2) & 3];
    const spots = small ? [[-2, -1.2, 1.3, 0.7], [2, 0.6, 1.1, 0.8]] : [[-4.2, -2.4, 1.6, 0.8], [0.3, -2.3, 1.2, 0.9], [2.6, 1.9, 1.6, 1.1], [5.6, -1.4, 1.1, 0.8]];
    spots.forEach(([ox, oy, rx, ry], i) => scuff(ctx, cx + ox, cy + oy, rx, ry, n * 13 + i, cr, s));
    // a ring trodden round the carousel
    if (!small) { ctx.strokeStyle = 'rgba(170,186,206,.6)'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.ellipse(cx + 2.6, cy + 1.9, 1.9, 1.3, 0, 0, 7); ctx.stroke(); }
    if (s >= 4) prints(ctx, x0, y0, x1, y1, n, W * H * 0.5);
  }
  if (s < 2) return;
  // the fence: the far side and the ends first, then the near side with the gate gap; the benches stand outside it
  const h = 0.7, o = 0.12, gx = cx + (small ? 1.6 : 1.9), gw = 0.8;
  palisade(ctx, x0 - o, y0 - o, x1 + o, y0 - o, h, col, s);
  palisade(ctx, x0 - o, y0 - o, x0 - o, y1 + o, h, col, s);
  palisade(ctx, x1 + o, y0 - o, x1 + o, y1 + o, h, col, s);
  palisade(ctx, x0 - o, y1 + o, gx - gw, y1 + o, h, col, s);
  palisade(ctx, gx + gw, y1 + o, x1 + o, y1 + o, h, col, s);
  ctx.fillStyle = 'rgba(178,192,210,.7)'; ctx.fillRect(gx - gw + 0.1, y1, gw * 2 - 0.2, 1.3); // trodden through the gate
}
// an OSM playground: the same surface and fence along its outline
export function playArea(ctx, a, s) {
  const n = (Math.round(a.bb[0] * 7 + a.bb[1] * 13) >>> 0) & 0xffff, col = PLAY_FENCE[n & 3], r = a.rings[0];
  ctx.save(); ctx.lineJoin = 'miter';
  ctx.strokeStyle = '#aeb6be'; ctx.lineWidth = 0.5; ctx.stroke(a.path);
  ctx.fillStyle = '#c9d3de'; ctx.fill(a.path, 'evenodd');
  if (s >= 2) {
    ctx.save(); ctx.clip(a.path, 'evenodd');
    ctx.strokeStyle = 'rgba(232,238,244,.8)'; ctx.lineWidth = 0.7; ctx.stroke(a.path);
    const w = a.bb[2] - a.bb[0], hh = a.bb[3] - a.bb[1], cr = CRUMB[(n >> 2) & 3];
    for (let i = 0; i < Math.min(8, 1 + w * hh / 60); i++) { const g = hash2(n, 50 + i); scuff(ctx, a.bb[0] + 1.5 + (g & 255) / 255 * (w - 3), a.bb[1] + 1.5 + ((g >>> 8) & 255) / 255 * (hh - 3), 1.1 + (g >>> 16 & 3) * 0.2, 0.8, n + i, cr, s); }
    if (s >= 4) prints(ctx, a.bb[0], a.bb[1], a.bb[2], a.bb[3], n, Math.min(400, w * hh * 0.5));
    ctx.restore();
    // the fence, far edges first; a gate in the middle of the nearest long edge
    const segs = [], m = r.length / 2;
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; segs.push([r[2 * i], r[2 * i + 1], r[2 * j], r[2 * j + 1]]); }
    let gate = null, gy = -1e9; segs.forEach(g => { const L = dist(g[0], g[1], g[2], g[3]), my = (g[1] + g[3]) / 2; if (L > 4 && my > gy) { gy = my; gate = g; } });
    segs.sort((p, q2) => (p[1] + p[3]) - (q2[1] + q2[3]));
    for (const g of segs) {
      const L = dist(g[0], g[1], g[2], g[3]);
      if (g === gate) { const f0 = (L / 2 - 0.8) / L, f1 = (L / 2 + 0.8) / L; palisade(ctx, g[0], g[1], g[0] + (g[2] - g[0]) * f0, g[1] + (g[3] - g[1]) * f0, 0.7, col, s); palisade(ctx, g[0] + (g[2] - g[0]) * f1, g[1] + (g[3] - g[1]) * f1, g[2], g[3], 0.7, col, s); }
      else palisade(ctx, g[0], g[1], g[2], g[3], 0.7, col, s);
    }
  }
  ctx.restore();
}
// a bare deciduous shrub under snow, drawn pixel by pixel at the scale it is shown at (a few tiny rose hips on some)
const SHRUBS = new Map();
function shrubCanvas(seed, ppm) {
  const key = seed + '@' + ppm; let c = SHRUBS.get(key); if (c) return c;
  let st = (seed * 2654435761 >>> 0) || 1; const r = () => { st ^= st << 13; st >>>= 0; st ^= st >>> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
  const Wm = 1.4 + r() * 0.8, Hm = (1.0 + r() * 0.5) * K, W = Math.max(3, Math.round(Wm * ppm)), H = Math.max(3, Math.round((Hm + 0.15) * ppm));
  c = mkCanvas(W, H); const g = c.getContext('2d'), bx = W / 2, by = H - Math.max(1, Math.round(0.08 * ppm));
  const P = (x, y, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const tw = ['#4a3c36', '#5c4a41', '#6d5a4e'], tips = [];
  if (ppm < 6) { // far: a snowy mound with a dark fringe
    g.fillStyle = '#5a4a42'; g.beginPath(); g.ellipse(bx, by - H * 0.35, W * 0.45, H * 0.38, 0, 0, 7); g.fill();
    g.fillStyle = '#f2f6f9'; g.beginPath(); g.ellipse(bx - 0.3, by - H * 0.5, W * 0.38, H * 0.22, 0, 0, 7); g.fill();
  } else {
    const nb = 9 + (r() * 6 | 0);
    for (let i = 0; i < nb; i++) { // branches fan out from the root
      const a = -Math.PI / 2 + (r() - 0.5) * 2.1, len = (0.55 + r() * 0.45) * Math.min(H * 0.95, W * 0.62);
      let x = bx + (r() - 0.5) * W * 0.12, y = by, dx = Math.cos(a), dy = Math.sin(a) * 0.85; const col = tw[i % 3];
      for (let k = 0; k < len; k++) {
        x += dx; y += dy; dx += (r() - 0.5) * 0.12; P(x, y, col);
        if (k > len * 0.45 && r() < 0.08) { let sx = x, sy = y; const sa = Math.atan2(dy, dx) + (r() < 0.5 ? -0.7 : 0.7); for (let m = 0; m < len * 0.3; m++) { sx += Math.cos(sa); sy += Math.sin(sa) * 0.85; P(sx, sy, tw[2]); } tips.push([sx, sy]); }
        if (ppm >= 12 && Math.abs(dx) > 0.35 && r() < 0.35) P(x, y - 1, '#f4f8fb'); // snow along the sloping twigs
      }
      tips.push([x, y]);
    }
    // snow clumps caught in the crown, a drift round the foot
    for (let i = 0; i < 5 + W / 6; i++) {
      const [tx, ty] = tips[r() * tips.length | 0], cw = Math.max(2, Math.round(ppm * (0.1 + r() * 0.12))), ch = Math.max(1, Math.round(cw * 0.45));
      g.fillStyle = '#c9d5e1'; g.fillRect(Math.round(tx - cw / 2), Math.round(ty + 1), cw, ch);
      g.fillStyle = '#f6f9fc'; g.fillRect(Math.round(tx - cw / 2), Math.round(ty), cw, ch);
    }
    g.fillStyle = '#dfe7ef'; g.fillRect(Math.round(bx - W * 0.3), by - 1, Math.round(W * 0.6), Math.max(2, Math.round(ppm * 0.1)) + 1);
    g.fillStyle = '#f6f9fc'; g.fillRect(Math.round(bx - W * 0.26), by - 2, Math.round(W * 0.52), Math.max(1, Math.round(ppm * 0.06)));
    if (seed % 5 === 0) for (let i = 0; i < 2 + (r() * 3 | 0); i++) { const [tx, ty] = tips[r() * tips.length | 0]; g.fillStyle = '#9e2b26'; g.fillRect(Math.round(tx), Math.round(ty), ppm >= 16 ? 2 : 1, ppm >= 16 ? 2 : 1); } // rose hips: a few tiny dots
  }
  c = { c, w: W / ppm, h: H / ppm, ppm };
  SHRUBS.set(key, c); if (SHRUBS.size > 400) SHRUBS.delete(SHRUBS.keys().next().value);
  return c;
}
function drawPx(ctx, sp, x, y) { // bottom centre at x, y, on the device grid when 1:1
  const m = ctx.getTransform(); let dx = x - sp.w / 2, dy = y - sp.h;
  if (!m.b && !m.c && Math.abs(sp.ppm - m.a) < 0.5) { dx = (Math.round(dx * m.a + m.e) - m.e) / m.a; dy = (Math.round(dy * m.d + m.f) - m.f) / m.d; const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(sp.c, dx, dy, sp.c.width / m.a, sp.c.height / m.d); ctx.imageSmoothingEnabled = sm; return; }
  ctx.drawImage(sp.c, dx, dy, sp.w, sp.h);
}
const sprScale = ctx => { const a = Math.abs(ctx.getTransform().a); return a <= 3 ? 2 : a <= 6 ? 4 : a <= 12 ? 8 : a <= 18 ? 16 : 24; };
const EVERGREEN = ['juniper', 'thuja', 'juniper', 'hedge', 'spruce_s'];
function bush(ctx, x, y, seed, s) {
  const k = seed % 10;
  if (k >= 6 && SPR.ready) { const nm = EVERGREEN[(seed >>> 4) % EVERGREEN.length]; if (drawSpr(ctx, nm, x, y, { w: nm === 'spruce_s' ? 1.6 : nm === 'hedge' ? 1.6 : 1.3 + (seed >>> 8) % 3 * 0.15, flip: (seed & 1) === 1 })) return; }
  drawPx(ctx, shrubCanvas(seed & 0xffff, sprScale(ctx)), x, y);
}
// trodden path or a cleared footway from a door: square ends, stops at the kerb
function footway(ctx, p, s) {
  const len = p.fl ?? p.len, x1 = p.fx ?? (p.x - p.dx * p.len / 2), y1 = p.fy ?? (p.y - p.dy * p.len / 2), ux = p.dx, uy = p.dy, x2 = x1 + ux * len, y2 = y1 + uy * len;
  if (len < 1.2) return;
  const q = (o0, o1, a = 0, b = len) => { ctx.beginPath(); ctx.moveTo(x1 + ux * a - uy * o0, y1 + uy * a + ux * o0); ctx.lineTo(x1 + ux * b - uy * o0, y1 + uy * b + ux * o0); ctx.lineTo(x1 + ux * b - uy * o1, y1 + uy * b + ux * o1); ctx.lineTo(x1 + ux * a - uy * o1, y1 + uy * a + ux * o1); ctx.closePath(); ctx.fill(); };
  if (p.paved === false || p.fl === undefined) { // trodden snow only
    trodden(ctx, new Float32Array([x1, y1, x2, y2]), 0.34, p.n | 0, s);
    if (s >= 4) { ctx.fillStyle = 'rgba(150,166,188,.5)'; for (let i = 0; i < len / 0.36; i++) { const sd = i & 1 ? 0.13 : -0.13; ctx.fillRect(x1 + ux * (0.3 + i * 0.36) - uy * sd - 0.06, y1 + uy * (0.3 + i * 0.36) + ux * sd - 0.04, 0.12, 0.09); } }
    return;
  }
  const hw = 0.7;
  ctx.fillStyle = '#f5f8fa'; q(-hw - 0.22, hw + 0.22, 0.4, len); // the swept snow piled along both sides
  ctx.fillStyle = '#9ba4ad'; q(-hw, hw); // cleared asphalt
  if (s >= 4) {
    ctx.fillStyle = 'rgba(220,228,235,.55)'; for (let i = 0; i < len * 3; i++) { const a = hash2(p.n * 31 + i, 991), o = ((a & 255) / 255 - 0.5) * hw * 1.7, d = ((a >>> 8) & 1023) / 1023 * len; ctx.fillRect(x1 + ux * d - uy * o, y1 + uy * d + ux * o, 0.22, 0.1); } // packed snow left on it
    ctx.fillStyle = 'rgba(120,138,160,.35)'; q(hw, hw + 0.07, 0.4, len); q(-hw - 0.07, -hw, 0.4, len); // the berms' shade
  }
  // the concrete porch slab at the door
  ctx.fillStyle = '#b8bfc6'; q(-1.15, 1.15, 0, 1.1); ctx.fillStyle = '#8e969e'; q(-1.15, 1.15, 1.0, 1.15);
}
export function yardProp(ctx, p, s) {
  if (p.kind === 'trail') { if (s >= 2) footway(ctx, p, s); return true; }
  if (p.kind === 'garden') { garden(ctx, p, s); return true; }
  if (p.kind === 'dryer') { dryer(ctx, p, s); return true; }
  return false;
}
function garden(ctx, p, s) {
  const L = dist(p.x1, p.y1, p.x2, p.y2); if (!L) return;
  const ux = (p.x2 - p.x1) / L, uy = (p.y2 - p.y1) / L, D = 2.9, n = p.n;
  // untouched snow inside, a shade brighter than the trodden yard
  ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2); ctx.lineTo(p.x2 + p.nx * D, p.y2 + p.ny * D); ctx.lineTo(p.x1 + p.nx * D, p.y1 + p.ny * D); ctx.closePath(); ctx.fill();
  const items = [];
  for (let t = 0.8, i = 0; t < L - 0.5; t += 1.5, i++) {
    if (hash2(n, i) % 10 < 3) continue;
    const o = 0.8 + (hash2(n, i + 50) & 255) / 255 * 1.3;
    items.push([p.x1 + ux * t + p.nx * o, p.y1 + uy * t + p.ny * o, hash2(n * 7 + 3, i) >>> 0]);
  }
  items.sort((a, b) => a[1] - b[1]);
  const fx1 = p.x1 + p.nx * D, fy1 = p.y1 + p.ny * D, fx2 = p.x2 + p.nx * D, fy2 = p.y2 + p.ny * D, col = FENCE_COL[(p.col | 0) % FENCE_COL.length];
  const back = p.ny < 0; // the fence is nearer to us than the bushes when the garden lies to the north of it
  if (back) palisade(ctx, fx1, fy1, fx2, fy2, 0.75, col, s);
  for (const [x, y, sd] of items) bush(ctx, x, y, sd, s);
  if (!back) palisade(ctx, fx1, fy1, fx2, fy2, 0.75, col, s);
}
// clothes-drying poles: two T-posts and four lines
function dryer(ctx, p, s) {
  const x = p.x, y = p.y, h = 2.1, a = 2.8, col = ['#5f6a72', '#3f6b4a', '#3d5f88'][p.n % 3];
  if (SHADOW > 0.01) { ctx.strokeStyle = `rgba(70,92,128,${0.3 * SHADOW})`; ctx.lineWidth = 0.08; ctx.beginPath(); for (const sx of [-a, a]) { ctx.moveTo(x + sx, y); ctx.lineTo(x + sx + SUN.sx * h, y + SUN.sy * h); } ctx.stroke(); }
  const pw = Math.max(0.08, 1.2 / s);
  for (const sx of [-a, a]) {
    ctx.fillStyle = col; ctx.fillRect(x + sx - pw / 2, y - h * K, pw, h * K); ctx.fillRect(x + sx - 0.6, y - h * K - 0.02, 1.2, pw);
    ctx.fillStyle = '#f7fafc'; ctx.fillRect(x + sx - 0.62, y - h * K - 0.08, 1.24, 0.06);
    ctx.fillStyle = '#f4f7fa'; ctx.beginPath(); ctx.ellipse(x + sx, y, 0.22, 0.09, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(70,74,80,.75)'; ctx.lineWidth = Math.max(0.025, 0.7 / s); ctx.beginPath();
  for (const o of [-0.45, -0.15, 0.15, 0.45]) { ctx.moveTo(x - a, y - h * K + o * 0.3 + 0.02); ctx.quadraticCurveTo(x, y - h * K + 0.22 + o * 0.3, x + a, y - h * K + o * 0.3 + 0.02); }
  ctx.stroke();
}
// a parked car keeps the night's snow on its roof, bonnet and boot
export function carSnow(ctx, c, seed) {
  if (c.still) { for (const [path, col] of c._snow || (c._snow = snowPaths(c, seed))) { ctx.fillStyle = col; ctx.fill(path); } return; } // a parked car: worked out once
  for (const [path, col] of snowPaths(c, seed)) { ctx.fillStyle = col; ctx.fill(path); }
}
function snowPaths(c, seed) {
  const out = [], model = CAR_MODELS[(seed >>> 3) % CAR_MODELS.length], dims = MODEL_DIMS[model]; if (!dims) return;
  const [L, W] = dims, hb = (seed >>> 5) & 3; if (hb === 0 && (seed & 64)) return out; // one in eight was swept this morning
  const S = (a, b, z) => { const p = G(c, a, b); return [p[0], p[1] - z * K]; };
  const poly = (pts, col) => { const path = new Path2D(); pts.forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); path.closePath(); out.push([path, col]); };
  const roofZ = model === 'niva' || model === 'tucson' ? 1.6 : 1.42, rf = L * 0.13, rr = -L * 0.17, rw = W * 0.62;
  poly([S(rf, -rw, roofZ), S(rf, rw, roofZ), S(rr, rw, roofZ), S(rr, -rw, roofZ)], '#c9d4df');
  poly([S(rf - 0.05, -rw + 0.06, roofZ + 0.06), S(rf - 0.05, rw - 0.06, roofZ + 0.06), S(rr + 0.05, rw - 0.06, roofZ + 0.06), S(rr + 0.05, -rw + 0.06, roofZ + 0.06)], '#f4f7fa');
  if (hb === 3) { const kf = -L * 0.36, kb = -L / 2 + 0.25, kz = 0.98; poly([S(kf, -W * 0.55, kz), S(kf, W * 0.55, kz), S(kb, W * 0.5, kz - 0.04), S(kb, -W * 0.5, kz - 0.04)], 'rgba(244,248,251,.75)'); } // and on the boot
  return out;
}
// close up, a flat roof is not a blank sheet: grained snow and the drifts banked against the parapet
export function roofSnow(ctx, b, hk, s) {
  if (s < 8) return;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = detailPat(ctx, snowDetail(s, false), s); ctx.fillRect(b.bb[0] - 1, b.bb[1] - hk - 1, b.bb[2] - b.bb[0] + 2, b.bb[3] - b.bb[1] + 2);
  ctx.lineJoin = 'round';
  for (const r of b.rings) { // the drift along the inside of the parapet: a soft ridge, light on top, its lee in blue
    ctx.beginPath(); for (let i = 0; i < r.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](r[i], r[i + 1] - hk); ctx.closePath();
    ctx.strokeStyle = 'rgba(165,182,204,.22)'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.7; ctx.stroke();
  }
  ctx.restore();
}
// the same grain on whatever is clipped (a roof slope), over the given rectangle
export function snowGrain(ctx, s, x, y, w, h) {
  if (s < 8) return;
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.fillStyle = detailPat(ctx, snowDetail(s, false), s); ctx.fillRect(x, y, w, h); ctx.restore();
}
