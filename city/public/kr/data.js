// Map data for Kryvyi Rih: metadata, vector tiles and home pages, decoded into world metres.
// Map data © OpenStreetMap contributors (ODbL).

import { entrances } from './facade.js';
import { dealerOf, dealerLot } from './dealers.js';
import { xmasClear } from './xmas.js';
import { k95Clear } from './k95.js';
import { squaresFix } from './squares.js';
export const MAP_BASE = (new URLSearchParams(location.search).get('map') || '/map/');
export let META = null;
// the app is on screen: the tab is visible and Telegram has not minimised the Mini App (Bot API 8 isActive / deactivated)
export const appVisible = () => document.visibilityState === 'visible' && !(window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.isActive === false);
// run fn whenever the app comes back on screen or leaves it (visibilitychange, Telegram activated / deactivated)
export function onAppVisibility(fn) {
  document.addEventListener('visibilitychange', fn);
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg && tg.onEvent) { tg.onEvent('activated', fn); tg.onEvent('deactivated', fn); }
}

// the named stops of the transit lines (transit.json): a point on the line and the way it runs there. Where OSM has no
// stop pole near one, the tile gets a pole (a shelter) on the kerb to the line's right, where its vehicles pull in
function lineStops(d) {
  const out = [];
  for (const l of d?.lines || []) {
    const n = l.pts.length / 2, X = new Float64Array(n), Y = new Float64Array(n); let x = 0, y = 0;
    for (let i = 0; i < n; i++) { x += l.pts[2 * i]; y += l.pts[2 * i + 1]; X[i] = x / 2; Y[i] = y / 2; }
    let i = 1, acc = 0;
    for (const [st, nm] of l.stops) {
      if (!nm) continue;
      while (i < n - 1 && acc + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) < st) { acc += Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]); i++; }
      const L = Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) || 1, k = Math.max(0, Math.min(1, (st - acc) / L));
      out.push({ x: X[i - 1] + (X[i] - X[i - 1]) * k, y: Y[i - 1] + (Y[i] - Y[i - 1]) * k, tx: (X[i] - X[i - 1]) / L, ty: (Y[i] - Y[i - 1]) / L, tram: l.t === 'tram', name: nm });
    }
  }
  return out;
}
// OSM stop positions sit on the tram track itself: the stop goes to the platform beside it (the side clear of the
// other track), and twin nodes of one stop that end up together become one
function stopsOffTrack(t) {
  const near = (x, y) => { let best = null, bd = 1e9;
    for (const r of t.rails) { if (r.flags & 2) continue; const P = r.pts;
      for (let i = 2; i < P.length; i += 2) { const ax = P[i - 2], ay = P[i - 1], dx = P[i] - ax, dy = P[i + 1] - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), qx = ax + dx * u, qy = ay + dy * u, d = Math.hypot(x - qx, y - qy);
        if (d < bd) { bd = d; const L = Math.sqrt(L2); best = { d, qx, qy, nx: -dy / L, ny: dx / L }; } } }
    return best; };
  const out = [];
  for (const p of t.pts) {
    if (p.kind === 'tram_stop' || p.kind === 'bus_stop') {
      const n = near(p.x, p.y);
      if (n && n.d < 2.6) {
        let best = null, bd = -1;
        for (const sg of [1, -1]) { const x = n.qx + n.nx * sg * 3, y = n.qy + n.ny * sg * 3, m = near(x, y), c = m ? m.d : 9; if (c > bd) { bd = c; best = [x, y]; } }
        if (best && bd >= 2.6) { p.x = best[0]; p.y = best[1]; }
      }
      if (out.some(q => q.kind === p.kind && Math.hypot(q.x - p.x, q.y - p.y) < 3.5)) continue;
    }
    out.push(p);
  }
  t.pts = out;
}
function addLineStops(t) {
  const ts = META.ts, x0 = t.i * ts, y0 = t.j * ts, made = [];
  for (const s of META.tstops || []) {
    if (s.x < x0 || s.x >= x0 + ts || s.y < y0 || s.y >= y0 + ts) continue;
    // the carriageway the line runs on here
    let best = null, bd = 12;
    for (const r of t.roads) {
      if (!CAR_ROAD.has(r.cls) && r.cls !== 'bus') continue;
      const p = r.pts;
      for (let i = 2; i < p.length; i += 2) {
        const ax = p[i - 2], ay = p[i - 1], dx = p[i] - ax, dy = p[i + 1] - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.y - ay) * dy) / L2));
        const d = Math.hypot(ax + dx * u - s.x, ay + dy * u - s.y); if (d < bd) { bd = d; best = { r, x: ax + dx * u, y: ay + dy * u }; }
      }
    }
    if (!best) continue;
    const nx = -s.ty, ny = s.tx, off = best.r.w / 2 + 1.5; // its right-hand kerb, along it clear of trees and poles
    let px = best.x + nx * off, py = best.y + ny * off;
    for (const k of [0, 4, -4, 8, -8, 12]) { const qx = px + s.tx * k, qy = py + s.ty * k; if (!t.pts.some(q => TALLP.has(q.kind) && q.kind !== 'bench' && Math.abs(q.x - qx) < 3.4 && Math.abs(q.y - qy) < 2.2)) { px = qx; py = qy; break; } }
    // a pole already there on that side (OSM's own, or one made for another line)
    const near = q => (q.kind === 'bus_stop' || q.kind === 'tram_stop') && Math.hypot(q.x - px, q.y - py) < 35 && ((q.x - best.x) * nx + (q.y - best.y) * ny) > 0.5;
    if (t.pts.some(near) || made.some(near)) continue;
    made.push({ kind: s.tram ? 'tram_stop' : 'bus_stop', x: px, y: py, n: hash(s.name) >>> 0, name: s.name, syn: 1 });
  }
  for (const p of made) t.pts.push(p);
}
export async function loadMeta() {
  const r = await fetch(MAP_BASE + 'meta.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  META = await r.json();
  META.tileSet = new Set(META.tiles.map(t => t[0] + '_' + t[1]));
  const [big, tr, poi] = await Promise.all([fetch(MAP_BASE + 'big.json' + (META.v ? '?v=' + META.v : '')).then(r => r.ok ? r.json() : []).catch(() => []),
    fetch(MAP_BASE + 'transit.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(MAP_BASE + 'poi.json' + (META.v ? '?v=' + META.v : '')).then(r => r.ok ? r.json() : null).catch(() => null)]);
  META.poi = poi ? poi.p.map(([x, y, c, n, b]) => ({ x, y, c, n, b })) : [];
  META.tstops = lineStops(tr);
  META.big = big.map(a => {
    const rings = a.slice(2).map(r => ringOf(r, 0, 0, META.q));
    return { cls: META.areas[a[0]], area: a[1], rings, path: pathOf(rings, true), bb: bboxOf(rings[0]), big: true };
  });
  return META;
}

export function hash(str) { // FNV-1a
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function hash2(a, b) { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0); }
export const rand2 = (a, b) => hash2(a, b) / 4294967296;

function decodeRing(arr, start, ox, oy, q) {
  const n = (arr.length - start) / 2, out = new Float32Array(n * 2);
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    x += arr[start + 2 * i]; y += arr[start + 2 * i + 1];
    out[2 * i] = ox + x / q; out[2 * i + 1] = oy + y / q;
  }
  return out;
}
function ringOf(arr, ox, oy, q) { return decodeRing(arr, 0, ox, oy, q); }
function pathOf(rings, closed) {
  const p = new Path2D();
  for (const r of rings) {
    p.moveTo(r[0], r[1]);
    for (let i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]);
    if (closed) p.closePath();
  }
  return p;
}
function bboxOf(r, b = [Infinity, Infinity, -Infinity, -Infinity]) {
  for (let i = 0; i < r.length; i += 2) {
    if (r[i] < b[0]) b[0] = r[i]; if (r[i] > b[2]) b[2] = r[i];
    if (r[i + 1] < b[1]) b[1] = r[i + 1]; if (r[i + 1] > b[3]) b[3] = r[i + 1];
  }
  return b;
}
function signedArea(r) { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; }

const retryAt = new Map();
async function mapJson(path) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
  try {
    const r = await fetch(MAP_BASE + path + (META.v ? '?v=' + META.v : ''), { signal: controller.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}
const tiles = new Map();   // key -> tile | Promise
const tileListeners = new Set();
export function onTileLoaded(fn) { tileListeners.add(fn); }
export function tileKey(i, j) { return i + '_' + j; }
export function getTile(i, j) {
  const k = tileKey(i, j);
  const t = tiles.get(k);
  if (t && !(t instanceof Promise)) return t;
  return null;
}
export function hasTile(i, j) { return META.tileSet.has(tileKey(i, j)); }
export function requestTile(i, j) {
  const k = tileKey(i, j);
  if (tiles.has(k) || !hasTile(i, j)) return tiles.get(k) || null;
  // Keep the tile missing during cooldown: never bake a hole into the ground.
  if (retryAt.has(k) && performance.now() < retryAt.get(k)) return null;
  const p = mapJson('t/' + k + '.json').then(raw => {
    const t = decodeTile(i, j, raw);
    retryAt.delete(k); tiles.set(k, t);
    for (const fn of tileListeners) fn(t);
    return t;
  }).catch(e => { console.warn('tile', k, e); tiles.delete(k); retryAt.set(k, performance.now() + 5000); return null; });
  tiles.set(k, p);
  return p;
}
export function tileState(i, j) { // 'none' | 'loading' | 'ready'
  if (!hasTile(i, j)) return 'none';
  const t = tiles.get(tileKey(i, j));
  return !t ? 'missing' : t instanceof Promise ? 'loading' : 'ready';
}

function inRing(r, x, y) {
  let c = false;
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// real shop / cafe / pharmacy names from OSM go onto the visible facade of their building
function attachSigns(t, list, ox, oy, q) {
  for (const sg of list) {
    const x = ox + sg[0] / q, y = oy + sg[1] / q;
    let best = null, bd = 14;
    for (const b of t.blds) {
      if (x < b.bb[0] - bd || x > b.bb[2] + bd || y < b.bb[1] - bd || y > b.bb[3] + bd) continue;
      if (inRing(b.rings[0], x, y)) { best = b; bd = 0; break; }
      const d = Math.max(b.bb[0] - x, x - b.bb[2], 0) + Math.max(b.bb[1] - y, y - b.bb[3], 0);
      if (d < bd) { best = b; bd = d; }
    }
    if (!best || best.lv > 16) continue;
    (best.signs || (best.signs = [])).push({ x, y, name: sg[2], k: META.signs ? META.signs[sg[3]] : 'shop' });
  }
}
function decodeTile(i, j, raw) {
  const ts = META.ts, q = META.q, ox = i * ts, oy = j * ts;
  const t = { i, j, key: tileKey(i, j), areas: [], rivers: [], roads: [], rails: [], blds: [], pts: [], names: raw.n };
  for (const a of raw.a) {
    const rings = a.slice(2).map(r => ringOf(r, ox, oy, q));
    t.areas.push({ cls: META.areas[a[0]], area: a[1], rings, path: pathOf(rings, true), bb: bboxOf(rings[0]) });
  }
  for (const w of raw.w) {
    const pts = decodeRing(w, 1, ox, oy, q);
    t.rivers.push({ w: w[0], pts, path: pathOf([pts], false) });
  }
  for (const r of raw.r) {
    const pts = decodeRing(r, 4, ox, oy, q);
    t.roads.push({ cls: META.roads[r[0]], w: r[1] / 2, flags: r[2], name: r[3] >= 0 ? raw.n[r[3]] : null, pts, path: pathOf([pts], false), len: polyLen(pts) });
  }
  for (const r of raw.l) {
    const pts = decodeRing(r, 2, ox, oy, q);
    t.rails.push({ cls: META.rails[r[0]], flags: r[1], pts, path: pathOf([pts], false), len: polyLen(pts) });
  }
  // bridges: the deck rises over a ramp only at an end that is not joined to another bridge piece (or cut by the tile edge)
  const bridgeEnds = list => {
    const ends = [];
    for (const r of list) if (r.flags & 1) { const n = r.pts.length; ends.push([r.pts[0], r.pts[1]], [r.pts[n - 2], r.pts[n - 1]]); }
    for (const r of list) if (r.flags & 1) {
      const n = r.pts.length;
      const open = (x, y) => {
        if (x - ox < 0.6 || ox + ts - x < 0.6 || y - oy < 0.6 || oy + ts - y < 0.6) return false;
        let c = 0; for (const e of ends) if (Math.abs(e[0] - x) < 0.6 && Math.abs(e[1] - y) < 0.6) c++;
        return c < 2;
      };
      r.ra = open(r.pts[0], r.pts[1]); r.rb = open(r.pts[n - 2], r.pts[n - 1]);
      r.H = r.cls === 'foot' || r.cls === 'path' || r.cls === 'ped' ? 4.2 : 6;
    }
  };
  bridgeEnds(t.roads); bridgeEnds(t.rails);
  raw.b.forEach((b, idx) => {
    let rings = b.slice(5).map(r => ringOf(r, ox, oy, q));
    // outer ring clockwise in screen space (y down): positive shoelace in y-down coords
    if (signedArea(rings[0]) < 0) rings[0] = reverseRing(rings[0]);
    const bb = bboxOf(rings[0]);
    const bx = raw.bx && raw.bx[idx];
    const o = { id: t.key + ':' + idx, idx, kind: META.kinds[b[0]], lv: b[1], h: b[2] / 10, v: b[3], flags: b[4], rings, bb, tile: t, seed: hash(t.key + ':' + idx) };
    if (bx) { if (bx[0] >= 0) o.roofCol = '#' + (bx[0] | 0x1000000).toString(16).slice(1); if (bx[1] >= 0) o.entr = bx[1] / 256 * Math.PI * 2; if (bx.length > 4) { o.arches = []; for (let k = 2; k + 2 < bx.length; k += 3) o.arches.push({ x: ox + bx[k] / q, y: oy + bx[k + 1] / q, w: bx[k + 2] / 10 }); } }
    t.blds.push(o);
  });
  if (raw.ad) for (const [bi, hn, st] of raw.ad) { const b = t.blds[bi]; if (b) { b.hn = hn; b.st = st; } }
  for (const b of t.blds) { const c = b.st && CIVIC[b.st + '|' + b.hn]; if (c) { b.civic = c.name; b.flags = c.flags; b._fs = c.fs; if (c.lv) b.lv = c.lv; } } // the real public buildings OSM tags only as 'yes'
  if (raw.bc) for (const [bi, c] of raw.bc) { const b = t.blds[bi]; if (b) b.col = c; }
  if (raw.be) for (const [bi, ex, ey, ref] of raw.be) { const b = t.blds[bi]; if (b) (b.ents || (b.ents = [])).push({ x: ox + ex / q, y: oy + ey / q, ref }); }
  if (raw.lm) for (const [bi, code, lx, ly] of raw.lm) { const b = t.blds[bi]; if (b) { b.lm = code; if (lx !== undefined) b.lmAt = { x: ox + lx / q, y: oy + ly / q }; } }
  if (raw.tr) { let x = 0, y = 0; for (let k = 0; k + 2 < raw.tr.length; k += 3) { x += raw.tr[k]; y += raw.tr[k + 1]; t.pts.push({ kind: 'tree', x: ox + x / q, y: oy + y / q, n: hash2(x, y) & 255, r: raw.tr[k + 2] / 10, real: true }); } }
  for (const p of raw.p) t.pts.push({ kind: META.pts[p[0]], x: ox + p[1] / q, y: oy + p[2] / q, n: p[3], bay: p[4] });
  t.lines = (raw.f || []).map(f => { const pts = decodeRing(f, 2, ox, oy, q); return { kind: META.lines[f[0]], n: f[1], pts, bb: bboxOf(pts) }; });
  attachSigns(t, raw.s || [], ox, oy, q);
  for (const b of t.blds) if (b.signs && b.signs.some(sg => /^цирк$/i.test(sg.name)) && Math.abs(b.bb[0] - 14940) < 30 && Math.abs(b.bb[1] - 23955) < 30) { b.circus = { x: 14985.7, y: 23987.5, R: 31.5 }; b._wh = 7; } // the drum is drawn on its own (kr/draw.js)
  for (const b of t.blds) if (Math.abs(b.bb[0] - 10520) < 3 && Math.abs(b.bb[1] - 23759) < 3 && Math.abs(b.bb[2] - 10622) < 3) b.lm = 5; // the Shevchenko theatre (kr/landmarks.js)
  for (const b of t.blds) if (b.kind === 'school' && b.lv < 2) { // the shadow guess said one storey; the satellite shows the big school blocks at two or three
    const r = b.rings[0]; let A = 0; for (let i = 0, n = r.length / 2; i < n; i++) { const j = (i + 1) % n; A += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; }
    A = Math.abs(A / 2); if (A > 700) { b.lv = A > 1500 ? 3 : 2; b.h = b.lv * 3.4 + 0.8; }
  }
  // car washes, garages, cafes (poi.json from OSM): what the place is, so it can look like one (kr/civic.js)
  if (META.poi) for (const p of META.poi) {
    if (p.x < ox - 20 || p.x > ox + ts + 20 || p.y < oy - 20 || p.y > oy + ts + 20) continue;
    let best = null, bd = p.b ? 0.5 : 7;
    for (const b of t.blds) {
      if (p.x < b.bb[0] - bd || p.x > b.bb[2] + bd || p.y < b.bb[1] - bd || p.y > b.bb[3] + bd) continue;
      if (inRing(b.rings[0], p.x, p.y)) { best = b; break; }
      const d = Math.max(b.bb[0] - p.x, p.x - b.bb[2], 0) + Math.max(b.bb[1] - p.y, p.y - b.bb[3], 0);
      if (d < bd) { best = b; bd = d; }
    }
    if (best && !best.poi) best.poi = p;
  }
  // SPOTS; the cathedral's footprint becomes the Greek cross seen on the satellite, not the churchyard ring
  for (const b of t.blds) { const cx = (b.bb[0] + b.bb[2]) / 2, cy = (b.bb[1] + b.bb[3]) / 2; for (const p of SPOTS) if (Math.abs(cx - p.x) < 6 && Math.abs(cy - p.y) < 6) { b.look = p.look; if (p.lv) b.lv = p.lv; if (p.look === 'sobor') { const a = 6, e = 14.5, X = [-a, -e, -e, -a, -a, a, a, e, e, a, a, -a], Y = [-a, -a, a, a, e, e, a, a, -a, -a, -e, -e]; b.rings = [X.flatMap((x, i) => [cx + x, cy + Y[i]])]; b.bb = [cx - e, cy - e, cx + e, cy + e]; } if (p.wh) { b._wh = p.wh; b.flags = p.flags ?? 0; } if (p.cone) b.cone = p.cone; } }
  // shapes people know: the ATB shed, the market hall
  const mk = t.areas.filter(a => a.cls === 'market');
  for (const b of t.blds) {
    if (b.signs && b.signs.some(sg => /(^|[^\p{L}])(атб|atb)([^\p{L}]|$)/iu.test(sg.name)) && b.lv <= 3 && b.kind === 'com' && (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]) < 4000) { b.atb = 1; b._wh = 6.2; } // a one-storey shed whatever the shadow said
    if ((b.kind === 'com' || b.kind === 'ind' || b.kind === 'roof') && b.lv <= 2) {
      const cx = (b.bb[0] + b.bb[2]) / 2, cy = (b.bb[1] + b.bb[3]) / 2, bba = (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]), big = bba > 500 && bba < 6000 && !b.hn;
      if ((b.signs && b.signs.some(sg => /ринок|рынок|базар/i.test(sg.name)) && big) || (big && mk.some(a => inRing(a.rings[0], cx, cy)))) b.mkt = 1;
    }
  }
  t.plots = (raw.g || []).map(g => { const ring = ringOf(g[2], ox, oy, q); return { type: g[0], n: g[1], ring, path: pathOf([ring], true), bb: bboxOf(ring) }; });
  stopsOffTrack(t);
  addLineStops(t);
  yardify(t);
  clearPaved(t);
  xmasClear(t); k95Clear(t); squaresFix(t);
  // the real car showrooms (kr/dealers.js): their own dress and clean cars on the forecourt
  for (const b of t.blds) if (!b.lm && !b.atb && b.lv <= 3) { const d = dealerOf(b); if (d) { b.dealer = d; b._wh = d.h; const lot = dealerLot(t, b, d, (x, y) => !noParking(t, x, y, null, true)); if (lot.length) { const near = p => lot.some(c => Math.abs(c.x - p.x) < 3.2 && Math.abs(c.y - p.y) < 3.2); for (let i = t.pts.length - 1; i >= 0; i--) if (t.pts[i].kind === 'car' && near(t.pts[i])) t.pts.splice(i, 1); for (const c of lot) t.pts.push(c); } } } // the yard's own cars keep off the forecourt
  return t;
}
// trees and small yard props never stand on a carriageway or in a car park: OSM tree points and generated yard
// points that fall there are nudged off to the nearest free verge (up to 3 m), or dropped
const PAVED_KINDS = new Set(['tree', 'yard_tree', 'bins', 'bench', 'play', 'swing', 'slide', 'rack', 'woodpile', 'snowman', 'grannies', 'garden']);
const CAR_ROAD = new Set(['pri', 'sec', 'ter', 'res', 'svc']);
function pavedAt(t, x, y, m) {
  for (const r of [...t.roads, ...t.rails]) { // the rails too: a tram or a train needs its gauge clear (about 1.7 m each side of the track)
    if (r.w ? !CAR_ROAD.has(r.cls) || r.flags & 2 : r.flags & 2) continue;
    const p = r.pts, lim = (r.w ? r.w / 2 : 1.7) + m;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], ay = p[i - 1], dx = p[i] - ax, dy = p[i + 1] - ay;
      if (Math.min(ax, p[i]) - lim > x || Math.max(ax, p[i]) + lim < x || Math.min(ay, p[i + 1]) - lim > y || Math.max(ay, p[i + 1]) + lim < y) continue;
      const L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
      if (Math.hypot(ax + dx * u - x, ay + dy * u - y) < lim) return true;
    }
  }
  for (const a of t.areas) if (a.cls === 'parking' && x > a.bb[0] && x < a.bb[2] && y > a.bb[1] && y < a.bb[3] && inRing(a.rings[0], x, y)) return true;
  return false;
}
function clearPaved(t) {
  const out = [];
  for (const p of t.pts) {
    if (!PAVED_KINDS.has(p.kind) || p.kind === 'garden' && !p.x1) { out.push(p); continue; }
    const tree = p.kind === 'tree' || p.kind === 'yard_tree', m = tree ? 0.6 + Math.min(1.2, (p.r || 1.5) * 0.25) : p.kind === 'bins' ? 2.2 : 0.9;
    if (!pavedAt(t, p.x, p.y, m)) { out.push(p); continue; }
    if (p.kind === 'garden') continue;
    let ok = false;
    for (const d of [1.5, 3]) { for (let k = 0; k < 8 && !ok; k++) { const a = k * Math.PI / 4, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (!pavedAt(t, x, y, m)) { p.x = x; p.y = y; ok = true; } } if (ok) break; }
    if (ok && !(p.kind === 'bins' && (noParking(t, p.x, p.y, null) || t.pts.some(c => c.kind === 'car' && Math.abs(c.x - p.x) < 4.5 && Math.abs(c.y - p.y) < 4.5)))) out.push(p);
  }
  t.pts = out;
}

// ---------------------------------------------------------------- courtyard details derived from the blocks
// For every visible (south-facing) wall of an apartment block: trodden paths and benches at the entrances,
// fenced front gardens with bushes and trees between them; cars parked along the yard driveways.
// Door positions follow drawBuilding (bay 3.1 m, one entrance per ~16 m).
function yardify(t) {
  const add = p => t.pts.push(p);
  let k = 0;
  const R = () => { k++; return hash2(t.i * 7919 + t.j, k * 2654435 + 17) / 4294967296; };
  for (const b of t.blds) {
    if (b.kind !== 'apt' || b.lv < 2) continue;
    const r = b.rings[0], n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = r[2 * i], y1 = r[2 * i + 1], x2 = r[2 * j], y2 = r[2 * j + 1];
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
      if (L < 8) continue;
      const nx = dy / L, ny = -dx / L;
      const ux = dx / L, uy = dy / L, at = (tt, o) => [x1 + ux * tt + nx * o, y1 + uy * tt + ny * o];
      const dts = entrances(b, { x1, y1, x2, y2, L, nx, ny, inner: false }).ts;
      dts.forEach((dt, di) => {
        const len = 7 + R() * 6, [px, py] = at(dt, len / 2);
        add({ kind: 'trail', x: px, y: py, n: (R() * 256) | 0, dx: nx, dy: ny, len });
        if (R() < 0.8) { const [bx, by] = at(dt + (R() < 0.5 ? -2.3 : 2.3), 1.7); add({ kind: 'bench', x: bx, y: by, n: (R() * 256) | 0 }); }
        if (di === 0 && R() < 0.6) { const [bx, by] = at(dt + 4.5, 8.5); add({ kind: 'bins', x: bx, y: by, n: 0 }); }
      });
      // front gardens between the entrances
      if (!dts.length) continue;                      // front gardens only along the entrance side
      const cuts = [0, ...dts.flatMap(d => [d - 2.2, d + 2.2]), L];
      const fenceCol = (b.seed >>> 7) % 4;
      for (let c = 0; c + 1 < cuts.length; c += 2) {
        const g0 = cuts[c] + 0.6, g1 = cuts[c + 1] - 0.6;
        if (g1 - g0 < 2.5 || b.lv < 4 && R() < 0.5) continue;
        for (let s0 = g0; s0 < g1 - 0.5; s0 += 8) {
          const s1 = Math.min(g1, s0 + 8), [ax, ay] = at(s0, 0), [ex, ey] = at(s1, 0);
          add({ kind: 'garden', x: (ax + ex) / 2 + nx * 1.6, y: (ay + ey) / 2 + ny * 1.6, n: (R() * 256) | 0, x1: ax, y1: ay, x2: ex, y2: ey, nx, ny, col: fenceCol });
        }
      }
    }
  }
  // cars parked along the yard driveways
  for (const rd of t.roads) {
    if (rd.cls !== 'svc' || rd.len < 12) continue;
    for (let d = 4, side = 1; d < rd.len - 4; d += 5.2, side = -side) {
      if (R() > 0.42) continue;
      // along the edge of the driveway, as people park in yards (not out on the lawn a metre off it)
      const p = pointAt(rd.pts, d), o = rd.w / 2 + 2.0, x = p.x - p.dy * o * side, y = p.y + p.dx * o * side;
      if (noParking(t, x, y, rd) || t.pts.some(q => TALLP.has(q.kind) && Math.abs(q.x - x) < 2.6 && Math.abs(q.y - y) < 2.6)) continue; // not into a lamp post, a tree or a sign
      add({ kind: 'car', x, y, n: (R() * 256) | 0, dx: p.dx, dy: p.dy });
    }
  }
}
// a parked car needs a free spot: not in a house (of this tile or a loaded neighbour), not in another road's lane,
// and not on a cemetery, in a park or in a works yard
const TALLP = new Set(['lamp', 'pole', 'tree', 'sign', 'stop', 'pylon', 'memorial', 'billboard', 'bus_stop', 'hydrant', 'bench', 'bins']);
function noParking(t, x, y, rd, lot = false) {
  const near = [t];
  for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const n = getTile(t.i + di, t.j + dj); if (n && n.blds) near.push(n); }
  for (const tt of near) for (const b of tt.blds) {
    if (x < b.bb[0] - 2.5 || x > b.bb[2] + 2.5 || y < b.bb[1] - 2.5 || y > b.bb[3] + 2.5) continue;
    if (inRing(b.rings[0], x, y) || inRing(b.rings[0], x + 1.6, y) || inRing(b.rings[0], x - 1.6, y) || inRing(b.rings[0], x, y + 1.6) || inRing(b.rings[0], x, y - 1.6)) return true;
  }
  for (const r of t.roads) {
    if (r === rd || r.cls === 'foot' || r.cls === 'path' || r.cls === 'ped') continue;
    const p = r.pts;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], ay = p[i - 1], bx = p[i], by = p[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
      if (Math.hypot(ax + dx * u - x, ay + dy * u - y) < r.w / 2 + 1.0) return true;
    }
  }
  if (lot) return false;
  for (const a of t.areas) if ((a.cls === 'cem' || a.cls === 'park' || a.cls === 'ind' || a.cls === 'quarry') && x > a.bb[0] && x < a.bb[2] && y > a.bb[1] && y < a.bb[3] && inRing(a.rings[0], x, y)) return true;
  return false;
}
function reverseRing(r) { const o = new Float32Array(r.length); for (let i = 0, n = r.length / 2; i < n; i++) { o[2 * i] = r[2 * (n - 1 - i)]; o[2 * i + 1] = r[2 * (n - 1 - i) + 1]; } return o; }
// quarry benches: band count and bench width from the pit's inradius (~2A/P), benches all the way to the bottom
export function quarryBands(a) {
  if (a._qb) return a._qb;
  const r = a.rings[0]; let P = 0; for (let i = 2; i < r.length; i += 2) P += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]);
  const rin = 2 * a.area / Math.max(1, P), bw = Math.max(9, rin * 0.85 / 44), bands = Math.max(3, Math.min(44, Math.floor(rin * 0.85 / bw)));
  return (a._qb = { bands, bw });
}
// buildings OSM leaves as plain 'building=yes' that are not homes: how they really look (street|number -> look)
const CIVIC = {
  'проспект Металургів|1': { name: 'Міськвиконком', flags: 0, fs: 'office' }, // the city executive committee: a light stone block, a flat roof
};
// landmarks drawn from their photos and the satellite, matched by the centre of the footprint (kr/civic.js)
const SPOTS = [
  { x: 17619, y: 19092.5, look: 'sobor' }, // Спасо-Преображенський собор: a turquoise cross, nine gold heads
  { x: 9914, y: 24560.5, look: 'pavilion', lv: 1, wh: 5 }, // the boat station: a low white colonnade, not a 5-storey block
  { x: 21057, y: 13130, look: 'mall', lv: 3, wh: 14 },
  { x: 18779.5, y: 22955.5, look: 'station', lv: 2, wh: 9, flags: 1 }, // Кривий Ріг-Головний: rubble stone with white surrounds, cross gables
  { x: 14539.25, y: 23646.25, wh: 12, cone: { x: 14541, y: 23638, R: 15.5 } }, // the council session hall: a flat block, the round hall under a low cone // ТРК «Терра»: three tall storeys, coral cladding, a flat roof
];
// height of a bridge deck at distance d along the piece (0 on the ground and off bridges)
export function liftAt(r, d) {
  if (!r || !(r.flags & 1) || r.H === undefined) return 0;
  const R = Math.min(28, r.len * 0.4);
  let k = 1;
  if (r.ra) k = Math.min(k, d / R);
  if (r.rb) k = Math.min(k, (r.len - d) / R);
  k = Math.max(0, Math.min(1, k));
  return r.H * k * k * (3 - 2 * k);
}
export function polyLen(p) { let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return L; }
export function pointAt(p, d) { // position + direction along a polyline at distance d
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], L = Math.hypot(dx, dy);
    if (d <= L || i === p.length - 2) {
      const k = L ? Math.min(1, d / L) : 0;
      return { x: p[i - 2] + dx * k, y: p[i - 1] + dy * k, dx: L ? dx / L : 1, dy: L ? dy / L : 0 };
    }
    d -= L;
  }
  return { x: p[0], y: p[1], dx: 1, dy: 0 };
}

// tiles overlapping a world rectangle
export function tilesIn(x0, y0, x1, y1) {
  const ts = META.ts, out = [];
  for (let j = Math.max(0, Math.floor(y0 / ts)); j <= Math.min(META.ny - 1, Math.floor(y1 / ts)); j++)
    for (let i = Math.max(0, Math.floor(x0 / ts)); i <= Math.min(META.nx - 1, Math.floor(x1 / ts)); i++) out.push([i, j]);
  return out;
}

// ---- homes: plot number -> building + flat
const homePages = new Map();
export function homeFor(plot) {
  const pg = Math.floor(plot / META.homePage), page = homePages.get(pg);
  if (!page || page instanceof Promise) return null;
  const h = page.h[plot % META.homePage];
  if (!h) return null;
  const b = page.b[h[0]];
  const ts = META.ts, ox = b[0] * ts, oy = b[1] * ts, e = b[3];
  const x1 = ox + e[0], y1 = oy + e[1], x2 = ox + e[2], y2 = oy + e[3];
  const L = Math.hypot(x2 - x1, y2 - y1), bays = b[4];
  const bw = L / bays, t0 = h[1] * bw, t1 = t0 + bw;
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L;
  return {
    plot, ti: b[0], tj: b[1], bi: b[2], street: b[6], district: b[7], levels: b[5], bay: h[1], floor: h[2],
    ax: x1 + ux * t0, ay: y1 + uy * t0, bx: x1 + ux * t1, by: y1 + uy * t1, // flat's facade segment
    x: x1 + ux * (t0 + t1) / 2, y: y1 + uy * (t0 + t1) / 2,
  };
}
export function requestHomes(plot) {
  const pg = Math.floor(plot / META.homePage);
  if (homePages.has(pg)) return homePages.get(pg);
  const p = mapJson('homes/' + pg + '.json').then(d => {
    if (!d?.h || !d.b) throw new Error('Invalid home page');
    homePages.set(pg, d); return d;
  }).catch(() => { homePages.delete(pg); return null; });
  homePages.set(pg, p);
  return p;
}
