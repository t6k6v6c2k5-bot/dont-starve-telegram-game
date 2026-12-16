// Where a resident's flat is shown. The cut-away room sits on the wall the flat looks out of, but in the oblique view
// only the south-facing walls are seen: an east or west wall is edge-on (a sliver), a north wall is hidden behind the
// block. Then the room moves to the nearest visible facade on the same floor (when one is close), or else stands as a
// lit card on the roof edge right above the flat, with a dotted line down the wall to its floor.
import { getTile } from './data.js';
import { K, wallHeight, pointInRing } from './draw.js';
import { drawRoomOnWall } from './life.js';

const CARD_W = 3.6, CARD_H = 1.8;
function occluded(b, x, y) {
  const t = b.tile; if (!t) return false;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const n = di || dj ? getTile(t.i + di, t.j + dj) : t; if (!n) continue;
    for (const o of n.blds) if (o !== b && x > o.bb[0] && x < o.bb[2] && y > o.bb[1] && y < o.bb[3] && pointInRing(o.rings[0], x, y)) return true;
  }
  return false;
}
// -> { mode: 'wall', h } (h possibly moved onto a visible facade) or { mode: 'roof', x, y, top, floorY, back }
export function flatView(h, b) {
  if (h._fv && h._fv.b === b) return h._fv;
  let ny = h.ny, nx = h.nx;
  if (ny === undefined) ny = 1; // the home pages only hold walls that face us
  let v;
  if (!b || ny > 0.3) v = { mode: 'wall', h };
  else {
    const r = b.rings[0], n = r.length / 2, bay = Math.max(2.6, Math.hypot(h.bx - h.ax, h.by - h.ay)), floor = Math.min(h.floor, Math.max(0, (b.lv || 1) - 1));
    let best = null, bd = 12;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
      if (L < bay + 0.6) continue;
      const ux = (x2 - x1) / L, uy = (y2 - y1) / L, wnx = uy, wny = -ux;
      if (wny < 0.45) continue;
      const tt = Math.max(bay / 2 + 0.3, Math.min(L - bay / 2 - 0.3, (h.x - x1) * ux + (h.y - y1) * uy)), px = x1 + ux * tt, py = y1 + uy * tt, d = Math.hypot(px - h.x, py - h.y);
      if (d >= bd || occluded(b, px + wnx * 1.2, py + wny * 1.2)) continue;
      bd = d; best = { ...h, floor, x: px, y: py, ax: px - ux * bay / 2, ay: py - uy * bay / 2, bx: px + ux * bay / 2, by: py + uy * bay / 2, nx: wnx, ny: wny };
    }
    if (best) v = { mode: 'wall', h: best };
    else { const H = wallHeight(b); v = { mode: 'roof', x: h.x + nx * 0.2, y: h.y, top: h.y - H * K, floorY: h.y - (floor * 3 + 1.5) * K, back: ny < -0.3 }; }
  }
  v.b = b; h._fv = v;
  return v;
}
// the point over the marker where the name label goes, and the point a tap should hit
export function flatLabelAt(h) {
  const v = h._fv;
  if (!v) return { x: h.x, y: h.y - (h.floor * 3 + 3.2) * K, ty: h.y - (h.floor * 3 + 1.5) * K };
  if (v.mode === 'wall') { const q = v.h; return { x: q.x, y: q.y - (q.floor * 3 + 3.2) * K, ty: q.y - (q.floor * 3 + 1.5) * K }; }
  return { x: v.x, y: v.top - CARD_H - 0.55, ty: v.top - CARD_H / 2 - 0.3 };
}
export function drawFlat(ctx, img, h, b, night = 0) {
  const v = flatView(h, b);
  if (v.mode === 'wall') { drawRoomOnWall(ctx, img, v.h); return; }
  const x0 = v.x - CARD_W / 2, y1 = v.top - 0.3, y0 = y1 - CARD_H;
  if (!v.back) { // a dotted line down the edge-on wall to the flat's floor, and its lit window there
    ctx.fillStyle = 'rgba(255,214,120,.9)';
    for (let y = v.top + 0.25; y < v.floorY - 0.3; y += 0.55) ctx.fillRect(v.x - 0.06, y, 0.12, 0.28);
    ctx.fillStyle = '#4a4440'; ctx.fillRect(v.x - 0.42, v.floorY - 0.34, 0.84, 0.62);
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(v.x - 0.32, v.floorY - 0.26, 0.64, 0.46);
  }
  ctx.fillStyle = '#4a4440'; ctx.fillRect(v.x - 0.5, y1 - 0.05, 0.1, 0.35); ctx.fillRect(v.x + 0.4, y1 - 0.05, 0.1, 0.35); // two short legs on the parapet
  ctx.fillStyle = 'rgba(30,40,60,.35)'; ctx.fillRect(x0 + 0.12, y0 + 0.12, CARD_W, CARD_H); // its shadow
  ctx.save();
  ctx.transform(CARD_W / 96, 0, 0, CARD_H / 48, x0, y0);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0);
  ctx.strokeStyle = '#4a4440'; ctx.lineWidth = 3; ctx.strokeRect(0, 0, 96, 48);
  ctx.restore();
  ctx.fillStyle = '#f7fafc'; ctx.fillRect(x0 - 0.06, y0 - 0.14, CARD_W + 0.12, 0.12); // snow on its top
}

// a resident's flat as it is seen from the street: their own window lit warm, curtains drawn to the sides (the room
// itself shows only when the flat is picked). Edge-on and hidden walls show nothing.
export function drawLitWindow(ctx, h, b, night = 0) {
  const v = flatView(h, b); if (v.mode !== 'wall') return;
  const q = v.h, L = Math.hypot(q.bx - q.ax, q.by - q.ay); if (!L) return;
  const ux = (q.bx - q.ax) / L, uy = (q.by - q.ay) / L, w = Math.min(1.3, L * 0.5), s0 = L / 2 - w / 2, z0 = q.floor * 3 + 0.95, z1 = z0 + 1.45;
  ctx.save();
  ctx.transform(ux, uy, 0, 1, q.ax + ux * s0, q.ay + uy * s0 - z1 * K); // x along the wall, y down the projected height
  const H = (z1 - z0) * K;
  if (night > 0) { ctx.globalAlpha = 0.5 * night; ctx.fillStyle = 'rgba(255,190,110,.6)'; ctx.fillRect(-0.35, -0.3, w + 0.7, H + 0.6); ctx.globalAlpha = 1; }
  ctx.fillStyle = '#4a4440'; ctx.fillRect(-0.08, -0.08, w + 0.16, H + 0.16); // the frame
  ctx.fillStyle = night > 0.3 ? '#ffd27a' : '#f6cf86'; ctx.fillRect(0, 0, w, H); // warm lamp light inside
  ctx.fillStyle = '#ffeab8'; ctx.fillRect(w * 0.3, H * 0.15, w * 0.4, H * 0.45); // the lampshade's glow
  ctx.fillStyle = '#c4664a'; ctx.fillRect(0, 0, w * 0.18, H); ctx.fillRect(w * 0.82, 0, w * 0.18, H); // curtains
  ctx.fillStyle = '#4a4440'; ctx.fillRect(w / 2 - 0.04, 0, 0.08, H); ctx.fillRect(0, H * 0.32, w, 0.07); // the sash
  ctx.fillStyle = '#f4f7fa'; ctx.fillRect(-0.12, H + 0.04, w + 0.24, 0.1); // snow on the sill
  ctx.restore();
}
