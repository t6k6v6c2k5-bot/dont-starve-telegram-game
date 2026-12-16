// Pixel-art people: hand-drawn sheets in assets/px/chars/ (one per outfit, "образ"), 28 px a metre on the ground.
// A sheet is 11 columns x 5 rows of cells (meta.cell, the feet at meta.anchor): rows down/left/right/up, columns
// stand, walk x4, sit, sit back, sit sipping, sit with a phone, stand with a phone, wave; row 4 lying (on the back,
// the head up; column 1 a knee up). <id>_mask.png holds a region code per pixel in red (1 skin, 2 hair, 3 top,
// 4 bottom, 5 shoes, 6 hat, 7 scarf, 8 bag, 9 ink): a look recolours a region, its tones kept in order.
import { ASSET_V } from './assetv.js';

const BASE = 'assets/px/chars/';
export const PX_PPM = 28;
const X = { meta: null, metaP: null, src: new Map(), sheets: new Map(), wait: new Set(), failed: 0 };
const ROW = { down: 0, left: 1, right: 2, up: 3 };
const REG = { skin: 1, hair: 2, top: 3, bottom: 4, shoes: 5, hat: 6, scarf: 7, bag: 8 };

export function pxMeta() {
  if (X.meta) return X.meta;
  if (!X.metaP && X.failed < 3) X.metaP = fetch(BASE + 'meta.json?v=' + ASSET_V).then(r => { if (!r.ok) throw 0; return r.json(); })
    .then(m => { X.meta = m; arrived(); return m; }).catch(() => { X.metaP = null; X.failed++; });
  return null;
}
export function pxLoad() { pxMeta(); return X.meta ? Promise.resolve(X.meta) : X.metaP || Promise.reject(new Error('px meta')); }
export const pxLooks = () => (X.meta ? X.meta.looks : []);
export function onPx(cb) { X.wait.add(cb); }
function arrived() { const w = [...X.wait]; X.wait.clear(); for (const cb of w) try { cb(); } catch (e) {} }

// the drawn sheet and its mask, as pixels: { data, mask, w, h } or 'wait' / 'bad'
function source(id) {
  let s = X.src.get(id); if (s) return s;
  X.src.set(id, 'wait');
  const img = f => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = BASE + f + '?v=' + ASSET_V; });
  const pix = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height); };
  Promise.all([img(id + '.png'), img(id + '_mask.png').catch(() => null)])
    .then(([c, m]) => { const d = pix(c); X.src.set(id, { data: d, mask: m && pix(m).data, w: c.width, h: c.height }); arrived(); })
    .catch(() => { X.src.set(id, 'bad'); setTimeout(() => X.src.delete(id), 20000); });
  return 'wait';
}

const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
// a tone of a picked colour: t 0 (deepest shadow) .. 1 (highlight), the picked colour at mid; shadows lean blue-violet,
// lights warm, as the drawn sheets do
function tone(c, t) {
  const L = 0.5 + t * 0.85, o = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    let v = c[i] * Math.min(L, 1) + (L < 1 ? ([38, 30, 70][i] - c[i] * L) * (1 - L) * 0.45 : 0);
    if (L > 1) v += ([255, 244, 218][i] - v) * (L - 1) * 0.6;
    o[i] = Math.max(0, Math.min(255, Math.round(v)));
  }
  return o;
}

// a look's recoloured sheet (a canvas), or null while it loads. px = { id, col: { hair: '#..', top: '#..', ... } }
export function pxSheet(px) {
  if (!pxMeta() || !px) return null;
  const key = px.id + JSON.stringify(px.col || {}) + (px.home ? '|home' : '');
  let sh = X.sheets.get(key); if (sh) return sh;
  const s = source(px.id); if (typeof s === 'string') return null;
  const img = new ImageData(new Uint8ClampedArray(s.data.data), s.w, s.h), o = img.data, M = s.mask;
  if (M && px.col) for (const [name, hex] of Object.entries(px.col)) {
    const r = REG[name]; if (!r || typeof hex !== 'string' || hex[0] !== '#') continue;
    // the region's own tones, darkest to lightest -> as many tones of the new colour
    const tones = new Map();
    for (let i = 0; i < o.length; i += 4) if (M[i] === r && o[i + 3]) { const k = (o[i] << 16) | (o[i + 1] << 8) | o[i + 2]; if (!tones.has(k)) tones.set(k, lum(o[i], o[i + 1], o[i + 2])); }
    if (!tones.size) continue;
    const order = [...tones].sort((a, b) => a[1] - b[1]), c = hexRgb(hex), n = order.length, map = new Map();
    order.forEach(([k], j) => map.set(k, tone(c, n === 1 ? 0.6 : j / (n - 1))));
    for (let i = 0; i < o.length; i += 4) if (M[i] === r && o[i + 3]) { const t = map.get((o[i] << 16) | (o[i + 1] << 8) | o[i + 2]); o[i] = t[0]; o[i + 1] = t[1]; o[i + 2] = t[2]; }
  }
  if (px.home && M) unbag(o, M, s.w, s.h);
  const cv = document.createElement('canvas'); cv.width = s.w; cv.height = s.h; cv.getContext('2d').putImageData(img, 0, 0);
  if (X.sheets.size > 60) X.sheets.delete(X.sheets.keys().next().value);
  X.sheets.set(key, cv);
  return cv;
}

// at home the backpack comes off: where it lay over the coat (the coat on both sides along the row) the coat shows,
// elsewhere (the bag sticking out, the straps over nothing) it is gone
function unbag(o, M, w, h) {
  const cw = X.meta.cell[0];
  for (let y = 0; y < h; y++) for (let c0 = 0; c0 < w; c0 += cw) {
    const row = y * w;
    for (let x = c0; x < c0 + cw && x < w; x++) {
      const i = (row + x) * 4; if (M[i] !== 8 || !o[i + 3]) continue;
      let l = -1, r = -1;
      for (let k = x - 1; k >= c0; k--) { const j = (row + k) * 4; if (M[j] === 3 && o[j + 3]) { l = j; break; } }
      for (let k = x + 1; k < c0 + cw && k < w; k++) { const j = (row + k) * 4; if (M[j] === 3 && o[j + 3]) { r = j; break; } }
      if (l >= 0 && r >= 0) { o[i] = o[l]; o[i + 1] = o[l + 1]; o[i + 2] = o[l + 2]; } else o[i + 3] = 0;
    }
  }
}

// the cell for a pose: [row, column]. pose: 'stand' | 'walk' (phase 0..1) | 'sit' | 'lie' | the home's extra frames
// (s1 leaning back, s2 legs crossed, s3 phone, s4 a sip, s5 talking, s6 looking round, sd halfway down; i1 looking
// round, i2 phone, i3 stretch, i4 arms folded; l1 lying, a knee up)
const COL = { stand: 0, sit: 5, sd: 5, s1: 6, s2: 5, s3: 8, s4: 7, s5: 5, s6: 6, i1: 0, i2: 9, i3: 10, i4: 0, wave: 10 };
export function pxCell(dir, pose, phase) {
  if (pose === 'lie' || pose === 'l1') return [4, pose === 'l1' ? 1 : 0];
  const r = ROW[dir] || 0;
  if (pose === 'walk') return [r, 1 + (Math.floor(phase * 4) % 4 + 4) % 4];
  return [r, COL[pose] ?? 0];
}

// draw a cell with its anchor at (x, y), k screen units per art pixel; lying figures turn to lie along `lieDir`
// ('down': the head up, 'left' / 'right': the head to that side). true once drawn
export function pxDraw(ctx, x, y, px, dir, pose, phase, k, shadow) {
  const sh = pxSheet(px); if (!sh) return false;
  const [cw, ch] = X.meta.cell, [r, c] = pxCell(dir, pose, phase), [ax, ay] = r === 4 && X.meta.lyingAnchor || X.meta.anchor;
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  if (shadow) { ctx.fillStyle = 'rgba(40,40,80,.22)'; ctx.beginPath(); ctx.ellipse(x, y, 8 * k, 3 * k, 0, 0, 7); ctx.fill(); }
  if (r === 4 && dir !== 'down' && dir !== 'up') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(dir === 'left' ? -Math.PI / 2 : Math.PI / 2);
    ctx.drawImage(sh, c * cw, r * ch, cw, ch, -ax * k, -ay * k, cw * k, ch * k); ctx.restore();
  } else ctx.drawImage(sh, c * cw, r * ch, cw, ch, x - ax * k, y - ay * k, cw * k, ch * k);
  ctx.imageSmoothingEnabled = sm;
  return true;
}
// the bounds of a cell's figure (for icons): [x0, y0, w, h] in the sheet
export function pxBounds(px, dir = 'down', pose = 'stand') {
  const sh = pxSheet(px); if (!sh) return null;
  const [cw, ch] = X.meta.cell, [r, c] = pxCell(dir, pose, 0);
  const d = sh.getContext('2d').getImageData(c * cw, r * ch, cw, ch).data;
  let x0 = cw, x1 = -1, y0 = ch, y1 = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d[(y * cw + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : [c * cw + x0, r * ch + y0, x1 - x0 + 1, y1 - y0 + 1, sh];
}
