// Procedural facades built from the real logic of each building series (no stretched textures):
// floor heights, bays, entrances with canopies and stairwell windows, plinth, cornice, balconies
// that stick out of the wall, and the small things every flat owner changes on their own.
import { META, rand2 } from './data.js';

export const K = 0.8;
const hsh = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 1, 2246822519) ^ Math.imul(c + 7, 3266489917); h ^= h >>> 15; return h >>> 0; };
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export function shade(hex, k) {
  const [r, g, b] = hexRgb(hex);
  const f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}
function mix(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return '#' + ((1 << 24) | A.map((v, i) => Math.round(v + (B[i] - v) * t)).reduce((s, v) => (s << 8) | v, 0)).toString(16).slice(1); }

// ------------------------------------------------------------------ series of the city's housing stock
// fh: floor height, pl: plinth, par: parapet/cornice, bay: window module, sec: section (entrance) length
export const ARCH = {
  k5p: { name: 'хрущёвка (панель)', fh: 2.8, pl: 0.9, par: 0.5, bay: 3.2, sec: 19.2, walls: ['#cfcbc1', '#d6d1c5', '#c4c3bd', '#dad2bf', '#c9c7c0'], seams: true, bal: 'k5', win: [1.45, 1.45, 0.85] },
  k5b: { name: 'хрущёвка (кирпич)', fh: 2.8, pl: 0.9, par: 0.6, bay: 3.2, sec: 19.2, walls: ['#e4dfd2', '#e0dbcc', '#a45e47', '#d2b98a', '#e6e1d6', '#b26a50'], brick: true, bal: 'k5', win: [1.45, 1.5, 0.85] },
  p9: { name: 'девятиэтажка', fh: 2.8, pl: 1.3, par: 0.7, bay: 3.2, sec: 22.4, walls: ['#d9d6cd', '#d3cfc3', '#cfd2cf', '#dcd4c2'], accent: ['#b47f69', '#8fa4b3', '#c9a56b', '#9a9f8e', null, null], seams: true, bal: 'loggia', win: [1.5, 1.45, 0.85] },
  p9b: { name: 'девятиэтажка (кирпич)', fh: 2.8, pl: 1.3, par: 0.8, bay: 3.2, sec: 22.4, walls: ['#e2ddd0', '#b8705a', '#d9c49a'], brick: true, bal: 'k5', win: [1.5, 1.45, 0.85] },
  t16: { name: 'высотка', fh: 2.8, pl: 1.4, par: 1.0, bay: 3.2, sec: 99, walls: ['#d7d4cb', '#cdd0cf', '#d9cfbd'], accent: ['#8e6f63', '#7f93a3', '#b98d5f'], seams: true, bal: 'loggia', win: [1.5, 1.45, 0.85] },
  st: { name: 'сталинка', fh: 3.4, f0: 4.0, pl: 0.7, par: 1.1, bay: 3.6, sec: 20, walls: ['#dcbf8d', '#d7a998', '#e5d9bf', '#cfb48c', '#e0c79e', '#c9ab92'], stucco: true, bal: 'stone', win: [1.3, 2.0, 0.9] },
  mod: { name: 'новострой', fh: 3.0, pl: 1.0, par: 0.9, bay: 3.4, sec: 22, walls: ['#e7e3da', '#b9b2a6', '#d8c3a5', '#9ea7ad'], accent: ['#7a5a48', '#55626e'], bal: 'glass', win: [1.6, 1.7, 0.7] },
  house: { name: 'частный дом', fh: 2.9, pl: 0.5, par: 0.25, bay: 2.8, sec: 0, walls: ['#ece6d8', '#e6d9b5', '#cfd9de', '#b9694f', '#d8cfb8', '#c7b08f', '#eae4d4', '#a8b8a0'], win: [1.2, 1.3, 0.9], house: true },
  shop: { name: 'магазин', fh: 3.6, pl: 0.3, par: 0.8, bay: 4.0, sec: 0, walls: ['#d9d5cc', '#cfd3d6', '#e2d8c3', '#b8bdb7'], shop: true, win: [3.4, 2.2, 0.4] },
  school: { name: 'школа / садик', fh: 3.3, pl: 0.8, par: 0.6, bay: 3.3, sec: 0, walls: ['#e6d8ae', '#e4ddd0', '#d9a88f', '#cfd8c3'], brick: true, win: [2.6, 1.8, 0.9] },
  hosp: { name: 'больница', fh: 3.3, pl: 0.8, par: 0.6, bay: 3.3, sec: 0, walls: ['#e8ece9', '#e4e3dc', '#efe7d6'], win: [1.6, 1.7, 0.9] },
  office: { name: 'контора', fh: 3.3, pl: 0.8, par: 0.8, bay: 3.3, sec: 0, walls: ['#d3d0c8', '#c9cfd3', '#ded6c4'], win: [2.4, 1.6, 0.9] },
  ind: { name: 'цех', fh: 6, pl: 0.6, par: 0.6, bay: 6, sec: 0, walls: ['#9c8a7c', '#a3a39c', '#8c97a1', '#9a6450', '#b0a597', '#7d858b'], ind: true },
  garage: { name: 'гаражи', fh: 2.6, pl: 0, par: 0.2, bay: 3.3, sec: 0, walls: ['#9ea3a6', '#8c9296', '#a6a59d', '#b3aca0'], garage: true },
  shed: { name: 'сарай', fh: 2.4, pl: 0, par: 0.1, bay: 3, sec: 0, walls: ['#8d7764', '#9a9a92', '#7f6a58', '#a39886'], shed: true },
};
const FRAMES = ['#eef0ee', '#eef0ee', '#eef0ee', '#f3f3ef', '#6e5440', '#d9d2c3', '#5c6a5e', '#8a6a50']; // white PVC mostly, old painted wood
const CURTAINS = ['#d9c7a3', '#c98f7b', '#a9b9c7', '#e4dccd', '#9c7f9b', '#b5c49e', '#e8cf9a', '#7d6a5a'];
const CLAD = ['#7c8b6f', '#a8573f', '#6d7f95', '#c9c2b0', '#8e8e86', '#c4b79a', '#5e6e5f', '#b9a27a'];
const DOOR = ['#5b4a3e', '#4a5560', '#3f5245', '#6b4b3a', '#585e63', '#73563f'];
const PATCH = ['#efe3bd', '#f2ead8', '#c9dae6', '#e9c9b4', '#d8e4c8', '#f1d7a0', '#e3d3c9'];

// Pick the series from what we know: levels, footprint, district (stalinkas only in the old centre), use.
export function archOf(b) {
  if (b._arch !== undefined) return b._arch;
  const k = b.kind, lv = b.lv, v = b.seed >>> 4;
  let a = null;
  if (b.series && ARCH[b.series]) a = b.series;
  else if (k === 'apt') {
    const cx = (b.bb[0] + b.bb[2]) / 2, cy = (b.bb[1] + b.bb[3]) / 2;
    const old = META.oldtown ? META.oldtown.some(([x, y, r]) => Math.hypot(cx - x, cy - y) < r) : false;
    // footprint depth: the short side of the rectangle with the same area and perimeter
    let A = 0, P = 0; const r = b.rings[0], n = r.length / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; P += Math.hypot(r[2 * j] - r[2 * i], r[2 * j + 1] - r[2 * i + 1]); }
    A = Math.abs(A) / 2; const hp = P / 2, depth = (hp - Math.sqrt(Math.max(0, hp * hp - 4 * A))) / 2;
    // OSM outlines of 1-464/1-447 include the balconies (median 12.9 m deep): only a deep AND irregular outline is a 1950s block
    const stalin = (old && (b.flags & 1)) || (b.flags & 4) || (depth >= 14 && n > 7); // in the old towns only under a pitched roof: the satellite showed the flat ones are khrushchevkas
    if (lv >= 12) a = 't16';
    else if (lv >= 9) a = v % 5 === 0 ? 'p9b' : 'p9';
    else if (lv >= 6) a = stalin ? 'st' : v % 2 ? 'p9b' : 'mod';
    else if (lv <= 2) a = A > 250 ? 'st' : 'house';   // a 2-storey apartment block is a small stalinka, not a cottage
    else if (stalin) a = 'st';
    else a = v % 2 ? 'k5b' : 'k5p';
  } else if (k === 'house' || k === 'dacha') a = 'house';
  else if (k === 'com') a = lv >= 3 ? 'office' : 'shop';
  else if (k === 'school') a = 'school';
  else if (k === 'hosp') a = 'hosp';
  else if (k === 'ind') a = 'ind';
  else if (k === 'garage') a = 'garage';
  else if (k === 'shed' || k === 'kiosk' || k === 'svc') a = 'shed';
  return (b._arch = a);
}
export function archHeight(b) {
  const a = ARCH[archOf(b)];
  if (!a || a.ind || a.garage || a.shed) return null;
  const lv = Math.max(1, b.lv);
  return a.pl + (a.f0 ? a.f0 + (lv - 1) * a.fh : lv * a.fh) + a.par;
}
export function wallColorOf(b) {
  if (b.col) return b.col;          // OSM building:colour / material, as surveyed
  const a = ARCH[archOf(b)];
  if (!a) return '#cfcac0';
  return a.walls[(b.seed >>> 7) % a.walls.length];
}

// ------------------------------------------------------------------ drawing primitives on a wall
// point on the wall at distance t, height z, pushed out of the wall by d (metres)
export function P(w, t, z, d = 0) { return [w.x1 + w.ux * t + w.nx * d, w.y1 + w.uy * t + w.ny * d - z * K]; }
export function quad(ctx, w, t0, t1, z0, z1, d = 0) {
  const a = P(w, t0, z0, d), b = P(w, t1, z0, d), c = P(w, t1, z1, d), e = P(w, t0, z1, d);
  ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(e[0], e[1]); ctx.closePath();
}
export function fq(ctx, col, w, t0, t1, z0, z1, d = 0) { ctx.fillStyle = col; ctx.beginPath(); quad(ctx, w, t0, t1, z0, z1, d); ctx.fill(); }
// a box sticking out of the wall: front face, top (snowy), and the visible side
export function box(ctx, w, t0, t1, z0, z1, d, front, side, top) {
  if (top) { ctx.fillStyle = top; ctx.beginPath(); const a = P(w, t0, z1, 0), b = P(w, t1, z1, 0), c = P(w, t1, z1, d), e = P(w, t0, z1, d); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...e); ctx.closePath(); ctx.fill(); }
  if (side) { // the side toward the viewer's right/left depending on wall direction
    const tt = w.ux >= 0 ? t1 : t0;
    ctx.fillStyle = side; ctx.beginPath(); const a = P(w, tt, z0, 0), b = P(w, tt, z0, d), c = P(w, tt, z1, d), e = P(w, tt, z1, 0); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...e); ctx.closePath(); ctx.fill();
  }
  fq(ctx, front, w, t0, t1, z0, z1, d);
}

// ------------------------------------------------------------------ the facade
// walls: [{x1,y1,x2,y2,L,nx,ny,inner}], only the ones turned to the viewer
export function drawFacade(ctx, b, walls, s, emi, litFrac, wallH) {
  const an = archOf(b), A = ARCH[an];
  if (!A) return false;
  const base = wallColorOf(b);
  const accent = A.accent ? A.accent[(b.seed >>> 11) % A.accent.length] : null;
  const lv = Math.max(1, b.lv);
  const entr = b.entr; // outward normal angle of the entrance side, or undefined
  const zf = f => A.pl + (A.f0 ? (f === 0 ? 0 : A.f0 + (f - 1) * A.fh) : f * A.fh); // floor level
  const fhOf = f => (A.f0 && f === 0 ? A.f0 : A.fh);
  const top = wallH;
  for (const w0 of walls) {
    const w = Object.assign({}, w0);
    w.ux = (w.x2 - w.x1) / w.L; w.uy = (w.y2 - w.y1) / w.L;
    const sunDot = -0.57 * w.nx + 0.82 * w.ny, light = 0.66 + 0.36 * Math.max(0, sunDot); // low winter sun from the south-west: lit faces warm, the others in cool shade
    const wc = shade(base, light * (w.inner ? 0.9 : 1));
    if (Math.abs(w.ux) * w.L < 0.6) { if (!emi) fq(ctx, wc, w, 0, w.L, 0, top); continue; } // seen edge-on: a sliver of wall, no windows to flicker
    if (!emi) {
      fq(ctx, wc, w, 0, w.L, 0, top);
      if (sunDot < 0.25) fq(ctx, 'rgba(70,92,135,.13)', w, 0, w.L, 0, top); else fq(ctx, 'rgba(255,236,205,.07)', w, 0, w.L, 0, top); // sky-blue shade / warm sun
      // plinth (darker, a little proud of the wall) and the cornice / parapet
      if (A.pl > 0.2) fq(ctx, shade(A.stucco ? base : '#8f8a82', light * (A.stucco ? 0.78 : 1)), w, 0, w.L, 0, A.pl);
      if (A.par > 0.3) fq(ctx, shade(base, light * (A.stucco ? 1.08 : 0.93)), w, 0, w.L, top - A.par, top);
      if (A.stucco && s >= 2) { // heavy stalinist cornice with its shadow
        fq(ctx, shade(base, light * 1.12), w, 0, w.L, top - A.par * 0.55, top, 0.25);
        fq(ctx, 'rgba(40,35,30,.25)', w, 0, w.L, top - A.par * 0.75, top - A.par * 0.55);
      }
      if (A.brick && s >= 8) { // mortar courses
        ctx.strokeStyle = 'rgba(0,0,0,.06)'; ctx.lineWidth = 0.04; ctx.beginPath();
        for (let z = A.pl + 0.3; z < top - A.par; z += 0.3) { const a = P(w, 0, z), c = P(w, w.L, z); ctx.moveTo(...a); ctx.lineTo(...c); }
        ctx.stroke();
      }
      if (A.seams && s >= 4) { // panel joints
        ctx.strokeStyle = 'rgba(70,70,75,.16)'; ctx.lineWidth = Math.max(0.05, 0.6 / s); ctx.beginPath();
        for (let f = 1; f < lv; f++) { const z = zf(f); const a = P(w, 0, z), c = P(w, w.L, z); ctx.moveTo(...a); ctx.lineTo(...c); }
        { const nb0 = Math.max(1, Math.floor((w.L - 0.6) / A.bay)), o0 = (w.L - nb0 * A.bay) / 2; for (let t = o0; t < w.L - 0.3; t += A.bay) { const a = P(w, t, A.pl), c = P(w, t, top - A.par); ctx.moveTo(...a); ctx.lineTo(...c); } } // joints between the window modules, never through a window
        ctx.stroke();
      }
      // weathering: grime washed down from the parapet, damp darkening and ambient occlusion at the foot of the wall
      if (s >= 2) {
        fq(ctx, 'rgba(70,66,60,.07)', w, 0, w.L, Math.max(A.pl, top - A.par - 1.6), top - A.par);
        fq(ctx, 'rgba(25,30,40,.10)', w, 0, w.L, 0, 1.4); fq(ctx, 'rgba(25,30,40,.12)', w, 0, w.L, 0, 0.45);
        if (A.seams && s >= 4 && !w.inner) { ctx.fillStyle = 'rgba(90,80,70,.06)'; for (let t = 0.4 + (b.seed % 7) * 0.3; t < w.L; t += 2.3 + ((b.seed >>> 3) & 3)) { ctx.beginPath(); quad(ctx, w, t, t + 0.25, A.pl, top - A.par); ctx.fill(); } } // rain streaks
      }
      if (accent && s >= 2) for (let f = 1; f < lv; f++) fq(ctx, shade(accent, light), w, 0, w.L, zf(f) - 0.25, zf(f) + 0.35); // coloured tile bands between window rows
    }
    if (w.L < 2) continue;
    // a wall seen almost edge-on: the windows and balconies would squeeze into stripes that read as glass; show only
    // the floor lines and a darker corner, as the eye does
    if (w.ny < 0.3 && !A.ind && !A.garage && !A.shed && !A.shop) {
      if (!emi && s >= 2) { ctx.strokeStyle = 'rgba(60,60,66,.18)'; ctx.lineWidth = Math.max(0.05, 0.6 / s); ctx.beginPath(); for (let f = 1; f < lv; f++) { const z = zf(f); ctx.moveTo(...P(w, 0, z)); ctx.lineTo(...P(w, w.L, z)); } ctx.stroke(); fq(ctx, 'rgba(30,35,45,.10)', w, 0, Math.min(w.L, 1.2), 0, top); }
      if (emi && litFrac > 0) for (let f = 0; f < lv; f++) for (let t = A.bay / 2; t < w.L; t += A.bay) if (((b.seed >>> ((f * 7 + Math.round(t)) % 23)) & 7) < litFrac * 8) fq(ctx, '#ffd9a0', w, t - 0.3, t + 0.3, zf(f) + 1.0, zf(f) + 2.2);
      continue;
    }
    if (A.ind) { industrialWall(ctx, b, w, top, s, emi, litFrac, light); continue; }
    if (A.garage) { if (!emi) garageWall(ctx, b, w, s, light); continue; }
    if (A.shed) { if (!emi && w.L > 2.5) fq(ctx, shade('#5e4a3c', light), w, w.L / 2 - 0.5, w.L / 2 + 0.5, 0, 2); continue; }

    // gable ends of a slab block: the 9- and 16-storey ones are blind, a khrushchyovka has one column of windows, no balconies
    if (A.sec && an !== 'st' && w.L < 16) {
      if (b._long === undefined) { let m = 0; const r = b.rings[0]; for (let k = 0; k < r.length; k += 2) m = Math.max(m, Math.hypot(r[(k + 2) % r.length] - r[k], r[(k + 3) % r.length] - r[k + 1])); b._long = m; }
      if (w.L < b._long * 0.6) {
        if (an === 'k5p' || an === 'k5b') {
          const Ae = Object.assign({}, A, { bal: null });
          for (let f = 0; f < lv; f++) { const t = w.L / 2 + ((b.seed & 1) ? 0.8 : -0.8), h = hsh(b.seed, 555 + Math.round(w.x1 * 3), f); flatWindow(ctx, b, w, t, zf(f), fhOf(f), f, 0, Ae, s, emi, litFrac, light, h, base); }
        } else if (!emi && s >= 2) { // blind panel gable: the joints, and the tile mosaic some of them carry
          ctx.strokeStyle = 'rgba(70,70,75,.2)'; ctx.lineWidth = Math.max(0.05, 0.6 / s); ctx.beginPath();
          for (let t = w.L / 3; t < w.L - 0.5; t += w.L / 3) { ctx.moveTo(...P(w, t, A.pl)); ctx.lineTo(...P(w, t, top - A.par)); }
          for (let f = 1; f < lv; f++) { ctx.moveTo(...P(w, 0, zf(f))); ctx.lineTo(...P(w, w.L, zf(f))); }
          ctx.stroke();
          if (accent && (b.seed & 3) === 0) fq(ctx, shade(accent, light), w, w.L * 0.2, w.L * 0.8, zf(Math.max(1, lv - 4)), zf(lv - 1)); // a coloured mosaic panel up top
        }
        continue;
      }
    }
    const arcs = archesOn(b, w), archH = arcs.length ? archHeightOf(A, lv) : 0;
    const underArch = (t, z0) => z0 < archH && arcs.some(a => Math.abs(t - a.t) < a.w / 2 + A.bay * 0.45);
    const { nb, off, idx, refs } = entrances(b, w);
    const doors = new Set(idx);
    const ony = w.ony ?? w.ny; // the card turns every wall to the viewer: decide by the wall's real direction
    if (!A.sec && (A.house || A.shop || A.school || A.hosp || A.office) && !w.inner && w.L > 5 && (ony > 0.5 || (w.L > 12 && ony > -0.3))) doors.add(Math.floor(nb / 2));
    const shopsHere = b.signs && b.signs.length && !w.inner && ony > 0.4 && w.L > 10; // real shops only
    // the street side of a five- or nine-storey block (no entrances on it): some ground-floor flats are shops now
    const convHere = !shopsHere && !idx.length && s >= 2 && !w.inner && w.L > 14 && (an === 'k5p' || an === 'k5b' || an === 'p9' || an === 'p9b');
    for (let f = 0; f < lv; f++) {
      const z0 = zf(f), fh = fhOf(f);
      for (let i = 0; i < nb; i++) {
        const t = off + (i + 0.5) * A.bay;
        const h = hsh(b.seed, i + (w.inner ? 977 : 0) + Math.round((w.hx ?? w.x1) * 3), f); // keyed on the real wall: the card shows the same windows as the map
        if (underArch(t, z0)) continue; // the passage takes this bay
        if (doors.has(i)) {
          if (f === 0) { entrance(ctx, b, w, t, A, s, emi, light, h, refs[i]); continue; }
          stairWindow(ctx, w, t, z0 - fh * 0.5, A, s, emi, litFrac, h); continue;
        }
        if (f === 0 && (A.shop || (shopsHere && an !== 'k5p' && an !== 'k5b' ? true : shopsHere && (h % 3 === 0)))) { shopfront(ctx, w, t, z0, fh, A, s, emi, h); continue; }
        if (f === 0 && convHere && i > 0 && i < nb - 1 && !doors.has(i - 1) && !doors.has(i + 1) && !(A.bal === 'k5' ? (i % 6 === 1 || i % 6 === 4) : A.bal === 'loggia' ? (i % 7 === 1 || i % 7 === 5) : false) && hsh(b.seed, i, 91) % 5 === 0) { convertedShop(ctx, w, t, z0, fh, A, s, emi, light, h, hsh(b.seed, i, 17)); continue; }
        flatWindow(ctx, b, w, t, z0, fh, f, i, A, s, emi, litFrac, light, h, base);
      }
    }
    for (const a of arcs) archway(ctx, w, a, archH, A, s, emi, light, base);
    if (A.shop && !(b.signs && b.signs.length) && !w.inner && w.L > 5 && s >= 2) { // a generic board over a shop nobody mapped by name
      const c = Math.min(fhOf(0) - 0.5, 2.6) + A.pl + 0.35; signboard(ctx, w, w.L / 2, c, Math.min(w.L * 0.6, 7), hsh(b.seed, 3, Math.round(w.L)), emi);
    }
    if (!emi && s >= 4 && !A.house) { // drainpipes at the ends of the wall
      for (const t of [0.35, w.L - 0.35]) fq(ctx, shade('#8d9399', light), w, t - 0.08, t + 0.08, 0, top - 0.2, 0.12);
    }
  }
  return true;
}

// ------------------------------------------------------------------ arches: real passages through the block
// (driveways and paths of the map that run through the building; OSM tunnel=building_passage)
function archesOn(b, w) {
  if (!b.arches || w.L < 4) return [];
  const out = [];
  for (const a of b.arches) {
    const dx = a.x - w.x1, dy = a.y - w.y1, t = dx * w.ux + dy * w.uy, d = Math.abs(dx * w.nx + dy * w.ny);
    if (d < 1.2 && t > -1.5 && t < w.L + 1.5 && w.L > a.w + 1) out.push({ t: Math.max(a.w / 2 + 0.3, Math.min(w.L - a.w / 2 - 0.3, t)), w: a.w });
  }
  return out;
}
function archHeightOf(A, lv) {
  if (A.f0) return A.pl + A.f0 + (lv > 4 ? A.fh : 0);          // stalinka: tall, often two storeys
  return A.pl + A.fh - 0.15;                                     // panel and brick blocks: one storey
}
function archway(ctx, w, a, ah, A, s, emi, light, base) {
  const t0 = a.t - a.w / 2, t1 = a.t + a.w / 2, round = !!(A.stucco || A.brick);
  const r = round ? a.w / 2 : 0, zs = ah - r; // springing line of the vault
  const shape = (d, inset = 0) => {
    ctx.beginPath();
    const p0 = P(w, t0 + inset, 0, d); ctx.moveTo(p0[0], p0[1]);
    const p1 = P(w, t0 + inset, zs - inset * 0.5, d); ctx.lineTo(p1[0], p1[1]);
    if (round) for (let k = 1; k <= 10; k++) { const an = Math.PI - Math.PI * k / 10, q = P(w, a.t + Math.cos(an) * (r - inset), zs + Math.sin(an) * (r - inset), d); ctx.lineTo(q[0], q[1]); }
    else { const q = P(w, t1 - inset, ah - inset, d), q0 = P(w, t0 + inset, ah - inset, d); ctx.lineTo(q0[0], q0[1]); ctx.lineTo(q[0], q[1]); }
    const p2 = P(w, t1 - inset, 0, d); ctx.lineTo(p2[0], p2[1]); ctx.closePath();
  };
  if (emi) { // a bare bulb in the vault, its light on the trodden snow
    const [x, y] = P(w, a.t, ah - 0.4, 0.2);
    ctx.fillStyle = 'rgba(255,214,140,.9)'; ctx.fillRect(x - 0.12, y - 0.12, 0.24, 0.24);
    fq(ctx, 'rgba(255,200,120,.25)', w, t0 + 0.2, t1 - 0.2, 0, 0.6, 0.3);
    return;
  }
  // the frame: rusticated stone round the stalinka arch, a concrete lintel on panel blocks
  if (round) { ctx.fillStyle = shade(base, light * 1.12); shape(0.02, -0.35); ctx.fill(); }
  else fq(ctx, shade('#a9a59d', light), w, t0 - 0.3, t1 + 0.3, ah - 0.05, ah + 0.4, 0.03);
  // the passage as real geometry: it runs D metres into the block. Looking down from the south one sees the floor going
  // in, both side walls (one lit, one in shadow) and the darkness under the vault; the far end is hidden by the
  // vault itself at this camera angle, exactly as in a photo taken from a window opposite.
  const D = 13;
  ctx.save(); shape(0.01); ctx.clip();
  ctx.fillStyle = '#1b1f25'; shape(0.01); ctx.fill();
  const Q = pts => { ctx.beginPath(); ctx.moveTo(...P(w, ...pts[0])); for (let k = 1; k < pts.length; k++) ctx.lineTo(...P(w, ...pts[k])); ctx.closePath(); };
  // floor: trodden snow at the mouth turning into wet asphalt inside, a darker strip of wheel ruts
  for (let k = 0; k < 6; k++) { const d0 = -k * D / 6, d1 = -(k + 1) * D / 6; Q([[t0, 0, d0], [t1, 0, d0], [t1, 0, d1], [t0, 0, d1]]); ctx.fillStyle = shade(k === 0 ? '#aab4bd' : '#59616a', Math.max(0.3, 1 - k * 0.2)); ctx.fill(); }
  if (s >= 4) { ctx.fillStyle = 'rgba(30,34,40,.35)'; for (const o of [-0.75, 0.75]) { Q([[a.t + o - 0.2, 0.01, 0], [a.t + o + 0.2, 0.01, 0], [a.t + o + 0.2, 0.01, -D], [a.t + o - 0.2, 0.01, -D]]); ctx.fill(); } }
  // side walls with a plinth, fading into the dark; the lit one is the one the low south-west sun reaches
  for (const [tt, lit] of [[t0, w.nx < 0], [t1, w.nx >= 0]]) {
    for (let k = 0; k < 6; k++) { const d0 = -k * D / 6, d1 = -(k + 1) * D / 6; Q([[tt, 0, d0], [tt, ah, d0], [tt, ah, d1], [tt, 0, d1]]); ctx.fillStyle = shade(lit ? '#7d7a74' : '#4f4d4a', Math.max(0.2, 1 - k * 0.22) * light); ctx.fill(); }
    Q([[tt, 0, 0], [tt, 0.5, 0], [tt, 0.5, -D], [tt, 0, -D]]); ctx.fillStyle = 'rgba(30,30,32,.35)'; ctx.fill();
    if (s >= 4) { Q([[tt, 1.6, -1.5], [tt, 1.9, -1.5], [tt, 1.9, -2.3], [tt, 1.6, -2.3]]); ctx.fillStyle = '#e0e4e6'; ctx.fill(); } // a notice board / mailbox
  }
  { // the vault swallows the light: darker toward the top of the opening
    const [gx0, gy0] = P(w, a.t, 0, 0), [gx1, gy1] = P(w, a.t, ah, 0), g = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    g.addColorStop(0, 'rgba(12,14,18,0)'); g.addColorStop(0.45, 'rgba(12,14,18,.25)'); g.addColorStop(1, 'rgba(12,14,18,.7)'); ctx.fillStyle = g; shape(0.01); ctx.fill();
  }
  // the reveal: the cut through the wall's own thickness, lighter than the tunnel
  ctx.lineWidth = 0.3; ctx.strokeStyle = shade(base, light * 0.8); shape(0.01); ctx.stroke();
  ctx.restore();
  if (s >= 4) { const [x, y] = P(w, a.t, ah - 0.35, -1.5); ctx.fillStyle = '#4b4f55'; ctx.fillRect(x - 0.18, y - 0.1, 0.36, 0.14); } // the lamp in the vault
}

// how many entrances (sections) along a wall of length L: panel sections are 6 or 7 modules of 3.2 m (19.2 / 22.4 m);
// a 16-storey tower has one
export function sectionsOf(A, L) {
  if (!A.sec) return 0;
  if (A.sec >= 99) return 1;
  if (A.bay === 3.2 && (A.sec === 19.2 || A.sec === 22.4)) {
    let best = 1, err = 1e9;
    for (const S of [19.2, 22.4]) { const n = Math.max(1, Math.round(L / S)), e = Math.abs(L - n * S); if (e < err) { err = e; best = n; } }
    return best;
  }
  return Math.max(1, Math.round(L / A.sec));
}
// entrances of a block: on the courtyard side (b.entr from the map build), one per section
export function entrances(b, w) {
  const A = ARCH[archOf(b)] || ARCH.k5p;
  const nb = Math.max(1, Math.floor((w.L - 0.6) / A.bay)), off = (w.L - nb * A.bay) / 2, idx = [], refs = {};
  if (b.ents && b.ents.length) { // real staircases from the map: the door goes in the bay where the entrance node lies
    if (w.inner || w.L < 3) return { nb, off, idx, ts: [], bay: A.bay, refs };
    const ux = (w.x2 - w.x1) / w.L, uy = (w.y2 - w.y1) / w.L;
    for (const e of b.ents) {
      const dx = e.x - w.x1, dy = e.y - w.y1, t = dx * ux + dy * uy, d = Math.abs(dx * uy - dy * ux);
      if (d > 1.0 || t < -0.5 || t > w.L + 0.5) continue;
      const k = Math.max(0, Math.min(nb - 1, Math.floor((t - off) / A.bay)));
      if (!idx.includes(k)) { idx.push(k); if (e.ref > 0) refs[k] = e.ref; }
    }
    if (!b.ents.some(e => e.ref > 0)) idx.slice().sort((a, c) => c - a).forEach((k, n) => { refs[k] = n + 1; }); // unnumbered on the map: count from the left
    return { nb, off, idx, ts: idx.map(i => off + (i + 0.5) * A.bay), bay: A.bay, refs };
  }
  if (A.sec && !w.inner && w.L > 9) {
    const wny = w.ony ?? w.ny, wnx = w.onx ?? w.nx;
    const side = b.entr === undefined || b.entr < 0 ? wny > 0.35 : Math.cos(Math.atan2(wny, wnx) - b.entr) > 0.6;
    if (side) {
      const arcs = archesOn(b, w), n = sectionsOf(A, w.L);
      for (let d = 0; d < n; d++) {
        let k = Math.min(nb - 1, Math.floor(((d + 0.5) / n) * nb));
        const hit = k2 => arcs.some(a => Math.abs(off + (k2 + 0.5) * A.bay - a.t) < a.w / 2 + A.bay * 0.6);
        if (hit(k)) k = !hit(k - 1) && k > 0 ? k - 1 : !hit(k + 1) && k < nb - 1 ? k + 1 : -1; // the door moves beside the arch
        if (k >= 0 && !idx.includes(k)) idx.push(k);
      }
    }
  }
  // numbered left to right along the entrance side, as the staircases are
  // walls facing the street run right to left (t from x1), staircases are numbered from the left as you face them
  idx.slice().sort((a, b) => b - a).forEach((k, n) => { refs[k] = n + 1; });
  return { nb, off, idx, ts: idx.map(i => off + (i + 0.5) * A.bay), bay: A.bay, refs };
}

function flatWindow(ctx, b, w, t, z0, fh, f, i, A, s, emi, litFrac, light, h, base) {
  const [ww, wh, sill] = A.win;
  const zz0 = z0 + sill, zz1 = Math.min(z0 + fh - 0.2, zz0 + wh);
  const on = rand2(b.seed + i * 7919 + Math.round((w.hx ?? w.x1) * 3), f * 104729 + 13) < litFrac;
  const frame = FRAMES[h % FRAMES.length], cur = CURTAINS[(h >>> 5) % CURTAINS.length];
  // balcony / loggia for this flat?
  const balK = A.bal === 'k5' ? f > 0 && (i % 6 === 1 || i % 6 === 4) && !w.inner && w.ny > 0.2 : // per section, mirrored: the same two balcony columns in every 6-module section
    A.bal === 'loggia' ? f > 0 && (i % 7 === 1 || i % 7 === 5) :
    A.bal === 'stone' ? f > 0 && f < 3 && i % 3 === 1 :
    A.bal === 'glass' ? f > 0 && i % 2 === 0 : false;
  if (emi) {
    if (!on) return;
    const glow = ['#ffd98e', '#ffe7b0', '#ffc977', '#f7e2c0', '#bfe0ff'][h % 5];
    fq(ctx, glow, w, t - ww / 2, t + ww / 2, zz0, zz1);
    if (s >= 4) fq(ctx, mix(cur, '#ffd98e', 0.5), w, t - ww / 2, t - ww / 2 + 0.35, zz0, zz1); // curtain
    if (h % 9 === 0 && f > 0 && s >= 4) { // a New Year garland
      const cols = ['#ff4d4d', '#ffd84a', '#4dd2ff', '#7dff7a'];
      for (let k = 0; k < 6; k++) fq(ctx, cols[(k + h) % 4], w, t - A.bay * 0.45 + k * A.bay * 0.16, t - A.bay * 0.45 + k * A.bay * 0.16 + 0.16, zz1 + 0.05 - (k % 2) * 0.12, zz1 + 0.2 - (k % 2) * 0.12);
    }
    return;
  }
  // insulated flat: owners foam-insulate and paint their own piece of the wall
  if (s >= 2 && f > 0 && (A.seams || A.brick) && h % 11 === 0) fq(ctx, shade(PATCH[(h >>> 4) % PATCH.length], light), w, t - A.bay / 2 + 0.05, t + A.bay / 2 - 0.05, z0 + 0.05, z0 + fh - 0.05);
  // window: reveal, frame, glass with sky reflection, curtains, snow on the sill
  if (A.stucco && s >= 2) fq(ctx, shade(base, light * 1.1), w, t - ww / 2 - 0.15, t + ww / 2 + 0.15, zz0 - 0.15, zz1 + 0.35); // trim
  fq(ctx, shade(frame, light), w, t - ww / 2, t + ww / 2, zz0, zz1);
  const fw = s >= 8 ? 0.08 : 0.12;
  fq(ctx, '#33414f', w, t - ww / 2 + fw, t + ww / 2 - fw, zz0 + fw, zz1 - fw);
  if (s >= 4) { // the reveal: the glass sits 12 cm deep; the lintel and the jamb on the sun side throw shadow into it
    const g0 = t - ww / 2 + fw, g1 = t + ww / 2 - fw, west = w.ux > 0 ? g0 : g1, sw = w.ux > 0 ? 1 : -1;
    fq(ctx, 'rgba(18,24,38,.42)', w, g0, g1, zz1 - fw - 0.2, zz1 - fw);
    fq(ctx, 'rgba(18,24,38,.32)', w, Math.min(west, west + sw * 0.13), Math.max(west, west + sw * 0.13), zz0 + fw, zz1 - fw);
    fq(ctx, shade(base, Math.min(1.25, light * 1.15)), w, t - ww / 2 - 0.06, t + ww / 2 + 0.06, zz0 - 0.16, zz0 - 0.02, 0.05); // the sill catches the light
  }
  if (s >= 4) {
    fq(ctx, '#5f7b93', w, t - ww / 2 + fw, t - ww / 2 + fw + ww * 0.28, zz1 - fw - wh * 0.45, zz1 - fw); // sky in the glass
    if (h % 3) fq(ctx, shade(cur, 0.8), w, t + ww / 2 - fw - ww * 0.22, t + ww / 2 - fw, zz0 + fw, zz1 - fw); // curtain
    fq(ctx, shade(frame, light), w, t - 0.04, t + 0.04, zz0, zz1); // mullion
  }
  fq(ctx, '#f4f7fa', w, t - ww / 2 - 0.1, t + ww / 2 + 0.1, zz0 - 0.1, zz0 + 0.03, 0.06); // snow on the sill
  // things people hang on the wall
  if (s >= 4 && f > 0) {
    if (h % 7 === 3) { box(ctx, w, t + ww / 2 + 0.15, t + ww / 2 + 0.95, zz0 + 0.2, zz0 + 0.75, 0.3, '#e6e9eb', '#c9ced2', '#f4f7fa'); } // air conditioner
    if (h % 13 === 5) { const [x, y] = P(w, t - ww / 2 - 0.45, zz1 - 0.3, 0.2); ctx.fillStyle = '#d9dde0'; ctx.beginPath(); ctx.ellipse(x, y, 0.36, 0.42, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#a3abb1'; ctx.beginPath(); ctx.ellipse(x + 0.05, y, 0.17, 0.21, 0, 0, 7); ctx.fill(); }
  }
  if (!balK) return;
  const dish = (tt, zz, dd) => { const [x, y] = P(w, tt, zz, dd); ctx.fillStyle = '#5a5f64'; ctx.fillRect(x - 0.02, y, 0.04, 0.35); ctx.fillStyle = '#e4e7ea'; ctx.beginPath(); ctx.ellipse(x, y, 0.3, 0.36, -0.35, 0, 7); ctx.fill(); ctx.fillStyle = '#b7bec4'; ctx.beginPath(); ctx.ellipse(x + 0.04, y + 0.02, 0.17, 0.22, -0.35, 0, 7); ctx.fill(); ctx.fillStyle = '#f7f9fb'; ctx.beginPath(); ctx.ellipse(x - 0.05, y - 0.26, 0.2, 0.07, -0.35, 0, 7); ctx.fill(); ctx.fillStyle = '#3a3f45'; ctx.fillRect(x + 0.2, y + 0.12, 0.08, 0.06); }; // dish, LNB, snow on its rim
  // the balcony of this flat
  const bt0 = t - A.bay * 0.47, bt1 = t + A.bay * 0.47, bz0 = z0 - 0.05, bz1 = z0 + 1.15;
  const kind = A.bal === 'glass' ? 2 : A.bal === 'stone' ? 5 : (h >>> 9) % 10 < 4 ? 2 : (h >>> 9) % 10 < 6 ? 3 : (h >>> 9) % 10 < 8 ? 1 : (h >>> 9) % 10 < 9 ? 0 : 4;
  const depth = A.bal === 'loggia' ? 0.15 : 1.0;
  if (A.bal === 'loggia') fq(ctx, '#3b3f44', w, bt0, bt1, z0, z0 + fh - 0.3); // the recess
  if (kind === 2 || kind === 4) { // glazed: white PVC or old wooden frames, all the way up
    const fr = kind === 2 ? '#eef0ee' : ['#7a5a43', '#d9d4c7', '#a9b7a2'][h % 3];
    box(ctx, w, bt0, bt1, bz0, z0 + fh - 0.35, depth, shade(fr, light), shade(fr, light * 0.8), '#f4f7fa');
    fq(ctx, '#3d4d5d', w, bt0 + 0.12, bt1 - 0.12, bz1 + 0.05, z0 + fh - 0.5, depth);
    if (s >= 4) { for (let k = 1; k < 4; k++) fq(ctx, shade(fr, light), w, bt0 + (bt1 - bt0) * k / 4 - 0.04, bt0 + (bt1 - bt0) * k / 4 + 0.04, bz1, z0 + fh - 0.45, depth); fq(ctx, shade(fr, light * 0.95), w, bt0, bt1, bz0, bz1, depth); if (h % 4 === 0) fq(ctx, shade(CURTAINS[h % 8], 0.85), w, bt0 + 0.15, bt0 + 0.6, bz1 + 0.1, z0 + fh - 0.55, depth); }
  } else if (kind === 3) { // clad in profiled sheet of whatever colour, small glazing above
    const cl = CLAD[(h >>> 13) % CLAD.length];
    box(ctx, w, bt0, bt1, bz0, z0 + fh - 0.35, depth, shade(cl, light), shade(cl, light * 0.78), '#f4f7fa');
    fq(ctx, '#3d4d5d', w, bt0 + 0.12, bt1 - 0.12, bz1 + 0.35, z0 + fh - 0.5, depth);
    if (s >= 8) { ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let k = bt0 + 0.12; k < bt1; k += 0.18) { ctx.beginPath(); quad(ctx, w, k, k + 0.06, bz0, bz1 + 0.3, depth); ctx.fill(); } }
  } else if (kind === 5) { // stalinka stone balcony with balusters
    box(ctx, w, bt0, bt1, bz0 - 0.25, bz0 + 0.1, 0.9, shade(base, light * 1.05), shade(base, light * 0.85), '#f4f7fa');
    for (let k = bt0 + 0.15; k < bt1 - 0.1; k += 0.32) fq(ctx, shade(base, light * 1.12), w, k, k + 0.16, bz0 + 0.1, bz1 - 0.1, 0.9);
    fq(ctx, shade(base, light * 1.05), w, bt0, bt1, bz1 - 0.15, bz1, 0.9); fq(ctx, '#f4f7fa', w, bt0, bt1, bz1, bz1 + 0.1, 0.9);
  } else { // open: concrete slab with a ribbed panel or a metal railing, snow on the rail
    box(ctx, w, bt0, bt1, bz0 - 0.15, bz0 + 0.05, depth, shade('#b9b6ae', light), shade('#9d9a92', light), '#f4f7fa');
    if (kind === 1) { fq(ctx, shade(A.walls[0], light * 0.95), w, bt0, bt1, bz0 + 0.05, bz1, depth); if (s >= 4) { ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let k = bt0 + 0.2; k < bt1; k += 0.4) { ctx.beginPath(); quad(ctx, w, k, k + 0.08, bz0 + 0.05, bz1, depth); ctx.fill(); } } }
    else { ctx.fillStyle = shade('#3d4247', light); for (let k = bt0; k <= bt1; k += s >= 8 ? 0.16 : 0.3) { ctx.beginPath(); quad(ctx, w, k, k + 0.05, bz0 + 0.05, bz1, depth); ctx.fill(); } fq(ctx, '#3d4247', w, bt0, bt1, bz1 - 0.06, bz1, depth); if (h % 3 === 0 && s >= 4) fq(ctx, CURTAINS[(h >>> 3) % 8], w, bt0 + 0.3, bt0 + 1.2, bz1 - 0.7, bz1 - 0.1, depth - 0.1); }
    fq(ctx, '#f4f7fa', w, bt0, bt1, bz1, bz1 + 0.09, depth);
    if (s >= 4 && (h >>> 6) % 5 === 2) dish(bt1 - 0.45, bz1 + 0.35, depth + 0.05); // a satellite dish clamped to the rail
  }
  if (s >= 4 && kind !== 5 && kind !== 0 && kind !== 1 && (h >>> 6) % 7 === 3) dish(bt0 - 0.2, z0 + fh - 0.9, depth * 0.6); // or bolted beside the glazing
}

function stairWindow(ctx, w, t, zc, A, s, emi, litFrac, h) {
  // stairwell landings sit half a floor off the flats: small windows (often glass block) above the door
  const z0 = zc + 0.7, z1 = zc + 1.8;
  if (emi) { if (h % 4 === 0 && !w._top) fq(ctx, 'rgba(216,201,142,.8)', w, t - 0.6, t + 0.6, z0, z1); return; } // cold light in the stairwell
  fq(ctx, '#e6eaec', w, t - 0.65, t + 0.65, z0, z1);
  fq(ctx, h % 4 === 0 ? '#9fb5c0' : '#4a5866', w, t - 0.55, t + 0.55, z0 + 0.1, z1 - 0.1);
  if (s >= 8 && h % 4 === 0) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 0.04; ctx.beginPath(); for (let k = -0.5; k < 0.55; k += 0.2) { const a = P(w, t + k, z0 + 0.1), c = P(w, t + k, z1 - 0.1); ctx.moveTo(...a); ctx.lineTo(...c); } ctx.stroke(); }
  fq(ctx, '#f4f7fa', w, t - 0.7, t + 0.7, z0 - 0.08, z0 + 0.02, 0.05);
}

function entrance(ctx, b, w, t, A, s, emi, light, h, ref) {
  if (emi) { fq(ctx, 'rgba(255,214,140,.95)', w, t - 0.25, t + 0.25, 2.45, 2.6, 1.4); return; } // the lamp under the canopy
  const dc = DOOR[h % DOOR.length];
  if (A.house) { fq(ctx, shade(dc, light), w, t - 0.5, t + 0.5, A.pl, A.pl + 2.1); box(ctx, w, t - 0.9, t + 0.9, 0, A.pl, 1.2, shade('#a8a39a', light), shade('#8f8a82', light), '#eef3f7'); return; }
  // steps, the steel door with an intercom, the concrete canopy with a pillow of snow on it
  box(ctx, w, t - 1.0, t + 1.0, 0, Math.max(0.3, A.pl - 0.3), 1.1, shade('#a9a69f', light), shade('#8f8c85', light), '#dfe5ea');
  fq(ctx, shade('#6d6a64', light), w, t - 0.8, t + 0.8, 0, 2.5);
  fq(ctx, shade(dc, light), w, t - 0.62, t + 0.62, Math.max(0.3, A.pl - 0.3), 2.35);
  if (s >= 4) { fq(ctx, '#2b2f33', w, t + 0.38, t + 0.5, 1.3, 1.55); fq(ctx, shade(dc, light * 1.2), w, t - 0.62, t - 0.56, 0.4, 2.3); }
  if (s >= 4) { // the intercom panel on the jamb: steel plate, speaker grille, keypad; notices glued beside the door
    fq(ctx, shade('#a3aab1', light), w, t + 1.12, t + 1.36, 1.15, 1.62, 0.02);
    fq(ctx, '#3a3f45', w, t + 1.16, t + 1.32, 1.47, 1.57, 0.03);
    if (s >= 8) { ctx.fillStyle = '#2b2f33'; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const [x, y] = P(w, t + 1.18 + c * 0.065, 1.38 - r * 0.07, 0.03); ctx.fillRect(x - 0.02, y - 0.02, 0.04, 0.04); } }
    if (h % 3) { fq(ctx, '#f2f0e8', w, t - 1.42, t - 1.14, 1.25, 1.6, 0.01); if (h % 2) fq(ctx, '#e9d98f', w, t - 1.38, t - 1.16, 0.95, 1.18, 0.01); }
  }
  box(ctx, w, t - 1.05, t + 1.05, 2.58, 2.7, 1.1, shade('#8f8c86', light), shade('#7c7974', light), '#dde4ea'); // thin slab
  if (s >= 4) fq(ctx, 'rgba(60,55,50,.35)', w, t - 1.0, t + 1.0, 2.35, 2.58, 0.02); // its shadow on the wall
  if (s >= 3) { // the pillow of snow on the canopy, rounded over the front edge, icicles off the drip line
    box(ctx, w, t - 0.97, t + 0.97, 2.7, 2.86, 1.0, '#e9eef3', '#d5dde5', '#f8fafc');
    fq(ctx, '#ffffff', w, t - 0.75, t + 0.75, 2.86, 2.94, 0.85);
    if (s >= 6) { ctx.fillStyle = 'rgba(225,238,248,.9)'; for (let k = -0.9; k < 0.95; k += 0.23) { if (((h >>> 3) + Math.round(k * 10)) % 3 === 0) continue; const [x, y] = P(w, t + k, 2.58, 1.1), L = 0.12 + ((h >>> (Math.round(k * 10) & 15)) & 3) * 0.06; ctx.beginPath(); ctx.moveTo(x - 0.04, y); ctx.lineTo(x + 0.04, y); ctx.lineTo(x, y + L); ctx.fill(); } }
    { const [x, y] = P(w, t, 2.5, 0.35); ctx.fillStyle = '#d8dde2'; ctx.fillRect(x - 0.15, y - 0.04, 0.3, 0.1); } // the lamp under it
  }
  if (s >= 4 && A.sec) bench(ctx, w, t + (h & 1 ? -2.2 : 1.9), light, h);
  if (ref && s >= 3 && !A.house) { // the staircase plate over the door: white digits on blue, as painted in Kryvyi Rih
    fq(ctx, '#2c5aa0', w, t - 0.32, t + 0.32, 2.05, 2.45, 0.03);
    if (s >= 6) {
      const [x0, y0] = P(w, t - 0.32, 2.45, 0.04), [x1, y1] = P(w, t + 0.32, 2.05, 0.04);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hh = Math.abs(y1 - y0);
      if (hh * s > 5) { ctx.fillStyle = '#f4f7fa'; ctx.font = `bold ${Math.max(1, hh * 0.9).toFixed(2)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(ref), cx, cy + hh * 0.05); }
    }
  }
}

// the bench by the entrance: two concrete legs, wooden slats painted green or brown, snow brushed off one end
function bench(ctx, w, t, light, h) {
  const d0 = 0.75, d1 = 1.15, col = ['#3f7a4a', '#7a4f33', '#3d5f8a', '#6c7a3a'][h % 4];
  for (const k of [-0.6, 0.6]) fq(ctx, shade('#8f8c85', light), w, t + k - 0.08, t + k + 0.08, 0, 0.42, d1 - 0.05); // concrete legs
  // seat: top and front edge at depth d0..d1
  ctx.fillStyle = shade(col, light * 1.05); ctx.beginPath(); { const a = P(w, t - 0.8, 0.45, d0), b = P(w, t + 0.8, 0.45, d0), c = P(w, t + 0.8, 0.45, d1), e = P(w, t - 0.8, 0.45, d1); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...e); ctx.closePath(); } ctx.fill();
  fq(ctx, shade(col, light * 0.8), w, t - 0.8, t + 0.8, 0.39, 0.45, d1);
  fq(ctx, shade(col, light * 0.9), w, t - 0.8, t + 0.8, 0.62, 0.86, d0 - 0.05); // backrest
  fq(ctx, '#f4f7fa', w, t - 0.8 + (h & 2 ? 0.7 : 0), t + 0.8 - (h & 2 ? 0 : 0.7), 0.86, 0.92, d0 - 0.05); // snow on the backrest
}
const SHOPNAMES = [['АПТЕКА', '#1f8a4c', '#ffffff', 1], ['ПРОДУКТИ', '#b8352b', '#ffffff'], ['РЕМОНТ ВЗУТТЯ', '#3a4a5c', '#f2d36b'], ['ПЕРУКАРНЯ', '#7a3d7a', '#ffffff'], ['КВІТИ', '#2f7a3a', '#ffe9f0'], ['М\'ЯСО', '#8e2a24', '#ffffff'], ['ХЛІБ', '#a8692a', '#fff6e0'], ['ЗООТОВАРИ', '#2c6aa8', '#ffffff'], ['ГОСПТОВАРИ', '#4f5a2c', '#ffffff'], ['КАВА', '#5a3a2a', '#f4e2c8']];
// a shop sign on a wall: a coloured board with letters, a green cross for the pharmacy; it glows at night
function signboard(ctx, w, tc, z, wid, k, emi) {
  const [txt, bg, fg, cross] = SHOPNAMES[k % SHOPNAMES.length], hh = 0.62;
  if (emi) { fq(ctx, 'rgba(255,240,200,.35)', w, tc - wid / 2, tc + wid / 2, z, z + hh, 0.08); }
  else { fq(ctx, 'rgba(30,30,40,.3)', w, tc - wid / 2 + 0.08, tc + wid / 2 + 0.08, z - 0.08, z + hh - 0.08, 0.02); fq(ctx, bg, w, tc - wid / 2, tc + wid / 2, z, z + hh, 0.08); fq(ctx, '#f4f7fa', w, tc - wid / 2, tc + wid / 2, z + hh, z + hh + 0.07, 0.1); }
  ctx.save();
  const flip = w.ux < 0, ax = flip ? -w.ux : w.ux, ay = flip ? -w.uy : w.uy, [ox, oy] = P(w, tc + (cross ? (flip ? -0.25 : 0.25) : 0), z + hh / 2, 0.09);
  ctx.transform(ax, ay, 0, K, ox, oy);
  let px = hh * 0.72; ctx.font = `bold ${px}px "Trebuchet MS", "DejaVu Sans", sans-serif`; const tw = ctx.measureText(txt).width, mw = wid - (cross ? 0.75 : 0.2); if (tw > mw) { px *= mw / tw; ctx.font = `bold ${px}px "Trebuchet MS", "DejaVu Sans", sans-serif`; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = emi ? (cross ? '#7dffae' : '#fff3cf') : fg; ctx.fillText(txt, 0, 0.02);
  if (cross) { const cx = -Math.min(tw, mw) / 2 - 0.3, c = emi ? '#5dff8e' : '#ffffff'; ctx.fillStyle = c; ctx.fillRect(cx - 0.07, -0.22, 0.14, 0.44); ctx.fillRect(cx - 0.22, -0.07, 0.44, 0.14); }
  ctx.restore();
}
// a ground-floor flat turned into a shop, the commonest thing on a Kryvyi Rih street: the window cut down to a door,
// its own porch of steps with a railing out to the pavement, a board over it
function convertedShop(ctx, w, t, z0, fh, A, s, emi, light, h, k) {
  const t0 = t - A.bay * 0.45, t1 = t + A.bay * 0.45;
  if (emi) { fq(ctx, 'rgba(255,200,120,.55)', w, t0 + 0.15, t - 0.15, z0 + 0.3, z0 + 2.3); fq(ctx, 'rgba(255,220,160,.6)', w, t + 0.1, t1 - 0.2, 0.2, z0 + 2.2); signboard(ctx, w, t, z0 + 2.45, A.bay * 0.92, k, true); return; }
  fq(ctx, shade('#b9b3a6', light), w, t0 - 0.05, t1 + 0.05, 0, z0 + 2.4); // the new cladding round the shop
  fq(ctx, '#5a636b', w, t0 + 0.15, t - 0.1, z0 + 0.3, z0 + 2.3); fq(ctx, '#8fb0c2', w, t0 + 0.22, t - 0.17, z0 + 0.37, z0 + 2.23); // the shop window
  if (s >= 4) fq(ctx, '#c3d7e2', w, t0 + 0.25, t0 + 0.45, z0 + 1.1, z0 + 2.2);
  fq(ctx, '#4f5a63', w, t + 0.05, t1 - 0.15, z0, z0 + 2.25); fq(ctx, '#7f9db0', w, t + 0.15, t1 - 0.25, z0 + 1.0, z0 + 2.1); // the glazed door up at the old floor level
  // the porch: steps up to the door, a little landing, the railing
  for (let q = 0; q < 4; q++) { const zz = z0 * (4 - q) / 4; box(ctx, w, t + 0.0, t1 - 0.1, 0, zz, 0.3 + q * 0.32, shade('#a9a69f', light * (1 - q * 0.03)), shade('#8f8c85', light), '#e6ecf1'); }
  if (s >= 4) { ctx.strokeStyle = shade('#3d4247', light); ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(...P(w, t1 - 0.1, z0 + 0.9, 0.2)); ctx.lineTo(...P(w, t1 - 0.1, 0.9, 1.4)); ctx.lineTo(...P(w, t1 - 0.1, 0, 1.4)); ctx.stroke(); }
  signboard(ctx, w, t, z0 + 2.45, A.bay * 0.92, k, false);
}

function shopfront(ctx, w, t, z0, fh, A, s, emi, h) {
  const t0 = t - A.bay * 0.47, t1 = t + A.bay * 0.47, a = z0 + 0.25, c = z0 + Math.min(fh - 0.5, 2.6);
  if (emi) { // a lit shop window: warm light behind mullions, the top band under the fascia stays darker
    const n = Math.max(1, Math.round((t1 - t0) / 1.4));
    for (let k = 0; k < n; k++) { const u0 = t0 + 0.1 + (t1 - t0 - 0.2) * k / n, u1 = t0 + 0.1 + (t1 - t0 - 0.2) * (k + 1) / n; fq(ctx, 'rgba(255,190,110,.45)', w, u0 + 0.08, u1 - 0.08, a + 0.1, c - 0.35); fq(ctx, 'rgba(255,190,110,.2)', w, u0 + 0.08, u1 - 0.08, c - 0.35, c - 0.1); }
    return;
  }
  fq(ctx, '#5a636b', w, t0, t1, a, c);
  fq(ctx, '#8fb0c2', w, t0 + 0.1, t1 - 0.1, a + 0.1, c - 0.1);
  if (s >= 4) { fq(ctx, '#c3d7e2', w, t0 + 0.1, t0 + 0.4, a + 0.8, c - 0.1); fq(ctx, '#5a636b', w, t - 0.04, t + 0.04, a, c); if (h % 2) fq(ctx, '#d0d5d8', w, t0 + 0.2, t1 - 0.2, a + 0.1, a + 0.9); }
  fq(ctx, '#f4f7fa', w, t0 - 0.1, t1 + 0.1, c, c + 0.1, 0.1);
}

function industrialWall(ctx, b, w, top, s, emi, litFrac, light) {
  const rows = Math.max(1, Math.floor((top - 2) / 6));
  if (!emi) {
    if (s >= 4) { ctx.fillStyle = 'rgba(0,0,0,.07)'; for (let t = 0.6; t < w.L; t += 0.9) { ctx.beginPath(); quad(ctx, w, t, t + 0.12, 0, top); ctx.fill(); } } // profiled sheet
    fq(ctx, 'rgba(150,70,45,.18)', w, 0, w.L, 0, Math.min(top, 3)); // ore dust splashed up the wall
    if (w.L > 12) { const t = w.L * 0.5; fq(ctx, shade('#6b7177', light), w, t - 2.2, t + 2.2, 0, 4.2); fq(ctx, '#f4f7fa', w, t - 2.4, t + 2.4, 4.2, 4.35, 0.1); }
  }
  for (let r = 0; r < rows; r++) {
    const z0 = 2.4 + r * 6, z1 = z0 + 2.2;
    for (let t = 2, i = 0; t + 5 < w.L; t += 7, i++) {
      if (w.L > 12 && Math.abs(t + 2.5 - w.L * 0.5) < 4) continue;
      const on = rand2(b.seed + i * 31, r * 977) < litFrac * 0.7;
      if (emi) { if (on) fq(ctx, '#ffcf7a', w, t, t + 5, z0, z1); continue; }
      fq(ctx, '#5c666e', w, t, t + 5, z0, z1);
      if (s >= 4) { ctx.fillStyle = 'rgba(200,215,225,.25)'; for (let k = t + 0.5; k < t + 5; k += 1) { ctx.beginPath(); quad(ctx, w, k, k + 0.06, z0, z1); ctx.fill(); } }
      fq(ctx, '#f4f7fa', w, t, t + 5, z0 - 0.1, z0, 0.05);
    }
  }
}

function garageWall(ctx, b, w, s, light) {
  if (w.ny < 0.3) return;
  const n = Math.max(1, Math.floor(w.L / 3.3)), sp = w.L / n;
  for (let i = 0; i < n; i++) {
    const h = hsh(b.seed, i, 3), c = ['#6f7d86', '#4f6b52', '#566a86', '#7a5a43', '#8e5a3b', '#9aa3aa', '#6b6f73', '#5f4d46', '#a65c3a'][h % 9];
    fq(ctx, shade(c, light), w, i * sp + 0.3, (i + 1) * sp - 0.3, 0, 2.15);
    if (s >= 4) { fq(ctx, shade(c, light * 0.85), w, i * sp + sp / 2 - 0.03, i * sp + sp / 2 + 0.03, 0, 2.15); if (h % 5 === 0) fq(ctx, 'rgba(140,70,40,.35)', w, i * sp + 0.3, (i + 1) * sp - 0.3, 0, 0.6); }
    fq(ctx, '#e9eef2', w, i * sp, (i + 1) * sp, 0, 0.35, 0.3); // snow shovelled to the door
  }
}

// ------------------------------------------------------------------ elevation: one side of a house seen straight on
// The map camera looks from the south, so a north or east entrance side is never on screen. For the house card the
// building is turned about its centre until the chosen wall faces the viewer, then that wall is drawn as on the map
// (same series, colour, sections, real entrances and arches), so the entrance you walk into is the one you see.
export function houseSides(b) {
  const r = b.rings[0], n = r.length / 2, out = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1], L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 2) continue;
    const nx = (y2 - y1) / L, ny = -(x2 - x1) / L; // outward for a clockwise (screen) ring
    const ents = entrances(b, { x1, y1, x2, y2, L, nx, ny, inner: false }).idx.length;
    out.push({ x1, y1, x2, y2, L, nx, ny, ents });
  }
  // short walls only when they carry a door or the house has nothing longer (kiosks, round tanks, small sheds)
  let res = out.filter(o => o.L >= 6 || o.ents);
  if (!res.length) res = out.sort((a, c) => c.L - a.L).slice(0, 4);
  res.sort((a, c) => (c.ents * c.L - a.ents * a.L) || (c.L - a.L));
  return res;
}
const COMPASS = ['восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад', 'север', 'северо-восток'];
export function sideName(w) { return COMPASS[Math.round(((Math.atan2(w.ny, w.nx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8]; }
export function drawElevation(cv, b, side, wallH, night = 0, mark = 0) {
  // the canvas takes the wall's proportions: a long low block is not a thin strip in a sea of sky
  const cw = Math.round(Math.min(900, (cv.clientWidth || 320) * Math.min(2, devicePixelRatio || 1))); // as sharp as the screen
  if (cv.width !== cw) cv.width = cw;
  const want = Math.round(Math.max(cw * 0.24, Math.min(cw * 0.48, cw * (wallH + 4) * K / side.L + 24)));
  if (cv.height !== want) cv.height = want;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const ang = Math.PI / 2 - Math.atan2(side.ny, side.nx); // turn the wall normal to +y (toward the viewer)
  const cx = (side.x1 + side.x2) / 2, cy = (side.y1 + side.y2) / 2, c = Math.cos(ang), s0 = Math.sin(ang);
  const rot = (x, y) => [cx + (x - cx) * c - (y - cy) * s0, cy + (x - cx) * s0 + (y - cy) * c];
  const [x1, y1] = rot(side.x1, side.y1), [x2, y2] = rot(side.x2, side.y2);
  const tb = Object.assign(Object.create(Object.getPrototypeOf(b)), b, {
    ents: b.ents && b.ents.map(e => { const [x, y] = rot(e.x, e.y); return { ...e, x, y }; }),
    arches: b.arches && b.arches.map(a => { const [x, y] = rot(a.x, a.y); return { ...a, x, y }; }),
    entr: b.entr, // the wall keeps its real normal in onx/ony, so the entrance side stays unrotated
  });
  const w = { x1, y1, x2, y2, L: side.L, nx: 0, ny: 1, inner: false, onx: side.nx, ony: side.ny, hx: side.x1 };
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, night > 0.5 ? '#1b2440' : '#b9c8d8'); sky.addColorStop(1, night > 0.5 ? '#39405a' : '#e3e9ef');
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const sc = Math.min((W - 16) / side.L, (H - 18) / ((wallH + 5) * K)); // room for the roof
  const ox = (W - side.L * sc) / 2, base = H - 10, xl = Math.min(x1, x2);
  g.fillStyle = '#eef2f5'; g.fillRect(0, base, W, H - base); // snow at the foot of the wall
  g.setTransform(sc, 0, 0, sc, ox - xl * sc, base - y1 * sc);
  g.imageSmoothingEnabled = false;
  drawFacade(g, tb, [w], sc, false, 0, wallH);
  if (night > 0.5) { g.globalCompositeOperation = 'multiply'; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgb(90,95,140)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.setTransform(sc, 0, 0, sc, ox - xl * sc, base - y1 * sc); drawFacade(g, tb, [w], sc, true, 0.45, wallH); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // the roof profile: a hip is a trapezoid, a gable end a triangle, a long gable side a band; snow on top, the eave in roof colour
  if (b.flags & 1) {
    const bw = Math.min(b.bb[2] - b.bb[0], b.bb[3] - b.bb[1]), rh = Math.max(1.4, Math.min(4.5, bw * 0.29)) * K * sc;
    const xa = ox, xb = ox + side.L * sc, top = base - wallH * K * sc, ins = Math.min(side.L * sc / 2, rh / 0.58 / K);
    const gableEnd = !(b.flags & 4) && side.L < bw * 1.15 + 1;
    g.beginPath(); g.moveTo(xa - 2, top);
    if (gableEnd) g.lineTo((xa + xb) / 2, top - rh * 1.3);
    else if (b.flags & 4) { g.lineTo(xa + ins, top - rh); g.lineTo(xb - ins, top - rh); }
    else { g.lineTo(xa, top - rh); g.lineTo(xb, top - rh); }
    g.lineTo(xb + 2, top); g.closePath();
    g.fillStyle = night > 0.5 ? '#6d7490' : '#e6ecf2'; g.fill();
    g.strokeStyle = b.roofCol || '#6f7a80'; g.lineWidth = 3; g.beginPath(); g.moveTo(xa - 2, top); g.lineTo(xb + 2, top); g.stroke();
  }
  const ui = W / (cv.clientWidth || W); // card pixels per CSS pixel: labels keep a readable size
  // staircase numbers, big enough to read in the card
  const ww = Object.assign({}, w, { ux: (w.x2 - w.x1) / w.L, uy: (w.y2 - w.y1) / w.L });
  const en = entrances(tb, ww);
  en.idx.forEach(k => {
    const t = en.off + (k + 0.5) * en.bay, [px, py] = P(ww, t, 3.4);
    if (!en.refs[k]) return;
    const hit = mark && en.refs[k] === mark, sx = ox + (px - xl) * sc, sy = base + (py - y1) * sc, r = (hit ? 10 : 7.5) * ui;
    if (hit) {
      g.font = 'bold ' + Math.round(11 * ui) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
      const tw = g.measureText('Ваш подъезд').width + 8 * ui;
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(sx - tw / 2, sy - r - 18 * ui, tw, 15 * ui, 4 * ui); g.fill();
      g.fillStyle = '#d63a3a'; g.fillText('Ваш подъезд', sx, sy - r - 4.5 * ui);
    }
    g.fillStyle = hit ? '#d63a3a' : '#2c5aa0'; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * ui;
    g.beginPath(); g.roundRect(sx - r, sy - r, r * 2, r * 2, 4); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold ' + Math.round((hit ? 13 : 10) * ui) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(en.refs[k] || '?'), sx, sy + 1);
  });
}
