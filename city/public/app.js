// Pixel Kryvyi Rih: the real city from OpenStreetMap in a winter pixel style.
// Followers of the Instagram account live in its flats; zoom in to see them at home.
import { LM_PAD, drawClockDial } from './kr/landmarks.js';
import { drawOfficer, drawBelaz, drawRailCar, loadVehicles } from './kr/vehicles.js';
import { drawLiftGate, drawIndustryLights } from './kr/industry.js';
import { catenaryOf, drawCatPole, drawCatWires } from './kr/catenary.js';
import { controllersOf, signsOf, drawSignalPole, drawSign, onCarriageway } from './kr/traffic.js';
import { LOOK_OPTS, LOOK_NAMES, OPT_LABEL, randomLook, cleanLook, avatarSprite, drawAvatar, drawAvatarPreview, roomColours } from './kr/avatar.js';
import { openAvatarEditor, drawLookPreview, avatarEditorOpen } from './kr/avatar_editor.js';
import { drawAvatarIcon } from './kr/avatar3d.js';
import { loadMeta, MAP_BASE, getTile, requestTile, tileState, tilesIn, hash, homeFor, requestHomes, pointAt, appVisible, onAppVisibility } from './kr/data.js';
import { K, mkCanvas, drawGround, drawBuilding, wallHeight, drawTree, treeType, treeSortY, chimneyOf, pointInRing, loadTextures, loadSprites, groundProp, TALL, inPath, animOf, drawAnimProp, drawTVs, drawWinLife, setWindowsAsleep, drawCat, drawFlag, setWind } from './kr/draw.js';
import { houseSides, drawElevation, sideName, archOf, ARCH, entrances } from './kr/facade.js';
import { yardReady } from './kr/yard.js';
import { drawFlat, flatLabelAt, drawLitWindow } from './kr/flatmark.js';
import { flatThumb } from './kr/flatthumb.js';
import * as cardA from './kr/card_a.js';
import { swipeClose } from './kr/swipe.js';
import { XMAS, FAIR, PATH, TUNNEL, TUNNEL_BAYS, LEDS, BAUBLE, pathY, drawTunnel, drawLed, drawBauble, xmasSeason, drawXmasTree, drawXmasGlow, drawFairStall, drawPath, stepFairWalkers } from './kr/xmas.js';
const XMAS_ON = xmasSeason();
import { drawAircraft, drawStand, drawStall, marketStalls } from './kr/scenery.js';
import {
  Life, Snowfall, setPeopleSheet, drawCar, drawCarLights, drawTram, drawParkedCar, drawSnowman, drawLamp, drawStack, drawWalker,
  drawKid, drawGrannies, stepFlocks, drawFlocks, stepDogs, dogItems, crewItems, riderItems, winterKidsItems, drawBall, drawFx, drawSmoke, drawFirework, roomImage, drawRoomOnWall,
} from './kr/life.js';
import { Social } from './kr/social.js';
import { flushBubbles, reserveRect } from './kr/bubbles.js';
import { Chat } from './kr/chat.js';
import { Hangouts } from './kr/hangout.js';
import { Phone } from './kr/phone.js';
import { Quests } from './kr/quests.js';
import { K95, drawK95Lawn, drawK95Stele } from './kr/k95.js';
import { ShopScene } from './kr/shop.js';
import { HomeScene } from './kr/home.js';
import { FlatEditor } from './kr/flatedit.js';
import { Visit } from './kr/visit.js';
import { plantItems } from './kr/plants.js';
import { parkSpot } from './kr/drive.js';
import { short } from './kr/cards.js';
import { kyivOffset } from './kr/schedule.js';
import { Routine, drawBag, drawDog, poisFor, kyivHourNow } from './kr/routine.js';
import { Convoy } from './kr/convoy.js'; // the New Year motor rally, started from the admin panel
import { Control } from './kr/control.js'; // walk your own character, ride the trolleybuses
import { loadWeather, WEATHER, weatherLabel, onWeather } from './kr/weather.js';
import { initSound, updateSound, setMuted, isMuted } from './kr/sound.js';
import { loadActs, ambientStep, ambientItems, drawAmbientGround, drawAmbientAir, drawAmbientNight, drawAmbientScreen, drawAmbientTop, ambientTap, lampK, treeShake, noteLitBuildings, WIN_TAPS } from './kr/ambient.js';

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
if (tg && tg.initData) { tg.ready(); tg.expand(); try { tg.setHeaderColor && tg.setHeaderColor('#fff8e8'); tg.setBackgroundColor && tg.setBackgroundColor('#e6edf3'); } catch (e) {} try { tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (e) {} } // dragging the map must not close the app

// ---------------------------------------------------------------- boot
// everything the first frame waits for is asked for at once: one round trip instead of a chain of them on a phone network
const statePre = DEMO || BAKE ? null : fetch('/api/state', { cache: 'no-store' }).catch(() => null);
const manifestP = fetch('assets/manifest.json').then(r => r.ok ? r.json() : null).catch(() => null);
const peopleP = manifestP.then(m => !m?.resident?.image ? null : new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = m.resident.image; }));
const LD = { p: 4, set(p, msg) { this.p = Math.max(this.p, p); const f = $('ld-fill'), m = $('ld-msg'); if (f) f.style.width = this.p + '%'; if (m && msg) m.textContent = msg; } };
const ldStep = (pr, p, msg) => pr.then(v => { LD.set(LD.p + p, msg); return v; });
LD.set(8, 'Загружаю карту…');
async function bootMap() {
  for (;;) {
    try { return await loadMeta(); }
    catch (e) {
      console.warn('map', e);
      const el = $('loading');
      LD.set(LD.p, 'Карта не загрузилась. Нажми, чтобы повторить');
      await new Promise(resolve => el.addEventListener('click', resolve, { once: true }));
      LD.set(LD.p, 'Загружаю карту…');
    }
  }
}
const [meta] = await Promise.all([ldStep(bootMap(), 18, 'Рисую дома и улицы…'), ldStep(loadTextures(MAP_BASE), 14, 'Леплю снег на крыши…'), ldStep(loadSprites(MAP_BASE), 14, 'Зову жителей…')]);
const vehP = Promise.resolve(loadVehicles(MAP_BASE)).catch(() => null); // the Sculta vehicle atlas arrives a moment later: until then the coded models drive
const MW = meta.w, MH = meta.h, [CX, CY] = meta.center;
const manifest = await manifestP;
const peopleImg = await peopleP;
if (peopleImg) setPeopleSheet(peopleImg, manifest.resident);
loadActs(); // the yard scenes' atlas, after the boot downloads

// ---------------------------------------------------------------- time of day (Kyiv)
function benchBusy(p) { // the grannies come out by the hour and the weather: rarely in a frost, never in the rain, home by seven
  const hr = kyivHour(), t = WEATHER.t; if (hr < 9.5 || hr >= 19 || WEATHER.rainRate > 0 || t <= -12) return false;
  const slot = Math.floor(hr * 2), h = ((Math.round(p.x) * 73856093) ^ (Math.round(p.y) * 19349663) ^ (slot * 83492791)) >>> 0;
  return h % 100 < (t <= -4 ? 20 : t <= 4 ? 40 : 65);
}
function kyivHour() { // toLocaleString with a time zone is slow and is asked every frame: the hour is cached for a second
  const t = Date.now();
  if (t - kyivHour.t < 1000) return kyivHour.v;
  kyivHour.t = t; return (kyivHour.v = kyivHour0());
}
kyivHour.t = -1e9;
function kyivHour0() { return kyivHourNow(); } // kr/schedule.js: cached Intl offset; ?kt=HH:MM shifts the clock for testing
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
const MAXZ = 12; // 24 device px per metre: the Sculta sprites' own resolution; every pixel closer would only be a blown-up one
let dpr = 1;
const PIX = +params.get('pix') || 0;
// Telegram for Android puts the phone's performance class in the User-Agent (LOW / AVERAGE / HIGH, Bot API 8): a LOW
// phone draws at most 1.5 device px per css px from the start instead of finding out by dropping frames
const LOW_END = !params.has('hq') && /Telegram-Android\/\S+ \([^)]*;\s*LOW\)/.test(navigator.userAgent);
const DPR_MAX = LOW_END ? 1.5 : 2;
let dprCap = DPR_MAX, slowT = 0, fastT = 0;
function adaptDpr(dt) { // a phone that cannot hold the frame rate drops to fewer pixels; it climbs back when it can
  if (frame.manual || BAKE || VIDEO || params.has('hq')) return;
  // judged on the median frame of a 2 s window, never while loading, flying or in the first seconds (those hitches are not the phone)
  const now = performance.now();
  if (now < 6000 || flight || adaptDpr.t0 == null) { if (adaptDpr.win) adaptDpr.win.length = 0; adaptDpr.t0 = now; return; }
  const win = adaptDpr.win || (adaptDpr.win = []); win.push(dt);
  if (now - adaptDpr.t0 < 1000 || win.length < 6) return;
  const med = win.slice().sort((a, c) => a - c)[win.length >> 1]; adaptDpr.win = []; adaptDpr.t0 = now;
  const native = Math.min(DPR_MAX, window.devicePixelRatio || 1), failed = adaptDpr.failed || (adaptDpr.failed = {});
  if (med > 0.028) { slowT++; fastT = 0; } else if (med < 0.018) { fastT++; slowT = 0; } else { slowT = 0; fastT = 0; }
  if (slowT >= 2 && dprCap > 1) { failed[dprCap] = now; dprCap = dprCap > 1.5 ? 1.5 : 1; slowT = 0; resize(); }
  else if (fastT >= 5 && dprCap < native && !pointers.size && !frame.missing) {
    const up = Math.min(native, dprCap + 0.5);
    if (!(now - (failed[up] || -1e9) < 60000)) { dprCap = up; fastT = 0; resize(); } // a level that failed within a minute stays off
  }
}
function resize() {
  dpr = Math.min(dprCap, window.devicePixelRatio || 1);
  if (PIX) dpr = (window.devicePixelRatio || 1) / PIX; // a test: one canvas pixel = PIX device pixels, drawn blocky
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
  canvas.style.imageRendering = PIX ? 'pixelated' : 'auto'; // soft pixels: the city is meant to look cosy, not razor-sharp
}
addEventListener('resize', resize); resize();
const minZoom = () => Math.min(innerWidth / MW, innerHeight / MH) * 0.95;
function clampCam() {
  if (!(Number.isFinite(cam.x) && Number.isFinite(cam.y) && Number.isFinite(cam.z))) { cam.x = Number.isFinite(cam.x) ? cam.x : CX; cam.y = Number.isFinite(cam.y) ? cam.y : CY; cam.z = Number.isFinite(cam.z) ? cam.z : 3; } // a bad ?x=/?y=/?z= would stick as NaN: a blank map for good
  cam.z = Math.max(minZoom(), Math.min(MAXZ, cam.z));
  cam.x = Math.max(0, Math.min(MW, cam.x)); cam.y = Math.max(0, Math.min(MH, cam.y));
}
const toWorld = (sx, sy) => ({ x: cam.x + (sx - innerWidth / 2) / cam.z, y: cam.y + (sy - innerHeight / 2) / cam.z });
let flight = null, athome = false; // athome: the flat scene is open (home.js)
function flyTo(x, y, z, ms = 1400) { flight = { from: { ...cam }, to: { x, y, z }, start: performance.now(), ms }; }

const pointers = new Map();
let dragMoved = 0, pinchStart = null;
let fling = null, vel = { x: 0, y: 0, t: 0 }, lastTap = { t: 0, x: 0, y: 0 }, tapLater = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragMoved = 0; flight = null; fling = null; vel = { x: 0, y: 0, t: performance.now() }; });
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p) return;
  if (pointers.size === 1 && !pinchStart) {
    cam.x -= (e.clientX - p.x) / cam.z; cam.y -= (e.clientY - p.y) / cam.z; dragMoved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
    if (watching && dragMoved > 24) stopWatch();
    if (dragMoved > 24) convoy.stopFollow();
    const now = performance.now(), dt = Math.max(1, now - vel.t), a = Math.min(1, dt / 60); // px/ms, smoothed over ~60 ms
    vel.x = vel.x * (1 - a) + (e.clientX - p.x) / dt * a; vel.y = vel.y * (1 - a) + (e.clientY - p.y) / dt * a; vel.t = now;
  }
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    if (!d) return;
    if (!pinchStart) pinchStart = { d, z: cam.z, w: toWorld(mx, my) };
    cam.z = pinchStart.z * d / pinchStart.d; dragMoved = 99; clampCam();
    const now = toWorld(mx, my); cam.x += pinchStart.w.x - now.x; cam.y += pinchStart.w.y - now.y; // zoom around the fingers
  }
  clampCam();
});
canvas.addEventListener('pointerup', e => {
  const now = performance.now();
  if (pointers.size === 1 && dragMoved < 10) {
    if (now - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { clearTimeout(tapLater); const w = toWorld(e.clientX, e.clientY); flyTo(w.x, w.y, cam.z * 2, 350); lastTap.t = 0; }
    else { // walking my character: a tap sends it off, so wait a moment for a double tap (a zoom) first
      const x = e.clientX, y = e.clientY;
      if (control.active) { clearTimeout(tapLater); tapLater = setTimeout(() => onTap(x, y), 260); } else onTap(x, y);
      lastTap = { t: now, x, y };
    }
  } else if (pointers.size === 1 && !pinchStart && now - vel.t < 80 && Math.hypot(vel.x, vel.y) > 0.25) fling = { vx: vel.x, vy: vel.y, t: now };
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
async function loadState(pre) {
  if (DEMO) return setState(fakeState(DEMO));
  try { const r = await (pre || fetch('/api/state', { cache: 'no-store' })); if (r && r.ok) setState(await r.json()); } catch (e) { console.warn('state', e); }
}
let shownN = Infinity;
async function setState(s) {
  // players of the Telegram channel live in the homes they chose; they come first in the list
  const pl = (s.players || []).filter(p => p.h).map(p => ({ u: 'tg:' + p.n, n: p.n, look: cleanLook(p.look), h: p.h, t: p.t, a: 1, tg: 1, pois: Array.isArray(p.p) ? p.p : null }));
  if (me.player && me.player.home && !pl.some(r => r.n.toLowerCase() === me.player.name.toLowerCase())) pl.unshift(playerRes(me.player)); // my own move shows before the next state refresh
  s.residents = [...pl, ...(s.residents || [])]; s.pop = (s.pop || 0) + pl.length; s.nPlayers = pl.length;
  state = s;
  byName = new Map(s.residents.map(r => [r.u.toLowerCase(), r]));
  for (const r of pl) if (!byName.has(r.n.toLowerCase())) byName.set(r.n.toLowerCase(), r);
  const pages = new Set(s.residents.filter(r => !r.tg).map(r => Math.floor(r.p / meta.homePage)));
  updateHud();
  await Promise.all([...pages].map(pg => requestHomes(pg * meta.homePage)));
  rebuildHomes();
}
function rebuildHomes() {
  homesByBld = new Map();
  state.residents.forEach((r, i) => {
    if (i >= shownN || !r.a) return;
    const h = r.tg ? r.h : homeFor(r.p); if (!h) return;
    r.home = h;
    const id = h.ti + '_' + h.tj + ':' + h.bi;
    if (!homesByBld.has(id)) homesByBld.set(id, []);
    homesByBld.get(id).push({ r, h });
  });
}

// ---------------------------------------------------------------- raster overview tiers
const RASTER = (meta.raster || []).slice().sort((a, b) => b.mpp - a.mpp); // coarse -> fine
const rimg = new Map();
let rasterPass = 0, rasterPending = false;
function rasterTile(tier, i, j) {
  const k = tier.mpp + '/' + i + '_' + j;
  let im = rimg.get(k);
  if (im && im.retryAt && performance.now() >= im.retryAt) im = null;
  if (!im) {
    if (!tier.set) tier.set = new Set(tier.tiles.map(t => t[0] + '_' + t[1]));
    if (!tier.set.has(i + '_' + j)) return null;
    im = new Image();
    im.onerror = () => { im.retryAt = performance.now() + 5000; };
    im.decoding = 'async'; im.src = MAP_BASE + 'r/' + tier.mpp + '/' + i + '_' + j + '.webp' + (meta.v ? '?v=' + meta.v : ''); rimg.set(k, im);
  }
  im.pass = rasterPass;
  if (!im.complete) rasterPending = true;
  return im.complete && im.naturalWidth ? im : null;
}
function rasterCovers(tier, v) {
  const span = 512 * tier.mpp;
  if (v.x0 < 0 || v.y0 < 0) return false;
  for (let j = Math.floor(v.y0 / span); j <= Math.floor(v.y1 / span); j++)
    for (let i = Math.floor(v.x0 / span); i <= Math.floor(v.x1 / span); i++) if (!rasterTile(tier, i, j)) return false;
  return true;
}
function drawRaster(v, z) {
  rasterPass++; rasterPending = false;
  const tiers = RASTER.filter(tier => !(1 / tier.mpp > z * dpr * 2.2 && tier !== RASTER[0]) && !(z >= VEC_MIN && !frame.missing && tier !== RASTER[0]));
  // the tiles are opaque: once a finer tier covers the whole screen the coarser ones under it are never seen (a phone's GPU
  // otherwise fills the screen three times over with upscaled bitmaps at the overview zooms)
  for (let n = tiers.length - 1; n > 0; n--) if (rasterCovers(tiers[n], v)) { tiers.splice(0, n); break; }
  for (const tier of tiers) {
    const span = 512 * tier.mpp;
    for (let j = Math.max(0, Math.floor(v.y0 / span)); j <= Math.floor(v.y1 / span); j++)
      for (let i = Math.max(0, Math.floor(v.x0 / span)); i <= Math.floor(v.x1 / span); i++) {
        const im = rasterTile(tier, i, j);
        if (im) ctx.drawImage(im, i * span, j * span, span + tier.mpp * 0.6, span + tier.mpp * 0.6);
      }
  }
  // Keep the entire current view even on a large screen.
  if (rimg.size > 48) for (const [key, im] of rimg) {
    if (im.pass !== rasterPass && im.complete) rimg.delete(key);
    if (rimg.size <= 48) break;
  }
}

// ---------------------------------------------------------------- vector chunks
const VEC_MIN = 0.7;
const chunks = new Map();
let chunkLimit = 44;
const order = [];
let orderX, orderY, orderW, orderH, orderZ, orderS;
const shadowCanvas = mkCanvas(512, 512);
let bakedThisFrame = 0, frameT0 = 0;
const overBudget = ms => bakedThisFrame > 0 && performance.now() - frameT0 > ms; // always let one bake through, then stop at ms
function chunkScale(z) { const want = z * dpr; return want <= 1 ? 1 : want <= 2 ? 2 : want <= 4 ? 4 : want <= 6 ? 6 : want <= 8 ? 8 : want <= 12 ? 12 : want <= 16 ? 16 : 24; }
// a bitmap drawn at its own resolution goes onto the device pixel grid with no resampling: crisp pixel art up close
function blit(img, x, y, w, h, c = ctx) {
  const m = c.getTransform();
  if (img.width > 2 && Math.abs(img.width - w * m.a) < 1.5 && Math.abs(img.height - h * m.d) < 1.5) {
    const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
    c.drawImage(img, (Math.round(x * m.a + m.e) - m.e) / m.a, (Math.round(y * m.d + m.f) - m.f) / m.d, img.width / m.a, img.height / m.d);
    c.imageSmoothingEnabled = sm; return;
  }
  c.drawImage(img, x, y, w, h);
}
// night: the lit windows go to their own layer, drawn house by house from the back, each house first wiping out the
// light of those behind it, so a far block's windows never shine through the roof of a nearer one
let lightCv = null, lctx = null, litR = new Float64Array(1024), litN = 0; // litR: the lit houses' rectangles so far
function needTiles(x0, y0, cm) {
  let ok = true;
  for (const [i, j] of tilesIn(x0 - 80, y0 - 80, x0 + cm + 80, y0 + cm + 120)) {
    const st = tileState(i, j);
    if (st === 'missing') { requestTile(i, j); ok = false; } else if (st === 'loading') ok = false;
  }
  return ok && yardReady(x0, y0, cm); // the courtyards are planned before the ground is baked (kr/yard.js)
}
function getChunk(s, cx, cy, budget = true) {
  const nt = nightAmount(), lb = nt > 0.6 ? 2 : nt > 0.15 ? 1 : 0; // sun shadows only by day, faint at dusk
  const key = s + ':' + cx + ':' + cy + ':' + lb;
  let c = chunks.get(key);
  if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const cm = 512 / s, x0 = cx * cm, y0 = cy * cm;
  if (!needTiles(x0, y0, cm) || (budget && (overBudget(7) || (flight && performance.now() - flight.start < flight.ms * 0.85)))) return null;
  bakedThisFrame++;
  c = mkCanvas(512, 512);
  drawGround(c.getContext('2d'), x0, y0, cm, s, { shadowCanvas, bakeBuildings: s <= 2, shadowAlpha: [0.42, 0.18, 0][lb] });
  chunks.set(key, c);
  while (chunks.size > chunkLimit) chunks.delete(chunks.keys().next().value);
  return c;
}

// a missing chunk borrows from cached chunks at any other scale: the nearest coarser one, else finer ones drawn down
const SCALES = [1, 2, 4, 6, 8, 12, 16, 24];
function standIn(s, cx, cy, cm) {
  const nt = nightAmount(), lb = nt > 0.6 ? 2 : nt > 0.15 ? 1 : 0;
  const X0 = cx * cm, Y0 = cy * cm, X1 = X0 + cm, Y1 = Y0 + cm;
  for (const s2 of SCALES.filter(q => q < s).reverse()) {
    const cm2 = 512 / s2, ox = Math.floor(X0 / cm2), oy = Math.floor(Y0 / cm2);
    if (X1 > (ox + 1) * cm2 + 0.01 || Y1 > (oy + 1) * cm2 + 0.01) continue; // not wholly inside one coarser chunk
    const c2 = chunks.get(s2 + ':' + ox + ':' + oy + ':' + lb);
    if (c2) { ctx.drawImage(c2, (X0 - ox * cm2) * s2, (Y0 - oy * cm2) * s2, cm * s2, cm * s2, X0, Y0, cm, cm); return true; }
  }
  for (const s2 of SCALES.filter(q => q > s)) {
    const cm2 = 512 / s2; let any = false;
    for (let oy = Math.floor(Y0 / cm2); oy * cm2 < Y1; oy++) for (let ox = Math.floor(X0 / cm2); ox * cm2 < X1; ox++) {
      const c2 = chunks.get(s2 + ':' + ox + ':' + oy + ':' + lb);
      if (c2) { ctx.drawImage(c2, ox * cm2, oy * cm2, cm2, cm2); any = true; }
    }
    if (any) return true;
  }
  return false;
}
// ---------------------------------------------------------------- building sprites
const sprites = new Map(), spriteScales = new Map(); let spritePx = 0, spritesThisFrame = 0;
function buildingSprite(b, s, mode, budget = false) {
  const key = b.id + '|' + s + '|' + mode;
  let sp = sprites.get(key);
  if (sp) { sprites.delete(key); sprites.set(key, sp); return sp; }
  if (budget && (spritesThisFrame >= 2 && performance.now() - frameT0 > 10 || flight && spritesThisFrame >= 1)) { // out of time: any cached scale stands in
    const sc = spriteScales.get(b.id + '|' + mode);
    if (sc) for (const s2 of [...sc].sort((p, q) => Math.abs(Math.log(p / s)) - Math.abs(Math.log(q / s)))) { const o = sprites.get(b.id + '|' + s2 + '|' + mode); if (o) return o; }
    return null;
  }
  spritesThisFrame++; bakedThisFrame++;
  const h = wallHeight(b) + 6 + (b.kind === 'church' ? 16 : 0) + (b.circus ? 14 : 0);
  const pad = LM_PAD[b.lm] || 1.5, X0 = b.bb[0] - pad, X1 = b.bb[2] + pad, Y0 = b.bb[1] - h * K - 1 - (b.lm ? pad : 0), Y1 = b.bb[3] + 1 + (b.lm ? pad : 0);
  const ss = Math.min(s, 2600 / Math.max(X1 - X0, Y1 - Y0));
  const c = mkCanvas((X1 - X0) * ss, (Y1 - Y0) * ss), g = c.getContext('2d');
  g.setTransform(ss, 0, 0, ss, -X0 * ss, -Y0 * ss);
  drawBuilding(g, b, ss, mode, 0.42);
  sp = { c, X0, Y0, w: X1 - X0, h: Y1 - Y0 };
  sprites.set(key, sp); spritePx += c.width * c.height;
  const sk = b.id + '|' + mode; (spriteScales.get(sk) || spriteScales.set(sk, new Set()).get(sk)).add(s);
  while (spritePx > 1.4e7 && sprites.size > 10) {
    const [k0, v0] = sprites.entries().next().value; sprites.delete(k0); spritePx -= v0.c.width * v0.c.height;
    const [id0, s0, m0] = k0.split('|'), k = id0 + '|' + m0, scales = spriteScales.get(k);
    scales.delete(+s0); if (!scales.size) spriteScales.delete(k);
  }
  return sp;
}

// street lamps along the roads of a tile
function lampsOf(t) {
  if (t._lamps) return t._lamps;
  const out = [];
  for (const r of t.roads) {
    if (r.flags & 2 || !(r.cls === 'pri' || r.cls === 'sec' || r.cls === 'ter' || r.cls === 'res' || (r.cls === 'svc' && r.len > 30))) continue;
    const step = r.cls === 'svc' ? 42 : r.cls === 'res' ? 32 : 30, off = r.w / 2 + (r.cls === 'res' || r.cls === 'svc' ? 1 : 1.8);
    for (let d = 8 + (hash(t.key + r.len) % 10); d < r.len - 4; d += step) { const p = pointAt(r.pts, d), x = p.x - p.dy * off, y = p.y + p.dx * off; if (!onCarriageway(x, y, 0.4)) out.push({ x, y }); } // never in a lane or a junction
  }
  for (const p of t.pts) if (p.kind === 'lamp') out.push({ x: p.x, y: p.y });
  return (t._lamps = out);
}

// ---------------------------------------------------------------- selection / search
let selected = null;
const life = new Life(), snowfall = new Snowfall();
// real weather in Kryvyi Rih: falling snow, wind in the trees, the label in the top bar
onWeather(w => { setWind(w.sway); snowfall.wind = w.windX / 6; const el = $('wx'); if (el) el.textContent = weatherLabel('ru'); });
if (!VIDEO && !TIMELAPSE && !BAKE) loadWeather();
initSound();
{ const sb = $('snd'); if (sb) { const lbl = () => { sb.textContent = isMuted() ? '🔇' : '🔊'; sb.setAttribute('aria-label', isMuted() ? 'Включить звук' : 'Выключить звук'); }; lbl(); sb.onclick = e => { e.stopPropagation(); setMuted(!isMuted()); lbl(); }; } }
const flatY = h => h.y - (h.floor * 3 + 1.5) * K;
function onTap(sx, sy) {
  const p = toWorld(sx, sy);
  if (visit.ask) { visit.dismiss(); return; }
  if (phone.isOpen() || quests.isOpen() || athome || shopScene.isOpen()) return;
  if (picking) return pickHouseAt(p, sy);
  if (visit.panel) { visit.back(); return; } // a tap past the intercom or the chat closes it, and does nothing else
  if (chat.isOpen()) { chat.close(); return; }
  if (!$('join').hidden) { closeJoin(); return; } // a tap past the join sheet closes it instead of opening a house card under it
  if (!$('card').hidden || !$('hcard').hidden) { closeCards(); return; }
  if (control.tap(p, cam.z)) return; // in control mode a tap walks there
  const sr = social.hit(p, cam.z); if (sr) { select(sr.u, false); return; } // a tap on a player's character
  let best = null, bd = 26 / cam.z + 2; // a resident's own window wins over the ambient taps
  for (const list of homesByBld.values()) for (const { r, h } of list) {
    const fa = flatLabelAt(h), d = Math.hypot(p.x - fa.x, p.y - fa.ty);
    if (d < bd) { bd = d; best = r; }
  }
  if (best) { select(best.u, false); return; }
  if (ambientTap(p, cam.z, life, performance.now() / 1000, nightAmount())) return; // a passer-by, a car, pigeons, a window, a tree
  for (const [i, j] of tilesIn(p.x - 1, p.y - 1, p.x + 1, p.y + 80)) {
    const t = getTile(i, j); if (!t) continue;
    for (const b of t.blds) {
      const list = homesByBld.get(b.id);
      if (list && (pointInRing(b.rings[0], p.x, p.y + wallHeight(b) * K) || pointInRing(b.rings[0], p.x, p.y))) { select(list[0].r.u, false); return; }
    }
  }
  // no resident here: the house itself (the front of the block hides the ground behind it, so test the roof first)
  let hb = null, hy = -1e9;
  for (const [i, j] of tilesIn(p.x - 1, p.y - 1, p.x + 1, p.y + 80)) {
    const t = getTile(i, j); if (!t) continue;
    for (const b of t.blds) {
      if (b.kind === 'tree' || b.lv < 1) continue;
      const hh = wallHeight(b) * K;
      if ((pointInRing(b.rings[0], p.x, p.y + hh) || pointInRing(b.rings[0], p.x, p.y)) && b.bb[3] > hy) { hb = b; hy = b.bb[3]; }
    }
  }
  if (hb) { showHouse(hb); if (!$('hcard').hidden && sy > $('hcard').getBoundingClientRect().top - 30) fitHouse(hb); return; } // the card would cover the house you tapped
  closeCard(); closeHouse();
}
function houseAt(p) {
  let hb = null, hy = -1e9;
  for (const [i, j] of tilesIn(p.x - 1, p.y - 1, p.x + 1, p.y + 80)) {
    const t = getTile(i, j); if (!t) continue;
    for (const b of t.blds) {
      if (b.kind === 'tree' || b.lv < 1) continue;
      const hh = wallHeight(b) * K;
      if ((pointInRing(b.rings[0], p.x, p.y + hh) || pointInRing(b.rings[0], p.x, p.y)) && b.bb[3] > hy) { hb = b; hy = b.bb[3]; }
    }
  }
  return hb;
}
function pickHouseAt(p, sy) {
  const hb = houseAt(p);
  if (!hb) { closeHouse(); return; }
  showHouse(hb); if (!$('hcard').hidden && sy > $('hcard').getBoundingClientRect().top - 30) fitHouse(hb);
}
let house = null, cardRequest = 0;
function showHouse(b, mark = 0) {
  closeCard(); closeHouse();
  const sides = houseSides(b);
  if (!sides.length) return;
  house = { b, sides, k: 0, mark };
  const an = archOf(b), A = an && ARCH[an];
  const tgHere = (homesByBld.get(b.id) || []).some(({ r }) => r.tg); // a player lives here: never show the house number
  $('hcard-name').textContent = b.hn && !tgHere ? (b.st ? shortSt(b.st) + ', ' : 'дом ') + b.hn : (A ? A.name[0].toUpperCase() + A.name.slice(1) : 'Здание');
  $('hcard-type').textContent = b.civic ? b.civic : (b.kind === 'church' ? 'храм' : b.kind === 'apt' && b.lv <= 2 ? 'малоэтажный дом' : A ? A.name : b.kind === 'com' ? 'нежилое' : 'здание') + (b.lv > 1 && b.kind !== 'church' ? ', ' + b.lv + ' эт.' : '');
  const n = (b.ents || []).length;
  $('hcard-ents').textContent = n ? n + ' (точно)' : sides[0].ents ? sides[0].ents + ' (примерно)' : '—';
  $('hcard-res').textContent = (homesByBld.get(b.id) || []).length || 'пока никто не заселился';
  $('hcard').hidden = false;
  drawHouseSide(); syncBack(); buzz();
}
function plural(n, a, b, c) { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; }
function drawHouseSide() {
  if (!house) return;
  const sd = house.sides[house.k];
  $('hcard-sidename').textContent = 'Сторона: ' + sideName(sd) + (sd.ents ? ' · ' + sd.ents + ' ' + plural(sd.ents, 'подъезд', 'подъезда', 'подъездов') : '') + ' (' + (house.k + 1) + '/' + house.sides.length + ')';
  drawElevation($('hcard-view'), house.b, sd, wallHeight(house.b), nightAmount(), house.mark);
  if (picking && ($('hcard-settle').hidden || !settle || settle.k !== house.k || settle.b !== house.b)) renderSettle();
}
addEventListener('resize', () => { if (house) drawHouseSide(); });
swipeClose($('hcard'), () => closeHouse());
function bldAt(x, y) { for (const [i, j] of tilesIn(x - 40, y - 40, x + 40, y + 40)) { const t = getTile(i, j); if (t) for (const b of t.blds) if (x > b.bb[0] - 0.5 && x < b.bb[2] + 0.5 && y > b.bb[1] - 0.5 && y < b.bb[3] + 0.5 && pointInRing(b.rings[0], x, y)) return b; } return null; } // the house standing on this spot (the loaded view)
function closeHouse() { cardRequest++; house = null; $('hcard').hidden = true; $('hcard-settle').hidden = true; syncBack(); }
function syncBack() {
  if (!tg?.initData || !tg.BackButton) return;
  let open = !$('join').hidden || !$('hcard').hidden || !$('card').hidden;
  try {
    const ui = control.ui;
    open ||= picking || !!(ui && (!ui.ctx.hidden || (!ui.sheet.hidden && control.mode !== 'ride' && control.mode !== 'board'))) ||
      chat.isOpen() || avatarEditorOpen() || phone.isOpen() || quests.isOpen() || homeScene.isOpen() || shopScene.isOpen() || !!visit.panel || !!visit.ask;
  } catch (e) { /* before the chat and the walk exist */ }
  if (open !== tg.BackButton.isVisible) open ? tg.BackButton.show() : tg.BackButton.hide();
}
function buzz(kind = 'light') { try { const hf = tg && tg.initData && tg.HapticFeedback; if (!hf) return; kind === 'ok' ? hf.notificationOccurred('success') : kind === 'err' ? hf.notificationOccurred('error') : kind === 'sel' ? hf.selectionChanged() : hf.impactOccurred(kind); } catch (e) {} }
function closeCards() { closeHouse(); closeCard(); }
function backLayer() { // The avatar editor owns its Back handler.
  if (avatarEditorOpen()) return;
  if (visit.ask) { visit.dismiss(); return; }
  if (phone.back()) return;
  if (quests.isOpen()) { quests.close(); return; }
  if (visit.back()) return;
  if (chat.isOpen()) { if (chat.dm) chat.openTab('dms'); else chat.close(); return; }
  if (!$('join').hidden) { closeJoin(); return; }
  if (picking) { if (!$('hcard').hidden) closeHouse(); else endPick(); return; }
  if (flatEditor.isOpen()) { flatEditor.close(); return; }
  if (shopScene.isOpen()) { shopScene.close(); return; }
  if (homeScene.isOpen()) { homeScene.close(true); return; }
  if (!$('hcard').hidden || !$('card').hidden) closeCards(); else control.closeSheet();
  syncBack();
}
if (tg && tg.initData && tg.BackButton) tg.BackButton.onClick(backLayer);
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.repeat && !e.defaultPrevented) backLayer();
});
$('hcard-close').onclick = closeHouse;
$('hcard-prev').onclick = () => { if (house) { house.k = (house.k + house.sides.length - 1) % house.sides.length; drawHouseSide(); buzz('sel'); } };
$('hcard-next').onclick = () => { if (house) { house.k = (house.k + 1) % house.sides.length; drawHouseSide(); buzz('sel'); } };
async function select(name, fly = true) {
  const r = byName.get(String(name).toLowerCase().replace(/^@/, ''));
  if (!r) return false;
  const request = ++cardRequest;
  if (!r.tg) await requestHomes(r.p);
  if (request !== cardRequest) return null;
  const h = r.tg ? r.h : homeFor(r.p);
  if (!h) return false;
  r.home = h; selected = r;
  if (fly) { const zz = Math.min(Math.max(cam.z, 9), 11); flyTo(h.x, flatY(h) + innerHeight * 0.16 / zz, zz, 2200); }
  showCard(r);
  history.replaceState(null, '', '?u=' + encodeURIComponent(r.tg ? r.n : r.u) + (DEMO ? '&demo=' + DEMO : ''));
  return true;
}
function showCard(r) {
  closeHouse();
  const h = r.home, days = Math.max(0, Math.floor((Date.now() - r.t) / 864e5));
  $('card-name').textContent = (r.tg ? r.n : '@' + r.u) + (r.tg && me.player && me.player.name === r.n ? ' — это ты' : ' живёт здесь');
  const rank = state.residents.indexOf(r) + 1;
  $('card-rank').textContent = r.tg ? 'Житель-игрок №' + rank + ' из ' + (state.nPlayers || 1) : 'Житель №' + (rank - (state.nPlayers || 0)) + ' из ' + (state.pop || state.residents.length);
  const hb = getTile(h.ti, h.tj)?.blds?.[h.bi];
  // players: the street and the floor, never the house number or the entrance
  $('card-home').textContent = r.tg ? shortSt(h.street || hb?.st || 'двор') + (h.levels > 1 ? ' · ' + (h.floor + 1) + ' этаж' : '')
    : shortSt(hb?.st || h.street || 'двор') + (hb?.hn ? ', ' + hb.hn : '') + (h.levels > 1 ? ' · ' + (h.floor + 1) + ' этаж' : ' · частный дом');
  $('card-job-row').hidden = $('card-coins-row').hidden = !!r.tg; $('card-ig').hidden = !!r.tg;
  const mine = !!(r.tg && me.player && me.player.name === r.n); $('card-edit').hidden = $('card-move').hidden = $('card-in').hidden = !mine;
  $('card-district').textContent = h.district || districtAt(h.x, h.y) || '—';
  $('card-job').textContent = (state.jobs && state.jobs[r.j]) || JOBS[r.j] || r.j || '—';
  $('card-coins').textContent = (r.c || 0).toLocaleString('ru');
  $('card-days').textContent = days === 0 ? 'новосёл' : 'с ' + new Date(r.t).toLocaleDateString('ru', { day: 'numeric', month: 'short' });
  $('card-status').textContent = r.a ? '' : 'Больше не живёт в городе — квартира пустует';
  $('card-ig').href = 'https://instagram.com/' + encodeURIComponent(r.u);
  $('card-now-row').hidden = !r.tg; if (r.tg) $('card-now').textContent = r.now || '…';
  social.card(r); hangouts.card(r); chat.close(); // hangout invites, "Написать", my needs (kr/hangout.js)
  $('card').hidden = false; if (cardSkin) cardSkin.show(r, mine); syncBack(); buzz();
}
function districtAt(x, y) { let best = '', bd = 4e3; for (const [lx, ly, name] of meta.labels || []) { const d = Math.hypot(lx - x, ly - y); if (d < bd) { bd = d; best = name; } } return best; } // the nearest place name on the map
function shortSt(s) { return String(s).replace(/^вулиця\s/i, 'вул. ').replace(/^проспект\s/i, 'пр. ').replace(/\sпроспект$/i, ' пр.').replace(/^провулок\s/i, 'пров. ').replace(/^бульвар\s/i, 'бул. ').replace(/^площа\s/i, 'пл. '); }
const cardSkin = cardA; // the player card's layout (kr/card_a.js)
function closeCard() { cardRequest++; selected = null; $('card').hidden = true; syncBack(); }
$('card-close').onclick = closeCard;
// ---------------------------------------------------------------- address search: "Металургів 15 п.3", "пр. Миру 7а"
let addrIdx = null, addrLoading = null, pin = null;
// pre-2016 names people still use (decommunisation renamings); keys are skel() forms
const ALIAS = { 'карла маркса': 'Поштовий', 'к маркса': 'Поштовий', 'мира': 'Миру' };
const STREET_WORDS = new Set('вулиця вул улица ул проспект просп пр пр-т пр-кт бульвар бул б-р площа площадь пл провулок переулок пров пер майдан шосе шоссе мікрорайон микрорайон мкр м-н'.split(' '));
const TYPE_OF = { вулиця: 'в', вул: 'в', улица: 'в', ул: 'в', проспект: 'п', просп: 'п', пр: 'п', 'пр-т': 'п', 'пр-кт': 'п', бульвар: 'б', бул: 'б', 'б-р': 'б', площа: 'пл', площадь: 'пл', пл: 'пл', провулок: 'пр', переулок: 'пр', пров: 'пр', пер: 'пр', майдан: 'м', шосе: 'ш', шоссе: 'ш' };
const typeOf = s => { for (const w of String(s).toLowerCase().replace(/[.,]/g, ' ').split(/\s+/)) if (TYPE_OF[w]) return TYPE_OF[w]; return ''; };
const LAT = { a: 'а', b: 'б', c: 'ц', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'і', j: 'й', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', y: 'и', z: 'з' };
const translit = s => s.toLowerCase().replace(/shch/g, 'щ').replace(/sh/g, 'ш').replace(/ch/g, 'ч').replace(/zh/g, 'ж').replace(/kh/g, 'х').replace(/ts/g, 'ц').replace(/yu/g, 'ю').replace(/ya/g, 'я').replace(/yi/g, 'ї').replace(/ye/g, 'є').replace(/[a-z]/g, c => LAT[c] || c);
const normNum = s => String(s).toLowerCase().replace(/[\s\-–—]/g, '').replace(/a/g, 'а').replace(/b/g, 'б').replace(/v/g, 'в');
const skel = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[.,]/g, ' ').split(/\s+/).filter(w => w && !STREET_WORDS.has(w)).join(' ')
  .replace(/[іїыйи]/g, 'и').replace(/[єэ]/g, 'е').replace(/ґ/g, 'г').replace(/[ьъ'’`ʼ]/g, '').replace(/[^a-zа-я0-9 ]/g, ' ')
  .replace(/([a-zа-я])\1+/g, '$1').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  const m = a.length, n = b.length; if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, k) => k);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
async function findAddress(q0) {
  let q = /[a-z]{3}/i.test(q0) && !/[а-яіїєґ]/i.test(q0) ? translit(q0) : q0;
  q = q.replace(/[,\s]*(?:кв|квартира)\.?\s*№?\s*\d+\s*$/iu, '').replace(/[,\s]*(?:эт|этаж|поверх)\.?\s*\d+\s*$/iu, ''); // a flat number is not a house number
  const m = q.match(/^(.*?)[,\s]+(\d+(?:\s*[-/]?\s*[\p{L}\d]{1,3})??)(?:[,\s]*(?:п|под|подъезд|під['ʼ’`]?їзд|пiд'?їзд|під)\.?\s*№?\s*(\d+))?\s*$/iu);
  if (!m || !/\p{L}{3}/u.test(m[1])) return false;
  const request = ++cardRequest;
  if (!addrIdx) {
    if (!addrLoading) addrLoading = fetch(MAP_BASE + 'addr.json' + (meta.v ? '?v=' + meta.v : ''))
      .then(r => r.ok ? r.json() : null)
      .then(raw => raw && Object.entries(raw).map(([st, list]) => ({ st, k: skel(st), t: typeOf(st), list })))
      .catch(() => null).finally(() => { addrLoading = null; });
    addrIdx = await addrLoading;
    if (request !== cardRequest) return true;
    if (!addrIdx) { toast('Не удалось загрузить адреса. Попробуй ещё раз'); return true; }
  }
  const want = skel(ALIAS[skel(m[1])] || m[1]), wtype = typeOf(m[1]), num = normNum(m[2]), ent = m[3] ? +m[3] : 0;
  const ww = want.split(' '), wordHit = k => { const kw = k.split(' '); return ww.every(w => kw.some(x => x.startsWith(w) || (w.length > 4 && lev(w, x) <= 1))); };
  const scored = addrIdx.map(s => ({ s, d: (s.k === want ? 0 : wordHit(s.k) ? 1 + Math.abs(s.k.length - want.length) / 40 : 2 + lev(want, s.k) / Math.max(want.length, 1) * 10) + (wtype && s.t && wtype !== s.t ? 0.5 : 0) }))
    .filter(o => o.d <= 5).sort((a, b) => a.d - b.d);
  if (!scored.length) { toast('Адрес не найден: ' + q); buzz('err'); return true; }
  const hasNum = s => s.list.some(e => normNum(e[0]) === num);
  // several streets fit equally ("Миру" is both a prospect and a street): prefer the one with this house, say about the others
  const top = scored.filter(o => o.d <= scored[0].d + 0.3), withNum = top.filter(o => hasNum(o.s));
  const best = (withNum[0] || top[0]).s, others = (withNum.length ? withNum : top).slice(1, 3).map(o => shortSt(o.s.st));
  let h = best.list.find(e => normNum(e[0]) === num), note = '';
  if (!h) { h = best.list.find(e => parseInt(e[0]) === parseInt(num)); if (h) note = ' (дома ' + m[2] + ' нет, показываю ' + h[0] + ')'; }
  if (!h) { toast('На ' + best.st + ' не нашёл дом ' + m[2]); buzz('err'); return true; }
  const twins = best.list.filter(e => normNum(e[0]) === num && Math.hypot(e[1] - h[1], e[2] - h[2]) > 150).length;
  const msgs = [];
  if (note) msgs.push(note.slice(2, -1));
  if (others.length) msgs.push('есть ещё: ' + others.join(', '));
  if (twins) msgs.push('на этой улице ' + (twins + 1) + ' дома с номером ' + h[0] + ' — показываю первый');
  if (msgs.length) toast(msgs.join(' · '), 5500);
  let [hn, x, y, ti, tj, bi] = h, label = shortSt(best.st) + ', ' + hn;
  pin = { x, y, z: 0, label, until: performance.now() + 60000 };
  flyTo(x, y, Math.max(cam.z, 9), 1800);
  requestTile(ti, tj);
  // once the tile is here: stand the pin on the right staircase, above the roof line
  let tries = 0;
  const settle = () => {
    if (request !== cardRequest) return;
    const t = getTile(ti, tj); if (!t) return ++tries < 60 && setTimeout(settle, 300);
    const b = t.blds[bi]; if (!b || pin?.label !== label) return;
    let px = x, py = y;
    let e = ent && b.ents && b.ents.find(q => q.ref === ent);
    if (!e && ent && !(b.ents && b.ents.length)) { // not surveyed: the staircases as the house series has them, numbered from the left
      for (const sd of houseSides(b)) {
        const en = entrances(b, sd), k = en.idx.find(i => en.refs[i] === ent);
        if (k !== undefined) { const t = en.off + (k + 0.5) * en.bay; e = { x: sd.x1 + (sd.x2 - sd.x1) / sd.L * t, y: sd.y1 + (sd.y2 - sd.y1) / sd.L * t, ref: ent, approx: true }; break; }
      }
    }
    if (e) { px = e.x; py = e.y; pin.label = label + ', под. ' + ent + (e.approx ? ' ≈' : ''); }
    else if (ent) { pin.label = label; toast('Подъезда ' + ent + ' у этого дома нет на карте', 4000); }
    pin.x = px; pin.y = py; pin.z = e ? 2.6 : wallHeight(b) + 1;
    // fit the whole house in the upper half of the screen (the card covers the rest), never closer than the crisp zoom
    const r0 = b.rings[0]; let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    for (let i = 0; i < r0.length; i += 2) { bx0 = Math.min(bx0, r0[i]); bx1 = Math.max(bx1, r0[i]); by0 = Math.min(by0, r0[i + 1]); by1 = Math.max(by1, r0[i + 1]); }
    const wh = wallHeight(b);
    pin.b = b; pin.wh = wh;
    // the house card shows the side with this staircase (the map looks from the south and may not see it)
    showHouse(b, ent);
    fitHouse(b, e ? e : null);
    buzz('ok');
    if (house && e) { const k = house.sides.findIndex(sd => { const ux = (sd.x2 - sd.x1) / sd.L, uy = (sd.y2 - sd.y1) / sd.L, dx = e.x - sd.x1, dy = e.y - sd.y1; return Math.abs(dx * uy - dy * ux) < 1.2 && dx * ux + dy * uy > -0.5 && dx * ux + dy * uy < sd.L + 0.5; }); if (k >= 0) { house.k = k; drawHouseSide(); } }
  };
  settle();
  return true;
}
// fly so the house sits in the band between the top bar and the card, as large as fits
function fitHouse(b, focus) {
  const r0 = b.rings[0]; let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
  for (let i = 0; i < r0.length; i += 2) { bx0 = Math.min(bx0, r0[i]); bx1 = Math.max(bx1, r0[i]); by0 = Math.min(by0, r0[i + 1]); by1 = Math.max(by1, r0[i + 1]); }
  const wh = wallHeight(b), lift = wh * K;
  const topY = ($('top')?.getBoundingClientRect().bottom || 60) + 34; // the pin label above the roof
  const cardY = $('hcard').hidden ? innerHeight - 20 : $('hcard').getBoundingClientRect().top - 10;
  const band = Math.max(80, cardY - topY), bw = bx1 - bx0 + 8, bh = by1 - by0 + lift + 6;
  const zz = Math.max(2.5, Math.min(10, innerWidth * 0.85 / bw, band * 0.9 / bh));
  let cx = (bx0 + bx1) / 2, cy = (by0 + by1 - lift) / 2;
  if (focus && bw * zz > innerWidth * 0.8) cx = Math.max(bx0 + innerWidth * 0.4 / zz, Math.min(bx1 - innerWidth * 0.4 / zz, focus.x)); // a long block: the staircase in view
  flyTo(cx, cy - ((topY + cardY) / 2 - innerHeight / 2) / zz, zz, 1400);
}
function drawPin(z, W, H) {
  if (!pin || performance.now() > pin.until) return;
  if (pin.b && !$('hcard').hidden) { // the found house: its roof outline glows
    const r0 = pin.b.rings[0], lift = pin.wh * K;
    ctx.beginPath();
    for (let i = 0; i < r0.length; i += 2) { const sx = (r0[i] - cam.x) * z + W / 2, sy = (r0[i + 1] - lift - cam.y) * z + H / 2; i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }
    ctx.closePath(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(214,58,58,' + (0.55 + 0.35 * Math.sin(performance.now() / 300)) + ')'; ctx.stroke();
  }
  const x = (pin.x - cam.x) * z + W / 2, y = (pin.y - pin.z * K - cam.y) * z + H / 2 - 6;
  const bob = Math.sin(performance.now() / 260) * 3;
  ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(pin.label).width + 16;
  ctx.fillStyle = 'rgba(214,58,58,.96)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 44 + bob, w, 22, 11); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 6, y - 23 + bob); ctx.lineTo(x + 6, y - 23 + bob); ctx.lineTo(x, y - 12 + bob); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(pin.label, x, y - 29 + bob);
}
$('search').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (!q) return;
  $('q').blur(); // the soft keyboard would cover the card
  if (/\d/.test(q) && /\p{L}{3}.*\s.*\d|\p{L}{3}\s*,?\s*\d/u.test(q) && !q.startsWith('@') && await findAddress(q)) return;
  const found = await select(q);
  if (found === null) return;
  if (found) { buzz('ok'); return; }
  closeCard(); buzz('err');
  if (/\s/.test(q) || /\d/.test(q) && /\p{L}{3}/u.test(q)) toast('Не нашёл «' + q + '». Адрес пиши так: Металургів 15 п.3, ник — без пробелов', 5000);
  else toast('@' + q.replace(/^@/, '') + ' не нашёлся в городе. Проверь имя', 4000);
});
$('zin').onclick = () => flyTo(cam.x, cam.y, cam.z * 1.7, 350);
$('zout').onclick = () => flyTo(cam.x, cam.y, cam.z / 1.7, 350);
$('map-center').onclick = () => flyTo(CX, CY, minZoom() * 1.3, 1200);
function toast(t, ms = 3200, fn = null) { const el = $('toast'); el.textContent = t; el.hidden = false; el.onclick = fn ? () => { el.hidden = true; fn(); } : null; el.classList.toggle('tap', !!fn); clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, ms); }
function openMine() { if (me.player && byName.get(('tg:' + me.player.name).toLowerCase())) select('tg:' + me.player.name, true); } // a toast about your invites opens your own card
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
  $('news').textContent = ev ? ev[1] : (n ? 'В Кривом Роге уже ' + n + ' ' + plural(n, 'житель', 'жителя', 'жителей') : 'Кривой Рог ждёт первых жителей');
}
setInterval(() => { if (appVisible()) showNews(); }, 4000);
$('news').onclick = () => { const m = $('news').textContent.match(/@([a-z0-9._]+)/i); if (m) select(m[1]); };

// ---------------------------------------------------------------- render
let last = performance.now(), lastCam = { x: cam.x, y: cam.y, z: cam.z }, fps = 60;
const tlStart = performance.now() + 600;

let frameId = null;
function scheduleFrame() {
  if (!BAKE && !frame.manual && frameId === null) frameId = requestAnimationFrame(frame);
}
function frame(now) {
  frameId = null;
  if (athome || shopScene.isOpen()) return; // Indoor scenes resume the city on exit.
  if (!frame.manual && !BAKE && !VIDEO && !TIMELAPSE && !appVisible()) return; // minimised or in the background: no frames until it is back (onAppVisibility below)
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; adaptDpr(dt); fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  const time = now / 1000;
  if (flight) {
    const k = Math.min(1, (now - flight.start) / flight.ms), e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
    cam.x = flight.from.x + (flight.to.x - flight.from.x) * e; cam.y = flight.from.y + (flight.to.y - flight.from.y) * e;
    cam.z = flight.from.z * Math.pow(flight.to.z / flight.from.z, e);
    if (k >= 1) flight = null;
  }
  if (fling) { // the map glides on after a swipe
    const k = Math.pow(0.92, dt * 60);
    cam.x -= fling.vx * dt * 1000 / cam.z; cam.y -= fling.vy * dt * 1000 / cam.z; fling.vx *= k; fling.vy *= k;
    if (Math.hypot(fling.vx, fling.vy) < 0.02) fling = null;
  }
  if (TIMELAPSE) timelapse(now);
  control.camera(dt); // in control mode the camera follows the character / the vehicle you ride
  if (watching) { // "Следить": the camera keeps the player in the middle, wherever they really are
    const a = social.cur.get(watching) || social.prev.get(watching), k = 1 - Math.exp(-dt * 4);
    if (a) { cam.x += (a.x - cam.x) * k; cam.y += (a.y - 1.5 - cam.y) * k; watchSeen = now; }
    else if (now - watchSeen > 4000) { const r = byName.get(('tg:' + watching).toLowerCase()); $('watch').firstChild.textContent = r && r.now ? `👁 ${r.n}: ${r.now}` : `👁 ${watching}: дома`; }
    if (now - watchUi > 700) { watchUi = now; const r = byName.get(('tg:' + watching).toLowerCase()); if (r) $('watch').firstChild.textContent = `👁 ${r.n} · ${r.now || '…'}`; }
  }
  clampCam();
  const z = cam.z, W = innerWidth, H = innerHeight;
  const v = { x0: cam.x - W / 2 / z, y0: cam.y - H / 2 / z, x1: cam.x + W / 2 / z, y1: cam.y + H / 2 / z };
  const night = nightAmount() * (0.85 + 0.15 * Math.max(0, Math.min(1, (z - 0.45) / 0.5))); // keep the overview readable at night
  bakedThisFrame = 0; spritesThisFrame = 0; frameT0 = performance.now();

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#e6edf3'; ctx.fillRect(0, 0, W, H);
  const M = [dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z), dpr * (H / 2 - cam.y * z)];
  ctx.setTransform(...M);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const s = chunkScale(z);
  let missing = false;
  if (RASTER.length && (z < VEC_MIN || frame.missing !== false)) drawRaster(v, z);
  if (z >= VEC_MIN) {
    const cm = 512 / s;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "medium"; // soft pixels
    if (orderX !== cam.x || orderY !== cam.y || orderW !== W || orderH !== H || orderZ !== z || orderS !== s) {
      orderX = cam.x; orderY = cam.y; orderW = W; orderH = H; orderZ = z; orderS = s;
      order.length = 0; // bake from the middle outwards
      for (let cy = Math.floor(v.y0 / cm); cy <= Math.floor(v.y1 / cm); cy++)
        for (let cx = Math.floor(v.x0 / cm); cx <= Math.floor(v.x1 / cm); cx++) if (!(cx < 0 || cy < 0 || cx * cm > MW || cy * cm > MH)) order.push([cx, cy, Math.hypot((cx + 0.5) * cm - cam.x, (cy + 0.5) * cm - cam.y)]);
      order.sort((a, b) => a[2] - b[2]);
    }
    // A smaller LRU than the visible set would evict the next chunk on every frame.
    chunkLimit = Math.max(44, order.length);
    for (const [cx, cy] of order) {
        const c = getChunk(s, cx, cy, !BAKE && !frame.force && !VIDEO);
        if (c) { if (s >= 12 && s <= z * dpr + 0.01) blit(c, cx * cm, cy * cm, cm, cm); else ctx.drawImage(c, cx * cm, cy * cm, cm + 0.5 / z, cm + 0.5 / z); continue; }
        missing = true;
        standIn(s, cx, cy, cm);
      }
  }
  if (z < VEC_MIN) chunkLimit = 44;
  while (chunks.size > chunkLimit) chunks.delete(chunks.keys().next().value);
  frame.missing = missing || (z < VEC_MIN && rasterPending);

  // ---- living layer
  { const hr = kyivHour(); life.density = hr < 5 ? 0.3 : hr < 6.5 ? 0.55 : hr < 9.5 ? 1.35 : hr < 16.5 ? 1 : hr < 19.5 ? 1.35 : hr < 22 ? 0.85 : 0.5;
    life.walkDensity = (hr < 5 ? 0.2 : hr < 6.5 ? 0.45 : hr < 22 ? 1 : hr < 23.5 ? 0.6 : 0.3) * (WEATHER.rainRate > 0.5 ? 0.55 : WEATHER.t <= -12 ? 0.6 : 1); } // and on foot: few at night, fewer in a downpour or a hard frost // rush hours and the empty night streets
  convoy.step(dt, life); // before the traffic: it yields to the column (kr/traffic.js)
  life.update(dt, v, z, now);
  control.update(dt, time, v, z);
  const items = [], lampsVis = [], smokeSrc = [], winLights = [], cutaways = [];
  const tilesV = z >= VEC_MIN ? tilesIn(v.x0 - 20, v.y0 - 10, v.x1 + 20, v.y1 + 140).map(([i, j]) => getTile(i, j)).filter(Boolean) : [];
  const inV = (x, y, m = 6) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  const ctrlSeen = new Set();
  if (z >= 3) stepDogs(life, dt, v, z, night, bldAt);
  if (s >= 4 && z >= VEC_MIN) {
    if (XMAS_ON && inV(XMAS.x, XMAS.y, 40)) items.push({ y: XMAS.y, fn: ctx => drawXmasTree(ctx, time, night) });
    if (inV(K95.x, K95.y, 40)) items.push({ y: K95.y - K95.R, fn: ctx => drawK95Lawn(ctx, night) }, { y: K95.y - 5.3, fn: ctx => drawK95Stele(ctx, night, 0) }, { y: K95.y + 5.3, fn: ctx => drawK95Stele(ctx, night, 1) }); // 95 Kvartal: the stele (kr/k95.js)
    if (XMAS_ON && (inV(XMAS.x, XMAS.y, 40) || inV(14300, PATH.y, 70))) { items.push({ y: PATH.y1 - 8, fn: drawPath }); for (const S of FAIR) items.push({ y: S[1], fn: ctx => drawFairStall(ctx, S, time, night) }); for (const i of TUNNEL_BAYS) { const xm = TUNNEL.x0 + i * 6 + 3; items.push({ y: pathY(xm) - TUNNEL.hw, fn: ctx => drawTunnel(ctx, 0, i) }, { y: pathY(xm) + TUNNEL.hw, fn: ctx => drawTunnel(ctx, 1, i) }); } items.push({ y: pathY(BAUBLE.x) + 0.1, fn: drawBauble }); for (const L of LEDS) items.push({ y: L[1], fn: ctx => drawLed(ctx, L) }); if (z >= 3) for (const w of stepFairWalkers(Date.now() / 1000, kyivHourNow())) items.push({ y: w.y, w }); } // the city's New Year tree and its fair (kr/xmas.js)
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
        if (p.kind === 'tree' || p.kind === 'yard_tree') { items.push({ y: treeY(p, t), p }); continue; }
        if (p.kind === 'snowman' || p.kind === 'car' || p.kind === 'grannies' || (p.kind === 'bench' && z >= 3 && night < 0.55 && p.n % 3 !== 0 && benchBusy(p)) || animOf(p) || (TALL.has(p.kind) && p.kind !== 'lamp')) items.push({ y: p.y, p });
        else if (p.kind === 'kids' && z >= 3 && p.n % 3 && night < 0.5) { for (const o of winterKidsItems(p, time)) items.push(o); }
        else if (p.kind === 'kids' && z >= 3 && night < 0.5) { const g = life.ensureGroup(p); for (const k of g.kids) items.push({ y: k.y, kid: k }); }
      }
      if (z >= 4) for (const a of t.areas) if (a.cls === 'market' && !(a.bb[0] > v.x1 || a.bb[2] < v.x0 || a.bb[1] > v.y1 + 5 || a.bb[3] < v.y0)) for (const st of marketStalls(a, (x, y) => inPath(a.path, x, y) && !onCarriageway(x, y, 1.6, true) && !t.blds.some(b => x > b.bb[0] - 1.5 && x < b.bb[2] + 1.5 && y > b.bb[1] - 1.5 && y < b.bb[3] + 1.5 && (pointInRing(b.rings[0], x, y) || pointInRing(b.rings[0], x + 1.5, y) || pointInRing(b.rings[0], x - 1.5, y) || pointInRing(b.rings[0], x, y + 1.5) || pointInRing(b.rings[0], x, y - 1.5))))) if (inV(st.x, st.y, 4)) items.push({ y: st.y, stall: st });
      for (const l of lampsOf(t)) if (inV(l.x, l.y, 4)) { items.push({ y: l.y, lamp: l }); lampsVis.push(l); }
      for (const c of controllersOf(t)) { if (ctrlSeen.has(c)) continue; ctrlSeen.add(c); for (const p of c.poles) if (inV(p.x, p.y, 18)) items.push({ y: p.y, pole: p }); }
      for (const sg of signsOf(t)) if (inV(sg.x, sg.y, 4)) items.push({ y: sg.y, sign: sg });
      for (const cp of catenaryOf(t).poles) if (inV(cp.x, cp.y, 4)) items.push({ y: cp.y, cpole: cp });
    }
  }
  for (const t of tilesV) for (const p of t.pts) if (p.kind === 'chimney' && inV(p.x, p.y, 60)) items.push({ y: p.y, p });
  plantItems(v, items, smokeSrc, s, night, time, WEATHER.snowRate > 0.02 || WEATHER.t < 1); // the blast furnaces (kr/plants.js)
  for (const w of life.walkers) if (inV(w.x, w.y, 10)) items.push({ y: w.y, w }); // off-screen people cost draw calls for nothing
  for (const w of life.crossers) if (inV(w.x, w.y, 10)) items.push({ y: w.y, w });
  for (const o of life.officers || []) if (inV(o.x, o.y, 10)) items.push({ y: o.y, cop: o });
  convoy.items(items, inV, night, time);
  for (const c of life.cars) if (inV(c.x, c.y, 10)) { items.push({ y: c.y, car: c }); if (z >= 3 && c.dwell > 0) for (const o of c.type === 'truck' ? crewItems(c, time) : riderItems(c, time)) items.push(o); }
  if (z >= 3) for (const o of dogItems(life, time)) items.push(o);
  ambientStep(life, dt, v, z, night, time, tilesV); ambientItems(items, life, v, z, night, time, tilesV); // yard scenes, tracks, steam (kr/ambient.js)
  for (const t of life.trams) if (inV(t.x, t.y, 20)) items.push({ y: t.y, tram: t });
  for (const m of life.trains || []) for (const c of m.cars) if (inV(c.x, c.y, 25)) items.push({ y: c.y, rcar: c });
  for (const b of life.belaz || []) if (inV(b.x, b.y, 15)) items.push({ y: b.y, belaz: b });
  for (const b of life.balls) items.push({ y: Math.max(b.y0, b.y1), ball: b });
  { // the players' day (kr/routine.js): at home, out for a walk, to the ATB, to the stop; the old stroll is the fallback
    const seen = [];
    control.items(items, inV, time, z, social); // your own character under control, and players others steer (kr/control.js)
    hangouts.items(items, inV, time, social, z); // players out for a coffee / a drink / a walk together (kr/hangout.js) replace their routine
    if (z >= 2.5) for (const list of homesByBld.values()) for (const { r, h } of list) if (r.tg && h.ex != null && inV(h.ex, h.ey, 330) && !hangouts.busy(r) && !control.busy(r)) {
      let a = routine.at(r, h, time, life.cars); if (a && a.fallback) a = night < 0.55 && z >= 3 ? strollAt(r, h, time) : null;
      if (a && inV(a.x, a.y, 4)) { items.push({ y: a.y, av: a }); social.track(r, a); seen.push({ r, a }); }
    }
    if (selected && selected.tg && selected.home && !$('card').hidden) {
      if (!seen.some(o => o.r === selected) && !hangouts.busy(selected) && !control.busy(selected)) routine.at(selected, selected.home, time, null);
      cardSkin.updateStatus(selected.now || '…');
    }
    routine.frame(seen, social);
  }
  if (!BAKE && !frame.force && !VIDEO) { // spend this frame's sprite budget on the houses nearest the middle of the screen first
    const bl = []; for (const it of items) if (it.b) bl.push([it.b, Math.hypot((it.b.bb[0] + it.b.bb[2]) / 2 - cam.x, (it.b.bb[1] + it.b.bb[3]) / 2 - cam.y)]);
    bl.sort((a, b) => a[1] - b[1]);
    for (const [b] of bl) if (!buildingSprite(b, s, 'day', true)) break;
  }
  items.sort((a, b) => a.y - b.y);
  const lit = night > 0;
  if (lit) {
    if (!lightCv || lightCv.width !== canvas.width || lightCv.height !== canvas.height) { lightCv = mkCanvas(canvas.width, canvas.height); lctx = lightCv.getContext('2d'); }
    lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, lightCv.width, lightCv.height); lctx.setTransform(...M);
  }
  litN = 0;
  drawAmbientGround(ctx, v, z, time, tilesV, night);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
  for (const it of items) {
    if (it.b) {
      const b = it.b, sp = buildingSprite(b, s, 'day', !BAKE && !frame.force && !VIDEO);
      if (!sp) { frame.missing = true; continue; }
      blit(sp.c, sp.X0, sp.Y0, sp.w, sp.h);
      if (b.lm === 3) drawClockDial(ctx, b, false); // the hands move
      if (b._cat && z >= 4) drawCat(ctx, b._cat, time);
      if (b._flag && z >= 3) drawFlag(ctx, b._flag, time);
      const list = homesByBld.get(b.id);
      if (list && z >= 4) for (const { r, h } of list) { if (r === selected) drawFlat(ctx, roomPic(r, night, 96, 48) || roomImage(hash(r.u), time, night, null, r.look && roomColours(r.look)), h, b); else drawLitWindow(ctx, h, b, 0); cutaways.push({ r, h, b }); } // an edge-on or hidden wall: the room moves where it is seen (kr/flatmark.js)
      if (lit) {
        winLights.push(b);
        const X1 = sp.X0 + sp.w, Y1 = sp.Y0 + sp.h;
        for (let k = 0; k < litN; k += 4) if (litR[k] < X1 && litR[k + 2] > sp.X0 && litR[k + 1] < Y1 && litR[k + 3] > sp.Y0) { // over a lit house: hide its light
          lctx.globalCompositeOperation = 'destination-out'; blit(sp.c, sp.X0, sp.Y0, sp.w, sp.h, lctx); break;
        }
        lctx.globalCompositeOperation = 'lighter';
        const se = buildingSprite(b, s, 'emi', !BAKE && !frame.force && !VIDEO);
        if (se) {
          blit(se.c, se.X0, se.Y0, se.w, se.h, lctx); if (z >= 2.5) { drawTVs(lctx, b, time, night); drawWinLife(lctx, b, time, night, WIN_TAPS); }
          if (litN + 4 > litR.length) { const g = new Float64Array(litR.length * 2); g.set(litR); litR = g; }
          litR[litN++] = se.X0; litR[litN++] = se.Y0; litR[litN++] = se.X0 + se.w; litR[litN++] = se.Y0 + se.h;
        }
        lctx.globalCompositeOperation = 'source-over';
      }
    } else if (it.p) {
      const p = it.p;
      if (p.kind === 'tree' || p.kind === 'yard_tree') drawTree(ctx, p.x, p.y, treeType(p.n, 'street'), p.n & 3, s, p.n, p.r, z >= 2.5 ? { time, shake: treeShake(p, time) } : undefined);
      else if (p.kind === 'snowman') drawSnowman(ctx, p.x, p.y, p.n);
      else if (p.kind === 'car') drawParkedCar(ctx, p);
      else if (animOf(p)) drawAnimProp(ctx, p, time, night);
      else if (p.kind === 'grannies' || p.kind === 'bench') drawGrannies(ctx, p, time, night);
      else if (TALL.has(p.kind)) groundProp(ctx, p, s, true);
      else if (p.kind === 'chimney') { drawStack(ctx, p.x, p.y, p.n); smokeSrc.push([p.x, p.y, p.n, true]); }
    } else if (it.kid) drawKid(ctx, it.kid, time);
    else if (it.lamp) drawLamp(ctx, it.lamp.x, it.lamp.y);
    else if (it.pole || it.sign) {
      const p = it.pole || it.sign;
      if (it.pole) drawSignalPole(ctx, p, night, undefined, lit ? lctx : null);
      else drawSign(ctx, p, lit ? lctx : null);
      if (lit && p.ctrl) { // nearer buildings mask the signal glow like a lit window
        if (litN + 4 > litR.length) { const g = new Float64Array(litR.length * 2); g.set(litR); litR = g; }
        litR[litN++] = p.x - 14; litR[litN++] = p.y - 20; litR[litN++] = p.x + 14; litR[litN++] = p.y + 10;
      }
    }
    else if (it.cop) drawOfficer(ctx, it.cop, time);
    else if (it.cpole) drawCatPole(ctx, it.cpole);
    else if (it.fn) { it.fn(ctx); if (it.occ && lctx && night > 0.05) { lctx.globalCompositeOperation = 'destination-out'; it.occ(lctx); lctx.globalCompositeOperation = 'source-over'; } if (it.lit && lctx) { lctx.globalCompositeOperation = 'lighter'; it.lit(lctx); lctx.globalCompositeOperation = 'source-over'; } } // occ: what of it hides the lit windows behind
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
    else if (it.av) { const a = it.av; if (a.alpha < 1) ctx.globalAlpha = Math.max(0, a.alpha); if (a.dog) drawDog(ctx, a, time); drawAvatar(ctx, a.x, a.y, a.look, a.dir, a.step, 0.85); if (a.bag) drawBag(ctx, a); ctx.globalAlpha = 1; }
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
  stepFlocks(life, dt, v, z, night, bldAt); drawFlocks(ctx, life, time);
  for (const p of life.fx) drawFx(ctx, p);
  for (const [x, y, zz, big] of smokeSrc) life.emitSmoke(x, y, zz, big, dt);
  for (const sm of life.smoke) if (inV(sm.x, sm.y - sm.z * K, 60)) drawSmoke(ctx, sm);
  drawAmbientAir(ctx, v, z, time);

  // ---- night: darken the world, then add the lights
  if (night > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${255 - 182 * night | 0},${255 - 172 * night | 0},${255 - 125 * night | 0})`; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(...M);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = night;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lightCv, 0, 0); ctx.setTransform(...M); // the windows, hidden where a nearer house stands
    { const h = kyivHour(), A = params.get('asleep'); setWindowsAsleep(A ? +A : params.get('time') ? 0 : h >= 23 ? (h - 23) * 0.3 : h < 1 ? 0.3 + h * 0.3 : h < 5 ? 0.6 + Math.min(1, h - 1) * 0.3 : h < 8 ? 0.9 - (h - 5) * 0.3 : 0); } // past midnight most rooms go dark, from five the early risers light up
    noteLitBuildings(winLights);
    ctx.globalAlpha = 1;
    for (const l of lampsVis) {
      const lx = l.x - 0.8, ly = l.y - 3.8; // the head of the lamp sprite (its arm reaches left), not the air beside it
      const lk = lampK(l, time, night); if (lk <= 0) continue; // the lamps come on one by one; a few flicker
      ctx.globalAlpha = 0.42 * night * lk; ctx.drawImage(lampGlow(), lx - 10, l.y + 0.2 - 5, 20, 10); ctx.globalAlpha = 1; // a soft sodium pool on the snow under the head
      ctx.fillStyle = `rgba(255,236,190,${night * lk})`; ctx.fillRect(lx - 0.35, ly, 0.7, 0.25);
    }
    if (z >= 2.5) { // people keep their silhouettes in the dark: a faint cold rim of the sky on each figure (the night filter darkens them too)
      ctx.globalAlpha = 0.5 * night; ctx.fillStyle = 'rgb(70,84,120)';
      for (const w of life.walkers) if (inV(w.x, w.y, 4) && (w.a ?? 1) > 0.5) { const hx = w.x, hy = w.y - 1.0 * K; ctx.beginPath(); ctx.ellipse(hx, hy, 0.42, 0.85, 0, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    for (const c of life.cars) if (inV(c.x, c.y, 10)) drawCarLights(ctx, c);
    if (convoy.active) for (const c of convoy.cars) if (inV(c.x, c.y, 10)) drawCarLights(ctx, c);
    if (control.lit) for (const c of control.lit) drawCarLights(ctx, c);
    drawIndustryLights(ctx, life, night, time, inV);
    drawAmbientNight(ctx, life, night, time, inV); ctx.globalCompositeOperation = 'lighter';
    if (XMAS_ON && (inV(XMAS.x, XMAS.y, 50) || inV(14300, PATH.y, 70))) drawXmasGlow(ctx, time, night);
    // the steelworks at night: floodlit stacks, the plume lit orange from below, red aviation lights blinking on the tall ones
    for (const [x, y, hgt, big] of smokeSrc) { if (!big) continue;
      const top = y - hgt * K, blink = Math.floor(time * 0.9 + x * 0.01) % 2 === 0;
      ctx.globalAlpha = 0.3 * night; ctx.drawImage(redGlow(1), x - hgt * 0.25, top - hgt * 0.22, hgt * 0.5, hgt * 0.3); // the plume's underside lit orange
      ctx.globalAlpha = 0.45 * night; ctx.drawImage(redGlow(1), x - 8, y - 4, 16, 6); // floodlights at the foot
      if (hgt >= 30 && blink) { ctx.globalAlpha = night; ctx.fillStyle = '#ff2a1a'; ctx.fillRect(x - 0.35, top - 0.5, 0.7, 0.5); ctx.globalAlpha = 0.6 * night; ctx.drawImage(redGlow(), x - 3, top - 3, 6, 6); }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const { r, h, b } of cutaways) { ctx.globalAlpha = 0.85 * night; if (r === selected) drawFlat(ctx, roomPic(r, night, 96, 48) || roomImage(hash(r.u), time, night, null, r.look && roomColours(r.look)), h, b); else drawLitWindow(ctx, h, b, night); }
    ctx.globalAlpha = 1;
    if (s < 4 && z >= VEC_MIN) farLights(tilesV, v, z, night);
  }

  hangouts.draw(ctx, time, z, v, social); chat.draw(ctx, time, z, v, social.cur); // mood emojis, hangout chatter, chat speech bubbles (before social.draw swaps its frame)
  drawAmbientTop(ctx, time); // speech bubbles of the passers-by
  social.draw(ctx, time, z, v); // greetings between players: bubbles, snowballs, friends' windows
  control.draw(ctx, M, time, z, v); // stop signs, route numbers, the way you walk

  // ---- screen-space finish: snowfall, grade, vignette, labels
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const snowK = params.has('snow') || VIDEO || TIMELAPSE ? SNOW : WEATHER.snowRate;
  if (snowK > 0) snowfall.draw(ctx, W, H, dt, (cam.x - lastCam.x) * z, (cam.y - lastCam.y) * z, snowK, night);
  drawAmbientScreen(ctx, W, H, dt, night, time, (cam.x - lastCam.x) * z, (cam.y - lastCam.y) * z); // rain, fog
  { // the city's sound around the camera (muted until the player turns it on)
    const R2 = 60 * 60, nr = (x, y) => (x - cam.x) ** 2 + (y - cam.y) ** 2 < R2; let nc = 0, np = 0, tr = false, dg = false, bd = false;
    for (const c of life.cars) if (nr(c.x, c.y)) { nc++; if (c.type === 'trolley') tr = true; }
    for (const t of life.trams) if (nr(t.x, t.y)) tr = true;
    for (const w of life.walkers) if (nr(w.x, w.y)) np++;
    for (const d of life.dogs || []) if (nr(d.x, d.y)) dg = true;
    for (const f of life.flocks || []) if (nr(f.cx, f.cy)) bd = true;
    updateSound({ z: cam.z, night, wind: snowfall.wind, snow: Math.min(1, snowK), nearCars: nc, nearTram: tr, nearPeople: np, kidsNear: false, dogsNear: dg, birdsNear: bd, industryNear: mood.ti || 0 });
  }
  const graded = atmosphere(W, H, z, night, tilesV, now);

  if (night > 0.3) { // low cloud lit orange from below by the town and the steelworks
    ctx.globalCompositeOperation = 'lighter'; const sg = ctx.createLinearGradient(0, 0, 0, H * 0.6);
    sg.addColorStop(0, `rgba(255,140,70,${0.10 * night * (0.4 + 0.6 * mood.ind)})`); sg.addColorStop(1, 'rgba(255,140,70,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H * 0.6); ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalCompositeOperation = 'source-over';
  if (!graded) ctx.drawImage(gradeLayer(W, H, night), 0, 0, W, H); // the cool winter grade and the vignette: one cached quarter-size layer
  drawLabels(v, z, W, H);
  flushBubbles(ctx, dpr, W, H); // every speech bubble of the frame, laid out together over the labels (kr/bubbles.js)
  if (selected && !$('card').hidden) { // a big animated portrait of the flat inside the card
    const cr = $('card-room'), g = cr.getContext('2d');
    g.imageSmoothingEnabled = false; g.drawImage(roomPic(selected, night, cr.width, cr.height) || roomImage(hash(selected.u), time, night, null, selected.look && roomColours(selected.look)), 0, 0, cr.width, cr.height);
  }
  lastCam = { x: cam.x, y: cam.y, z: cam.z };
  scheduleFrame();
}

// a tree's place in the draw order among the blocks around it (kr/draw.js treeSortY), worked out once its yard is
// planned (the plan has the tiles round it loaded, and may have moved the tree off a wall)
function treeY(p, t) {
  if (p._sy !== undefined && p._syx === p.x) return p._sy;
  if (!t.yard) return p.y;
  const bl = [];
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const n = getTile(t.i + di, t.j + dj);
    if (n) for (const b of n.blds) if (b.bb[3] > p.y && b.bb[0] < p.x + 6 && b.bb[2] > p.x - 6) bl.push(b);
  }
  p._sy = treeSortY(p, bl); p._syx = p.x;
  return p._sy;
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
// all the screen-wide grading is baked into one small overlay canvas (quarter resolution, smooth gradients),
// rebuilt only when the light, the zoom band or the district mood changes, and laid over the frame in one draw
const atmoC = mkCanvas(64, 64), comboC = mkCanvas(64, 64); let atmoKey = '', comboKey = '';
function atmosphere(W, H, z, night, tilesV, now) {
  updateMood(tilesV, now);
  mood.ind += (mood.ti - mood.ind) * 0.05; mood.priv += (mood.tp - mood.priv) * 0.05; // ease between districts
  const day = 1 - night, far = Math.min(1, 0.35 + 1.2 / Math.max(z, 0.4));
  const q = v => Math.round(v * 24) / 24;
  const key = [W, H, q(far), q(night), q(mood.ind), q(mood.priv)].join();
  if (key !== atmoKey) {
    atmoKey = key;
    const w = Math.max(8, Math.ceil(W / 4)), h = Math.max(8, Math.ceil(H / 4));
    if (atmoC.width !== w || atmoC.height !== h) { atmoC.width = w; atmoC.height = h; }
    const g0 = atmoC.getContext('2d'), N = q(night), D = 1 - N, I = q(mood.ind), PV = q(mood.priv), F = q(far);
    g0.clearRect(0, 0, w, h);
    // aerial perspective: the top of the screen is farther away, so it sinks into the winter haze
    let g = g0.createLinearGradient(0, 0, 0, h * 0.55);
    g.addColorStop(0, `rgba(${200 - 150 * N | 0},${212 - 150 * N | 0},${228 - 130 * N | 0},${0.22 * F})`); g.addColorStop(1, 'rgba(210,220,232,0)');
    g0.fillStyle = g; g0.fillRect(0, 0, w, h * 0.55);
    // low December sun from the south-west: warm on that side, cold blue toward the north-east
    if (D > 0.05) {
      g = g0.createLinearGradient(0, h, w, 0);
      g.addColorStop(0, `rgba(255,186,120,${0.13 * D})`); g.addColorStop(0.55, 'rgba(255,230,200,0)'); g.addColorStop(1, `rgba(80,110,180,${0.10 * D})`);
      g0.fillStyle = g; g0.fillRect(0, 0, w, h);
    }
    // the ore district: rusty smog over plants, pits and tailings
    if (I > 0.02) {
      g = g0.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(165,118,96,${(0.16 * (0.5 + 0.5 * D) + 0.05) * I})`); g.addColorStop(0.6, `rgba(168,124,100,${0.09 * I})`); g.addColorStop(1, `rgba(176,120,90,${0.04 * I})`);
      g0.fillStyle = g; g0.fillRect(0, 0, w, h);
    }
    // dusk: the sky behind the haze goes peach and lilac while the lamps come on
    const DU = Math.sin(Math.PI * Math.min(1, N * 1.15));
    if (DU > 0.05 && N < 0.97) {
      g = g0.createLinearGradient(0, 0, 0, h * 0.7);
      g.addColorStop(0, `rgba(255,150,112,${0.32 * DU})`); g.addColorStop(0.45, `rgba(214,140,170,${0.14 * DU})`); g.addColorStop(1, 'rgba(160,130,190,0)');
      g0.fillStyle = g; g0.fillRect(0, 0, w, h * 0.7);
      g0.fillStyle = `rgba(120,96,170,${0.07 * DU})`; g0.fillRect(0, 0, w, h);
    }
    // the private sector: blue wood and coal smoke lying low between the houses
    if (PV > 0.02) {
      g = g0.createLinearGradient(0, h * 0.2, 0, h);
      g.addColorStop(0, `rgba(170,180,195,${0.14 * PV})`); g.addColorStop(1, `rgba(150,160,180,${0.05 * PV})`);
      g0.fillStyle = g; g0.fillRect(0, 0, w, h);
    }
  }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
  const glow = mood.ind > 0.02 && night > 0.1;
  if (!glow && night <= 0.3) { // nothing is laid between the haze and the grade: both go over the frame as one pre-composited layer (one full-screen pass, not two)
    const gl = gradeLayer(W, H, night), ck = atmoKey + '|' + gradeLayer.key;
    if (comboKey !== ck && atmoC.width === gl.width && atmoC.height === gl.height) {
      if (comboC.width !== gl.width || comboC.height !== gl.height) { comboC.width = gl.width; comboC.height = gl.height; }
      const g = comboC.getContext('2d'); g.clearRect(0, 0, comboC.width, comboC.height); g.drawImage(atmoC, 0, 0); g.drawImage(gl, 0, 0); comboKey = ck;
    }
    if (comboKey === ck) { ctx.drawImage(comboC, 0, 0, W, H); return true; }
  }
  ctx.drawImage(atmoC, 0, 0, W, H);
  // the steelworks glow at night: a pour at the furnace flickers through the smog
  if (glow) {
    ctx.globalCompositeOperation = 'lighter';
    const ph = 0.85 + 0.15 * Math.sin(now / 1700) * Math.sin(now / 610);
    ctx.globalAlpha = Math.min(1, 0.22 * mood.ind * night * ph / 0.22);
    if (!atmosphere.glow) { const c = atmosphere.glow = mkCanvas(64, 64), gg = c.getContext('2d'), rg = gg.createRadialGradient(32, 64, 0, 32, 64, 64); rg.addColorStop(0, 'rgba(255,120,40,.22)'); rg.addColorStop(1, 'rgba(255,90,30,0)'); gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64); }
    const R = Math.max(W, H) * 0.9; ctx.drawImage(atmosphere.glow, W * 0.5 - R, H * 1.15 - R, R * 2, R);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
}

function redGlow(orange = 0) {
  const k = orange ? 'co' : 'cr'; if (redGlow[k]) return redGlow[k];
  const c = redGlow[k] = mkCanvas(32, 32), g = c.getContext('2d'), rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, orange ? 'rgba(255,140,50,.8)' : 'rgba(255,60,40,.9)'); rg.addColorStop(1, orange ? 'rgba(255,110,40,0)' : 'rgba(255,40,30,0)'); g.fillStyle = rg; g.fillRect(0, 0, 32, 32); return c;
}
function gradeLayer(W, H, night) {
  const nb = Math.round(night * 8), key = W + 'x' + H + ':' + nb;
  if (gradeLayer.key === key) return gradeLayer.c;
  const n = nb / 8, w = Math.ceil(W / 4), h = Math.ceil(H / 4), c = gradeLayer.c && gradeLayer.c.width === w && gradeLayer.c.height === h ? gradeLayer.c : mkCanvas(w, h), g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.fillStyle = n > 0.5 ? 'rgba(30,50,110,.07)' : 'rgba(150,185,230,.09)'; g.fillRect(0, 0, w, h);
  const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.hypot(w, h) * 0.62);
  vg.addColorStop(0, 'rgba(10,20,40,0)'); vg.addColorStop(1, `rgba(10,20,40,${0.28 + 0.15 * n})`);
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
  gradeLayer.key = key; gradeLayer.c = c; return c;
}
function lampGlow() {
  return lampGlow.c || (lampGlow.c = (() => { const c = mkCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,150,60,1)'); gr.addColorStop(0.4, 'rgba(255,130,40,.4)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; })());
}
function farLights(tilesV, v, z, night) {
  ctx.globalCompositeOperation = 'lighter';
  // lit windows on the walls that face the viewer, one dot per ~7 m of wall per floor, ~30% of them on
  const sz = Math.max(1.1, 1.7 / z);
  ctx.fillStyle = `rgba(255,214,140,${night})`;
  for (const t of tilesV) for (const b of t.blds) {
    if (b.kind !== 'apt' && b.kind !== 'house') continue;
    if (b.bb[2] < v.x0 || b.bb[0] > v.x1 || b.bb[1] - 60 > v.y1 || b.bb[3] < v.y0) continue;
    if (!b._fl) {
      const out = [], r = b.rings[0], n = r.length / 2, wh = wallHeight(b), lv = Math.max(1, b.lv || 1);
      let sd = b.seed >>> 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
        if (L < 5 || -(x2 - x1) / L < 0.25) continue; // only walls whose outward normal points at the viewer
        for (let k = 0; k < Math.floor(L / 7); k++) for (let f = 0; f < lv; f++) {
          sd = (sd * 1103515245 + 12345) >>> 0;
          if ((sd >>> 16) % 100 > 40) continue;
          const u = (k + 0.5) / Math.floor(L / 7), hgt = Math.min(wh - 1, f * wh / lv + 1.4);
          out.push(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u - hgt * K);
        }
      }
      b._fl = out;
    }
    const fl = b._fl;
    for (let i = 0; i < fl.length; i += 2) ctx.fillRect(fl[i] - sz / 2, fl[i + 1] - sz * 0.8, sz, sz * 0.8);
  }
  // street lamps: a warm dot and a soft pool, so the street grid shows at night from far away
  const rr = Math.max(6, 2.2 / z), d = Math.max(0.8, 1.6 / z);
  const glow = lampGlow();
  ctx.globalAlpha = 0.32 * night;
  for (const t of tilesV) for (const l of lampsOf(t)) {
    if (l.x < v.x0 || l.x > v.x1 || l.y < v.y0 || l.y > v.y1) continue;
    ctx.drawImage(glow, l.x - rr, l.y - rr * 0.6, rr * 2, rr * 1.2); // a soft pool, no rings
  }
  ctx.globalAlpha = 1; ctx.fillStyle = `rgba(255,205,130,${night})`;
  for (const t of tilesV) for (const l of lampsOf(t)) if (l.x >= v.x0 && l.x <= v.x1 && l.y >= v.y0 && l.y <= v.y1) ctx.fillRect(l.x - d / 2, l.y - d / 2, d, d);
  ctx.globalCompositeOperation = 'source-over';
}

function drawLabels(v, z, W, H) {
  drawPin(z, W, H);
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
    if (!sel && control.active && me.player && r.n === me.player.name) continue; // me out walking: the marker over my head is enough
    const av = r.tg && (routine.drawn.get(r) || hangouts.drawn.get(r)), fa = flatLabelAt(h), x = av ? sx(av.x) : sx(fa.x), y = av ? sy(av.y - 3.9) - 4 : sy(fa.y) - 4; // a player out of the house: the label follows the figure; at home, the flat's marker
    if (x < -60 || x > W + 60 || y < -20 || y > H + 40) continue;
    const fr = r.tg && social.isFriend(r.n); // neighbours' labels come first and carry a heart
    cand.push({ r, x, y, sel, fr, d: sel ? -1 : Math.hypot(x - W / 2, y - H / 2) - (fr ? 1e4 : 0) });
  }
  cand.sort((a, b) => a.d - b.d);
  const used = [];
  for (const c of cand.slice(0, 60)) {
    const big = c.sel, fs = big ? 15 : 11, ph = big ? 22 : 17;
    ctx.font = `700 ${fs}px system-ui, sans-serif`;
    const t = c.r.tg ? (c.fr ? '♥ ' : '') + c.r.n + (c.r.icon ? ' ' + c.r.icon : '') : '@' + c.r.u, w = ctx.measureText(t).width + 12;
    if (!big && (used.length >= 40 || used.some(p => Math.abs(p[0] - c.x) < (p[2] + w) / 2 && Math.abs(p[1] - c.y) < ph))) continue;
    used.push([c.x, c.y, w]); reserveRect(c.x - w / 2, c.y - ph + 1, w, ph + 5);
    if (big) { // the one picked: a tag with a pointer
      ctx.fillStyle = 'rgba(214,58,58,.95)'; ctx.beginPath(); ctx.roundRect(c.x - w / 2, c.y - ph + 1, w, ph, ph / 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(c.x - 4, c.y + 1); ctx.lineTo(c.x + 4, c.y + 1); ctx.lineTo(c.x, c.y + 6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(t, c.x, c.y - 5);
    } else { // the rest: quiet outlined names, like the street names, so the town is not papered with tags
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(20,24,40,.8)'; ctx.lineWidth = 3; ctx.strokeText(t, c.x, c.y - 4);
      ctx.fillStyle = c.r.tg ? (c.fr ? '#ffd1dc' : '#fff4d6') : '#e3ecf5'; ctx.fillText(t, c.x, c.y - 4);
    }
  }
}

// ---------------------------------------------------------------- players: join through the Telegram channel, make a character, move in
const me = { conf: null, member: false, player: null, channel: null };
const inTg = () => !!(tg && tg.initData);
async function api(path, body = {}) {
  try {
    const r = await fetch(path, { method: 'POST', keepalive: true, signal: AbortSignal.timeout ? AbortSignal.timeout(12e3) : undefined, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: tg && tg.initData, ...body }) });
    return { ok: r.ok, status: r.status, d: await r.json().catch(() => null) ?? {} };
  } catch (e) { return { ok: false, status: 0, d: {} }; }
}
const routine = new Routine();
const convoy = new Convoy({ cam, fly: (x, y, z) => flyTo(x, y, z, 1600) });
const social = new Social({ api, me: () => me, inTg, mine: openMine, find: n => byName.get(('tg:' + n).toLowerCase()), select: n => select('tg:' + n, true), toast, buzz, card: () => $('card').hidden ? null : selected });
const DEMO_LIFE = params.has('demo_life'); // canned chat + two hangouts near the camera, for screenshots outside Telegram
const chat = new Chat({ syncBack, closeCards, api, me: () => me, inTg, toast, buzz, select: n => { homeScene.close(true); select('tg:' + n, true); }, demo: DEMO_LIFE });
// "Следить" from a player's card: the camera follows them; a drag or ✕ stops it
let watching = null, watchSeen = 0, watchUi = 0;
{ const w = document.createElement('div'); w.id = 'watch'; w.className = 'panel'; w.hidden = true; w.innerHTML = '<span></span><button aria-label="Не следить">✕</button>'; document.body.appendChild(w);
  const st = document.createElement('style'); st.textContent = '#watch{position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--top, 0px) + 64px);max-width:calc(100% - 24px);display:flex;align-items:center;gap:8px;padding:6px 6px 6px 14px;border-radius:999px;font-size:13px;font-weight:600;box-shadow:var(--sh);z-index:6}#watch span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#watch button{width:28px;height:28px;border-radius:50%;padding:0;background:rgba(22,26,48,.08);color:var(--ink)}body.ctl #watch{top:calc(var(--top, 0px) + 104px)}'; document.head.appendChild(st);
  w.lastChild.onclick = () => stopWatch(); }
function startWatch(name) {
  watching = String(name).toLowerCase(); watchSeen = performance.now(); watchUi = 0;
  if (control.active) { control.follow = false; control.ui.me.hidden = false; } // one camera at a time: «◎ К персонажу» brings mine back
  const r = byName.get(('tg:' + name).toLowerCase()); $('watch').firstChild.textContent = '👁 ' + (r ? r.n : name); $('watch').hidden = false;
  closeCard(); if (cam.z < 3.5) cam.z = 4.5; buzz('sel');
  if (r && r.home && !social.cur.get(watching)) { const h = r.home; cam.x = h.ex; cam.y = h.ey; } // at home (or out of sight): start at the house
}
function stopWatch() { watching = null; $('watch').hidden = true; }
// "К игроку": go there yourself, on foot, by marshrutka or in your car — to where they are now, or to their house
function visitPlayer(name) {
  const k = String(name).toLowerCase(), r = byName.get(('tg:' + name).toLowerCase()); if (!r) return false;
  const a = social.cur.get(k) || social.prev.get(k), h = r.home;
  const p = a ? { x: a.x, y: a.y, label: r.n } : h ? { x: h.ex + (h.nx || 0) * 3, y: h.ey + (h.ny || 0) * 3, label: 'дом ' + r.n } : null;
  if (!p) return false;
  const ok = control.travelTo(p); if (ok) closeCard(); return ok;
}
const control = new Control({ life, cam, canvas, toast, buzz, api, phone: () => phone, house: p => houseAt(p), bldInfo: b => { const L = homesByBld.get(b.id) || [], my = me.player && me.player.name; let mine = false, players = 0; for (const { r } of L) if (r.tg) { if (r.n === my) mine = true; else players++; } return { mine, players }; }, enterShop: B => shopScene.open(B), enterHome: () => phone.o.enterHome(), intercom: B => intercom(B), openCars: () => phone.open('cars'), unwatch: () => stopWatch(), syncBack: () => syncBack(), me: () => me, inTg, conf: () => me.conf, find: n => byName.get(('tg:' + n).toLowerCase()), hit: p => social.hit(p, cam.z), look: () => me.player ? cleanLook(me.player.look) : draft.look, night: nightAmount, hidden: () => picking || VIDEO || TIMELAPSE || BAKE || !$('join').hidden });
const phone = new Phone({ syncBack, atHome: () => visit.atHome(), toCity: () => homeScene.close(true), ctl: () => control, chat, mine: openMine, editLook: () => { if (me.player) openEditor(); else openJoin(); }, kyiv: () => { const ms = Date.now(); return new Date(ms + kyivOffset(ms) * 60000); }, weather: () => weatherLabel('ru'), night: nightAmount, buzz, toast, home: () => (me.player && me.player.home) || null, flyHome: () => { const r = me.player && byName.get(('tg:' + me.player.name).toLowerCase()); const h = r && r.home; if (h) flyTo(h.ex, h.ey, Math.max(cam.z, 4.5), 1400); }, enterHome: () => goInside(), unread: () => chat.unread || 0, api,
  parkSpot: () => { const h = myHome(); if (!h) return null; const k = parkSpot(h.ex, h.ey, 70, true) || parkSpot(h.ex, h.ey, 70); if (k && Math.hypot(k.x - h.ex, k.y - h.ey) < 78) return { x: k.x, y: k.y, dx: k.dx, dy: k.dy }; const nx = h.nx || 0, ny = h.ny || 1; return { x: h.ex + nx * 7, y: h.ey + ny * 7, dx: -ny, dy: nx }; }, // the yard by my entrance (kr/drive.js); if its streets are not loaded, just out front
  carBought: async coins => { quests.setCoins(coins); if (athome && Number.isInteger(homeScene.opt.coins)) homeScene.opt.coins = coins; control.pollT = 0; const r = await api('/api/me'); if (r.ok) me.car = r.d.car || null; quests.load(); const h = myHome(); if (h && !athome) flyTo(h.ex, h.ey, Math.max(cam.z, 5), 1200); } });
const quests = new Quests({ api, toast, buzz, syncBack, ctl: () => athome || shopScene.isOpen() ? null : control, atHome: () => visit.atHome(), mine: () => !!(me.player && me.player.home) });
const hangouts = new Hangouts({ api, me: () => me, inTg, toast, mine: openMine, buzz, chat, demo: DEMO_LIFE, find: n => byName.get(('tg:' + n).toLowerCase()), select: n => select('tg:' + n, true), card: () => $('card').hidden ? null : selected, ctl: () => control, watch: startWatch, visit: visitPlayer, travel: p => { const ok = control.travelTo(p); if (ok) closeCard(); return ok; }, live: () => !!(me.conf && 'channel' in me.conf) });
const flatEditor = new FlatEditor({ api, toast, saved: (patch, month, coins) => { flatInfo.set(me.player.name, { d: { patch, month }, t: Date.now() }); quests.setCoins(coins); } }); // my card shows the flat as I furnish it
const shopScene = new ShopScene({ api, buzz, look: control.o.look, night: nightAmount, changed: open => {
  syncBack();
  if (open) { startFocus = true; goInside.pending = null; flight = fling = null; }
  else { last = performance.now(); scheduleFrame(); }
} });
const homeScene = new HomeScene({ edit: () => phone.buying ? toast('Дождись завершения покупки') : flatEditor.open(homeScene), kyiv: () => { const ms = Date.now(); return new Date(ms + kyivOffset(ms) * 60000); }, weather: () => weatherLabel('ru'), night: nightAmount, snow: () => WEATHER.snowRate > 0.05, buzz, look: () => me.player ? cleanLook(me.player.look) : draft.look, who: () => me.player ? me.player.name : '', phone: () => phone.open(),
  acted: k => {
    if (!inTg() || !me.player || !homeScene.isOpen()) return;
    if (homeScene.opt.owner) {
      if (k !== 'guests' || !visit.cur || visit.cur.credited) return;
      visit.cur.credited = true;
    }
    api('/api/home/act', { k });
  },
  changed: (open, out) => {
    if (open) shopScene.close();
    athome = open; document.body.classList.toggle('athome', open); syncBack();
    if (open) {
      startFocus = true; goInside.pending = null; flight = fling = null;
      if (inTg() && me.player && !homeScene.opt.owner) visit.hostIn();
      homeScene.visible(appVisible()); return;
    }
    flatEditor.close();
    const h = homeScene.home || myHome();
    if (visit.cur?.st === 'in') visit.leave();
    visit.hostOut();
    if (out && Number.isFinite(h?.ex) && Number.isFinite(h.ey)) {
      const a = control.av;
      if (control.active && a) { a.x = h.ex; a.y = h.ey; control.path = null; }
      cam.x = h.ex; cam.y = h.ey; cam.z = Math.max(cam.z, 4.5);
    }
    last = performance.now(); scheduleFrame();
  } });
const visit = new Visit({ syncBack, prepare: () => {
  phone.close(); quests.close(); chat.close(); closeCards(); homeScene.close(false);
}, api, toast, buzz, home: () => homeScene, myHome: () => myHome(), resident: n => { const r = byName.get(('tg:' + n).toLowerCase()); return r ? { home: r.home || homeFor(r.p), look: r.look } : null; } });
chat.o.atHome = () => visit.atHome();
chat.o.onVisits = d => visit.onVisits(d);
function intercom(B) { // the context menu's "🔔 Домофон": the players living in this house (kr/visit.js)
  if (!me.player || !me.player.home) { toast('🔔 Сначала заселись — тогда сможешь ходить в гости', 3500); return; }
  const my = me.player.name, L = (homesByBld.get(B.id) || []).filter(({ r }) => r.tg && r.n !== my).map(({ r, h }) => ({ n: r.n, floor: h && h.floor })).slice(0, 12);
  if (!L.length) { toast('В этом доме пока не живёт никто из игроков', 3000); return; }
  visit.intercom(short(B.st) || 'Подъезд', L);
}
function myHome() { const r = me.player && byName.get(('tg:' + me.player.name).toLowerCase()); return (r && r.home) || (me.player && me.player.home) || null; }
// a resident's real flat (the pixel one they walk about in) for the card and the picked flat on the map
// a player's flat as they furnished it (their saved patch and month, the same the guests see), fetched once a minute
const flatInfo = new Map();
function flatOf(r) {
  if (!r.tg || !me.player || !inTg()) return null;
  const v = flatInfo.get(r.n), now = Date.now();
  if (!v || now - v.t > 60000) {
    const entry = { d: v?.d || null, t: now };
    flatInfo.set(r.n, entry);
    api('/api/flat/get', r.n === me.player.name ? {} : { name: r.n }).then(x => { if (x.ok && x.d) entry.d = { patch: x.d.patch || {}, month: x.d.month }; });
  }
  return flatInfo.get(r.n).d;
}
function roomPic(r, night, w, h) { const home = r.home || (r.tg ? r.h : homeFor(r.p)), out = !!(r.tg && r.now && !/^дома/.test(r.now)), f = r.tg ? flatOf(r) : null; return home ? flatThumb(r.u + '|' + (r.tg ? r.n : '') + (out ? '|out' : ''), home, r.tg ? r.n : '@' + r.u, out ? null : r.look, night, w, h, f ? f.month : 12, f && f.patch) : null; } // nobody on the sofa while they are out
function canEnter(auto) {
  return !athome && !shopScene.isOpen() && !visit.cur && !visit.answering && !visit.hosting.size && !visit.panel &&
    !picking && !avatarEditorOpen() && $('join').hidden && $('card').hidden && $('hcard').hidden &&
    !chat.isOpen() && !phone.isOpen() && !quests.isOpen() && (!auto || (!startFocus && !control.active && !visit.ask));
}
async function goInside(auto = false) {
  const h = myHome();
  if (!h) { toast('🏠 Сначала заселись — выбери дом на карте', 3000); return; }
  if (goInside.pending || athome || visit.cur || visit.answering || visit.hosting.size || visit.panel) return;
  closeCards(); if (chat.isOpen()) chat.close();
  const pending = goInside.pending = { player: me.player, active: control.active };
  try {
    const r = await api('/api/flat/get');
    if (pending !== goInside.pending || pending.player !== me.player || pending.active !== control.active ||
        !canEnter(auto) || (auto && Math.hypot(cam.x - h.ex, cam.y - h.ey) >= 60)) return;
    if (r.ok) flatInfo.set(me.player.name, { d: { patch: r.d.patch || {}, month: r.d.month }, t: Date.now() });
    if (homeScene.open(h, r.ok ? r.d : {}) && auto) toast('🏠 Ты дома. «На улицу» — выйти в город', 4000);
  } finally { if (pending === goInside.pending) goInside.pending = null; }
}
function playerRes(p) { return { u: 'tg:' + p.name, n: p.name, look: cleanLook(p.look), h: p.home, t: p.joined, a: 1, tg: 1 }; }
async function loadMe() {
  try { me.conf = await fetch('/api/config').then(r => r.json()); } catch (e) { me.conf = { tg: false }; }
  if (me.conf.tg && inTg()) { const r = await api('/api/me'); if (r.ok) { me.member = !!r.d.member; me.player = r.d.player; me.channel = r.d.channel; me.car = r.d.car || null; } }
  me.channel = me.channel || me.conf.channel;
  updateMeBtn(); $('mebtn').hidden = VIDEO || TIMELAPSE; phone.show(!VIDEO && !TIMELAPSE && !BAKE);
  social.start(); syncPois(); focusMe(); quests.load(); if (!VIDEO && !TIMELAPSE) { chat.start(); hangouts.start(); }
}
// the places near my home (kr/routine.js) go to the server once, so its cron knows where I go and whom I meet
async function syncPois() {
  const p = me.player; if (!p || !p.home || (Array.isArray(p.pois) && p.pois.length) || syncPois.busy) return;
  syncPois.busy = true;
  try { const pois = await poisFor(p.home); if (pois.length) { const r = await api('/api/me/pois', { pois }); if (r.ok) p.pois = r.d.pois; } } finally { syncPois.busy = false; }
}
function updateMeBtn() {
  const p = me.player;
  $('mebtn-t').textContent = p && p.home ? p.name : p ? 'Выбрать дом' : 'Заселиться';
  const c = $('mebtn-av'), g = c.getContext('2d'), lk = p ? cleanLook(p.look) : draft.look;
  if (drawAvatarIcon(c, lk, updateMeBtn)) return; // the 3D figure once its parts are loaded
  c.width = 12; c.height = 23; g.clearRect(0, 0, 12, 23);
  g.drawImage(avatarSprite(lk, 'down', 0), 0, 0);
}
// a character strolls in front of its own entrance by day
function strollAt(r, h, time) {
  const sd = hash(r.u), T = 16 + sd % 9, ph = (time + (sd % 997)) / T * Math.PI * 2;
  const tx = -h.ny, ty = h.nx, along = 4.5 * Math.sin(ph), v = Math.cos(ph);
  const pause = Math.abs(v) < 0.25; // turning round: stand a moment
  const x = h.ex + h.nx * 2.4 + tx * along, y = h.ey + h.ny * 2.4 + ty * along;
  const vx = tx * v, vy = ty * v;
  const dir = pause ? 'down' : Math.abs(vx) > Math.abs(vy) * 0.8 ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
  return { x, y, look: r.look, dir, step: pause ? 0 : Math.floor(time * 5 + sd) % 4 };
}
// ---- the sheet
const draft = { look: randomLook(), name: '' };
let previewOn = false;
function sheet(which) {
  for (const id of ['join-gate', 'join-out', 'join-soon', 'join-edit']) $(id).hidden = id !== which;
  $('join-bg').hidden = $('join').hidden = false; closeCard(); closeHouse();
  if (which === 'join-edit' && !previewOn) { previewOn = true; const tick = () => { if ($('join').hidden || $('join-edit').hidden) { previewOn = false; return; } if (drawLookPreview($('join-prev'), draft.look, performance.now() / 1000)) $('join').classList.add('av3d'); else drawAvatarPreview($('join-prev'), draft.look, performance.now() / 1000); requestAnimationFrame(tick); }; tick(); }
}
function closeJoin() { $('join-bg').hidden = $('join').hidden = true; syncBack(); }
function openJoin() {
  if (!me.conf || !me.conf.tg) return sheet('join-soon');
  if (!inTg()) { $('join-bot').href = me.conf.bot ? 'https://t.me/' + me.conf.bot : me.channel || '#'; return sheet('join-out'); }
  if (!me.member) { $('join-gate-msg').textContent = ''; return sheet('join-gate'); }
  openEditor();
}
function openEditor() {
  const p = me.player;
  if (p) { draft.look = cleanLook(p.look); draft.name = p.name; }
  else if (!draft.name) draft.name = String((tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name) || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').slice(0, 16);
  $('join-name').value = draft.name;
  $('join-title').textContent = p ? 'Твой персонаж' : 'Создай персонажа';
  $('join-save').hidden = !p; $('join-next').textContent = p && p.home ? 'Переехать →' : 'Выбрать дом →';
  $('join-msg').textContent = '';
  renderOpts(); sheet('join-edit');
}
function renderOpts() {
  const box = $('join-opts'); box.textContent = '';
  for (const [k, list] of Object.entries(LOOK_OPTS)) {
    if (k === 'hatCol' && draft.look.hat === 'none') continue;
    if (k === 'hairCol' && draft.look.hair === 'bald') continue;
    const row = document.createElement('div'); row.className = 'optrow';
    const lab = document.createElement('span'); lab.textContent = LOOK_NAMES[k]; row.appendChild(lab);
    const chips = document.createElement('div'); chips.className = 'chips';
    for (const v of list) {
      const b = document.createElement('button'); b.type = 'button';
      const col = v[0] === '#';
      b.className = 'chip' + (col ? ' sw' : '') + (draft.look[k] === v ? ' on' : '');
      if (col) b.style.background = v; else b.textContent = OPT_LABEL[v] || v;
      b.setAttribute('aria-label', LOOK_NAMES[k] + ' ' + (OPT_LABEL[v] || v));
      b.onclick = () => { draft.look[k] = v; renderOpts(); buzz('sel'); };
      chips.appendChild(b);
    }
    row.appendChild(chips); box.appendChild(row);
  }
}
const NAME_HINT = 'Введи от 2 до 16 знаков. Подойдут буквы, цифры, пробел, точка, дефис и подчёркивание.';
const NAME_RE = /^[\p{L}\p{N} _.\-]{2,16}$/u;
function checkName() {
  draft.name = $('join-name').value.trim().replace(/\s+/g, ' ');
  if (!NAME_RE.test(draft.name)) { $('join-msg').textContent = NAME_HINT; buzz('err'); return false; }
  const other = byName.get('tg:' + draft.name.toLowerCase());
  if (other && other.tg && !(me.player && me.player.name.toLowerCase() === draft.name.toLowerCase())) { $('join-msg').textContent = 'Это имя уже занято'; buzz('err'); return false; }
  return true;
}
const ERR = { 'name taken': 'Это имя уже занято', 'bad name': NAME_HINT, 'bad home': 'Не получилось выбрать эту квартиру — попробуй соседнюю', 'bad initData': 'Открой город заново из Telegram' };
function errText(d) {
  if (d.error === 'moved recently') return 'Переезжать можно раз в неделю — следующий раз ' + new Date(d.next).toLocaleDateString('ru', { day: 'numeric', month: 'long' });
  if (d.error === 'not a member') return 'Ты больше не в канале города';
  return ERR[d.error] || 'Не получилось, попробуй ещё раз';
}
async function saveMe(home) {
  const r = await api('/api/me/save', { name: draft.name, look: draft.look, ...(home ? { home } : {}) });
  if (!r.ok) { if (r.d.error === 'not a member') { me.member = false; } return r; }
  me.player = r.d.player; updateMeBtn(); if (home) quests.load(); if (!social.data) social.start(); if (!VIDEO && !TIMELAPSE) hangouts.start(); syncPois();
  await loadState();
  return r;
}
$('mebtn').onclick = () => {
  buzz();
  if (me.player && me.player.home && byName.get(('tg:' + me.player.name).toLowerCase())) select('tg:' + me.player.name, true);
  else openJoin();
};
$('join-bg').onclick = $('join-close').onclick = closeJoin; swipeClose($('join'), closeJoin);
$('join-ch').onclick = () => { if (me.channel) { if (tg && tg.openTelegramLink) tg.openTelegramLink(me.channel); else window.open(me.channel, '_blank'); } };
$('join-check').onclick = async () => {
  $('join-gate-msg').textContent = 'Проверяю…';
  const r = await api('/api/me');
  if ($('join').hidden || $('join-gate').hidden) return;
  if (r.ok && r.d.member) { me.member = true; me.player = r.d.player; buzz('ok'); openEditor(); }
  else { $('join-gate-msg').textContent = r.ok ? 'Пока не вижу тебя в канале. Вступи и нажми ещё раз.' : 'Не удалось проверить подписку. Попробуй ещё раз.'; buzz('err'); }
};
$('join-rand').onclick = () => { draft.look = randomLook(); renderOpts(); buzz('sel'); };
$('join-name').addEventListener('input', () => { $('join-msg').textContent = ''; });
$('join-save').onclick = async () => {
  if (!checkName()) return;
  $('join-msg').textContent = 'Сохраняю…';
  const r = await saveMe(null);
  $('join-msg').textContent = r.ok ? 'Сохранено' : errText(r.d); buzz(r.ok ? 'ok' : 'err');
};
$('join-next').onclick = () => { if (!checkName()) return; closeJoin(); startPick(); };
$('card-edit').onclick = () => { closeCard(); editMyLook(); };
$('card-in').onclick = () => { closeCard(); goInside(); };
// the 3D character editor (kr/avatar_editor.js): from the join sheet it changes the draft, from my card it saves at once
$('join-look').onclick = () => openAvatarEditor({ look: draft.look, onDone: lk => { draft.look = lk; updateMeBtn(); } });
function editMyLook() {
  const p = me.player; if (!p) return openJoin();
  openAvatarEditor({ look: cleanLook(p.look), doneText: 'Сохранить', onDone: async lk => { const was = { name: draft.name, look: draft.look }; draft.name = p.name; draft.look = lk; const r = await saveMe(); if (!r.ok) { Object.assign(draft, was); buzz('err'); return errText(r.d); } buzz('ok'); } }); // a failed save leaves the draft as it was
}
if (params.get('editor')) openAvatarEditor({ look: draft.look, onDone: lk => { draft.look = lk; updateMeBtn(); } }); // debug: straight into the editor
$('card-move').onclick = () => { closeCard(); openJoin(); };
// ---- choose the house, the entrance and the floor
let picking = false, settle = null, settling = false;
function startPick() {
  homeScene.close(true);
  picking = true; document.body.classList.add('picking'); $('pickbar').hidden = false; $('mebtn').hidden = true; syncBack();
  if (cam.z < 3) flyTo(cam.x, cam.y, 4, 900);
}
function endPick() { picking = false; settle = null; document.body.classList.remove('picking'); $('pickbar').hidden = true; $('hcard-settle').hidden = true; $('mebtn').hidden = false; syncBack(); }
$('pick-cancel').onclick = () => { endPick(); closeHouse(); };
const LIVING = new Set(['apt', 'house']);
function renderSettle() {
  const box = $('hcard-settle');
  if (!picking || !house) { box.hidden = true; return; }
  const b = house.b, sd = house.sides[house.k];
  box.hidden = false;
  if (!LIVING.has(b.kind) || b.civic) { settle = null; $('settle-ent').textContent = ''; $('settle-floor').textContent = ''; $('settle-msg').textContent = 'Это не жилой дом — выбери другой'; $('settle-go').disabled = true; return; }
  const en = entrances(b, { x1: sd.x1, y1: sd.y1, x2: sd.x2, y2: sd.y2, L: sd.L, nx: sd.nx, ny: sd.ny, inner: false });
  const doors = en.idx.length ? en.idx.map(k => ({ t: en.off + (k + 0.5) * en.bay, ref: en.refs[k] || 0 })).sort((a, c) => a.ref - c.ref) : [{ t: sd.L / 2, ref: 0 }];
  if (!settle || settle.b !== b || settle.k !== house.k) settle = { b, k: house.k, doors, bay: en.bay, di: 0, floor: Math.min(b.lv - 1, settle && settle.b === b ? settle.floor : Math.min(2, b.lv - 1)) };
  const chips = (id, n, label, on, pick) => { const box = $(id); box.textContent = ''; for (let i = 0; i < n; i++) { const c = document.createElement('button'); c.type = 'button'; c.className = 'chip' + (i === on ? ' on' : ''); c.textContent = label(i); c.onclick = () => { pick(i); renderSettle(); buzz('sel'); }; box.appendChild(c); } };
  if (!en.idx.length && sd.L >= 9 && b.lv > 2) $('settle-msg').textContent = 'На этой стороне нет подъездов — листай стороны ◀ ▶';
  else $('settle-msg').textContent = '';
  chips('settle-ent', doors.length, i => doors[i].ref || (doors.length > 1 ? i + 1 : '1'), settle.di, i => { settle.di = i; });
  chips('settle-floor', Math.min(30, b.lv), i => i + 1, settle.floor, i => { settle.floor = i; });
  $('settle-go').disabled = false;
  $('settle-go').textContent = me.player && me.player.home ? 'Переехать сюда' : 'Заселиться сюда';
  const ref = doors[settle.di].ref; if (house.mark !== ref) { house.mark = ref; drawHouseSide(); }
}
function homeFromSettle() {
  const b = house.b, sd = house.sides[house.k], d = settle.doors[settle.di], bay = Math.min(settle.bay || 3.4, sd.L);
  const ux = (sd.x2 - sd.x1) / sd.L, uy = (sd.y2 - sd.y1) / sd.L;
  let tw = d.t + bay; if (tw + bay / 2 > sd.L) tw = d.t - bay; if (tw - bay / 2 < 0) tw = Math.min(sd.L - bay / 2, Math.max(bay / 2, d.t)); // the flat is the bay beside the staircase
  const [ti, rest] = b.id.split('_'), [tj, bi] = rest.split(':');
  const P = t => [sd.x1 + ux * t, sd.y1 + uy * t];
  const [x, y] = P(tw), [ax, ay] = P(tw - bay / 2), [bx, by] = P(tw + bay / 2), [ex, ey] = P(d.t);
  return { ti: +ti, tj: +tj, bi: +bi, x, y, ax, ay, bx, by, ex, ey, nx: sd.nx, ny: sd.ny, floor: settle.floor, levels: Math.max(1, b.lv), ent: d.ref, street: b.st || '', district: districtAt(x, y) };
}
$('settle-go').onclick = async () => {
  if (!house || !settle || settling) return;
  settling = true;
  const home = homeFromSettle();
  $('settle-msg').textContent = 'Заселяю…'; $('settle-go').disabled = true;
  const r = await saveMe(home);
  settling = false;
  if (!r.ok) { if (!picking) return; $('settle-msg').textContent = errText(r.d); $('settle-go').disabled = !settle; buzz('err'); if (r.d.error === 'not a member') { endPick(); closeHouse(); openJoin(); } return; }
  buzz('ok'); endPick(); closeHouse();
  toast('Добро пожаловать домой, ' + me.player.name + '!', 3500);
  const request = cardRequest;
  setTimeout(() => { if (request === cardRequest) select('tg:' + me.player.name, true); }, 300);
};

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
  if (frameId !== null) { cancelAnimationFrame(frameId); frameId = null; }
  frame.manual = (frame.manual || 0) + 1; frame.force = true;
  try {
    const t0 = performance.now();
    do {
      frame(performance.now());
      const left = maxMs - (performance.now() - t0);
      if (!frame.missing || !(left > 0)) break;
      await new Promise(r => setTimeout(r, Math.min(60, left)));
    } while (performance.now() - t0 < maxMs);
  } finally {
    if (!--frame.manual) { frame.force = false; scheduleFrame(); }
  }
}

// ---------------------------------------------------------------- start
let startFocus = false; // a link or ?x= chose the view; otherwise the camera goes to where I live (or where I am now)
function focusMe() {
  const p = me.player; if (startFocus || !p || !p.home) return;
  const r = byName.get(('tg:' + p.name).toLowerCase()), h = (r && r.home) || p.home; if (!h) return;
  const hx = h.ex ?? h.x, hy = h.ey ?? (h.y != null ? flatY(h) : null); if (hx == null || hy == null) return;
  flyTo(hx, hy, Math.max(cam.z, 4.5), 1400);
  let n = 0; const k = p.name.toLowerCase(), look = () => { // out in the city: follow the character once it is drawn
    if (startFocus || ++n > 16) return;
    const a = social.cur.get(k) || social.prev.get(k);
    if (a && Math.hypot(a.x - hx, a.y - hy) > 25) { flyTo(a.x, a.y, Math.max(cam.z, 4.5), 1200); return; }
    if (n === 6 && !a && r?.now === 'дома' && canEnter(true) && Math.hypot(cam.x - hx, cam.y - hy) < 60) { goInside(true); return; }
    setTimeout(look, 500);
  };
  setTimeout(look, 1600);
}
{ // one dock at the bottom instead of buttons scattered round the screen: the modules keep their buttons and rules, the dock lines them up
  const D = document.createElement('div'); D.id = 'dock'; document.body.appendChild(D);
  for (const id of ['mebtn', 'ctl-go', 'ctl-home', 'phone-btn', 'chatbtn']) { const e = $(id); if (e) D.appendChild(e); }
  const sn = $('snd'); if (sn) $('top').insertBefore(sn, $('search')); // the sound switch: a small icon in the top bar
}
if (TIMELAPSE) shownN = 0;
LD.set(60, 'Узнаю, кто где живёт…');
await loadState(statePre);
if (!TIMELAPSE && !BAKE) {
  const tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.username;
  const startName = params.get('u') || (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || (tgUser && byName.has(tgUser.toLowerCase()) ? tgUser : null);
  cam.z = parseFloat(params.get('z') || '2.2');
  if (params.get('x')) { cam.x = parseFloat(params.get('x')); cam.y = parseFloat(params.get('y')); }
  if (params.get('x')) startFocus = true;
  if (startName && await select(startName, false)) {
    startFocus = true; cam.z = 1.2; const h = selected.home; cam.x = h.x; cam.y = flatY(h);
    const request = cardRequest;
    setTimeout(() => { if (request === cardRequest) select(startName, true); }, 700);
  }
  else if (!params.get('z')) cam.z = 3.2;
  if (!DEMO) setInterval(() => { if (appVisible()) loadState(); }, 60000);
}
if (!BAKE && !VIDEO && !TIMELAPSE) { // the splash stays up while the city round the first view is baked, so it opens ready
  const meP = loadMe(); // who I am, while the city bakes
  LD.set(70, 'Строю город вокруг…'); const tick = setInterval(() => LD.set(Math.min(96, LD.p + 2)), 300);
  await Promise.race([Promise.all([renderReady(7000), vehP, meP]), new Promise(r => setTimeout(r, 9000))]); clearInterval(tick);
  LD.set(100, '');
  if (tg && tg.initData) {
    $('ld-msg').hidden = true; $('ld-how').hidden = false;
    const b = $('ld-go'); b.hidden = false; b.textContent = me.player && !me.player.home ? 'Выбрать дом' : 'Играть';
    await new Promise(r => b.addEventListener('click', r, { once: true }));
    try { tg.HapticFeedback && tg.HapticFeedback.impactOccurred('light'); } catch (e) {}
  }
  const L = $('loading'); L.classList.add('out'); setTimeout(() => L.remove(), 500);
} else $('loading').remove();
scheduleFrame();
onAppVisibility(() => { homeScene.visible(appVisible()); if (appVisible()) { last = performance.now(); scheduleFrame(); } });
window.__city = { state: () => state, select, tap: onTap, flyTo, cam, convoy, bakeTile, meta, renderReady, pending: () => frame.missing ? 1 : 0, fps: () => fps, life, social, routine, chat, hangouts, control, homeScene, shopScene, visit, phone };
// inside Telegram an ordinary link opens a webview over the app; openLink hands Instagram to the system
$('card-ig').addEventListener('click', e => { if (tg && tg.initData && tg.openLink) { e.preventDefault(); tg.openLink($('card-ig').href); } });
