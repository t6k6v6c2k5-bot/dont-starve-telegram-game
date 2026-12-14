// Pixel Kryvyi Rih: the real city from OpenStreetMap in a winter pixel style.
// Followers of the Instagram account live in its flats; zoom in to see them at home.
import { LM_PAD, drawClockDial } from './kr/landmarks.js';
import { drawOfficer, drawBelaz, drawRailCar } from './kr/vehicles.js';
import { drawLiftGate } from './kr/industry.js';
import { catenaryOf, drawCatPole, drawCatWires } from './kr/catenary.js';
import { controllersOf, signsOf, drawSignalPole, drawSign, onCarriageway } from './kr/traffic.js';
import { loadMeta, MAP_BASE, getTile, requestTile, tileState, tilesIn, hash, homeFor, requestHomes, pointAt } from './kr/data.js';
import { K, mkCanvas, drawGround, drawBuilding, wallHeight, drawTree, treeType, chimneyOf, pointInRing, loadTextures, loadSprites, groundProp, TALL, inPath } from './kr/draw.js';
import { drawAircraft, drawStand, drawStall, marketStalls } from './kr/scenery.js';
import {
  Life, Snowfall, setPeopleSheet, drawCar, drawCarLights, drawTram, drawParkedCar, drawSnowman, drawLamp, drawStack, drawWalker,
  drawKid, drawGrannies, drawBall, drawFx, drawSmoke, drawFirework, roomImage, drawRoomOnWall,
} from './kr/life.js';

const params = new URLSearchParams(location.search);
const VIDEO = params.has('video');
const TIMELAPSE = params.has('timelapse');
const DEMO = parseInt(params.get('demo') || '0', 10);
const TL_SECONDS = parseFloat(params.get('seconds') || '20');
const BAKE = params.has('bake');
const SNOW = params.has('snow') ? parseFloat(params.get('snow')) : 0.8;

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
if (VIDEO) document.body.classList.add('video');
const tg = window.Telegram && window.Telegram.WebApp;
if (tg && tg.initData) { tg.ready(); tg.expand(); }

// ---------------------------------------------------------------- boot
const meta = await loadMeta();
await Promise.all([loadTextures(MAP_BASE), loadSprites(MAP_BASE)]);
const MW = meta.w, MH = meta.h, [CX, CY] = meta.center;
const manifest = await fetch('assets/manifest.json').then(r => r.json());
const peopleImg = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = manifest.resident.image; });
if (peopleImg) setPeopleSheet(peopleImg, manifest.resident);

// ---------------------------------------------------------------- time of day (Kyiv)
function kyivHour() {
  const s = new Date().toLocaleString('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit', hour12: false });
  const [h, m] = s.split(':').map(Number);
  return h + m / 60;
}
function nightAmount() {
  const t = params.get('time');
  if (t === 'day') return 0; if (t === 'night') return 1; if (t === 'dusk') return 0.6;
  if (t === 'tl') { const k = Math.max(0, Math.min(1, (tlK - 0.62) / 0.2)); return k * k * (3 - 2 * k); }
  const h = kyivHour();
  if (h >= 8.6 && h <= 15.2) return 0;
  if (h > 15.2 && h < 17) return (h - 15.2) / 1.8;
  if (h >= 6.6 && h < 8.6) return (8.6 - h) / 2;
  return 1;
}

// ---------------------------------------------------------------- camera (metres; z = css px per metre)
const cam = { x: CX, y: CY, z: 3 };
const MAXZ = 26;
let dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize); resize();
const minZoom = () => Math.min(innerWidth / MW, innerHeight / MH) * 0.95;
function clampCam() {
  cam.z = Math.max(minZoom(), Math.min(MAXZ, cam.z));
  cam.x = Math.max(0, Math.min(MW, cam.x)); cam.y = Math.max(0, Math.min(MH, cam.y));
}
const toWorld = (sx, sy) => ({ x: cam.x + (sx - innerWidth / 2) / cam.z, y: cam.y + (sy - innerHeight / 2) / cam.z });
let flight = null;
function flyTo(x, y, z, ms = 1400) { flight = { from: { ...cam }, to: { x, y, z }, start: performance.now(), ms }; }

const pointers = new Map();
let dragMoved = 0, pinchStart = null;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragMoved = 0; flight = null; });
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p) return;
  if (pointers.size === 1) { cam.x -= (e.clientX - p.x) / cam.z; cam.y -= (e.clientY - p.y) / cam.z; dragMoved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); }
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (!pinchStart) pinchStart = { d, z: cam.z };
    cam.z = pinchStart.z * d / pinchStart.d; dragMoved = 99;
  }
  clampCam();
});
canvas.addEventListener('pointerup', e => { if (pointers.size === 1 && dragMoved < 6) onTap(e.clientX, e.clientY); pointers.delete(e.pointerId); if (pointers.size < 2) pinchStart = null; });
canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); pinchStart = null; });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const before = toWorld(e.clientX, e.clientY);
  cam.z *= Math.exp(-e.deltaY * 0.0015); clampCam();
  const after = toWorld(e.clientX, e.clientY);
  cam.x += before.x - after.x; cam.y += before.y - after.y; clampCam(); flight = null;
}, { passive: false });

// ---------------------------------------------------------------- residents
let state = { pop: 0, budget: 0, residents: [], events: [], jobs: {} };
let byName = new Map();
let homesByBld = new Map();   // building id -> [{ r, h }]
const JOBS = { townhall: 'Горсовет', shop: 'Магазин', cafe: 'Кафе', bank: 'Банк', gas: 'АЗС', factory: 'Завод', station: 'Вокзал', barn: 'Ферма', market: 'Рынок' };
function fakeState(n) {
  const syll = ['ka', 'ri', 'mo', 'an', 'na', 'li', 'sa', 'ver', 'ol', 'ya', 'dim', 'tim', 'zo', 'ma', 'ks', 'art'];
  const residents = [];
  const rr = (...k) => (hash(k.join(':')) % 100000) / 100000;
  for (let i = 0; i < n; i++) {
    let u = '';
    for (let k = 0, len = 2 + Math.floor(rr(i, 'l') * 2); k < len; k++) u += syll[Math.floor(rr(i, k) * syll.length)];
    u += rr(i, 'sep') < 0.4 ? '_' + Math.floor(rr(i, 'n') * 99) : '';
    residents.push({ u, p: i, l: 1 + Math.floor(rr(i, 'lv') * 5), j: Object.keys(JOBS)[i % 9], c: Math.floor(rr(i, 'c') * 500), t: Date.now() - (n - i) * 3600e3, a: 1 });
  }
  return { pop: n, budget: n * 37, residents, events: [], jobs: JOBS };
}
async function loadState() {
  if (DEMO) return setState(fakeState(DEMO));
  try { const r = await fetch('/api/state', { cache: 'no-store' }); if (r.ok) setState(await r.json()); } catch (e) { console.warn('state', e); }
}
let shownN = Infinity;
async function setState(s) {
  state = s;
  byName = new Map(s.residents.map(r => [r.u.toLowerCase(), r]));
  const pages = new Set(s.residents.map(r => Math.floor(r.p / meta.homePage)));
  updateHud();
  await Promise.all([...pages].map(pg => requestHomes(pg * meta.homePage)));
  rebuildHomes();
}
function rebuildHomes() {
  homesByBld = new Map();
  state.residents.forEach((r, i) => {
    if (i >= shownN || !r.a) return;
    const h = homeFor(r.p); if (!h) return;
    r.home = h;
    const id = h.ti + '_' + h.tj + ':' + h.bi;
    if (!homesByBld.has(id)) homesByBld.set(id, []);
    homesByBld.get(id).push({ r, h });
  });
}

// ---------------------------------------------------------------- raster overview tiers
const RASTER = (meta.raster || []).slice().sort((a, b) => b.mpp - a.mpp); // coarse -> fine
const rimg = new Map();
function rasterTile(tier, i, j) {
  const k = tier.mpp + '/' + i + '_' + j;
  let im = rimg.get(k);
  if (!im) {
    if (!tier.set) tier.set = new Set(tier.tiles.map(t => t[0] + '_' + t[1]));
    if (!tier.set.has(i + '_' + j)) return null;
    im = new Image(); im.decoding = 'async'; im.src = MAP_BASE + 'r/' + tier.mpp + '/' + i + '_' + j + '.webp' + (meta.v ? '?v=' + meta.v : ''); rimg.set(k, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
function drawRaster(v, z) {
  for (const tier of RASTER) {
    if (1 / tier.mpp > z * dpr * 2.2 && tier !== RASTER[0]) continue;
    const span = 512 * tier.mpp;
    for (let j = Math.max(0, Math.floor(v.y0 / span)); j <= Math.floor(v.y1 / span); j++)
      for (let i = Math.max(0, Math.floor(v.x0 / span)); i <= Math.floor(v.x1 / span); i++) {
        const im = rasterTile(tier, i, j);
        if (im) ctx.drawImage(im, i * span, j * span, span + tier.mpp * 0.6, span + tier.mpp * 0.6);
      }
  }
}

// ---------------------------------------------------------------- vector chunks
const VEC_MIN = 0.7;
const chunks = new Map();
const shadowCanvas = mkCanvas(512, 512);
let bakedThisFrame = 0;
function chunkScale(z) { const want = z * dpr; return want <= 1 ? 1 : want <= 2 ? 2 : want <= 4 ? 4 : 8; }
function needTiles(x0, y0, cm) {
  let ok = true;
  for (const [i, j] of tilesIn(x0 - 80, y0 - 80, x0 + cm + 80, y0 + cm + 120)) {
    const st = tileState(i, j);
    if (st === 'missing') { requestTile(i, j); ok = false; } else if (st === 'loading') ok = false;
  }
  return ok;
}
function getChunk(s, cx, cy, budget = true) {
  const key = s + ':' + cx + ':' + cy;
  let c = chunks.get(key);
  if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const cm = 512 / s, x0 = cx * cm, y0 = cy * cm;
  if (!needTiles(x0, y0, cm) || (budget && bakedThisFrame >= 2)) return null;
  bakedThisFrame++;
  c = mkCanvas(512, 512);
  drawGround(c.getContext('2d'), x0, y0, cm, s, { shadowCanvas, bakeBuildings: s <= 2 });
  chunks.set(key, c);
  while (chunks.size > 80) chunks.delete(chunks.keys().next().value);
  return c;
}

// ---------------------------------------------------------------- building sprites
const sprites = new Map(); let spritePx = 0;
function buildingSprite(b, s, mode) {
  const key = b.id + '|' + s + '|' + mode;
  let sp = sprites.get(key);
  if (sp) { sprites.delete(key); sprites.set(key, sp); return sp; }
  const h = wallHeight(b) + 6 + (b.kind === 'church' ? 16 : 0);
  const pad = LM_PAD[b.lm] || 1.5, X0 = b.bb[0] - pad, X1 = b.bb[2] + pad, Y0 = b.bb[1] - h * K - 1 - (b.lm ? pad : 0), Y1 = b.bb[3] + 1 + (b.lm ? pad : 0);
  const ss = Math.min(s, 1800 / Math.max(X1 - X0, Y1 - Y0));
  const c = mkCanvas((X1 - X0) * ss, (Y1 - Y0) * ss), g = c.getContext('2d');
  g.setTransform(ss, 0, 0, ss, -X0 * ss, -Y0 * ss);
  drawBuilding(g, b, ss, mode, 0.42);
  sp = { c, X0, Y0, w: X1 - X0, h: Y1 - Y0 };
  sprites.set(key, sp); spritePx += c.width * c.height;
  while (spritePx > 3.2e7 && sprites.size > 10) { const [k0, v0] = sprites.entries().next().value; sprites.delete(k0); spritePx -= v0.c.width * v0.c.height; }
  return sp;
}

// street lamps along the roads of a tile
function lampsOf(t) {
  if (t._lamps) return t._lamps;
  const out = [];
  for (const r of t.roads) {
    if (r.flags & 2 || !(r.cls === 'pri' || r.cls === 'sec' || r.cls === 'ter' || r.cls === 'res')) continue;
    const step = r.cls === 'res' ? 38 : 30, off = r.w / 2 + (r.cls === 'res' ? 1 : 1.8);
    for (let d = 8 + (hash(t.key + r.len) % 10); d < r.len - 4; d += step) { const p = pointAt(r.pts, d), x = p.x - p.dy * off, y = p.y + p.dx * off; if (!onCarriageway(x, y, 0.4)) out.push({ x, y }); } // never in a lane or a junction
  }
  for (const p of t.pts) if (p.kind === 'lamp') out.push({ x: p.x, y: p.y });
  return (t._lamps = out);
}

// ---------------------------------------------------------------- selection / search
let selected = null;
const life = new Life(), snowfall = new Snowfall();
const flatY = h => h.y - (h.floor * 3 + 1.5) * K;
function onTap(sx, sy) {
  const p = toWorld(sx, sy);
  let best = null, bd = 26 / cam.z + 2;
  for (const list of homesByBld.values()) for (const { r, h } of list) {
    const d = Math.hypot(p.x - h.x, p.y - flatY(h));
    if (d < bd) { bd = d; best = r; }
  }
  if (best) { select(best.u, false); return; }
  for (const [i, j] of tilesIn(p.x - 1, p.y - 1, p.x + 1, p.y + 80)) {
    const t = getTile(i, j); if (!t) continue;
    for (const b of t.blds) {
      const list = homesByBld.get(b.id);
      if (list && (pointInRing(b.rings[0], p.x, p.y + wallHeight(b) * K) || pointInRing(b.rings[0], p.x, p.y))) { select(list[0].r.u, false); return; }
    }
  }
  closeCard();
}
async function select(name, fly = true) {
  const r = byName.get(String(name).toLowerCase().replace(/^@/, ''));
  if (!r) return false;
  await requestHomes(r.p);
  const h = homeFor(r.p);
  if (!h) return false;
  r.home = h; selected = r;
  if (fly) { const zz = Math.max(cam.z, 20); flyTo(h.x, flatY(h) + innerHeight * 0.16 / zz, zz, 2200); }
  showCard(r);
  history.replaceState(null, '', '?u=' + encodeURIComponent(r.u) + (DEMO ? '&demo=' + DEMO : ''));
  return true;
}
function showCard(r) {
  const h = r.home, days = Math.max(0, Math.floor((Date.now() - r.t) / 864e5));
  $('card-name').textContent = '@' + r.u + ' живёт здесь';
  const rank = state.residents.indexOf(r) + 1;
  $('card-rank').textContent = 'Житель №' + rank + ' из ' + (state.pop || state.residents.length);
  $('card-home').textContent = (h.street || 'двор') + (h.levels > 1 ? ', ' + (h.floor + 1) + ' этаж' : ', частный дом');
  $('card-district').textContent = h.district || '—';
  $('card-job').textContent = (state.jobs && state.jobs[r.j]) || JOBS[r.j] || r.j || '—';
  $('card-coins').textContent = (r.c || 0).toLocaleString('ru');
  $('card-days').textContent = days === 0 ? 'новосёл' : 'с ' + new Date(r.t).toLocaleDateString('ru', { day: 'numeric', month: 'short' });
  $('card-status').textContent = r.a ? '' : 'Уехал(а) из города — квартира пустует';
  $('card-ig').href = 'https://instagram.com/' + encodeURIComponent(r.u);
  $('card').hidden = false;
}
function closeCard() { selected = null; $('card').hidden = true; }
$('card-close').onclick = closeCard;
$('search').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (q && !(await select(q))) toast('@' + q.replace(/^@/, '') + ' ещё не живёт здесь. Подпишись — квартиру выдадим в течение часа');
});
$('zin').onclick = () => flyTo(cam.x, cam.y, cam.z * 1.7, 350);
$('zout').onclick = () => flyTo(cam.x, cam.y, cam.z / 1.7, 350);
$('home').onclick = () => flyTo(CX, CY, 2.2, 1200);
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 2600); }
function updateHud() {
  const n = Math.min(state.pop || state.residents.length, shownN);
  $('pop').textContent = n.toLocaleString('ru');
  $('budget').textContent = Math.floor(state.budget || 0).toLocaleString('ru');
  showNews();
}
let newsI = 0;
function showNews() {
  const n = Math.min(state.pop || state.residents.length, shownN);
  const evs = (state.events || []).slice(0, 8);
  const ev = evs.length ? evs[newsI++ % evs.length] : null;
  $('news').textContent = ev ? ev[1] : (n ? 'В Кривом Роге уже ' + n + ' жителей' : 'Кривой Рог ждёт первых жителей');
}
setInterval(showNews, 4000);
$('news').onclick = () => { const m = $('news').textContent.match(/@([a-z0-9._]+)/i); if (m) select(m[1]); };

// ---------------------------------------------------------------- render
let last = performance.now(), lastCam = { x: cam.x, y: cam.y, z: cam.z }, fps = 60;
const tlStart = performance.now() + 600;

function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  const time = now / 1000;
  if (flight) {
    const k = Math.min(1, (now - flight.start) / flight.ms), e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
    cam.x = flight.from.x + (flight.to.x - flight.from.x) * e; cam.y = flight.from.y + (flight.to.y - flight.from.y) * e;
    cam.z = flight.from.z * Math.pow(flight.to.z / flight.from.z, e);
    if (k >= 1) flight = null;
  }
  if (TIMELAPSE) timelapse(now);
  clampCam();
  const z = cam.z, W = innerWidth, H = innerHeight;
  const v = { x0: cam.x - W / 2 / z, y0: cam.y - H / 2 / z, x1: cam.x + W / 2 / z, y1: cam.y + H / 2 / z };
  const night = nightAmount() * (z < VEC_MIN ? 0.6 : 1); // keep the overview readable at night
  bakedThisFrame = 0;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#e6edf3'; ctx.fillRect(0, 0, W, H);
  const M = [dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z), dpr * (H / 2 - cam.y * z)];
  ctx.setTransform(...M);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const s = chunkScale(z);
  let missing = false;
  if (RASTER.length) drawRaster(v, z);
  if (z >= VEC_MIN) {
    const cm = 512 / s;
    ctx.imageSmoothingEnabled = false;
    for (let cy = Math.floor(v.y0 / cm); cy <= Math.floor(v.y1 / cm); cy++)
      for (let cx = Math.floor(v.x0 / cm); cx <= Math.floor(v.x1 / cm); cx++) {
        if (cx < 0 || cy < 0 || cx * cm > MW || cy * cm > MH) continue;
        const c = getChunk(s, cx, cy, !BAKE && !frame.force && !VIDEO);
        if (c) { ctx.drawImage(c, cx * cm, cy * cm, cm + 0.5 / z, cm + 0.5 / z); continue; }
        missing = true;
        for (const s2 of [s / 2, s / 4, s * 2]) { // a coarser (or finer) cached chunk as a stand-in
          if (s2 < 1 || s2 > 8) continue;
          const cm2 = 512 / s2, ox = Math.floor(cx * cm / cm2), oy = Math.floor(cy * cm / cm2), c2 = chunks.get(s2 + ':' + ox + ':' + oy);
          if (c2 && s2 < s) { ctx.drawImage(c2, (cx * cm - ox * cm2) * s2, (cy * cm - oy * cm2) * s2, cm * s2, cm * s2, cx * cm, cy * cm, cm, cm); break; }
        }
      }
  }
  frame.missing = missing;

  // ---- living layer
  life.update(dt, v, z, now);
  const items = [], lampsVis = [], smokeSrc = [], winLights = [], cutaways = [];
  const tilesV = z >= VEC_MIN ? tilesIn(v.x0 - 20, v.y0 - 10, v.x1 + 20, v.y1 + 140).map(([i, j]) => getTile(i, j)).filter(Boolean) : [];
  const inV = (x, y, m = 6) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  const ctrlSeen = new Set();
  if (s >= 4 && z >= VEC_MIN) {
    for (const t of tilesV) {
      for (const b of t.blds) {
        const hk = wallHeight(b) * K + 20;
        if (b.bb[2] < v.x0 || b.bb[0] > v.x1 || b.bb[1] - hk > v.y1 || b.bb[3] < v.y0) continue;
        items.push({ y: b.bb[3], b });
        const ch = chimneyOf(b); if (ch && (b.seed & 3)) smokeSrc.push([ch.x, ch.y, ch.z, false]);
      }
      for (const p of t.pts) {
        if (!inV(p.x, p.y, 12)) continue;
        if (p.kind === 'lift_gate') { items.push({ y: p.y + 4, gate: p }); continue; }
        if (p.kind === 'aircraft') { items.push({ y: p.y + 6, plane: p }); continue; }
        if (p.kind === 'florist' || p.kind === 'shawarma') {
          if (p._sy === undefined) {
            // face away from the nearest wall (the shop it belongs to), keep 2.6 m of pavement between; drawn after that building
            let best = 14, qx = 0, qy = 0, bb = null;
            for (const b of t.blds) {
              if (p.x < b.bb[0] - 14 || p.x > b.bb[2] + 14 || p.y < b.bb[1] - 14 || p.y > b.bb[3] + 14) continue;
              const r = b.rings[0];
              for (let k = 0; k < r.length; k += 2) {
                const ax = r[k], ay = r[k + 1], bx = r[(k + 2) % r.length], by = r[(k + 3) % r.length], ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey || 1;
                const u = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.y - ay) * ey) / L2)), cx = ax + ex * u, cy = ay + ey * u, d = Math.hypot(p.x - cx, p.y - cy);
                if (d < best) { best = d; qx = cx; qy = cy; bb = b; }
              }
            }
            if (bb) {
              let dx = p.x - qx, dy = p.y - qy; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
              if (pointInRing(bb.rings[0], p.x, p.y)) { dx = -dx; dy = -dy; }
              p.x = qx + dx * 2.6; p.y = qy + dy * 2.6; p.n = Math.round(((Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 256) & 255;
            }
            p._sy = p.y + 1;
            if (bb && Math.sin(p.n / 256 * Math.PI * 2) > 0.1) p._sy = Math.max(p._sy, bb.bb[3] + 0.01);
          }
          items.push({ y: p._sy, stand: p }); continue;
        }
        if (p.kind === 'tree' || p.kind === 'yard_tree' || p.kind === 'snowman' || p.kind === 'car' || p.kind === 'grannies' || (TALL.has(p.kind) && p.kind !== 'lamp')) items.push({ y: p.y, p });
        else if (p.kind === 'kids' && z >= 3) { const g = life.ensureGroup(p); for (const k of g.kids) items.push({ y: k.y, kid: k }); }
      }
      if (z >= 4) for (const a of t.areas) if (a.cls === 'market' && !(a.bb[0] > v.x1 || a.bb[2] < v.x0 || a.bb[1] > v.y1 + 5 || a.bb[3] < v.y0)) for (const st of marketStalls(a, (x, y) => inPath(a.path, x, y) && !t.blds.some(b => x > b.bb[0] - 1.5 && x < b.bb[2] + 1.5 && y > b.bb[1] - 1.5 && y < b.bb[3] + 1.5 && (pointInRing(b.rings[0], x, y) || pointInRing(b.rings[0], x + 1.5, y) || pointInRing(b.rings[0], x - 1.5, y) || pointInRing(b.rings[0], x, y + 1.5) || pointInRing(b.rings[0], x, y - 1.5))))) if (inV(st.x, st.y, 4)) items.push({ y: st.y, stall: st });
      for (const l of lampsOf(t)) if (inV(l.x, l.y, 4)) { items.push({ y: l.y, lamp: l }); lampsVis.push(l); }
      for (const c of controllersOf(t)) { if (ctrlSeen.has(c)) continue; ctrlSeen.add(c); for (const p of c.poles) if (inV(p.x, p.y, 4)) items.push({ y: p.y, pole: p }); }
      for (const sg of signsOf(t)) if (inV(sg.x, sg.y, 4)) items.push({ y: sg.y, sign: sg });
      for (const cp of catenaryOf(t).poles) if (inV(cp.x, cp.y, 4)) items.push({ y: cp.y, cpole: cp });
    }
  }
  for (const t of tilesV) for (const p of t.pts) if (p.kind === 'chimney' && inV(p.x, p.y, 60)) items.push({ y: p.y, p });
  for (const w of life.walkers) items.push({ y: w.y, w });
  for (const w of life.crossers) items.push({ y: w.y, w });
  for (const o of life.officers || []) items.push({ y: o.y, cop: o });
  for (const c of life.cars) if (inV(c.x, c.y, 10)) items.push({ y: c.y, car: c });
  for (const t of life.trams) if (inV(t.x, t.y, 20)) items.push({ y: t.y, tram: t });
  for (const m of life.trains || []) for (const c of m.cars) if (inV(c.x, c.y, 25)) items.push({ y: c.y, rcar: c });
  for (const b of life.belaz || []) if (inV(b.x, b.y, 15)) items.push({ y: b.y, belaz: b });
  for (const b of life.balls) items.push({ y: Math.max(b.y0, b.y1), ball: b });
  items.sort((a, b) => a.y - b.y);
  ctx.imageSmoothingEnabled = false;
  for (const it of items) {
    if (it.b) {
      const b = it.b, sp = buildingSprite(b, s, 'day');
      ctx.drawImage(sp.c, sp.X0, sp.Y0, sp.w, sp.h);
      if (b.lm === 3) drawClockDial(ctx, b, false); // the hands move
      const list = homesByBld.get(b.id);
      if (list && z >= 4) for (const { r, h } of list) { drawRoomOnWall(ctx, roomImage(hash(r.u), time, night), h); cutaways.push({ r, h }); }
      if (night > 0) winLights.push(b);
    } else if (it.p) {
      const p = it.p;
      if (p.kind === 'tree' || p.kind === 'yard_tree') drawTree(ctx, p.x, p.y, treeType(p.n, 'street'), p.n & 3, s, p.n, p.r);
      else if (p.kind === 'snowman') drawSnowman(ctx, p.x, p.y, p.n);
      else if (p.kind === 'car') drawParkedCar(ctx, p);
      else if (p.kind === 'grannies') drawGrannies(ctx, p, time);
      else if (TALL.has(p.kind)) groundProp(ctx, p, s, true);
      else if (p.kind === 'chimney') { drawStack(ctx, p.x, p.y, p.n); smokeSrc.push([p.x, p.y, p.n, true]); }
    } else if (it.kid) drawKid(ctx, it.kid, time);
    else if (it.lamp) drawLamp(ctx, it.lamp.x, it.lamp.y);
    else if (it.pole) drawSignalPole(ctx, it.pole, night);
    else if (it.cop) drawOfficer(ctx, it.cop, time);
    else if (it.cpole) drawCatPole(ctx, it.cpole);
    else if (it.sign) drawSign(ctx, it.sign);
    else if (it.w) drawWalker(ctx, it.w, time);
    else if (it.car) drawCar(ctx, it.car, night);
    else if (it.tram) drawTram(ctx, it.tram);
    else if (it.rcar) drawRailCar(ctx, it.rcar, night > 0.4);
    else if (it.belaz) drawBelaz(ctx, it.belaz);
    else if (it.gate) drawLiftGate(ctx, it.gate, life, time, night > 0.4);
    else if (it.plane) drawAircraft(ctx, it.plane);
    else if (it.stand) drawStand(ctx, it.stand, time, night > 0.4);
    else if (it.stall) drawStall(ctx, it.stall, time, night > 0.4);
    else if (it.ball) drawBall(ctx, it.ball);
  }
  if (s >= 2 && z >= VEC_MIN) for (const t of tilesV) drawCatWires(ctx, catenaryOf(t), s);
  // high-voltage wires between pylons (above everything at street level)
  if (s >= 2) {
    ctx.lineWidth = Math.max(0.06, 0.8 / s); ctx.strokeStyle = 'rgba(40,44,52,.7)';
    ctx.beginPath();
    for (const t of tilesV) for (const l of t.lines || []) {
      if (l.kind !== 'power' || l.bb[0] > v.x1 + 5 || l.bb[2] < v.x0 - 5 || l.bb[3] < v.y0 || l.bb[1] > v.y1 + 20) continue;
      const r = l.pts;
      for (let i = 0; i + 3 < r.length; i += 2) {
        const x1 = r[i], y1 = r[i + 1], x2 = r[i + 2], y2 = r[i + 3], L = Math.hypot(x2 - x1, y2 - y1), sag = Math.min(3, L * 0.04);
        for (const [o, zz] of [[-2.6, 12.4], [2.6, 12.4], [0, 14.6]]) {
          const ax = x1 + o, ay = y1 - zz, bx = x2 + o, by = y2 - zz;
          ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by);
        }
      }
    }
    ctx.stroke();
  }
  for (const p of life.fx) drawFx(ctx, p);
  for (const [x, y, zz, big] of smokeSrc) life.emitSmoke(x, y, zz, big, dt);
  for (const sm of life.smoke) if (inV(sm.x, sm.y - sm.z * K, 60)) drawSmoke(ctx, sm);

  // ---- night: darken the world, then add the lights
  if (night > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${255 - 168 * night | 0},${255 - 158 * night | 0},${255 - 105 * night | 0})`; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(...M);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = night;
    for (const b of winLights) { const sp = buildingSprite(b, s, 'emi'); ctx.drawImage(sp.c, sp.X0, sp.Y0, sp.w, sp.h); }
    ctx.globalAlpha = 1;
    for (const l of lampsVis) {
      const lx = l.x + 1.1, ly = l.y - 8 * K + 0.2;
      for (const [rr, al] of [[5.5, 0.1], [3.8, 0.13], [2.2, 0.16]]) {
        ctx.fillStyle = `rgba(255,207,138,${al * night})`; ctx.beginPath(); ctx.ellipse(lx, l.y + 0.3, rr, rr * K * 0.6, 0, 0, 7); ctx.fill();
      }
      ctx.fillStyle = `rgba(255,220,160,${0.12 * night})`; ctx.beginPath(); ctx.moveTo(lx - 0.3, ly); ctx.lineTo(lx + 0.3, ly); ctx.lineTo(lx + 2.2, l.y + 0.3); ctx.lineTo(lx - 2.2, l.y + 0.3); ctx.fill();
      ctx.fillStyle = `rgba(255,236,190,${night})`; ctx.fillRect(lx - 0.35, ly, 0.7, 0.25);
    }
    for (const c of life.cars) if (inV(c.x, c.y, 10)) drawCarLights(ctx, c);
    ctx.globalCompositeOperation = 'source-over';
    for (const { r, h } of cutaways) { ctx.globalAlpha = 0.85 * night; drawRoomOnWall(ctx, roomImage(hash(r.u), time, night), h); }
    ctx.globalAlpha = 1;
    if (s < 4 && z >= VEC_MIN) farLights(tilesV, v, z, night);
  }

  // ---- screen-space finish: snowfall, grade, vignette, labels
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (SNOW > 0) snowfall.draw(ctx, W, H, dt, (cam.x - lastCam.x) * z, (cam.y - lastCam.y) * z, SNOW);
  atmosphere(W, H, z, night, tilesV, now);
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = night > 0.5 ? 'rgba(60,90,170,.25)' : 'rgba(150,185,230,.25)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(10,20,40,0)'); vg.addColorStop(1, `rgba(10,20,40,${0.28 + 0.15 * night})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  drawLabels(v, z, W, H);
  if (selected && !$('card').hidden) { // a big animated portrait of the flat inside the card
    const cr = $('card-room'), g = cr.getContext('2d');
    g.imageSmoothingEnabled = false; g.drawImage(roomImage(hash(selected.u), time, night), 0, 0, cr.width, cr.height);
  }
  lastCam = { x: cam.x, y: cam.y, z: cam.z };
  if (!frame.manual) requestAnimationFrame(frame);
}

// ---- atmosphere: every district has its own air. Sampled around the camera a few times a second.
const mood = { ind: 0, priv: 0, t: 0, ti: 0, tp: 0 };
const moodCtx = mkCanvas(1, 1).getContext('2d');
function updateMood(tilesV, now) {
  if (now - mood.t < 400) return; mood.t = now;
  let hit = 0, n = 0;
  const R = Math.min(900, 380 / Math.max(cam.z, 0.05) + 150);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const x = cam.x + i * R / 2, y = cam.y + j * R / 2; n++;
    const inA = a => (a.cls === 'ind' || a.cls === 'quarry' || a.cls === 'tail') && x > a.bb[0] && x < a.bb[2] && y > a.bb[1] && y < a.bb[3] && moodCtx.isPointInPath(a.path, x, y);
    if (meta.big.some(inA) || tilesV.some(t => t.areas.some(inA))) hit++;
  }
  let house = 0, all = 0;
  for (const t of tilesV) for (const b of t.blds) { all++; if (b.kind === 'house' || b.kind === 'dacha') house++; }
  mood.ti = Math.min(1, hit / n * 1.6);
  mood.tp = all > 30 ? Math.min(1, Math.max(0, house / all - 0.35) * 2.2) : mood.tp * 0.9;
}
function atmosphere(W, H, z, night, tilesV, now) {
  updateMood(tilesV, now);
  mood.ind += (mood.ti - mood.ind) * 0.05; mood.priv += (mood.tp - mood.priv) * 0.05; // ease between districts
  const day = 1 - night;
  // aerial perspective: in the oblique view the top of the screen is farther away, so it sinks into the winter haze
  const far = Math.min(1, 0.35 + 1.2 / Math.max(z, 0.4));
  let g = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  g.addColorStop(0, `rgba(${200 - 150 * night | 0},${212 - 150 * night | 0},${228 - 130 * night | 0},${0.22 * far})`); g.addColorStop(1, 'rgba(210,220,232,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.55);
  // low December sun from the south-east: warm light on that side, cold blue in the shade
  if (day > 0.05) {
    ctx.globalCompositeOperation = 'soft-light';
    g = ctx.createLinearGradient(W, H, 0, 0);
    g.addColorStop(0, `rgba(255,196,130,${0.30 * day})`); g.addColorStop(0.55, 'rgba(255,230,200,0)'); g.addColorStop(1, `rgba(90,120,190,${0.25 * day})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }
  // the ore district: rusty smog over plants, pits and tailings, the steelworks glowing orange at night
  if (mood.ind > 0.02) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(255,${255 - 12 * mood.ind | 0},${255 - 26 * mood.ind | 0})`; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(165,120,100,${0.16 * mood.ind * (0.5 + 0.5 * day)})`); g.addColorStop(0.6, `rgba(165,125,105,${0.04 * mood.ind})`); g.addColorStop(1, 'rgba(176,120,90,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (night > 0.1) {
      ctx.globalCompositeOperation = 'lighter';
      const ph = 0.85 + 0.15 * Math.sin(now / 1700) * Math.sin(now / 610); // a pour at the furnace flickers through the smog
      g = ctx.createRadialGradient(W * 0.5, H * 1.15, 0, W * 0.5, H * 1.15, Math.max(W, H) * 0.9);
      g.addColorStop(0, `rgba(255,120,40,${0.22 * mood.ind * night * ph})`); g.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  // the private sector: blue wood and coal smoke lying low between the houses
  if (mood.priv > 0.02) {
    g = ctx.createLinearGradient(0, H * 0.2, 0, H);
    g.addColorStop(0, `rgba(170,180,195,${0.14 * mood.priv})`); g.addColorStop(1, `rgba(150,160,180,${0.05 * mood.priv})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
}

function farLights(tilesV, v, z, night) {
  ctx.globalCompositeOperation = 'lighter';
  const sz = Math.max(1.2, 1.6 / z);
  for (const t of tilesV) for (const b of t.blds) {
    if (b.kind !== 'apt' && b.kind !== 'house') continue;
    if (b.bb[2] < v.x0 || b.bb[0] > v.x1 || b.bb[1] > v.y1 || b.bb[3] < v.y0) continue;
    const n = b.kind === 'apt' ? 2 + (b.lv >> 2) : 1;
    for (let k = 0; k < n; k++) {
      if (((b.seed >>> (k * 5)) & 7) > 3) continue;
      const x = b.bb[0] + (b.bb[2] - b.bb[0]) * (((b.seed >>> (k * 3)) & 15) / 15), y = b.bb[3] - ((b.seed >>> (k * 7)) % Math.max(1, b.lv)) * 3 * K - 1.5;
      ctx.fillStyle = `rgba(255,205,125,${0.85 * night})`; ctx.fillRect(x, y, sz, sz * 0.8);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawLabels(v, z, W, H) {
  const sx = x => (x - cam.x) * z + W / 2, sy = y => (y - cam.y) * z + H / 2;
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  if (z < 2.5 && !VIDEO) {
    const placed = [];
    const sorted = meta._lsorted || (meta._lsorted = meta.labels.slice().sort((a, b) => b[3] - a[3]));
    for (const [x, y, name, rank] of sorted) {
      if (rank < 2 && z < 0.6) continue;
      if (x < v.x0 || x > v.x1 || y < v.y0 || y > v.y1) continue;
      const size = rank >= 2 ? 14 : 11;
      ctx.font = `800 ${size}px system-ui, sans-serif`;
      const bw = ctx.measureText(name).width + 8, bx = sx(x) - bw / 2, by = sy(y) - size;
      if (placed.some(p => bx < p[0] + p[2] && bx + bw > p[0] && by < p[1] + p[3] && by + size + 6 > p[1])) continue;
      placed.push([bx, by, bw, size + 6]);
      ctx.strokeStyle = 'rgba(20,30,50,.75)'; ctx.lineWidth = 3.5; ctx.strokeText(name, sx(x), sy(y));
      ctx.fillStyle = rank >= 2 ? '#ffffff' : '#e3ecf5'; ctx.fillText(name, sx(x), sy(y));
    }
  }
  const cand = [];
  for (const list of homesByBld.values()) for (const { r, h } of list) {
    const sel = r === selected;
    if (!(sel || z >= 2.5)) continue;
    const x = sx(h.x), y = sy(h.y - (h.floor * 3 + 3.2) * K) - 4;
    if (x < -60 || x > W + 60 || y < -20 || y > H + 40) continue;
    cand.push({ r, x, y, sel, d: sel ? -1 : Math.hypot(x - W / 2, y - H / 2) });
  }
  cand.sort((a, b) => a.d - b.d);
  const used = [];
  for (const c of cand.slice(0, 60)) {
    const big = c.sel, fs = big ? 15 : 11, ph = big ? 22 : 17;
    ctx.font = `700 ${fs}px system-ui, sans-serif`;
    const t = '@' + c.r.u, w = ctx.measureText(t).width + 12;
    if (!big && (used.length >= 40 || used.some(p => Math.abs(p[0] - c.x) < (p[2] + w) / 2 && Math.abs(p[1] - c.y) < ph))) continue;
    used.push([c.x, c.y, w]);
    ctx.fillStyle = big ? 'rgba(214,58,58,.95)' : 'rgba(22,28,40,.72)';
    ctx.beginPath(); ctx.roundRect(c.x - w / 2, c.y - ph + 1, w, ph, ph / 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(c.x - 4, c.y + 1); ctx.lineTo(c.x + 4, c.y + 1); ctx.lineTo(c.x, c.y + 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(t, c.x, c.y - (big ? 5 : 4));
  }
}

// ---------------------------------------------------------------- timelapse (promo videos)
let tlK = 0;
function timelapse(now) {
  // 0-12%: hold on one flat (the hook), then zoom out over the city while people move in
  const k0 = Math.max(0, Math.min(1, (now - tlStart) / (TL_SECONDS * 1000)));
  tlK = k0;
  const k = Math.max(0, (k0 - 0.12) / 0.88);
  const e = k * k * (3 - 2 * k);
  const n = Math.max(1, Math.floor(state.residents.length * Math.min(1, k * 1.4)));
  if (n !== shownN) { shownN = n; rebuildHomes(); updateHud(); }
  const feat = params.get('feature') && byName.get(params.get('feature').toLowerCase());
  const pickR = timelapse.pick || (timelapse.pick = feat || state.residents.find(r => { const h = homeFor(r.p); return h && h.levels >= 5 && h.floor >= 1 && h.floor <= 3 && (r.home = h); }) || state.residents[0]);
  if (pickR && !pickR.home) pickR.home = homeFor(pickR.p);
  if (pickR && shownN < state.residents.length && !homesByBld.has(pickR.home && (pickR.home.ti + '_' + pickR.home.tj + ':' + pickR.home.bi))) { // the featured flat is lit from the first frame
    const h = pickR.home; if (h) { const id = h.ti + '_' + h.tj + ':' + h.bi; homesByBld.set(id, [...(homesByBld.get(id) || []), { r: pickR, h }]); }
  }
  if (pickR && !selected) selected = pickR;
  const first = pickR && pickR.home;
  const fx = first ? first.x : CX, fy = first ? flatY(first) : CY;
  cam.x = fx + (CX - fx) * e; cam.y = fy + (CY - fy) * e;
  cam.z = 24 * Math.pow((VIDEO ? 0.12 : 0.08) / 24, e);
}

// ---------------------------------------------------------------- bake overview tiles (used by tools/bake-map.cjs)
async function bakeTile(mpp, i, j) {
  const cm = 512 * mpp, x0 = i * cm, y0 = j * cm, s = 1 / mpp;
  await Promise.all(tilesIn(x0 - 80, y0 - 80, x0 + cm + 80, y0 + cm + 120).map(([a, b]) => requestTile(a, b)));
  const c = mkCanvas(512, 512);
  drawGround(c.getContext('2d'), x0, y0, cm, s, { shadowCanvas, bakeBuildings: true });
  return c.toDataURL('image/webp', 0.86);
}
// render one frame on demand, waiting for the map data under the camera (videos, screenshots)
async function renderReady(maxMs = 8000) {
  frame.manual = true; frame.force = true;
  const t0 = performance.now();
  do { frame(performance.now()); if (!frame.missing) break; await new Promise(r => setTimeout(r, 60)); } while (performance.now() - t0 < maxMs);
  frame.force = false; frame.manual = false;
}

// ---------------------------------------------------------------- start
if (TIMELAPSE) shownN = 0;
await loadState();
if (!TIMELAPSE && !BAKE) {
  const tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.username;
  const startName = params.get('u') || (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || (tgUser && byName.has(tgUser.toLowerCase()) ? tgUser : null);
  cam.z = parseFloat(params.get('z') || '2.2');
  if (params.get('x')) { cam.x = parseFloat(params.get('x')); cam.y = parseFloat(params.get('y')); }
  if (startName && await select(startName, false)) { cam.z = 1.2; const h = selected.home; cam.x = h.x; cam.y = flatY(h); setTimeout(() => select(startName, true), 700); }
  else if (!params.get('z')) cam.z = 3.2;
  if (!DEMO) setInterval(loadState, 60000);
}
$('loading').remove();
if (!BAKE) requestAnimationFrame(frame);
window.__city = { state: () => state, select, flyTo, cam, bakeTile, meta, renderReady, pending: () => frame.missing ? 1 : 0, fps: () => fps, life };
