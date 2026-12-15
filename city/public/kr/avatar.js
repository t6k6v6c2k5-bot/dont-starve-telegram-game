// Player characters: a small pixel person built from a "look" (skin, hair, hat, coat, trousers, scarf),
// drawn in four directions with a two-step walk. The same look dresses the figure on the sofa in the flat.
import { K, mkCanvas } from './draw.js';

export const LOOK_OPTS = {
  skin: ['#f1c9a5', '#e0ac85', '#c68a5e', '#8d5a3b'],
  hair: ['short', 'long', 'bun', 'curly', 'bald'],
  hairCol: ['#2b1d12', '#5b3a22', '#a8743a', '#e3c27a', '#b8463d', '#c9c9c9'],
  hat: ['none', 'ushanka', 'beanie', 'cap', 'hood'],
  hatCol: ['#b8463d', '#2c3340', '#e9e2cf', '#3a6ea5', '#d9a441', '#4f7a4c', '#6b4a33', '#d86fa0'],
  coat: ['#2c3340', '#5a2a35', '#3b4a3a', '#6b4a33', '#24415f', '#b8463d', '#d9a441', '#5f4b8b', '#2f5d6b', '#e9e2cf'],
  pants: ['#2a2f3a', '#3b4a6b', '#4a3b2c', '#5b5b63', '#1c1c20'],
  scarf: ['none', '#b8463d', '#d9a441', '#3a6ea5', '#e9e2cf', '#4f7a4c'],
};
export const LOOK_NAMES = { skin: 'Кожа', hair: 'Причёска', hairCol: 'Цвет волос', hat: 'Шапка', hatCol: 'Цвет шапки', coat: 'Куртка', pants: 'Штаны', scarf: 'Шарф' };
export const OPT_LABEL = { short: 'короткая', long: 'длинные', bun: 'пучок', curly: 'кудри', bald: 'лысый', none: 'нет', ushanka: 'ушанка', beanie: 'вязаная', cap: 'кепка', hood: 'капюшон' };

export function randomLook(seed = Math.random() * 4e9) {
  let s = seed >>> 0 || 7;
  const r = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  const o = {};
  for (const [k, list] of Object.entries(LOOK_OPTS)) o[k] = list[r(list.length)];
  return o;
}
export function cleanLook(l) {
  const o = {};
  for (const [k, list] of Object.entries(LOOK_OPTS)) o[k] = l && list.includes(l[k]) ? l[k] : list[0];
  return o;
}
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

// paint the figure on a 12 x 22 pixel grid; dir: down (facing us), up, left, right; step: 0..3
function paint(px, look, dir, step) {
  const L = look, side = dir === 'left' || dir === 'right', back = dir === 'up', fl = dir === 'left';
  const X = x => (fl ? 11 - x : x); // mirror the right-facing side view
  const P = (x, y, w, h, c) => { for (let i = 0; i < w; i++) px(X(x + i), y, 1, h, c); };
  const legA = step === 1 ? 1 : 0, legB = step === 3 ? 1 : 0; // the stride lifts one foot
  // boots and trousers
  if (side) {
    const fwd = step === 1 ? 1 : step === 3 ? -1 : 0;
    P(5 + fwd, 17, 2, 4, L.pants); P(5 - fwd, 17, 2, 4, shade(L.pants, 0.8));
    P(5 + fwd, 21, 3, 1, '#2a201a'); P(5 - fwd, 21, 3, 1, '#1e1712');
  } else {
    P(3, 17, 3, 4 - legA, L.pants); P(6, 17, 3, 4 - legB, shade(L.pants, 0.85));
    P(3, 21 - legA, 3, 1, '#2a201a'); P(6, 21 - legB, 3, 1, '#2a201a');
  }
  // coat with a lighter front and darker hem
  if (side) { P(4, 10, 5, 7, L.coat); P(4, 16, 5, 1, shade(L.coat, 0.75)); P(8, 10, 1, 6, shade(L.coat, 0.85)); }
  else { P(2, 10, 8, 7, L.coat); P(2, 16, 8, 1, shade(L.coat, 0.75)); if (!back) P(6, 11, 1, 5, shade(L.coat, 0.7)); }
  // arms swing with the step
  const sw = step === 1 ? 1 : step === 3 ? -1 : 0;
  if (side) { P(5 + sw, 11, 2, 5, shade(L.coat, 0.85)); P(5 + sw, 16, 2, 1, L.skin); }
  else { P(1, 10 + (sw > 0 ? 1 : 0), 1, 5, shade(L.coat, 0.85)); P(10, 10 + (sw < 0 ? 1 : 0), 1, 5, shade(L.coat, 0.85)); P(1, 15 + (sw > 0 ? 1 : 0), 1, 1, L.skin); P(10, 15 + (sw < 0 ? 1 : 0), 1, 1, L.skin); }
  // scarf
  if (L.scarf !== 'none') { if (side) { P(4, 9, 5, 2, L.scarf); P(3, 10, 1, 3, L.scarf); } else { P(3, 9, 6, 2, L.scarf); if (!back) P(7, 11, 2, 3, L.scarf); } }
  // head
  if (side) { P(4, 3, 5, 6, L.skin); P(9, 6, 1, 1, L.skin); }
  else P(3, 3, 6, 6, L.skin);
  if (!back) {
    if (side) { P(7, 5, 1, 1, '#2b1d12'); P(6, 7, 2, 1, shade(L.skin, 0.8)); }
    else { P(4, 5, 1, 1, '#2b1d12'); P(7, 5, 1, 1, '#2b1d12'); P(5, 7, 2, 1, shade(L.skin, 0.8)); P(3, 6, 1, 1, '#e7a08a'); P(8, 6, 1, 1, '#e7a08a'); }
  }
  // hair
  const hc = L.hairCol;
  if (L.hair !== 'bald') {
    if (back) P(3, 2, 6, 6, hc); else if (side) { P(4, 2, 5, 2, hc); P(4, 4, 2, 3, hc); } else P(3, 2, 6, 2, hc);
    if (L.hair === 'long') { if (side) P(3, 4, 2, 6, hc); else { P(2, 3, 1, 7, hc); P(9, 3, 1, 7, hc); if (back) P(3, 8, 6, 2, hc); } }
    if (L.hair === 'bun') P(side ? 3 : 5, 0, 2, 2, hc);
    if (L.hair === 'curly') { P(2, 2, 8, 1, hc); if (!side) { P(2, 3, 1, 3, hc); P(9, 3, 1, 3, hc); } }
  }
  // hat
  const H = L.hatCol;
  if (L.hat === 'ushanka') { P(2, 0, 8, 3, H); P(2, 0, 8, 1, shade(H, 1.15)); P(side ? 3 : 1, 3, 2, 4, shade(H, 0.85)); if (!side) P(9, 3, 2, 4, shade(H, 0.85)); } // ear flaps
  else if (L.hat === 'beanie') { P(3, 0, 6, 3, H); P(3, 2, 6, 1, shade(H, 0.8)); P(5, -1, 2, 1, "#f4f4f0"); } // pompom
  else if (L.hat === 'cap') { P(3, 1, 6, 2, H); if (side) P(8, 2, 3, 1, shade(H, 0.8)); else if (!back) P(3, 3, 6, 1, shade(H, 0.75)); }
  else if (L.hat === 'hood') { P(2, 1, 8, 2, L.coat); P(2, 3, 1, 6, L.coat); P(9, 3, 1, 6, L.coat); if (back) P(3, 3, 6, 6, L.coat); }
}

const cache = new Map();
// a pixel sprite of the figure: 12 x 23 px (one spare row above for the beanie pompom)
export function avatarSprite(look, dir = 'down', step = 0) {
  const key = JSON.stringify(look) + dir + step;
  let c = cache.get(key);
  if (c) return c;
  c = mkCanvas(12, 23); const g = c.getContext('2d');
  paint((x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y + 1, w, h); }, look, dir, step);
  cache.set(key, c);
  if (cache.size > 400) cache.delete(cache.keys().next().value);
  return c;
}
// in the world: feet on (x, y)
export function drawAvatar(ctx, x, y, look, dir, step, scale = 1) {
  const sp = avatarSprite(look, dir, step), h = 2.3 * scale, w = h * 12 / 23; // a little taller than the crowd: players stand out
  ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.beginPath(); ctx.ellipse(x + 0.2, y, w * 0.45, w * 0.18, 0, 0, 7); ctx.fill();
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sp, x - w / 2, y - h, w, h);
  ctx.imageSmoothingEnabled = sm;
}
// a big preview for the character editor
export function drawAvatarPreview(cv, look, t = 0) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#c9d8e8'); gr.addColorStop(1, '#eef2f5');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffffff'; g.fillRect(0, H * 0.82, W, H * 0.18);
  g.imageSmoothingEnabled = false;
  const dirs = ['down', 'right', 'up', 'left'], px = Math.floor(Math.min(W / 4 / 14, H * 0.8 / 23));
  dirs.forEach((d, i) => {
    const step = Math.floor(t * 4 + i) % 4, sp = avatarSprite(look, d, i === 0 ? 0 : step);
    const x = Math.round(W / 8 + i * W / 4 - 6 * px), y = Math.round(H * 0.86 - 23 * px);
    g.fillStyle = 'rgba(40,55,80,.18)'; g.beginPath(); g.ellipse(x + 6 * px, H * 0.86, 5 * px, 1.6 * px, 0, 0, 7); g.fill();
    g.drawImage(sp, x, y, 12 * px, 23 * px);
  });
}
// colours for the figure on the sofa
export function roomColours(look) { return look ? { skin: look.skin, hair: look.hair === 'bald' ? look.skin : look.hairCol, sweat: look.coat } : null; }
