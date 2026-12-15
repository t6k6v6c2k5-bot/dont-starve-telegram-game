// Player characters: a small chibi pixel person in winter clothes built from a "look" (skin, face, hair, hat,
// outerwear, scarf, trousers, boots). It is painted on a 24 x 36 grid (the same frame as the generated crowd sheet)
// in four directions with a four-frame walk, an idle breathing frame and breath steam in the cold air.
// The same look dresses the figure on the sofa in the flat.
import { mkCanvas } from './draw.js';
import { drawAvatar3d } from './avatar3d.js';

// The first entry of every list is the default: looks saved before a field existed fall back to it.
// (The server keeps at most 12 keys of at most 12 characters each.)
export const LOOK_OPTS = {
  skin: ['#f1c9a5', '#e0ac85', '#c68a5e', '#8d5a3b', '#f6dcc4'],
  face: ['plain', 'rosy', 'freckles', 'glasses', 'moustache', 'beard', 'stubble'],
  hair: ['short', 'long', 'bun', 'curly', 'bald', 'braid', 'fringe', 'mohawk'],
  hairCol: ['#2b1d12', '#5b3a22', '#a8743a', '#e3c27a', '#b8463d', '#c9c9c9', '#1c1c24', '#d86fa0'],
  hat: ['none', 'ushanka', 'beanie', 'cap', 'hood', 'knit', 'platok'],
  hatCol: ['#b8463d', '#2c3340', '#e9e2cf', '#3a6ea5', '#d9a441', '#4f7a4c', '#6b4a33', '#d86fa0'],
  coatType: ['puffer', 'sheepskin', 'parka', 'coat'],
  coat: ['#2c3340', '#5a2a35', '#3b4a3a', '#6b4a33', '#24415f', '#b8463d', '#d9a441', '#5f4b8b', '#2f5d6b', '#e9e2cf', '#8a5a3a', '#55585f'],
  scarf: ['none', '#b8463d', '#d9a441', '#3a6ea5', '#e9e2cf', '#4f7a4c', '#d86fa0'],
  pants: ['#2a2f3a', '#3b4a6b', '#4a3b2c', '#5b5b63', '#1c1c20'],
  boots: ['boots', 'valenki', 'high', 'sneakers'],
};
export const LOOK_NAMES = {
  skin: 'Кожа', face: 'Лицо', hair: 'Причёска', hairCol: 'Цвет волос', hat: 'Шапка', hatCol: 'Цвет шапки',
  coatType: 'Одежда', coat: 'Цвет одежды', scarf: 'Шарф', pants: 'Штаны', boots: 'Обувь',
};
export const OPT_LABEL = {
  short: 'короткая', long: 'длинные', bun: 'пучок', curly: 'кудри', bald: 'лысый', braid: 'коса', fringe: 'чёлка', mohawk: 'ирокез',
  none: 'нет', ushanka: 'ушанка', beanie: 'с помпоном', cap: 'кепка', hood: 'капюшон', knit: 'вязаная', platok: 'платок',
  plain: 'обычное', rosy: 'румянец', freckles: 'веснушки', glasses: 'очки', moustache: 'усы', beard: 'борода', stubble: 'щетина',
  puffer: 'пуховик', sheepskin: 'дублёнка', parka: 'парка', coat: 'пальто',
  boots: 'ботинки', valenki: 'валенки', high: 'сапоги', sneakers: 'кроссовки',
};

export function randomLook(seed = Math.random() * 4e9) {
  let s = seed >>> 0 || 7;
  const r = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  const o = {};
  for (const [k, list] of Object.entries(LOOK_OPTS)) o[k] = list[r(list.length)];
  // it is winter in Kryvyi Rih: most people wear a hat, and a man with a beard tends to be... a man
  if (o.hat === 'none' && r(3)) o.hat = ['ushanka', 'beanie', 'knit', 'hood'][r(4)];
  if (o.hat === 'platok' && (o.face === 'beard' || o.face === 'moustache' || o.face === 'stubble')) o.hat = 'ushanka';
  return o;
}
const lookKeys = Object.keys(LOOK_OPTS);
export function cleanLook(l) {
  const o = {};
  for (const k of lookKeys) o[k] = l && LOOK_OPTS[k].includes(l[k]) ? l[k] : LOOK_OPTS[k][0];
  if (l && l.av && typeof l.av === 'object' && !Array.isArray(l.av)) o.av = l.av; // the 3D parts (kr/avatar3d.js), checked where they are drawn
  return o;
}

// ---------------------------------------------------------------- colour helpers
const rgbOf = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hexOf = ([r, g, b]) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const shade = (hex, k) => hexOf(rgbOf(hex).map(v => v * k));
const mix = (a, b, t) => { const A = rgbOf(a), B = rgbOf(b); return hexOf(A.map((v, i) => v + (B[i] - v) * t)); };
const lum = hex => { const [r, g, b] = rgbOf(hex); return (r * 3 + g * 6 + b) / 10; };
// lighter tone that shifts warm, darker tone that shifts cool, as pixel artists do
const hi = (c, k = 0.18) => mix(c, '#fff4dc', k);
const lo = (c, k = 0.72) => mix(shade(c, k), '#26304a', 0.18);
const FUR = '#eadcc0', FUR_LO = '#c9b593', INK = '#2b1d22';

// ---------------------------------------------------------------- the painter
// 24 x 36 grid; dir: down (facing us), up, right, left (mirrored right); frame: 0..3 walk (0 and 2 are the passing
// poses, 1 and 3 the strides), 4 = idle with the chest drawn in (breathing)
const SW = 24, SH = 36;
function paint(set, look, dir, frame) {
  const L = look, side = dir === 'left' || dir === 'right', back = dir === 'up', front = dir === 'down';
  const fl = dir === 'left';
  const P = (x, y, w, h, c) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) set(fl ? SW - 1 - (x + i) : x + i, y + j, c); };
  const stride = frame === 1 ? 1 : frame === 3 ? -1 : 0; // +1: the right (near) leg is forward
  const bob = stride ? 1 : 0, breath = frame === 4 ? 1 : 0;
  const U = bob - breath; // offset of everything above the hips

  const type = L.coatType, coat = L.coat, cHi = hi(coat), cLo = lo(coat), cLo2 = lo(coat, 0.55);
  const long = type === 'coat' || type === 'parka';
  const hem = (long ? 30 : 28) + bob; // last row of the coat
  const skin = L.skin, sLo = lo(skin, 0.86), hc = L.hairCol, hLo = lo(hc, 0.7), hHi = hi(hc, 0.25);
  const H = L.hatCol, scarf = L.scarf !== 'none' ? L.scarf : null;
  const mitt = scarf || (L.hat !== 'none' && L.hat !== 'hood' ? H : lo(coat, 0.5));

  // ---- legs and boots (ground is row 34)
  const bootCol = { boots: '#3a2a22', valenki: '#6f6a70', high: '#2a2228', sneakers: '#e8e6e0' }[L.boots] || '#3a2a22';
  const bootTop = L.boots === 'valenki' || L.boots === 'high' ? 30 : 32;
  const pants = L.pants, pLo = lo(pants, 0.75);
  const sole = L.boots === 'sneakers' ? '#9aa3b5' : L.boots === 'valenki' ? '#1e1b20' : shade(bootCol, 0.6);
  const leg = (x, top, bottom, col, bc, w = 4) => { // trouser leg from top to bottom row, boot at the end
    const bt = Math.max(top, Math.min(bootTop + (bottom - 34), bottom - 1));
    if (bt > top) P(x, top, w, bt - top, col);
    P(x, bt, w, bottom - bt + 1, bc); P(x, bottom, w, 1, sole);
    if (L.boots === 'valenki') P(x, bt, w, 1, hi(bc, 0.2));
    if (L.boots === 'sneakers') P(x + 1, bottom - 1, 2, 1, '#c84b3d');
  };
  if (side) {
    const near = stride, far = -stride; // horizontal offset of each foot
    const legS = (off, col, bc) => { // a leg that slants towards its foot
      const top = hem + 1 - (long ? 1 : 0);
      for (let y = top; y <= 34; y++) {
        const t = (y - top) / (34 - top), o = Math.round(off * 3 * t);
        const isBoot = y >= (bootTop + 0) && y < 34;
        P(10 + o, y, 4, 1, y === 34 ? sole : isBoot ? bc : col);
      }
      if (off) P(10 + Math.round(off * 3) + (off > 0 ? 3 : -1), 34, 1, 1, sole); // toe / heel
      else P(14, 34, 1, 1, sole);
    };
    legS(far, pLo, shade(bootCol, 0.8));
    legS(near, pants, bootCol);
  } else {
    // front/back: the stepping foot comes towards us (or away), the other lifts its heel
    const lA = stride > 0 ? 1 : 0, lB = stride < 0 ? 1 : 0;
    leg(7, hem + 1, 34 - lA, back ? pLo : pants, bootCol);
    leg(13, hem + 1, 34 - lB, back ? pants : pLo, back ? bootCol : shade(bootCol, 0.85));
    if (!back) { P(10, hem + 1, 1, 2, pLo); P(13, hem + 1, 1, 2, pLo); }
  }

  // ---- arms (behind the body in side view: the far arm)
  const sw = stride; // the arm opposite the forward leg swings forward
  const armCol = type === 'sheepskin' ? coat : cLo;
  const cuff = type === 'sheepskin' ? FUR : type === 'puffer' ? cLo2 : armCol;
  if (side) {
    const o = -sw * 2; // far arm: swings with the near leg
    P(11 + o, 19 + U, 3, 6, cLo2); P(11 + o, 25 + U, 3, 2, lo(mitt, 0.8));
  }

  // ---- the coat
  const top = 17 + U;
  if (side) {
    const x0 = type === 'puffer' ? 7 : 8, w = type === 'puffer' ? 11 : 10;
    P(x0 + 1, top, w - 2, 1, coat); P(x0, top + 1, w, hem - top, coat);
    P(x0, top + 1, 2, hem - top, cLo); P(x0 + w - 1, top + 2, 1, hem - top - 2, cHi); // back shaded, chest lit
    P(x0, hem, w, 1, cLo2);
    if (type === 'puffer') for (let y = top + 4; y < hem - 1; y += 4) P(x0, y, w, 1, cLo);
    if (type === 'sheepskin') { P(x0 + w - 2, top + 1, 2, hem - top, FUR); P(x0, hem, w, 1, FUR); P(x0 + w - 2, hem, 2, 1, FUR_LO); }
    if (type === 'coat') { P(x0 + w - 2, top + 5, 1, 1, cLo2); P(x0 + w - 2, top + 9, 1, 1, cLo2); P(x0, top + 8, w, 1, cLo2); }
    if (type === 'parka') { P(x0 + 2, top + 7, 4, 3, cLo); P(x0 + 2, top + 7, 4, 1, cLo2); }
  } else {
    const x0 = type === 'puffer' ? 5 : 6, w = type === 'puffer' ? 14 : 12;
    P(x0 + 1, top, w - 2, 1, coat); P(x0, top + 1, w, hem - top, coat);
    P(x0 + w - 2, top + 1, 2, hem - top, cLo); P(x0, top + 1, 1, hem - top, cHi); // light from the upper left
    P(x0, hem, w, 1, cLo2);
    if (long) { P(x0 - 0, hem - 2, 1, 2, coat); P(x0 + w - 1, hem - 2, 1, 2, cLo); } // flared skirt
    if (type === 'puffer') { for (let y = top + 4; y < hem - 1; y += 4) { P(x0, y, w, 1, cLo); P(x0 + 1, y - 1, w - 3, 1, cHi); } }
    if (!back) {
      if (type === 'puffer') P(11, top + 1, 1, hem - top - 1, cLo2); // zip
      if (type === 'sheepskin') { P(11, top + 1, 2, hem - top, FUR); P(12, top + 1, 1, hem - top, FUR_LO); P(x0, hem, w, 1, FUR); P(x0 + w - 2, hem, 2, 1, FUR_LO); }
      if (type === 'coat') { P(11, top + 2, 1, hem - top - 2, cLo2); for (const y of [top + 4, top + 7, top + 10]) { P(9, y, 1, 1, INK); P(14, y, 1, 1, INK); } P(x0, top + 8, w, 1, cLo2); P(11, top + 8, 2, 1, '#c9a24a'); }
      if (type === 'parka') { P(11, top + 2, 1, hem - top - 2, cLo2); P(7, top + 8, 3, 3, cLo); P(14, top + 8, 3, 3, cLo); P(7, top + 8, 3, 1, cLo2); P(14, top + 8, 3, 1, cLo2); }
    } else {
      if (type === 'sheepskin') { P(x0, hem, w, 1, FUR); P(x0 + w - 2, hem, 2, 1, FUR_LO); }
      if (type === 'coat') { P(11, top + 10, 2, hem - top - 10, cLo2); P(x0, top + 8, w, 1, cLo2); }
      if (type === 'parka' || type === 'puffer') P(8, top + 1, 8, 1, cLo); // hood folded on the back
    }
  }

  // ---- near arm(s)
  if (side) {
    const o = sw * 2;
    P(12 + o, 18 + U, 3, 7, armCol); P(12 + o, 18 + U, 1, 7, cLo); P(12 + o, 24 + U, 3, 1, cuff); P(12 + o, 25 + U, 3, 2, mitt); P(14 + o, 25 + U, 1, 2, lo(mitt, 0.8));
  } else {
    const ax = type === 'puffer' ? 2 : 3, aw = 3;
    const la = back ? -sw : sw, ra = -la; // vertical swing: forward arm reaches lower in our view
    const arm = (x, d, light) => {
      P(x, 18 + U + Math.min(0, d), aw, 7 + Math.abs(d), light ? coat : cLo);
      P(x, 24 + U + d, aw, 1, cuff); P(x, 25 + U + d, aw, 2, mitt);
      P(light ? x : x + aw - 1, 25 + U + d, 1, 2, light ? hi(mitt, 0.2) : lo(mitt, 0.8));
    };
    arm(ax, Math.max(0, la), true); arm(SW - ax - aw, Math.max(0, ra), false);
  }

  // ---- head (rows 4..16)
  const hy = U;
  if (side) {
    P(8, 5 + hy, 10, 11, skin); P(7, 6 + hy, 1, 9, skin); P(18, 7 + hy, 1, 8, skin); P(9, 16 + hy, 8, 1, sLo);
    P(19, 11 + hy, 1, 2, skin); P(19, 12 + hy, 1, 1, sLo); // nose
    P(8, 5 + hy, 2, 11, sLo);
    P(10, 10 + hy, 2, 3, sLo); P(11, 11 + hy, 1, 1, shade(skin, 0.7)); // ear
  } else {
    P(6, 4 + hy, 12, 12, skin); P(5, 5 + hy, 1, 10, skin); P(18, 5 + hy, 1, 10, skin); P(7, 16 + hy, 10, 1, sLo);
    P(16, 5 + hy, 2, 11, sLo); P(18, 5 + hy, 1, 10, sLo);
    if (back) P(4, 10 + hy, 1, 3, sLo), P(19, 10 + hy, 1, 3, sLo);
    else P(4, 10 + hy, 1, 2, skin), P(19, 10 + hy, 1, 2, sLo); // ears
  }
  // face
  const F = L.face;
  if (!back) {
    const eye = INK, cheek = mix(skin, '#e2675a', F === 'rosy' ? 0.55 : 0.3);
    if (side) {
      P(15, 10 + hy, 2, 2, eye); P(16, 10 + hy, 1, 1, '#ffffff');
      P(16, 13 + hy, 1, 1, cheek);
      P(17, 14 + hy, 2, 1, shade(skin, 0.68)); // mouth
      if (F === 'glasses') { P(14, 9 + hy, 4, 1, INK); P(14, 12 + hy, 4, 1, INK); P(14, 10 + hy, 1, 2, INK); P(17, 10 + hy, 1, 2, INK); P(10, 10 + hy, 4, 1, INK); }
      if (F === 'freckles') { P(15, 13 + hy, 1, 1, shade(skin, 0.75)); P(17, 12 + hy, 1, 1, shade(skin, 0.75)); }
      if (F === 'moustache') P(16, 13 + hy, 4, 1, hc);
      if (F === 'beard') { P(12, 13 + hy, 8, 3, hc); P(13, 16 + hy, 6, 1, hLo); P(17, 14 + hy, 2, 1, shade(hc, 0.6)); P(16, 13 + hy, 4, 1, hc); }
      if (F === 'stubble') { P(13, 14 + hy, 6, 2, mix(skin, hc, 0.35)); P(17, 14 + hy, 2, 1, shade(skin, 0.68)); }
    } else {
      P(8, 10 + hy, 2, 3, eye); P(14, 10 + hy, 2, 3, eye); P(8, 10 + hy, 1, 1, '#ffffff'); P(14, 10 + hy, 1, 1, '#ffffff');
      P(7, 13 + hy, 2, 1, cheek); P(15, 13 + hy, 2, 1, cheek);
      P(11, 14 + hy, 2, 1, shade(skin, 0.68));
      if (F === 'glasses') { P(7, 9 + hy, 4, 1, INK); P(13, 9 + hy, 4, 1, INK); P(7, 13 + hy, 4, 1, INK); P(13, 13 + hy, 4, 1, INK); P(7, 10 + hy, 1, 3, INK); P(16, 10 + hy, 1, 3, INK); P(11, 10 + hy, 2, 1, INK); P(10, 10 + hy, 1, 3, INK); P(13, 10 + hy, 1, 3, INK); P(9, 11 + hy, 1, 1, '#9fc4e0'); P(15, 11 + hy, 1, 1, '#9fc4e0'); }
      if (F === 'freckles') { P(7, 12 + hy, 1, 1, shade(skin, 0.75)); P(9, 13 + hy, 1, 1, shade(skin, 0.75)); P(14, 13 + hy, 1, 1, shade(skin, 0.75)); P(16, 12 + hy, 1, 1, shade(skin, 0.75)); }
      if (F === 'moustache') { P(9, 13 + hy, 6, 1, hc); P(9, 14 + hy, 1, 1, hc); P(14, 14 + hy, 1, 1, hc); }
      if (F === 'beard') { P(6, 12 + hy, 1, 3, hc); P(17, 12 + hy, 1, 3, hLo); P(6, 14 + hy, 12, 2, hc); P(7, 16 + hy, 10, 1, hc); P(8, 17 + hy, 8, 1, hLo); P(9, 13 + hy, 6, 1, hc); P(11, 14 + hy, 2, 1, shade(hc, 0.55)); P(15, 14 + hy, 3, 3, hLo); }
      if (F === 'stubble') { P(7, 14 + hy, 10, 2, mix(skin, hc, 0.35)); P(11, 14 + hy, 2, 1, shade(skin, 0.68)); }
    }
  }

  // ---- hair
  const hat = L.hat, hatCovers = hat === 'ushanka' || hat === 'hood' || hat === 'platok';
  if (L.hair !== 'bald') {
    const hs = L.hair;
    if (back) {
      P(6, 3 + hy, 12, 10, hc); P(5, 4 + hy, 14, 8, hc); P(16, 4 + hy, 3, 8, hLo); P(7, 3 + hy, 5, 1, hHi);
      if (hs === 'short' || hs === 'mohawk') P(6, 12 + hy, 12, 1, hLo);
      if (hs === 'long' || hs === 'curly') { P(5, 12 + hy, 14, 5, hc); P(16, 12 + hy, 3, 5, hLo); P(6, 17 + hy, 12, 1, hLo); }
      if (hs === 'fringe') P(5, 12 + hy, 14, 2, hc);
      if (hs === 'braid') { P(10, 12 + hy, 4, 2, hc); for (let y = 14; y < 23; y += 2) { P(11, y + hy, 2, 1, hc); P(11, y + 1 + hy, 2, 1, hLo); } P(10, 23 + hy, 4, 1, '#b8463d'); }
    } else if (side) {
      P(8, 3 + hy, 9, 3, hc); P(7, 4 + hy, 4, 9, hc); P(17, 4 + hy, 2, 3, hc); P(8, 3 + hy, 6, 1, hHi); P(7, 8 + hy, 2, 5, hLo);
      if (hs === 'short' || hs === 'mohawk') P(12, 6 + hy, 3, 1, hc);
      if (hs === 'fringe') { P(12, 6 + hy, 6, 2, hc); P(17, 8 + hy, 1, 1, hc); }
      if (hs === 'long') { P(6, 7 + hy, 4, 11, hc); P(6, 13 + hy, 2, 5, hLo); }
      if (hs === 'curly') { P(6, 4 + hy, 3, 10, hc); P(17, 4 + hy, 2, 2, hHi); P(6, 13 + hy, 4, 2, hLo); P(7, 6 + hy, 1, 1, hHi); P(7, 10 + hy, 1, 1, hHi); }
      if (hs === 'braid') { P(5, 11 + hy, 2, 2, hc); for (let y = 13; y < 21; y += 2) { P(5, y + hy, 2, 1, hc); P(5, y + 1 + hy, 2, 1, hLo); } P(5, 21 + hy, 2, 1, '#b8463d'); }
    } else {
      P(6, 3 + hy, 12, 4, hc); P(5, 4 + hy, 14, 3, hc); P(5, 7 + hy, 2, 5, hc); P(17, 7 + hy, 2, 5, hLo); P(16, 3 + hy, 2, 4, hLo); P(7, 3 + hy, 5, 1, hHi);
      if (hs === 'short') { P(7, 7 + hy, 3, 1, hc); P(13, 7 + hy, 1, 1, hc); }
      if (hs === 'mohawk') { P(6, 7 + hy, 12, 0, hc); P(9, 7 + hy, 1, 1, hc); }
      if (hs === 'fringe') { P(6, 7 + hy, 12, 2, hc); P(16, 7 + hy, 2, 2, hLo); }
      if (hs === 'long') { P(4, 7 + hy, 3, 11, hc); P(17, 7 + hy, 3, 11, hLo); P(7, 7 + hy, 2, 1, hc); }
      if (hs === 'curly') { P(4, 5 + hy, 2, 9, hc); P(18, 5 + hy, 2, 9, hLo); P(7, 7 + hy, 2, 1, hc); P(11, 7 + hy, 2, 1, hc); P(15, 7 + hy, 1, 1, hc); P(5, 6 + hy, 1, 1, hHi); P(6, 9 + hy, 1, 1, hHi); }
      if (hs === 'braid') { P(7, 7 + hy, 2, 1, hc); P(17, 12 + hy, 2, 2, hc); for (let y = 14; y < 22; y += 2) { P(17, y + hy, 2, 1, hc); P(17, y + 1 + hy, 2, 1, hLo); } P(17, 22 + hy, 2, 1, '#b8463d'); }
    }
    if (hs === 'bun' && !hatCovers && hat !== 'beanie' && hat !== 'knit') { const bx = side ? 7 : 10; P(bx, 0 + hy, 4, 3, hc); P(bx + 1, 0 + hy, 2, 1, hHi); P(bx + 3, 1 + hy, 1, 2, hLo); }
    if (hs === 'mohawk' && hat === 'none') { const mx = side ? 10 : 11; P(side ? 9 : mx, 0 + hy, side ? 7 : 2, 3, hc); P(side ? 9 : mx, 0 + hy, side ? 7 : 1, 1, hHi); }
  }

  // ---- hats
  const HL = lo(H), HH = hi(H, 0.25);
  if (hat === 'ushanka') { // fur cap with the ear flaps down
    const fur = H, furLo = lo(H, 0.75), furHi = hi(H, 0.3);
    if (side) {
      P(7, 1 + hy, 12, 5, fur); P(8, 0 + hy, 9, 1, fur); P(7, 5 + hy, 12, 2, furHi); P(7, 1 + hy, 3, 4, furLo);
      P(8, 7 + hy, 5, 7, fur); P(8, 7 + hy, 2, 7, furLo); P(9, 14 + hy, 3, 1, furLo); P(10, 0 + hy, 4, 1, furHi);
    } else {
      P(5, 1 + hy, 14, 5, fur); P(6, 0 + hy, 12, 1, fur); P(4, 5 + hy, 16, 3, back ? fur : furHi); P(16, 1 + hy, 3, 5, furLo); P(8, 0 + hy, 4, 1, furHi);
      P(3, 7 + hy, 4, 8, fur); P(17, 7 + hy, 4, 8, furLo); P(3, 7 + hy, 1, 8, furHi); P(4, 15 + hy, 2, 1, furLo); P(18, 15 + hy, 2, 1, lo(H, 0.6));
      if (back) P(5, 7 + hy, 14, 6, fur), P(16, 5 + hy, 3, 8, furLo), P(5, 5 + hy, 14, 1, furLo);
      else P(4, 5 + hy, 16, 1, hi(H, 0.45));
    }
  } else if (hat === 'beanie' || hat === 'knit') { // knitted hat; the beanie has a pompom and a stripe
    if (side) {
      P(7, 2 + hy, 12, 5, H); P(8, 1 + hy, 9, 1, H); P(7, 6 + hy, 12, 2, HH); P(7, 2 + hy, 3, 4, HL);
      for (let x = 8; x < 19; x += 2) P(x, 7 + hy, 1, 1, H);
    } else {
      P(5, 2 + hy, 14, 5, H); P(6, 1 + hy, 12, 1, H); P(5, 6 + hy, 14, 2, HH); P(16, 2 + hy, 3, 4, HL);
      for (let x = 6; x < 19; x += 2) P(x, 7 + hy, 1, 1, H); // ribbed cuff
    }
    if (hat === 'beanie') {
      P(side ? 7 : 5, 4 + hy, side ? 12 : 14, 1, mix(H, '#ffffff', lum(H) > 170 ? -0 : 0.65));
      const px = side ? 10 : 10; P(px, -1 + hy, 4, 3, '#f4f2ec'); P(px + 3, 0 + hy, 1, 2, '#cfd2d8'); P(px, -1 + hy, 1, 1, '#ffffff');
    } else P(side ? 11 : 11, 0 + hy, 2, 1, H);
  } else if (hat === 'cap') { // a peaked cap (in a hat cap people wear it with a hood or scarf)
    if (side) { P(8, 2 + hy, 10, 4, H); P(8, 2 + hy, 3, 4, HL); P(9, 1 + hy, 7, 1, H); P(17, 5 + hy, 4, 1, HL); P(10, 1 + hy, 4, 1, HH); }
    else { P(6, 2 + hy, 12, 4, H); P(7, 1 + hy, 10, 1, H); P(15, 2 + hy, 3, 4, HL); P(8, 2 + hy, 4, 1, HH); if (!back) P(6, 6 + hy, 12, 1, HL), P(7, 7 + hy, 10, 1, lo(H, 0.5)); }
  } else if (hat === 'hood') { // hood with a fur trim, the coat's colour
    const fur = mix(H, FUR, 0.75), furLo = mix(fur, '#8a7a64', 0.4);
    if (side) {
      P(6, 2 + hy, 12, 4, coat); P(7, 1 + hy, 9, 1, coat); P(5, 4 + hy, 4, 13, coat); P(5, 4 + hy, 2, 13, cLo); P(8, 1 + hy, 4, 1, cHi);
      P(16, 2 + hy, 3, 3, fur); P(17, 5 + hy, 2, 2, fur); P(16, 15 + hy, 3, 2, fur); P(9, 16 + hy, 8, 1, furLo);
      P(17, 2 + hy, 1, 1, '#ffffff'); P(18, 6 + hy, 1, 1, furLo);
    } else if (back) {
      P(5, 2 + hy, 14, 15, coat); P(6, 1 + hy, 12, 1, coat); P(16, 2 + hy, 3, 15, cLo); P(7, 1 + hy, 5, 1, cHi); P(11, 3 + hy, 1, 10, cLo);
      P(4, 4 + hy, 1, 12, fur); P(19, 4 + hy, 1, 12, furLo);
    } else {
      P(4, 2 + hy, 16, 3, fur); P(5, 1 + hy, 14, 1, fur); P(3, 5 + hy, 3, 12, fur); P(18, 5 + hy, 3, 12, furLo); P(5, 16 + hy, 14, 1, furLo);
      P(6, 0 + hy, 12, 1, coat); P(7, 1 + hy, 10, 1, coat); P(6, 1 + hy, 2, 1, cHi);
      for (const [x, y] of [[5, 2], [9, 1], [14, 2], [3, 8], [4, 12], [19, 7], [20, 11]]) P(x, y + hy, 1, 1, '#ffffff');
    }
  } else if (hat === 'platok') { // a woollen kerchief tied under the chin, with a little pattern
    const dot = lum(H) > 160 ? '#b8463d' : '#f0e6cf';
    if (side) {
      P(7, 2 + hy, 11, 5, H); P(8, 1 + hy, 8, 1, H); P(6, 5 + hy, 4, 11, H); P(6, 5 + hy, 2, 11, HL); P(17, 6 + hy, 1, 1, H);
      P(9, 15 + hy, 6, 2, H); P(13, 16 + hy, 3, 3, HL);
      for (const [x, y] of [[9, 3], [13, 2], [11, 5], [7, 9], [8, 13], [15, 4]]) P(x, y + hy, 1, 1, dot);
    } else if (back) {
      P(5, 2 + hy, 14, 12, H); P(6, 1 + hy, 12, 1, H); P(16, 2 + hy, 3, 12, HL); P(7, 14 + hy, 10, 2, H); P(9, 16 + hy, 6, 2, H); P(11, 18 + hy, 2, 2, HL);
      for (const [x, y] of [[8, 4], [13, 3], [10, 8], [15, 9], [7, 11], [12, 13], [11, 17]]) P(x, y + hy, 1, 1, dot);
    } else {
      P(5, 2 + hy, 14, 5, H); P(6, 1 + hy, 12, 1, H); P(4, 6 + hy, 3, 9, H); P(17, 6 + hy, 3, 9, HL); P(5, 15 + hy, 2, 1, H); P(17, 15 + hy, 2, 1, HL);
      P(10, 16 + hy, 4, 2, H); P(9, 18 + hy, 2, 2, HL); P(13, 18 + hy, 2, 2, HL);
      P(5, 7 + hy, 14, 0, H); P(6, 6 + hy, 12, 1, HH);
      for (const [x, y] of [[7, 3], [11, 2], [15, 4], [9, 5], [13, 5], [5, 9], [18, 11]]) P(x, y + hy, 1, 1, dot);
    }
  }

  // ---- scarf (drawn last so it sits over the collar, the chin and the hood)
  if (scarf && hat !== 'platok') {
    const sLo2 = lo(scarf), sHi = hi(scarf, 0.25);
    if (side) {
      P(9, 15 + hy, 9, 3, scarf); P(9, 15 + hy, 9, 1, sHi); P(9, 17 + hy, 9, 1, sLo2);
      const flap = frame === 1 || frame === 3 ? 1 : 0; // the loose end flutters behind
      P(6 - flap, 17 + hy, 3, 2, scarf); P(5 - flap, 19 + hy, 3, 3, sLo2); P(5 - flap, 22 + hy, 1, 1, scarf); P(7 - flap, 22 + hy, 1, 1, scarf);
    } else {
      P(6, 15 + hy, 12, 3, scarf); P(6, 15 + hy, 12, 1, sHi); P(6, 17 + hy, 12, 1, sLo2);
      if (front) { P(13, 18 + hy, 3, 6, scarf); P(15, 18 + hy, 1, 6, sLo2); P(13, 24 + hy, 1, 1, sLo2); P(15, 24 + hy, 1, 1, sLo2); P(13, 20 + hy, 3, 1, sHi); }
      else { P(9, 18 + hy, 3, 4, scarf); P(11, 18 + hy, 1, 4, sLo2); P(9, 22 + hy, 1, 1, sLo2); P(11, 22 + hy, 1, 1, sLo2); }
    }
  } else if (!side && !back && hat !== 'platok' && hat !== 'hood') {
    // no scarf: a collar
    if (type === 'sheepskin') { P(7, 16 + hy, 10, 2, FUR); P(14, 16 + hy, 3, 2, FUR_LO); }
    else if (type === 'parka') { P(6, 16 + hy, 12, 2, FUR); P(14, 16 + hy, 4, 2, FUR_LO); P(8, 16 + hy, 1, 1, '#ffffff'); }
    else P(8, 16 + hy, 8, 1, cHi);
  } else if (side && !scarf && (type === 'sheepskin' || type === 'parka') && hat !== 'hood') P(9, 16 + hy, 9, 2, FUR);
}

// ---------------------------------------------------------------- sprites
// selective outline: each empty pixel touching the figure gets a dark tone of its neighbour;
// pixels on the right and bottom edges are shaded, giving the round, lit-from-the-left look of the crowd sprites
function finish(img) {
  const d = img.data, W = SW + 2, Hh = SH + 2;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= Hh) ? -1 : (y * W + x) * 4;
  const src = new Uint8ClampedArray(d);
  const solid = (x, y) => { const i = at(x, y); return i >= 0 && src[i + 3] > 0; };
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const i = at(x, y);
    if (src[i + 3]) {
      if (!solid(x + 1, y) || !solid(x, y + 1)) { d[i] *= 0.86; d[i + 1] *= 0.86; d[i + 2] *= 0.9; }
      continue;
    }
    let n = -1;
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) if (solid(x + dx, y + dy)) { n = at(x + dx, y + dy); break; }
    if (n < 0) continue;
    d[i] = src[n] * 0.28 + 22; d[i + 1] = src[n + 1] * 0.24 + 14; d[i + 2] = src[n + 2] * 0.26 + 26; d[i + 3] = 255;
  }
}
// Only the legacy fields affect the painter. Both passing poses are identical.
function spriteKey(look, dir, frame) {
  let key = dir === 'left' || dir === 'right' || dir === 'up' ? dir : 'down';
  key += frame === 1 || frame === 3 || frame === 4 ? frame : 0;
  for (const k of lookKeys) key += ':' + Math.max(0, LOOK_OPTS[k].indexOf(look && look[k]));
  return key;
}
const hiCache = new Map();
// the full-size 26 x 38 sprite (24 x 36 grid plus a pixel of outline round it); frame 0..4
function hiSprite(look, dir, frame) {
  const key = spriteKey(look, dir, frame);
  let c = hiCache.get(key);
  if (c) return c;
  c = mkCanvas(SW + 2, SH + 2); const g = c.getContext('2d');
  const img = g.createImageData(SW + 2, SH + 2), d = img.data;
  paint((x, y, col) => {
    x += 1; y += 2; // one spare row above for the pompom
    if (x < 0 || y < 0 || x >= SW + 2 || y >= SH + 2) return;
    const [r, gg, b] = rgbOf(col), i = (y * (SW + 2) + x) * 4;
    d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
  }, cleanLook(look), dir === 'left' || dir === 'right' || dir === 'up' ? dir : 'down', frame);
  finish(img); g.putImageData(img, 0, 0);
  hiCache.set(key, c);
  if (hiCache.size > 500) hiCache.delete(hiCache.keys().next().value);
  return c;
}

const cache = new Map();
// a small sprite of the figure: 12 x 23 px, for icons (the full-size figure is used in the world and the editor)
export function avatarSprite(look, dir = 'down', step = 0) {
  const frame = (step | 0) % 4, key = spriteKey(look, dir, frame);
  let c = cache.get(key);
  if (c) return c;
  const h = hiSprite(look, dir, frame);
  c = mkCanvas(12, 23); const g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  // the figure spans columns 2..23 of the big sprite: scale it to the icon's height
  const s = 23 / (SH + 1), w = (SW + 2) * s;
  g.drawImage(h, 0, 1, SW + 2, SH + 1, (12 - w) / 2, 0, w, 23);
  cache.set(key, c);
  if (cache.size > 400) cache.delete(cache.keys().next().value);
  return c;
}

// breath in the frosty air: little puffs drift from the mouth every few seconds
const MOUTH = { down: [12, 15, 0, -1], up: [12, 6, 0, -1], right: [21, 15, 1, -0.4], left: [4, 15, -1, -0.4] };
function steam(ctx, ox, oy, px, dir, t, seed) {
  const [mx, my, vx, vy] = MOUTH[dir] || MOUTH.down;
  const period = 2.6 + (seed % 7) * 0.13, ph = ((t + seed * 0.37) % period) / period;
  if (ph > 0.42) return;
  const k = ph / 0.42;
  ctx.fillStyle = `rgba(255,255,255,${(0.75 * (1 - k)).toFixed(3)})`;
  const sz = px * (1 + Math.round(k * 2));
  for (let i = 0; i < 3; i++) {
    const d = k * 5 + i * 1.6 * k;
    const x = ox + (mx + vx * d + (i - 1) * k * 1.5) * px, y = oy + (my + vy * d - i * k) * px;
    if (dir === 'up' && i === 0) continue;
    ctx.fillRect(Math.round(x / px * 2) * px / 2 - sz / 2, Math.round(y / px * 2) * px / 2 - sz / 2, sz, sz);
  }
}
const seedOf = look => { const s = JSON.stringify(look) || '{}'; let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

// in the world: feet on (x, y)
export function drawAvatar(ctx, x, y, look, dir, step, scale = 1) {
  if (drawAvatar3d(ctx, x, y, look, dir, step, scale)) return; // the rendered 3D parts, once loaded
  const t = now(), seed = seedOf(look) + Math.round(x * 13 + y * 7);
  // standing still the figure breathes: chest in and out every couple of seconds
  const frame = step ? step % 4 : ((t + (seed % 100) / 37) % 2.4) < 1.0 ? 4 : 0;
  const sp = hiSprite(look, dir, frame);
  const h = 2.7 * 1.12 * scale * (SH + 2) / SH, w = h * (SW + 2) / (SH + 2), px = w / (SW + 2); // a little taller than the crowd: players stand out
  ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.beginPath(); ctx.ellipse(x + 0.2, y, w * 0.32, w * 0.12, 0, 0, 7); ctx.fill();
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  const ox = x - w / 2, oy = y - h + px; // sprite row 37 (the outline under the boots) sits on the ground
  ctx.drawImage(sp, ox, oy, w, h);
  steam(ctx, ox + px, oy + 2 * px, px, dir, t, seed);
  ctx.imageSmoothingEnabled = sm;
}
// a big preview for the character editor: facing us breathing, then walking right, away and left
export function drawAvatarPreview(cv, look, t = 0) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#b9cde2'); gr.addColorStop(1, '#e9eff4');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // falling snow and a snowy ground
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 40; i++) {
    const sx = ((i * 97.3 + Math.sin(t * 0.7 + i) * 6) % W + W) % W, sy = ((i * 53.7 + t * (10 + i % 5 * 3)) % (H * 0.84));
    const s = i % 3 ? 1 : 2; g.fillRect(Math.round(sx), Math.round(sy), s, s);
  }
  g.fillStyle = '#ffffff'; g.fillRect(0, Math.round(H * 0.82), W, H);
  g.fillStyle = '#dfe7ef'; for (let x = 0; x < W; x += 7) g.fillRect(x, Math.round(H * 0.82) + ((x * 7) % 3), 3, 1);
  g.imageSmoothingEnabled = false;
  const dirs = ['down', 'right', 'up', 'left'];
  const px = Math.max(1, Math.floor(Math.min(W / 4 / (SW + 4), H * 0.86 / (SH + 2))));
  const ground = Math.round(H * 0.88);
  dirs.forEach((d, i) => {
    const frame = i === 0 ? ((t % 2.4) < 1 ? 4 : 0) : Math.floor(t * 6 + i) % 4;
    const sp = hiSprite(look, d, frame);
    const x = Math.round(W / 8 + i * W / 4 - (SW + 2) / 2 * px), y = ground - (SH + 1) * px;
    g.fillStyle = 'rgba(40,55,80,.2)'; g.beginPath(); g.ellipse(x + (SW + 2) / 2 * px, ground, 8 * px, 2 * px, 0, 0, 7); g.fill();
    g.drawImage(sp, x, y, (SW + 2) * px, (SH + 2) * px);
    steam(g, x + px, y + 2 * px, px, d, t + i * 0.9, i * 3 + 1);
  });
}
// colours for the figure on the sofa
const roomColour = (value, list) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : list[0];
export function roomColours(look) {
  if (!look) return null;
  const skin = roomColour(look.skin, LOOK_OPTS.skin);
  return { skin, hair: look.hair === 'bald' ? skin : roomColour(look.hairCol, LOOK_OPTS.hairCol), sweat: roomColour(look.coat, LOOK_OPTS.coat) };
}
