// Deterministic world generator: the same seed always gives the same map, so the
// server only stores each resident's plot number and every client agrees where it is.

export const TILE = 32;          // world pixels per tile
export const W = 200, H = 200;   // map size in tiles
export const CX = 100, CY = 100; // city centre (tile)
const BX = 7, BY = 5;            // street spacing: 6x4-tile blocks between streets
const CITY_RX = 60, CITY_RY = 48;

export const VILLAGES = [
  { name: 'Подсолнухи', x: 12, y: 24, hubX: 86 },
  { name: 'Рыбацкое', x: 12, y: 176, hubX: 86 },
  { name: 'Сосновка', x: 186, y: 24, hubX: 114 },
  { name: 'Мельничное', x: 186, y: 176, hubX: 114 },
  { name: 'Ягодное', x: 100, y: 190, hubX: 100 },
];

// Public buildings open as the population grows; each one gives jobs.
export const PUBLIC = [
  { key: 'townhall', name: 'Мэрия', unlock: 0, block: [0, 0] },
  { key: 'shop', name: 'Магазин', unlock: 1, block: [1, 0] },
  { key: 'cafe', name: 'Кафе', unlock: 5, block: [-1, 0] },
  { key: 'bank', name: 'Банк', unlock: 15, block: [0, -1] },
  { key: 'gas', name: 'Заправка', unlock: 25, block: [0, 9] },
  { key: 'factory', name: 'Завод', unlock: 40, block: [7, 2] },
  { key: 'station', name: 'Вокзал', unlock: 60, block: [-1, 8] },
  { key: 'barn', name: 'Ферма', unlock: 3, village: true },
];

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// smooth value noise for forests
function makeNoise(rand) {
  const G = 16, grid = [];
  for (let i = 0; i < (W / G + 2) * (H / G + 2); i++) grid.push(rand());
  const gw = W / G + 2;
  const at = (x, y) => grid[y * gw + x];
  return (x, y) => {
    const fx = x / G, fy = y / G, ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx;
    const b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx;
    return a + (b - a) * sy;
  };
}

export function generateWorld(seed = 2026) {
  const rand = mulberry32(seed);
  const ground = new Array(W * H).fill('grass');
  const road = new Uint8Array(W * H);    // 1 street, 2 highway
  const used = new Uint8Array(W * H);    // tiles taken by buildings / fields
  const idx = (x, y) => y * W + x;
  const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const decor = [];      // {key, x, y} in world px (bottom-centre anchor)
  const publics = [];    // public buildings with positions
  const highways = [];   // polylines of tile points for traffic

  for (let i = 0; i < W * H; i++) if (rand() < 0.07) ground[i] = 'flowers';

  // ---- river (west of the city)
  const riverX = y => 26 + 4 * Math.sin(y / 14) + 2 * Math.sin(y / 5.7);
  for (let y = 0; y < H; y++) {
    const c = Math.round(riverX(y));
    for (let dx = -3; dx <= 3; dx++) {
      const x = c + dx;
      if (!inMap(x, y)) continue;
      const a = Math.abs(dx);
      ground[idx(x, y)] = a <= 1 ? 'deepwater' : a === 2 ? 'water' : 'sand';
      used[idx(x, y)] = 1;
    }
  }
  const isWater = (x, y) => inMap(x, y) && (ground[idx(x, y)] === 'water' || ground[idx(x, y)] === 'deepwater');

  // ---- city blocks
  const blocks = new Map(); // "bx,by" -> {bx,by,x0,y0}
  const bxMax = Math.ceil(CITY_RX / BX), byMax = Math.ceil(CITY_RY / BY);
  for (let by = -byMax; by <= byMax; by++) {
    for (let bx = -bxMax; bx <= bxMax; bx++) {
      const x0 = CX + bx * BX + 1, y0 = CY + by * BY + 1; // interior top-left
      const mx = x0 + 3 - CX, my = y0 + 2 - CY;
      const wobble = 1 + 0.12 * Math.sin(bx * 1.7 + by * 0.9);
      if ((mx / CITY_RX) ** 2 + (my / CITY_RY) ** 2 > wobble) continue;
      if (x0 - 1 < 0 || y0 - 1 < 0 || x0 + 6 >= W || y0 + 4 >= H) continue;
      blocks.set(bx + ',' + by, { key: bx + ',' + by, bx, by, x0, y0, dist: Math.hypot(mx / CITY_RX, my / CITY_RY), kind: 'res' });
    }
  }
  // streets around every block
  for (const b of blocks.values()) {
    for (let x = b.x0 - 1; x <= b.x0 + 6; x++) { road[idx(x, b.y0 - 1)] = 1; road[idx(x, b.y0 + 4)] = 1; }
    for (let y = b.y0 - 1; y <= b.y0 + 4; y++) { road[idx(b.x0 - 1, y)] = 1; road[idx(b.x0 + 6, y)] = 1; }
  }

  // reserved blocks: public buildings and parks
  const reserved = new Set();
  for (const p of PUBLIC) {
    if (p.village) continue;
    const key = p.block.join(',');
    const b = blocks.get(key);
    if (!b) continue;
    reserved.add(key);
    b.kind = 'public'; b.publicKey = p.key; b.unlock = p.unlock;
    for (let y = b.y0; y < b.y0 + 4; y++) for (let x = b.x0; x < b.x0 + 6; x++) {
      used[idx(x, y)] = 1;
      if (p.key === 'townhall') ground[idx(x, y)] = 'plaza';
    }
    publics.push({ key: p.key, name: p.name, unlock: p.unlock, x: (b.x0 + 3) * TILE, y: (b.y0 + 4) * TILE - 2, w: 3 });
    if (p.key === 'townhall') {
      decor.push({ key: 'fountain', x: (b.x0 + 0.9) * TILE, y: (b.y0 + 3.6) * TILE, block: key });
      decor.push({ key: 'flowerbed', x: (b.x0 + 5.2) * TILE, y: (b.y0 + 3.7) * TILE, block: key });
      decor.push({ key: 'bench', x: (b.x0 + 0.9) * TILE, y: (b.y0 + 1.6) * TILE, block: key });
      decor.push({ key: 'lamp', x: (b.x0 + 5.3) * TILE, y: (b.y0 + 1.4) * TILE, block: key, lamp: true });
    }
    if (p.key !== 'townhall') { // planters and trees around public squares
      decor.push({ key: 'oak', x: (b.x0 + 0.55) * TILE, y: (b.y0 + 1.1) * TILE, block: key, scale: 0.75 });
      decor.push({ key: 'bush', x: (b.x0 + 5.45) * TILE, y: (b.y0 + 1.0) * TILE, block: key, scale: 0.8 });
      decor.push({ key: 'bench', x: (b.x0 + 5.3) * TILE, y: (b.y0 + 3.75) * TILE, block: key, scale: 0.7 });
    }
    if (p.key === 'station') decor.push({ key: 'busstop', x: (b.x0 + 0.7) * TILE, y: (b.y0 + 3.9) * TILE, block: key });
  }
  for (const [key, b] of blocks) {
    if (reserved.has(key)) continue;
    const d = Math.hypot(b.bx, b.by);
    if (d > 2 && rand() < 0.07) { // park
      reserved.add(key);
      b.kind = 'park';
      for (let y = b.y0; y < b.y0 + 4; y++) for (let x = b.x0; x < b.x0 + 6; x++) used[idx(x, y)] = 1;
      const items = ['oak', 'pond', 'bench', 'autumn', 'bush', 'oak', 'lamp', 'flowerbed', 'pine'];
      for (let i = 0; i < 7; i++) {
        decor.push({ key: items[Math.floor(rand() * items.length)], x: (b.x0 + 0.6 + rand() * 4.8) * TILE, y: (b.y0 + 1 + rand() * 2.9) * TILE, block: key });
      }
    }
  }

  // ---- city plots: 6 per block, ordered from the centre outwards
  const cityPlots = [];
  for (const [key, b] of blocks) {
    if (reserved.has(key)) continue;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      const tx = b.x0 + c * 2, ty = b.y0 + r * 2;
      const cdist = Math.hypot((tx + 1 - CX) / CITY_RX, (ty + 1 - CY) / CITY_RY), dist = cdist + rand() * 0.05;
      // the street the resident walks on: north street for top row, south for bottom
      const streetY = r === 0 ? b.y0 - 1 : b.y0 + 4;
      cityPlots.push({ tx, ty, dist, cdist, streetY, row: r, block: key, minX: b.x0, maxX: b.x0 + 6, area: 'Город', style: cdist < 0.2 ? 'downtown' : 'city' });
      used[idx(tx, ty)] = used[idx(tx + 1, ty)] = used[idx(tx, ty + 1)] = used[idx(tx + 1, ty + 1)] = 1;
    }
  }
  cityPlots.sort((a, b) => a.dist - b.dist);

  // street furniture: lamps on block corners, trees between lots (shown once a block is built)
  for (const b of blocks.values()) {
    const k = b.key;
    decor.push({ key: 'lamp', x: (b.x0 + 0.12) * TILE, y: (b.y0 + 0.25) * TILE, lamp: true, block: k, scale: 0.8 });
    decor.push({ key: 'lamp', x: (b.x0 + 5.88) * TILE, y: (b.y0 + 3.95) * TILE, lamp: true, block: k, scale: 0.8 });
    if (b.kind === 'res') for (const fx of [2, 4]) {
      if (rand() < 0.75) decor.push({ key: rand() < 0.8 ? 'oak' : 'autumn', x: (b.x0 + fx) * TILE, y: (b.y0 + 0.3) * TILE, block: k, scale: 0.62 });
      if (rand() < 0.75) decor.push({ key: rand() < 0.8 ? 'oak' : 'bush', x: (b.x0 + fx) * TILE, y: (b.y0 + 3.98) * TILE, block: k, scale: 0.62 });
    }
    // wild nature that grows on the spot until the city reaches it
    if (b.kind !== 'public') {
      const n = 2 + Math.floor(rand() * 4);
      for (let t = 0; t < n; t++) {
        const key = ['oak', 'pine', 'bush', 'oak', 'autumn', 'rock', 'bush'][Math.floor(rand() * 7)];
        decor.push({ key, x: (b.x0 - 0.5 + rand() * 7) * TILE, y: (b.y0 + rand() * 5) * TILE, wild: k });
      }
    }
  }

  // ---- villages
  const villagePlots = VILLAGES.map(() => []);
  VILLAGES.forEach((v, vi) => {
    // main street (east-west) and a short cross street
    for (let x = v.x - 9; x <= v.x + 9; x++) if (inMap(x, v.y)) road[idx(x, v.y)] = 3;
    for (let y = v.y - 6; y <= v.y + 6; y++) if (inMap(v.x, y)) road[idx(v.x, y)] = 3;
    // market and farm buildings sit behind the house rows, around the cross street
    publics.push({ key: 'market', name: 'Рынок · ' + v.name, unlock: 0, x: (v.x - 2.6) * TILE, y: (v.y - 2.7) * TILE, w: 4, village: vi });
    publics.push({ key: 'farmhouse', name: 'Хутор · ' + v.name, unlock: 0, x: (v.x - 2.6) * TILE, y: (v.y + 6.6) * TILE, w: 4, village: vi });
    publics.push({ key: 'barn', name: 'Ферма · ' + v.name, unlock: 3, x: (v.x + 2.6) * TILE, y: (v.y + 6.2) * TILE, w: 3, village: vi });
    for (let y = v.y - 6; y <= v.y + 7; y++) for (let x = v.x - 9; x <= v.x + 9; x++) if (inMap(x, y)) used[idx(x, y)] = 1;
    decor.push({ key: 'well', x: (v.x + 2.4) * TILE, y: (v.y - 3) * TILE });
    decor.push({ key: 'signpost', x: (v.x + 0.6) * TILE, y: (v.y - 0.1) * TILE });
    // plots along both streets
    const cand = [];
    for (let dx = 2; dx <= 8; dx += 3) for (const s of [-1, 1]) {
      cand.push({ tx: v.x + s * dx - (s < 0 ? 1 : 0), ty: v.y - 2, streetY: v.y });
      cand.push({ tx: v.x + s * dx - (s < 0 ? 1 : 0), ty: v.y + 1, streetY: v.y });
    }
    for (const p of cand) {
      if (!inMap(p.tx, p.ty) || !inMap(p.tx + 1, p.ty + 1)) continue;
      if ([[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => road[idx(p.tx + a, p.ty + b)] || isWater(p.tx + a, p.ty + b))) continue;
      p.dist = Math.abs(p.tx - v.x) + rand() * 0.5;
      p.minX = v.x - 9; p.maxX = v.x + 9; p.area = v.name; p.style = 'village'; p.village = vi;
      villagePlots[vi].push(p);
    }
    villagePlots[vi].sort((a, b) => a.dist - b.dist);
    // fields around the village
    for (let f = 0; f < 6; f++) {
      const fx = v.x + Math.round((rand() - 0.5) * 30), fy = v.y + Math.round((rand() - 0.5) * 20);
      const fw = 4 + Math.floor(rand() * 5), fh = 3 + Math.floor(rand() * 4);
      const kind = rand() < 0.5 ? 'wheat' : 'farmland';
      let placedAny = false;
      for (let y = fy; y < fy + fh; y++) for (let x = fx; x < fx + fw; x++) {
        if (!inMap(x, y) || used[idx(x, y)] || road[idx(x, y)] || isWater(x, y) || ground[idx(x, y)] === 'sand') continue;
        ground[idx(x, y)] = kind; used[idx(x, y)] = 1; placedAny = true;
      }
      if (placedAny && rand() < 0.5) decor.push({ key: 'haystack', x: (fx + 0.5) * TILE, y: (fy + 0.8) * TILE });
    }
  });

  // ---- highways from each village to the city
  VILLAGES.forEach(v => {
    const path = [];
    let x = v.x, y = v.y;
    const step = (nx, ny) => {
      x = nx; y = ny; path.push([x, y]);
      if (road[idx(x, y)] === 1 && path.length > 12) return true; // reached city streets
      if (Math.abs(x - v.x) > 9 || Math.abs(y - v.y) > 6) road[idx(x, y)] = Math.max(road[idx(x, y)], 2);
      return false;
    };
    let done = false;
    const dirX = Math.sign(v.hubX - x);
    while (!done && x !== v.hubX) done = step(x + dirX, y);
    const dirY = Math.sign(CY - y);
    while (!done && Math.abs(y - CY) > 0) done = step(x, y + dirY);
    highways.push(path);
  });

  // ---- forests from noise, away from everything else
  const noise = makeNoise(rand);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (used[i] || road[i]) continue;
    const n = noise(x, y);
    const nearCity = (((x - CX) / (CITY_RX + 6)) ** 2 + ((y - CY) / (CITY_RY + 6)) ** 2) < 1;
    if (n > 0.62 && !nearCity) {
      ground[i] = 'forest';
      if (rand() < 0.55) decor.push({ key: rand() < 0.6 ? 'pine' : (rand() < 0.5 ? 'oak' : 'autumn'), x: (x + 0.5) * TILE, y: (y + 0.9) * TILE });
    } else if (!nearCity && rand() < 0.012) {
      decor.push({ key: ['oak', 'bush', 'rock', 'pine'][Math.floor(rand() * 4)], x: (x + 0.5) * TILE, y: (y + 0.9) * TILE });
    }
  }

  // ---- global plot order: mostly city, every 6th resident moves to a village
  const plots = [];
  let ci = 0;
  const vi = VILLAGES.map(() => 0);
  let vturn = 0;
  while (ci < cityPlots.length || vi.some((n, k) => n < villagePlots[k].length)) {
    const wantVillage = plots.length % 6 === 5 || ci >= cityPlots.length;
    let placed = false;
    if (wantVillage) {
      for (let t = 0; t < VILLAGES.length && !placed; t++) {
        const k = (vturn + t) % VILLAGES.length;
        if (vi[k] < villagePlots[k].length) { plots.push(villagePlots[k][vi[k]++]); vturn = k + 1; placed = true; }
      }
    }
    if (!placed && ci < cityPlots.length) plots.push(cityPlots[ci++]);
  }

  // main avenues stay visible even where the city has not grown yet (they lead to the villages)
  const avenue = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (road[idx(x, y)] === 1 && (x === CX || x === CX - 14 || x === CX + 14 || y === CY)) avenue[idx(x, y)] = 1;
  }
  return { ground, road, avenue, blocks: [...blocks.values()], decor, publics, highways, plots, W, H, TILE };
}

// Road tile choice: which neighbours are road -> sprite + rotation (quarter turns clockwise)
const BASES = { road_v: ['N', 'S'], road_corner: ['S', 'E'], road_t: ['E', 'S', 'W'], road_x: ['N', 'E', 'S', 'W'] };
const ROT = { N: 'E', E: 'S', S: 'W', W: 'N' };
export function roadPiece(n) { // n: {N,E,S,W} booleans
  const set = ['N', 'E', 'S', 'W'].filter(d => n[d]);
  const key = set.slice().sort().join();
  for (const [sprite, base] of Object.entries(BASES)) {
    if (base.length !== set.length) continue;
    let dirs = base;
    for (let k = 0; k < 4; k++) {
      if (dirs.slice().sort().join() === key) return { sprite, rot: k };
      dirs = dirs.map(d => ROT[d]);
    }
  }
  if (set.length <= 1) return { sprite: 'road_v', rot: (n.E || n.W) ? 1 : 0 };
  return { sprite: 'road_x', rot: 0 };
}

// tiny stable hash for usernames -> look
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
