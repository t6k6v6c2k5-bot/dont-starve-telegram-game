// Player avatars from rendered 3D parts (tools/build_avatar.py -> assets/avatar/): every part (body, hair, jacket,
// boots, hat, scarf...) is a separate layer of pre-rendered frames whose pixels carry a code in the alpha (fixed colour /
// the part's colour / skin / hair) and a depth in a second picture. A look is composed here with a per-pixel depth
// test, recoloured, then finished with ambient occlusion and ink lines.
//   cam 'p': the editor's big turntable (8 turns x standing + 3 waving frames)
//   cam 'm': the map (4 directions x standing + 6 walking), the street people's size
// Saved looks keep the old keys (kr/avatar.js) and add look.av = { sk, fc, hr, hc, tp, tc, ... } (indices).
import { ASSET_V } from './assetv.js';

const BASE = 'assets/avatar/';
const S = { meta: null, metaP: null, cams: {}, camP: {}, sheets: new Map(), cells: new Map(), track: new Map() };
const SKIN0 = [0.93 * 255, 0.74 * 255, 0.6 * 255];
const OUTLINE = [34, 30, 46];

export function avReady(cam = 'm') { return !!(S.meta && S.cams[cam]); }
export function loadAvatarMeta() {
  if (!S.metaP) S.metaP = fetch(BASE + 'avatar.json?v=' + ASSET_V).then(r => { if (!r.ok) throw new Error('avatar.json'); return r.json(); })
    .then(m => {
      S.parts = Object.values(m.cat);
      S.keys = S.parts.map(cd => cd.key).concat(Object.keys(m.pal));
      return S.meta = m;
    }).catch(e => { S.metaP = null; throw e; });
  return S.metaP;
}
export function loadAvatarCam(cam) {
  if (!S.camP[cam]) {
    const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = BASE + src + '?v=' + ASSET_V; });
    const pix = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
    S.camP[cam] = loadAvatarMeta().then(() => Promise.all([img(cam + '.webp'), img(cam + '_d.png')]))
      .then(([c, d]) => { S.cams[cam] = { col: pix(c), dep: pix(d), W: c.width }; return S.cams[cam]; })
      .catch(e => { S.camP[cam] = null; if (cam === 'm') S.failed = (S.failed || 0) + 1; throw e; });
  }
  return S.camP[cam];
}
export const avMeta = () => S.meta;

// ---------------------------------------------------------------- looks
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const near = (list, hex) => {
  if (typeof hex !== 'string' || hex[0] !== '#') return 0;
  const [r, g, b] = hexRgb(hex); let bi = 0, bd = 1e9;
  list.forEach((h, i) => { const [R, G, B] = hexRgb(h), d = (R - r) ** 2 * 3 + (G - g) ** 2 * 4 + (B - b) ** 2 * 2; if (d < bd) { bd = d; bi = i; } });
  return bi;
};
const idxOf = (cat, id) => Math.max(0, S.meta.cat[cat].items.findIndex(it => it[0] === id));
// every key of a look's av, valid; anything missing or out of range -> the first choice
export function cleanAv(av) {
  const M = S.meta; if (!M) return null;
  const o = { v: 1 }, a = av && typeof av === 'object' ? av : {};
  const ok = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  for (const cd of S.parts) {
    o[cd.key] = ok(a[cd.key], cd.items.length) ? a[cd.key] : 0;
    if (cd.col) o[cd.col] = ok(a[cd.col], M.pal[cd.col].length) ? a[cd.col] : 0;
  }
  o.sk = ok(a.sk, M.pal.sk.length) ? a.sk : 1;
  return o;
}
// the closest outfit to an old-style look (players who made their character before the 3D parts)
export function avFromLegacy(l) {
  const M = S.meta; if (!M || !l) return null;
  const P = M.pal, f = l.face;
  const field = k => typeof l[k] === 'string' ? l[k] : '';
  const hair = { short: 'short', long: 'long', bun: 'bun', curly: 'curly', bald: 'bald', braid: 'braid', fringe: 'side', mohawk: 'mohawk' }[field('hair')] || 'short';
  const hat = { ushanka: 'ushanka', beanie: 'beanie', knit: 'beanie', cap: 'cap', hood: 'hood', platok: 'hood' }[field('hat')] || 'none';
  const top = { puffer: 'puffer', sheepskin: 'fur', parka: 'jacket', coat: 'coat' }[field('coatType')] || 'puffer';
  const shoe = { boots: 'boots', valenki: 'valenki', high: 'high', sneakers: 'sneak' }[field('boots')] || 'boots';
  const pr = field('pants') ? hexRgb(l.pants) : [0, 0, 0];
  return cleanAv({
    sk: near(P.sk, l.skin), fc: idxOf('face', { beard: 'beard', moustache: 'moust', stubble: 'stubble' }[field('face')] || 'none'),
    gl: idxOf('glasses', f === 'glasses' ? 'round' : 'none'), hr: idxOf('hair', hair), hc: near(P.hc, l.hairCol),
    ht: idxOf('hat', hat), htc: near(P.htc, l.hatCol), tp: idxOf('top', top), tc: near(P.tc, l.coat),
    bt: idxOf('bottom', pr[2] > pr[0] + 20 ? 'jeans' : 'slacks'), bc: near(P.bc, l.pants), sh: idxOf('shoes', shoe),
    sc: shoe === 'valenki' ? 7 : shoe === 'sneak' ? 4 : 0, sf: idxOf('scarf', l.scarf && l.scarf !== 'none' ? 'scarf' : 'none'),
    sfc: near(P.sfc, l.scarf), bg: 0, bgc: 0,
  });
}
export function avOfLook(look) { return look && look.av && typeof look.av === 'object' && !Array.isArray(look.av) ? cleanAv(look.av) : avFromLegacy(look || {}); }
// Fixed atlas order, independent of property order and unused fields.
function avKey(av) {
  let key = '';
  for (const k of S.keys) key += ':' + av[k];
  return key;
}

// the layers of a look: [{ key, col, head }]
function layersOf(av) {
  const M = S.meta, P = M.pal, out = [{ key: 'body_head', head: true }, { key: 'body_hands' }];
  const hatId = M.cat.hat.items[av.ht][0];
  for (const [c, cd] of Object.entries(M.cat)) {
    const id = cd.items[av[cd.key]][0];
    if (id === 'none' || id === 'bald') continue;
    let key = c + '_' + id;
    if (c === 'hair' && hatId !== 'none') key += '~' + (hatId === 'hood' ? 'hood' : 'cap');
    out.push({ key, col: cd.col ? hexRgb(P[cd.col][av[cd.col]]) : null, head: M.head.some(h => key.startsWith(h)) });
  }
  return out;
}

// a colour lit by L (1 = as picked): bluish shadows, warm highlights
function shadeInto(o, i, t, L) {
  for (let c = 0; c < 3; c++) {
    let v = Math.max(t[c], 24) * Math.min(L, 1);
    if (L < 1) v += ([34, 41, 76][c] - v) * (1 - L) * 0.32;
    else v += ([255, 246, 226][c] - v) * Math.min(1, L - 1) * 0.55;
    o[i + c] = v;
  }
}

// one frame of a look -> ImageData (cell size of the camera)
function compose(av, cam, turn, fi, breath) {
  const M = S.meta[cam], C = S.cams[cam], cw = M.cw, ch = M.ch, W = C.W, col = C.col, dep = C.dep;
  const img = new ImageData(cw, ch), o = img.data, zb = new Uint8Array(cw * ch);
  const g0 = S.meta.g0 * 255, sk = hexRgb(S.meta.pal.sk[av.sk]), hc = hexRgb(S.meta.pal.hc[av.hc]);
  const skm = [sk[0] / SKIN0[0], sk[1] / SKIN0[1], sk[2] / SKIN0[2]], stub = hc.map((v, i) => v * 0.3 + sk[i] * 0.56);
  for (const L of layersOf(av)) {
    const fr = M.frames[L.key]; if (!fr) continue;
    const f = fr[turn * M.nf + fi] || fr[turn * M.nf]; if (!f) continue;
    const [x, y, w, h, ox] = f, oy = f[5] - (breath && L.head ? 1 : 0);
    const dark = L.col && L.col.map(v => v * 0.62);
    for (let j = 0; j < h; j++) {
      const ty = oy + j; if (ty < 0 || ty >= ch) continue;
      let si = ((y + j) * W + x) * 4, ti = ty * cw + ox;
      for (let i = 0; i < w; i++, si += 4, ti++) {
        const a = col[si + 3]; if (a < 200) continue;
        const d = dep[si]; if (d <= zb[ti]) continue;
        zb[ti] = d;
        const k = ti * 4, r = col[si], g = col[si + 1], b = col[si + 2];
        if (a >= 255 || (a === 254 || a === 251) && !L.col) { o[k] = r; o[k + 1] = g; o[k + 2] = b; }
        else if (a === 253) { o[k] = r * skm[0]; o[k + 1] = g * skm[1]; o[k + 2] = b * skm[2]; }
        else {
          const lum = (r * 0.3 + g * 0.59 + b * 0.11) / g0;
          shadeInto(o, k, a === 254 ? L.col : a === 251 ? dark : a === 252 ? hc : stub, lum);
        }
        o[k + 3] = 255;
      }
    }
  }
  finish(o, zb, cw, ch, cam);
  return img;
}

// ambient occlusion from the depth of the stack (portrait), an ink line where the depth jumps, the outline
function finish(o, zb, cw, ch, cam) {
  const n = cw * ch, mul = new Float32Array(n).fill(1);
  if (cam === 'p') {
    const taps = [];
    for (const r of [2, 4, 7]) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + r * 0.3; taps.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]); }
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = y * cw + x, z = zb[i]; if (!z) continue;
      let occ = 0;
      for (const [dx, dy] of taps) {
        const X = x - dx, Y = y - dy; if (X < 0 || Y < 0 || X >= cw || Y >= ch) continue;
        const nz = zb[Y * cw + X]; if (nz) occ += Math.min(1, Math.max(0, (nz - z - 3) / 14));
      }
      mul[i] = 1 - 0.62 * Math.min(1, occ / taps.length * 2.4);
    }
  }
  const th = cam === 'p' ? 12 : 10;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x, z = zb[i]; if (!z) continue;
    if ((x + 1 < cw && zb[i + 1] > z + th) || (x > 0 && zb[i - 1] > z + th) || (y + 1 < ch && zb[i + cw] > z + th) || (y > 0 && zb[i - cw] > z + th)) mul[i] *= 0.62;
  }
  for (let i = 0; i < n; i++) if (zb[i] && mul[i] !== 1) { const k = i * 4; o[k] *= mul[i]; o[k + 1] *= mul[i]; o[k + 2] *= mul[i]; }
  const edge = i => { const x = i % cw; return (x + 1 < cw && zb[i + 1]) || (x > 0 && zb[i - 1]) || (i + cw < n && zb[i + cw]) || (i >= cw && zb[i - cw]); };
  if (cam === 'p') {
    for (let i = 0; i < n; i++) if (!zb[i] && edge(i)) { const k = i * 4; o[k] = OUTLINE[0]; o[k + 1] = OUTLINE[1]; o[k + 2] = OUTLINE[2]; o[k + 3] = 255; }
  } else {
    const hole = i => { const x = i % cw; return x + 1 >= cw || !zb[i + 1] || x === 0 || !zb[i - 1] || i + cw >= n || !zb[i + cw] || i < cw || !zb[i - cw]; };
    for (let i = 0; i < n; i++) if (zb[i] && hole(i)) { const k = i * 4; o[k] = o[k] * 0.42 + 7.5; o[k + 1] = o[k + 1] * 0.42 + 7.5; o[k + 2] = o[k + 2] * 0.42 + 15; }
  }
}

const toCanvas = (img, cv) => { cv = cv || document.createElement('canvas'); cv.width = img.width; cv.height = img.height; cv.getContext('2d').putImageData(img, 0, 0); return cv; };

// the editor's frames: cached per look
export function portraitCell(av, turn, fi = 0, breath = false) {
  if (!avReady('p')) return null;
  const key = avKey(av) + ':' + turn + ':' + fi + ':' + (breath ? 1 : 0);
  let c = S.cells.get(key);
  if (!c) {
    c = toCanvas(compose(av, 'p', turn, fi, breath));
    S.cells.set(key, c);
    if (S.cells.size > 160) S.cells.delete(S.cells.keys().next().value);
  }
  return c;
}
export function portraitSize() { const P = S.meta.p; return { cw: P.cw, ch: P.ch, ay: P.ay, ppm: P.ppm }; }

// the map: 4 rows (down, left, right, up) x (standing + the walking frames)
function mapSheet(av, key = avKey(av)) {
  let cv = S.sheets.get(key);
  if (cv) { S.sheets.delete(key); S.sheets.set(key, cv); return cv; }
  const M = S.meta.m;
  cv = document.createElement('canvas'); cv.width = M.cw * M.nf; cv.height = M.ch * 4;
  const g = cv.getContext('2d');
  for (let d = 0; d < 4; d++) for (let f = 0; f < M.nf; f++) g.putImageData(compose(av, 'm', d, f, false), f * M.cw, d * M.ch);
  S.sheets.set(key, cv);
  if (S.sheets.size > 48) S.sheets.delete(S.sheets.keys().next().value);
  return cv;
}
const ROW = { down: 0, left: 1, right: 2, up: 3 };
const now = () => performance.now() / 1000;
const STRIDE = 1.5; // metres per walk cycle (both legs), as the street people (life.js walkPhase)
function tracker(key, x, y, t) {
  let L = S.track.get(key);
  if (!L) { S.track.set(key, L = []); if (S.track.size > 64) S.track.delete(S.track.keys().next().value); }
  let best = null, bd = 4;
  for (const tr of L) {
    if (t - tr.t > 5 || (t - tr.t < 0.004 && (tr.x !== x || tr.y !== y))) continue; // gone, or another figure in this frame
    const d = Math.hypot(x - tr.x, y - tr.y); if (d < bd) { bd = d; best = tr; }
  }
  if (!best) { best = { x, y, t, ph: Math.random(), mv: -9 }; L.push(best); if (L.length > 8) L.shift(); }
  return best;
}
// a player on the map, feet at (x, y) in world units, exactly the street people's size and pixel density (life.js
// drawPerson: disp / ppm per pixel; the callers pass scale 0.85 for players); false while the parts are still loading (draw the old figure)
export function drawAvatar3d(ctx, x, y, look, dir, step, scale = 1) {
  if (!avReady('m')) { if (!S.camP.m && (!S.failed || S.failed < 3)) loadAvatarCam('m').catch(() => {}); return false; }
  const av = avOfLook(look); if (!av) return false;
  const M = S.meta.m, t = now();
  // walking or standing: from how the figure moves between frames, not from the callers' step counter (it hits 0 mid-walk,
  // and some callers build a fresh look object every frame): the figure is found again by its look near where it was
  const key = avKey(av), tr = tracker(key, x, y, t);
  const dist = Math.hypot(x - tr.x, y - tr.y);
  if (dist > 0.002 && dist < 6) { tr.mv = t; tr.ph += dist / STRIDE; }
  tr.x = x; tr.y = y; tr.t = t;
  const nw = M.nf - 1, walking = t - tr.mv < 0.3;
  const fi = walking ? 1 + (Math.floor(tr.ph * nw) % nw + nw) % nw : 0;
  return drawMapFrame(ctx, x, y, mapSheet(av, key), dir, fi, scale);
}
// Indoor scenes can cache the sheet and advance the walk cycle themselves.
export function indoorAvatar(look, scale) {
  if (!avReady('m')) return null;
  const av = avOfLook(look); if (!av) return null;
  const sheet = mapSheet(av), frames = S.meta.m.nf - 1;
  return (ctx, x, y, dir, step) => drawMapFrame(ctx, x, y, sheet, dir, step ? 1 + Math.floor((step - 1) * frames / 4) : 0, scale);
}
function drawMapFrame(ctx, x, y, sh, dir, fi, scale) {
  const M = S.meta.m, k = M.disp / M.ppm * scale / 0.85, w = M.cw * k, h = M.ch * k;
  ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.beginPath(); ctx.ellipse(x + 0.15, y, w * 0.24, w * 0.09, 0, 0, 7); ctx.fill();
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sh, fi * M.cw, (ROW[dir] || 0) * M.ch, M.cw, M.ch, x - w / 2, y - M.ay * k, w, h);
  ctx.imageSmoothingEnabled = sm;
  return true;
}
// a small standing figure (the bottom-left button, lists): the map frame cropped to the figure, drawn into cv
export function drawAvatarIcon(cv, look, onReady) {
  if (!avReady('m')) { if (onReady && !S.iconWait) { S.iconWait = 1; loadAvatarCam('m').then(() => onReady(), () => { S.iconWait = 0; }); } return false; }
  const av = avOfLook(look); if (!av) return false;
  const M = S.meta.m, sh = mapSheet(av);
  if (cv.width !== 48) { cv.width = 48; cv.height = 93; }
  const g = cv.getContext('2d');
  const d = sh.getContext('2d').getImageData(0, 0, M.cw, M.ch).data;
  let x0 = M.cw, x1 = 0, y0 = M.ch, y1 = 0;
  for (let y = 0; y < M.ch; y++) for (let x = 0; x < M.cw; x++) if (d[(y * M.cw + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) return false;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(cv.width / w, cv.height / h);
  g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = 'high';
  g.drawImage(sh, x0, y0, w, h, (cv.width - w * s) / 2, cv.height - h * s, w * s, h * s);
  return true;
}
