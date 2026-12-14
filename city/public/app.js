import { generateWorld, roadPiece, hashStr, TILE, W, H, CX, CY, PUBLIC, VILLAGES } from './world.js';

const params = new URLSearchParams(location.search);
const VIDEO = params.has('video');          // clean 9:16 frame for recording
const TIMELAPSE = params.has('timelapse');  // city grows from 0 to N
const DEMO = parseInt(params.get('demo') || '0', 10); // fake residents for previews
const TL_SECONDS = parseFloat(params.get('seconds') || '20');

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
if (VIDEO) document.body.classList.add('video');

// ---------------------------------------------------------------- Telegram
const tg = window.Telegram && window.Telegram.WebApp;
if (tg && tg.initData) { tg.ready(); tg.expand(); }

// ---------------------------------------------------------------- assets
const manifest = await (await fetch('assets/manifest.json')).json();
const images = {};
await Promise.all(Object.entries(manifest).map(([k, v]) => new Promise(res => {
  const im = new Image(); im.onload = res; im.onerror = res; im.src = v.image; images[k] = im;
})));
function frame(sheet, key) { return manifest[sheet].frames[key]; }
// world px per atlas px for each sheet
const SCALE = { houses: 0.55, buildings: 0.62, decor: 0.42, vehicles: 0.24, market: 0.3, farmhouse: 0.3 };
const SHEET_OF = {};
for (const sheet of ['houses', 'buildings', 'decor', 'vehicles', 'market', 'farmhouse', 'icons']) {
  for (const k of Object.keys(manifest[sheet].frames)) SHEET_OF[k] = sheet;
}
function drawSprite(key, x, y, opts = {}) { // x,y = bottom centre in world px
  const sheet = SHEET_OF[key]; const f = frame(sheet, key);
  const s = (opts.scale || 1) * (SCALE[sheet] || 1);
  const w = f[2] * s, h = f[3] * s;
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  ctx.drawImage(images[sheet], f[0], f[1], f[2], f[3], x - w / 2, y - h, w, h);
  ctx.globalAlpha = 1;
  return { x: x - w / 2, y: y - h, w, h };
}
function spriteSize(key) { const sheet = SHEET_OF[key]; const f = frame(sheet, key); return [f[2] * SCALE[sheet], f[3] * SCALE[sheet]]; }

// ---------------------------------------------------------------- world
const world = generateWorld();
const { ground, road, plots, publics, decor, highways } = world;

// ground is pre-rendered in 16x16-tile chunks
const CHUNK = 16;
const chunks = new Map();
function tileImg(key) { return frame('tiles', key); }
function drawTile(c, key, px, py, rot = 0) {
  const f = tileImg(key);
  c.save(); c.translate(px + TILE / 2, py + TILE / 2); c.rotate(rot * Math.PI / 2);
  c.drawImage(images.tiles, f[0], f[1], f[2], f[3], -TILE / 2 - 0.5, -TILE / 2 - 0.5, TILE + 1, TILE + 1);
  c.restore();
}
const isRoad = (x, y) => x >= 0 && y >= 0 && x < W && y < H && road[y * W + x] > 0;
const isWaterT = (x, y) => { const g = ground[y * W + x]; return g === 'water' || g === 'deepwater'; };
function buildChunk(cx, cy) {
  const cv = document.createElement('canvas'); cv.width = cv.height = CHUNK * TILE;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = true;
  for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
    const x = cx * CHUNK + tx, y = cy * CHUNK + ty;
    if (x >= W || y >= H) continue;
    const g = ground[y * W + x], px = tx * TILE, py = ty * TILE;
    drawTile(c, g === 'flowers' ? 'flowers' : g, px, py);
    const r = road[y * W + x];
    if (!r) continue;
    const n = { N: isRoad(x, y - 1), S: isRoad(x, y + 1), E: isRoad(x + 1, y), W: isRoad(x - 1, y) };
    if (isWaterT(x, y)) { drawTile(c, 'bridge', px, py, (n.N || n.S) && !(n.E || n.W) ? 1 : 0); continue; }
    const piece = roadPiece(n);
    if (r === 2 && piece.sprite === 'road_v') drawTile(c, 'highway_v', px, py, piece.rot);
    else drawTile(c, piece.sprite, px, py, piece.rot);
  }
  return cv;
}
function getChunk(cx, cy) {
  const k = cx + ',' + cy;
  let ch = chunks.get(k);
  if (!ch) { ch = buildChunk(cx, cy); chunks.set(k, ch); }
  return ch;
}

// ---------------------------------------------------------------- residents
const LEVEL_NAMES = ['', 'Хижина', 'Коттедж', 'Дом с садом', 'Таунхаус', 'Многоэтажка', 'Вилла'];
let state = { pop: 0, budget: 0, residents: [], events: [], jobs: {} };
let byName = new Map();

function fakeState(n) {
  const syll = ['ka', 'ri', 'mo', 'an', 'na', 'li', 'sa', 'ver', 'ol', 'ya', 'dim', 'tim', 'zo', 'ma', 'ks', 'art'];
  const residents = [];
  const rnd = (i, k) => (hashStr(i + ':' + k) % 1000) / 1000;
  for (let i = 0; i < n; i++) {
    let u = '';
    const len = 2 + Math.floor(rnd(i, 'l') * 2);
    for (let k = 0; k < len; k++) u += syll[Math.floor(rnd(i, k) * syll.length)];
    u += rnd(i, 'sep') < 0.4 ? '_' + Math.floor(rnd(i, 'n') * 99) : '';
    const level = 1 + Math.min(5, Math.floor(rnd(i, 'lv') ** 2 * 6 * (1 - i / (n + 1)) + (i < 10 ? 2 : 0)));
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
  cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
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
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }

// ---------------------------------------------------------------- statics (sorted by y)
let statics = [];
let houses = []; // {r, plot, x, y, box}
const appear = new Map(); // plot index -> time it appeared (pop animation)
function plotPos(p) { return { x: (p.tx + 1) * TILE, y: (p.ty + 2) * TILE - 3 }; }
function rebuildStatics() {
  const visiblePop = TIMELAPSE ? shownCount() : state.residents.length;
  houses = [];
  for (const r of state.residents) {
    const p = plots[r.p];
    if (!p || r.p >= visiblePop && TIMELAPSE) continue;
    const pos = plotPos(p);
    houses.push({ r, plot: p, x: pos.x, y: pos.y, key: 'house' + Math.max(1, Math.min(6, r.l)) });
  }
  statics = [];
  for (const d of decor) statics.push({ kind: 'decor', key: d.key, x: d.x, y: d.y, lamp: d.lamp });
  const pop = TIMELAPSE ? visiblePop : state.pop;
  for (const p of publics) {
    if (p.unlock > pop) continue;
    if (p.village != null && pop < 6) continue; // villages wake up after the first village resident
    statics.push({ kind: 'public', key: p.key, name: p.name, x: p.x, y: p.y });
  }
  for (const h of houses) statics.push({ kind: 'house', ...h });
  // next plots under construction
  const used = new Set(state.residents.map(r => r.p));
  let cranes = 0;
  for (let i = 0; i < plots.length && cranes < 3; i++) {
    if (used.has(i) && (!TIMELAPSE || i < visiblePop)) continue;
    const pos = plotPos(plots[i]);
    statics.push({ kind: 'decor', key: 'crane', x: pos.x, y: pos.y });
    cranes++;
  }
  statics.sort((a, b) => a.y - b.y);
}

// ---------------------------------------------------------------- traffic
const cars = [];
const CAR_TYPES = ['car', 'car', 'truck', 'bus', 'car', 'tractor'];
highways.forEach((path, hi) => {
  if (path.length < 4) return;
  for (let k = 0; k < 3; k++) cars.push({ path, t: (k / 3) * path.length, speed: 2.2 + ((hi * 7 + k * 3) % 5) * 0.35, type: CAR_TYPES[(hi + k) % CAR_TYPES.length], dir: k % 2 ? 1 : -1 });
});
// a few cars driving along long city avenues
for (let k = -4; k <= 4; k += 2) {
  const y = CY + k * 5;
  let x0 = CX, x1 = CX;
  while (isRoad(x0 - 1, y)) x0--;
  while (isRoad(x1 + 1, y)) x1++;
  if (x1 - x0 < 10) continue;
  const path = []; for (let x = x0; x <= x1; x++) path.push([x, y]);
  cars.push({ path, t: Math.abs(k * 7) % path.length, speed: 3, type: k % 4 ? 'car' : 'bus', dir: k > 0 ? 1 : -1 });
}
function carPos(car, time) {
  const L = car.path.length - 1;
  let s = (car.t + time * car.speed * car.dir) % (2 * L); if (s < 0) s += 2 * L;
  const forward = s < L; const u = forward ? s : 2 * L - s;
  const i = Math.min(L - 1, Math.floor(u)), f = u - i;
  const a = car.path[i], b = car.path[i + 1];
  let dx = b[0] - a[0], dy = b[1] - a[1];
  if (!forward) { dx = -dx; dy = -dy; }
  const dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
  // keep to the right-hand lane
  const lane = 6;
  const ox = dir === 'down' ? -lane : dir === 'up' ? lane : 0, oy = dir === 'right' ? lane : dir === 'left' ? -lane : 0;
  return { x: (a[0] + (b[0] - a[0]) * f + 0.5) * TILE + ox, y: (a[1] + (b[1] - a[1]) * f + 0.5) * TILE + oy + 8, dir };
}

// ---------------------------------------------------------------- camera
const cam = { x: CX * TILE, y: CY * TILE, z: 1 };
let dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize); resize();
const minZoom = () => Math.max(innerWidth / (W * TILE), innerHeight / (H * TILE));
function clampCam() {
  cam.z = Math.max(minZoom(), Math.min(4, cam.z));
  const hw = innerWidth / 2 / cam.z, hh = innerHeight / 2 / cam.z;
  cam.x = Math.max(hw, Math.min(W * TILE - hw, cam.x));
  cam.y = Math.max(hh, Math.min(H * TILE - hh, cam.y));
}
const toWorld = (sx, sy) => ({ x: cam.x + (sx - innerWidth / 2) / cam.z, y: cam.y + (sy - innerHeight / 2) / cam.z });
let flight = null;
function flyTo(x, y, z, ms = 1200) { flight = { from: { ...cam }, to: { x, y, z }, start: performance.now(), ms }; }

// pointer: drag, wheel, pinch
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
const endPointer = e => {
  if (pointers.size === 1 && dragMoved < 6) onTap(e.clientX, e.clientY);
  pointers.delete(e.pointerId); if (pointers.size < 2) pinchStart = null;
};
canvas.addEventListener('pointerup', endPointer);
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
  if (!r) return false;
  selected = r;
  const p = plots[r.p];
  if (fly && p) { const pos = plotPos(p); flyTo(pos.x, pos.y - 20, Math.max(cam.z, 2.2)); }
  showCard(r);
  history.replaceState(null, '', '?u=' + encodeURIComponent(r.u) + (DEMO ? '&demo=' + DEMO : ''));
  return true;
}
function showCard(r) {
  const p = plots[r.p];
  const days = Math.max(0, Math.floor((Date.now() - r.t) / 864e5));
  $('card-name').textContent = '@' + r.u;
  $('card-home').textContent = LEVEL_NAMES[r.l] + (p ? ' · ' + p.area : '');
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
  if (!q) return;
  if (!select(q)) { toast('Жителя @' + q.replace(/^@/, '') + ' пока нет в городе'); }
});
$('zin').onclick = () => { flyTo(cam.x, cam.y, cam.z * 1.6, 300); };
$('zout').onclick = () => { flyTo(cam.x, cam.y, cam.z / 1.6, 300); };
$('home').onclick = () => flyTo(CX * TILE, CY * TILE, 1, 900);
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 2600); }

function updateHud() {
  $('pop').textContent = (TIMELAPSE ? shownCount() : state.pop).toLocaleString('ru');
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
    // camera slowly pulls back as the city grows
    const k = Math.min(1, Math.max(0, (now - tlStart) / (TL_SECONDS * 1000)));
    cam.x = CX * TILE; cam.y = CY * TILE - 40;
    cam.z = 2.4 * Math.pow((VIDEO ? 0.62 : 0.45) / 2.4, k);
  }
  clampCam();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#5a8f3c'; ctx.fillRect(0, 0, innerWidth, innerHeight);
  ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (innerWidth / 2 - cam.x * cam.z), dpr * (innerHeight / 2 - cam.y * cam.z));
  ctx.imageSmoothingEnabled = cam.z < 2.5;

  const v = { x0: cam.x - innerWidth / 2 / cam.z, y0: cam.y - innerHeight / 2 / cam.z, x1: cam.x + innerWidth / 2 / cam.z, y1: cam.y + innerHeight / 2 / cam.z };
  const cs = CHUNK * TILE;
  for (let cy = Math.max(0, Math.floor(v.y0 / cs)); cy <= Math.min(Math.ceil(H / CHUNK) - 1, Math.floor(v.y1 / cs)); cy++)
    for (let cx = Math.max(0, Math.floor(v.x0 / cs)); cx <= Math.min(Math.ceil(W / CHUNK) - 1, Math.floor(v.x1 / cs)); cx++)
      ctx.drawImage(getChunk(cx, cy), cx * cs, cy * cs);

  // static objects, back to front
  const pad = 140;
  const lamps = [];
  let pin = null;
  for (const o of statics) {
    if (o.x < v.x0 - pad || o.x > v.x1 + pad || o.y < v.y0 - 20 || o.y > v.y1 + pad) continue;
    if (o.kind === 'house') {
      const t0 = appear.get(o.r.p);
      let scale = 1;
      if (t0 != null) { const k = Math.min(1, (now - t0) / 450); scale = k < 1 ? 0.2 + 0.8 * (1 + Math.sin(k * Math.PI * 1.25) * 0.25 * (1 - k)) * k : 1; }
      drawSprite(o.key, o.x, o.y, { scale, alpha: o.r.a ? 1 : 0.5 });
      if (selected && selected === o.r) pin = { x: o.x, y: o.y - spriteSize(o.key)[1] + 2 };
    } else {
      drawSprite(o.key, o.x, o.y);
      if (o.lamp) lamps.push(o);
    }
  }

  if (pin) drawSprite('pin', pin.x, pin.y + Math.sin(time * 5) * 3, { scale: 0.26 });

  // traffic
  if (cam.z > 0.35) for (const car of cars) {
    const p = carPos(car, time);
    if (p.x < v.x0 - 40 || p.x > v.x1 + 40 || p.y < v.y0 - 40 || p.y > v.y1 + 40) continue;
    drawSprite(car.type + '_' + p.dir, p.x, p.y);
  }

  // walking residents
  if (cam.z > 0.55) {
    const m = manifest.resident, fw = m.frameW, fh = m.frameH;
    let drawn = 0;
    for (const h of houses) {
      if (!h.r.a || drawn > 500) continue;
      const p = h.plot, seed = hashStr(h.r.u);
      const center = p.tx + 1, amp = Math.max(1, Math.min(center - p.minX, p.maxX - center) - 0.5);
      const ph = (seed % 628) / 100, sp = 0.25 + (seed % 7) * 0.04;
      const x = (center + Math.sin(time * sp + ph) * amp) * TILE, y = (p.streetY + 0.8) * TILE;
      if (x < v.x0 - 20 || x > v.x1 + 20 || y < v.y0 - 20 || y > v.y1 + 40) continue;
      const vel = Math.cos(time * sp + ph);
      const row = vel > 0 ? 2 : 1, fr = Math.floor(time * 7 + seed) % 4;
      ctx.drawImage(residentSheet(h.r.u), fr * fw, row * fh, fw, fh, x - 6, y - 18, 12, 18);
      drawn++;
    }
  }

  // night
  const night = nightAmount();
  if (night > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = `rgba(14,20,58,${0.5 * night})`; ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (innerWidth / 2 - cam.x * cam.z), dpr * (innerHeight / 2 - cam.y * cam.z));
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lamps) {
      const g = ctx.createRadialGradient(l.x, l.y - 36, 2, l.x, l.y - 36, 46);
      g.addColorStop(0, `rgba(255,200,110,${0.55 * night})`); g.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g; ctx.fillRect(l.x - 46, l.y - 82, 92, 92);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // labels (screen space)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  const showAll = cam.z >= 1.5 && !VIDEO;
  let labels = 0;
  for (const h of houses) {
    if (!(showAll || h.r === selected)) continue;
    const sx = (h.x - cam.x) * cam.z + innerWidth / 2, sy = (h.y - cam.y) * cam.z + innerHeight / 2 + 12;
    if (sx < -50 || sx > innerWidth + 50 || sy < -20 || sy > innerHeight + 20 || labels++ > 250) continue;
    const t = '@' + h.r.u, w = ctx.measureText(t).width + 10;
    ctx.fillStyle = h.r === selected ? 'rgba(220,60,60,.92)' : 'rgba(20,24,30,.66)';
    ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 9, w, 16, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(t, sx, sy + 3);
  }
  requestAnimationFrame(frameLoop);
}

// ---------------------------------------------------------------- start
await loadState();
if (!TIMELAPSE) {
  const startName = params.get('u') || (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param);
  cam.z = 1;
  if (!(startName && select(startName, false))) clampCam();
  else { const p = plots[selected.p], pos = plotPos(p); cam.x = pos.x; cam.y = pos.y - 20; cam.z = 2.4; }
  setInterval(loadState, 60000);
}
$('loading').remove();
requestAnimationFrame(frameLoop);
window.__city = { state: () => state, select, flyTo, cam };
