// Drawing of the Kryvyi Rih map in a winter pixel style: ground chunks, buildings, trees, props.
// World units are metres; heights are projected obliquely: screen_y = y - z * K.
import { META, hash, rand2, tilesIn, getTile, pointAt } from './data.js';

export const K = 0.8;
export function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
export const pick = (arr, h) => arr[h % arr.length];

// ---------------------------------------------------------------- pixel textures
const PAT = {};
function texture(key, base, dots, extra) {
  const c = mkCanvas(64, 64), g = c.getContext('2d'), r = rng(hash(key));
  g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  for (const [col, n, w = 1, h = 1] of dots) { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(r() * 64 | 0, r() * 64 | 0, w, h); }
  if (extra) extra(g, r);
  return c;
}
function patterns() {
  if (PAT.snow) return PAT;
  PAT.snow = texture('snow', '#e2e9f0', [['#d9e2eb', 70], ['#eef3f7', 40], ['#ccd6e1', 8], ['#f7fafc', 10]]);
  PAT.trod = texture('trod', '#dae2ea', [['#ced7e1', 80], ['#e6ecf2', 40], ['#c3cdd8', 14, 2, 1]]);
  PAT.farm = texture('farm', '#edf2f6', [['#f8fafc', 80], ['#d9e1e9', 40]], (g, r) => {
    for (let y = 2; y < 64; y += 8) { g.fillStyle = '#dbe3eb'; g.fillRect(0, y, 64, 1); g.fillStyle = '#c4b28a'; for (let i = 0; i < 6; i++) g.fillRect(r() * 64 | 0, y - 1, 1, 1); }
  });
  PAT.meadow = texture('meadow', '#e9eff4', [['#f7f9fb', 80], ['#d6dfe7', 30]], (g, r) => {
    for (let i = 0; i < 10; i++) { const x = r() * 62 | 0, y = r() * 62 | 0; g.fillStyle = r() < 0.5 ? '#b9a777' : '#9c8c5f'; g.fillRect(x, y, 1, 2); g.fillRect(x + 1, y - 1, 1, 2); }
  });
  PAT.ind = texture('ind', '#d4cfcb', [['#c6c0bb', 160], ['#b98068', 50], ['#8d8783', 40], ['#e6e3e0', 80], ['#a8613f', 12, 2, 1]]);
  PAT.rail = texture('rail', '#b9b0a7', [['#a1978e', 200], ['#cfc8c1', 120], ['#8b7f74', 40]]);
  PAT.paving = texture('paving', '#d3d7dc', [['#e4e8ec', 90], ['#c5cad0', 60]], g => { g.fillStyle = '#c2c7cd'; for (let i = 0; i < 64; i += 8) { g.fillRect(i, 0, 1, 64); g.fillRect(0, i, 64, 1); } g.fillStyle = '#eef2f5'; for (let i = 0; i < 64; i += 16) g.fillRect(i + 3, i % 32 + 2, 4, 2); });
  PAT.asph = texture('asph', '#b4bac1', [['#a6adb5', 160], ['#c8cdd2', 90], ['#eef2f5', 60, 2, 1]]);
  PAT.allot = texture('allot', '#ebf0f4', [['#f7f9fb', 60]], (g, r) => {
    for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 32) { g.fillStyle = '#d7d0c4'; g.fillRect(x + 2, y + 3, 26, 9); g.fillStyle = '#edf1f5'; for (let k = 0; k < 4; k++) g.fillRect(x + 3, y + 4 + k * 2, 24, 1); g.fillStyle = '#9b8f7f'; g.fillRect(x, y, 32, 1); }
  });
  PAT.cem = texture('cem', '#e7edf2', [['#f5f8fa', 60]], (g, r) => {
    for (let y = 2; y < 64; y += 8) for (let x = 2; x < 64; x += 8) { if (r() < 0.25) continue; g.fillStyle = r() < 0.5 ? '#7c8790' : '#5d6870'; g.fillRect(x + (r() * 3 | 0), y, 2, 3); g.fillStyle = '#ffffff'; g.fillRect(x, y - 1, 2, 1); }
  });
  PAT.woodFar = texture('woodFar', '#dde5ec', [], (g, r) => {
    for (let i = 0; i < 70; i++) { const x = r() * 64 | 0, y = r() * 64 | 0, pine = r() < 0.35; g.fillStyle = pine ? '#3f5a4b' : '#7d6f66'; g.fillRect(x, y, 3, 3); g.fillStyle = pine ? '#56735f' : '#968a80'; g.fillRect(x, y, 2, 1); g.fillStyle = '#f4f7fa'; g.fillRect(x + 1, y, 1, 1); }
  });
  PAT.scrub = texture('scrub', '#e8eef3', [['#f6f9fb', 60]], (g, r) => {
    for (let i = 0; i < 22; i++) { const x = r() * 62 | 0, y = r() * 62 | 0; g.fillStyle = '#8c7c6d'; g.fillRect(x, y, 3, 2); g.fillStyle = '#a89888'; g.fillRect(x + 1, y - 1, 2, 1); g.fillStyle = '#fff'; g.fillRect(x, y - 1, 1, 1); }
  });
  PAT.wet = texture('wet', '#e2eaf0', [['#cfe2ec', 120, 3, 1]], (g, r) => { for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? '#b49b6b' : '#9a845a'; g.fillRect(r() * 64 | 0, r() * 64 | 0, 1, 3); } });
  PAT.sand = texture('sand', '#e4dccd', [['#efe9de', 150], ['#d6ccba', 80]]);
  PAT.tail = texture('tail', '#c9c4ba', [['#d9d5cd', 120], ['#b5ada0', 90]], g => { g.fillStyle = '#bab3a7'; for (let y = 3; y < 64; y += 7) g.fillRect(0, y, 64, 1); });
  PAT.rock = texture('rock', '#a8968a', [['#93806f', 160], ['#bdaea2', 90], ['#f0f3f6', 50]]);
  PAT.ice = texture('ice', '#cde0ea', [['#dcebf2', 120], ['#bcd3df', 50], ['#f2f8fb', 60, 3, 1]], (g, r) => {
    g.strokeStyle = '#a9c4d3'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 4; i++) { let x = r() * 64, y = r() * 64; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 24; y += (r() - 0.5) * 24; g.lineTo(x, y); } }
    g.stroke();
  });
  PAT.water = texture('water', '#3c5a6b', [['#46687a', 140, 3, 1], ['#335061', 90, 2, 1], ['#6f95a8', 20, 2, 1]]);
  PAT.quarry = texture('quarry', '#9b5d42', [['#8a4f37', 170], ['#b06f4f', 120], ['#7a4632', 50], ['#c58a6a', 30]]);
  PAT.pitch = texture('pitch', '#e9eff4', [['#f6f9fb', 90], ['#dbe4ec', 40]]);
  PAT.parking = texture('parking', '#bcc2c9', [['#b0b7bf', 140], ['#e8edf1', 80, 2, 2]], g => { g.fillStyle = '#e7ebee'; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 1, 20); });
  PAT.slush = texture('slush', '#787e86', [['#6d737b', 170], ['#8b9198', 120], ['#a3a9af', 40, 2, 1], ['#5f656c', 40, 3, 1]]);
  PAT.slushLight = texture('slushL', '#878d94', [['#7b8189', 170], ['#9aa0a6', 120], ['#c9ced3', 50, 2, 1]]);
  PAT.track = texture('track', '#d9dfe5', [['#c9d1d9', 150], ['#b7a993', 20], ['#eef2f6', 80]]);
  PAT.roof = texture('roof', '#f3f7fa', [['#e8eef4', 70], ['#fbfcfd', 40], ['#d3dce5', 12, 2, 1], ['#b9c3ce', 6, 3, 1]]);
  PAT.roofInd = texture('roofInd', '#dfe4e8', [['#d0d6dc', 170], ['#eef2f5', 120], ['#a9b0b7', 30, 3, 1], ['#9a8a80', 10, 2, 1]]);
  PAT.sidewalk = texture('sidewalk', '#cfd5db', [['#c1c8cf', 140], ['#e3e8ec', 110], ['#f4f7f9', 40, 2, 1]]);
  return PAT;
}
function usePattern(ctx, key, x0, y0, s) {
  const p = ctx.createPattern(patterns()[key], 'repeat');
  p.setTransform(new DOMMatrix([1 / s, 0, 0, 1 / s, x0, y0]));
  return p;
}

const AREA_STYLE = {
  farm: 'farm', meadow: 'meadow', res: 'trod', com: 'paving', ind: 'ind', rail: 'rail', garages: 'asph', allot: 'allot', cem: 'cem',
  school: 'trod', park: 'snow', grass: 'meadow', scrub: 'scrub', wood: 'snow', wet: 'wet', quarry: 'quarry', rock: 'rock', tail: 'tail',
  sand: 'sand', water: 'ice', parking: 'parking', pitch: 'pitch', play: 'trod', market: 'paving',
};

// ---------------------------------------------------------------- trees
const treeCache = new Map();
export function treeSprite(type, size, s) {
  const key = type + size + ':' + s;
  let t = treeCache.get(key);
  if (t) return t;
  const H = (type === 'pine' ? 9 + size * 2.5 : 7 + size * 2.4), R = type === 'pine' ? 1.6 + size * 0.5 : 2.2 + size * 0.75, Hp = H * K;
  const w = (R * 2 + 1) * s, h = (Hp + R + 1) * s;
  const c = mkCanvas(w, h), g = c.getContext('2d'), r = rng(hash(key));
  g.scale(s, s);
  const cx = R + 0.5, by = Hp + 0.6; // trunk base in sprite coordinates
  const px = 1 / s;
  if (type === 'pine') {
    g.fillStyle = '#5a4535'; g.fillRect(cx - 0.18, by - Hp * 0.3, 0.36, Hp * 0.3);
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const t0 = by - Hp * (0.18 + i * 0.2), rr = R * (1 - i * 0.2), hh = Hp * 0.32;
      g.fillStyle = i % 2 ? '#365143' : '#3d5b4a';
      g.beginPath(); g.moveTo(cx - rr, t0); g.lineTo(cx, t0 - hh); g.lineTo(cx + rr, t0); g.closePath(); g.fill();
      g.fillStyle = '#2b4036'; g.fillRect(cx, t0 - hh * 0.6, rr * 0.7, px * 2);
      g.fillStyle = '#f1f5f8';
      g.beginPath(); g.moveTo(cx - rr * 0.9, t0 - px); g.lineTo(cx - rr * 0.25, t0 - hh * 0.5); g.lineTo(cx + rr * 0.1, t0 - hh * 0.62); g.lineTo(cx - rr * 0.1, t0 - hh * 0.35); g.lineTo(cx - rr * 0.6, t0 - px * 2); g.closePath(); g.fill();
    }
  } else {
    const birch = type === 'birch';
    const trunkH = Hp * 0.5;
    g.fillStyle = birch ? '#e9e6df' : '#5e4b3e'; g.fillRect(cx - 0.2, by - trunkH, 0.4, trunkH);
    if (birch) { g.fillStyle = '#3a3a3a'; for (let y = 0; y < trunkH; y += 0.6) g.fillRect(cx - 0.2 + (r() * 0.3), by - y, 0.15, px); }
    // bare crown: branches + a lacy translucent mass
    const cy = by - Hp * 0.68;
    g.strokeStyle = birch ? '#cfc8bf' : '#5b4a40'; g.lineWidth = 0.18;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.4;
      g.beginPath(); g.moveTo(cx, by - trunkH + 0.2); g.lineTo(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.85); g.stroke();
    }
    g.globalAlpha = 0.55;
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
      g.fillStyle = r() < 0.5 ? (birch ? '#9a8a86' : '#6e5d55') : (birch ? '#b4a59f' : '#85736a');
      g.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, px * 2, px * 2);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#f4f7fa';
    for (let i = 0; i < 26; i++) { const a = -Math.PI * r(), d = (0.4 + r() * 0.6) * R; g.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, px * 2, px); }
  }
  t = { c, ox: cx, oy: by, w: w / s, h: h / s, H, R };
  treeCache.set(key, t);
  return t;
}
export function drawTree(ctx, x, y, type, size, s) {
  const t = treeSprite(type, size, s);
  ctx.drawImage(t.c, x - t.ox, y - t.oy, t.w, t.h);
}
export function treeShadow(ctx, x, y, size) {
  const R = 2 + size * 0.7;
  ctx.beginPath(); ctx.ellipse(x + R * 0.9, y - R * 0.25, R * 1.1, R * 0.45, -0.25, 0, 7); ctx.fill();
}
export function treeType(seed, kind) {
  const r = seed % 100;
  if (kind === 'wood') return r < 40 ? 'pine' : r < 60 ? 'birch' : 'oak';
  return r < 18 ? 'pine' : r < 40 ? 'birch' : 'oak';
}

// ---------------------------------------------------------------- prisms (cars, kiosks, rooftop boxes)
export function prism(ctx, pts, z0, z1, wall, top, outline) {
  // pts: flat array of a convex polygon (any orientation)
  const n = pts.length / 2;
  let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += pts[2 * i] * pts[2 * j + 1] - pts[2 * j] * pts[2 * i + 1]; }
  const cw = area > 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = pts[2 * i], y1 = pts[2 * i + 1], x2 = pts[2 * j], y2 = pts[2 * j + 1];
    let nx = y2 - y1, ny = -(x2 - x1); if (!cw) { nx = -nx; ny = -ny; }
    if (ny <= 0) continue;
    const L = Math.hypot(nx, ny);
    ctx.fillStyle = shade(wall, 0.78 + 0.22 * ((-nx * 0.5 + ny * 0.85) / L));
    ctx.beginPath(); ctx.moveTo(x1, y1 - z0 * K); ctx.lineTo(x2, y2 - z0 * K); ctx.lineTo(x2, y2 - z1 * K); ctx.lineTo(x1, y1 - z1 * K); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = top; ctx.beginPath();
  for (let i = 0; i < n; i++) ctx.lineTo(pts[2 * i], pts[2 * i + 1] - z1 * K);
  ctx.closePath(); ctx.fill();
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = 0.08; ctx.stroke(); }
}
export function rectPts(x, y, dx, dy, len, wid) { // oriented rectangle centred on x,y with heading dx,dy
  const nx = -dy, ny = dx, a = len / 2, b = wid / 2;
  return [x + dx * a + nx * b, y + dy * a + ny * b, x + dx * a - nx * b, y + dy * a - ny * b, x - dx * a - nx * b, y - dy * a - ny * b, x - dx * a + nx * b, y - dy * a + ny * b];
}

// ---------------------------------------------------------------- buildings
const PAL = {
  apt: ['#cdc9bf', '#e4dfd3', '#d8b98c', '#ab6049', '#aab6c1', '#e2cea6', '#e6cf8f', '#d5a9a1'],
  house: ['#eee8da', '#e8d7a4', '#c9d7df', '#b5664c', '#cbd7b2', '#e6c7a8', '#ddd5c9', '#c9b79a'],
  dacha: ['#cbb99a', '#a88a6c', '#c9d7df', '#b9c79e', '#e2d8c2', '#9c7b5c', '#d4c2a4', '#bfae95'],
  ind: ['#8f6c5a', '#9a9a95', '#7f8fa0', '#9a5c47', '#a7a196', '#6f7a83', '#b08a6c', '#8b8f86'],
  com: ['#d9d3c5', '#c9d3d9', '#e5d7bd', '#b8c4b5', '#ded0c9', '#cfc6b4', '#d8d8d8', '#c7b9a6'],
  school: ['#e8d6a8', '#d7a98c', '#e7e0cf', '#c9d6c0'],
  hosp: ['#e8ecef', '#dde6e6', '#efe6d6'],
  garage: ['#9aa0a6', '#8d9399', '#a3a39b'],
  church: ['#f1eee6'],
};
const ROOF_COL = ['#7d8790', '#8e4b3b', '#4e6b52', '#6a5348', '#7b6b5a', '#4f5f72', '#9a5e3c', '#5d5d62'];
const DOORS = ['#6f7d86', '#4f6b52', '#566a86', '#7a5a43', '#8e5a3b', '#9aa3aa', '#6b6f73', '#5f4d46'];
const GLAZE = ['#f1f1ec', '#7a5a43', '#d9d4c7', '#a9b7a2', '#e9e1cf'];

function wallColor(b) {
  const p = PAL[b.kind] || PAL.com;
  return p[b.v % p.length];
}
export function wallHeight(b) { return (b.flags & 1) ? b.lv * 3 + 0.4 : b.h; }

function orientedRect(r) { // minimum-ish rectangle along the longest edge
  let best = 0, ux = 1, uy = 0;
  for (let i = 0, n = r.length / 2; i < n; i++) {
    const j = (i + 1) % n, dx = r[2 * j] - r[2 * i], dy = r[2 * j + 1] - r[2 * i + 1], L = Math.hypot(dx, dy);
    if (L > best) { best = L; ux = dx / L; uy = dy / L; }
  }
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) {
    const a = r[i] * ux + r[i + 1] * uy, c = -r[i] * uy + r[i + 1] * ux;
    a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, c); b1 = Math.max(b1, c);
  }
  if (a1 - a0 < b1 - b0) { [ux, uy] = [-uy, ux]; [a0, a1, b0, b1] = [b0, b1, -a1, -a0]; }
  const P = (a, c) => [a * ux - c * uy, a * uy + c * ux];
  return { c: [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], len: a1 - a0, wid: b1 - b0 };
}

// lit windows: deterministic per window, a fraction depends on the evening hour
export function windowLit(seed, i, f, frac) { return rand2(seed + i * 7919, f * 104729 + 13) < frac; }

// Draw one building into ctx (world transform already set). mode: 'day' | 'emi'(lit windows only)
export function drawBuilding(ctx, b, s, mode = 'day', litFrac = 0.5) {
  const emi = mode === 'emi';
  const wallH = wallHeight(b), hk = wallH * K;
  const col = wallColor(b), detail = s >= 2;
  const outer = b.rings[0];
  const walls = [];
  b.rings.forEach((r, ri) => {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1];
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
      if (L < 0.05) continue;
      let nx = dy / L, ny = -dx / L;
      if (ri > 0) { nx = -nx; ny = -ny; }
      if (ny <= 0.02) continue;
      walls.push({ x1, y1, x2, y2, L, nx, ny, my: (y1 + y2) / 2, inner: ri > 0 });
    }
  });
  walls.sort((a, c) => a.my - c.my);
  if (!emi) {
    for (const w of walls) {
      const light = 0.66 + 0.34 * (-w.nx * 0.55 + w.ny * 0.83);
      ctx.fillStyle = shade(col, light * (w.inner ? 0.9 : 1));
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.lineTo(w.x2, w.y2 - hk); ctx.lineTo(w.x1, w.y1 - hk); ctx.closePath(); ctx.fill();
      if (detail) wallDetails(ctx, b, w, wallH, s, false, litFrac);
      // snow drift along the base
      ctx.fillStyle = '#f4f7fa';
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.lineTo(w.x2, w.y2 - 0.3 * K); ctx.lineTo(w.x1, w.y1 - 0.3 * K); ctx.closePath(); ctx.fill();
      // corner line
      ctx.fillStyle = 'rgba(40,40,60,.35)';
      ctx.fillRect(w.x1 - 0.5 / s, w.y1 - hk, 1 / s, hk);
      ctx.fillStyle = shade(col, 1.12); ctx.beginPath(); ctx.moveTo(w.x1, w.y1 - hk); ctx.lineTo(w.x2, w.y2 - hk); ctx.lineTo(w.x2, w.y2 - hk + 1.2 / s); ctx.lineTo(w.x1, w.y1 - hk + 1.2 / s); ctx.closePath(); ctx.fill();
    }
  } else {
    for (const w of walls) wallDetails(ctx, b, w, wallH, s, true, litFrac);
  }
  if (emi) return;
  // roof
  if ((b.flags & 1) && b.kind !== 'apt') pitchedRoof(ctx, b, outer, wallH, s);
  else flatRoof(ctx, b, hk, s);
}

function wq(ctx, w, t0, t1, z0, z1) { // quad on a wall between distances t0..t1 and heights z0..z1
  const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L;
  const ax = w.x1 + ux * t0, ay = w.y1 + uy * t0, bx = w.x1 + ux * t1, by = w.y1 + uy * t1;
  ctx.moveTo(ax, ay - z0 * K); ctx.lineTo(bx, by - z0 * K); ctx.lineTo(bx, by - z1 * K); ctx.lineTo(ax, ay - z1 * K); ctx.closePath();
}

function wallDetails(ctx, b, w, wallH, s, emi, litFrac) {
  const kind = b.kind, seed = b.seed;
  const fill = (c, f) => { ctx.fillStyle = c; ctx.beginPath(); f(); ctx.fill(); };
  const glass = '#3b4757', glassHi = '#5d7489';
  const lit = i => ['#ffd98e', '#ffe7b0', '#ffc977', '#bfe0ff'][i % 4];
  if (kind === 'garage') {
    if (emi) return;
    const n = Math.max(1, Math.floor(w.L / 3.3)), sp = w.L / n;
    for (let i = 0; i < n; i++) fill(DOORS[(seed + i * 31) % DOORS.length], () => wq(ctx, w, i * sp + 0.35, (i + 1) * sp - 0.35, 0.1, 2.1));
    return;
  }
  if (kind === 'shed' || kind === 'svc' || kind === 'kiosk' || kind === 'roof' || kind === 'ruin' || kind === 'tank') {
    if (emi || w.L < 2.5 || kind === 'roof' || kind === 'tank') return;
    fill('#6b5546', () => wq(ctx, w, w.L / 2 - 0.5, w.L / 2 + 0.5, 0.1, 2.0));
    return;
  }
  if (kind === 'ind') {
    const fh = 4.5, nf = Math.max(1, Math.floor((wallH - 1) / fh));
    if (!emi) { ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let t = 1; t < w.L; t += 1.2) { ctx.beginPath(); wq(ctx, w, t, t + 0.15, 0, wallH); ctx.fill(); } }
    for (let f = 0; f < nf; f++) {
      const z0 = f * fh + 2.2, z1 = z0 + 1.4;
      for (let t = 1.5, i = 0; t + 4 < w.L; t += 6, i++) {
        const on = emi && windowLit(seed, i, f, litFrac * 0.6);
        if (emi && !on) continue;
        fill(emi ? '#ffcf7a' : (i % 3 ? '#4d5a63' : '#5f6d77'), () => wq(ctx, w, t, t + 4.2, z0, z1));
      }
    }
    return;
  }
  const apt = kind === 'apt' || kind === 'hosp' || kind === 'school' || kind === 'com';
  const floorH = 3, nf = Math.max(1, b.lv);
  const bay = kind === 'school' ? 3.6 : kind === 'house' || kind === 'dacha' ? 2.6 : 3.1;
  const nb = Math.max(1, Math.floor((w.L - 0.8) / bay));
  if (w.L < 1.6) return;
  const off = (w.L - nb * bay) / 2;
  const doors = kind === 'apt' && !w.inner && w.L > 18 ? Math.max(1, Math.round(w.L / 16)) : 0;
  const doorAt = new Set();
  for (let d = 0; d < doors; d++) doorAt.add(Math.floor(((d + 0.5) / doors) * nb));
  if (!emi && kind === 'apt' && s >= 4) { // panel seams
    ctx.fillStyle = 'rgba(60,60,70,.10)';
    for (let f = 1; f < nf; f++) { ctx.beginPath(); wq(ctx, w, 0, w.L, f * floorH - 0.05, f * floorH + 0.05); ctx.fill(); }
  }
  const balconies = kind === 'apt' && nf >= 5;
  for (let f = 0; f < nf; f++) {
    for (let i = 0; i < nb; i++) {
      const t = off + i * bay + bay / 2;
      if (f === 0 && doorAt.has(i)) {
        if (!emi) {
          fill('#5b4636', () => wq(ctx, w, t - 0.65, t + 0.65, 0.15, 2.2));
          fill('#9aa1a8', () => wq(ctx, w, t - 1.1, t + 1.1, 2.4, 2.65));
          fill('#f4f7fa', () => wq(ctx, w, t - 1.1, t + 1.1, 2.65, 2.8));
        } else fill('rgba(255,214,140,.9)', () => wq(ctx, w, t - 0.25, t + 0.25, 2.1, 2.35));
        continue;
      }
      const z0 = f * floorH + (f === 0 && kind === 'com' ? 0.3 : 0.95), z1 = f * floorH + 2.35;
      const hw = f === 0 && kind === 'com' ? bay * 0.45 : (kind === 'house' || kind === 'dacha' ? 0.5 : 0.62);
      const on = windowLit(seed, i + (w.inner ? 500 : 0) + Math.round(w.x1), f, litFrac);
      if (emi) {
        if (!on) continue;
        const hh = hash2i(seed, i, f);
        fill(lit(hh), () => wq(ctx, w, t - hw, t + hw, z0, z1));
        if (hh % 7 === 0 && f > 0 && s >= 4) { // a New Year garland along the balcony
          const cols = ['#ff4d4d', '#ffd84a', '#4dd2ff', '#7dff7a'];
          for (let k = 0; k < 5; k++) fill(cols[(k + hh) % 4], () => wq(ctx, w, t - bay * 0.45 + k * bay * 0.22, t - bay * 0.45 + k * bay * 0.22 + 0.22, f * floorH + 1.0 - (k % 2) * 0.15, f * floorH + 1.22 - (k % 2) * 0.15));
        }
        continue;
      }
      const hasBal = balconies && f > 0 && ((i + (seed >>> 3)) % 2 === 0);
      fill(f === 0 && kind === 'com' ? '#93b6c8' : glass, () => wq(ctx, w, t - hw, t + hw, z0, z1));
      if (s >= 4) {
        fill(glassHi, () => wq(ctx, w, t - hw, t - hw + 0.25, z1 - 0.6, z1 - 0.05));
        fill('#f4f7fa', () => wq(ctx, w, t - hw - 0.1, t + hw + 0.1, z0 - 0.15, z0)); // snow on the sill
      }
      if (hasBal) {
        const gh = hash2i(seed, i, f), glazed = gh % 3 === 0;
        fill(glazed ? GLAZE[gh % GLAZE.length] : shade(wallColor(b), 0.86), () => wq(ctx, w, t - bay * 0.46, t + bay * 0.46, f * floorH + 0.1, f * floorH + 1.15));
        if (glazed && s >= 4) { ctx.fillStyle = 'rgba(80,110,140,.55)'; ctx.beginPath(); wq(ctx, w, t - bay * 0.42, t + bay * 0.42, f * floorH + 0.55, f * floorH + 1.05); ctx.fill(); }
        fill('#f4f7fa', () => wq(ctx, w, t - bay * 0.46, t + bay * 0.46, f * floorH + 1.15, f * floorH + 1.28));
      }
    }
  }
}
function hash2i(a, b, c) { let h = Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 1, 2246822519) ^ Math.imul(c + 7, 3266489917); h ^= h >>> 15; return h >>> 0; }

function ringPath(ctx, r, dz) {
  ctx.moveTo(r[0], r[1] - dz);
  for (let i = 2; i < r.length; i += 2) ctx.lineTo(r[i], r[i + 1] - dz);
  ctx.closePath();
}
function flatRoof(ctx, b, hk, s) {
  ctx.beginPath();
  for (const r of b.rings) ringPath(ctx, r, hk);
  const ind = b.kind === 'ind' || b.kind === 'tank';
  if (s >= 2) { const pt = ctx.createPattern(patterns()[ind ? 'roofInd' : 'roof'], 'repeat'); pt.setTransform(new DOMMatrix([1 / s, 0, 0, 1 / s, 0, 0])); ctx.fillStyle = b.kind === 'ruin' ? '#a9a39b' : pt; }
  else ctx.fillStyle = b.kind === 'ruin' ? '#a9a39b' : ind ? '#e3e7ea' : '#f2f6f9';
  ctx.fill('evenodd');
  ctx.save(); ctx.clip('evenodd'); ctx.lineWidth = 1.2; ctx.strokeStyle = ind ? '#c3cad1' : '#cdd6e0'; ctx.stroke(); ctx.restore();
  ctx.lineWidth = Math.max(0.25, 1.2 / s); ctx.strokeStyle = ind ? '#7f8892' : '#8d99a6'; ctx.stroke();
  if (s < 2) return;
  const [x0, y0, x1, y1] = b.bb, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - hk;
  if (ind && s >= 2 && b.kind === 'ind') { // skylights, clipped to the roof
    ctx.save(); ctx.beginPath(); for (const r of b.rings) ringPath(ctx, r, hk); ctx.clip('evenodd');
    const or = orientedRect(b.rings[0]);
    const [[ax, ay], [bx2, by2], , [dx, dy]] = or.c;
    const ux = (bx2 - ax) / or.len, uy = (by2 - ay) / or.len, vx = (dx - ax) / or.wid, vy = (dy - ay) / or.wid;
    ctx.fillStyle = '#b3bfca';
    for (let a = 4; a < or.len - 3; a += 9) {
      ctx.beginPath();
      const p = (aa, bb) => [ax + ux * aa + vx * bb, ay + uy * aa + vy * bb - hk];
      const q = [p(a, 2), p(a + 1.1, 2), p(a + 1.1, or.wid - 2), p(a, or.wid - 2)];
      ctx.moveTo(...q[0]); ctx.lineTo(...q[1]); ctx.lineTo(...q[2]); ctx.lineTo(...q[3]); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  if (b.kind === 'apt' && s >= 2) {
    const r = rng(b.seed);
    // vents, exits, antennas
    ctx.fillStyle = '#cfd6dd';
    for (let i = 0; i < 2 + (b.lv >= 9 ? 2 : 0); i++) {
      const px = x0 + (x1 - x0) * (0.25 + r() * 0.5), py = y0 + (y1 - y0) * (0.3 + r() * 0.4) - hk;
      prism(ctx, [px - 0.9, py - 0.9, px + 0.9, py - 0.9, px + 0.9, py + 0.9, px - 0.9, py + 0.9].map((v, k) => k % 2 ? v + hk : v), b.h + 0, b.h + (b.lv >= 9 ? 2.4 : 1.1), '#c3c0b8', '#f3f6f9');
    }
    if (s >= 4) {
      ctx.strokeStyle = '#3e434a'; ctx.lineWidth = 0.08;
      for (let i = 0; i < 3; i++) {
        const px = x0 + (x1 - x0) * r(), py = y0 + (y1 - y0) * r();
        if (!pointInRing(b.rings[0], px, py)) continue;
        ctx.beginPath(); ctx.moveTo(px, py - hk); ctx.lineTo(px, py - hk - 1.6); ctx.moveTo(px - 0.5, py - hk - 1.3); ctx.lineTo(px + 0.5, py - hk - 1.3); ctx.stroke();
      }
    }
  }
  if (b.kind === 'church') {
    const R = Math.min(x1 - x0, y1 - y0) * 0.22;
    ctx.fillStyle = '#f1eee6'; ctx.fillRect(cx - R * 0.8, cy - R * 1.4, R * 1.6, R * 1.4);
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 2.2, R * 0.1, cx, cy - R * 1.8, R);
    g.addColorStop(0, '#fff4b8'); g.addColorStop(0.5, '#e8b93c'); g.addColorStop(1, '#a8741c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy - R * 1.7, R, R * 1.05, 0, Math.PI, 0); ctx.lineTo(cx, cy - R * 3.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(cx - R, cy - R * 1.75, R * 2, R * 0.12);
    ctx.strokeStyle = '#d9a72c'; ctx.lineWidth = 0.18; ctx.beginPath(); ctx.moveTo(cx, cy - R * 3.1); ctx.lineTo(cx, cy - R * 3.1 - 1.6); ctx.moveTo(cx - 0.5, cy - R * 3.1 - 1.1); ctx.lineTo(cx + 0.5, cy - R * 3.1 - 1.1); ctx.stroke();
  }
}
export function pointInRing(r, x, y) {
  let c = false;
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function pitchedRoof(ctx, b, outer, wallH, s) {
  const or = orientedRect(outer);
  const [c0, c1, c2, c3] = or.c;
  const rh = Math.min(3.2, or.wid * 0.42), z = wallH, zr = wallH + rh;
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const r0 = mid(c0, c3), r1 = mid(c1, c2);
  const P = (p, zz) => [p[0], p[1] - zz * K];
  const roofCol = ROOF_COL[(b.v + (b.seed >>> 5)) % ROOF_COL.length];
  const slopes = [
    { pts: [P(c0, z), P(c1, z), P(r1, zr), P(r0, zr)], ey: (c0[1] + c1[1]) / 2 },
    { pts: [P(c3, z), P(c2, z), P(r1, zr), P(r0, zr)], ey: (c3[1] + c2[1]) / 2 },
  ].sort((a, c) => a.ey - c.ey);
  const gables = [[P(c0, z), P(c3, z), P(r0, zr)], [P(c1, z), P(c2, z), P(r1, zr)]];
  const wall = wallColor(b);
  for (const g of gables) { ctx.fillStyle = shade(wall, 0.9); ctx.beginPath(); ctx.moveTo(...g[0]); ctx.lineTo(...g[1]); ctx.lineTo(...g[2]); ctx.closePath(); ctx.fill(); }
  slopes.forEach((sl, k) => {
    ctx.fillStyle = k === 1 ? '#f3f7fa' : '#dbe4ee';
    ctx.beginPath(); ctx.moveTo(...sl.pts[0]); ctx.lineTo(...sl.pts[1]); ctx.lineTo(...sl.pts[2]); ctx.lineTo(...sl.pts[3]); ctx.closePath(); ctx.fill();
    // eave strip where the roofing shows under the snow
    ctx.strokeStyle = roofCol; ctx.lineWidth = Math.max(0.22, 1.5 / s);
    ctx.beginPath(); ctx.moveTo(...sl.pts[0]); ctx.lineTo(...sl.pts[1]); ctx.stroke();
    if (s >= 4 && k === 1) { // icicles
      ctx.fillStyle = '#dff1fb';
      const [a, c] = sl.pts, n = Math.floor(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.7);
      for (let i = 1; i < n; i++) if (((b.seed >>> (i % 13)) & 3) === 0) { const x = a[0] + (c[0] - a[0]) * i / n, y = a[1] + (c[1] - a[1]) * i / n; ctx.fillRect(x, y, 1 / s, 0.3 + (i % 3) * 0.15); }
    }
  });
  ctx.strokeStyle = shade(roofCol, 0.8); ctx.lineWidth = Math.max(0.15, 1 / s);
  ctx.beginPath(); ctx.moveTo(...P(r0, zr)); ctx.lineTo(...P(r1, zr)); ctx.stroke();
  // chimney
  if (b.kind === 'house' || b.kind === 'dacha') {
    const ch = chimneyOf(b);
    if (ch) prism(ctx, rectPts(ch.x, ch.y, 1, 0, 0.6, 0.6), ch.z - 1.2, ch.z, '#9c5a46', '#efe9e4');
  }
}
export function chimneyOf(b) {
  if (!(b.flags & 1) || (b.kind !== 'house' && b.kind !== 'dacha')) return null;
  if (b._ch !== undefined) return b._ch;
  const or = orientedRect(b.rings[0]), [c0, c1, c2, c3] = or.c;
  const t = 0.3 + ((b.seed >>> 4) % 40) / 100;
  const x = c0[0] + (c1[0] - c0[0]) * t + (c3[0] - c0[0]) * 0.35, y = c0[1] + (c1[1] - c0[1]) * t + (c3[1] - c0[1]) * 0.35;
  const zr = wallHeight(b) + Math.min(3.2, or.wid * 0.42);
  b._ch = { x, y, z: zr * 0.85 + 0.6 };
  return b._ch;
}

// shadow footprint toward the north-east
export function buildingShadow(ctx, b) {
  const h = wallHeight(b) + ((b.flags & 1) ? 1.5 : 0);
  const dx = h * 0.5, dy = -h * 0.12;
  const r = b.rings[0];
  for (let k = 0; k <= 4; k++) {
    const f = k / 4;
    ctx.beginPath(); ringPath(ctx, r, 0);
    ctx.save(); ctx.translate(dx * f, dy * f); ctx.fill(); ctx.restore();
  }
}

// ---------------------------------------------------------------- ground chunk
let hitCtx = null;
export function inPath(path, x, y) {
  if (!hitCtx) hitCtx = mkCanvas(1, 1).getContext('2d');
  return hitCtx.isPointInPath(path, x, y);
}

export function drawGround(ctx, x0, y0, cm, s, opts = {}) {
  // ctx is a 2d context with identity transform on a (cm*s)^2 canvas
  const P = patterns();
  const ts = tilesIn(x0 - 80, y0 - 80, x0 + cm + 80, y0 + cm + 120).map(([i, j]) => getTile(i, j)).filter(Boolean);
  ctx.save();
  ctx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  ctx.imageSmoothingEnabled = false;
  const pat = k => usePattern(ctx, k, x0, y0, s);
  ctx.fillStyle = pat('snow'); ctx.fillRect(x0, y0, cm, cm);
  const vis = a => !(a.bb[0] > x0 + cm || a.bb[2] < x0 || a.bb[1] > y0 + cm || a.bb[3] < y0);
  // areas in z order
  const areas = [];
  for (const t of ts) for (const a of t.areas) if (vis(a)) areas.push(a);
  for (const a of META.big) if (vis(a)) areas.push(a);
  areas.sort((a, b) => META.areas.indexOf(a.cls) - META.areas.indexOf(b.cls) || b.area - a.area);
  for (const a of areas) {
    if (a.cls === 'water') { drawWater(ctx, a, s, pat); continue; }
    if (a.cls === 'quarry') { drawQuarry(ctx, a, s, pat); continue; }
    if (a.cls === 'wood' && s < 4) { ctx.fillStyle = pat('woodFar'); ctx.fill(a.path, 'evenodd'); continue; }
    ctx.fillStyle = pat(AREA_STYLE[a.cls] || 'snow');
    ctx.fill(a.path, 'evenodd');
    if ((a.cls === 'school' || a.cls === 'pitch' || a.cls === 'cem' || a.cls === 'allot') && s >= 2) { // fences
      ctx.strokeStyle = a.cls === 'pitch' ? '#7d8b96' : '#6f6a64'; ctx.lineWidth = Math.max(0.12, 1 / s); ctx.stroke(a.path);
    }
    if (a.cls === 'pitch' && s >= 2 && a.area < 12000) { ctx.strokeStyle = 'rgba(160,180,195,.5)'; ctx.lineWidth = 0.15; ctx.stroke(a.path); }
  }
  // rusty iron-ore dust drifting from plants and pits onto the snow
  ctx.lineJoin = 'round';
  for (const a of areas) if (a.cls === 'ind' || a.cls === 'quarry' || a.cls === 'tail') {
    for (const [w, al] of [[90, 0.05], [45, 0.06], [18, 0.07]]) { ctx.strokeStyle = `rgba(160,78,48,${al})`; ctx.lineWidth = w; ctx.stroke(a.path); }
  }
  // rivers
  for (const t of ts) for (const r of t.rivers) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#c3d3dc'; ctx.lineWidth = r.w + 2; ctx.stroke(r.path);
    ctx.strokeStyle = pat('ice'); ctx.lineWidth = r.w; ctx.stroke(r.path);
  }
  // roads
  const roads = [];
  for (const t of ts) for (const r of t.roads) if (!(r.flags & 2)) roads.push(r);
  const ORDER = ['path', 'foot', 'trk', 'svc', 'res', 'ped', 'ter', 'sec', 'pri'];
  roads.sort((a, b) => ORDER.indexOf(a.cls) - ORDER.indexOf(b.cls));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const paved = r => r.cls !== 'path' && r.cls !== 'foot' && r.cls !== 'trk';
  const big = r => r.cls === 'pri' || r.cls === 'sec' || r.cls === 'ter' || r.cls === 'res';
  // trodden paths and tracks
  for (const r of roads) {
    if (r.cls === 'path' || r.cls === 'foot') { ctx.strokeStyle = r.cls === 'foot' ? pat('sidewalk') : '#d7dfe7'; ctx.lineWidth = r.w; ctx.stroke(r.path); }
    else if (r.cls === 'trk') { ctx.strokeStyle = pat('track'); ctx.lineWidth = r.w; ctx.stroke(r.path); if (s >= 2) { ctx.strokeStyle = '#b8c3cd'; ctx.lineWidth = r.w * 0.55; ctx.setLineDash([]); ctx.stroke(r.path); ctx.strokeStyle = pat('track'); ctx.lineWidth = r.w * 0.3; ctx.stroke(r.path); } }
  }
  // sidewalks, then snow banks, then asphalt
  for (const r of roads) if (big(r)) { ctx.strokeStyle = pat('sidewalk'); ctx.lineWidth = r.w + (r.cls === 'res' ? 4 : 7); ctx.stroke(r.path); }
  for (const r of roads) if (paved(r) && r.cls !== 'ped') { ctx.strokeStyle = '#f6f9fb'; ctx.lineWidth = r.w + 1.6; ctx.stroke(r.path); }
  for (const r of roads) if (paved(r) && r.cls !== 'ped') { ctx.strokeStyle = '#9aa4ae'; ctx.lineWidth = r.w + 0.5; ctx.stroke(r.path); }
  for (const r of roads) if (r.cls === 'ped') { ctx.strokeStyle = pat('paving'); ctx.lineWidth = r.w; ctx.stroke(r.path); }
  for (const r of roads) if (paved(r) && r.cls !== 'ped') {
    ctx.strokeStyle = pat(r.cls === 'svc' || r.cls === 'res' ? 'slushLight' : 'slush'); ctx.lineWidth = r.w; ctx.stroke(r.path);
  }
  if (s >= 2) for (const r of roads) if (r.cls === 'pri' || r.cls === 'sec' || r.cls === 'ter') {
    // wheel tracks: dark wet asphalt between lighter slush
    ctx.strokeStyle = '#686e76'; ctx.lineWidth = r.w * 0.62; ctx.stroke(r.path);
    ctx.strokeStyle = '#8d939a'; ctx.lineWidth = r.w * 0.14; ctx.stroke(r.path);
    if (r.cls !== 'ter') { ctx.setLineDash([3, 4]); ctx.strokeStyle = '#d3d7db'; ctx.lineWidth = 0.16; ctx.stroke(r.path); ctx.setLineDash([]); }
  }
  // bridges: railings
  if (s >= 2) for (const r of roads) if (r.flags & 1) { ctx.strokeStyle = '#59616b'; ctx.lineWidth = r.w + 2.2; ctx.globalCompositeOperation = 'destination-over'; ctx.stroke(r.path); ctx.globalCompositeOperation = 'source-over'; }
  // rails
  for (const t of ts) for (const r of t.rails) {
    if (r.flags & 2) continue;
    if (r.cls === 'rail' || r.cls === 'lrt') { ctx.strokeStyle = pat('rail'); ctx.lineWidth = r.cls === 'rail' ? 3.4 : 3; ctx.stroke(r.path); }
    if (s >= 2) {
      if (r.cls !== 'tram') { ctx.setLineDash([0.25, 0.45]); ctx.strokeStyle = '#6a5444'; ctx.lineWidth = 2.5; ctx.stroke(r.path); ctx.setLineDash([]); }
      ctx.strokeStyle = r.cls === 'tram' ? '#4b5057' : '#5c5f66'; ctx.lineWidth = 1.75; ctx.stroke(r.path);
      ctx.strokeStyle = r.cls === 'tram' ? '#80868d' : '#a39a90'; ctx.lineWidth = 1.35; ctx.stroke(r.path);
    } else { ctx.strokeStyle = r.cls === 'tram' ? '#6d5a5a' : '#6b625a'; ctx.lineWidth = 1.6; ctx.stroke(r.path); }
  }
  // forest trees (baked) at close range
  if (s >= 4) bakeTrees(ctx, areas, x0, y0, cm, s);
  // ground props (benches, swings, ...)
  const pts = [];
  for (const t of ts) for (const p of t.pts) if (p.x > x0 - 6 && p.x < x0 + cm + 6 && p.y > y0 - 6 && p.y < y0 + cm + 12) pts.push(p);
  pts.sort((a, b) => a.y - b.y);
  if (s >= 2) for (const p of pts) groundProp(ctx, p, s);
  // building shadows
  const blds = [];
  for (const t of ts) for (const b of t.blds) if (!(b.bb[0] > x0 + cm + 60 || b.bb[2] < x0 - 40 || b.bb[1] > y0 + cm + 60 || b.bb[3] < y0)) blds.push(b);
  const sh = opts.shadowCanvas;
  if (sh) {
    const g = sh.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sh.width, sh.height);
    g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    g.fillStyle = '#41577a';
    for (const b of blds) buildingShadow(g, b);
    if (s >= 2) for (const p of pts) if (p.kind === 'tree' || p.kind === 'yard_tree') treeShadow(g, p.x, p.y, (p.n & 3));
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.2; ctx.drawImage(sh, 0, 0); ctx.restore();
  }
  // buildings and trees baked in at far range
  if (opts.bakeBuildings) {
    const items = blds.map(b => ({ y: b.bb[3], b }));
    if (s >= 1) for (const p of pts) if (p.kind === 'tree' || p.kind === 'yard_tree') items.push({ y: p.y, p });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.b) drawBuilding(ctx, it.b, s, 'day');
      else drawTree(ctx, it.p.x, it.p.y, treeType(it.p.n, 'street'), it.p.n & 3, Math.max(1, s));
    }
  }
  ctx.restore();
  return { blds, pts };
}

function drawWater(ctx, a, s, pat) {
  const big = a.area > 150000;
  ctx.fillStyle = pat(big ? 'water' : 'ice'); ctx.fill(a.path, 'evenodd');
  ctx.save(); ctx.clip(a.path, 'evenodd');
  if (big) { // ice along the shores
    ctx.strokeStyle = pat('ice'); ctx.lineWidth = 26; ctx.stroke(a.path);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 8; ctx.stroke(a.path);
  } else { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.stroke(a.path); }
  ctx.restore();
  ctx.strokeStyle = '#9fb6c4'; ctx.lineWidth = Math.max(0.3, 1.5 / s); ctx.stroke(a.path);
}
function drawQuarry(ctx, a, s, pat) {
  // stepped benches of red iron ore following the pit outline, snow on every ledge
  ctx.fillStyle = pat('quarry'); ctx.fill(a.path, 'evenodd');
  ctx.save(); ctx.clip(a.path, 'evenodd');
  ctx.lineJoin = 'round';
  const bands = Math.min(14, Math.max(3, Math.round(Math.sqrt(a.area) / 60)));
  const bw = Math.min(28, Math.sqrt(a.area) / (bands * 2.4)), edge = Math.max(0.8, 2 / s);
  for (let k = bands; k >= 1; k--) {
    ctx.strokeStyle = 'rgba(240,244,248,.92)'; ctx.lineWidth = k * bw * 2 + edge; ctx.stroke(a.path);
    ctx.strokeStyle = k % 2 ? '#8c5038' : '#a3654a'; ctx.lineWidth = k * bw * 2; ctx.stroke(a.path);
    ctx.strokeStyle = k % 2 ? 'rgba(120,64,44,.6)' : 'rgba(140,80,58,.6)'; ctx.lineWidth = k * bw * 2 - bw * 0.7; ctx.stroke(a.path);
  }
  ctx.restore();
}

function bakeTrees(ctx, areas, x0, y0, cm, s) {
  const trees = [];
  for (const a of areas) {
    const dens = a.cls === 'wood' ? 4.2 : a.cls === 'park' ? 7.5 : a.cls === 'scrub' ? 9 : a.cls === 'cem' ? 8 : 0;
    if (!dens) continue;
    const gx0 = Math.floor((x0 - 6) / dens), gy0 = Math.floor((y0 - 4) / dens), gx1 = Math.ceil((x0 + cm + 6) / dens), gy1 = Math.ceil((y0 + cm + 16) / dens);
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const h = (Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663)) >>> 0;
      if (a.cls !== 'wood' && (h & 3) === 0) continue;
      const x = (gx + ((h >>> 4) & 255) / 255) * dens, y = (gy + ((h >>> 12) & 255) / 255) * dens;
      if (x < a.bb[0] || x > a.bb[2] || y < a.bb[1] || y > a.bb[3]) continue;
      if (!inPath(a.path, x, y)) continue;
      trees.push({ x, y, t: a.cls === 'scrub' ? 'oak' : treeType(h >>> 20, a.cls === 'wood' ? 'wood' : 'park'), sz: a.cls === 'scrub' ? 0 : (h >>> 8) % 4 });
    }
  }
  trees.sort((a, b) => a.y - b.y);
  ctx.fillStyle = 'rgba(65,87,122,.16)';
  for (const t of trees) treeShadow(ctx, t.x, t.y, t.sz);
  for (const t of trees) drawTree(ctx, t.x, t.y, t.t, t.sz, s);
}

// ---------------------------------------------------------------- small props baked into the ground
export function groundProp(ctx, p, s) {
  const x = p.x, y = p.y, n = p.n;
  switch (p.kind) {
    case 'bench': bench(ctx, x, y, n); break;
    case 'grannies': bench(ctx, x, y, n); break; // the grannies themselves are animated
    case 'swing': {
      ctx.strokeStyle = '#5c6b7a'; ctx.lineWidth = 0.12;
      ctx.beginPath(); ctx.moveTo(x - 1.2, y); ctx.lineTo(x - 1.2, y - 2.2 * K); ctx.lineTo(x + 1.2, y - 2.2 * K); ctx.lineTo(x + 1.2, y); ctx.stroke();
      ctx.strokeStyle = '#3c3c3c'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(x - 0.3, y - 2.2 * K); ctx.lineTo(x - 0.3, y - 0.6 * K); ctx.moveTo(x + 0.3, y - 2.2 * K); ctx.lineTo(x + 0.3, y - 0.6 * K); ctx.stroke();
      ctx.fillStyle = '#d04a3a'; ctx.fillRect(x - 0.4, y - 0.65 * K, 0.8, 0.15); ctx.fillStyle = '#f4f7fa'; ctx.fillRect(x - 0.4, y - 0.7 * K, 0.8, 0.06);
      break;
    }
    case 'slide': {
      ctx.fillStyle = '#e5b33c'; ctx.beginPath(); ctx.moveTo(x - 1.6, y + 0.2); ctx.lineTo(x + 0.4, y - 1.6 * K); ctx.lineTo(x + 0.9, y - 1.6 * K); ctx.lineTo(x - 1.0, y + 0.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f7fa'; ctx.fillRect(x - 1.2, y - 0.05, 0.5, 0.12);
      ctx.strokeStyle = '#4c7bbf'; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.moveTo(x + 0.5, y); ctx.lineTo(x + 0.5, y - 1.6 * K); ctx.moveTo(x + 1, y); ctx.lineTo(x + 1, y - 1.6 * K); ctx.stroke();
      break;
    }
    case 'rack': {
      ctx.strokeStyle = '#6b737b'; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.moveTo(x - 1.5, y); ctx.lineTo(x - 1.5, y - 2 * K); ctx.lineTo(x + 1.5, y - 2 * K); ctx.lineTo(x + 1.5, y); ctx.stroke();
      if (n & 1) { ctx.fillStyle = ['#9b2f2f', '#7a3d6b', '#2f5f8a'][n % 3]; ctx.fillRect(x - 1.1, y - 2 * K, 2.2, 1.2 * K); ctx.fillStyle = '#e2c26a'; ctx.fillRect(x - 0.9, y - 1.8 * K, 1.8, 0.1); ctx.fillRect(x - 0.9, y - 1.3 * K, 1.8, 0.1); }
      break;
    }
    case 'bins': {
      for (let i = 0; i < 2; i++) prism(ctx, rectPts(x - 0.7 + i * 1.4, y, 1, 0, 1.2, 1.0), 0, 1.2, i ? '#3f7a4c' : '#4d8a5a', '#f4f7fa');
      break;
    }
    case 'play': {
      ctx.fillStyle = 'rgba(200,210,220,.6)'; ctx.beginPath(); ctx.ellipse(x, y, 3.5, 2.5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#d04a3a'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.arc(x, y - 1.2 * K, 1.2, Math.PI, 0); ctx.stroke();
      break;
    }
    case 'chimney': break; // drawn as a tall sprite
    case 'tram_stop': case 'bus_stop': {
      prism(ctx, rectPts(x, y, 1, 0, 3, 1.2), 0, 2.4, '#7d8b98', '#f3f7fa'); break;
    }
    default: break;
  }
}
function bench(ctx, x, y, n) {
  ctx.fillStyle = '#6a4b35'; ctx.fillRect(x - 0.9, y - 0.5 * K, 1.8, 0.16); ctx.fillRect(x - 0.9, y - 0.9 * K, 1.8, 0.12);
  ctx.fillStyle = '#f4f7fa'; ctx.fillRect(x - 0.9, y - 0.55 * K, 1.8, 0.07);
  ctx.fillStyle = '#3d3d3d'; ctx.fillRect(x - 0.8, y - 0.45 * K, 0.08, 0.45 * K); ctx.fillRect(x + 0.72, y - 0.45 * K, 0.08, 0.45 * K);
}
