// Map data for Kryvyi Rih: metadata, vector tiles and home pages, decoded into world metres.
// Map data © OpenStreetMap contributors (ODbL).

export const MAP_BASE = (new URLSearchParams(location.search).get('map') || '/map/');
export let META = null;

export async function loadMeta() {
  const r = await fetch(MAP_BASE + 'meta.json', { cache: 'no-cache' });
  META = await r.json();
  META.tileSet = new Set(META.tiles.map(t => t[0] + '_' + t[1]));
  const big = await fetch(MAP_BASE + 'big.json' + (META.v ? '?v=' + META.v : '')).then(r => r.ok ? r.json() : []).catch(() => []);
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

const tiles = new Map();   // key -> tile | Promise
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
  const p = fetch(MAP_BASE + 't/' + k + '.json' + (META.v ? '?v=' + META.v : '')).then(r => r.json()).then(raw => {
    const t = decodeTile(i, j, raw);
    tiles.set(k, t);
    return t;
  }).catch(e => { console.warn('tile', k, e); tiles.delete(k); return null; });
  tiles.set(k, p);
  return p;
}
export function tileState(i, j) { // 'none' | 'loading' | 'ready'
  if (!hasTile(i, j)) return 'none';
  const t = tiles.get(tileKey(i, j));
  return !t ? 'missing' : t instanceof Promise ? 'loading' : 'ready';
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
  raw.b.forEach((b, idx) => {
    let rings = b.slice(5).map(r => ringOf(r, ox, oy, q));
    // outer ring clockwise in screen space (y down): positive shoelace in y-down coords
    if (signedArea(rings[0]) < 0) rings[0] = reverseRing(rings[0]);
    const bb = bboxOf(rings[0]);
    t.blds.push({ id: t.key + ':' + idx, idx, kind: META.kinds[b[0]], lv: b[1], h: b[2] / 10, v: b[3], flags: b[4], rings, bb, tile: t, seed: hash(t.key + ':' + idx) });
  });
  for (const p of raw.p) t.pts.push({ kind: META.pts[p[0]], x: ox + p[1] / q, y: oy + p[2] / q, n: p[3] });
  return t;
}
function reverseRing(r) { const o = new Float32Array(r.length); for (let i = 0, n = r.length / 2; i < n; i++) { o[2 * i] = r[2 * (n - 1 - i)]; o[2 * i + 1] = r[2 * (n - 1 - i) + 1]; } return o; }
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
  const p = fetch(MAP_BASE + 'homes/' + pg + '.json' + (META.v ? '?v=' + META.v : '')).then(r => r.json()).then(d => { homePages.set(pg, d); return d; })
    .catch(() => { homePages.delete(pg); return null; });
  homePages.set(pg, p);
  return p;
}
