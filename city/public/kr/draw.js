// Drawing of the Kryvyi Rih map in a winter pixel style: ground chunks, buildings, trees, props.
// World units are metres; heights are projected obliquely: screen_y = y - z * K.
import { META, hash, rand2, tilesIn, getTile, pointAt, liftAt, quarryBands } from './data.js';
import { drawLandmark, drawLandmarkOverlay, LM_HEIGHT } from './landmarks.js';
import { bakeCemeteries } from './scenery.js';
import { drawFacade, archHeight, archOf, wallColorOf, ARCH, sectionsOf, entrances } from './facade.js';
import { drawChurch, drawAtb, schoolExtras, marketVault, drawSobor, drawPavilion, mallFacade, stationFacade, stationGables, poiBuilding, poiFront } from './civic.js';
import { drawDealer } from './dealers.js';
import { bumpsOf, junctionAt, stopsOf } from './traffic.js';
import { centreWidth, lanesOf, laneOffset, laneWidth, sidewalk } from './lanes.js';
import { ASSET_V } from './assetv.js';
import { xmasCleared } from './xmas.js';
import { k95Cleared } from './k95.js';
import { drawTankMemorial, libClearing } from './squares.js';
import { yardGround, yardRoads, yardProp, roofSnow, snowGrain, playArea } from './yard.js';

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
  PAT.roof = texture('roof', '#b3bcc6', [['#a7b0bb', 120], ['#bec6cf', 90], ['#98a2ad', 20, 2, 1], ['#e9eef3', 30]]);
  PAT.roofInd = texture('roofInd', '#dfe4e8', [['#d0d6dc', 170], ['#eef2f5', 120], ['#a9b0b7', 30, 3, 1], ['#9a8a80', 10, 2, 1]]);
  PAT.plot = texture('plot', '#e9eff4', [['#f6f9fb', 90], ['#dde5ec', 50], ['#cfd9e3', 10, 2, 1]]);
  PAT.beds = texture('beds', '#e8eef3', [['#f7f9fb', 50]], (g, r) => {
    for (let y = 1; y < 64; y += 4) { g.fillStyle = '#cfc5b8'; g.fillRect(0, y, 64, 1); g.fillStyle = '#f9fbfc'; g.fillRect(0, y + 1, 64, 2); g.fillStyle = '#8f7f6c'; for (let i = 0; i < 5; i++) g.fillRect(r() * 64 | 0, y, 1, 1); }
  });
  PAT.sidewalk = texture('sidewalk', '#cfd5db', [['#c1c8cf', 140], ['#e3e8ec', 110], ['#f4f7f9', 40, 2, 1]]);
  return PAT;
}
// ---------------------------------------------------------------- generated texture library (tools/build_textures.py)
export const TEX = { ready: false, mods: {}, pats: new Map(), fac: {} };
const GEN_GROUND = { snow: 'gr_snow', trod: 'gr_trodden', slush: 'gr_asphalt', slushLight: 'gr_asphalt', sidewalk: 'gr_sidewalk', ice: 'gr_ice', quarry: 'gr_quarry', ind: 'gr_ore', plot: 'gr_snow' };
export async function loadTextures(base) {
  try {
    const img = new Image(); img.src = base + 'tex/atlas.webp?v=' + ASSET_V; // the atlas downloads alongside its index
    const meta = await fetch(base + 'tex/tex.json?v=' + ASSET_V).then(r => r.json()); await img.decode();
    const cut = ([x, y, w, h]) => { const c = mkCanvas(w, h); c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h); return c; };
    for (const [name, d] of Object.entries(meta.fac)) { TEX.fac[name] = { col: d.col }; for (const k of Object.keys(d)) if (k !== 'col') TEX.mods[name + ':' + k] = cut(d[k]); }
    for (const [name, r] of Object.entries(meta.sur)) TEX.mods[name] = cut(r);
    TEX.ppm = meta.ppm; TEX.ready = true;
  } catch (e) { console.warn('textures', e); }
}
// ---------------------------------------------------------------- generated sprites
export const SPR = { ready: false, info: {}, img: null, cache: new Map() };
export async function loadSprites(base) {
  try {
    const img = new Image(); img.src = base + 'spr/atlas.webp?v=' + ASSET_V; // the atlas downloads alongside its index
    SPR.info = await fetch(base + 'spr/spr.json?v=' + ASSET_V).then(r => r.json()); await img.decode();
    // December: the bare deciduous trees keep no coloured leaves. Warm saturated pixels (the dry-leaf dots) on their
    // sprites become grey-brown twigs.
    const c = mkCanvas(img.width, img.height), g = c.getContext('2d', RD); g.drawImage(img, 0, 0); // only ever a source for spriteAt
    for (const nm of ['bare_a', 'bare_b', 'bare_c', 'birch']) {
      const f = SPR.info[nm]; if (!f) continue;
      const [x, y, w, h] = f, d = g.getImageData(x, y, w, h), a = d.data;
      for (let i = 0; i < a.length; i += 4) {
        const r = a[i], gg = a[i + 1], b = a[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
        if (a[i + 3] && mx - mn > 40 && r === mx) { const l = (r + gg + b) / 3 * 0.8; a[i] = l * 1.08; a[i + 1] = l * 0.98; a[i + 2] = l * 0.9; }
      }
      g.putImageData(d, x, y);
    }
    SPR.img = c; SPR.ready = true;
  } catch (e) { console.warn('sprites', e); }
}
const RD = { willReadFrequently: true };
const THIN_SPR = /^(swing|slide|turnik|vybivalka|carousel|goal|hoop|laundry|domino|rocket|dome|tyres|sandbox)/;
// a sprite pre-scaled for s px/m (box-filtered once, then drawn 1:1 without smoothing)
function spriteAt(name, s, wm, flip) {
  const k = name + '|' + s + '|' + wm + (flip ? 'f' : '');
  let c = SPR.cache.get(k);
  if (c) { SPR.cache.delete(k); SPR.cache.set(k, c); return c; }
  const d = SPR.info[name];
  if (!d) return null;
  const [sx, sy, sw, sh, w0] = d, W = wm || w0, px = Math.max(1, Math.round(W * s)), py = Math.max(1, Math.round(px * sh / sw));
  // step down by halves for a clean box filter
  // the filtering runs on CPU-backed canvases (the atlas is one too, see loadSprites): reading pixels back from a
  // GPU canvas stalls a phone's GPU, and a zoom asks for dozens of new sprite sizes at once
  let src = SPR.img, cx = sx, cy = sy, cw = sw, ch = sh;
  while (cw / 2 >= px * 1.2) {
    const t = mkCanvas(Math.ceil(cw / 2), Math.ceil(ch / 2)), g = t.getContext('2d', RD);
    g.imageSmoothingQuality = 'high'; g.drawImage(src, cx, cy, cw, ch, 0, 0, t.width, t.height);
    src = t; cx = 0; cy = 0; cw = t.width; ch = t.height;
  }
  const wk = mkCanvas(px, py), g = wk.getContext('2d', RD);
  g.imageSmoothingQuality = 'high';
  if (px > cw * 1.15) g.imageSmoothingEnabled = false; // blown up close: hard pixel-art blocks, not a smeared bitmap
  if (flip) { g.translate(px, 0); g.scale(-1, 1); }
  g.drawImage(src, cx, cy, cw, ch, 0, 0, px, py);
  // hard alpha: keep the pixel-art edge crisp
  const id = g.getImageData(0, 0, px, py), a = id.data;
  // (line-art play equipment keeps its thin poles and chains: a lower cut, or the box filter fades them to nothing)
  const cut = THIN_SPR.test(name) ? 28 : 110;
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] > cut ? 255 : 0;
  const out = mkCanvas(px, py); out.getContext('2d').putImageData(id, 0, 0); // the sprite that is drawn every frame stays an ordinary canvas
  c = { c: out, w: px / s, h: py / s };
  SPR.cache.set(k, c); SPR.px = (SPR.px || 0) + px * py;
  while (SPR.px > 4e6 && SPR.cache.size > 50) { const [k0, v0] = SPR.cache.entries().next().value; SPR.cache.delete(k0); SPR.px -= v0.c.width * v0.c.height; }
  return c;
}
// draw a sprite with its bottom centre on (x, y); returns false if the sprite is missing
export function drawSpr(ctx, name, x, y, opts = {}) {
  if (!SPR.ready) return false;
  const m = ctx.getTransform(), a = Math.abs(m.a), s = a <= 1.5 ? 1 : a <= 3 ? 2 : a <= 6 ? 4 : a <= 12 ? 8 : a <= 18 ? 16 : 24; // a few scales only: zooming bakes little
  const c = spriteAt(name, s, opts.w && Math.round(opts.w * 4) / 4, opts.flip);
  if (!c) return false;
  let dx = x - c.w / 2, dy = y - c.h + (opts.sink || 0) * c.h;
  if (s >= 4 && !m.b && !m.c && Math.abs(c.c.width - c.w * a) < 1.5) { // drawn 1:1: put it on the device pixel grid, no resampling blur
    dx = (Math.round(dx * m.a + m.e) - m.e) / m.a; dy = (Math.round(dy * m.d + m.f) - m.f) / m.d;
    const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(c.c, dx, dy, c.c.width / m.a, c.c.height / m.d); ctx.imageSmoothingEnabled = sm;
    return true;
  }
  ctx.drawImage(c.c, dx, dy, c.w, c.h);
  return true;
}
export const sprPick = (list, n) => list[(n >>> 0) % list.length];

function texPat(key) {
  let p = TEX.pats.get(key);
  if (!p) { const c = TEX.mods[key]; if (!c) return null; p = mkCanvas(1, 1).getContext('2d').createPattern(c, 'repeat'); TEX.pats.set(key, p); }
  return p;
}
function usePattern(ctx, key, x0, y0, s) {
  const g = TEX.ready && s >= 2 && GEN_GROUND[key];
  if (g && TEX.mods[g]) { const p = ctx.createPattern(TEX.mods[g], 'repeat'); p.setTransform(new DOMMatrix([1 / TEX.ppm, 0, 0, 1 / TEX.ppm, 0, 0])); return p; }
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
const TREE_SPR = { pine: ['spruce_a', 'spruce_b', 'pine'], birch: ['birch'], oak: ['bare_a', 'bare_b', 'bare_c'] };
export function drawTree(ctx, x, y, type, size, s, n = 0, r = 0, opts = {}) {
  if (SPR.ready && s >= 2) {
    const name = sprPick(TREE_SPR[type] || TREE_SPR.oak, n >>> 2), w = SPR.info[name] && (r ? Math.min(16, r * 2.2) : SPR.info[name][4] * (0.7 + size * 0.17)); // real crown size from the satellite
    if (opts.time != null ? drawSway(ctx, name, x, y, windAt(x, y, opts.time) * (type === 'pine' ? 0.6 : 1) + (opts.shake || 0), { w: Math.round(w * 4) / 4, sink: 0.04 }) : drawSpr(ctx, name, x, y, { w: Math.round(w * 4) / 4, sink: 0.04 })) return;
  }
  const t = treeSprite(type, size, s);
  ctx.drawImage(t.c, x - t.ox, y - t.oy, t.w, t.h);
}
// one sun for everything: shadow offset per metre of height (ground plane), azimuth about 215°
export const SUN = { sx: 1.6, sy: -1.32 }; // a low December sun from the south-west (~20° at noon in Kryvyi Rih)
const SUN_L = Math.hypot(SUN.sx, SUN.sy), SUN_UX = SUN.sx / SUN_L, SUN_UY = SUN.sy / SUN_L, SUN_A = Math.atan2(SUN.sy, SUN.sx);
// a tree's shadow on the ground, cast along the same sun as the buildings': a thin trunk line from the foot, then
// the crown's shape. A bare winter tree lets most of the light through: a faint fan of twigs and a few soft dapples;
// a fir throws a darker, slim, ragged spindle. An 8-12 m tree, a short visual length (~1.1 H) so the shadow still
// reads as belonging to its tree.
export function treeShadow(ctx, x, y, size, r = 0, type = 'oak', n = 0) {
  const R = r ? Math.min(6, Math.max(1.4, r * 0.95)) : 1.8 + size * 0.6, H = Math.max(7, Math.min(12, R * 2.8));
  const L = H * 1.05, ux = SUN_UX, uy = SUN_UY, nx = -uy, ny = ux, a0 = ctx.globalAlpha, pine = type === 'pine';
  let sd = (Math.imul((n | 0) + 1, 2654435761) ^ Math.imul(Math.round(x * 7), 40503) ^ Math.round(y * 13)) >>> 0;
  const rnd = () => { sd = (Math.imul(sd ^ (sd >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return sd / 4294967296; };
  const at = (t, o) => [x + ux * L * t + nx * o, y + uy * L * t + ny * o];
  const t0 = pine ? 0.22 : 0.4; // where the crown starts along the shadow
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha = a0 * (pine ? 0.75 : 0.6); ctx.lineWidth = Math.min(0.32, 0.12 + R * 0.03);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(...at(t0 + 0.05, 0)); ctx.stroke();
  if (pine) { // tiers: wide at the foot of the crown, to a point at the top, the edge saw-toothed
    const w = Math.min(R * 0.62, 2.6), N = 6, side = sg => { for (let i = 0; i <= N; i++) { const f = i / N, t = t0 + (1 - t0) * 0.95 * f, tooth = i % 2 ? 0.62 : 1; ctx.lineTo(...at(t, sg * w * (1 - f * 0.92) * tooth * (0.9 + rnd() * 0.2))); } };
    ctx.globalAlpha = a0 * 0.72; ctx.beginPath(); ctx.moveTo(...at(t0, 0)); side(1); for (let i = N; i >= 0; i--) { const f = i / N, t = t0 + (1 - t0) * 0.95 * f, tooth = i % 2 ? 0.62 : 1; ctx.lineTo(...at(t, -w * (1 - f * 0.92) * tooth * (0.9 + rnd() * 0.2))); } ctx.closePath(); ctx.fill();
  } else { // twigs fanning out from the fork, then a few soft dapples of the denser crown
    const cx = t0 + (1 - t0) * 0.5, ax = (1 - t0) * 0.5, bw = R * 0.62, [fx, fy] = at(t0, 0);
    ctx.globalAlpha = a0 * 0.34; ctx.lineWidth = 0.1; ctx.beginPath();
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.2 + (rnd() - 0.5) * 0.3, k = 0.6 + rnd() * 0.4, [ex, ey] = at(cx + Math.cos(a) * ax * k, Math.sin(a) * bw * k); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(...at(t0 + (cx - t0 + Math.cos(a) * ax * k) * 0.5, Math.sin(a) * bw * k * 0.35), ex, ey); }
    ctx.stroke();
    ctx.globalAlpha = a0 * 0.18; ctx.beginPath();
    for (let i = 0; i < 7; i++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.8, [ex, ey] = at(cx + Math.cos(a) * ax * d, Math.sin(a) * bw * d), rr = 0.35 + rnd() * R * 0.16; ctx.moveTo(ex + rr, ey); ctx.ellipse(ex, ey, rr, rr * 0.7, SUN_A, 0, Math.PI * 2); }
    ctx.fill();
  }
  ctx.globalAlpha = a0;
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
const SIGNS = ['#c8463c', '#2f7d4f', '#2b5fa8', '#e0a526', '#8e3f8f', '#d2622b', '#1f8a8a'];
const PATCH = ['#efe3bd', '#f2ead8', '#c9dae6', '#e9c9b4', '#d8e4c8', '#f1d7a0'];

function wallColor(b) {
  if (archOf(b)) return wallColorOf(b);
  const p = PAL[b.kind] || PAL.com;
  return p[b.v % p.length];
}
export function wallHeight(b) {
  if (b._wh !== undefined) return b._wh;
  if (LM_HEIGHT[b.lm]) return (b._wh = LM_HEIGHT[b.lm]);
  const ah = archHeight(b);
  return (b._wh = ah ? ((b.flags & 1) ? ah - ARCH[archOf(b)].par : ah) : (b.flags & 1) ? b.lv * 3 + 0.4 : b.h);
}

export function orientedRect(r) { // minimum-ish rectangle along the longest edge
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

const POI_OWN = new Set(['com', 'svc', 'kiosk', 'roof', 'garage', 'shed', 'ind', 'house']);
// Draw one building into ctx (world transform already set). mode: 'day' | 'emi'(lit windows only)
export function drawBuilding(ctx, b, s, mode = 'day', litFrac = 0.5) {
  if (b.circus && !b._circIn) { b._circIn = 1; try { drawBuilding(ctx, b, s, mode, litFrac); } finally { b._circIn = 0; } drawCircus(ctx, b.circus, mode === 'emi'); return; } // the circus: its drum on the low wing
  if (b.cone && !b._circIn) { b._circIn = 1; try { drawBuilding(ctx, b, s, mode, litFrac); } finally { b._circIn = 0; } if (mode !== 'emi') drawCone(ctx, b.cone, wallHeight(b)); return; } // a round hall's low cone over the flat roof
  const emi = mode === 'emi';
  if (emi) { b._tv = []; b._off = []; b._lit = []; } // _off / _lit: the dark and the lit rooms, for ambient.js (lights going on and off, a tap on a window)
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
  if (b.lm && drawLandmark(ctx, b, walls, s, emi)) return;
  const roof = () => { if (b.flags & 8 || (b.kind === 'church' && !(b.flags & 1))) polyHipRoof(ctx, b, outer, wallH, s); else if (b.flags & 1) pitchedRoof(ctx, b, outer, wallH, s); else flatRoof(ctx, b, hk, s); };
  if (b.look && s >= 1) { // the few buildings drawn from their photos (kr/data.js SPOTS)
    if (b.look === 'sobor') { drawSobor(ctx, b, s, emi); return; }
    if (b.look === 'pavilion') { drawPavilion(ctx, b, s, emi); return; }
    if (b.look === 'station') { stationFacade(ctx, b, walls, s, emi, wallH); if (!emi) { roof(); stationGables(ctx, b, walls, s, wallH); } return; }
    if (b.look === 'mall') { mallFacade(ctx, b, walls, s, emi, wallH); if (!emi) flatRoof(ctx, b, hk, s); return; }
  }
  if (b.poi && s >= 1 && !b.lm && !b.atb && !b.dealer && b.lv <= 2 && POI_OWN.has(b.kind) && (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]) < 1600) { b._poiOwn = 1; const tall = b.poi.c === 'wash' || b.poi.c === 'sto'; if (tall && wallH < 4.6) { b._wh = 4.6; return drawBuilding(ctx, b, s, mode, litFrac); } poiBuilding(ctx, b, walls, s, emi, wallH); if (!emi) roof(); return; } // a car wash, a garage, a cafe on its own
  if (b.kind === 'church' && s >= 1) { drawChurch(ctx, b, walls, s, emi, wallH, roof); return; }
  if (b.dealer && s >= 1) { drawDealer(ctx, b, walls, s, emi, wallH); if (!emi) flatRoof(ctx, b, hk, s); return; }
  if (b.atb && s >= 1) { if (!atbFacade(ctx, b, walls, s, emi, wallH)) drawAtb(ctx, b, walls, s, emi, wallH); if (!emi) flatRoof(ctx, b, hk, s); return; }
  const fst = s >= 1 && !b.lm && b.kind !== 'church' && facadeStyle(b);
  if (fst) { // walls dressed in the generated facade pictures, the real entrances as door sprites on top
    for (const w of walls) texturedWall(ctx, b, w, wallH, s, fst, emi, litFrac);
    if (!emi && s >= 2 && b.kind === 'apt') entranceDoors(ctx, b, walls, s);
  } else if (archOf(b) && s >= 1) drawFacade(ctx, b, walls, s, emi, litFrac, wallH);
  else if (!emi) {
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
    if (b.kind === 'ind' && s >= 1) for (const w of walls) { // sodium floodlights on the workshop walls, the night shift is on
      if (w.inner || w.L < 8) continue;
      const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L, zl = Math.min(wallH - 0.8, 7);
      for (let t = 5; t < w.L - 2; t += 14) {
        const x = w.x1 + ux * t, y = w.y1 + uy * t - zl * K;
        ctx.fillStyle = 'rgba(255,170,80,.22)'; ctx.beginPath(); ctx.moveTo(x - 0.3, y); ctx.lineTo(x + 0.3, y); ctx.lineTo(x + 3, y + (zl - 0.2) * K); ctx.lineTo(x - 3, y + (zl - 0.2) * K); ctx.fill(); // the cone down the wall
        ctx.fillStyle = '#ffd08a'; ctx.fillRect(x - 0.35, y - 0.2, 0.7, 0.35);
      }
      if ((b.seed >>> 4) % 3 === 0 && w.L > 14) { const t = w.L * 0.4, x = w.x1 + ux * t, y = w.y1 + uy * t; ctx.fillStyle = 'rgba(255,150,60,.55)'; ctx.fillRect(x - 2, y - 4.5 * K, 4, 4.5 * K); } // an open shop gate, the hot work inside
    }
  }
  if (b.lm) drawLandmarkOverlay(ctx, b, walls, s, emi);
  if (b.poi && !b._poiOwn && !b.atb && !b.lm) poiFront(ctx, b, walls, s, emi);
  if (emi) return;
  if (b.signs && s >= 4) drawSigns(ctx, b, walls);
  if (b.kind === 'school') schoolExtras(ctx, b, walls, s, wallH);
  if (b.mkt && s >= 1 && !(b.flags & 9)) { marketVault(ctx, b, s, wallH); return; }
  // roof
  if (b.flags & 8) polyHipRoof(ctx, b, outer, wallH, s);
  else if ((b.flags & 1) && (b.kind !== 'apt' || (b.flags & 4))) pitchedRoof(ctx, b, outer, wallH, s);
  else flatRoof(ctx, b, hk, s);
}

// brand colours for the chains people recognise at a glance
const BRANDS = [
  [/(^|[^\p{L}])(атб|atb)([^\p{L}]|$)/iu, '#e3262d', '#ffffff', '#1f3f93'], [/сільпо|сильпо|silpo/i, '#f28c00', '#ffffff'], [/нова пошта|nova poshta/i, '#da291c', '#ffffff'],
  [/приват/i, '#5aa531', '#ffffff'], [/ощад/i, '#00684a', '#ffffff'], [/укрпошт/i, '#ffd100', '#1a1a1a'], [/аврора/i, '#e5007d', '#ffffff'],
  [/eva|єва|ева/i, '#c3007a', '#ffffff'], [/варус|varus/i, '#e30613', '#ffffff'], [/фора|fora/i, '#e2001a', '#ffffff'], [/rozetka|розетка/i, '#00a046', '#ffffff'],
  [/mcdonald|макдон/i, '#da291c', '#ffc72c'], [/копійка|копейка/i, '#e4002b', '#ffffff'], [/watsons/i, '#00a19a', '#ffffff'], [/comfy|комфі/i, '#ff4a00', '#ffffff'],
  [/епіцентр|епицентр/i, '#ffe500', '#d81e05'], [/моя аптека|аптека|apteka/i, '#2b8a4b', '#ffffff'], [/kfc/i, '#a3080c', '#ffffff'], [/мегамаркет/i, '#ed1c24', '#ffffff'],
];
const SIGN_KIND_COL = { shop: ['#2b5fa8', '#ffffff'], food: ['#c8463c', '#ffffff'], cafe: ['#5b3a29', '#ffe2a8'], pharmacy: ['#2b8a4b', '#ffffff'], bank: ['#14506e', '#ffffff'],
  post: ['#ffd100', '#1a1a1a'], beauty: ['#8e3f8f', '#ffffff'], other: ['#3d4a57', '#ffffff'] };
function drawSigns(ctx, b, walls) {
  const used = [];
  for (const sg of b.signs) {
    // the facade wall straight below (south of) the point, else the nearest visible wall
    let best = null, bd = 1e9, bt = 0;
    for (const w of walls) {
      if (w.inner || w.L < 3) continue;
      const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L;
      let t = (sg.x - w.x1) * ux + (sg.y - w.y1) * uy;
      t = Math.max(1.5, Math.min(w.L - 1.5, t));
      const px = w.x1 + ux * t, py = w.y1 + uy * t, d = Math.abs(px - sg.x) * 2 + Math.abs(py - sg.y) - (py >= sg.y ? 3 : 0) + Math.abs(uy) * 14 + (w.L < 8 ? 6 : 0);
      if (d < bd) { bd = d; best = w; bt = t; }
    }
    if (!best) continue;
    const brand = BRANDS.find(r => r[0].test(sg.name));
    const [bg, fg] = brand ? [brand[1], brand[2]] : SIGN_KIND_COL[sg.k] || SIGN_KIND_COL.other;
    const name = sg.name.length > 18 ? sg.name.slice(0, 17) + '…' : sg.name;
    const fs = 1.15;
    ctx.save();
    ctx.font = `700 ${fs}px "Trebuchet MS", "DejaVu Sans", sans-serif`;
    const tw = Math.min(ctx.measureText(name).width, Math.max(2, best.L - 1)), bw = tw + 1.0;
    let t = Math.max(bw / 2 + 0.2, Math.min(best.L - bw / 2 - 0.2, bt));
    // keep two signs on one wall apart
    for (const u of used) if (u.w === best && Math.abs(u.t - t) < (u.bw + bw) / 2) t = u.t + (u.bw + bw) / 2 * (t >= u.t ? 1 : -1);
    if (t - bw / 2 < 0 || t + bw / 2 > best.L) { ctx.restore(); continue; }
    used.push({ w: best, t, bw });
    const ux = (best.x2 - best.x1) / best.L, uy = (best.y2 - best.y1) / best.L;
    const z0 = 2.7, hh = 1.45;
    const fx = ux < 0 ? -ux : ux, fy = ux < 0 ? -uy : uy;
    ctx.transform(fx, fy, 0, 1, best.x1 + ux * t, best.y1 + uy * t - z0 * K);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-bw / 2 + 0.08, -hh * K + 0.08, bw, hh * K);
    ctx.fillStyle = bg; ctx.fillRect(-bw / 2, -hh * K, bw, hh * K);
    if (brand && brand[3]) { ctx.fillStyle = brand[3]; ctx.fillRect(-bw / 2, -0.16, bw, 0.16); }
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(-bw / 2, -hh * K - 0.1, bw, 0.12); // snow on top
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(name, 0, -hh * K / 2 + 0.02, tw);
    ctx.restore();
  }
}

function facadeStyle(b) {
  if (b._fs !== undefined) return b._fs;
  if (!TEX.ready) return null; // don't cache a miss before the atlas has arrived
  const v = b.seed >>> 3, k = b.kind, lv = b.lv;
  let st = null;
  const cx = (b.bb[0] + b.bb[2]) / 2, cy = (b.bb[1] + b.bb[3]) / 2;
  const central = META.center && Math.hypot(cx - META.center[0], cy - META.center[1]) < 2600;
  if (k === 'apt') {
    if (lv >= 12) st = 'tower16';
    else if (lv >= 6) st = ['panel9_white', 'panel9_beige', 'panel9_white', 'modern', 'panel9_beige'][v % 5];
    else if (lv <= 2) st = ['house_brick', 'house_siding'][v % 2];
    else if (central && v % 3 !== 0) st = ['stalinka_yellow', 'stalinka_pink', 'stalinka_yellow'][v % 3];
    else st = ['khrush_panel', 'khrush_silicate', 'khrush_sand', 'khrush_red', 'khrush_panel', 'khrush_silicate'][v % 6];
  } else if (k === 'house') st = lv >= 2 ? 'house_siding' : ['house_white', 'house_brick', 'house_white', 'house_siding'][v % 4];
  else if (k === 'dacha') st = ['house_white', 'house_siding'][v % 2];
  else if (k === 'school') st = lv <= 2 ? 'kindergarten' : 'hospital';
  else if (k === 'hosp') st = 'hospital';
  else if (k === 'com') st = lv >= 3 ? 'office' : 'shops';
  else if (k === 'ind') st = 'industrial';
  else if (k === 'garage') st = 'garages';
  if (st && !TEX.fac[st]) st = null;
  return (b._fs = st);
}
const texMod = (st, k) => TEX.mods[st + ':' + k] || (k === 'f' || k === 'fL' ? TEX.mods[st + ':' + (k === 'f' ? 'g' : 'gL')] : null) || (st === 'shops' ? TEX.mods['office:' + k] : null);
function texFill(ctx, w, mod, key, t0, t1, z0, z1, zTop, ph, vScale) {
  const p = texPat(key); if (!p) return;
  const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L, k = 1 / TEX.ppm;
  p.setTransform(new DOMMatrix([ux * k, uy * k, 0, K * vScale, w.x1 - ux * ph, w.y1 - uy * ph - zTop * K]));
  ctx.fillStyle = p; ctx.beginPath(); wq(ctx, w, t0, t1, z0, z1); ctx.fill();
}
// the glass of a lit facade module: window centres and sill rows, in module pixels
const WINS = new Map();
function windowsOf(key) {
  let r = WINS.get(key); if (r) return r;
  r = []; const c = TEX.mods[key];
  if (c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, col = new Array(W).fill(0), bot = new Array(W).fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 100) { col[x]++; bot[x] = y; }
    for (let x = 0; x < W;) {
      if (col[x] < H * 0.12) { x++; continue; }
      let x1 = x, b = 0; while (x1 < W && col[x1] >= H * 0.12) { b = Math.max(b, bot[x1]); x1++; }
      if (x1 - x > 3) r.push({ c: (x + x1) / 2, b: b + 1, w: x1 - x });
      x = x1;
    }
  }
  WINS.set(key, r); return r;
}
// the glass rectangles of a facade module's light mask, in module pixels: [{ x0, x1, y0, y1 }]
const GLASS = new Map();
function glassOf(key) {
  let r = GLASS.get(key); if (r) return r;
  r = []; const c = TEX.mods[key];
  if (c) {
    const W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, on = (x, y) => d[(y * W + x) * 4 + 3] > 100;
    const col = x => { let y0 = -1, y1 = -1; for (let y = 0; y < H; y++) if (on(x, y)) { if (y0 < 0) y0 = y; y1 = y; } return [y0, y1]; };
    for (let x = 0; x < W;) {
      let [y0, y1] = col(x); if (y0 < 0 || y1 - y0 < H * 0.15) { x++; continue; }
      let x1 = x + 1; for (; x1 < W; x1++) { const [a, b] = col(x1); if (a < 0) break; y0 = Math.min(y0, a); y1 = Math.max(y1, b); }
      const L = r[r.length - 1]; // panes split by a mullion of a few pixels make one window
      if (L && x - L.x1 <= 4 && y0 < L.y1 && y1 + 1 > L.y0) { L.x1 = x1; L.y0 = Math.min(L.y0, y0); L.y1 = Math.max(L.y1, y1 + 1); }
      else if (x1 - x > 2) r.push({ x0: x, x1, y0, y1: y1 + 1 });
      x = x1;
    }
  }
  r = r.filter(g => g.x1 - g.x0 > 5);
  GLASS.set(key, r); return r;
}
// a resident's own window, lit warm with the curtains drawn aside: the real window of the facade picture nearest the
// flat on its floor (the glass from the light mask), so it sits in the wall like every other window. q: the flat's wall
// piece { x, y, floor } on the building's outline. false where the wall has no such picture (the caller draws nothing)
export function drawHomeWindow(ctx, b, q, night = 0) {
  const st = !b.lm && b.kind !== 'church' && facadeStyle(b); if (!st || TEX.mods[st + ':s']) return false;
  const r = b.rings[0], n = r.length / 2; let w = null, t = 0, bd = 0.8;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 0.05 || -(x2 - x1) / L <= 0.02) continue; // walls facing us only
    const ux = (x2 - x1) / L, uy = (y2 - y1) / L, tt = (q.x - x1) * ux + (q.y - y1) * uy, d = Math.abs((q.x - x1) * uy - (q.y - y1) * ux);
    if (tt < 0 || tt > L || d >= bd) continue;
    bd = d; t = tt; w = { x1, y1, x2, y2, L };
  }
  if (!w) return false;
  const f = Math.min(q.floor, Math.max(0, Math.floor(wallHeight(b) / 3 + 0.01) - 1)), key = f > 0 && TEX.mods[st + ':fL'] ? st + ':fL' : st + ':gL';
  const mod = TEX.mods[key]; if (!mod) return false;
  const P = TEX.ppm, W = mod.width, ph = ((b.seed >>> 5) % 97) * 0.37 + w.x1 * 0.13, m = (((t + ph) * P) % W + W) % W;
  let best = null, bdx = 1e9;
  for (const g of glassOf(key)) for (const o of [-W, 0, W]) { const dx = Math.abs((g.x0 + g.x1) / 2 + o - m); if (dx < bdx && t + ((g.x0 + o) - m) / P > 0.2 && t + ((g.x1 + o) - m) / P < w.L - 0.2) { bdx = dx; best = { ...g, o }; } }
  if (!best) return false;
  const t0 = t + (best.x0 + best.o - m) / P, t1 = t + (best.x1 + best.o - m) / P, zt = f * 3 + 3, z1 = zt - best.y0 / P, z0 = zt - best.y1 / P;
  ctx.save();
  texFill(ctx, w, null, key, t0, t1, z0, z1, zt, ph, 1 / P); // the glass, warm
  const ck = tintKey(key, 'curtain', '#b2543e'), cw = Math.min(0.16, (t1 - t0) * 0.16); // the curtains: the same glass tinted, at its two sides (behind any railing)
  if (ck) { texFill(ctx, w, null, ck, t0, t0 + cw, z0, z1, zt, ph, 1 / P); texFill(ctx, w, null, ck, t1 - cw, t1, z0, z1, zt, ph, 1 / P); }
  ctx.restore();
  return true;
}
// a light mask in one flat colour (curtains)
function tintKey(key, tag, col) {
  const k2 = key + ':' + tag; if (TEX.mods[k2]) return k2;
  const src = TEX.mods[key]; if (!src) return null;
  const c = mkCanvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  TEX.mods[k2] = c; return k2;
}
// TVs at night: the glass of some lit rooms turns a flickering blue (the evening news, a film)
function tvKey(key) {
  const k2 = key + ':tv'; if (TEX.mods[k2]) return k2;
  const src = TEX.mods[key]; if (!src) return null;
  const c = mkCanvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#7ea6ff'; g.fillRect(0, 0, c.width, c.height);
  TEX.mods[k2] = c; return k2;
}
// a few dark rooms light up for a while and go dark again in the evening; a tapped window lights up (a dark one) or its
// curtain is drawn across (a lit one). taps: Map of room -> tap time (ambient.js)
// past midnight the town goes to bed: this share of the lit rooms goes dark (app.js sets it from the hour in Kyiv)
let ASLEEP = 0;
export function setWindowsAsleep(f) { ASLEEP = f; }
export function drawWinLife(ctx, b, time, night, taps) {
  if (!b._off || night < 0.3) return;
  const k = 1 / TEX.ppm, on = Math.min(1, (night - 0.3) * 3);
  ctx.save();
  if (ASLEEP > 0) { ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1; ctx.fillStyle = '#000';
    for (const o of b._lit) { if (o.k >= ASLEEP) continue; const tt = taps && taps.get(o); if (tt !== undefined && time - tt < 7) continue; ctx.beginPath(); wq(ctx, o.w, o.t0, o.t1, o.f * 3 + 0.4, o.f * 3 + 2.8); ctx.fill(); } }
  for (const o of b._off) {
    let a = 0;
    if (o.k < 0.22) { const per = 50 + o.k * 600, sx = ((time + o.k * 9973) % per), len = per * (0.35 + o.k); a = Math.min(1, sx / 0.4, Math.max(0, (len - sx) / 0.4)); }
    const tt = taps && taps.get(o); if (tt !== undefined && time - tt < 7) a = Math.max(a, Math.min(1, (time - tt) / 0.25, (7 - (time - tt)) / 0.5));
    if (a <= 0.01 || !TEX.mods[o.key]) continue;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * on;
    texFill(ctx, o.w, null, o.key, o.t0, o.t1, o.f * 3, o.f * 3 + 3, o.f * 3 + 3, o.ph, k);
  }
  if (taps) for (const o of b._lit) { // the curtain: drawn across from both sides, then back
    const tt = taps.get(o); if (tt === undefined || time - tt > 5) continue;
    const e = time - tt, c = Math.min(1, e / 0.7, Math.max(0, (5 - e) / 0.9)), half = (o.t1 - o.t0) / 2 * c, z0 = o.f * 3 + 0.7, z1 = o.f * 3 + 2.6;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.82;
    ctx.fillStyle = (o.k * 1000 | 0) % 2 ? '#3a2a2e' : '#2c3340';
    for (const [p0, p1] of [[o.t0, o.t0 + half], [o.t1 - half, o.t1]]) { ctx.beginPath(); wq(ctx, o.w, p0, p1, z0, z1); ctx.fill(); }
  }
  ctx.restore();
}
export function drawTVs(ctx, b, time, night) {
  if (!b._tv || !b._tv.length || night < 0.3) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  for (const tv of b._tv) {
    const key = tvKey(tv.key); if (!key) continue;
    const sc = Math.floor(time * 0.6 + tv.k), cut = ((sc * 2654435761 + tv.k * 97) >>> 0) % 100 / 100; // a new shot every second or two
    const a = (0.55 + cut * 0.35 + 0.12 * Math.sin(time * 9 + tv.k) * Math.sin(time * 3.1 + tv.k * 2)) * Math.min(1, (night - 0.3) * 3);
    ctx.globalAlpha = Math.max(0, Math.min(0.9, a));
    texFill(ctx, tv.w, null, key, tv.t0, tv.t1, tv.f * 3, tv.f * 3 + 3, tv.f * 3 + 3, tv.ph, 1 / TEX.ppm);
  }
  ctx.restore();
}
const CAT_COL = [['#e08a3c', '#f2b067'], ['#2a2a2e', '#3c3c44'], ['#8d8f96', '#b3b5bb'], ['#6b5a4a', '#9a836d'], ['#f2efe8', '#ffffff']];
export function drawCat(ctx, c, time) {
  ctx.save(); ctx.translate(c.x, c.y - c.z * K); ctx.scale(1.7, 1.7); // drawn at the scale of the people sprites
  const [dk, lt] = CAT_COL[(c.seed >>> 4) % CAT_COL.length], x = 0, y = 0, sw = Math.sin(time * 2.2 + c.seed) * 0.12;
  ctx.fillStyle = dk;
  ctx.beginPath(); ctx.ellipse(x, y - 0.17, 0.15, 0.18, 0, 0, 7); ctx.fill(); // the body
  ctx.strokeStyle = dk; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(x + 0.12, y - 0.03); ctx.quadraticCurveTo(x + 0.32, y - 0.02, x + 0.3 + sw, y - 0.22); ctx.stroke(); // the tail
  const look = Math.sin(time * 0.37 + c.seed) > 0.6 ? 0.05 : 0, hy = y - 0.38;
  ctx.fillStyle = lt; ctx.beginPath(); ctx.arc(x + look, hy, 0.11, 0, 7); ctx.fill(); // the head
  ctx.beginPath(); ctx.moveTo(x + look - 0.1, hy - 0.04); ctx.lineTo(x + look - 0.07, hy - 0.17); ctx.lineTo(x + look - 0.01, hy - 0.08); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + look + 0.1, hy - 0.04); ctx.lineTo(x + look + 0.07, hy - 0.17); ctx.lineTo(x + look + 0.01, hy - 0.08); ctx.fill();
  if ((time + c.seed % 7) % 6 > 0.15) { ctx.fillStyle = '#3d6b2a'; ctx.fillRect(x + look - 0.06, hy - 0.02, 0.03, 0.025); ctx.fillRect(x + look + 0.03, hy - 0.02, 0.03, 0.025); } // eyes, blinking now and then
  ctx.restore();
}
// the school flag: blue over yellow, waving
export function drawFlag(ctx, fl, time) {
  const N = 10, fw = 1.6, fl0 = 0.55, x0 = fl.x + 0.06, top = fl.y - fl.h * K;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N, w0 = Math.sin(time * 4.2 - u0 * 5 + fl.ph) * 0.16 * u0, w1 = Math.sin(time * 4.2 - u1 * 5 + fl.ph) * 0.16 * u1;
    const sh = 0.82 + 0.18 * Math.cos(time * 4.2 - (u0 + u1) * 2.5 + fl.ph), droop = u0 * 0.06;
    for (const [col, z0] of [['#2a5db0', 0], ['#f5cd2a', fl0]]) {
      const c = col === '#2a5db0' ? [42, 93, 176] : [245, 205, 42];
      ctx.fillStyle = `rgb(${c[0] * sh | 0},${c[1] * sh | 0},${c[2] * sh | 0})`;
      ctx.beginPath();
      ctx.moveTo(x0 + u0 * fw, top + (z0 + droop) * K + w0); ctx.lineTo(x0 + u1 * fw, top + (z0 + droop + 0.006 * N) * K + w1);
      ctx.lineTo(x0 + u1 * fw, top + (z0 + fl0 + droop + 0.006 * N) * K + w1); ctx.lineTo(x0 + u0 * fw, top + (z0 + fl0 + droop) * K + w0); ctx.closePath(); ctx.fill();
    }
  }
}
// a sprite that sways about its foot: trees in the wind, the washing on the line
export function drawSway(ctx, name, x, y, sh, opts) {
  ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, sh, 1, 0, 0);
  const ok = drawSpr(ctx, name, 0, 0, opts); ctx.restore(); return ok;
}
let windK = 1; export const setWind = k => { windK = k; };
export const windAt = (x, y, time) => windK * (0.035 * Math.sin(time * 1.1 + x * 0.05 + y * 0.03) + 0.02 * Math.sin(time * 2.3 + x * 0.11) + 0.03 * Math.max(0, Math.sin(time * 0.21 + x * 0.004)) ** 3); // a breeze with gusts rolling across the city

// a wall dressed in a generated facade: ground floor, repeated floors, cornice; at night only the lit windows
function texturedWall(ctx, b, w, wallH, s, st, emi, litFrac) {
  const light = 0.66 + 0.34 * (-w.nx * 0.55 + w.ny * 0.83);
  const ph = ((b.seed >>> 5) % 97) * 0.37 + w.x1 * 0.13, k = 1 / TEX.ppm;
  const stretch = TEX.mods[st + ':s'], nf = Math.max(1, Math.min(b.lv, Math.floor(wallH / 3 + 0.01)));
  const shops = st.startsWith('khrush') && !w.inner && w.L > 14 && b.seed % 3 === 0;
  const blank = !stretch && w.L < (b.kind === 'apt' ? 6.5 : 2.2);
  if (emi) {
    if (blank) return;
    const seg = 3.1;
    for (let f = 0; f < (stretch ? 1 : nf); f++) {
      const key = stretch ? st + ':sL' : (f === 0 ? (shops ? 'shops:gL' : st + ':gL') : st + ':fL');
      if (!TEX.mods[key]) continue;
      for (let t = 0, i = 0; t < w.L; t += seg, i++) {
        if (!(f === 0 && shops) && !windowLit(b.seed, i + Math.round(w.x1), f, litFrac)) { if (b._off && !stretch && !w.inner) b._off.push({ w, key, t0: t, t1: Math.min(w.L, t + seg), f, ph, k: rand2(b.seed + i * 13, f * 3 + 1) }); continue; }
        if (b._lit && !stretch && !w.inner) b._lit.push({ w, key, t0: t, t1: Math.min(w.L, t + seg), f, ph, k: rand2(b.seed + i * 17, f * 5 + 2) });
        if (!stretch && f > 0 && b._tv && rand2(b.seed + i * 31 + Math.round(w.x1), f * 7 + 5) < 0.3) b._tv.push({ w, key, t0: t, t1: Math.min(w.L, t + seg), f, ph, k: rand2(b.seed + i, f) * 100 }); // a TV is on in this room
        if (stretch) texFill(ctx, w, null, key, t, Math.min(w.L, t + seg), 0, wallH, wallH, ph, wallH / TEX.mods[key].height);
        else texFill(ctx, w, null, key, t, Math.min(w.L, t + seg), f * 3, f * 3 + 3, f * 3 + 3, ph, k);
      }
    }
    return;
  }
  const col = TEX.fac[st].col;
  if (b._cat === undefined && !blank && !stretch && !w.inner && nf >= 2 && w.ny > 0.25 && b.kind === 'apt' && w.L > 8) { // the cat on a windowsill
    b._cat = null;
    const wins = windowsOf(st + ':fL');
    if (wins.length && (b.seed >>> 3) % 2 === 0) {
      const mod = TEX.mods[st + ':fL'], W = mod.width * k, win = wins[(b.seed >>> 7) % wins.length], f = 1 + (b.seed >>> 11) % Math.min(3, nf - 1);
      let t = -ph + win.c * k; t -= Math.floor(t / W) * W; t += W * ((b.seed >>> 13) % Math.max(1, Math.floor((w.L - t - 1) / W)));
      if (t > 1 && t < w.L - 1) { const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L; b._cat = { x: w.x1 + ux * t + w.nx * 0.06, y: w.y1 + uy * t + w.ny * 0.06, z: f * 3 + 3 - win.b * k, seed: b.seed, wide: win.w * k }; }
    }
  }
  if (blank) {
    ctx.fillStyle = shade(col, light * 0.97); ctx.beginPath(); wq(ctx, w, 0, w.L, 0, wallH); ctx.fill();
    if (s >= 4 && b.kind === 'apt') { ctx.fillStyle = 'rgba(40,40,60,.12)'; for (let f = 1; f < nf; f++) { ctx.beginPath(); wq(ctx, w, 0, w.L, f * 3 - 0.04, f * 3 + 0.04); ctx.fill(); } }
  } else if (stretch) {
    texFill(ctx, w, null, st + ':s', 0, w.L, 0, wallH, wallH, ph, wallH / stretch.height);
  } else {
    texFill(ctx, w, null, shops ? 'shops:g' : st + ':g', 0, w.L, 0, Math.min(3, wallH), 3, ph, k);
    if (nf > 1) texFill(ctx, w, null, TEX.mods[st + ':f'] ? st + ':f' : st + ':g', 0, w.L, 3, nf * 3, nf * 3, ph, k);
    if (wallH > nf * 3 + 0.05) {
      if (TEX.mods[st + ':t']) texFill(ctx, w, null, st + ':t', 0, w.L, nf * 3, wallH, wallH, ph, (wallH - nf * 3) / TEX.mods[st + ':t'].height);
      else { ctx.fillStyle = shade(col, 0.95); ctx.beginPath(); wq(ctx, w, 0, w.L, nf * 3, wallH); ctx.fill(); }
    }
  }
  if (light < 0.985) { ctx.fillStyle = `rgba(30,40,62,${((1 - light) * 0.85).toFixed(3)})`; ctx.beginPath(); wq(ctx, w, 0, w.L, 0, wallH); ctx.fill(); }
  if (w.inner) { ctx.fillStyle = 'rgba(30,40,62,.12)'; ctx.beginPath(); wq(ctx, w, 0, w.L, 0, wallH); ctx.fill(); }
  // snow drift along the base, corner line, cornice edge
  ctx.fillStyle = '#f4f7fa'; ctx.beginPath(); wq(ctx, w, 0, w.L, 0, 0.3); ctx.fill();
  ctx.fillStyle = 'rgba(40,40,60,.35)'; ctx.fillRect(w.x1 - 0.5 / s, w.y1 - wallH * K, 1 / s, wallH * K);
}

// a sprite painted flat onto a wall, its bottom centre at distance t along the wall and height z
function sprOnWall(ctx, name, w, t, z, wm, flip) {
  if (!SPR.ready || !SPR.info[name]) return false;
  const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L, fx = ux < 0 ? -ux : ux, fy = ux < 0 ? -uy : uy;
  ctx.save(); ctx.transform(fx, fy, 0, 1, w.x1 + ux * t, w.y1 + uy * t - z * K);
  const ok = drawSpr(ctx, name, 0, 0, { w: wm, flip }); ctx.restore(); return ok;
}
// the entrances (pidyezd) of a block: a generated door with its canopy at each real staircase
function entranceDoors(ctx, b, walls, s) {
  const door = ['door_grey', 'door_green', 'door_grey', 'door_white'][(b.seed >>> 9) % 4];
  b._doors = [];
  for (const w of walls) {
    if (w.inner || w.L < 6 || Math.abs((w.x2 - w.x1) / w.L) < 0.35) continue;
    const en = entrances(b, w);
    for (const t of en.ts) {
      const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L;
      ctx.fillStyle = '#b9b4aa'; ctx.beginPath(); // the step in front of the door
      ctx.moveTo(w.x1 + ux * (t - 1.2), w.y1 + uy * (t - 1.2)); ctx.lineTo(w.x1 + ux * (t + 1.2), w.y1 + uy * (t + 1.2));
      ctx.lineTo(w.x1 + ux * (t + 1.2) + w.nx * 0.9, w.y1 + uy * (t + 1.2) + w.ny * 0.9); ctx.lineTo(w.x1 + ux * (t - 1.2) + w.nx * 0.9, w.y1 + uy * (t - 1.2) + w.ny * 0.9); ctx.closePath(); ctx.fill();
      sprOnWall(ctx, door, w, t, 0, 2.2);
      b._doors.push({ x: w.x1 + ux * t + w.nx * 0.5, y: w.y1 + uy * t + w.ny * 0.5, nx: w.nx, ny: w.ny }); // residents come out here
    }
  }
}
// ATB: the generated shopfront picture across the main wall (dark graphite or the older blue-and-yellow), the logo on top
function atbFacade(ctx, b, walls, s, emi, wallH) {
  const st = (b.seed >>> 6) % 3 === 0 ? 'atb_blue' : 'atb_dark', img = TEX.mods[st + ':w'];
  if (!img) return false;
  const vis = walls.filter(w => !w.inner && w.L > 3), main = vis.slice().sort((a, c) => c.L * c.ny - a.L * a.ny)[0];
  const col = TEX.fac[st].col, hk = wallH * K;
  for (const w of walls) {
    const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L, light = 0.66 + 0.34 * (-w.nx * 0.55 + w.ny * 0.83);
    if (w === main) {
      const pw = Math.min(w.L, wallH * img.width / img.height), t0 = (w.L - pw) / 2;
      const src = emi ? TEX.mods[st + ':wL'] : img;
      // the shopfront in the middle, the plain cladding of its sides repeated out to the corners
      const side = (a, c) => { if (c - a < 0.05) return; ctx.save(); ctx.transform(ux, uy, 0, 1, w.x1 + ux * a, w.y1 + uy * a - hk); ctx.drawImage(src, 0, 0, img.width * 0.1, img.height, 0, 0, c - a, hk); ctx.restore(); };
      if (!emi || st === 'atb_blue') { side(0, t0); side(t0 + pw, w.L); }
      ctx.save(); ctx.transform(ux, uy, 0, 1, w.x1 + ux * t0, w.y1 + uy * t0 - hk); ctx.drawImage(src, 0, 0, pw, hk); ctx.restore();
      continue;
    }
    if (emi) continue;
    ctx.fillStyle = shade(col, light * 0.95); ctx.beginPath(); wq(ctx, w, 0, w.L, 0, wallH); ctx.fill();
    if (st === 'atb_blue') { ctx.fillStyle = shade('#2f6fb3', light); ctx.beginPath(); wq(ctx, w, 0, w.L, wallH * 0.62, wallH); ctx.fill(); }
    else if (s >= 3) { ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 1.2; x < w.L; x += 1.2) { ctx.beginPath(); wq(ctx, w, x, x + 0.06, 0, wallH); ctx.fill(); } }
  }
  if (!main) return true;
  // the logo: red slanted АТБ on a white box (new shops) / red with a white outline on the blue band (old ones)
  const ux = (main.x2 - main.x1) / main.L, uy = (main.y2 - main.y1) / main.L, fx = ux < 0 ? -ux : ux, fy = ux < 0 ? -uy : uy;
  ctx.save(); ctx.transform(fx, fy, 0, 1, main.x1 + ux * main.L / 2, main.y1 + uy * main.L / 2 - (st === 'atb_dark' ? wallH * 0.7 : wallH * 0.8) * K);
  const lw = Math.min(5.5, main.L * 0.35), lh = 1.5;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `italic 900 ${lh * 0.95}px "Arial Black", "DejaVu Sans", sans-serif`;
  if (emi) { ctx.fillStyle = 'rgba(255,90,80,.95)'; ctx.fillText('АТБ', 0, 0, lw * 0.85); ctx.restore(); return true; }
  if (st === 'atb_dark') { ctx.fillStyle = '#f6f6f4'; ctx.fillRect(-lw / 2, -lh / 2, lw, lh); ctx.fillStyle = '#e3262d'; ctx.fillText('АТБ', 0, 0.05, lw * 0.85); if (main.L > 14) { ctx.font = `700 ${lh * 0.55}px "DejaVu Sans", sans-serif`; ctx.fillStyle = '#ffffff'; ctx.fillText('маркет', lw / 2 + 2, 0.05, 3.2); } }
  else { ctx.lineWidth = 0.3; ctx.strokeStyle = '#ffffff'; ctx.lineJoin = 'round'; ctx.strokeText('АТБ', 0, 0.05, lw); ctx.fillStyle = '#e3262d'; ctx.fillText('АТБ', 0, 0.05, lw); }
  ctx.restore();
  if (s >= 4 && main.L > 8) { // the trolleys by the door
    const t = main.L / 2 + Math.min(main.L * 0.3, 8);
    if (t < main.L - 1) drawSpr(ctx, 'trolleys', main.x1 + ux * t + main.nx * 1.5, main.y1 + uy * t + main.ny * 1.5, { w: 1.8 });
  }
  return true;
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
  const floorH = 3, nf = Math.max(1, Math.min(b.lv, Math.floor((wallH - 0.5) / floorH))); // never windows above the eaves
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
  const shops = kind === 'apt' && !w.inner && w.L > 14 && seed % 3 === 0; // shops on the ground floor of a block
  for (let f = 0; f < nf; f++) {
    for (let i = 0; i < nb; i++) {
      const t = off + i * bay + bay / 2;
      const hh = hash2i(seed, i + (w.inner ? 500 : 0) + Math.round(w.x1), f);
      if (f === 0 && shops && !doorAt.has(i)) {
        const sc = SIGNS[(hh >>> 3) % SIGNS.length];
        if (!emi) {
          fill('#59636d', () => wq(ctx, w, t - bay * 0.47, t + bay * 0.47, 0.25, 2.35));
          fill('#8fb0c2', () => wq(ctx, w, t - bay * 0.42, t + bay * 0.42, 0.35, 2.2));
          if (s >= 4) { fill('#c3d7e2', () => wq(ctx, w, t - bay * 0.42, t - bay * 0.3, 1.0, 2.2)); fill('#59636d', () => wq(ctx, w, t - 0.04, t + 0.04, 0.35, 2.2)); }
          fill(sc, () => wq(ctx, w, t - bay * 0.5, t + bay * 0.5, 2.4, 2.95));
          if (s >= 4) fill('rgba(255,255,255,.8)', () => wq(ctx, w, t - bay * 0.3, t + bay * 0.3, 2.58, 2.76));
          fill('#f4f7fa', () => wq(ctx, w, t - bay * 0.5, t + bay * 0.5, 2.95, 3.05));
        } else {
          fill('#ffe9b8', () => wq(ctx, w, t - bay * 0.42, t + bay * 0.42, 0.35, 2.2));
          fill(sc, () => wq(ctx, w, t - bay * 0.5, t + bay * 0.5, 2.4, 2.95));
        }
        continue;
      }
      if (!emi && kind === 'apt' && f > 0 && s >= 2 && hh % 9 === 0) // an insulated flat painted its own colour
        fill(PATCH[(hh >>> 4) % PATCH.length], () => wq(ctx, w, t - bay * 0.5 + 0.05, t + bay * 0.5 - 0.05, f * floorH + 0.1, f * floorH + 2.95));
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
      if (s >= 4 && kind === 'apt') {
        if (hh % 7 === 3) { fill('#e9ecee', () => wq(ctx, w, t + hw + 0.15, t + hw + 0.85, z0 + 0.1, z0 + 0.6)); fill('#a9b0b6', () => wq(ctx, w, t + hw + 0.25, t + hw + 0.75, z0 + 0.25, z0 + 0.3)); } // air conditioner
        if (hh % 11 === 5 && !hasBal) { // satellite dish
          const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L, tt = t - hw - 0.45, zz = z1 - 0.3;
          ctx.fillStyle = '#d9dde0'; ctx.beginPath(); ctx.ellipse(w.x1 + ux * tt, w.y1 + uy * tt - zz * K, 0.36, 0.42, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#9aa2a8'; ctx.beginPath(); ctx.ellipse(w.x1 + ux * tt + 0.06, w.y1 + uy * tt - zz * K, 0.18, 0.22, 0, 0, 7); ctx.fill();
        }
      }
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
  ctx.fillStyle = b.kind === 'ruin' ? '#a9a39b' : ind ? '#dde2e7' : '#f2f5f8'; // roofs a step brighter than the snow on the ground: the blocks read at a glance
  ctx.fill('evenodd');
  ctx.save(); ctx.clip('evenodd');
  if (b.kind !== 'ruin' && s >= 2) { // the parapet shades the snow along its inner side; wind combs the snow into streaks
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(110,130,155,.22)'; ctx.stroke();
    if (s >= 4) {
      const [x0, y0, x1, y1] = b.bb, r = rng(b.seed ^ 0x5bd1e995);
      ctx.strokeStyle = 'rgba(150,165,185,.18)'; ctx.lineWidth = 0.12; ctx.beginPath();
      for (let i = 0, n = Math.min(60, (x1 - x0) * (y1 - y0) / 30); i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0) - hk, l = 1 + r() * 4; ctx.moveTo(x, y); ctx.lineTo(x + l, y - l * 0.25); }
      ctx.stroke();
    }
    if (b.kind !== 'ind' && b.kind !== 'tank') roofSnow(ctx, b, hk, s); // close-up grain and parapet drifts (kr/yard.js)
    ctx.beginPath(); for (const rr of b.rings) ringPath(ctx, rr, hk);
  }
  ctx.restore();
  // the parapet: a thin wall-coloured rim with snow on it
  ctx.lineWidth = Math.max(0.35, 1.2 / s); ctx.strokeStyle = b.roofCol ? shade(b.roofCol, 0.85) : shade(wallColor(b), 0.7); ctx.stroke();
  if (s >= 4) { ctx.lineWidth = 0.18; ctx.strokeStyle = '#f7fafc'; ctx.stroke(); }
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
    const R0 = b.rings[0], onRoof = (x, y, m) => pointInRing(R0, x - m, y - m) && pointInRing(R0, x + m, y - m) && pointInRing(R0, x + m, y + m) && pointInRing(R0, x - m, y + m);
    for (let i = 0, tries = 0; i < 2 + (b.lv >= 9 ? 2 : 0) && tries < 12; tries++) {
      const fx = x0 + (x1 - x0) * (0.2 + r() * 0.6), fy = y0 + (y1 - y0) * (0.2 + r() * 0.6);
      if (!onRoof(fx, fy, 1.5)) continue; // curved, stepped and L-shaped blocks: never beside the roof
      i++;
      prism(ctx, [fx - 0.5, fy - 0.4, fx + 0.5, fy - 0.4, fx + 0.5, fy + 0.4, fx - 0.5, fy + 0.4], wallHeight(b), wallHeight(b) + (b.lv >= 9 ? 1.4 : 1.0), '#c3c0b8', '#f3f6f9');
    }
    if (b.lv >= 9) { // lift machine rooms, one per entrance
      const or = orientedRect(b.rings[0]), [[ax, ay], [bx2, by2], , [dx, dy]] = or.c;
      const ux = (bx2 - ax) / or.len, uy = (by2 - ay) / or.len, vx = (dx - ax) / or.wid, vy = (dy - ay) / or.wid;
      const A = ARCH[archOf(b)], n = A && A.sec ? sectionsOf(A, or.len) : Math.max(1, Math.round(or.len / 15)), wc = wallColor(b);
      for (let k = 0; k < n; k++) {
        const a = (k + 0.5) * or.len / n, px = ax + ux * a + vx * or.wid * 0.5, py = ay + uy * a + vy * or.wid * 0.5;
        if (!onRoof(px, py, 1.8)) continue;
        prism(ctx, rectPts(px, py, ux, uy, 3.2, 2.6), wallHeight(b), wallHeight(b) + 2.6, wc, '#f3f6f9', '#7d8792');
      }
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
  if (b.kind === 'church' && false) {
    const R = Math.min(x1 - x0, y1 - y0) * 0.22;
    ctx.fillStyle = '#f1eee6'; ctx.fillRect(cx - R * 0.8, cy - R * 1.4, R * 1.6, R * 1.4);
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 2.2, R * 0.1, cx, cy - R * 1.8, R);
    g.addColorStop(0, '#fff4b8'); g.addColorStop(0.5, '#e8b93c'); g.addColorStop(1, '#a8741c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy - R * 1.7, R, R * 1.05, 0, Math.PI, 0); ctx.lineTo(cx, cy - R * 3.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(cx - R, cy - R * 1.75, R * 2, R * 0.12);
    ctx.strokeStyle = '#d9a72c'; ctx.lineWidth = 0.18; ctx.beginPath(); ctx.moveTo(cx, cy - R * 3.1); ctx.lineTo(cx, cy - R * 3.1 - 1.6); ctx.moveTo(cx - 0.5, cy - R * 3.1 - 1.1); ctx.lineTo(cx + 0.5, cy - R * 3.1 - 1.1); ctx.stroke();
  }
}
// trees keep clear of the walls: the nearest point of a footprint's outline to (x, y), the distance to it (negative
// inside) and the way out (unit vector from the wall towards the outside)
export function wallGap(r, x, y) {
  let bd = Infinity, qx = 0, qy = 0, ex = 0, ey = 0;
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const ax = r[2 * j], ay = r[2 * j + 1], bx = r[2 * i], by = r[2 * i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), cx = ax + dx * u, cy = ay + dy * u, d = Math.hypot(x - cx, y - cy);
    if (d < bd) { bd = d; qx = cx; qy = cy; ex = dx; ey = dy; }
  }
  const inside = pointInRing(r, x, y);
  let ux = x - qx, uy = y - qy; const L = Math.hypot(ux, uy);
  if (L > 1e-6) { ux /= L; uy /= L; if (inside) { ux = -ux; uy = -uy; } }
  else { const el = Math.hypot(ex, ey) || 1; ux = ey / el; uy = -ex / el; if (pointInRing(r, qx + ux * 0.05, qy + uy * 0.05)) { ux = -ux; uy = -uy; } }
  return { d: inside ? -bd : bd, qx, qy, ux, uy };
}
// how far a tree's trunk stays from any wall: most of its crown, never less than 2 m
export const treeClear = r => Math.max(2, Math.min(6, r || 2.4) * 0.7);
// the draw order of a tree among the buildings: in front of a block (south of its outline under the crown) it is
// drawn after the whole block even when the block reaches further south elsewhere; behind it, before
function ringSpanY(r, x) { // the footprint's north and south edge at column x
  let lo = Infinity, hi = -Infinity;
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
    if ((xi <= x) !== (xj <= x)) { const y = yi + (yj - yi) * (x - xi) / (xj - xi); if (y < lo) lo = y; if (y > hi) hi = y; }
  }
  return [lo, hi];
}
// blds: the blocks round the tree (any whose outline reaches south of it). A block it stands in front of pulls it
// after that block; a block standing wholly in front of the tree keeps it before (that one wins when both apply)
export function treeSortY(p, blds) {
  const R = Math.max(1.5, Math.min(5, p.r || 2.4));
  let key = p.y, lim = Infinity;
  for (const b of blds) {
    if (b.bb[3] <= p.y || p.x < b.bb[0] - R || p.x > b.bb[2] + R) continue;
    let fy = -Infinity, south = false;
    for (const ox of [-0.5, 0, 0.5]) {
      const x = p.x + ox * R; if (x <= b.bb[0] || x >= b.bb[2]) continue;
      const [lo, hi] = ringSpanY(b.rings[0], x);
      if (hi > fy) fy = hi;
      if (lo > p.y) south = true;
    }
    if (fy === -Infinity) { const [, hi] = ringSpanY(b.rings[0], Math.max(b.bb[0] + 0.01, Math.min(b.bb[2] - 0.01, p.x))); fy = hi; } // beside the block: its nearest end
    if (south) lim = Math.min(lim, b.bb[3]);
    else if (p.y > fy) key = Math.max(key, b.bb[3] + 0.01);
  }
  return key < lim ? key : p.y;
}
export function pointInRing(r, x, y) {
  let c = false;
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// roofing material: from the roof colour measured on the satellite photo when there is one
function roofMaterial(b) {
  if (b._rm) return b._rm;
  let m = 'roof_slate'; // without a satellite colour: the common grey asbestos slate (шифер), never a random colour
  if (b.roofCol) {
    const n = parseInt(b.roofCol.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, bl = n & 255, mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
    m = mx - mn < 22 ? 'roof_slate' : r >= g && r > bl ? 'roof_metal_red' : g >= r && g > bl ? 'roof_metal_green' : 'roof_slate';
  }
  return (b._rm = m);
}
// A hipped roof over any footprint (the L- and U-shaped stalinkas): every eave slopes up at the same pitch to the
// footprint shrunk by half the wing width, so wings get their own ridges and the corners their valleys.
function insetRing(r, d) {
  const n = r.length / 2, out = [];
  // the outer ring is clockwise on screen (y down): the inside is to the right of each edge
  const off = i => { const j = (i + 1) % n, dx = r[2 * j] - r[2 * i], dy = r[2 * j + 1] - r[2 * i + 1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; return [r[2 * i] + nx * d, r[2 * i + 1] + ny * d, dx / L, dy / L]; };
  for (let i = 0; i < n; i++) {
    const a = off((i + n - 1) % n), b = off(i);
    const den = a[2] * b[3] - a[3] * b[2];
    if (Math.abs(den) < 1e-4) { out.push(b[0], b[1]); continue; }
    const t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / den;
    let x = a[0] + a[2] * t, y = a[1] + a[3] * t;
    const vx = r[2 * i], vy = r[2 * i + 1], m = Math.hypot(x - vx, y - vy);
    if (m > d * 3) { x = vx + (x - vx) * d * 3 / m; y = vy + (y - vy) * d * 3 / m; } // sharp corners: keep the hip from shooting out
    out.push(x, y);
  }
  return out;
}
function polyHipRoof(ctx, b, outer, wallH, s) {
  const n = outer.length / 2;
  let A = 0, per = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += outer[2 * i] * outer[2 * j + 1] - outer[2 * j] * outer[2 * i + 1]; per += Math.hypot(outer[2 * j] - outer[2 * i], outer[2 * j + 1] - outer[2 * i + 1]); }
  const d = Math.max(2.5, Math.min(7.5, 0.92 * Math.abs(A / 2) / per)), rh = d * 0.58, z = wallH, zr = wallH + rh; // 30 degree pitch
  const inner = insetRing(outer, d);
  const P = (x, y, zz) => [x, y - zz * K];
  const roofCol = b.roofCol || ROOF_COL[(b.v + (b.seed >>> 5)) % ROOF_COL.length];
  const faces = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = outer[2 * i], y1 = outer[2 * i + 1], x2 = outer[2 * j], y2 = outer[2 * j + 1];
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ny = -dx / L, nx = dy / L; // outward normal
    faces.push({ pts: [P(x1, y1, z), P(x2, y2, z), P(inner[2 * j], inner[2 * j + 1], zr), P(inner[2 * i], inner[2 * i + 1], zr)], ny, nx, ey: (y1 + y2) / 2 });
  }
  faces.sort((a, c) => a.ey - c.ey);
  const poly = pts => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (let k = 1; k < pts.length; k++) ctx.lineTo(...pts[k]); ctx.closePath(); };
  // the ridge strip first (it lies under every slope), then the slopes from the back to the front
  ctx.fillStyle = '#e9eff5'; ctx.beginPath();
  for (let i = 0; i < n; i++) { const q = P(inner[2 * i], inner[2 * i + 1], zr); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }
  ctx.closePath(); ctx.fill();
  ctx.lineJoin = 'round';
  for (const f of faces) {
    const sun = -0.57 * f.nx + 0.82 * f.ny; // the low south-west sun on the snow
    const c = sun > 0.3 ? '#f6f8fa' : sun > -0.3 ? '#d3dce8' : '#aab8cc'; // three clear tones: the hip reads as a roof, not a slab
    poly(f.pts); ctx.fillStyle = ctx.strokeStyle = c; ctx.lineWidth = 0.05; ctx.fill(); ctx.stroke();
    if (s >= 8) { ctx.save(); ctx.clip(); snowGrain(ctx, s, b.bb[0] - 1, b.bb[1] - zr * K - 2, b.bb[2] - b.bb[0] + 2, b.bb[3] - b.bb[1] + zr * K + 4); ctx.restore(); } // close-up grain (kr/yard.js)
    ctx.strokeStyle = roofCol; ctx.lineWidth = Math.max(0.25, 1.5 / s); // the eave: slate or rusty tin under the snow
    ctx.beginPath(); ctx.moveTo(...f.pts[0]); ctx.lineTo(...f.pts[1]); ctx.stroke();
    if (s >= 2) { ctx.strokeStyle = '#97a6bb'; ctx.lineWidth = Math.max(0.08, 1 / s); ctx.beginPath(); ctx.moveTo(...f.pts[1]); ctx.lineTo(...f.pts[2]); ctx.stroke(); } // hip line
  }
  // dormers and chimneys of a stalinka roof
  if (s >= 2) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = outer[2 * i], y1 = outer[2 * i + 1], x2 = outer[2 * j], y2 = outer[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 16 || (y2 - y1) * 0 + -(x2 - x1) / L < 0.3) continue; // dormers on the long fronts facing the viewer
    for (let t = L / 4; t < L; t += L / 2) {
      const u = t / L, mx = x1 + (x2 - x1) * u, my = y1 + (y2 - y1) * u, ix = inner[2 * i] + (inner[2 * j] - inner[2 * i]) * u, iy = inner[2 * i + 1] + (inner[2 * j + 1] - inner[2 * i + 1]) * u;
      const px = mx + (ix - mx) * 0.4, py = my + (iy - my) * 0.4, pz = z + rh * 0.4;
      ctx.fillStyle = '#7c8288'; ctx.fillRect(px - 0.6, py - (pz + 0.9) * K, 1.2, 0.9 * K);
      ctx.fillStyle = '#2f3a44'; ctx.fillRect(px - 0.3, py - (pz + 0.75) * K, 0.6, 0.55 * K);
      ctx.fillStyle = '#f3f7fa'; ctx.beginPath(); ctx.moveTo(px - 0.75, py - (pz + 0.9) * K); ctx.lineTo(px, py - (pz + 1.5) * K); ctx.lineTo(px + 0.75, py - (pz + 0.9) * K); ctx.closePath(); ctx.fill();
    }
  }
}
function pitchedRoof(ctx, b, outer, wallH, s) {
  const or = orientedRect(outer);
  const [c0, c1, c2, c3] = or.c;
  const rh = Math.min(3.2, or.wid * 0.42), z = wallH, zr = wallH + rh;
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let r0 = mid(c0, c3), r1 = mid(c1, c2);
  const hip = !!(b.flags & 4); // hipped (вальмовая): slopes on all four sides, the ridge shorter than the house
  if (hip) { const k = Math.min(0.45, (or.wid / 2) / Math.max(1, or.len)), a = r0, c = r1; r0 = [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k]; r1 = [c[0] + (a[0] - c[0]) * k, c[1] + (a[1] - c[1]) * k]; }
  const P = (p, zz) => [p[0], p[1] - zz * K];
  const roofCol = ROOF_COL[(b.v + (b.seed >>> 5)) % ROOF_COL.length];
  const slopes = [
    { pts: [P(c0, z), P(c1, z), P(r1, zr), P(r0, zr)], ey: (c0[1] + c1[1]) / 2 },
    { pts: [P(c3, z), P(c2, z), P(r1, zr), P(r0, zr)], ey: (c3[1] + c2[1]) / 2 },
  ];
  const gables = [[P(c0, z), P(c3, z), P(r0, zr)], [P(c1, z), P(c2, z), P(r1, zr)]];
  if (hip) for (const [g, e] of [[gables[0], (c0[1] + c3[1]) / 2], [gables[1], (c1[1] + c2[1]) / 2]]) slopes.push({ pts: g, ey: e });
  slopes.sort((a, c) => a.ey - c.ey);
  const wall = wallColor(b);
  if (!hip) for (const g of gables) { ctx.fillStyle = shade(wall, 0.9); ctx.beginPath(); ctx.moveTo(...g[0]); ctx.lineTo(...g[1]); ctx.lineTo(...g[2]); ctx.closePath(); ctx.fill(); }
  const poly = pts => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]); ctx.closePath(); };
  const front = slopes.length - 1;
  const rtex = TEX.ready && s >= 2 && roofMaterial(b);
  slopes.forEach((sl, kk) => {
    const k = kk === front ? 1 : 0;
    ctx.fillStyle = k === 1 ? '#f3f7fa' : '#dbe4ee';
    if (rtex && TEX.mods[rtex]) {
      poly(sl.pts); ctx.fillStyle = rtex === 'roof_metal_red' ? '#5a2f29' : rtex === 'roof_metal_green' ? '#2f4a3c' : '#7c8288'; ctx.fill(); // opaque base under the texture
      const p = ctx.createPattern(TEX.mods[rtex], 'repeat'); p.setTransform(new DOMMatrix([1 / TEX.ppm, 0, 0, 1 / TEX.ppm, 0, 0])); ctx.fillStyle = p;
      ctx.fill();
      if (rtex !== 'roof_slate') { ctx.fillStyle = rtex === 'roof_metal_red' ? 'rgba(80,30,25,.5)' : 'rgba(20,50,35,.45)'; ctx.fill(); } // deep burgundy / dark green metal tile, not candy colours
      ctx.fillStyle = k === 1 ? '#f2f5f8' : '#c9d4e2'; // opaque snow: the sunny slope bright, the north one in cool shade // the sunny slope has thawed patchy, the shaded one keeps its snow
    }
    poly(sl.pts); ctx.fill();
    if (s >= 8) { ctx.save(); ctx.clip(); snowGrain(ctx, s, b.bb[0] - 1, b.bb[1] - zr * K - 2, b.bb[2] - b.bb[0] + 2, b.bb[3] - b.bb[1] + zr * K + 4); ctx.restore(); poly(sl.pts); } // close-up grain (kr/yard.js)
    if (sl.pts.length === 3) { ctx.fillStyle = 'rgba(90,100,120,.12)'; ctx.fill(); } // the hip end turned away from the sun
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
  // low December sun (about 18° high, from the south-west): long shadows to the north-east, the projected prism =
  // footprint + the footprint moved by the sun vector + the quads joining every edge to its moved copy
  const h = wallHeight(b) + ((b.flags & 1) ? 1.5 : 0);
  const dx = h * SUN.sx, dy = h * SUN.sy, r = b.rings[0], n = r.length / 2;
  ctx.beginPath(); ringPath(ctx, r, 0); ctx.fill();
  ctx.save(); ctx.translate(dx, dy); ctx.beginPath(); ringPath(ctx, r, 0); ctx.fill(); ctx.restore();
  ctx.beginPath();
  for (let i = 0; i < n; i++) { // every quad wound the same way, or the front and back quads cancel under nonzero and leave a hole
    const j = (i + 1) % n; let ax = r[2 * i], ay = r[2 * i + 1], bx = r[2 * j], by = r[2 * j + 1];
    if ((bx - ax) * dy - (by - ay) * dx < 0) { const tx = ax, ty = ay; ax = bx; ay = by; bx = tx; by = ty; }
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(bx + dx, by + dy); ctx.lineTo(ax + dx, ay + dy); ctx.closePath();
  }
  ctx.fill('nonzero');
}

// End the divider and lane paint at the edge of the crossing street.
function roadMarkings(ctx, r, s) {
  const one = !!(r.flags & 8), n = lanesOf(r), mid = centreWidth(r);
  const a = junctionAt(r, false), b = junctionAt(r, true);
  const start = a?.crossWidth ? a.crossWidth / 2 + 1 : 0, end = b?.crossWidth ? b.crossWidth / 2 + 1 : 0;
  if (r.len <= start + end) return;
  let path = r.pts;
  if (start || end) {
    const p = pointAt(path, start), q = pointAt(path, r.len - end), cut = [p.x, p.y];
    let d = 0;
    for (let i = 2; i < path.length; i += 2) {
      d += Math.hypot(path[i] - path[i - 2], path[i + 1] - path[i - 1]);
      if (d > start && d < r.len - end) cut.push(path[i], path[i + 1]);
    }
    cut.push(q.x, q.y); path = cut;
  }
  const line = (o, dash, w = 0.17) => {
    const pts = o ? offsetPts(path, o) : path;
    ctx.setLineDash(dash || []); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
  };
  ctx.lineCap = 'butt';
  if (r.flags & 64) {
    ctx.strokeStyle = '#515c65'; line(0, null, mid);
    ctx.strokeStyle = '#c1ccd5'; line(0, null, mid - 0.28);
    ctx.strokeStyle = '#edf3f8'; line(-0.14, null, mid - 0.68);
  }
  ctx.strokeStyle = 'rgba(243,246,248,.84)';
  if (!one && mid) for (const sg of [-1, 1]) line(sg * (mid / 2 + 0.18), r.flags & 128 ? [2, 2] : null);
  else if (!one && n >= 2) { line(-0.16); line(0.16); }
  else if (!one && r.w >= 5.5) line(0, [3, 4]);
  for (let k = 1; k < n; k++) {
    const off = r.w / 2 - k * laneWidth(r);
    line(off, [3, 6]); if (!one) line(-off, [3, 6]);
  }
  if (s >= 4 && (r.cls === 'pri' || r.cls === 'sec')) {
    ctx.strokeStyle = 'rgba(236,240,243,.55)';
    for (const sg of [-1, 1]) line(sg * (r.w / 2 - 0.35), null, 0.12);
  }
  ctx.setLineDash([]); ctx.lineCap = 'round';
}

// Paint in local coordinates: x forward, y toward the right kerb.
function approachPaint(ctx, r) {
  if (r.flags & 32 || r.len < 5) return;
  const n = lanesOf(r), one = !!(r.flags & 8), stops = stopsOf(r);
  ctx.fillStyle = 'rgba(250,250,242,.94)';
  for (const dir of one ? [1] : [1, -1]) {
    const j = junctionAt(r, dir > 0), end = dir > 0 ? r.len : 0;
    let back = (j?.crossWidth || 0) / 2 + 2;
    for (const st of stops) {
      if (!st.ctrl) continue;
      const d = st.d - dir * (st.gap - 2.3); // same bumper position as stepCars
      if (d < 0.5 || d > r.len - 0.5) continue;
      if (stops.some(o => o !== st && o.ctrl === st.ctrl && (st.d - o.d) * dir > 0 && (st.d - o.d) * dir < 28)) continue;
      const p = pointAt(r.pts, d), w = n * laneWidth(r);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(dir * p.dy, dir * p.dx));
      ctx.fillRect(-0.22, r.w / 2 - w + 0.28, 0.44, w - 0.56); ctx.restore();
      if (Math.abs(end - d) < 32) back = Math.max(back, Math.abs(end - d));
    }
    if (n < 2 || !j?.crossWidth || !j.turns || r.len < back + 14) continue;
    const d = end - dir * (back + 8);
    if (stops.some(o => Math.abs(o.d - d) < 5)) continue;
    const p = pointAt(r.pts, d);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(dir * p.dy, dir * p.dx));
    for (let k = 0; k < n; k++) {
      const y = laneOffset(r, k), straight = j.turns & 1;
      const bend = !k && j.turns & 2 ? 1 : k === n - 1 && j.turns & 4 ? -1 : 0;
      if (!straight && !bend) continue;
      ctx.fillRect(-2.4, y - 0.15, straight ? 3.7 : 2.8, 0.3);
      if (straight) {
        ctx.beginPath(); ctx.moveTo(2.55, y); ctx.lineTo(1, y - 0.62); ctx.lineTo(1, y + 0.62); ctx.fill();
      }
      if (bend) {
        ctx.fillRect(0.09, y, 0.31, bend * 0.85);
        ctx.beginPath(); ctx.moveTo(0.25, y + bend * 1.4); ctx.lineTo(-0.4, y + bend * 0.72); ctx.lineTo(0.9, y + bend * 0.72); ctx.fill();
      }
    }
    ctx.restore();
  }
}

function busBay(ctx, p, pat) {
  // Keep the pavement and asphalt patterns anchored in world space.
  const dx = Math.cos(p.bay / 1000), dy = Math.sin(p.bay / 1000);
  const line = (u, v) => ctx.lineTo(p.x + dx * u - dy * v, p.y + dy * u + dx * v);
  const kerb = () => { ctx.beginPath(); line(-26, -5.25); line(-14, -1.75); line(2, -1.75); line(14, -5.25); };
  ctx.save(); kerb();
  line(14, -2.55); line(2, 0.95); line(-14, 0.95); line(-26, -2.55);
  ctx.fillStyle = pat('sidewalk'); ctx.fill();
  kerb();
  ctx.lineWidth = 0.6; ctx.strokeStyle = '#adb9c3'; ctx.stroke();
  line(14, -5.7); line(-26, -5.7); ctx.fillStyle = pat('slush'); ctx.fill();
  ctx.strokeStyle = '#ffda68'; ctx.lineWidth = 0.22; ctx.beginPath();
  for (let i = 0; i <= 8; i++) line(-14 + 2 * i, i % 2 ? -4.25 : -2.25);
  ctx.stroke(); ctx.restore();
}
function offsetPts(p, o) { // a polyline shifted sideways by o metres (positive = to the right of the way direction)
  const out = [], n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1], L = Math.hypot(dx, dy) || 1;
    out.push(p[2 * i] - dy / L * o, p[2 * i + 1] + dx / L * o);
  }
  return out;
}
// ---------------------------------------------------------------- ground chunk
let hitCtx = null;
export function inPath(path, x, y) {
  if (!hitCtx) hitCtx = mkCanvas(1, 1).getContext('2d');
  return hitCtx.isPointInPath(path, x, y);
}

// a zebra runs kerb to kerb, its stripes along the carriageway it crosses: the nearest car road within 6 m
function fitZebra(ts, p) {
    let bd = 6; p.zw = null;
    for (const t of ts) for (const r of t.roads || []) {
      if (!(r.cls === 'pri' || r.cls === 'sec' || r.cls === 'ter' || r.cls === 'res' || r.cls === 'svc')) continue;
      const P = r.pts;
      for (let i = 2; i < P.length; i += 2) {
        const ax = P[i - 2], ay = P[i - 1], dx = P[i] - ax, dy = P[i + 1] - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / L2));
        const d = Math.hypot(ax + dx * u - p.x, ay + dy * u - p.y); if (d < bd) { bd = d; p.zw = r.w; p.za = Math.atan2(dy, dx); p.zx = ax + dx * u; p.zy = ay + dy * u; }
      }
    }
}
export function drawGround(ctx, x0, y0, cm, s, opts = {}) {
  // ctx is a 2d context with identity transform on a (cm*s)^2 canvas
  const P = patterns();
  const ts = tilesIn(x0 - 80, y0 - 80, x0 + cm + 80, y0 + cm + 120).map(([i, j]) => getTile(i, j)).filter(Boolean);
  ctx.save();
  ctx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  ctx.imageSmoothingEnabled = s > (TEX?.ppm || 8); // closer than the ground texture resolution: they are smoothed and the sharp grain goes on top (kr/yard.js)
  const pat = k => usePattern(ctx, k, x0, y0, s);
  ctx.fillStyle = pat('snow'); ctx.fillRect(x0, y0, cm, cm);
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(226,233,242)'; ctx.fillRect(x0, y0, cm, cm); ctx.globalCompositeOperation = 'source-over'; // open snow a shade cooler and darker than the roofs
  const vis = a => !(a.bb[0] > x0 + cm || a.bb[2] < x0 || a.bb[1] > y0 + cm || a.bb[3] < y0);
  // areas in z order
  const areas = [];
  for (const t of ts) for (const a of t.areas) if (vis(a)) areas.push(a);
  for (const a of META.big) if (vis(a)) areas.push(a);
  areas.sort((a, b) => META.areas.indexOf(a.cls) - META.areas.indexOf(b.cls) || b.area - a.area);
  // rusty iron-ore dust drifting from plants and pits onto the snow (drawn first: area fills cover the tile seams)
  ctx.lineJoin = 'round';
  for (const a of areas) if (a.cls === 'ind' || a.cls === 'quarry' || a.cls === 'tail') {
    for (const [w, al] of [[90, 0.05], [45, 0.06], [18, 0.07]]) { ctx.strokeStyle = `rgba(160,78,48,${al})`; ctx.lineWidth = w; ctx.stroke(a.path); }
  }
  for (const a of areas) {
    if (a.cls === 'water') { drawWater(ctx, a, s, pat); continue; }
    if (a.cls === 'quarry') { drawQuarry(ctx, a, s, pat); continue; }
    if (a.cls === 'wood' && s < 4) { ctx.fillStyle = pat('woodFar'); ctx.fill(a.path, 'evenodd'); continue; }
    if (a.cls === 'ind' && TEX.ready && s >= 4) { // close up the ore-dust texels would blow up into pink speckle: a flat dusty base, the texture faint and smoothed
      ctx.fillStyle = '#d3c5bf'; ctx.fill(a.path, 'evenodd');
      ctx.save(); ctx.imageSmoothingEnabled = s > TEX.ppm; ctx.globalAlpha = 0.4; ctx.fillStyle = pat('ind'); ctx.fill(a.path, 'evenodd'); ctx.restore();
      continue;
    }
    if (a.cls === 'play' && s >= 2) { playArea(ctx, a, s); continue; } // the playground: packed snow, kerb and a low painted fence (kr/yard.js)
    ctx.fillStyle = pat(AREA_STYLE[a.cls] || 'snow');
    ctx.fill(a.path, 'evenodd');
    if ((a.cls === 'school' || a.cls === 'pitch' || a.cls === 'cem' || a.cls === 'allot') && s >= 2) { // fences
      ctx.strokeStyle = a.cls === 'pitch' ? '#7d8b96' : '#6f6a64'; ctx.lineWidth = Math.max(0.12, 1 / s); ctx.stroke(a.path);
    }
    if (a.cls === 'pitch' && s >= 2 && a.area < 12000) { ctx.strokeStyle = 'rgba(160,180,195,.5)'; ctx.lineWidth = 0.15; ctx.stroke(a.path); }
  }
  // private plots: yard snow, vegetable beds, fences
  const plots = [];
  for (const t of ts) for (const g of t.plots || []) if (vis(g)) plots.push(g);
  for (const g of plots) {
    ctx.fillStyle = g.type ? pat('beds') : pat('plot');
    ctx.fill(g.path);
  }
  if (s >= 2) for (const g of plots) if (!g.type) drawFence(ctx, g, s);
  yardGround(ctx, ts, x0, y0, cm, s, opts); // close-up snow, trodden paths, playground and bin pads (kr/yard.js)
  // rivers
  for (const t of ts) for (const r of t.rivers) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#c3d3dc'; ctx.lineWidth = r.w + 2; ctx.stroke(r.path);
    ctx.strokeStyle = pat('ice'); ctx.lineWidth = r.w; ctx.stroke(r.path);
  }
  // roads
  const roads = [];
  const bridges = [];
  for (const t of ts) for (const r of t.roads) if (!(r.flags & 2)) ((r.flags & 1) && r.H ? bridges : roads).push(r);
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
  for (const r of roads) if (big(r)) { ctx.strokeStyle = pat('sidewalk'); ctx.lineWidth = r.w + 2 * sidewalk(r); ctx.stroke(r.path); }
  for (const r of roads) if (paved(r) && r.cls !== 'ped') { ctx.strokeStyle = '#f6f9fb'; ctx.lineWidth = r.w + 1.6; ctx.stroke(r.path); }
  for (const r of roads) if (paved(r) && r.cls !== 'ped') { ctx.strokeStyle = '#9aa4ae'; ctx.lineWidth = r.w + 0.5; ctx.stroke(r.path); }
  for (const r of roads) if (r.cls === 'ped') { ctx.strokeStyle = pat('paving'); ctx.lineWidth = r.w; ctx.stroke(r.path); }
  for (const r of roads) if (paved(r) && r.cls !== 'ped') {
    ctx.strokeStyle = pat(r.cls === 'svc' || r.cls === 'res' ? 'slushLight' : 'slush'); ctx.lineWidth = r.w; ctx.stroke(r.path);
  }
  // ruts in the snow: where the wheels of each lane run (track 1.5 m) the snow is packed down to dark wet asphalt
  if (s >= 2) for (const r of roads) if (r.cls === 'res' || r.cls === 'svc') {
    const lanes = [];
    for (let k = 0; k < lanesOf(r); k++) {
      const c = laneOffset(r, k);
      lanes.push(c);
      if (c && !(r.flags & 8)) lanes.push(-c);
    }
    ctx.lineWidth = 0.38; ctx.lineCap = 'butt';
    for (const c of lanes) for (const o of [c - 0.75, c + 0.75]) {
      const pts = offsetPts(r.pts, o);
      ctx.strokeStyle = 'rgba(98,106,116,.55)'; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke();
      if (s >= 4) { ctx.strokeStyle = 'rgba(70,78,88,.35)'; ctx.lineWidth = 0.14; ctx.stroke(); ctx.lineWidth = 0.38; } // the tread line in the middle of the rut
    }
    ctx.lineCap = 'round';
  }
  if (s >= 2) for (const r of roads) for (const d of bumpsOf(r)) { // the speed bump: a hump of asphalt with yellow and black chevrons
    const p = pointAt(r.pts, d), nx = -p.dy, ny = p.dx, hw = r.w / 2 - 0.2;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(40,46,54,.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(p.x - nx * hw + p.dx * 0.15, p.y - ny * hw + p.dy * 0.15); ctx.lineTo(p.x + nx * hw + p.dx * 0.15, p.y + ny * hw + p.dy * 0.15); ctx.stroke();
    ctx.strokeStyle = '#2b2f35'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(p.x - nx * hw, p.y - ny * hw); ctx.lineTo(p.x + nx * hw, p.y + ny * hw); ctx.stroke();
    ctx.strokeStyle = '#f2c230'; ctx.setLineDash([0.5, 0.5]); ctx.lineWidth = 0.5; ctx.stroke(); ctx.setLineDash([]);
    ctx.lineCap = 'round';
  }
  const main = r => r.cls === 'pri' || r.cls === 'sec' || r.cls === 'ter';
  // wheel tracks: dark wet asphalt between lighter slush. All pieces first: a piece's round end must not paint over
  // the markings of the piece it continues (OSM splits a street into pieces, the tiles cut it too)
  if (s >= 2) for (const r of roads) if (main(r)) { ctx.strokeStyle = '#686e76'; ctx.lineWidth = r.w * 0.62; ctx.stroke(r.path); }
  if (s >= 2) for (const r of roads) if (main(r)) { ctx.strokeStyle = '#8d939a'; ctx.lineWidth = r.w * 0.14; ctx.stroke(r.path); }
  let zclip = false; // the lane lines stop at a zebra, as painted ones do
  if (s >= 2) for (const t of ts) for (const p of t.pts) {
    if ((p.kind !== 'crossing' && p.kind !== 'crossing_sig') || p.x < x0 - 12 || p.x > x0 + cm + 12 || p.y < y0 - 12 || p.y > y0 + cm + 12) continue;
    if (p.zw === undefined) fitZebra(ts, p); if (!p.zw) continue;
    if (!zclip) { zclip = true; ctx.save(); ctx.beginPath(); ctx.rect(x0 - 20, y0 - 20, cm + 40, cm + 40); }
    const ux = Math.cos(p.za), uy = Math.sin(p.za), vx = -uy, vy = ux, a = 1.9, b = p.zw / 2 + 0.4;
    ctx.moveTo(p.zx - ux * a - vx * b, p.zy - uy * a - vy * b); ctx.lineTo(p.zx + ux * a - vx * b, p.zy + uy * a - vy * b); ctx.lineTo(p.zx + ux * a + vx * b, p.zy + uy * a + vy * b); ctx.lineTo(p.zx - ux * a + vx * b, p.zy - uy * a + vy * b); ctx.closePath();
  }
  if (zclip) ctx.clip('evenodd');
  if (s >= 2) for (const r of roads) if (main(r)) {
    if (s >= 4) { // the darkest strips are where the wheels run in each lane; slush ridges stay between them
      ctx.lineCap = 'butt'; ctx.lineWidth = 0.45; ctx.strokeStyle = 'rgba(78,84,92,.45)';
      const nl = lanesOf(r);
      for (let k = 0; k < nl; k++) for (const sg of [-1, 1]) {
        if (sg < 0 && r.flags & 8) continue;
        const c = sg * laneOffset(r, k);
        for (const o of [c - 0.75, c + 0.75]) { const pts = offsetPts(r.pts, o); ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); }
      }
      ctx.lineCap = 'round';
    }
    roadMarkings(ctx, r, s);
  }
  if (zclip) ctx.restore();
  yardRoads(ctx, roads, s, x0, y0, cm); // asphalt grain, kerb stones (close up)
  if (s >= 2) {
    for (const r of roads) if (main(r) || r.cls === 'res') approachPaint(ctx, r);
    for (const t of ts) for (const p of t.pts) if (p.kind === 'bus_stop' && p.bay != null && Math.abs(p.x - x0 - cm / 2) < cm / 2 + 32 && Math.abs(p.y - y0 - cm / 2) < cm / 2 + 32) busBay(ctx, p, pat);
  }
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
  // bridges, raised over what they cross (drawn after the rails and the roads below them)
  const rb = [];
  for (const t of ts) for (const r of t.rails) if ((r.flags & 1) && r.H && !(r.flags & 2)) rb.push(r);
  drawBridges(ctx, bridges, rb, s, pat);
  if (s >= 4) bakeCemeteries(ctx, areas, x0, y0, cm, s, inPath);
  // forest trees (baked) at close range
  if (s >= 4) bakeTrees(ctx, areas, x0, y0, cm, s, roads, ts);
  // fences, walls, hedges, pipelines (real OSM lines)
  if (s >= 2) {
    const ls = [];
    for (const t of ts) for (const l of t.lines || []) if (l.kind !== 'power' && !(l.bb[0] > x0 + cm + 4 || l.bb[2] < x0 - 4 || l.bb[1] > y0 + cm + 8 || l.bb[3] < y0 - 2)) ls.push(l);
    ls.sort((a, b) => a.bb[3] - b.bb[3]);
    for (const l of ls) drawBarrier(ctx, l, s);
  }
  // ground props (benches, swings, ...)
  const pts = [];
  for (const t of ts) for (const p of t.pts) if (p.x > x0 - 9 && p.x < x0 + cm + 9 && p.y > y0 - 6 && p.y < y0 + cm + 14) pts.push(p);
  pts.sort((a, b) => a.y - b.y);
  if (s >= 2) for (const p of pts) if ((p.kind === 'swing' || p.kind === 'slide' || p.kind === 'play') && !p.yard) { // trodden snow round the play equipment (a planned playground has its own surface)
    ctx.fillStyle = 'rgba(190,201,214,.55)'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 0.3, 2.2, 1.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // a gate hangs in its fence and a kennel stands in a fenced yard; neither out on a street's pavement (where the
  // generated plot overran it and the paving covers the fence)
  for (const p of pts) if ((p.kind === 'gate' || p.kind === 'doghouse') && p.ga === undefined)
    p.ga = onPavement(ts, p.x, p.y) ? null : p.kind === 'gate' ? gateAlong(ts, p) : ts.some(t => (t.plots || []).some(g => !g.type && pointInRing(g.ring, p.x, p.y))) ? 0 : null;
  // a zebra runs kerb to kerb, its stripes along the carriageway it crosses
  for (const p of pts) if ((p.kind === 'crossing' || p.kind === 'crossing_sig') && p.zw === undefined) fitZebra(ts, p);
  if (s >= 2) for (const p of pts) groundProp(ctx, p, s);
  // building shadows
  const blds = [];
  for (const t of ts) for (const b of t.blds) if (!(b.bb[0] > x0 + cm + 60 || b.bb[2] < x0 - 75 || b.bb[1] > y0 + cm + 75 || b.bb[3] < y0 - 10)) blds.push(b); // long winter shadows reach in from the west and the south
  const sh = opts.shadowCanvas;
  if (sh && (opts.shadowAlpha ?? 0.42) > 0.01) {
    const g = sh.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, sh.width, sh.height);
    g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    g.fillStyle = '#5d7396'; g.strokeStyle = '#5d7396';
    for (const b of blds) buildingShadow(g, b);
    if (s >= 2) for (const p of pts) if (p.kind === 'tree' || p.kind === 'yard_tree') treeShadow(g, p.x, p.y, (p.n & 3), p.r, treeType(p.n, 'street'), p.n);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = opts.shadowAlpha ?? 0.42; ctx.drawImage(sh, 0, 0); ctx.restore();
  }
  // buildings and trees baked in at far range
  if (opts.bakeBuildings) {
    const items = blds.map(b => ({ y: b.bb[3], b }));
    if (s >= 1) for (const p of pts) if (p.kind === 'tree' || p.kind === 'yard_tree') items.push({ y: treeSortY(p, blds), p }); else if (s >= 2 && TALL.has(p.kind)) items.push({ y: p.y, p });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.b) drawBuilding(ctx, it.b, s, 'day');
      else if (TALL.has(it.p.kind)) groundProp(ctx, it.p, s, true);
      else drawTree(ctx, it.p.x, it.p.y, treeType(it.p.n, 'street'), it.p.n & 3, Math.max(1, s), it.p.n, it.p.r);
    }
  }
  ctx.restore();
  return { blds, pts };
}

// ---------------------------------------------------------------- bridges
// a deck lifted by liftAt() along the piece: shadow on the ground, piers every ~24 m, the deck's side, asphalt, parapets
function liftedPts(r, side) { // side offset (m) -> [x, y-z*K, z] samples every ~3 m
  const out = [], n = Math.max(2, Math.ceil(r.len / 3));
  for (let k = 0; k <= n; k++) {
    const d = r.len * k / n, p = pointAt(r.pts, Math.min(d, r.len - 0.01)), z = liftAt(r, d);
    out.push([p.x - p.dy * side, p.y + p.dx * side - z * K, z, p.x - p.dy * side, p.y + p.dx * side]);
  }
  return out;
}
function strokePts(ctx, P) { ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.stroke(); }
function drawBridges(ctx, roads, rails, s, pat) {
  const all = roads.map(r => ({ r, w: r.cls === 'foot' || r.cls === 'path' ? Math.max(3, r.w + 1) : r.w + 3.2, rail: false }))
    .concat(rails.map(r => ({ r, w: 5.4, rail: true })));
  if (!all.length) return;
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  // shadows on the ground: the deck offset along the sun direction by its height
  ctx.strokeStyle = 'rgba(60,78,110,.28)';
  for (const b of all) {
    const P = liftedPts(b.r, 0).map(q => [q[3] + SUN.sx * q[2], q[4] + SUN.sy * q[2]]);
    ctx.lineWidth = b.w; strokePts(ctx, P);
  }
  for (const b of all) {
    const r = b.r, C = liftedPts(r, 0);
    // piers: concrete columns from the ground to the deck underside
    if (s >= 1) for (let d = 12; d < r.len - 6; d += 24) {
      const z = liftAt(r, d); if (z < 2.2) continue;
      const p = pointAt(r.pts, d);
      for (const o of [-b.w * 0.3, b.w * 0.3]) {
        const x = p.x - p.dy * o, y = p.y + p.dx * o;
        ctx.fillStyle = '#7f8790'; ctx.fillRect(x - 0.45, y - (z - 0.9) * K, 0.9, (z - 0.9) * K);
        ctx.fillStyle = '#9aa2aa'; ctx.fillRect(x - 0.45, y - (z - 0.9) * K, 0.3, (z - 0.9) * K);
      }
    }
    // the deck's side (1 m thick girder) then the top
    const side = C.map(q => [q[0], q[1] + 1.0 * K]);
    ctx.strokeStyle = '#5f666e'; ctx.lineWidth = b.w; strokePts(ctx, side);
    ctx.strokeStyle = '#6c737b'; ctx.lineWidth = b.w; strokePts(ctx, C.map(q => [q[0], q[1] + 0.5 * K]));
    if (b.rail) {
      ctx.strokeStyle = '#8b8076'; ctx.lineWidth = b.w - 1.2; strokePts(ctx, C);
      if (s >= 2) { ctx.setLineDash([0.25, 0.45]); ctx.strokeStyle = '#5a4a3e'; ctx.lineWidth = 2.5; strokePts(ctx, C); ctx.setLineDash([]); }
      ctx.strokeStyle = '#3e4247'; ctx.lineWidth = 0.14;
      for (const o of [-0.76, 0.76]) strokePts(ctx, liftedPts(r, o));
    } else {
      ctx.strokeStyle = '#f2f5f8'; ctx.lineWidth = b.w - 0.4; strokePts(ctx, C); // snow on the sidewalks
      ctx.strokeStyle = r.cls === 'foot' || r.cls === 'path' || r.cls === 'ped' ? pat('paving') : pat('slush'); ctx.lineWidth = Math.max(1.5, b.w - 3.2); strokePts(ctx, C);
      if (s >= 2 && (r.cls === 'pri' || r.cls === 'sec')) { ctx.setLineDash([3, 4]); ctx.strokeStyle = '#d3d7db'; ctx.lineWidth = 0.16; strokePts(ctx, C); ctx.setLineDash([]); }
    }
    // parapets: a concrete kerb and a railing with posts on both edges
    if (s >= 2) for (const sg of [-1, 1]) {
      const E = liftedPts(r, sg * (b.w / 2 - 0.15));
      ctx.strokeStyle = '#a7aeb5'; ctx.lineWidth = 0.3; strokePts(ctx, E);
      ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 0.09; strokePts(ctx, E.map(q => [q[0], q[1] - 1.0 * K]));
      if (s >= 4) { ctx.beginPath(); for (const q of E) { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], q[1] - 1.0 * K); } ctx.lineWidth = 0.06; ctx.stroke(); }
    }
  }
  ctx.lineCap = 'round';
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
  if (a.area < 20000) { // a small borrow pit: dug red earth with snow lying in it, a snowy lip, the cut face in shade on the south side
    ctx.fillStyle = '#8f5a44'; ctx.fill(a.path, 'evenodd');
    ctx.save(); ctx.clip(a.path, 'evenodd');
    if (TEX.ready && TEX.mods.gr_quarry) { ctx.imageSmoothingEnabled = s > TEX.ppm; ctx.fillStyle = pat('quarry'); ctx.fill(a.path, 'evenodd'); }
    else { ctx.fillStyle = pat('quarry'); ctx.fill(a.path, 'evenodd'); }
    ctx.globalAlpha = 0.5; ctx.fillStyle = pat('scrub'); ctx.fill(a.path, 'evenodd'); ctx.globalAlpha = 1; // snow in drifts over the spoil
    ctx.translate(0, -1.6); ctx.strokeStyle = 'rgba(60,34,26,.45)'; ctx.lineWidth = 3; ctx.stroke(a.path); ctx.translate(0, 1.6); // the cut face
    ctx.strokeStyle = 'rgba(244,247,250,.95)'; ctx.lineWidth = 1.6; ctx.stroke(a.path); // the snowy rim
    ctx.restore();
    return;
  }
  // stepped benches following the pit outline down to the bottom: loess and grey overburden near the rim, red iron
  // quartzite and grey-green schist deeper; each bench top carries snow, each face is in shade on the sunny side
  ctx.fillStyle = '#5e3a2e'; ctx.fill(a.path, 'evenodd');
  ctx.save(); ctx.clip(a.path, 'evenodd');
  ctx.lineJoin = 'round';
  const { bands, bw } = quarryBands(a), edge = Math.max(0.8, 2 / s);
  const rock = k => { const t = k / bands; return t < 0.12 ? ['#a48a6c', '#8f7559'] : t < 0.3 ? ['#9a7c66', '#7e6553'] : (k % 3 === 0 ? ['#6f7463', '#5c6153'] : ['#9a5540', '#7d4232']); };
  for (let k = bands; k >= 1; k--) {
    const [top, face] = rock(k);
    ctx.strokeStyle = 'rgba(242,246,249,.95)'; ctx.lineWidth = k * bw * 2 + edge * 2; ctx.stroke(a.path);  // snow on the crest
    ctx.strokeStyle = top; ctx.lineWidth = k * bw * 2; ctx.stroke(a.path);                                  // the bench top
    if ((k & 3) === 2) { // the haul road along this bench: packed dark ore with snow ruts (the BelAZ routes run here)
      ctx.strokeStyle = '#4e352c'; ctx.lineWidth = (k - 0.12) * bw * 2; ctx.stroke(a.path);
      ctx.strokeStyle = 'rgba(225,230,235,.35)'; ctx.lineWidth = (k - 0.27) * bw * 2 + 0.6; ctx.stroke(a.path);
      ctx.strokeStyle = '#4e352c'; ctx.lineWidth = (k - 0.27) * bw * 2 - 0.6; ctx.stroke(a.path);
      ctx.strokeStyle = top; ctx.lineWidth = (k - 0.42) * bw * 2; ctx.stroke(a.path);
    }
    ctx.strokeStyle = face; ctx.lineWidth = k * bw * 2 - bw * 1.1; ctx.stroke(a.path);                      // the face below it
  }
  ctx.globalAlpha = 0.35; ctx.fillStyle = pat('quarry'); ctx.fill(a.path, 'evenodd'); ctx.globalAlpha = 1;  // rock grain
  ctx.restore();
}

// is a spot on a paved surface: a carriageway or service drive (plus m metres), a pedestrian path's tread, or a car park
function pavedSpot(segs, parks, x, y, m) {
  for (const q of segs) {
    if (x < q[4] - m || x > q[5] + m || y < q[6] - m || y > q[7] + m) continue;
    const dx = q[2] - q[0], dy = q[3] - q[1], L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / L2));
    if (Math.hypot(q[0] + dx * u - x, q[1] + dy * u - y) < q[8] + m) return true;
  }
  for (const a of parks) if (x > a.bb[0] && x < a.bb[2] && y > a.bb[1] && y < a.bb[3] && inPath(a.path, x, y)) return true;
  return false;
}
function bakeTrees(ctx, areas, x0, y0, cm, s, roads = [], ts = []) {
  const trees = [], segs = [], parks = areas.filter(a => a.cls === 'parking');
  const blds = []; for (const t of ts) for (const b of t.blds) if (!(b.bb[0] > x0 + cm + 12 || b.bb[2] < x0 - 12 || b.bb[1] > y0 + cm + 24 || b.bb[3] < y0 - 12)) blds.push(b);
  const nearWall = (x, y, c) => blds.some(b => x > b.bb[0] - c && x < b.bb[2] + c && y > b.bb[1] - c && y < b.bb[3] + c && wallGap(b.rings[0], x, y).d < c); // a baked tree is never drawn into a block
  for (const r of roads) {
    const hw = r.cls === 'path' || r.cls === 'foot' || r.cls === 'trk' ? r.w / 2 : r.w / 2 + Math.max(0.8, sidewalk(r)), p = r.pts;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], ay = p[i - 1], bx = p[i], by = p[i + 1], m = hw + 2;
      if (Math.max(ax, bx) < x0 - 10 - m || Math.min(ax, bx) > x0 + cm + 10 + m || Math.max(ay, by) < y0 - 10 - m || Math.min(ay, by) > y0 + cm + 20 + m) continue;
      segs.push([ax, ay, bx, by, Math.min(ax, bx) - hw, Math.max(ax, bx) + hw, Math.min(ay, by) - hw, Math.max(ay, by) + hw, hw]);
    }
  }
  const plays = areas.filter(a => a.cls === 'play'); // the woods and parks leave a playground open (OSM trees mapped there stay)
  const inPlay = (x, y) => plays.some(q => x > q.bb[0] - 1.5 && x < q.bb[2] + 1.5 && y > q.bb[1] - 1.5 && y < q.bb[3] + 1.5 && (inPath(q.path, x, y) || inPath(q.path, x + 1.5, y) || inPath(q.path, x - 1.5, y) || inPath(q.path, x, y + 1.5) || inPath(q.path, x, y - 1.5)));
  // parks and cemeteries: the crowns found on the satellite stand there already (real trees); the made-up fill is only
  // for a cell where the picture showed none (a leafless winter scene), not over the open lawns between real groves
  let realIn = 0, parkPts = 0;
  const green = areas.filter(a => (a.cls === 'park' || a.cls === 'cem') && !(a.bb[0] > x0 + cm || a.bb[2] < x0 || a.bb[1] > y0 + cm || a.bb[3] < y0));
  if (green.length) {
    const inG = (x, y) => green.some(a => x > a.bb[0] && x < a.bb[2] && y > a.bb[1] && y < a.bb[3] && inPath(a.path, x, y));
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (inG(x0 + (i + 0.5) * cm / 8, y0 + (j + 0.5) * cm / 8)) parkPts++;
    for (const t of ts) for (const p of t.pts) if (p.real && p.kind === 'tree' && p.x > x0 && p.x < x0 + cm && p.y > y0 && p.y < y0 + cm && inG(p.x, p.y)) realIn++;
  }
  const realGreen = parkPts >= 6 && realIn >= parkPts / 64 * cm * cm / 900; // at least a crown per 900 m2 of park here
  for (const a of areas) {
    const dens = a.cls === 'wood' ? 4.2 : a.cls === 'park' ? 7.5 : a.cls === 'scrub' ? 9 : a.cls === 'cem' ? 5.5 : 0;
    if (!dens || (realGreen && (a.cls === 'park' || a.cls === 'cem'))) continue;
    const gx0 = Math.floor((x0 - 6) / dens), gy0 = Math.floor((y0 - 4) / dens), gx1 = Math.ceil((x0 + cm + 6) / dens), gy1 = Math.ceil((y0 + cm + 16) / dens);
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const h = (Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663)) >>> 0;
      if (a.cls !== 'wood' && (h & 3) === 0) continue;
      const x = (gx + ((h >>> 4) & 255) / 255) * dens, y = (gy + ((h >>> 12) & 255) / 255) * dens;
      if (x < a.bb[0] || x > a.bb[2] || y < a.bb[1] || y > a.bb[3]) continue;
      if (!inPath(a.path, x, y)) continue;
      if (pavedSpot(segs, parks, x, y, 0.7)) continue; // a drive or a car park through the wood keeps clear
      if (nearWall(x, y, treeClear(1.8 + ((h >>> 8) % 4) * 0.6))) continue;
      if (plays.length && inPlay(x, y)) continue;
      if (xmasCleared(x, y) || k95Cleared(x, y) || libClearing(x, y)) continue; // the New Year tree's square and the fair
      trees.push({ h, x, y, t: a.cls === 'scrub' ? 'oak' : treeType(h >>> 20, a.cls === 'wood' ? 'wood' : 'park'), sz: a.cls === 'scrub' ? 0 : (h >>> 8) % 4 });
    }
  }
  trees.sort((a, b) => a.y - b.y);
  ctx.fillStyle = 'rgba(65,87,122,.16)'; ctx.strokeStyle = 'rgba(65,87,122,.16)';
  for (const t of trees) treeShadow(ctx, t.x, t.y, t.sz, 0, t.t, t.h);
  for (const t of trees) drawTree(ctx, t.x, t.y, t.t, t.sz, s, t.h >>> 6);
}

// ---------------------------------------------------------------- small props baked into the ground
const PROP_SPR = {
  bench: ['bench3d'], grannies: ['bench3d'], swing: ['swing3d'], slide: ['slide3d'], bins: ['bins3d', 'bins_wall3d', 'bins3d'],
  play: ['carousel3d', 'sandbox3d', 'rocket', 'swing3d', 'slide3d', 'dome', 'carousel3d', 'sandbox3d', 'playhouse', 'flowerbed',
    'turnik3d', 'goal3d', 'hoop3d', 'domino3d', 'tyres3d', 'sandlid3d', 'vybivalka3d', 'turnik3d'], doghouse: ['doghouse'],
  woodpile: ['woodbox', 'shed_b', 'shed_w', 'shed_s', 'car_tarp', 'well', 'dovecote', 'shed_c', 'car_old', 'rakushka3d', 'zhig_snow3d'],
  rack: ['vybivalka3d'], garage_row: ['rakushka3d', 'rakushka3d', 'rakushka3d'],
  ore_pile: ['ore_pile'], pipes: ['pipes'], crane: ['crane'], scrap: ['belaz', 'flatcar', 'hopper', 'conveyor'],
  bus_stop: ['bus_stop3d'], tram_stop: ['bus_stop3d'], kiosk: ['kiosk3d'], shed: ['shed_a', 'shed_c', 'shed_bins'], laundry: ['laundry'], well: ['well'],
  dovecote: ['dovecote'], billboard: ['billboard', 'billboard_l'], signal: ['signal'], pylon: ['pylon'], pole: ['pole_c', 'pole_w', 'pole_c'],
  headframe: ['headframe3d'], tvtower: ['tvtower'],
  memorial: ['obelisk3d', 'stele3d', 'statue', 'tank3d', 'obelisk3d', 'stele3d', 'statue', 'flame'], urn: ['urn', 'bin'], gazebo: ['gazebo3d', 'gazebo3d', 'pergola'],
};
// animated props (Sculta frame sequences): drawn live over the baked ground, not baked
export function animOf(p) {
  if (!SPR.ready) return null;
  if (p.kind === 'swing' && SPR.info.swing_anim_0) return 'swing_anim';
  if (p.kind === 'play' && sprPick(PROP_SPR.play, p.n >>> 3) === 'carousel3d' && SPR.info.carousel_anim_0) return 'carousel_anim';
  if ((p.kind === 'laundry' || (p.kind === 'rack' && (p.n & 1))) && SPR.info.laundry) return 'laundry';
  return null;
}
export function drawAnimProp(ctx, p, time, night = 0) {
  const a = animOf(p); if (!a) return;
  if (a === 'laundry') { drawSway(ctx, 'laundry', p.x, p.y, windAt(p.x, p.y, time) * 2.4 + 0.02 * Math.sin(time * 3.3 + p.n), { flip: (p.n & 1) === 1 }); return; }
  // children play by day; at night the swing hangs still and the carousel stops
  const busy = night < 0.5 && ((p.n * 2654435761) >>> 0) % 5 !== 0, sp = a === 'swing_anim' ? 0.55 : 0.18;
  const k = busy ? Math.floor(((time * sp + p.n / 97) % 1) * 12) : 0;
  drawSpr(ctx, a + '_' + k, p.x, p.y, { flip: a === 'carousel_anim' ? false : (p.n & 1) === 1 });
}
export const TALL = new Set(['pylon', 'pole', 'memorial', 'billboard', 'lamp', 'headframe', 'tvtower']);
const BUSH_SPR = ['juniper', 'thuja', 'lilac', 'shrub', 'rosehip', 'hedge', 'spruce_s', 'shrub'];
// the yard's rubbish site with what usually stands beside it: a carpet rack, a pull-up frame, the domino table,
// a shell garage or a painted tyre fence (yard bins come with n = 0, so the choice hashes the position)
const BIN_MATES = ['vybivalka3d', 'rakushka3d', 'domino3d', 'turnik3d', 'tyres3d', 'vybivalka3d', null];
// nothing built there and no carriageway or path within r metres (a prop's footprint is ~r wide, ~2.5 m deep)
function spotFree(x, y, r) {
  const ts = META.ts, i0 = Math.floor(x / ts), j0 = Math.floor(y / ts);
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const t = getTile(i0 + di, j0 + dj); if (!t || !t.blds) continue;
    for (const b of t.blds) {
      if (x + r < b.bb[0] - 1 || x - r > b.bb[2] + 1 || y + 1 < b.bb[1] - 1 || y - 3 > b.bb[3] + 1) continue;
      for (const [qx, qy] of [[x - r, y], [x + r, y], [x, y], [x - r, y - 2.5], [x + r, y - 2.5], [x, y + 1]]) if (pointInRing(b.rings[0], qx, qy)) return false;
    }
    for (const rd of t.roads || []) {
      const q = rd.pts, m = (rd.w || 2) / 2 + 0.8;
      for (let k = 2; k < q.length; k += 2) {
        const ax = q[k - 2], ay = q[k - 1], dx = q[k] - ax, dy = q[k + 1] - ay, L2 = dx * dx + dy * dy || 1;
        for (const [qx, qy] of [[x - r, y - 1], [x + r, y - 1], [x, y - 1]]) {
          const u = Math.max(0, Math.min(1, ((qx - ax) * dx + (qy - ay) * dy) / L2));
          if (Math.hypot(ax + dx * u - qx, ay + dy * u - qy) < m + 1) return false;
        }
      }
    }
  }
  return true;
}
function yardBins(ctx, p) {
  const h = (Math.imul(Math.round(p.x * 4), 73856093) ^ Math.imul(Math.round(p.y * 4), 19349663) ^ p.n) >>> 0;
  const mate = BIN_MATES[(h >>> 5) % BIN_MATES.length], side = (h & 1) ? 1 : -1;
  if (mate && SPR.info[mate]) {
    const half = SPR.info[mate][4] / 2, off = 2.4 + half;
    for (const sd of [side, -side]) {
      const mx = p.x + sd * off, my = p.y - 1.2;
      if (spotFree(mx, my, half + 0.4)) { drawSpr(ctx, mate, mx, my, { flip: ((h >>> 9) & 1) === 1 }); break; }
    }
  }
  return drawSpr(ctx, sprPick(PROP_SPR.bins, h >>> 12), p.x, p.y, { flip: ((h >>> 3) & 1) === 1 });
}
function onPavement(ts, x, y) { // within a street's carriageway and pavements
  for (const t of ts) for (const r of t.roads || []) {
    if (r.cls === 'svc' || r.cls === 'foot' || r.cls === 'path' || r.cls === 'ped' || r.cls === 'track') continue;
    const m = r.w / 2 + (r.cls === 'pri' || r.cls === 'sec' || r.cls === 'ter' ? 8 : 3.2), P = r.pts; // the wide paving along a main street
    for (let i = 2; i < P.length; i += 2) {
      const ax = P[i - 2], ay = P[i - 1], dx = P[i] - ax, dy = P[i + 1] - ay;
      if (Math.min(ax, ax + dx) > x + m || Math.max(ax, ax + dx) < x - m || Math.min(ay, ay + dy) > y + m || Math.max(ay, ay + dy) < y - m) continue;
      const L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
      if (Math.hypot(ax + dx * u - x, ay + dy * u - y) < m) return true;
    }
  }
  return false;
}
// the direction of the fence or wall a gate stands in (null: none within 2 m)
function gateAlong(ts, p) {
  let best = null, bd = 2;
  const rings = [];
  for (const t of ts) {
    for (const l of t.lines || []) if (l.kind !== 'power' && l.kind !== 'pipe') rings.push([l.bb, l.pts]);
    for (const g of t.plots || []) if (!g.type) rings.push([g.bb, g.ring]); // the fence round a private plot
  }
  for (const [bb, r] of rings) {
    if (bb[0] > p.x + 2 || bb[2] < p.x - 2 || bb[1] > p.y + 2 || bb[3] < p.y - 2) continue;
    for (let i = 2; i < r.length; i += 2) {
      const ax = r[i - 2], ay = r[i - 1], dx = r[i] - ax, dy = r[i + 1] - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / L2));
      const d = Math.hypot(ax + dx * u - p.x, ay + dy * u - p.y); if (d < bd) { bd = d; best = Math.atan2(dy, dx); }
    }
  }
  return best;
}
// the monuments people know, drawn from their photos instead of a random sprite
const MONU = [
  { x: 13713, y: 23662, look: 'peremoga' }, // «Перемога»: a red granite column with the winged figure, the black inscription wall (rudana.com.ua)
  { x: 14597, y: 23724, look: 'kozak' },
  { x: 10697, y: 23387, look: 'tank' }, // «Танкістам-визволителям» on the old площа Визволення (kr/squares.js) // «Козак Кривий Ріг»: the Cossack by his horse on a rough rock (igotoworld)
];
function monument(ctx, look, x, y) {
  const B = '#3b3530', poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); };
  const L = '#5a5248'; // a lit edge on the bronze
  if (look === 'tank') return drawTankMemorial(ctx, x, y, 0, prism, rectPts);
  if (look === 'peremoga') { // a square red granite pylon ~14 m, the soldier on top striding with the right arm thrown up, the cloak behind
    ctx.fillStyle = 'rgba(40,50,70,.22)'; ctx.beginPath(); ctx.moveTo(x - 2, y + 1); ctx.lineTo(x + 2, y + 1); ctx.lineTo(x + 13, y - 6); ctx.lineTo(x + 10, y - 7); ctx.fill(); // the long shadow
    prism(ctx, rectPts(x, y + 0.5, 1, 0, 13, 8), 0, 0.45, '#9a948c', '#d9dee4'); // the granite podium with its steps
    prism(ctx, rectPts(x, y - 0.5, 1, 0, 4, 4), 0.45, 0.9, '#6e6862', '#d9dee4');
    prism(ctx, rectPts(x, y - 0.5, 1, 0, 2.4, 2.4), 1.35, 14, '#7e4239', '#94544a'); // the pylon
    ctx.fillStyle = 'rgba(40,20,18,.35)'; for (let k = 1; k < 9; k++) ctx.fillRect(x - 1.2, y + 0.7 - (1.35 + k * 1.4) * K, 2.4, 0.07); // the joints of the slabs
    ctx.fillRect(x - 0.03, y + 0.7 - 14 * K, 0.06, 12.5 * K);
    const t = y - 0.5 - 14 * K, B2 = '#2e2925'; // the figure, ~4.5 m
    poly([x + 0.1, t - 0.2, x + 2.4, t - 0.6, x + 2.0, t - 2.8, x + 1.1, t - 4.3, x + 0.3, t - 4.1], B2); // the cloak blown back
    poly([x - 0.7, t, x - 0.25, t, x - 0.1, t - 1.6, x + 0.2, t - 1.6, x + 0.45, t - 0.1, x + 0.9, t - 0.1, x + 0.55, t - 2.2, x + 0.6, t - 3.7, x - 0.6, t - 3.7, x - 0.55, t - 2.2], B); // legs in a stride, the coat
    poly([x - 0.6, t - 3.6, x + 0.6, t - 3.6, x + 0.7, t - 2.3, x - 0.6, t - 2.3], B);
    ctx.fillStyle = L; ctx.fillRect(x - 0.6, t - 3.6, 0.2, 1.3);
    ctx.strokeStyle = B; ctx.lineWidth = 0.32; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 0.45, t - 3.4); ctx.lineTo(x - 1.1, t - 4.5); ctx.lineTo(x - 1.35, t - 5.6); ctx.stroke(); // the raised arm
    ctx.lineWidth = 0.26; ctx.beginPath(); ctx.moveTo(x + 0.5, t - 3.3); ctx.lineTo(x + 0.75, t - 2.4); ctx.stroke(); // the other arm with the rifle
    ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(x + 0.45, t - 1.6); ctx.lineTo(x + 1.0, t - 3.0); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = B; ctx.beginPath(); ctx.arc(x, t - 4.05, 0.38, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x, t - 4.2, 0.46, 0.28, 0, Math.PI, 0); ctx.fill(); // the head in its helmet
    ctx.fillStyle = 'rgba(236,240,245,.8)'; ctx.fillRect(x - 0.5, t - 4.5, 0.8, 0.12); // a little snow on the helmet
    prism(ctx, rectPts(x - 1, y + 3.4, 1, 0, 7, 0.7), 0.45, 2.2, '#26282c', '#3a3d42'); // the low stele with the relief
    ctx.fillStyle = 'rgba(220,200,140,.55)'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 4 + 0.5, y + 3.7 - (1.9 - i * 0.36) * K, 6 - (i % 2) * 1.5, 0.07);
    return;
  }
  if (look === 'kozak') { // a long rough block of iron ore (62 t), the horse on it head to the left, the Cossack at its chest with the bridle
    ctx.fillStyle = 'rgba(40,50,70,.22)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 0.6, 6, 2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8f8a83'; ctx.beginPath(); ctx.ellipse(x, y, 7.5, 4, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c9ced4'; ctx.beginPath(); ctx.ellipse(x, y - 0.1, 7, 3.6, 0, 0, 7); ctx.fill(); // the paved round
    const h = 2.2 * K;
    poly([x - 4.2, y + 0.6, x - 4.4, y - h * 0.5, x - 3.6, y - h * 0.95, x - 1, y - h * 1.05, x + 2.6, y - h, x + 4.1, y - h * 0.7, x + 4.3, y + 0.5], '#5e4a44'); // the ore block, brown-red
    poly([x - 4.4, y - h * 0.5, x - 3.6, y - h * 0.95, x - 1, y - h * 1.05, x - 1.2, y - h * 0.55], '#735a52');
    poly([x - 3.6, y - h * 0.95, x - 1, y - h * 1.05, x + 2.6, y - h, x + 4.1, y - h * 0.7, x + 3.2, y - h * 1.3, x - 3, y - h * 1.3], '#dde2e8'); // snow on its top
    ctx.fillStyle = 'rgba(30,20,18,.3)'; ctx.fillRect(x - 3.8, y - h * 0.45, 7.6, 0.1); ctx.fillRect(x - 3, y - h * 0.2, 6, 0.08); ctx.fillRect(x + 1.2, y - h * 0.8, 0.08, h * 0.5);
    ctx.fillStyle = '#4a3a30'; ctx.fillRect(x - 0.7, y + 0.2 - 0.9 * K, 1.4, 0.9 * K); // the plaque stone in front
    const g = y - h * 1.15, H2 = 'round'; ctx.save(); ctx.translate(x, g); ctx.scale(1.4, 1.4); ctx.translate(-x, -g); // the bronze is 1.3 times life size
    // the horse, ~2.4 m at the head
    poly([x - 1.4, g - 1.7, x + 1.5, g - 1.75, x + 1.9, g - 1.45, x + 1.85, g - 1.0, x + 1.3, g - 0.95, x - 1.2, g - 1.0, x - 1.55, g - 1.3], B); // the barrel
    ctx.strokeStyle = B; ctx.lineCap = H2; ctx.lineWidth = 0.2;
    ctx.beginPath(); for (const [a0, a1] of [[-1.05, -1.2], [-0.75, -0.55], [1.25, 1.1], [1.6, 1.75]]) { ctx.moveTo(x + a0, g - 1.1); ctx.lineTo(x + (a0 + a1) / 2, g - 0.55); ctx.lineTo(x + a1, g - 0.05); } ctx.stroke(); // the legs, one fore leg stepping
    poly([x - 1.1, g - 1.6, x - 1.6, g - 2.4, x - 1.85, g - 2.95, x - 1.35, g - 3.05, x - 0.9, g - 2.35, x - 0.5, g - 1.7], B); // the arched neck
    poly([x - 1.85, g - 2.95, x - 2.45, g - 2.75, x - 2.5, g - 2.5, x - 2.1, g - 2.5, x - 1.4, g - 2.6], B); // the head, held up
    ctx.fillStyle = B; ctx.fillRect(x - 1.65, g - 3.25, 0.12, 0.25); // an ear
    ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.moveTo(x + 1.85, g - 1.4); ctx.quadraticCurveTo(x + 2.3, g - 1.0, x + 2.1, g - 0.3); ctx.stroke(); // the tail
    ctx.fillStyle = L; ctx.fillRect(x - 1.2, g - 1.72, 2.6, 0.1); ctx.fillRect(x - 1.5, g - 2.9, 0.12, 0.8);
    // the Cossack at the horse's chest, a long coat, the arm out to the bridle, ~2.3 m
    const cx = x - 0.75;
    poly([cx - 0.35, g, cx + 0.45, g, cx + 0.5, g - 1.5, cx + 0.35, g - 2.15, cx - 0.3, g - 2.15, cx - 0.45, g - 1.5], '#2a2420');
    ctx.fillStyle = L; ctx.fillRect(cx + 0.33, g - 2.1, 0.12, 1.9);
    ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.arc(cx + 0.02, g - 2.38, 0.26, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 0.17; ctx.beginPath(); ctx.moveTo(cx - 0.25, g - 1.95); ctx.lineTo(cx - 0.85, g - 2.15); ctx.lineTo(cx - 1.25, g - 2.45); ctx.stroke(); // the arm to the bridle
    ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(cx - 1.25, g - 2.45); ctx.lineTo(x - 2.2, g - 2.55); ctx.stroke(); ctx.lineCap = 'butt'; ctx.restore();
  }
}
export function groundProp(ctx, p, s, asItem = false) {
  const x = p.x, y = p.y, n = p.n;
  if (TALL.has(p.kind) && !asItem) return;
  if ((p.kind === 'trail' || p.kind === 'garden' || p.yard) && yardProp(ctx, p, s)) return; // footways, front gardens, drying poles (kr/yard.js)
  if (!asItem && s >= 4 && animOf(p)) return; // drawn live
  if (p.kind === 'lamp' && asItem) return;
  if (p.kind === 'signal') return; // drawn live by traffic.js on the kerbs
  if (p.kind === 'crossing' || p.kind === 'crossing_sig') { // zebra across the road
    if (!p.zw) return;
    const a = p.za, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
    const ox = p.zx, oy = p.zy, m = Math.max(1, Math.floor(p.zw / 2 - 0.45));
    ctx.fillStyle = 'rgba(244,247,250,.92)';
    for (let k = -m; k <= m; k++) {
      const cx = ox + vx * k * 1.0, cy = oy + vy * k * 1.0;
      ctx.beginPath(); ctx.moveTo(cx - ux * 1.5 - vx * 0.25, cy - uy * 1.5 - vy * 0.25); ctx.lineTo(cx + ux * 1.5 - vx * 0.25, cy + uy * 1.5 - vy * 0.25);
      ctx.lineTo(cx + ux * 1.5 + vx * 0.25, cy + uy * 1.5 + vy * 0.25); ctx.lineTo(cx - ux * 1.5 + vx * 0.25, cy - uy * 1.5 + vy * 0.25); ctx.closePath(); ctx.fill();
    }
    return;
  }
  if (p.kind === 'fountain' && Math.abs(x - 10623) < 8 && Math.abs(y - 23763) < 12) { // the theatre square's dry fountains: flush granite circles with a grate ring and nozzles, off for the winter (1kr.ua)
    ctx.fillStyle = '#8f8789'; ctx.beginPath(); ctx.ellipse(x, y, 5.2, 4.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#b3abab'; ctx.beginPath(); ctx.ellipse(x, y, 4.9, 3.9, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4a4a4e'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.ellipse(x, y, 3.6, 2.85, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#c8c0bf'; ctx.beginPath(); ctx.ellipse(x, y, 3.2, 2.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(240,244,248,.6)'; ctx.beginPath(); ctx.ellipse(x - 1.2, y + 0.6, 1.6, 0.8, 0.3, 0, 7); ctx.fill(); // a drift
    ctx.fillStyle = '#5a5a5e'; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; ctx.fillRect(x + Math.cos(a) * 2.2 - 0.08, y + Math.sin(a) * 1.7 - 0.08, 0.16, 0.16); } ctx.fillRect(x - 0.1, y - 0.1, 0.2, 0.2);
    return;
  }
  if (p.kind === 'fountain') { // frozen fountain bowl
    ctx.fillStyle = 'rgba(50,70,100,.2)'; ctx.beginPath(); ctx.ellipse(x + 0.6, y + 0.2, 4.2, 2.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#9ea5ad'; ctx.beginPath(); ctx.ellipse(x, y, 4, 2.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9d6e0'; ctx.beginPath(); ctx.ellipse(x, y - 0.4, 3.4, 2.1, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4f7fa'; ctx.beginPath(); ctx.ellipse(x - 0.6, y - 0.6, 1.6, 0.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8e969f'; ctx.fillRect(x - 0.3, y - 2.2, 0.6, 1.8); ctx.fillStyle = '#f4f7fa'; ctx.fillRect(x - 0.5, y - 2.35, 1, 0.25);
    return;
  }
  if (p.kind === 'bins' && s >= 2 && SPR.ready && yardBins(ctx, p)) return;
  if (p.kind === 'garage_row' && s >= 2 && SPR.ready && SPR.info.rakushka3d) { // a short row of shell garages
    for (let i = -1; i <= 1; i++) drawSpr(ctx, 'rakushka3d', x + i * 5.1, y, { flip: ((n >>> (i + 2)) & 1) === 1 });
    return;
  }
  if ((p.kind === 'gate' || p.kind === 'doghouse') && p.ga == null) return; // no fence there (see onPavement / gateAlong)
  if (p.kind === 'memorial' && s >= 1) { const m = MONU.find(q => Math.abs(q.x - x) < 4 && Math.abs(q.y - y) < 4); if (m) { monument(ctx, m.look, x, y); return; } }
  const ps = s >= 2 && SPR.ready && (p.kind === 'rack' && (n & 1) ? ['laundry'] : PROP_SPR[p.kind]);
  if (ps && drawSpr(ctx, sprPick(ps, n >>> 3), x, y, { flip: (n & 1) === 1 && p.kind !== 'bus_stop' })) return;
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
    case 'trail': { // a trodden path from an entrance
      const hx = p.dx * p.len / 2, hy = p.dy * p.len / 2;
      ctx.lineCap = 'round'; ctx.strokeStyle = '#d3dce5'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - hx, y - hy); ctx.lineTo(x + hx, y + hy); ctx.stroke();
      if (s >= 4) { ctx.fillStyle = '#bcc8d4'; const r = rand2; for (let i = 0; i < p.len * 2; i++) { const k = i / (p.len * 2) - 0.5, o = (r(n, i) - 0.5) * 0.9; ctx.fillRect(x + hx * 2 * k - p.dy * o, y + hy * 2 * k + p.dx * o, 0.16, 0.1); } }
      break;
    }
    case 'garden': { // front garden: bushes in snow behind a low painted fence
      const L = Math.hypot(p.x2 - p.x1, p.y2 - p.y1), ux = (p.x2 - p.x1) / L, uy = (p.y2 - p.y1) / L, D = 3.1;
      for (let t = 0.7, i = 0; t < L - 0.4; t += 1.15, i++) {
        if (rand2(n, i) < 0.3) continue;
        const o = 0.9 + rand2(n, i + 50) * 1.5, bx = p.x1 + ux * t + p.nx * o, by = p.y1 + uy * t + p.ny * o, rr = 0.45 + rand2(n, i + 90) * 0.35;
        if (SPR.ready && drawSpr(ctx, sprPick(BUSH_SPR, n + i * 7), bx, by, { w: Math.round(rr * 7) / 2.5, flip: (i & 1) === 1 })) continue;
        ctx.fillStyle = 'rgba(50,70,100,.18)'; ctx.beginPath(); ctx.ellipse(bx + 0.3, by + 0.05, rr, rr * 0.45, 0, 0, 7); ctx.fill();
        ctx.fillStyle = rand2(n, i + 7) < 0.5 ? '#6f5f55' : '#5d6b55'; ctx.beginPath(); ctx.ellipse(bx, by - rr * 0.5, rr, rr * 0.75, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#f3f7fa'; ctx.beginPath(); ctx.ellipse(bx - 0.05, by - rr * 0.85, rr * 0.85, rr * 0.4, 0, 0, 7); ctx.fill();
      }
      const fc = ['#3f6b4a', '#3d5f88', '#6e7378', '#8a4a3a'][p.col | 0];
      const fx1 = p.x1 + p.nx * D, fy1 = p.y1 + p.ny * D, fx2 = p.x2 + p.nx * D, fy2 = p.y2 + p.ny * D;
      ctx.fillStyle = fc;
      for (let t = 0; t <= L; t += 1.2) ctx.fillRect(fx1 + ux * t - 0.04, fy1 + uy * t - 0.7 * K, 0.08, 0.7 * K);
      ctx.strokeStyle = fc; ctx.lineWidth = 0.07;
      ctx.beginPath(); for (const h of [0.3, 0.62]) { ctx.moveTo(fx1, fy1 - h * K); ctx.lineTo(fx2, fy2 - h * K); } ctx.stroke();
      ctx.strokeStyle = '#f6f9fb'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(fx1, fy1 - 0.67 * K); ctx.lineTo(fx2, fy2 - 0.67 * K); ctx.stroke();
      break;
    }
    case 'gate': { // metal gate and a wicket, in the line of the fence (no fence near: no gate standing in the open)
      if (p.ga == null) break;
      const a = p.ga, ux = Math.cos(a), uy = Math.sin(a), cols = ['#4b6b4f', '#56708f', '#7a3f35', '#5d5d62'], c = cols[n % 4];
      const q = (t0, t1, h) => { ctx.beginPath(); ctx.moveTo(x + ux * t0, y + uy * t0); ctx.lineTo(x + ux * t1, y + uy * t1); ctx.lineTo(x + ux * t1, y + uy * t1 - h * K); ctx.lineTo(x + ux * t0, y + uy * t0 - h * K); ctx.closePath(); ctx.fill(); };
      ctx.fillStyle = c; q(-1.8, 1.0, 1.8); ctx.fillStyle = shade(c, 0.8); q(1.15, 2.0, 1.8);
      ctx.fillStyle = '#f7fafc'; q(-1.8, 2.0, 0.0); ctx.fillRect(x - 1.8 * Math.abs(ux), y - 1.8 * K - 0.1, 3.8 * Math.abs(ux) + 0.1, 0.12);
      break;
    }
    case 'doghouse': {
      if (p.ga === null) break;
      prism(ctx, rectPts(x, y, 1, 0, 1.1, 0.9), 0, 0.8, '#8a6446', '#f4f7fa');
      ctx.fillStyle = '#2d2420'; ctx.fillRect(x - 0.2, y + 0.45 - 0.55 * K, 0.4, 0.45 * K);
      if (n & 1) { ctx.fillStyle = ['#c9a072', '#5a4a3e', '#e8e2d8'][n % 3]; ctx.fillRect(x + 0.7, y + 0.6 - 0.45, 0.6, 0.3); ctx.fillRect(x + 1.15, y + 0.6 - 0.6, 0.25, 0.25); }
      break;
    }
    case 'woodpile': {
      prism(ctx, rectPts(x, y, 1, 0, 2.6, 0.9), 0, 1.2, '#7b5a3e', '#f4f7fa');
      if (s >= 4) { ctx.fillStyle = '#c49a6c'; for (let k = 0; k < 10; k++) ctx.fillRect(x - 1.2 + (k % 5) * 0.5, y + 0.45 - 0.3 - Math.floor(k / 5) * 0.4 * K - 0.3, 0.3, 0.25); }
      break;
    }
    case 'ore_pile': case 'container': case 'pipes': case 'scrap': case 'crane': industrialProp(ctx, p); break;
    case 'chimney': break; // drawn as a tall sprite
    case 'tram_stop': case 'bus_stop': {
      prism(ctx, rectPts(x, y, 1, 0, 3, 1.2), 0, 2.4, '#7d8b98', '#f3f7fa'); break;
    }
    default: break;
  }
}
// a fence from a generated section sprite, repeated along a polyline: the picture is sheared onto each segment
const FENCE_SPR = { picket: 'fence_green', sheet: 'fence_blue', mesh: 'fence_mesh', concrete: 'fence_conc', wall: 'fence_conc2' };
function sprFence(ctx, name, r, n, closed, h, s) {
  if (!SPR.ready || s < 2 || !SPR.info[name]) return false;
  const a = Math.abs(ctx.getTransform().a), ps = a <= 3 ? 2 : a <= 6 ? 4 : a <= 12 ? 8 : 16, sec = SPR.info[name][4];
  const c = spriteAt(name, ps, sec); if (!c) return false;
  const pat = ctx.createPattern(c.c, 'repeat-x'); if (!pat) return false;
  const pw = c.c.width, ph = c.c.height;
  let acc = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 0.2) continue;
    const ux = (x2 - x1) / L, uy = (y2 - y1) / L, k = sec / pw, v = h * K / ph;
    pat.setTransform(new DOMMatrix([ux * k, uy * k, 0, v, x1 - ux * acc, y1 - uy * acc - h * K]));
    ctx.fillStyle = pat; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 - h * K); ctx.lineTo(x1, y1 - h * K); ctx.closePath(); ctx.fill();
    acc = (acc + L) % sec;
  }
  return true;
}
const FENCE = [['#7a5c44', 1.3, 'picket'], ['#4b6b4f', 1.3, 'picket'], ['#8a4a3a', 1.9, 'sheet'], ['#56708f', 1.9, 'sheet'], ['#9aa1a7', 1.5, 'mesh'], ['#6e5440', 1.4, 'picket']];
function drawFence(ctx, g, s) {
  const [col, h, type] = FENCE[g.n % FENCE.length], r = g.ring, n = r.length / 2;
  if (sprFence(ctx, FENCE_SPR[type], r, n, !g.open, h + 0.2, s)) return;
  for (let i = 0; i < (g.open ? n - 1 : n); i++) {
    const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 0.3) continue;
    const ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    if (type === 'sheet') { // corrugated sheet fence
      ctx.fillStyle = shade(col, 0.75 + 0.25 * Math.abs(ux)); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 - h * K); ctx.lineTo(x1, y1 - h * K); ctx.closePath(); ctx.fill();
      if (s >= 4) { ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let t = 0.15; t < L; t += 0.3) ctx.fillRect(x1 + ux * t, y1 + uy * t - h * K, 0.07, h * K); }
    } else {
      ctx.fillStyle = col;
      const step = type === 'mesh' ? 2.5 : s >= 4 ? 0.28 : 0.6, pw = type === 'mesh' ? 0.07 : 0.12;
      for (let t = 0; t < L; t += step) ctx.fillRect(x1 + ux * t - pw / 2, y1 + uy * t - h * K, pw, h * K);
      ctx.strokeStyle = type === 'mesh' ? 'rgba(120,130,140,.6)' : col; ctx.lineWidth = type === 'mesh' ? h * K : 0.08;
      ctx.beginPath();
      if (type === 'mesh') { ctx.moveTo(x1, y1 - h * K / 2); ctx.lineTo(x2, y2 - h * K / 2); }
      else for (const hh of [0.35, h - 0.25]) { ctx.moveTo(x1, y1 - hh * K); ctx.lineTo(x2, y2 - hh * K); }
      ctx.stroke();
    }
    ctx.fillStyle = '#f7fafc'; ctx.beginPath(); ctx.moveTo(x1, y1 - h * K); ctx.lineTo(x2, y2 - h * K); ctx.lineTo(x2, y2 - h * K - 0.08); ctx.lineTo(x1, y1 - h * K - 0.08); ctx.closePath(); ctx.fill();
  }
}
const BARRIER = {
  fence: null, concrete: ['#b3aea5', 2.4], wall: ['#a2948a', 2.1], railing: ['#4b5560', 1.1], retaining: ['#9a9890', 1.0], hedge: ['#3f5a43', 1.3], pipe: ['#c7ccd1', 2.6],
};
function drawBarrier(ctx, l, s) {
  const r = l.pts, n = r.length / 2;
  if (l.kind === 'fence') { drawFence(ctx, { ring: r, n: l.n, open: true }, s); return; }
  const [col, h] = BARRIER[l.kind] || BARRIER.wall;
  if (FENCE_SPR[l.kind] && sprFence(ctx, FENCE_SPR[l.kind], r, n, false, h, s)) return;
  for (let i = 0; i < n - 1; i++) {
    const x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * i + 2], y2 = r[2 * i + 3], L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 0.2) continue;
    const ux = (x2 - x1) / L, uy = (y2 - y1) / L, lit = 0.8 + 0.2 * Math.abs(ux);
    const quad = (z0, z1, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x1, y1 - z0 * K); ctx.lineTo(x2, y2 - z0 * K); ctx.lineTo(x2, y2 - z1 * K); ctx.lineTo(x1, y1 - z1 * K); ctx.closePath(); ctx.fill(); };
    if (l.kind === 'pipe') { // above-ground pipeline on supports
      ctx.fillStyle = '#6b737b'; for (let t = 0; t < L; t += 6) ctx.fillRect(x1 + ux * t - 0.1, y1 + uy * t - h * K, 0.2, h * K);
      quad(h - 0.3, h + 0.5, shade(col, lit)); quad(h + 0.42, h + 0.55, '#f4f7fa');
      continue;
    }
    if (l.kind === 'railing') {
      ctx.fillStyle = col; for (let t = 0; t < L; t += 0.5) ctx.fillRect(x1 + ux * t - 0.03, y1 + uy * t - h * K, 0.06, h * K);
      quad(h - 0.08, h, col); continue;
    }
    if (l.kind === 'hedge') { // a clipped bush 0.7 m thick: the side facing us, snow lying on its flat top
      let nx = -uy * 0.35, ny = ux * 0.35; if (ny < 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
      const poly = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]); ctx.closePath(); ctx.fill(); };
      const zt = h * K, ax = x1 + nx, ay = y1 + ny, bx = x2 + nx, by = y2 + ny;
      poly([ax, ay + 0.25, bx, by + 0.25, bx, by, ax, ay], 'rgba(60,70,100,.18)'); // its shadow on the snow
      poly([ax, ay, bx, by, bx, by - zt, ax, ay - zt], shade(col, lit * 0.9));
      poly([ax, ay, bx, by, bx, by - zt * 0.35, ax, ay - zt * 0.35], shade(col, lit * 0.7)); // darker low down
      for (let t = 0.15; t < L; t += 0.3) { const q = rand2(l.n, t * 13 | 0), q2 = rand2(l.n + 7, t * 13 | 0); ctx.fillStyle = q > 0.5 ? '#5a7d5c' : '#24382a'; ctx.fillRect(ax + ux * t - 0.1, ay + uy * t - zt * (0.2 + q2 * 0.7), 0.2, 0.14); }
      poly([x1 - nx, y1 - ny - zt, x2 - nx, y2 - ny - zt, bx, by - zt, ax, ay - zt], '#dce5ec'); // the top, under snow
      ctx.fillStyle = '#f6f9fb'; for (let t = 0.1; t < L; t += 0.55) { const q = rand2(l.n + 3, t * 9 | 0); ctx.fillRect(x1 + ux * t - nx * 0.5, y1 + uy * t - ny * 0.5 - zt, 0.3 + q * 0.3, 0.16); }
      ctx.fillStyle = '#eef3f6'; for (let t = 0.2; t < L; t += 0.7) ctx.fillRect(ax + ux * t - 0.12, ay + uy * t - zt, 0.24 + rand2(l.n + 5, t * 7 | 0) * 0.2, 0.12 + rand2(l.n + 9, t * 7 | 0) * 0.18); // snow hanging over the edge
      continue;
    }
    quad(0, h, shade(col, lit));
    if (l.kind === 'concrete' && s >= 4) { // soviet panel fence: posts every 4 m and a diamond relief
      ctx.fillStyle = shade(col, lit * 0.8);
      for (let t = 0; t < L; t += 4) ctx.fillRect(x1 + ux * t - 0.12, y1 + uy * t - h * K, 0.24, h * K);
      ctx.fillStyle = shade(col, lit * 0.9);
      for (let t = 0.5; t < L - 0.3; t += 1) { const cx = x1 + ux * t, cy = y1 + uy * t - h * K * 0.5; ctx.beginPath(); ctx.moveTo(cx - 0.35, cy); ctx.lineTo(cx, cy - 0.5); ctx.lineTo(cx + 0.35, cy); ctx.lineTo(cx, cy + 0.5); ctx.closePath(); ctx.fill(); }
    } else if (l.kind === 'wall' && s >= 4) {
      ctx.strokeStyle = 'rgba(0,0,0,.1)'; ctx.lineWidth = 0.05; ctx.beginPath();
      for (let z = 0.3; z < h; z += 0.3) { ctx.moveTo(x1, y1 - z * K); ctx.lineTo(x2, y2 - z * K); }
      ctx.stroke();
    }
    quad(h - 0.02, h + 0.14, '#f4f7fa');
  }
}
function industrialProp(ctx, p) {
  const x = p.x, y = p.y, n = p.n, r = k => rand2(n, k);
  switch (p.kind) {
    case 'ore_pile': {
      const R = 3 + r(1) * 4;
      ctx.fillStyle = 'rgba(60,40,40,.2)'; ctx.beginPath(); ctx.ellipse(x + R * 0.4, y, R * 1.2, R * 0.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#8f4a31'; ctx.beginPath(); ctx.moveTo(x - R, y); ctx.quadraticCurveTo(x - R * 0.3, y - R * 0.9 * K, x, y - R * K); ctx.quadraticCurveTo(x + R * 0.3, y - R * 0.9 * K, x + R, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b0623f'; ctx.beginPath(); ctx.moveTo(x - R, y); ctx.quadraticCurveTo(x - R * 0.3, y - R * 0.9 * K, x, y - R * K); ctx.lineTo(x - R * 0.1, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f1f4f7'; ctx.beginPath(); ctx.moveTo(x - R * 0.35, y - R * 0.78 * K); ctx.quadraticCurveTo(x, y - R * 1.05 * K, x + R * 0.35, y - R * 0.78 * K); ctx.quadraticCurveTo(x, y - R * 0.86 * K, x - R * 0.35, y - R * 0.78 * K); ctx.fill();
      break;
    }
    case 'container': {
      const cols = ['#3d6c9e', '#a8432f', '#3f7a52', '#c08a2e', '#6c6f73'], a = r(2) < 0.5;
      const m = 1 + (n % 3);
      for (let k = 0; k < m; k++) prism(ctx, rectPts(x + (a ? 0 : k * 2.6), y + (a ? k * 2.6 : 0), a ? 1 : 0, a ? 0 : 1, 6, 2.4), 0, 2.6, cols[(n + k) % cols.length], '#f4f7fa');
      break;
    }
    case 'pipes': {
      for (let k = 0; k < 3; k++) { const yy = y - k * 0.55; ctx.fillStyle = '#7f8a94'; ctx.fillRect(x - 7, yy - 1.1 * K - k * 0.9 * K, 14, 0.9 * K); ctx.fillStyle = '#f4f7fa'; ctx.fillRect(x - 7, yy - 1.1 * K - k * 0.9 * K - 0.12, 14, 0.22); ctx.fillStyle = '#4e575f'; ctx.beginPath(); ctx.ellipse(x + 7, yy - 0.65 * K - k * 0.9 * K, 0.25, 0.42, 0, 0, 7); ctx.fill(); }
      break;
    }
    case 'scrap': {
      for (let k = 0; k < 9; k++) { ctx.fillStyle = ['#7b4a35', '#5e5a55', '#9a5a3a', '#6d6f72'][k % 4]; ctx.fillRect(x + (r(k) - 0.5) * 6, y - r(k + 20) * 1.6 * K - 0.4, 0.5 + r(k + 40) * 1.6, 0.3 + r(k + 60) * 0.5); }
      ctx.fillStyle = '#f4f7fa'; for (let k = 0; k < 6; k++) ctx.fillRect(x + (r(k + 80) - 0.5) * 5, y - r(k + 90) * 1.4 * K - 0.5, 0.8, 0.12);
      break;
    }
    case 'crane': { // gantry crane over a yard
      const L = 14, H = 7 * K;
      ctx.fillStyle = '#d8a430';
      for (const dx of [-L / 2, L / 2]) { ctx.fillRect(x + dx - 0.25, y - H, 0.5, H); ctx.fillRect(x + dx - 0.25, y - 3 - H, 0.5, H); }
      ctx.fillRect(x - L / 2 - 0.5, y - H - 0.5, L + 1, 0.6); ctx.fillRect(x - L / 2 - 0.5, y - 3 - H - 0.5, L + 1, 0.6);
      ctx.fillStyle = '#f4f7fa'; ctx.fillRect(x - L / 2 - 0.5, y - H - 0.62, L + 1, 0.14);
      ctx.fillStyle = '#4d5359'; ctx.fillRect(x - 1 + (r(3) - 0.5) * 8, y - H - 1.5, 2, 1.4);
      break;
    }
  }
}
function bench(ctx, x, y, n) {
  ctx.fillStyle = '#6a4b35'; ctx.fillRect(x - 0.9, y - 0.5 * K, 1.8, 0.16); ctx.fillRect(x - 0.9, y - 0.9 * K, 1.8, 0.12);
  ctx.fillStyle = '#f4f7fa'; ctx.fillRect(x - 0.9, y - 0.55 * K, 1.8, 0.07);
  ctx.fillStyle = '#3d3d3d'; ctx.fillRect(x - 0.8, y - 0.45 * K, 0.08, 0.45 * K); ctx.fillRect(x + 0.72, y - 0.45 * K, 0.08, 0.45 * K);
}

// Kryvyi Rih circus: a glass drum (a dark lower floor, a white band, two storeys of glazing behind thin mullions) under
// a wide saucer roof, red letters ЦИРК on its front rim. emi: the night layer, the glazing lit from inside
function drawCircus(ctx, c, emi) {
  const { x, y, R } = c, Rr = R + 3.2, ZW = 12, ZR = 13, ZT = 14.2;
  const arc = (r, z, a0, a1, n = 40) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([x + Math.cos(a) * r, y + Math.sin(a) * r - z * K]); } return o; };
  const band = (r0, z0, r1, z1, a0 = 0, a1 = Math.PI) => { const A = arc(r0, z0, a0, a1), B = arc(r1, z1, a0, a1).reverse(); ctx.beginPath(); ctx.moveTo(A[0][0], A[0][1]); for (const p of A) ctx.lineTo(p[0], p[1]); for (const p of B) ctx.lineTo(p[0], p[1]); ctx.closePath(); };
  ctx.save();
  if (emi) {
    ctx.fillStyle = 'rgba(255,214,150,.55)'; band(R, 0.4, R, 3.6); ctx.fill();
    ctx.fillStyle = 'rgba(255,224,170,.42)'; band(R, 5.2, R, ZW - 0.3); ctx.fill();
    const h = ctx.createRadialGradient(x, y - Rr * 0.8 - ZT * K - 2.6, 1, x, y - Rr * 0.8 - ZT * K - 2.6, 10); h.addColorStop(0, 'rgba(255,60,50,.35)'); h.addColorStop(1, 'rgba(255,60,50,0)');
    ctx.fillStyle = h; ctx.fillRect(x - 10, y - Rr * 0.8 - ZT * K - 12.6, 20, 20); // the lit letters face the avenue: only their red glow shows this side
    ctx.restore(); return;
  }
  ctx.fillStyle = '#2f3a44'; band(R, 0, R, 4); ctx.fill(); // the ground floor glazing
  ctx.fillStyle = '#e8edf1'; band(R, 4, R, 5.2, 0.35, 2.4); ctx.fill(); // the white band over the entrance
  ctx.fillStyle = '#3e5f78'; band(R, 4, R, 5.2, 0, 0.35); ctx.fill(); band(R, 4, R, 5.2, 2.4, Math.PI); ctx.fill();
  const g = ctx.createLinearGradient(x - R, 0, x + R, 0); g.addColorStop(0, '#4f7088'); g.addColorStop(0.55, '#8fb0c4'); g.addColorStop(1, '#3d5b72');
  ctx.fillStyle = g; band(R, 5.2, R, ZW); ctx.fill(); // two storeys of glass
  ctx.strokeStyle = 'rgba(225,232,238,.75)'; ctx.lineWidth = 0.12; ctx.beginPath();
  for (let a = 0.06; a < Math.PI; a += 0.085) { const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R; ctx.moveTo(px, py - 0.2 * K); ctx.lineTo(px, py - ZW * K); }
  for (const z of [2, 8.6]) { const A = arc(R, z, 0, Math.PI); ctx.moveTo(A[0][0], A[0][1]); for (const p of A) ctx.lineTo(p[0], p[1]); }
  ctx.stroke();
  ctx.fillStyle = '#3b4046'; band(R, ZW, Rr, ZR); ctx.fill(); // the soffit under the overhang
  ctx.fillStyle = '#b9c0c7'; band(Rr, ZR, Rr, ZT); ctx.fill(); // the rim
  ctx.fillStyle = '#eef3f8'; ctx.beginPath(); ctx.arc(x, y - ZT * K, Rr, 0, Math.PI * 2); ctx.fill(); // snow on the saucer
  const d = ctx.createRadialGradient(x - Rr * 0.2, y - ZT * K - Rr * 0.25, Rr * 0.1, x, y - ZT * K, Rr); d.addColorStop(0, 'rgba(255,255,255,.6)'); d.addColorStop(1, 'rgba(150,165,185,.35)');
  ctx.fillStyle = d; ctx.beginPath(); ctx.arc(x, y - ZT * K, Rr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a2a28'; letters(ctx, x, y - Rr * 0.8, ZT, true); // on the north rim, turned to the avenue
  ctx.restore();
}
function drawCone(ctx, c, z0) { // a shallow round roof: snow rings rising to a lantern
  const h = 2.6, n = 14;
  for (let i = 0; i <= n; i++) { const t = i / n, r = c.R * (1 - t * 0.92), z = z0 + h * t; ctx.fillStyle = i % 4 === 0 && i < n ? '#e3e9ef' : '#f2f5f8'; ctx.beginPath(); ctx.ellipse(c.x, c.y - z * K, r, r, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#9aa6b2'; ctx.beginPath(); ctx.ellipse(c.x, c.y - (z0 + h) * K, c.R * 0.08, c.R * 0.08, 0, 0, Math.PI * 2); ctx.fill();
}
function letters(ctx, x, y, z, back) { // ЦИРК on posts over the rim; back: they face the avenue to the north, so we see them from behind
  ctx.save(); ctx.translate(x, y - z * K - 2.6); ctx.font = '700 3px "DejaVu Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = 15; for (let i = 0; i < 4; i++) { const lx = -w / 2 + (i + 0.5) * w / 4; ctx.fillRect(lx - 0.06, 1.4, 0.12, 1.2);
    if (back) { ctx.save(); ctx.translate(lx, 0); ctx.scale(-1, 1); ctx.fillText('КРИЦ'[i], 0, 0); ctx.restore(); } else ctx.fillText('ЦИРК'[i], lx, 0); }
  ctx.restore();
}
