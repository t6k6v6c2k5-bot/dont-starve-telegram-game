// Buildings people know by their shape, not by a box: the Orthodox church (nave, drum, onion domes, bell tower),
// the ATB supermarket (grey shed, blue fascia, red logo, glass front), the school (porch, plate, flag) and the market hall (barrel vault).
import { K, prism, rectPts, orientedRect } from './draw.js';

const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

// draw in a wall's own plane: x along the wall from (x1,y1), y up as -z*K (the facade faces the viewer, ny > 0)
function onWall(ctx, w, fn) {
  const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L;
  ctx.save(); ctx.transform(ux, uy, 0, 1, w.x1, w.y1); fn(ux, uy); ctx.restore();
}
const lightOf = w => 0.66 + 0.34 * (-w.nx * 0.55 + w.ny * 0.83);
function plainWalls(ctx, walls, col, hk) {
  for (const w of walls) {
    ctx.fillStyle = shade(col, lightOf(w) * (w.inner ? 0.9 : 1));
    ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.lineTo(w.x2, w.y2 - hk); ctx.lineTo(w.x1, w.y1 - hk); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f7fa'; ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.lineTo(w.x2, w.y2 - 0.3 * K); ctx.lineTo(w.x1, w.y1 - 0.3 * K); ctx.closePath(); ctx.fill();
  }
}
function textFit(ctx, text, max, px, weight = 800) { ctx.font = `${weight} ${px}px "Trebuchet MS", "DejaVu Sans", sans-serif`; const w = ctx.measureText(text).width; if (w > max) { px *= max / w; ctx.font = `${weight} ${px}px "Trebuchet MS", "DejaVu Sans", sans-serif`; } return px; }

// ---------------------------------------------------------------- the church
// a solid of revolution seen from above-front: stacked discs, the higher drawn over the lower
function revolve(ctx, cx, cy, z0, h, prof, col, s, snow) {
  const steps = Math.max(10, Math.min(70, Math.ceil(h * s * 0.9)));
  let R = 0; for (let i = 0; i <= 20; i++) R = Math.max(R, prof(i / 20));
  const g = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
  g.addColorStop(0, shade(col[0], 1)); g.addColorStop(0.32, col[0]); g.addColorStop(0.62, col[1]); g.addColorStop(1, col[2]);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, r = prof(t), z = z0 + t * h;
    if (r <= 0.01) continue;
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy - z * K, r, r, 0, 0, Math.PI * 2); ctx.fill();
    if (i < steps * 0.45) { ctx.fillStyle = `rgba(60,40,10,${0.22 * (1 - t / 0.45)})`; ctx.fill(); } // the underside of the bulb in its own shadow
  }
  // winter: snow lies on the shoulder of the bulb (the upper half up to where it turns too steep), the gold shows
  // beneath it and on the spire; the lower edge of the cap is scalloped where it has slid and frozen
  if (snow && s >= 2) {
    const t0 = snow[0], t1 = snow[1], sg = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, '#eef3f7'); sg.addColorStop(1, '#b9c6d3');
    ctx.fillStyle = sg;
    const n0 = Math.ceil(t0 * steps), n1 = Math.floor(t1 * steps);
    for (let i = n0; i <= n1; i++) { const t = i / steps, r = prof(t) * 0.9; ctx.beginPath(); ctx.ellipse(cx - r * 0.06, cy - (z0 + t * h) * K - r * 0.14, r, r, 0, 0, Math.PI * 2); ctx.fill(); }
    const rb = prof(t0) * 0.9, zb = cy - (z0 + t0 * h) * K - rb * 0.14;
    if (s >= 4) for (let k = -3; k <= 3; k++) { const a = k / 3.6, dx = Math.sin(a) * rb, dy = Math.cos(a) * rb * 0.98; if ((k + 9) % 3 === 1) continue; ctx.beginPath(); ctx.ellipse(cx - rb * 0.06 + dx, zb + dy * 0.9, rb * 0.11, rb * 0.15, 0, 0, Math.PI * 2); ctx.fill(); }
    for (let i = n1 + 1; i <= steps; i++) { const t = i / steps, r = prof(t); if (r <= 0.01) continue; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy - (z0 + t * h) * K, r, r, 0, 0, Math.PI * 2); ctx.fill(); } // the bare gold tip
  }
  // a highlight on the upper left of the bulb
  const tm = snow ? 0.3 : 0.42, rm = prof(tm);
  ctx.fillStyle = 'rgba(255,255,240,.55)'; ctx.beginPath(); ctx.ellipse(cx - rm * 0.45, cy - (z0 + h * tm) * K - rm * 0.25, rm * 0.18, rm * 0.32, -0.4, 0, Math.PI * 2); ctx.fill();
}
const onion = R => t => t < 0.36 ? R * (0.6 + 0.4 * Math.sin(t / 0.36 * Math.PI / 2)) : R * Math.pow(Math.cos((t - 0.36) / 0.64 * Math.PI / 2), 1.7); // neck, bulge, then the concave point
const helmet = R => t => R * Math.sqrt(Math.max(0, 1 - t * t)); // the low Ukrainian-baroque cap
function cylinder(ctx, cx, cy, r, z0, z1, col, s, slits) {
  const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
  g.addColorStop(0, shade(col, 1.02)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, 0.72));
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(cx - r, cy - z1 * K); ctx.lineTo(cx - r, cy - z0 * K); ctx.ellipse(cx, cy - z0 * K, r, r, 0, Math.PI, 0, true); ctx.lineTo(cx + r, cy - z1 * K); ctx.closePath(); ctx.fill();
  if (slits && s >= 3) { // narrow windows round the drum
    ctx.fillStyle = '#3b4656';
    for (const a of [-0.75, -0.25, 0.25, 0.75]) { const x = cx + r * Math.sin(a * 1.4); ctx.fillRect(x - r * 0.07 * Math.cos(a), cy - (z1 - 0.5) * K + r * 0.3, r * 0.14 * Math.cos(a * 1.4), (z1 - z0 - 1.1) * K); }
  }
  ctx.fillStyle = shade(col, 1.08); ctx.beginPath(); ctx.ellipse(cx, cy - z1 * K, r, r, 0, 0, Math.PI * 2); ctx.fill(); // the cornice
}
function cross(ctx, x, y, z, h) {
  ctx.strokeStyle = '#e8b83c'; ctx.lineWidth = Math.max(0.09, h * 0.07); ctx.lineCap = 'round';
  const top = y - (z + h) * K;
  ctx.beginPath(); ctx.moveTo(x, y - z * K); ctx.lineTo(x, top);
  ctx.moveTo(x - h * 0.28, top + h * 0.3 * K); ctx.lineTo(x + h * 0.28, top + h * 0.3 * K);
  ctx.moveTo(x - h * 0.16, top + h * 0.12 * K); ctx.lineTo(x + h * 0.16, top + h * 0.12 * K);
  ctx.moveTo(x - h * 0.17, top + h * 0.72 * K); ctx.lineTo(x + h * 0.17, top + h * 0.6 * K); // the slanted foot bar
  ctx.stroke(); ctx.lineCap = 'butt';
}
const DOME_COL = { gold: ['#fff4b0', '#e3b23c', '#8d5c12'], blue: ['#9fc4ec', '#3a6fb0', '#1d3a66'], green: ['#a9d6b3', '#3f8a5a', '#1f4a31'] };
function dome(ctx, x, y, zBase, rDrum, hDrum, kind, s, bulb = onion, drumCol = '#f3efe6') {
  cylinder(ctx, x, y, rDrum, zBase, zBase + hDrum, drumCol, s, true);
  const R = rDrum * (bulb === onion ? 1.2 : 1.05), H = R * (bulb === onion ? 2.5 : 0.95);
  revolve(ctx, x, y, zBase + hDrum, H, bulb(R), DOME_COL[kind], s, bulb === onion ? [0.5, 0.68] : [0.45, 0.92]);
  if (kind === 'blue' && s >= 4) { ctx.fillStyle = '#ffe08a'; const r = rng(Math.round(x * 7 + y)); for (let i = 0; i < 6; i++) ctx.fillRect(x - R * 0.6 + r() * R * 1.2, y - (zBase + hDrum + H * (0.2 + r() * 0.4)) * K, 0.12, 0.12); } // gold stars
  cross(ctx, x, y, zBase + hDrum + H - 0.05, Math.max(1, R * 0.9));
}
function archedWindows(ctx, w, wallH, s, emi, step = 3.2) {
  if (w.inner || w.L < 2.5 || s < 2) return;
  const n = Math.max(1, Math.floor(w.L / step)), off = (w.L - (n - 1) * step) / 2;
  const z0 = 1.6, z1 = Math.max(z0 + 1.6, wallH - 1.6), ww = 0.95;
  onWall(ctx, w, () => {
    for (let i = 0; i < n; i++) {
      const x = off + i * step;
      ctx.fillStyle = emi ? 'rgba(255,196,110,.85)' : '#344052';
      ctx.beginPath(); ctx.moveTo(x - ww / 2, -z0 * K); ctx.lineTo(x - ww / 2, -(z1 - ww / 2) * K); ctx.ellipse(x, -(z1 - ww / 2) * K, ww / 2, ww / 2 * K, 0, Math.PI, 0); ctx.lineTo(x + ww / 2, -z0 * K); ctx.closePath(); ctx.fill();
      if (!emi && s >= 4) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.16; ctx.stroke(); } // the white surround
    }
    if (!emi) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(0, -(wallH - 0.35) * K, w.L, 0.35 * K); } // cornice
  });
}
export function drawChurch(ctx, b, walls, s, emi, wallH, roof) {
  const or = orientedRect(b.rings[0]), [[ax, ay], [bx, by], , [dx, dy]] = or.c;
  if (!(or.len > 0 && or.wid > 0)) return;
  let ux = (bx - ax) / or.len, uy = (by - ay) / or.len; const vx = (dx - ax) / or.wid, vy = (dy - ay) / or.wid;
  let ox = ax, oy = ay; if (ux > 0) { ox = bx; oy = by; ux = -ux; uy = -uy; } // walk from the east (altar) end to the west (entrance, belfry)
  const P = (a, c) => [ox + ux * a + vx * c, oy + uy * a + vy * c];
  const hk = wallH * K, gold = (b.seed & 3) !== 3, kind = gold ? 'gold' : (b.seed & 4) ? 'blue' : 'green';
  if (emi) { for (const w of walls) archedWindows(ctx, w, wallH, s, true); return; }
  plainWalls(ctx, walls, '#f2eee4', hk);
  for (const w of walls) archedWindows(ctx, w, wallH, s, false);
  b._rm = 'roof_metal_green';
  roof();
  const small = or.len * or.wid < 90, rh = Math.min(3.2, or.wid * 0.42);
  const towerSide = Math.min(or.wid * 0.6, 5.5), hasTower = !small && or.len > or.wid * 1.35 && or.len > 13;
  const zRoof = wallH + rh * 0.55;
  // depth order: things further up the screen first
  const parts = [];
  const [mx, my] = P((hasTower ? (or.len - towerSide) : or.len) * 0.45, or.wid / 2);
  const rD = Math.max(0.9, Math.min(3.2, or.wid * (small ? 0.24 : 0.2)));
  parts.push({ y: my, f: () => dome(ctx, mx, my, zRoof, rD, Math.max(1.4, rD * 1.3), kind, s) });
  if (!small && or.len > 20 && or.wid > 11) for (const [a, c] of [[0.27, 0.22], [0.27, 0.78], [0.63, 0.22], [0.63, 0.78]]) { // four small domes round the main one
    const [x, y] = P((or.len - (hasTower ? towerSide : 0)) * a, or.wid * c);
    parts.push({ y, f: () => dome(ctx, x, y, wallH + rh * 0.3, rD * 0.5, rD * 0.7, kind, s) });
  }
  if (hasTower) {
    const [tx, ty] = P(or.len - towerSide / 2, or.wid / 2), zt = wallH + 6.5;
    parts.push({ y: ty + towerSide / 2, f: () => {
      const tp = rectPts(tx, ty, ux, uy, towerSide, towerSide);
      prism(ctx, tp, 0, zt - 3.2, '#f2eee4', '#e9e4d8');
      const tp2 = rectPts(tx, ty, ux, uy, towerSide * 0.82, towerSide * 0.82);
      prism(ctx, tp2, zt - 3.2, zt, '#f2eee4', '#f6f8fa');
      // the bell openings: dark arches on the faces we see
      if (s >= 2) {
        const pts = tp2, n = 4;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, x1 = pts[2 * i], y1 = pts[2 * i + 1], x2 = pts[2 * j], y2 = pts[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
          const nx = (y2 - y1) / L, ny = -(x2 - x1) / L;
          const area = pts.reduce((acc, _, k) => k % 2 ? acc : acc + pts[k] * pts[(k + 3) % 8] - pts[(k + 2) % 8] * pts[k + 1], 0);
          const nny = area > 0 ? ny : -ny; if (nny <= 0) continue;
          onWall(ctx, { x1, y1, x2, y2, L }, () => { ctx.fillStyle = '#2c3442'; const ww = L * 0.42; ctx.beginPath(); ctx.moveTo(L / 2 - ww / 2, -(zt - 2.8) * K); ctx.lineTo(L / 2 - ww / 2, -(zt - 1.0 - ww / 2) * K); ctx.ellipse(L / 2, -(zt - 1.0 - ww / 2) * K, ww / 2, ww / 2 * K, 0, Math.PI, 0); ctx.lineTo(L / 2 + ww / 2, -(zt - 2.8) * K); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#c99a3a'; ctx.fillRect(L / 2 - ww * 0.15, -(zt - 1.9) * K, ww * 0.3, 0.5 * K); });
        }
      }
      dome(ctx, tx, ty, zt, towerSide * 0.26, 1.2, kind, s);
    } });
  }
  parts.sort((p, q) => p.y - q.y);
  for (const p of parts) p.f();
}

// the walls of a convex polygon we see (outward normal facing the viewer), in the shape onWall wants
function seen(pts) {
  const n = pts.length / 2, out = []; let A = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += pts[2 * i] * pts[2 * j + 1] - pts[2 * j] * pts[2 * i + 1]; }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = pts[2 * i], y1 = pts[2 * i + 1], x2 = pts[2 * j], y2 = pts[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
    let nx = (y2 - y1) / L, ny = -(x2 - x1) / L; if (A < 0) { nx = -nx; ny = -ny; }
    if (ny > 0.02 && L > 0.1) out.push({ x1, y1, x2, y2, L, nx, ny });
  }
  return out;
}
const box = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];

// ---------------------------------------------------------------- Spaso-Preobrazhensky cathedral (Соборна): a Greek cross
// of turquoise walls, a big blue dome on the crossing with four blue ones round it, every one crowned with a gold
// head, and a gold onion over each arm: nine gold heads in all (photo: ua.igotoworld.com, the satellite: the cross ~30 m)
export function drawSobor(ctx, b, s, emi) {
  const cx = (b.bb[0] + b.bb[2]) / 2, cy = (b.bb[1] + b.bb[3]) / 2, a = 6, e = 14.5, T = '#86d2d6';
  const parts = [ // back to front
    { p: box(cx - a, cy - e, cx + a, cy - a), h: 9 }, { p: box(cx - e, cy - a, cx - a, cy + a), h: 9 }, { p: box(cx + a, cy - a, cx + e, cy + a), h: 9 },
    { p: box(cx - a, cy - a, cx + a, cy + a), h: 12.5 }, { p: box(cx - a, cy + a, cx + a, cy + e), h: 9 },
  ];
  for (const q of parts) {
    if (emi && (q === parts[0] || q === parts[3])) continue; // their fronts are behind the crossing and the south arm
    if (!emi) { prism(ctx, q.p, 0, q.h, T, '#eef3f7'); prism(ctx, q.p, q.h - 0.55, q.h, '#2f5c9e', '#eef3f7'); }
    for (const w of seen(q.p)) {
      archedWindows(ctx, w, q.h - 0.6, s, emi, 3.6);
      if (!emi && w.ny > 0.9 && w.L > 9 && s >= 3) onWall(ctx, w, () => { // a gold cross over the middle window, the blue pediment line
        ctx.fillStyle = '#e3b23c'; const z = q.h - 1.3; ctx.fillRect(w.L / 2 - 0.08, -(z + 0.9) * K, 0.16, 0.9 * K); ctx.fillRect(w.L / 2 - 0.35, -(z + 0.62) * K, 0.7, 0.14 * K);
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(0, -0.5 * K, w.L, 0.5 * K); // the white plinth
      });
    }
  }
  if (emi) return;
  const ds = [{ x: cx, y: cy, f: () => { dome(ctx, cx, cy, 12.5, 3.2, 3.4, 'blue', s, onion, T); dome(ctx, cx, cy - 0.01, 12.5 + 3.4 + 7.4, 0.9, 1.2, 'gold', s, onion, T); } }];
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx + dx * 4.2, y = cy + dy * 4.2; ds.push({ x, y, f: () => { dome(ctx, x, y, 12.5, 1.5, 1.8, 'blue', s, onion, T); dome(ctx, x, y - 0.01, 12.5 + 1.8 + 3.5, 0.55, 0.8, 'gold', s, onion, T); } }); }
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const x = cx + dx * 11.5, y = cy + dy * 11.5; ds.push({ x, y, f: () => dome(ctx, x, y, 9, 0.9, 1.6, 'gold', s, onion, T) }); }
  ds.sort((p, q) => p.y - q.y);
  for (const d of ds) d.f();
}

// ---------------------------------------------------------------- the boat station in the park: a low white colonnade
// on a stone deck over the water, a portico with an arch in the middle under a turret and a spire (photo: wikimapia 8624246)
export function drawPavilion(ctx, b, s, emi) {
  const or = orientedRect(b.rings[0]), [[ax, ay], [bx, by], , [dx, dy]] = or.c;
  const ux = (bx - ax) / or.len, uy = (by - ay) / or.len, vx = (dx - ax) / or.wid, vy = (dy - ay) / or.wid;
  const mx = (ax + or.c[2][0]) / 2, my = (ay + or.c[2][1]) / 2;
  const L = or.len, D = Math.min(or.wid * 0.5, 7), W = '#f6f4ee';
  const deck = rectPts(mx, my, ux, uy, L + 3, D + 4), body = rectPts(mx, my, ux, uy, L, D), por = rectPts(mx, my, ux, uy, 4.2, D + 1.2), tur = rectPts(mx, my, ux, uy, 2.2, 2.2);
  if (emi) { for (const w of seen(por)) if (w.ny > 0.5) onWall(ctx, w, () => { ctx.fillStyle = 'rgba(255,214,150,.7)'; ctx.fillRect(w.L / 2 - 0.8, -4.2 * K, 1.6, 3.6 * K); }); return; }
  prism(ctx, deck, 0, 0.55, '#b8bcbf', '#eef2f5');
  for (const sg of [-1, 1]) prism(ctx, rectPts(mx + ux * sg * (L / 2 - 1.6), my + uy * sg * (L / 2 - 1.6), ux, uy, 3.2, D + 0.6), 0.55, 5.6, W, '#f2f5f8'); // the end pavilions
  prism(ctx, body, 0.55, 4.8, W, '#f2f5f8');
  for (const w of seen(body)) onWall(ctx, w, () => { // the columns: dark gaps of the open gallery between white shafts
    if (w.L < 4) return; const n = Math.floor(w.L / 1.5);
    ctx.fillStyle = '#4b5866';
    for (let i = 0; i < n; i++) { const x = (w.L - n * 1.5) / 2 + i * 1.5 + 0.45; if (Math.abs(x + 0.3 - w.L / 2) < 2.6 || x < 3.3 || x > w.L - 3.9) continue; ctx.fillRect(x, -4.0 * K, 0.62, 3.3 * K); }
    ctx.fillStyle = '#d9d6cd'; ctx.fillRect(0, -4.25 * K, w.L, 0.2 * K); // the architrave line
  });
  for (const w of seen(body)) if (s >= 3) onWall(ctx, w, () => { ctx.fillStyle = '#ffffff'; for (let x = 0.3; x < w.L; x += 0.5) ctx.fillRect(x, -5.45 * K, 0.14, 0.65 * K); ctx.fillRect(0, -5.5 * K, w.L, 0.12 * K); }); // the balustrade on the roof
  prism(ctx, por, 0.55, 6.6, W, '#f2f5f8');
  for (const w of seen(por)) if (w.ny > 0.5) onWall(ctx, w, () => { const r = 0.9; ctx.fillStyle = '#4b5866'; ctx.beginPath(); ctx.moveTo(w.L / 2 - r, -0.6 * K); ctx.lineTo(w.L / 2 - r, -(4.2 - r) * K); ctx.ellipse(w.L / 2, -(4.2 - r) * K, r, r * K, 0, Math.PI, 0); ctx.lineTo(w.L / 2 + r, -0.6 * K); ctx.fill(); ctx.fillStyle = '#e4e1d8'; ctx.fillRect(0, -6.0 * K, w.L, 0.25 * K); });
  prism(ctx, tur, 6.6, 8.4, W, '#f2f5f8');
  ctx.strokeStyle = '#d8d4c8'; ctx.lineWidth = 0.16; ctx.beginPath(); ctx.moveTo(mx, my - 8.4 * K); ctx.lineTo(mx, my - 13.5 * K); ctx.stroke(); // the spire
  ctx.fillStyle = '#f6f4ee'; ctx.beginPath(); ctx.ellipse(mx, my - 8.9 * K, 0.7, 0.45, 0, 0, Math.PI * 2); ctx.fill();
  if (s >= 3) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.06; ctx.beginPath(); for (const sg of [-1, 1]) { const [px, py] = [mx + vx * (D / 2 + 1.8) + ux * sg * (L / 2 + 1.3), my + vy * (D / 2 + 1.8) + uy * sg * (L / 2 + 1.3)]; ctx.moveTo(px, py - 0.55 * K); ctx.lineTo(px, py - 1.4 * K); } ctx.moveTo(mx + vx * (D / 2 + 1.8) - ux * (L / 2 + 1.3), my + vy * (D / 2 + 1.8) - uy * (L / 2 + 1.3) - 1.3 * K); ctx.lineTo(mx + vx * (D / 2 + 1.8) + ux * (L / 2 + 1.3), my + vy * (D / 2 + 1.8) + uy * (L / 2 + 1.3) - 1.3 * K); ctx.stroke(); } // the chain rail along the deck edge
}

// ---------------------------------------------------------------- TRK Terra: a grey brick base, coral cladding above,
// a glazed ribbon at one end and a row of billboards along the street (photo: alef-estate.com/en/retail/terra)
export function mallFacade(ctx, b, walls, s, emi, wallH) {
  const z1 = 4.6, hk = wallH * K;
  const main = walls.filter(w => !w.inner && w.L > 10).sort((p, q) => q.L * q.ny - p.L * p.ny)[0];
  for (const w of walls) {
    if (emi) continue;
    const l = lightOf(w);
    ctx.fillStyle = shade('#8f897e', l); ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.lineTo(w.x2, w.y2 - z1 * K); ctx.lineTo(w.x1, w.y1 - z1 * K); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade('#de6658', l); ctx.beginPath(); ctx.moveTo(w.x1, w.y1 - z1 * K); ctx.lineTo(w.x2, w.y2 - z1 * K); ctx.lineTo(w.x2, w.y2 - hk); ctx.lineTo(w.x1, w.y1 - hk); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(40,30,30,.35)'; ctx.beginPath(); ctx.moveTo(w.x1, w.y1 - z1 * K); ctx.lineTo(w.x2, w.y2 - z1 * K); ctx.lineTo(w.x2, w.y2 - (z1 - 0.5) * K); ctx.lineTo(w.x1, w.y1 - (z1 - 0.5) * K); ctx.closePath(); ctx.fill(); // the shadow under the overhang
    if (s >= 3) onWall(ctx, w, () => { ctx.fillStyle = 'rgba(60,50,45,.18)'; for (let z = 0.6; z < z1; z += 0.5) ctx.fillRect(0, -z * K, w.L, 0.04); }); // brick courses
    ctx.fillStyle = '#f4f7fa'; ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.lineTo(w.x2, w.y2 - 0.3 * K); ctx.lineTo(w.x1, w.y1 - 0.3 * K); ctx.closePath(); ctx.fill();
  }
  if (!main) return;
  onWall(ctx, main, () => {
    const L = main.L, g = Math.min(L * 0.3, 30), bl = L * 0.4;
    ctx.fillStyle = emi ? 'rgba(255,232,180,.85)' : '#3d5674'; ctx.fillRect(1, -(wallH - 0.8) * K, g, 3.4 * K); // the glazed ribbon
    if (!emi) { ctx.fillStyle = 'rgba(190,215,240,.45)'; for (let x = 1; x < g + 1; x += 1.5) ctx.fillRect(x, -(wallH - 0.8) * K, 0.08, 3.4 * K); ctx.fillRect(1, -(wallH - 2.5) * K, g, 0.06); }
    const C = ['#2f9e4f', '#e9e4d2', '#3a6fb0', '#f2c230', '#d9453b', '#7a4fa0'];
    let x = L - bl - 2; for (let i = 0; x < L - 3; i++) { const bw = 3.5 + (i * 2.3 % 2.5); if (x + bw > L - 2) break; ctx.fillStyle = emi ? 'rgba(255,245,220,.55)' : C[i % C.length]; ctx.fillRect(x, -(z1 + 4.8) * K, bw - 0.25, 4.2 * K); if (!emi && s >= 4) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x + 0.4, -(z1 + 3.4) * K, bw - 1.1, 0.5 * K); } x += bw; }
    ctx.fillStyle = emi ? 'rgba(255,220,150,.9)' : '#2b3138'; for (const t of [L * 0.33, L * 0.62]) ctx.fillRect(t - 1.6, -2.6 * K, 3.2, 2.3 * K); // the entrances
    if (!emi) { ctx.fillStyle = '#f2c230'; ctx.font = '800 2.4px "DejaVu Sans", sans-serif'; ctx.textBaseline = 'bottom'; ctx.fillText('TERRA', 2, -(wallH + 0.2) * K); }
  });
}

// ---------------------------------------------------------------- Kryvyi Rih-Holovnyi station (1884): rubble stone, white surrounds,
// arched windows below, paired ones above, white pilasters and cross gables over a grey roof (photo: travels.in.ua/ru/object/3770)
export function stationFacade(ctx, b, walls, s, emi, wallH) {
  for (const w of walls) {
    if (w.inner || w.L < 1) continue;
    onWall(ctx, w, () => {
      const L = w.L, z1 = 4.7;
      if (!emi) {
        ctx.fillStyle = shade('#a8977a', lightOf(w)); ctx.fillRect(0, -wallH * K, L, wallH * K);
        if (s >= 3) { const r = rng(b.seed ^ Math.round(w.x1 * 3)); for (let i = 0, n = L * wallH * 1.4; i < n; i++) { ctx.fillStyle = r() < 0.5 ? 'rgba(80,60,40,.16)' : 'rgba(255,240,210,.14)'; ctx.fillRect(r() * L, -r() * wallH * K, 0.25 + r() * 0.35, 0.16); } } // the rubble courses
        ctx.fillStyle = '#6e6055'; ctx.fillRect(0, -0.6 * K, L, 0.6 * K);
        ctx.fillStyle = '#f2efe6'; ctx.fillRect(0, -(z1 + 0.3) * K, L, 0.3 * K); ctx.fillRect(0, -wallH * K, L, 0.45 * K);
        for (let x = 0; x <= L + 0.01; x += L / Math.max(1, Math.round(L / 9))) ctx.fillRect(Math.min(L - 0.6, Math.max(0, x - 0.3)), -wallH * K, 0.6, (wallH - 0.6) * K); // pilasters
      }
      if (s < 2) return;
      const n = Math.max(1, Math.round(L / 2.4)), st = L / n;
      for (let i = 0; i < n; i++) {
        const x = st * (i + 0.5);
        if (Math.abs(((x / (L / Math.max(1, Math.round(L / 9)))) % 1) - 0) < 0.08 || Math.abs(((x / (L / Math.max(1, Math.round(L / 9)))) % 1) - 1) < 0.08) continue; // keep off the pilasters
        const lit = emi && ((b.seed >>> (i % 24)) & 1);
        if (emi && !lit) continue;
        // ground floor: a tall arched window in a white surround
        const ww = 1.25, a0 = 0.9, a1 = 3.9;
        if (!emi) { ctx.fillStyle = '#f2efe6'; ctx.beginPath(); ctx.moveTo(x - ww / 2 - 0.18, -a0 * K); ctx.lineTo(x - ww / 2 - 0.18, -(a1 - ww / 2) * K); ctx.ellipse(x, -(a1 - ww / 2) * K, ww / 2 + 0.18, (ww / 2 + 0.18) * K, 0, Math.PI, 0); ctx.lineTo(x + ww / 2 + 0.18, -a0 * K); ctx.fill(); }
        ctx.fillStyle = emi ? 'rgba(255,205,130,.85)' : '#3a3530'; ctx.beginPath(); ctx.moveTo(x - ww / 2, -a0 * K); ctx.lineTo(x - ww / 2, -(a1 - ww / 2) * K); ctx.ellipse(x, -(a1 - ww / 2) * K, ww / 2, ww / 2 * K, 0, Math.PI, 0); ctx.lineTo(x + ww / 2, -a0 * K); ctx.fill();
        // upper floor: a pair of narrow windows
        if (wallH > 7) for (const dx of [-0.42, 0.42]) { if (!emi) { ctx.fillStyle = '#f2efe6'; ctx.fillRect(x + dx - 0.42, -(wallH - 1.1) * K, 0.84, (wallH - 1.1 - z1 - 0.8) * K); } ctx.fillStyle = emi ? 'rgba(255,205,130,.75)' : '#3a3530'; ctx.fillRect(x + dx - 0.3, -(wallH - 1.25) * K, 0.6, (wallH - 1.25 - z1 - 0.95) * K); }
      }
    });
  }
}
export function stationGables(ctx, b, walls, s, wallH) { // three cross gables rising from the front eave
  const main = walls.filter(w => !w.inner && w.L > 12).sort((p, q) => q.L * q.ny - p.L * p.ny)[0];
  if (!main || s < 1) return;
  onWall(ctx, main, () => {
    for (const f of [0.17, 0.5, 0.83]) {
      const x = main.L * f, hw = 2.2, h = 2.8;
      ctx.fillStyle = shade('#a8977a', lightOf(main)); ctx.beginPath(); ctx.moveTo(x - hw, -wallH * K); ctx.lineTo(x, -(wallH + h) * K); ctx.lineTo(x + hw, -wallH * K); ctx.fill();
      ctx.strokeStyle = '#f2efe6'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(x - hw - 0.15, -(wallH - 0.1) * K); ctx.lineTo(x, -(wallH + h + 0.15) * K); ctx.lineTo(x + hw + 0.15, -(wallH - 0.1) * K); ctx.stroke();
      if (s >= 2) { ctx.fillStyle = '#f2efe6'; ctx.beginPath(); ctx.moveTo(x - 0.5, -(wallH + 0.2) * K); ctx.lineTo(x - 0.5, -(wallH + 1.4) * K); ctx.ellipse(x, -(wallH + 1.4) * K, 0.5, 0.5 * K, 0, Math.PI, 0); ctx.lineTo(x + 0.5, -(wallH + 0.2) * K); ctx.fill(); ctx.fillStyle = '#3a3530'; ctx.fillRect(x - 0.32, -(wallH + 1.4) * K, 0.64, 1.1 * K); }
    }
  });
}

// ---------------------------------------------------------------- places that must look like what they are (poi.json from OSM)
const POI_WORD = { cafe: 'КАВ\u2019ЯРНЯ', rest: 'РЕСТОРАН', fast: 'ФАСТФУД', bake: 'ПЕКАРНЯ', flower: 'КВІТИ', wash: 'АВТОМИЙКА', sto: 'СТО' };
const AWN = { cafe: [['#b8312f', '#f4efe6'], ['#2f6b45', '#f4efe6'], ['#2b4f86', '#f4efe6']], rest: [['#5a1f22', '#5a1f22'], ['#2a3a30', '#2a3a30']], fast: [['#d8312a', '#f2c230']], bake: [['#7a4a2a', '#f2e2c4']], flower: [['#3f8a4a', '#f4efe6']] };
const FRONT_WALL = { cafe: '#efe3cf', rest: '#7a5a48', fast: '#e2ddd5', bake: '#f1e4cc', flower: '#e6eee4', wash: '#e9eef3', sto: '#b7bbbf' };
const fwd = w => w && w.x2 < w.x1 ? { ...w, x1: w.x2, y1: w.y2, x2: w.x1, y2: w.y1, rev: true } : w; // run left to right, so the words read
const mainWall = walls => fwd(walls.filter(w => !w.inner && w.L > 2.5).sort((p, q) => q.L * q.ny - p.L * p.ny)[0]);
function signBoard(ctx, x, z, text, bg, fg, max) {
  ctx.font = '800 1px "Trebuchet MS", "DejaVu Sans", sans-serif'; const w = Math.min(max, ctx.measureText(text).width * 0.85 + 0.8);
  ctx.fillStyle = bg; ctx.fillRect(x - w / 2, -(z + 0.85) * K, w, 0.85 * K);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; textFit(ctx, text, w - 0.5, 0.62, 800); ctx.fillText(text, x, -(z + 0.43) * K);
}
// a glass shopfront with a striped awning, the sign over it, string lights at night: the cafe look, on its own wall stretch
function storefront(ctx, w, t0, t1, c, seed, emi, s, name) {
  const L = t1 - t0, m = (t0 + t1) / 2, [a1, a2] = AWN[c] ? AWN[c][seed % AWN[c].length] : ['#5d6b7a', '#e8edf2'];
  onWall(ctx, w, () => {
    if (emi) { ctx.fillStyle = 'rgba(255,214,150,.9)'; ctx.fillRect(t0 + 0.2, -2.3 * K, L - 0.4, 2.0 * K); if (s >= 3) { ctx.fillStyle = '#ffd88a'; for (let x = t0 + 0.3; x < t1; x += 0.55) ctx.fillRect(x - 0.06, -(2.62 + 0.08 * Math.sin(x * 3)) * K, 0.12, 0.12); } return; }
    ctx.fillStyle = '#2d3c4a'; ctx.fillRect(t0 + 0.2, -2.3 * K, L - 0.4, 2.0 * K); // the glass
    ctx.fillStyle = 'rgba(190,215,235,.35)'; for (let x = t0 + 0.5; x < t1 - 0.4; x += 1.3) { ctx.beginPath(); ctx.moveTo(x, -0.3 * K); ctx.lineTo(x + 0.35, -0.3 * K); ctx.lineTo(x + 0.75, -2.3 * K); ctx.lineTo(x + 0.4, -2.3 * K); ctx.fill(); }
    ctx.fillStyle = '#c9ced4'; for (let x = t0 + 0.2; x <= t1 - 0.19; x += (L - 0.4) / Math.max(1, Math.round((L - 0.4) / 1.4))) ctx.fillRect(x - 0.04, -2.3 * K, 0.08, 2.0 * K);
    ctx.fillStyle = '#8e99a6'; ctx.fillRect(m - 0.5, -2.1 * K, 1.0, 1.8 * K); // the door
    if (c === 'cafe' || c === 'rest' || c === 'bake') { ctx.fillStyle = '#ffe3a8'; for (let x = t0 + 0.7; x < t1 - 0.5; x += 1.6) if (Math.abs(x - m) > 0.8) { ctx.beginPath(); ctx.arc(x, -1.25 * K, 0.18, 0, 7); ctx.fill(); } } // lamps over the tables inside
    // the awning: a slope out from the wall with a scalloped valance
    const d = 0.75; ctx.fillStyle = a1; ctx.beginPath(); ctx.moveTo(t0, -2.75 * K); ctx.lineTo(t1, -2.75 * K); ctx.lineTo(t1, -2.75 * K + d); ctx.lineTo(t0, -2.75 * K + d); ctx.fill();
    if (a2 !== a1) { ctx.fillStyle = a2; for (let x = t0 + 0.35; x < t1; x += 0.7) ctx.fillRect(x, -2.75 * K, 0.35, d); }
    ctx.fillStyle = a1; for (let x = t0; x < t1 - 0.05; x += 0.35) { ctx.beginPath(); ctx.arc(x + 0.175, -2.75 * K + d, 0.175, 0, Math.PI); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(t0, -2.75 * K - 0.08, L, 0.1); // snow on it
    if (c === 'flower' && s >= 3) for (let i = 0; i < 6; i++) { const x = t0 + 0.4 + i * (L - 0.8) / 5; ctx.fillStyle = '#5d4a3a'; ctx.fillRect(x - 0.16, -0.45 * K, 0.32, 0.4 * K); ctx.fillStyle = ['#e0315a', '#f2c230', '#ff8fb0', '#e8e8f0', '#c0392b', '#9b59b6'][i]; ctx.beginPath(); ctx.arc(x, -0.6 * K, 0.22, 0, 7); ctx.fill(); }
  });
}
export function poiBuilding(ctx, b, walls, s, emi, wallH) { // a small building that is all one place
  const c = b.poi.c, col = FRONT_WALL[c] || '#e5e2dc', main = mainWall(walls), hk = wallH * K;
  if (!emi) for (const w of walls) { if (w.inner) continue; ctx.fillStyle = shade(col, lightOf(w)); ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.lineTo(w.x2, w.y2 - hk); ctx.lineTo(w.x1, w.y1 - hk); ctx.closePath(); ctx.fill(); }
  if (!main) return;
  const L = main.L, word = b.poi.n && b.poi.n.length > 1 ? b.poi.n.toUpperCase() : POI_WORD[c];
  if (c === 'wash') { // open bays with the cars inside and the mist of the jets, the blue band round the top
    const n = Math.max(1, Math.min(6, Math.floor((L - 0.6) / 4.2))), bw = 3.3, g = (L - n * bw) / (n + 1);
    onWall(ctx, main, () => {
      for (let i = 0; i < n; i++) {
        const x = g + i * (bw + g);
        ctx.fillStyle = emi ? 'rgba(220,240,255,.85)' : '#2a333d'; ctx.fillRect(x, -3.2 * K, bw, 3.2 * K);
        if (emi) continue;
        ctx.fillStyle = '#3d4a57'; ctx.fillRect(x, -0.5 * K, bw, 0.5 * K); // the wet floor
        if ((b.seed >>> i) & 1) { ctx.fillStyle = ['#b8463d', '#dfe3e8', '#3a5f9e', '#2b2f35'][(b.seed >>> (i + 3)) & 3]; ctx.fillRect(x + 0.35, -1.15 * K, bw - 0.7, 0.6 * K); ctx.fillRect(x + 0.8, -1.55 * K, bw - 1.6, 0.45 * K); ctx.fillStyle = '#111'; ctx.fillRect(x + 0.6, -0.6 * K, 0.5, 0.25); ctx.fillRect(x + bw - 1.1, -0.6 * K, 0.5, 0.25); if (i === 0) { ctx.fillStyle = 'rgba(215,238,255,.3)'; ctx.beginPath(); ctx.ellipse(x + bw / 2, -1.9 * K, bw * 0.3, 0.5, 0, 0, 7); ctx.fill(); } }
      }
      if (emi) { ctx.fillStyle = 'rgba(150,205,255,.95)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const wd = word.length > 14 ? POI_WORD.wash : word; textFit(ctx, wd, L * 0.8, 0.7, 800); ctx.fillText(wd, L / 2, -(wallH - 0.45) * K); }
      if (!emi) { ctx.fillStyle = '#1f6fb5'; ctx.fillRect(0, -wallH * K, L, 0.9 * K); ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; textFit(ctx, word.length > 14 ? POI_WORD.wash : word, L * 0.8, 0.7, 800); ctx.fillText(word.length > 14 ? POI_WORD.wash : word, L / 2, -(wallH - 0.45) * K); }
    });
    return;
  }
  if (c === 'sto') { // roller doors, the sign band, a stack of tyres
    const n = Math.max(1, Math.min(5, Math.floor((L - 0.6) / 4))), dw = 3, g = (L - n * dw) / (n + 1);
    onWall(ctx, main, () => {
      if (!emi && s >= 3) { ctx.fillStyle = 'rgba(80,85,90,.18)'; for (let x = 0.3; x < L; x += 0.6) ctx.fillRect(x, -wallH * K, 0.05, wallH * K); }
      for (let i = 0; i < n; i++) {
        const x = g + i * (dw + g), open = ((b.seed >>> i) & 3) === 0;
        if (emi) { if (open) { ctx.fillStyle = 'rgba(255,225,170,.8)'; ctx.fillRect(x, -3 * K, dw, 3 * K); } continue; }
        ctx.fillStyle = open ? '#2a2f35' : '#d5d8dc'; ctx.fillRect(x, -3 * K, dw, 3 * K);
        if (!open) { ctx.fillStyle = 'rgba(90,95,100,.35)'; for (let z = 0.25; z < 3; z += 0.25) ctx.fillRect(x, -z * K, dw, 0.04); }
      }
      if (!emi) { ctx.fillStyle = '#f2c230'; ctx.fillRect(0, -wallH * K, L, 0.85 * K); ctx.fillStyle = '#1d1f22'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const wd = word.length > 14 ? 'СТО' : word; textFit(ctx, wd, L * 0.8, 0.68, 900); ctx.fillText(wd, L / 2, -(wallH - 0.42) * K);
        if (s >= 3) for (let k = 0; k < 4; k++) { ctx.fillStyle = '#1b1c1e'; ctx.beginPath(); ctx.ellipse(L - 0.7, -(0.15 + k * 0.22) * K, 0.42, 0.14, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#3a3c40'; ctx.beginPath(); ctx.ellipse(L - 0.7, -(0.15 + k * 0.22) * K - 0.03, 0.2, 0.06, 0, 0, 7); ctx.fill(); } }
    });
    return;
  }
  const t0 = Math.min(1, L * 0.08), t1 = L - t0;
  storefront(ctx, main, t0, t1, c, b.seed, emi, s);
  if (emi) onWall(ctx, main, () => { ctx.fillStyle = 'rgba(255,240,200,.95)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; textFit(ctx, word, Math.max(2, L - 0.4) - 0.5, 0.62, 800); ctx.fillText(word, L / 2, -(Math.min(wallH - 1.0, 2.95) + 0.43) * K); });
  if (!emi) onWall(ctx, main, () => { const [a1] = AWN[c] ? AWN[c][b.seed % AWN[c].length] : ['#5d6b7a']; signBoard(ctx, L / 2, Math.min(wallH - 1.0, 2.95), word, c === 'fast' ? '#d8312a' : a1, c === 'fast' ? '#f2c230' : '#ffffff', Math.max(2, L - 0.4)); });
}
export function poiFront(ctx, b, walls, s, emi) { // a cafe on the ground floor of a block: its own stretch of glass and awning under the sign
  const p = b.poi; if (!AWN[p.c] || s < 2) return;
  let best = null, bd = 1e9, bt = 0;
  for (const w of walls) {
    if (w.inner || w.L < 5) continue;
    const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L; let t = (p.x - w.x1) * ux + (p.y - w.y1) * uy; t = Math.max(2.4, Math.min(w.L - 2.4, t));
    const px = w.x1 + ux * t, py = w.y1 + uy * t, d = Math.hypot(px - p.x, py - p.y) - w.ny * 2;
    if (d < bd) { bd = d; best = w; bt = t; }
  }
  if (!best || bd > 14) return;
  best = fwd(best); if (best.rev) bt = best.L - bt;
  storefront(ctx, best, bt - 2.2, bt + 2.2, p.c, b.seed, emi, s);
}

// ---------------------------------------------------------------- ATB: the grey shed with the blue band and the red logo
export function drawAtb(ctx, b, walls, s, emi, wallH) {
  const hk = wallH * K;
  const vis = walls.filter(w => !w.inner && w.L > 3);
  const main = vis.slice().sort((a, c) => c.L * c.ny - a.L * a.ny)[0];
  if (emi) { // the shop is open till 23:00: the glass front and the logo glow
    if (main && main.L > 6) onWall(ctx, main, () => { const gw = Math.min(main.L * 0.5, 14), g0 = (main.L - gw) / 2; ctx.fillStyle = 'rgba(255,240,200,.95)'; ctx.fillRect(g0, -2.5 * K, gw, 2.2 * K); ctx.fillStyle = 'rgba(255,90,80,.9)'; ctx.fillRect(main.L / 2 - 2.4, -(wallH - 0.15) * K, 4.8, 1.6 * K); });
    return;
  }
  plainWalls(ctx, walls, '#dfe2e5', hk);
  for (const w of vis) onWall(ctx, w, () => {
    if (s >= 3) { ctx.fillStyle = 'rgba(120,130,145,.18)'; for (let x = 0.6; x < w.L; x += 1.2) ctx.fillRect(x, -hk, 0.08, hk - 0.3 * K); } // sandwich panel seams
    ctx.fillStyle = '#1f3f93'; ctx.fillRect(0, -(wallH - 0.1) * K, w.L, 1.3 * K); // the blue band right round
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(0, -(wallH + 0.05) * K, w.L, 0.18 * K);
  });
  if (!main) return;
  onWall(ctx, main, () => {
    const L = main.L, gw = Math.min(L * 0.5, 14), g0 = (L - gw) / 2;
    // the glass front with the sliding doors in the middle
    ctx.fillStyle = '#2d4058'; ctx.fillRect(g0, -2.7 * K, gw, 2.4 * K);
    ctx.fillStyle = 'rgba(170,200,230,.35)'; for (let x = g0 + 0.4; x < g0 + gw; x += 1.6) { ctx.beginPath(); ctx.moveTo(x, -0.3 * K); ctx.lineTo(x + 0.7, -0.3 * K); ctx.lineTo(x + 1.3, -2.7 * K); ctx.lineTo(x + 0.6, -2.7 * K); ctx.fill(); }
    ctx.fillStyle = '#c9ced4'; for (let x = g0; x <= g0 + gw + 0.01; x += gw / Math.max(2, Math.round(gw / 1.8))) ctx.fillRect(x - 0.05, -2.7 * K, 0.1, 2.4 * K);
    ctx.fillStyle = '#8e99a6'; ctx.fillRect(L / 2 - 1.1, -2.3 * K, 2.2, 2.0 * K); ctx.fillStyle = '#5d7088'; ctx.fillRect(L / 2 - 0.05, -2.3 * K, 0.1, 2.0 * K);
    ctx.fillStyle = '#e3262d'; ctx.fillRect(g0, -2.95 * K, gw, 0.22 * K); // red canopy strip over the glass
    // the logo box: white АТБ on red, "маркет" below on the band
    const lw = Math.min(6, L * 0.4), lh = 1.9;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(L / 2 - lw / 2 + 0.1, -(wallH + 0.55) * K + 0.1, lw, lh * K);
    ctx.fillStyle = '#e3262d'; ctx.fillRect(L / 2 - lw / 2, -(wallH + 0.55) * K, lw, lh * K);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    textFit(ctx, 'АТБ', lw * 0.86, 1.25, 900); ctx.fillText('АТБ', L / 2, -(wallH + 0.55 - lh / 2) * K);
    if (L > 14) { ctx.fillStyle = '#ffffff'; textFit(ctx, 'маркет', 3.2, 0.7, 700); ctx.fillText('маркет', L / 2 + lw / 2 + 2, -(wallH - 0.6) * K); }
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(L / 2 - lw / 2, -(wallH + 0.6) * K, lw, 0.14 * K);
  });
  // a row of trolleys and the bike rack by the door
  if (s >= 4 && main.L > 8) {
    const ux = (main.x2 - main.x1) / main.L, uy = (main.y2 - main.y1) / main.L, t0 = main.L / 2 + Math.min(main.L * 0.25, 7) + 1;
    for (let i = 0; i < 4; i++) {
      const t = t0 + i * 0.35; if (t > main.L - 0.5) break;
      const x = main.x1 + ux * t + main.nx * 1.4, y = main.y1 + uy * t + main.ny * 1.4;
      ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 0.06; ctx.strokeRect(x - 0.3, y - 0.9 * K, 0.6, 0.5 * K);
      ctx.fillStyle = '#e3262d'; ctx.fillRect(x - 0.3, y - 0.95 * K, 0.6, 0.08);
    }
  }
}

// ---------------------------------------------------------------- the school: porch with a canopy, the plate, the flag
export function schoolExtras(ctx, b, walls, s, wallH) {
  if (s < 2) return;
  const main = walls.filter(w => !w.inner && w.L > 8).sort((a, c) => c.L * c.ny - a.L * a.ny)[0];
  if (!main) return;
  const ux = (main.x2 - main.x1) / main.L, uy = (main.y2 - main.y1) / main.L, t = main.L / 2;
  const kg = b.lv <= 2, cw = kg ? 3 : 5, cd = 1.8;
  const px = main.x1 + ux * t, py = main.y1 + uy * t;
  // porch steps and the canopy on two posts
  prism(ctx, rectPts(px + main.nx * cd / 2, py + main.ny * cd / 2, ux, uy, cw, cd), 0, 0.45, '#b9b4aa', '#eef2f5');
  for (const sgn of [-1, 1]) { const x = px + ux * sgn * (cw / 2 - 0.25) + main.nx * (cd - 0.2), y = py + uy * sgn * (cw / 2 - 0.25) + main.ny * (cd - 0.2); ctx.fillStyle = '#e8e4da'; ctx.fillRect(x - 0.13, y - 3.1 * K, 0.26, 3.1 * K - 0.45 * K); }
  prism(ctx, rectPts(px + main.nx * cd / 2, py + main.ny * cd / 2, ux, uy, cw + 0.6, cd + 0.3), 3.1, 3.4, '#cfd3d8', '#f4f7fa');
  // the plate over the porch
  if (!(b.signs && b.signs.length)) onWall(ctx, main, () => {
    const pw = kg ? 3.4 : 4.6, z = 3.8;
    ctx.fillStyle = kg ? '#e9813a' : '#24569c'; ctx.fillRect(t - pw / 2, -(z + 0.9) * K, pw, 0.9 * K);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    textFit(ctx, kg ? 'ДИТСАДОК' : 'ШКОЛА', pw * 0.9, 0.62, 800); ctx.fillText(kg ? 'ДИТСАДОК' : 'ШКОЛА', t, -(z + 0.45) * K);
  });
  // the flagpole by the porch
  const fx = px + ux * (cw / 2 + 2.2) + main.nx * (cd + 1.5), fy = py + uy * (cw / 2 + 2.2) + main.ny * (cd + 1.5), fh = Math.min(9, wallH + 2);
  ctx.fillStyle = '#cfd5dc'; ctx.fillRect(fx - 0.06, fy - fh * K, 0.12, fh * K);
  b._flag = { x: fx, y: fy, h: fh, ph: (b.seed % 100) / 10 };
  if (false) { const fw = 1.5, fl = 0.5; ctx.fillStyle = '#2a5db0'; ctx.fillRect(fx + 0.06, fy - fh * K, fw, fl * K); ctx.fillStyle = '#f5cd2a'; ctx.fillRect(fx + 0.06, fy - (fh - fl) * K, fw, fl * K); }
}

// ---------------------------------------------------------------- the market hall: a barrel vault over a long box
export function marketVault(ctx, b, s, wallH) {
  const or = orientedRect(b.rings[0]), [[ax, ay], [bx, by], , [dx, dy]] = or.c;
  if (!(or.len > 0 && or.wid > 0)) return;
  const ux = (bx - ax) / or.len, uy = (by - ay) / or.len, vx = (dx - ax) / or.wid, vy = (dy - ay) / or.wid;
  const hv = Math.min(or.wid * 0.32, 7), n = 14;
  const at = (a, phi) => { const c = or.wid / 2 * (1 - Math.cos(phi)); return [ax + ux * a + vx * c, ay + uy * a + vy * c - (wallH + hv * Math.sin(phi)) * K]; };
  const strips = [];
  for (let i = 0; i < n; i++) {
    const p0 = Math.PI * i / n, p1 = Math.PI * (i + 1) / n;
    const nzc = Math.cos((p0 + p1) / 2); // the strip's tilt across the vault: >0 faces the start side
    const ny = -(vy * nzc), light = 0.62 + 0.38 * Math.max(0, Math.sin((p0 + p1) / 2) * 0.7 + (vx * -nzc * -0.5 + ny * 0.6));
    strips.push({ p0, p1, light, y: (at(0, p0)[1] + at(or.len, p1)[1]) / 2 });
  }
  strips.sort((a, c) => a.y - c.y);
  for (const st of strips) {
    const A = at(0, st.p0), B = at(or.len, st.p0), C = at(or.len, st.p1), D = at(0, st.p1);
    const sn = Math.sin((st.p0 + st.p1) / 2); // winter: the gentle crown of the vault holds a blanket of snow, the steep flanks shed it
    ctx.fillStyle = sn > 0.8 ? `rgb(${226 + 26 * st.light | 0},${232 + 21 * st.light | 0},${238 + 16 * st.light | 0})` : `rgb(${200 * st.light + 40 | 0},${210 * st.light + 38 | 0},${222 * st.light + 30 | 0})`;
    ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.lineTo(...D); ctx.closePath(); ctx.fill();
    if (s >= 4 && sn > 0.55 && sn <= 0.8) { // the ragged edge of the snow and the icicle streaks below it
      ctx.fillStyle = 'rgba(244,247,250,.75)';
      for (let a = 0.6; a < or.len - 0.6; a += 1.1) { const q0 = at(a, sn > 0 && st.p0 < Math.PI / 2 ? st.p1 : st.p0), r0 = 0.25 + 0.2 * Math.abs(Math.sin(a * 2.7)); ctx.beginPath(); ctx.ellipse(q0[0], q0[1], r0 * 1.4, r0, 0, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  if (s >= 2) { ctx.strokeStyle = 'rgba(90,105,125,.35)'; ctx.lineWidth = 0.1; for (let a = 3; a < or.len; a += 6) { ctx.beginPath(); for (let i = 0; i <= n; i++) ctx.lineTo(...at(a, Math.PI * i / n)); ctx.stroke(); } } // the ribs
  // the end gables (half discs) that face us
  for (const a of [0, or.len]) {
    const sgn = a === 0 ? -1 : 1, fny = uy * sgn; if (fny <= 0.05) continue;
    ctx.fillStyle = '#d8d2c4'; ctx.beginPath(); for (let i = 0; i <= n; i++) ctx.lineTo(...at(a, Math.PI * i / n)); ctx.closePath(); ctx.fill();
    if (s >= 2) { // the big sign on the gable
      const [gx, gy] = at(a, Math.PI / 2); ctx.save(); ctx.fillStyle = '#b8463d'; const w = Math.min(or.wid * 0.55, 9); ctx.fillRect(gx - w / 2, gy + hv * K * 0.35, w, 1.4 * K);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; textFit(ctx, 'РИНОК', w * 0.9, 1.0, 900); ctx.fillText('РИНОК', gx, gy + hv * K * 0.35 + 0.7 * K); ctx.restore();
    }
  }
}
