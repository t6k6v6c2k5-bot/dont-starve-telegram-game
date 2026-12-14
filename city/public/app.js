import { generateWorld, hashStr, TILE, W, H, CX, CY, PUBLIC } from './world.js';

const params = new URLSearchParams(location.search);
const VIDEO = params.has('video');          // clean 9:16 frame for recording
const TIMELAPSE = params.has('timelapse');  // city grows from 0 to N
const DEMO = parseInt(params.get('demo') || '0', 10); // fake residents for previews
const TL_SECONDS = parseFloat(params.get('seconds') || '20');

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
if (VIDEO) document.body.classList.add('video');
const T = TILE;

// ---------------------------------------------------------------- Telegram
const tg = window.Telegram && window.Telegram.WebApp;
if (tg && tg.initData) { tg.ready(); tg.expand(); }

// ---------------------------------------------------------------- small helpers
function rnd(...k) { return (hashStr(k.join(':')) % 100000) / 100000; } // stable pseudo-random
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
}
function hsvToRgb(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

// ---------------------------------------------------------------- assets
const manifest = await (await fetch('assets/manifest.json')).json();
const images = {};
await Promise.all(Object.entries(manifest).map(([k, v]) => new Promise(res => {
  const im = new Image(); im.onload = res; im.onerror = res; im.src = v.image; images[k] = im;
})));
const frame = (sheet, key) => manifest[sheet].frames[key];
// world px per atlas px for each sheet
const SCALE = { houses: 0.55, buildings: 0.62, decor: 0.42, vehicles: 0.24, market: 0.3, farmhouse: 0.3, icons: 1 };
const SHEET_OF = {};
for (const sheet of Object.keys(SCALE)) for (const k of Object.keys(manifest[sheet].frames)) SHEET_OF[k] = sheet;

// black silhouettes for cast shadows
const silhouettes = {};
for (const sheet of Object.keys(SCALE)) {
  const im = images[sheet], c = mkCanvas(im.width, im.height), g = c.getContext('2d');
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  silhouettes[sheet] = c;
}

// roof colour variants of the houses atlas (only red/orange roofs, only the upper part of each house)
const ROOF_VARIANTS = [null, { h: 212, s: 0.42, v: 0.95 }, { h: 118, s: 0.4, v: 0.88 }, { h: 0, s: 0.06, v: 0.72 }, { h: 28, s: 0.62, v: 0.78 }, { h: 350, s: 0.75, v: 0.9 }];
const houseAtlases = ROOF_VARIANTS.map(v => {
  if (!v) return images.houses;
  const im = images.houses, c = mkCanvas(im.width, im.height), g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  for (const key of ['house2', 'house3', 'house6']) {
    const [fx, fy, fw, fh] = frame('houses', key);
    for (let y = fy; y < fy + fh * 0.58; y++) for (let x = fx; x < fx + fw; x++) {
      const i = (y * c.width + x) * 4;
      if (px[i + 3] < 20) continue;
      const [h, s, val] = rgbToHsv(px[i], px[i + 1], px[i + 2]);
      if (!((h > 345 || h < 28) && s > 0.38 && val > 0.22)) continue;
      const [r, gg, b] = hsvToRgb(v.h, Math.min(1, s * v.s), Math.min(1, val * v.v));
      px[i] = r; px[i + 1] = gg; px[i + 2] = b;
    }
  }
  g.putImageData(d, 0, 0);
  return c;
});

function spriteSize(key, scale = 1) { const sheet = SHEET_OF[key], f = frame(sheet, key), s = SCALE[sheet] * scale; return [f[2] * s, f[3] * s]; }
// x,y = bottom centre in world px
function drawSprite(key, x, y, o = {}) {
  const sheet = SHEET_OF[key], f = frame(sheet, key), s = (o.scale || 1) * SCALE[sheet];
  const w = f[2] * s, h = f[3] * s;
  const img = sheet === 'houses' && o.variant ? houseAtlases[o.variant] : images[sheet];
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (o.flip) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, f[0], f[1], f[2], f[3], -w / 2, y - h, w, h); ctx.restore(); }
  else ctx.drawImage(img, f[0], f[1], f[2], f[3], x - w / 2, y - h, w, h);
  ctx.globalAlpha = 1;
}
// sun from the upper left: shadows fall to the right, leaning back onto the ground
function drawShadow(key, x, y, o = {}) {
  const sheet = SHEET_OF[key], f = frame(sheet, key), s = (o.scale || 1) * SCALE[sheet];
  const w = f[2] * s, h = f[3] * s;
  if (o.cast !== false) {
  ctx.save();
  ctx.translate(x, y - 1);
  ctx.globalAlpha = o.alpha != null ? o.alpha : 0.24;
  ctx.transform(1, 0, -0.55, 0.3, 0, 0);
  if (o.flip) ctx.scale(-1, 1);
  ctx.drawImage(silhouettes[sheet], f[0], f[1], f[2], f[3], -w / 2, -h, w, h);
  ctx.restore();
  }
  // soft contact shadow
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(x + w * 0.06, y - 1, w * 0.46, Math.max(3, w * 0.11), 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

const THIN = new Set(['lamp', 'signpost', 'mailbox', 'bin', 'crane', 'fence']);

// ---------------------------------------------------------------- world
const world = generateWorld();
const { ground, road, avenue, plots, publics, decor, highways, blocks } = world;
const blockByKey = new Map(blocks.map(b => [b.key, b]));
const plotIndex = new Map(plots.map((p, i) => [p, i]));
const isWaterT = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const g = ground[y * W + x]; return g === 'water' || g === 'deepwater'; };

// ---- which part of the city is built: grows outward from the centre with the population
let developed = new Set();          // block keys
let roadVisible = new Uint8Array(W * H);
let pop = 0;
function computeDevelopment(occupiedPlots, population) {
  let R = 0.15;
  for (const p of occupiedPlots) if (p.cdist != null) R = Math.max(R, p.cdist + 0.07);
  const dev = new Set();
  for (const b of blocks) {
    if (b.kind === 'public') { if (b.unlock <= population) dev.add(b.key); }
    else if (b.dist <= R) dev.add(b.key);
  }
  return dev;
}
function applyDevelopment(dev) {
  const changed = [];
  for (const k of dev) if (!developed.has(k)) changed.push(k);
  for (const k of developed) if (!dev.has(k)) changed.push(k);
  if (!changed.length && developed.size) return false;
  developed = dev;
  const rv = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (road[i] >= 2 || avenue[i]) rv[i] = road[i];
  for (const k of dev) {
    const b = blockByKey.get(k);
    for (let x = b.x0 - 1; x <= b.x0 + 6; x++) { rv[(b.y0 - 1) * W + x] = road[(b.y0 - 1) * W + x] || 1; rv[(b.y0 + 4) * W + x] = road[(b.y0 + 4) * W + x] || 1; }
    for (let y = b.y0 - 1; y <= b.y0 + 4; y++) { rv[y * W + b.x0 - 1] = road[y * W + b.x0 - 1] || 1; rv[y * W + b.x0 + 6] = road[y * W + b.x0 + 6] || 1; }
  }
  roadVisible = rv;
  // drop cached ground around changed blocks
  for (const k of changed) {
    const b = blockByKey.get(k);
    for (let cy = Math.floor((b.y0 - 2) / CHUNK); cy <= Math.floor((b.y0 + 5) / CHUNK); cy++)
      for (let cx = Math.floor((b.x0 - 2) / CHUNK); cx <= Math.floor((b.x0 + 7) / CHUNK); cx++) { chunksHi.delete(cx + ',' + cy); chunksLo.delete(cx + ',' + cy); }
  }
  return true;
}
const rv = (x, y) => x >= 0 && y >= 0 && x < W && y < H ? roadVisible[y * W + x] : 0;

// ---------------------------------------------------------------- ground (pre-rendered chunks)
const CHUNK = 16;
const chunksHi = new Map(), chunksLo = new Map();
const HI = 1.5, LO = 0.45, HI_MAX = 36;

// large-scale colour variation so grass never looks like a repeated tile
const tint = mkCanvas(W, H);
{
  const g = tint.getContext('2d'), d = g.createImageData(W, H);
  const n = (x, y) => (Math.sin(x * 0.13 + Math.sin(y * 0.07) * 2) + Math.sin(y * 0.11 + Math.cos(x * 0.05) * 2) + Math.sin((x + y) * 0.21)) / 3;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, v = n(x, y) + (rnd(x, y, 'tn') - 0.5) * 0.25, gr = ground[y * W + x];
    const grass = gr === 'grass' || gr === 'flowers' || gr === 'forest';
    if (v > 0) { d.data[i] = 214; d.data[i + 1] = 226; d.data[i + 2] = 120; } else { d.data[i] = 22; d.data[i + 1] = 62; d.data[i + 2] = 24; }
    d.data[i + 3] = grass ? Math.min(255, Math.abs(v) * 150) : 0;
  }
  g.putImageData(d, 0, 0);
}

function tileImg(c, key, X, Y, x, y, free) {
  const f = frame('tiles', key), h = hashStr(x + ',' + y);
  c.save(); c.translate(X + T / 2, Y + T / 2);
  if (free) c.rotate((h & 3) * Math.PI / 2);
  c.scale(h & 4 ? -1 : 1, free && h & 8 ? -1 : 1);
  c.drawImage(images.tiles, f[0] + 1, f[1] + 1, f[2] - 2, f[3] - 2, -T / 2 - 0.6, -T / 2 - 0.6, T + 1.2, T + 1.2);
  c.restore();
}

const COL = {
  asphalt: '#5d6168', highway: '#4a4e55', curb: '#a39a86', walk: '#d9d1bf', walkLine: 'rgba(120,104,80,.22)',
  lawn: '#7fa955', lot: '#8fab5e', dirt: '#ad8a5c', dirtDark: '#8e6e46', mark: 'rgba(255,255,255,.88)', yellow: '#f1c232',
};

function drawRoadTile(c, x, y) {
  const t = rv(x, y), X = x * T, Y = y * T;
  const n = { N: rv(x, y - 1) > 0, S: rv(x, y + 1) > 0, E: rv(x + 1, y) > 0, W: rv(x - 1, y) > 0 };
  const cnt = n.N + n.S + n.E + n.W, horiz = n.E && n.W && !n.N && !n.S, vert = n.N && n.S && !n.E && !n.W;
  const water = isWaterT(x, y);
  if (t === 3) { // village dirt road
    c.fillStyle = COL.dirt; c.fillRect(X, Y, T, T);
    c.fillStyle = 'rgba(255,240,200,.18)';
    if (horiz || n.E || n.W) c.fillRect(X, Y + 12, T, 8);
    if (vert || n.N || n.S) c.fillRect(X + 12, Y, 8, T);
    c.fillStyle = COL.dirtDark;
    for (let k = 0; k < 7; k++) c.fillRect(X + rnd(x, y, k, 'dx') * 30, Y + rnd(x, y, k, 'dy') * 30, 2, 1.5);
    c.fillStyle = 'rgba(70,110,40,.55)';
    if (!n.N) c.fillRect(X, Y, T, 3); if (!n.S) c.fillRect(X, Y + T - 3, T, 3);
    if (!n.W) c.fillRect(X, Y, 3, T); if (!n.E) c.fillRect(X + T - 3, Y, 3, T);
  } else {
    c.fillStyle = t === 2 ? COL.highway : COL.asphalt; c.fillRect(X, Y, T, T);
    // asphalt grain
    for (let k = 0; k < 10; k++) { c.fillStyle = k & 1 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; c.fillRect(X + rnd(x, y, k, 'a') * 31, Y + rnd(x, y, k, 'b') * 31, 1.5, 1.5); }
    // edges where the road ends
    c.fillStyle = 'rgba(0,0,0,.28)';
    if (!n.N) c.fillRect(X, Y, T, 1.5); if (!n.S) c.fillRect(X, Y + T - 1.5, T, 1.5);
    if (!n.W) c.fillRect(X, Y, 1.5, T); if (!n.E) c.fillRect(X + T - 1.5, Y, 1.5, T);
    if (t === 2) {
      c.fillStyle = 'rgba(255,255,255,.7)';
      if (!n.N) c.fillRect(X, Y + 3, T, 1); if (!n.S) c.fillRect(X, Y + T - 4, T, 1);
      if (!n.W) c.fillRect(X + 3, Y, 1, T); if (!n.E) c.fillRect(X + T - 4, Y, 1, T);
      c.fillStyle = COL.yellow;
      if (horiz) { c.fillRect(X, Y + 14.5, T, 1); c.fillRect(X, Y + 16.5, T, 1); }
      if (vert) { c.fillRect(X + 14.5, Y, 1, T); c.fillRect(X + 16.5, Y, 1, T); }
    } else {
      c.fillStyle = COL.mark;
      if (horiz) { c.fillRect(X + 3, Y + 15.25, 10, 1.5); c.fillRect(X + 19, Y + 15.25, 10, 1.5); }
      if (vert) { c.fillRect(X + 15.25, Y + 3, 1.5, 10); c.fillRect(X + 15.25, Y + 19, 1.5, 10); }
      // zebra crossings next to junctions
      const junction = (ax, ay) => { const m = (rv(ax, ay - 1) > 0) + (rv(ax, ay + 1) > 0) + (rv(ax + 1, ay) > 0) + (rv(ax - 1, ay) > 0); return rv(ax, ay) && m >= 3; };
      c.fillStyle = 'rgba(255,255,255,.82)';
      if (horiz) for (const [jx, ox] of [[x - 1, 2], [x + 1, 21]]) if (junction(jx, y)) for (let k = 0; k < 6; k++) c.fillRect(X + ox, Y + 2.5 + k * 4.8, 9, 2.4);
      if (vert) for (const [jy, oy] of [[y - 1, 2], [y + 1, 21]]) if (junction(x, jy)) for (let k = 0; k < 6; k++) c.fillRect(X + 2.5 + k * 4.8, Y + oy, 2.4, 9);
    }
    if (cnt >= 3) { c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(X + 4, Y + 4, T - 8, T - 8); }
  }
  if (water) { // bridge parapets
    const along = n.N || n.S ? (n.E || n.W ? 'h' : 'v') : 'h';
    c.fillStyle = '#cfc8ba';
    if (along === 'h') { c.fillRect(X, Y, T, 3); c.fillRect(X, Y + T - 3, T, 3); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(X, Y + T, T, 4); }
    else { c.fillRect(X, Y, 3, T); c.fillRect(X + T - 3, Y, 3, T); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(X + T, Y, 4, T); }
  }
}

function paved(c, x, y, w, h, color, step = 8) {
  c.fillStyle = color; c.fillRect(x, y, w, h);
  c.strokeStyle = COL.walkLine; c.lineWidth = 0.6; c.beginPath();
  for (let k = x + step; k < x + w; k += step) { c.moveTo(k, y); c.lineTo(k, y + h); }
  for (let k = y + step; k < y + h; k += step) { c.moveTo(x, k); c.lineTo(x + w, k); }
  c.stroke();
}

function drawBlockGround(c, b) {
  const X0 = b.x0 * T, Y0 = b.y0 * T, BW = 6 * T, BH = 4 * T, I = 6;
  paved(c, X0, Y0, BW, BH, COL.walk);
  c.strokeStyle = COL.curb; c.lineWidth = 1.6; c.strokeRect(X0 + 0.8, Y0 + 0.8, BW - 1.6, BH - 1.6);
  const ix = X0 + I, iy = Y0 + I, iw = BW - 2 * I, ih = BH - 2 * I;
  if (b.kind === 'public') {
    paved(c, ix, iy, iw, ih, b.publicKey === 'townhall' ? '#d7c7a6' : '#cbc3b3', b.publicKey === 'townhall' ? 12 : 10);
    if (['shop', 'gas', 'factory', 'cafe'].includes(b.publicKey)) { // parking bays
      c.fillStyle = 'rgba(255,255,255,.7)';
      for (let k = 0; k < 7; k++) c.fillRect(ix + 8 + k * 24, iy + ih - 22, 1.5, 16);
    }
    if (b.publicKey === 'townhall') { c.fillStyle = 'rgba(160,120,80,.35)'; c.beginPath(); c.arc(ix + iw / 2, iy + ih / 2, 30, 0, 7); c.fill(); }
    return;
  }
  c.fillStyle = b.kind === 'park' ? '#70a845' : COL.lawn; c.fillRect(ix, iy, iw, ih);
  if (b.kind === 'park') {
    c.fillStyle = '#ddcfa9';
    c.fillRect(ix, iy + ih / 2 - 4, iw, 8); c.fillRect(ix + iw / 2 - 4, iy, 8, ih);
    c.beginPath(); c.arc(ix + iw / 2, iy + ih / 2, 14, 0, 7); c.fill();
    c.strokeStyle = '#3f6b25'; c.lineWidth = 3; c.strokeRect(ix + 1.5, iy + 1.5, iw - 3, ih - 3);
    return;
  }
  // vacant lots: dry grass with a few dirt patches (occupied lots get drawn on top every frame)
  for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
    const lx = X0 + k * 2 * T, ly = Y0 + r * 2 * T, key = b.key + r + k;
    c.fillStyle = COL.lot; c.fillRect(lx + (k === 0 ? I : 1), ly + (r === 0 ? I : 1), 2 * T - (k === 0 ? I : 1) - (k === 2 ? I : 1), 2 * T - (r === 0 ? I : 1) - (r === 1 ? I : 1));
    // overgrown meadow: grass tufts and wild flowers
    for (let d = 0; d < 16; d++) {
      const tx = lx + 8 + rnd(key, d, 'x') * 48, ty = ly + 8 + rnd(key, d, 'y') * 48;
      c.strokeStyle = d % 3 ? 'rgba(70,110,40,.55)' : 'rgba(190,200,120,.6)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(tx - 2, ty - 3); c.lineTo(tx, ty); c.lineTo(tx + 2, ty - 3); c.moveTo(tx, ty); c.lineTo(tx, ty - 4); c.stroke();
      if (d % 5 === 0) { c.fillStyle = ['#f2e8c9', '#f2c94c', '#d98bd9'][d % 3]; c.fillRect(tx + 3, ty - 2, 1.6, 1.6); }
    }
  }
}

function buildChunk(cx, cy, S) {
  const size = CHUNK * T, cv = mkCanvas(size * S, size * S), c = cv.getContext('2d');
  c.setTransform(S, 0, 0, S, -cx * size * S, -cy * size * S);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  const x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = Math.min(W, x0 + CHUNK), y1 = Math.min(H, y0 + CHUNK);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const g = ground[y * W + x];
    const key = g === 'plaza' ? 'grass' : g;
    tileImg(c, key, x * T, y * T, x, y, key === 'grass' || key === 'flowers' || key === 'water' || key === 'deepwater' || key === 'forest' || key === 'sand');
  }
  // soft colour variation across the map
  c.globalAlpha = 0.5;
  c.drawImage(tint, x0 - 1, y0 - 1, CHUNK + 2, CHUNK + 2, (x0 - 1) * T + T / 2, (y0 - 1) * T + T / 2, (CHUNK + 2) * T, (CHUNK + 2) * T);
  c.globalAlpha = 1;
  // shoreline foam
  c.fillStyle = 'rgba(255,255,255,.22)';
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!isWaterT(x, y)) continue;
    if (!isWaterT(x - 1, y)) c.fillRect(x * T, y * T, 3, T);
    if (!isWaterT(x + 1, y)) c.fillRect(x * T + T - 3, y * T, 3, T);
  }
  for (const b of blocks) {
    if (!developed.has(b.key)) continue;
    if (b.x0 + 7 < x0 || b.x0 - 1 > x1 || b.y0 + 5 < y0 || b.y0 - 1 > y1) continue;
    drawBlockGround(c, b);
  }
  for (let y = Math.max(0, y0 - 1); y < Math.min(H, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x < Math.min(W, x1 + 1); x++) if (rv(x, y)) drawRoadTile(c, x, y);
  return cv;
}
function getChunk(cx, cy, hi) {
  const k = cx + ',' + cy, map = hi ? chunksHi : chunksLo;
  let ch = map.get(k);
  if (ch) { if (hi) { map.delete(k); map.set(k, ch); } return ch; }
  ch = buildChunk(cx, cy, hi ? HI : LO);
  map.set(k, ch);
  if (hi && map.size > HI_MAX) map.delete(map.keys().next().value);
  return ch;
}

// ---------------------------------------------------------------- residents & houses
const HOUSE_NAMES = { house1: 'Хижина', house2: 'Коттедж', house3: 'Дом с садом', house4: 'Таунхаус', house5: 'Многоэтажка', house6: 'Вилла' };
const STYLE = {
  downtown: [[4, 3, 4, 2], [4, 3, 5], [5, 4], [5, 5, 4], [5, 6], [6]],
  city: [[2, 2, 3], [2, 3], [3, 4], [4, 5], [5, 6], [6]],
  village: [[1, 1, 2], [2], [3], [3], [6], [6]],
};
function houseKey(r, p) {
  const opts = STYLE[p.style || 'city'][Math.max(1, Math.min(6, r.l)) - 1];
  return 'house' + opts[hashStr(r.u) % opts.length];
}

let state = { pop: 0, budget: 0, residents: [], events: [], jobs: {} };
let byName = new Map();

function fakeState(n) {
  const syll = ['ka', 'ri', 'mo', 'an', 'na', 'li', 'sa', 'ver', 'ol', 'ya', 'dim', 'tim', 'zo', 'ma', 'ks', 'art'];
  const residents = [];
  for (let i = 0; i < n; i++) {
    let u = '';
    const len = 2 + Math.floor(rnd(i, 'l') * 2);
    for (let k = 0; k < len; k++) u += syll[Math.floor(rnd(i, k) * syll.length)];
    u += rnd(i, 'sep') < 0.4 ? '_' + Math.floor(rnd(i, 'n') * 99) : '';
    const level = 1 + Math.min(5, Math.floor(rnd(i, 'lv') ** 1.6 * 6 * (1.1 - i / (n + 1))));
    residents.push({ u, p: i, l: level, j: ['shop', 'cafe', 'townhall', 'bank', 'factory', 'barn'][i % 6], c: Math.floor(rnd(i, 'c') * 500), t: Date.now() - (n - i) * 3600e3, a: 1 });
  }
  return { pop: n, budget: n * 37, residents, events: [], jobs: Object.fromEntries(PUBLIC.map(p => [p.key, p.name])) };
}
async function loadState() {
  if (DEMO) { setState(fakeState(DEMO)); return; }
  try {
    const r = await fetch('/api/state', { cache: 'no-store' });
    if (r.ok) setState(await r.json());
  } catch (e) { console.warn('state', e); }
}
function setState(s) {
  state = s;
  byName = new Map(s.residents.map(r => [r.u.toLowerCase(), r]));
  rebuildStatics();
  updateHud();
}

// colour variants of the grey resident sprite
const HAIR = ['#3b2a20', '#6b4423', '#c99a5b', '#e8d28a', '#1f1f24', '#a33b2b', '#8c8c94', '#d86fa0'];
const CLOTH = ['#d9534f', '#3e7cc9', '#4caf50', '#f0ad4e', '#8e5ec9', '#2bb3a8', '#e9e2cf', '#33415c', '#e0679b', '#7a5230'];
const tinted = new Map();
function residentSheet(name) {
  const h = hashStr(name), key = (h % HAIR.length) + ':' + ((h >>> 8) % CLOTH.length);
  let cv = tinted.get(key);
  if (cv) return cv;
  const img = images.resident, m = manifest.resident;
  cv = mkCanvas(img.width, img.height);
  const c = cv.getContext('2d'); c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, cv.width, cv.height), px = d.data;
  const hair = hexRgb(HAIR[h % HAIR.length]), cloth = hexRgb(CLOTH[(h >>> 8) % CLOTH.length]);
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 10) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b), lum = (r + g + b) / 3;
    if (sat > 28 || lum < 70) continue; // skin, outline, shoes stay
    const y = ((i / 4) / cv.width | 0) % m.frameH;
    const col = y < m.frameH * 0.4 ? hair : cloth, k = lum / 200;
    px[i] = Math.min(255, col[0] * k); px[i + 1] = Math.min(255, col[1] * k); px[i + 2] = Math.min(255, col[2] * k);
  }
  c.putImageData(d, 0, 0);
  tinted.set(key, cv);
  return cv;
}

// ---------------------------------------------------------------- statics (sorted by y)
let statics = [];
let houses = [];
let lots = [];          // occupied / building lots drawn on the ground each frame
const appear = new Map(); // plot index -> time it appeared (pop animation)
function plotPos(p) { return { x: (p.tx + 1) * T, y: (p.ty + 2) * T - (p.style === 'village' ? 3 : (p.row === 0 ? 4 : 8)) }; }
function rebuildStatics() {
  const visible = TIMELAPSE ? shownCount() : Infinity;
  const residents = state.residents.filter(r => r.p < visible && plots[r.p]);
  pop = TIMELAPSE ? residents.length : state.pop;
  applyDevelopment(computeDevelopment(residents.map(r => plots[r.p]), pop));

  houses = residents.map(r => {
    const p = plots[r.p], pos = plotPos(p), h = hashStr(r.u + '#' + r.p);
    return { r, plot: p, x: pos.x, y: pos.y, key: houseKey(r, p), variant: h % ROOF_VARIANTS.length, flip: (h >> 4) & 1 };
  });
  statics = [];
  for (const d of decor) {
    if (d.block && !developed.has(d.block)) continue;
    if (d.wild && developed.has(d.wild)) continue;
    statics.push({ kind: 'decor', key: d.key, x: d.x, y: d.y, lamp: d.lamp, scale: d.scale || 1, flip: hashStr(d.x + ':' + d.y) & 1 });
  }
  for (const p of publics) {
    if (p.unlock > pop) continue;
    if (p.village != null && pop < 6) continue; // villages wake up with the first village resident
    statics.push({ kind: 'public', key: p.key, name: p.name, x: p.x, y: p.y, scale: 1 });
  }
  for (const h of houses) statics.push({ kind: 'house', scale: 1, ...h });
  lots = houses.map(h => ({ plot: h.plot, built: true }));
  // the next plots are construction sites
  const used = new Set(residents.map(r => r.p));
  let cranes = 0;
  for (let i = 0; i < plots.length && cranes < 2; i++) {
    if (used.has(i)) continue;
    const p = plots[i], pos = plotPos(p);
    statics.push({ kind: 'decor', key: 'crane', x: pos.x, y: pos.y, scale: 0.85 });
    lots.push({ plot: p, built: false });
    cranes++;
  }
  statics.sort((a, b) => a.y - b.y);
}

// yard of an occupied lot: lawn, hedge or fence, little flower beds, a garden path
function drawLot(l) {
  const p = l.plot, X = p.tx * T, Y = p.ty * T;
  if (p.style === 'village') {
    const x = X + 1, y = Y + 2, w = 2 * T - 2, h = 2 * T - 4;
    ctx.fillStyle = l.built ? '#86ae5a' : COL.dirt; ctx.fillRect(x, y, w, h);
    if (l.built) { // wooden fence
      ctx.strokeStyle = '#7a5631'; ctx.lineWidth = 1.6; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#5e4024';
      for (let k = 0; k <= 8; k++) { ctx.fillRect(x + k * (w - 2) / 8, y - 1, 1.6, 3); ctx.fillRect(x + k * (w - 2) / 8, y + h - 2, 1.6, 3); }
    }
    return;
  }
  const b = blockByKey.get(p.block), I = 6;
  const x0 = X + (p.tx === b.x0 ? I : 1), x1 = X + 2 * T - (p.tx + 2 === b.x0 + 6 ? I : 1);
  const y0 = Y + (p.row === 0 ? I : 1), y1 = Y + 2 * T - (p.row === 1 ? I : 1);
  if (!l.built) {
    ctx.fillStyle = COL.dirt; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = 'rgba(240,200,60,.9)'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2; ctx.strokeRect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4); ctx.setLineDash([]);
    return;
  }
  const h = hashStr(p.tx + ',' + p.ty);
  ctx.fillStyle = h & 1 ? '#86ae5a' : '#80a956'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // mowing stripes
  ctx.fillStyle = 'rgba(255,255,230,.035)';
  for (let k = x0 + 4; k < x1; k += 8) ctx.fillRect(k, y0, 4, y1 - y0);
  // hedge on the sides that face neighbours
  ctx.strokeStyle = 'rgba(52,96,36,.75)'; ctx.lineWidth = 1.8; ctx.beginPath();
  if (p.row === 0) { ctx.moveTo(x0 + 1, y0 + 10); ctx.lineTo(x0 + 1, y1 - 1); ctx.lineTo(x1 - 1, y1 - 1); ctx.lineTo(x1 - 1, y0 + 10); }
  else { ctx.moveTo(x0 + 1, y1 - 10); ctx.lineTo(x0 + 1, y0 + 1); ctx.lineTo(x1 - 1, y0 + 1); ctx.lineTo(x1 - 1, y1 - 10); }
  ctx.stroke();
  // garden path to the sidewalk
  ctx.fillStyle = '#d8ccb0';
  const cxp = (X + T) - 3;
  if (p.row === 0) ctx.fillRect(cxp, y0 - 1, 6, 16); else ctx.fillRect(cxp, y1 - 15, 6, 16);
  // flower beds
  const FL = ['#e2574c', '#f2c94c', '#f2f2f2', '#c86dd7', '#f29b4c'];
  for (let k = 0; k < 4; k++) {
    const fx = x0 + 4 + rnd(h, k, 'x') * (x1 - x0 - 8), fy = (p.row === 0 ? y1 - 6 : y0 + 4) + rnd(h, k, 'y') * 3;
    ctx.fillStyle = '#4f8a2e'; ctx.fillRect(fx - 1.5, fy - 1.5, 5, 4);
    ctx.fillStyle = FL[(h + k) % FL.length]; ctx.fillRect(fx, fy - 1, 2, 2);
  }
}

// ---------------------------------------------------------------- traffic
const cars = [];
const CAR_TYPES = ['car', 'car', 'truck', 'bus', 'car', 'tractor'];
highways.forEach((path, hi) => {
  if (path.length < 4) return;
  for (let k = 0; k < 3; k++) cars.push({ path, t: (k / 3) * path.length, speed: 2.2 + ((hi * 7 + k * 3) % 5) * 0.35, type: CAR_TYPES[(hi + k) % CAR_TYPES.length], dir: k % 2 ? 1 : -1, city: false });
});
for (const [ax, ay, len] of [[CX, CY, 'h'], [CX, CY, 'v'], [CX - 14, CY, 'v'], [CX + 14, CY, 'v']]) {
  for (let s = 0; s < 3; s++) {
    const path = [];
    if (len === 'h') for (let x = CX - 60; x <= CX + 60; x++) { if (avenue[ay * W + x]) path.push([x, ay]); }
    else for (let y = CY - 50; y <= CY + 50; y++) { if (avenue[y * W + ax]) path.push([ax, y]); }
    if (path.length > 10) cars.push({ path, t: s * path.length / 3, speed: 2.4 + s * 0.5, type: ['car', 'car', 'bus', 'truck'][(s + ax) % 4], dir: s % 2 ? 1 : -1, city: true });
  }
}
function carPos(car, time) {
  const L = car.path.length - 1;
  let s = (car.t + time * car.speed * car.dir) % (2 * L); if (s < 0) s += 2 * L;
  const forward = s < L, u = forward ? s : 2 * L - s;
  const i = Math.min(L - 1, Math.floor(u)), f = u - i;
  const a = car.path[i], b = car.path[i + 1];
  let dx = b[0] - a[0], dy = b[1] - a[1];
  if (!forward) { dx = -dx; dy = -dy; }
  const dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
  const lane = 7;
  const ox = dir === 'down' ? -lane : dir === 'up' ? lane : 0, oy = dir === 'right' ? lane : dir === 'left' ? -lane : 0;
  const x = (a[0] + (b[0] - a[0]) * f + 0.5) * T + ox, y = (a[1] + (b[1] - a[1]) * f + 0.5) * T + oy + 6;
  return { x, y, dir, visible: rv(Math.floor(x / T), Math.floor((y - 6) / T)) > 0 };
}

// ---------------------------------------------------------------- clouds
const clouds = Array.from({ length: 9 }, (_, i) => ({ x: rnd(i, 'cx') * W * T, y: rnd(i, 'cy') * H * T, r: 180 + rnd(i, 'cr') * 220, v: 6 + rnd(i, 'cv') * 8 }));

// ---------------------------------------------------------------- camera
const cam = { x: CX * T, y: CY * T, z: 1 };
let dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize); resize();
const minZoom = () => Math.max(innerWidth / (W * T), innerHeight / (H * T));
function clampCam() {
  cam.z = Math.max(minZoom(), Math.min(4, cam.z));
  const hw = innerWidth / 2 / cam.z, hh = innerHeight / 2 / cam.z;
  cam.x = Math.max(hw, Math.min(W * T - hw, cam.x));
  cam.y = Math.max(hh, Math.min(H * T - hh, cam.y));
}
const toWorld = (sx, sy) => ({ x: cam.x + (sx - innerWidth / 2) / cam.z, y: cam.y + (sy - innerHeight / 2) / cam.z });
let flight = null;
function flyTo(x, y, z, ms = 1200) { flight = { from: { ...cam }, to: { x, y, z }, start: performance.now(), ms }; }

const pointers = new Map();
let dragMoved = 0, pinchStart = null;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragMoved = 0; flight = null; });
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p) return;
  if (pointers.size === 1) {
    cam.x -= (e.clientX - p.x) / cam.z; cam.y -= (e.clientY - p.y) / cam.z;
    dragMoved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
  }
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (!pinchStart) pinchStart = { d, z: cam.z };
    cam.z = pinchStart.z * d / pinchStart.d; dragMoved = 99;
  }
  clampCam();
});
canvas.addEventListener('pointerup', e => {
  if (pointers.size === 1 && dragMoved < 6) onTap(e.clientX, e.clientY);
  pointers.delete(e.pointerId); if (pointers.size < 2) pinchStart = null;
});
canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); pinchStart = null; });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const before = toWorld(e.clientX, e.clientY);
  cam.z *= Math.exp(-e.deltaY * 0.0015); clampCam();
  const after = toWorld(e.clientX, e.clientY);
  cam.x += before.x - after.x; cam.y += before.y - after.y; clampCam(); flight = null;
}, { passive: false });

// ---------------------------------------------------------------- selection / search
let selected = null;
function onTap(sx, sy) {
  const p = toWorld(sx, sy);
  let hit = null;
  for (const h of houses) {
    const [w, hh] = spriteSize(h.key);
    if (p.x > h.x - w / 2 && p.x < h.x + w / 2 && p.y > h.y - hh && p.y < h.y + 4) if (!hit || h.y > hit.y) hit = h;
  }
  if (hit) select(hit.r.u); else closeCard();
}
function select(name, fly = true) {
  const r = byName.get(String(name).toLowerCase().replace(/^@/, ''));
  if (!r || !plots[r.p]) return false;
  selected = r;
  const pos = plotPos(plots[r.p]);
  if (fly) flyTo(pos.x, pos.y - 20, Math.max(cam.z, 2.2));
  showCard(r);
  history.replaceState(null, '', '?u=' + encodeURIComponent(r.u) + (DEMO ? '&demo=' + DEMO : ''));
  return true;
}
function showCard(r) {
  const p = plots[r.p];
  const days = Math.max(0, Math.floor((Date.now() - r.t) / 864e5));
  $('card-name').textContent = '@' + r.u;
  $('card-home').textContent = HOUSE_NAMES[houseKey(r, p)] + ' · ур. ' + r.l + ' · ' + p.area;
  $('card-job').textContent = state.jobs[r.j] || r.j || '—';
  $('card-coins').textContent = r.c.toLocaleString('ru');
  $('card-days').textContent = days === 0 ? 'новосёл' : days + ' дн. в городе';
  $('card-status').textContent = r.a ? '' : 'Уехал(а) из города — дом пустует';
  $('card-ig').href = 'https://instagram.com/' + encodeURIComponent(r.u);
  $('card').hidden = false;
}
function closeCard() { selected = null; $('card').hidden = true; }
$('card-close').onclick = closeCard;
$('search').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (q && !select(q)) toast('Жителя @' + q.replace(/^@/, '') + ' пока нет в городе');
});
$('zin').onclick = () => flyTo(cam.x, cam.y, cam.z * 1.6, 300);
$('zout').onclick = () => flyTo(cam.x, cam.y, cam.z / 1.6, 300);
$('home').onclick = () => flyTo(CX * T, CY * T, 1.2, 900);
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 2600); }
function updateHud() {
  $('pop').textContent = pop.toLocaleString('ru');
  $('budget').textContent = Math.floor(state.budget).toLocaleString('ru');
  const ev = state.events && state.events[0];
  $('news').textContent = ev ? ev[1] : (state.pop ? 'Город растёт: ' + state.pop + ' жителей' : 'Город ждёт первых жителей');
}

// ---------------------------------------------------------------- timelapse
const tlStart = performance.now() + 800;
function shownCount() {
  const total = state.residents.length;
  const k = Math.max(0, Math.min(1, (performance.now() - tlStart) / (TL_SECONDS * 1000)));
  return Math.floor(total * (k * k * (3 - 2 * k)));
}
let lastShown = -1;

// ---------------------------------------------------------------- render loop
function nightAmount() {
  if (params.get('time') === 'day') return 0;
  if (params.get('time') === 'night') return 1;
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  if (h >= 7 && h <= 18) return 0;
  if (h > 18 && h < 21) return (h - 18) / 3;
  if (h >= 5 && h < 7) return (7 - h) / 2;
  return 1;
}
let darkLayer = null;
const worldTransform = () => ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (innerWidth / 2 - cam.x * cam.z), dpr * (innerHeight / 2 - cam.y * cam.z));

function frameLoop(now) {
  const time = now / 1000;
  if (flight) {
    const k = Math.min(1, (now - flight.start) / flight.ms), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    cam.x = flight.from.x + (flight.to.x - flight.from.x) * e;
    cam.y = flight.from.y + (flight.to.y - flight.from.y) * e;
    cam.z = flight.from.z * Math.pow(flight.to.z / flight.from.z, e);
    if (k >= 1) flight = null;
  }
  if (TIMELAPSE) {
    const n = shownCount();
    if (n !== lastShown) {
      for (let i = Math.max(0, lastShown); i < n; i++) appear.set(i, now);
      lastShown = n; rebuildStatics(); updateHud();
    }
    const k = Math.min(1, Math.max(0, (now - tlStart) / (TL_SECONDS * 1000)));
    cam.x = CX * T + 40; cam.y = CY * T - 30;
    cam.z = 2.3 * Math.pow((VIDEO ? 0.75 : 0.5) / 2.3, k * k * (3 - 2 * k));
  }
  clampCam();
  const z = cam.z;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#5a8f3c'; ctx.fillRect(0, 0, innerWidth, innerHeight);
  worldTransform();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';

  const v = { x0: cam.x - innerWidth / 2 / z, y0: cam.y - innerHeight / 2 / z, x1: cam.x + innerWidth / 2 / z, y1: cam.y + innerHeight / 2 / z };
  const cs = CHUNK * T, hi = z * dpr > 0.8;
  for (let cy = Math.max(0, Math.floor(v.y0 / cs)); cy <= Math.min(Math.ceil(H / CHUNK) - 1, Math.floor(v.y1 / cs)); cy++)
    for (let cx = Math.max(0, Math.floor(v.x0 / cs)); cx <= Math.min(Math.ceil(W / CHUNK) - 1, Math.floor(v.x1 / cs)); cx++)
      ctx.drawImage(getChunk(cx, cy, hi), cx * cs, cy * cs, cs, cs);

  // water shimmer
  if (z > 0.5) {
    ctx.fillStyle = '#fff';
    for (let y = Math.max(0, Math.floor(v.y0 / T)); y <= Math.min(H - 1, Math.floor(v.y1 / T)); y++)
      for (let x = Math.max(0, Math.floor(v.x0 / T)); x <= Math.min(W - 1, Math.floor(v.x1 / T)); x++) {
        if (!isWaterT(x, y) || rv(x, y)) continue;
        for (let k = 0; k < 2; k++) {
          const ph = rnd(x, y, k, 'w') * 6.28, a = Math.max(0, Math.sin(time * 1.6 + ph));
          ctx.globalAlpha = a * 0.35;
          ctx.fillRect(x * T + 4 + rnd(x, y, k, 'q') * 20 + Math.sin(time + ph) * 2, y * T + 6 + rnd(x, y, k, 'r') * 20, 7, 1.2);
        }
      }
    ctx.globalAlpha = 1;
  }

  // yards
  for (const l of lots) {
    const p = l.plot;
    if ((p.tx + 2) * T < v.x0 || p.tx * T > v.x1 || (p.ty + 2) * T < v.y0 || p.ty * T > v.y1) continue;
    drawLot(l);
  }

  const pad = 160;
  const inView = o => !(o.x < v.x0 - pad || o.x > v.x1 + pad || o.y < v.y0 - 20 || o.y > v.y1 + pad);
  // cast shadows first so they never cover a building
  if (z > 0.4) for (const o of statics) {
    if (!inView(o)) continue;
    drawShadow(o.key, o.x, o.y, { scale: o.scale, flip: o.flip, alpha: o.kind === 'decor' ? 0.18 : 0.26, cast: !THIN.has(o.key) });
  }
  const lamps = [];
  let pin = null;
  for (const o of statics) {
    if (!inView(o)) continue;
    if (o.kind === 'house') {
      const t0 = appear.get(o.r.p);
      let scale = 1;
      if (t0 != null) { const k = Math.min(1, (now - t0) / 500); scale = k < 1 ? Math.max(0.05, 1 + Math.sin(k * Math.PI) * 0.18 - (1 - k) * 0.9) : 1; }
      drawSprite(o.key, o.x, o.y, { scale, alpha: o.r.a ? 1 : 0.45, variant: o.variant, flip: o.flip });
      if (selected === o.r) pin = { x: o.x, y: o.y - spriteSize(o.key)[1] + 2 };
    } else {
      drawSprite(o.key, o.x, o.y, { scale: o.scale, flip: o.kind === 'decor' && o.key !== 'crane' && o.key !== 'lamp' ? o.flip : 0 });
      if (o.lamp) lamps.push(o);
    }
  }
  if (pin) drawSprite('pin', pin.x, pin.y + Math.sin(time * 5) * 3, { scale: 0.26 });

  // traffic
  if (z > 0.35) for (const car of cars) {
    const p = carPos(car, time);
    if (!p.visible || p.x < v.x0 - 40 || p.x > v.x1 + 40 || p.y < v.y0 - 40 || p.y > v.y1 + 40) continue;
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(p.x + 3, p.y - 1, p.dir === 'left' || p.dir === 'right' ? 13 : 8, 4, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    drawSprite(car.type + '_' + p.dir, p.x, p.y);
  }

  // residents walking on the sidewalks
  if (z > 0.55) {
    const m = manifest.resident, fw = m.frameW, fh = m.frameH;
    let drawn = 0;
    for (const h of houses) {
      if (!h.r.a || drawn > 500) continue;
      const p = h.plot, seed = hashStr(h.r.u);
      const ph = (seed % 628) / 100, sp = 0.22 + (seed % 7) * 0.035;
      let x, y;
      if (p.style === 'village') {
        const center = p.tx + 1, amp = 5;
        x = (center + Math.sin(time * sp + ph) * amp) * T; y = (p.streetY + 0.85) * T;
      } else {
        const b = blockByKey.get(p.block), x0 = b.x0 * T + 4, x1 = (b.x0 + 6) * T - 4, mid = (x0 + x1) / 2;
        x = mid + Math.sin(time * sp + ph) * (x1 - x0) / 2;
        y = p.row === 0 ? b.y0 * T + 5.5 : (b.y0 + 4) * T - 0.5;
      }
      if (x < v.x0 - 20 || x > v.x1 + 20 || y < v.y0 - 20 || y > v.y1 + 40) continue;
      const vel = Math.cos(time * sp + ph), row = vel > 0 ? 2 : 1, fr = Math.floor(time * 7 + seed) % 4;
      ctx.globalAlpha = 0.25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x + 1, y, 5, 1.8, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.drawImage(residentSheet(h.r.u), fr * fw, row * fh, fw, fh, x - 6, y - 18, 12, 18);
      drawn++;
    }
  }

  // drifting cloud shadows
  ctx.fillStyle = '#0d1a10';
  for (const c of clouds) {
    const x = ((c.x + time * c.v) % (W * T + 800)) - 400;
    if (x + c.r < v.x0 || x - c.r > v.x1 || c.y + c.r < v.y0 || c.y - c.r > v.y1) continue;
    const g = ctx.createRadialGradient(x, c.y, c.r * 0.1, x, c.y, c.r);
    g.addColorStop(0, 'rgba(10,25,15,.13)'); g.addColorStop(1, 'rgba(10,25,15,0)');
    ctx.fillStyle = g; ctx.fillRect(x - c.r, c.y - c.r, c.r * 2, c.r * 2);
  }

  // night: a dark layer with pools of light cut out around lamps and windows
  const night = nightAmount();
  if (night > 0) {
    if (!darkLayer || darkLayer.width !== canvas.width || darkLayer.height !== canvas.height) darkLayer = mkCanvas(canvas.width, canvas.height);
    const d = darkLayer.getContext('2d');
    d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, darkLayer.width, darkLayer.height);
    d.fillStyle = `rgba(8,12,38,${0.74 * night})`; d.fillRect(0, 0, darkLayer.width, darkLayer.height);
    d.setTransform(dpr * z, 0, 0, dpr * z, dpr * (innerWidth / 2 - cam.x * z), dpr * (innerHeight / 2 - cam.y * z));
    d.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => { const g = d.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(x - r, y - r, 2 * r, 2 * r); };
    for (const l of lamps) hole(l.x, l.y - 6, 52, 0.85);
    for (const h of houses) if (h.r.a && h.x > v.x0 - 60 && h.x < v.x1 + 60 && h.y > v.y0 - 60 && h.y < v.y1 + 60) hole(h.x, h.y - 14, 30, 0.55);
    for (const o of statics) if (o.kind === 'public' && inView(o)) hole(o.x, o.y - 20, 70, 0.6);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(darkLayer, 0, 0);
    worldTransform();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lamps) {
      const lx = l.x, ly = l.y - 36 * (l.scale || 1);
      const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 16);
      g.addColorStop(0, `rgba(255,214,140,${0.9 * night})`); g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g; ctx.fillRect(lx - 16, ly - 16, 32, 32);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // colour grade + vignette
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = `rgba(255,214,150,${0.35 * (1 - night)})`; ctx.fillRect(0, 0, innerWidth, innerHeight);
  ctx.globalCompositeOperation = 'source-over';
  const vg = ctx.createRadialGradient(innerWidth / 2, innerHeight / 2, Math.min(innerWidth, innerHeight) * 0.45, innerWidth / 2, innerHeight / 2, Math.hypot(innerWidth, innerHeight) * 0.62);
  vg.addColorStop(0, 'rgba(20,15,5,0)'); vg.addColorStop(1, 'rgba(20,15,5,.32)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, innerWidth, innerHeight);

  // labels
  ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  const showAll = z >= 1.6 && !VIDEO;
  let labels = 0;
  for (const h of houses) {
    if (!(showAll || h.r === selected)) continue;
    const sx = (h.x - cam.x) * z + innerWidth / 2, sy = (h.y - cam.y) * z + innerHeight / 2 + 10;
    if (sx < -50 || sx > innerWidth + 50 || sy < -20 || sy > innerHeight + 20 || labels++ > 250) continue;
    const t = '@' + h.r.u, w = ctx.measureText(t).width + 10;
    ctx.fillStyle = h.r === selected ? 'rgba(220,60,60,.92)' : 'rgba(20,24,30,.62)';
    ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 9, w, 16, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(t, sx, sy + 3);
  }
  requestAnimationFrame(frameLoop);
}

// ---------------------------------------------------------------- start
await loadState();
if (!TIMELAPSE) {
  const startName = params.get('u') || (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param);
  cam.z = 1.4;
  if (startName && select(startName, false)) { const pos = plotPos(plots[selected.p]); cam.x = pos.x; cam.y = pos.y - 20; cam.z = 2.4; }
  setInterval(loadState, 60000);
}
$('loading').remove();
requestAnimationFrame(frameLoop);
window.__city = { state: () => state, select, flyTo, cam };
