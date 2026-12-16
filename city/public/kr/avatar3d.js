// Player avatars from MakeHuman bodies and clothes rendered in Blender (tools/build_avatar_mh.py, tools/pack_avatar.py ->
// assets/avatar/): every part (the body of either sex, a hair style, a jacket, trousers, boots, a hat, a scarf) has its own
// small sheet per camera whose pixels carry a code in the alpha (fixed colour / the part's colour / skin / hair) and a depth
// in a second picture. A look is composed here with a per-pixel depth test and recoloured; the parts load as they are needed.
//   cam 'p': the editor's turntable (8 turns x standing + 3 waving frames)
//   cam 'm': the map (4 directions x standing + 8 walking), the street people's size
//   cam 'h': at home, twice the map's detail (4 directions x standing + 8 walking + sitting + lying)
// Saved looks keep the old keys (kr/avatar.js) and add look.av = { v: 2, bd, sk, hr, hc, tp, tc, ... } (indices).
import { ASSET_V } from './assetv.js';
import { pxMeta, pxDraw, pxBounds, onPx, PX_PPM } from './pxchar.js';

const BASE = 'assets/avatar/';
const S = { meta: null, metaP: null, parts: new Map(), cells: new Map(), sheets: new Map(), track: new Map(), wait: new Set(), failed: 0 };

export function avReady() { return !!S.meta; }
export function loadAvatarMeta() {
  if (!S.metaP) S.metaP = fetch(BASE + 'avatar.json?v=' + ASSET_V).then(r => { if (!r.ok) throw new Error('avatar.json'); return r.json(); })
    .then(m => { S.cats = Object.values(m.cat); S.keys = S.cats.map(cd => cd.key).concat(Object.keys(m.pal)); return S.meta = m; })
    .catch(e => { S.metaP = null; S.failed++; throw e; });
  return S.metaP;
}
export const loadAvatarCam = () => loadAvatarMeta(); // the parts themselves come when a look needs them
export const avMeta = () => S.meta;
// call back once (per call) when another part has arrived: thumbnails and figures waiting for it draw again
export function onAvatarParts(cb) { S.wait.add(cb); }
function arrived() { const w = [...S.wait]; S.wait.clear(); for (const cb of w) try { cb(); } catch (e) {} }

// one part's sheet for one camera: { col, dep, W } once loaded, 'wait' while loading, 'bad' if it failed
function part(cam, key) {
  const id = cam + '/' + key; let p = S.parts.get(id);
  if (p) return p;
  S.parts.set(id, 'wait');
  const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = BASE + src + '?v=' + ASSET_V; });
  const pix = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
  Promise.all([img(id + '.webp'), img(id + '_d.png')])
    .then(([c, d]) => { S.parts.set(id, { col: pix(c), dep: pix(d), W: c.width }); arrived(); })
    .catch(() => { S.parts.set(id, 'bad'); setTimeout(() => S.parts.delete(id), 20000); });
  return 'wait';
}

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
  const o = { v: 2 }, a = av && typeof av === 'object' ? av : {};
  const ok = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  for (const cd of S.cats) {
    o[cd.key] = ok(a[cd.key], cd.items.length) ? a[cd.key] : 0;
    if (cd.col) o[cd.col] = ok(a[cd.col], M.pal[cd.col].length) ? a[cd.col] : 0;
  }
  o.sk = ok(a.sk, M.pal.sk.length) ? a.sk : 1;
  if (ok(a.px, 64)) o.px = a.px; // the drawn outfit (kr/pxchar.js)
  if (ok(a.dr, 128)) o.dr = a.dr; // regions kept in the drawn colours: bits of PX_REG
  return o;
}
// the parts of the first 3D figures (v1) by index, and what they became
const V1 = {
  hr: ['short', 'side', 'curly', 'long', 'bob', 'pony', 'bun', 'braid', 'mohawk', 'bald'], tp: ['jacket', 'puffer', 'hoodie', 'coat', 'work', 'sweater', 'wind', 'fur'],
  bt: ['jeans', 'slacks', 'track', 'cargo', 'skirt'], sh: ['boots', 'sneak', 'valenki', 'high'], ht: ['none', 'beanie', 'cap', 'hood', 'ushanka'], sf: ['none', 'scarf'],
};
const TO2 = {
  hair: { curly: 'afro', bun: 'bob2', mohawk: 'crop' }, top: { work: 'parka', wind: 'flight', fur: 'duffle', jacket: 'leather' },
  bottom: { skirt: 'slim' }, shoes: { boots: 'winter', valenki: 'ugg', high: 'boots' }, hat: { hood: 'knit' },
};
const FEM = new Set(['long', 'bob', 'pony', 'bun', 'braid']);
function fromIds(ids, cols) { // { hair: 'long', ... } + colour indices -> a v2 av
  const f = FEM.has(ids.hair) || ids.bottom === 'skirt', sex = ids.sex || (f ? 'f' : 'm'), av = Object.assign({}, cols);
  av.bd = idxOf('body', sex);
  for (const c of ['hair', 'top', 'bottom', 'shoes', 'hat', 'scarf']) {
    let id = ids[c] || 'none'; id = (TO2[c] && TO2[c][id]) || id;
    if (c === 'bottom' && id === 'slacks' && sex === 'f') id = 'slacks2';
    if (c === 'shoes' && id === 'boots' && sex === 'f') id = 'ankle';
    av[S.meta.cat[c].key] = idxOf(c, id);
  }
  return cleanAv(av);
}
function fromV1(a) {
  const id = (k, i) => (V1[k] && V1[k][i]) || V1[k][0];
  return fromIds({ hair: id('hr', a.hr), top: id('tp', a.tp), bottom: id('bt', a.bt), shoes: id('sh', a.sh), hat: id('ht', a.ht), scarf: id('sf', a.sf) },
    { sk: a.sk, hc: a.hc, tc: a.tc, bc: a.bc, sc: a.sc, htc: a.htc, sfc: a.sfc });
}
// the closest outfit to an old-style look (players who made their character before the 3D parts)
export function avFromLegacy(l) {
  const M = S.meta; if (!M || !l) return null;
  const P = M.pal, field = k => typeof l[k] === 'string' ? l[k] : '';
  const hair = { short: 'short', long: 'long', bun: 'bob2', curly: 'afro', bald: 'bald', braid: 'braid', fringe: 'side', mohawk: 'crop' }[field('hair')] || 'short';
  const hat = { ushanka: 'ushanka', beanie: 'beanie', knit: 'knit', cap: 'cap', hood: 'knit', platok: 'knit' }[field('hat')] || 'none';
  const top = { puffer: 'puffer', sheepskin: 'duffle', parka: 'parka', coat: 'coat' }[field('coatType')] || 'puffer';
  const shoe = { boots: 'winter', valenki: 'ugg', high: 'boots', sneakers: 'sneak' }[field('boots')] || 'winter';
  const pr = field('pants') ? hexRgb(l.pants) : [0, 0, 0];
  return fromIds({ hair, hat, top, shoes: shoe, bottom: pr[2] > pr[0] + 20 ? 'jeans' : 'slacks', scarf: l.scarf && l.scarf !== 'none' ? 'scarf' : 'none' },
    { sk: near(P.sk, l.skin), hc: near(P.hc, l.hairCol), htc: near(P.htc, l.hatCol), tc: near(P.tc, l.coat), bc: near(P.bc, l.pants),
      sc: shoe === 'ugg' ? 3 : shoe === 'sneak' ? 4 : 0, sfc: near(P.sfc, l.scarf) });
}
export function avOfLook(look) {
  if (!S.meta) return null;
  const a = look && look.av && typeof look.av === 'object' && !Array.isArray(look.av) ? look.av : null;
  return a ? (a.v === 2 ? cleanAv(a) : fromV1(a)) : avFromLegacy(look || {});
}
function avKey(av) { let key = ''; for (const k of S.keys) key += ':' + av[k]; return key; }

// the layers of a look: [{ key, col }]
function layersOf(av) {
  const M = S.meta, P = M.pal, sex = M.cat.body.items[av.bd][0], hatOn = M.cat.hat.items[av.ht][0] !== 'none';
  const out = [{ key: 'body@' + sex, col: null }];
  for (const [c, cd] of Object.entries(M.cat)) {
    if (c === 'body') continue;
    const id = cd.items[av[cd.key]][0];
    if (id === 'none' || id === 'bald') continue;
    out.push({ key: c + '_' + id + (c === 'hair' && hatOn ? '~cap' : '') + '@' + sex, col: cd.col ? hexRgb(P[cd.col][av[cd.col]]) : null });
  }
  return out;
}
// are all the parts of a look in for a camera? (starts loading what is not)
function partsIn(av, cam) {
  let ok = true;
  for (const L of layersOf(av)) { if (!S.meta[cam].frames[L.key]) continue; const p = part(cam, L.key); if (typeof p === 'string') ok = false; }
  return ok;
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

// one frame of a look -> ImageData (the camera's cell), or null while a part is still loading
function compose(av, cam, turn, fi) {
  const M = S.meta[cam], cw = M.cw, ch = M.ch;
  if (!partsIn(av, cam)) return null;
  const img = new ImageData(cw, ch), o = img.data, zb = new Uint16Array(cw * ch);
  const g0 = S.meta.g0 * 255, sk = hexRgb(S.meta.pal.sk[av.sk]), hc = hexRgb(S.meta.pal.hc[av.hc]), s0 = S.meta.skin0;
  const skm = [sk[0] / s0[0], sk[1] / s0[1], sk[2] / s0[2]];
  for (const L of layersOf(av)) {
    const fr = M.frames[L.key]; if (!fr) continue;
    const f = fr[turn * M.nf + fi] || fr[turn * M.nf]; if (!f) continue;
    const P = part(cam, L.key), col = P.col, dep = P.dep, W = P.W;
    const [x, y, w, h, ox, oy] = f;
    for (let j = 0; j < h; j++) {
      const ty = oy + j; if (ty < 0 || ty >= ch) continue;
      let si = ((y + j) * W + x) * 4, ti = ty * cw + ox;
      for (let i = 0; i < w; i++, si += 4, ti++) {
        const a = col[si + 3]; if (a < 200) continue;
        const d = dep[si] * 256 + dep[si + 1]; if (d <= zb[ti]) continue; // 16-bit depth, half a millimetre a step
        zb[ti] = d;
        const k = ti * 4, r = col[si], g = col[si + 1], b = col[si + 2];
        if (a >= 255 || (a === 254 && !L.col)) { o[k] = r; o[k + 1] = g; o[k + 2] = b; }
        else if (a === 253) { o[k] = r * skm[0]; o[k + 1] = g * skm[1]; o[k + 2] = b * skm[2]; }
        else shadeInto(o, k, a === 254 ? L.col : hc, (r * 0.3 + g * 0.59 + b * 0.11) / g0);
        o[k + 3] = 255;
      }
    }
  }
  finish(o, zb, cw, ch, cam);
  return img;
}

// a dark ink where the depth jumps (an arm before the coat) and, on the small cameras, a darker rim that holds the
// figure together against any floor
function finish(o, zb, cw, ch, cam) {
  const n = cw * ch, th = cam === 'p' ? 160 : 120, ink = cam === 'p' ? 0.8 : 0.7; // a jump of 8 / 6 cm
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x, z = zb[i]; if (!z) continue;
    if ((x + 1 < cw && zb[i + 1] > z + th) || (x > 0 && zb[i - 1] > z + th) || (y + 1 < ch && zb[i + cw] > z + th) || (y > 0 && zb[i - cw] > z + th)) { const k = i * 4; o[k] *= ink; o[k + 1] *= ink; o[k + 2] *= ink; }
  }
  if (cam === 'p') return;
  const hole = i => { const x = i % cw; return x + 1 >= cw || !zb[i + 1] || x === 0 || !zb[i - 1] || i + cw >= n || !zb[i + cw] || i < cw || !zb[i - cw]; };
  const a = cam === 'h' ? 0.7 : 0.5;
  for (let i = 0; i < n; i++) if (zb[i] && hole(i)) { const k = i * 4; o[k] = o[k] * a + 10 * (1 - a); o[k + 1] = o[k + 1] * a + 10 * (1 - a); o[k + 2] = o[k + 2] * a + 22 * (1 - a); }
}

const toCanvas = (img, cv) => { cv = cv || document.createElement('canvas'); cv.width = img.width; cv.height = img.height; cv.getContext('2d').putImageData(img, 0, 0); return cv; };

// the editor's frames: cached per look; null while its parts load
export function portraitCell(av, turn, fi = 0) {
  if (!S.meta) return null;
  const key = avKey(av) + ':' + turn + ':' + fi;
  let c = S.cells.get(key);
  if (!c) {
    const img = compose(av, 'p', turn, fi); if (!img) return null;
    S.cells.set(key, c = toCanvas(img));
    if (S.cells.size > 200) S.cells.delete(S.cells.keys().next().value);
  }
  return c;
}
export function portraitSize() { const P = S.meta.p; return { cw: P.cw, ch: P.ch, ay: P.ay, ppm: P.ppm }; }

// a sheet of a look for the map ('m') or home ('h'): 4 rows (down, left, right, up) x every frame
function sheetOf(av, cam, key = avKey(av)) {
  const id = cam + key; let cv = S.sheets.get(id);
  if (cv) { S.sheets.delete(id); S.sheets.set(id, cv); return cv; }
  const M = S.meta[cam];
  if (!partsIn(av, cam)) return null;
  cv = document.createElement('canvas'); cv.width = M.cw * M.nf; cv.height = M.ch * 4;
  const g = cv.getContext('2d');
  for (let d = 0; d < 4; d++) for (let f = 0; f < M.nf; f++) { const im = compose(av, cam, d, f); if (im) g.putImageData(im, f * M.cw, d * M.ch); }
  S.sheets.set(id, cv);
  if (S.sheets.size > (cam === 'h' ? 12 : 48)) for (const k of S.sheets.keys()) if (k[0] === cam) { S.sheets.delete(k); break; }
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
// the pixel-art figure of a look: { id, col } (kr/pxchar.js), or null until both metas are in. Looks from before the
// drawn outfits get the first outfit of their sex, in their own colours
export const PX_REG = ['hair', 'top', 'bottom', 'shoes', 'hat', 'scarf', 'skin'];
export function pxOf(look) {
  const m = pxMeta(); if (!m || !S.meta || !m.looks.length) return null;
  const av = avOfLook(look); if (!av) return null;
  const L = m.looks, P = S.meta.pal;
  let i = Number.isInteger(av.px) && av.px < L.length ? av.px : -1;
  if (i < 0) { const sex = S.meta.cat.body.items[av.bd][0]; i = Math.max(0, L.findIndex(l => l.sex === sex)); }
  const col = { skin: P.sk[av.sk], hair: P.hc[av.hc], top: P.tc[av.tc], bottom: P.bc[av.bc], shoes: P.sc[av.sc], hat: P.htc[av.htc], scarf: P.sfc[av.sfc] };
  PX_REG.forEach((k, b) => { if (av.dr & (1 << b)) delete col[k]; }); // kept as drawn
  return { id: L[i].id, col };
}
export { onPx };
// a player on the map, feet at (x, y) in world units, the street people's size (life.js drawPerson: disp / ppm per pixel;
// the callers pass scale 0.85 for players); false while the parts are still loading (the caller draws the old figure)
export function drawAvatar3d(ctx, x, y, look, dir, step, scale = 1) {
  if (!S.meta) { if (!S.metaP && S.failed < 3) loadAvatarMeta().catch(() => {}); return false; }
  const av = avOfLook(look); if (!av) return false;
  const M = S.meta.m, t = now(), px = pxOf(look);
  const key = avKey(av), sh = px ? null : sheetOf(av, 'm', key); if (!px && !sh) return false;
  // walking or standing: from how the figure moves between frames, not from the callers' step counter
  const tr = tracker(key, x, y, t), dist = Math.hypot(x - tr.x, y - tr.y);
  if (dist > 0.002 && dist < 6) { tr.mv = t; tr.ph += dist / STRIDE; }
  tr.x = x; tr.y = y; tr.t = t;
  const nw = 8, walking = t - tr.mv < 0.3;
  if (px) return pxDraw(ctx, x, y, px, dir, walking ? 'walk' : 'stand', tr.ph, M.disp * scale / 0.85 / PX_PPM, true);
  const fi = walking ? 1 + (Math.floor(tr.ph * nw) % nw + nw) % nw : 0;
  const k = M.disp / M.ppm * scale / 0.85;
  return drawFrame(ctx, x, y, sh, M, ROW[dir] || 0, fi, k, true);
}
function drawFrame(ctx, x, y, sh, M, row, fi, k, shadow) {
  const w = M.cw * k, h = M.ch * k;
  if (shadow) { ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.beginPath(); ctx.ellipse(x, y, 0.62 * M.ppm * k * 0.48, 0.62 * M.ppm * k * 0.18, 0, 0, 7); ctx.fill(); }
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sh, fi * M.cw, row * M.ch, M.cw, M.ch, x - w / 2, y - M.ay * k, w, h);
  ctx.imageSmoothingEnabled = sm;
  return true;
}
// Indoor scenes (the shop): the map figure, walking on the scene's own step counter
export function indoorAvatar(look, scale) {
  if (!S.meta) { loadAvatarMeta().catch(() => {}); return null; }
  const av = avOfLook(look); if (!av) return null;
  const px = pxOf(look), M = S.meta.m;
  if (px) { const k = M.disp * scale / 0.85 / PX_PPM; return (ctx, x, y, dir, step) => pxDraw(ctx, x, y, px, dir, step ? 'walk' : 'stand', step ? (step - 1) * 0.5 : 0, k, true); }
  const sh = sheetOf(av, 'm'); if (!sh) return null;
  const k = M.disp / M.ppm * scale / 0.85;
  return (ctx, x, y, dir, step) => drawFrame(ctx, x, y, sh, M, ROW[dir] || 0, step ? 1 + Math.floor((step - 1) * 2) % 8 : 0, k, true);
}
// At home: twice the detail. pose 'stand' | 'walk' (phase 0..1) | 'sit' | 'lie' (row: 0 head away, 1 left, 2 right), or
// one of the extra frames (meta h.hx): s1..s6 and sd sitting (sd: halfway down), i1..i4 standing, l1 lying.
// (x, y): the feet (standing), the hips over the seat's floor point (sitting) or on the bed (lying), in the caller's units
// of upm per metre. false while loading.
export function drawHomeAvatar(ctx, x, y, look, dir, pose, phase, upm) {
  if (!S.meta) { loadAvatarMeta().catch(() => {}); return false; }
  const av = avOfLook(look); if (!av) return false;
  const px = pxOf(look);
  if (px) return pxDraw(ctx, x, y, Object.assign({ home: true }, px), dir, pose, phase, upm / PX_PPM, pose === 'stand' || pose === 'walk' || pose[0] === 'i'); // no backpack indoors
  const M = S.meta.h; if (!M) return false;
  const sh = sheetOf(av, 'h'); if (!sh) return false;
  const x0 = M.hx ? M.hx.indexOf(pose) : -1;
  const fi = x0 >= 0 ? 11 + x0 : pose === 'walk' ? 1 + (Math.floor(phase * 8) % 8 + 8) % 8 : pose === 'sit' ? 9 : pose === 'lie' ? 10 : 0;
  const lying = pose === 'lie' || pose === 'l1';
  const row = lying ? (dir === 'left' ? 1 : dir === 'right' ? 2 : 0) : ROW[dir] || 0;
  return drawFrame(ctx, x, y, sh, M, row, fi, upm / M.ppm, pose === 'stand' || pose === 'walk' || pose[0] === 'i');
}
export const homeAvatarReady = look => { const av = S.meta && avOfLook(look); return !!(av && S.meta.h && partsIn(av, 'h')); };
// a small standing figure (the bottom-left button, lists): the home frame cropped to the figure, drawn into cv
export function drawAvatarIcon(cv, look, onReady) {
  if (!S.meta) { if (onReady && !S.iconWait) { S.iconWait = 1; loadAvatarMeta().then(() => { S.iconWait = 0; onReady(); }, () => { S.iconWait = 0; }); } return false; }
  const av = avOfLook(look); if (!av) return false;
  const px = pxOf(look);
  if (px) {
    const b = pxBounds(px); if (!b) { if (onReady) onPx(onReady); return false; }
    if (cv.width !== 48) { cv.width = 48; cv.height = 93; }
    const [bx, by, w, h, psh] = b, s = Math.max(1, Math.floor(Math.min(cv.width / w, cv.height / h))), g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false;
    g.drawImage(psh, bx, by, w, h, Math.round((cv.width - w * s) / 2), cv.height - h * s, w * s, h * s);
    return true;
  }
  const M = S.meta.h, sh = sheetOf(av, 'h');
  if (!sh) { if (onReady) onAvatarParts(onReady); return false; }
  if (cv.width !== 48) { cv.width = 48; cv.height = 93; }
  const g = cv.getContext('2d');
  const d = sh.getContext('2d').getImageData(0, 0, M.cw, M.ch).data;
  let x0 = M.cw, x1 = 0, y0 = M.ch, y1 = 0;
  for (let y = 0; y < M.ch; y++) for (let x = 0; x < M.cw; x++) if (d[(y * M.cw + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) return false;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(cv.width / w, cv.height / h);
  g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(sh, x0, y0, w, h, (cv.width - w * s) / 2, cv.height - h * s, w * s, h * s);
  return true;
}
