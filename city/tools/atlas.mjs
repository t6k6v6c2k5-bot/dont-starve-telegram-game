// From city/: node tools/atlas.mjs --bbox 14000,23000,14600,24000 --step 150 --zoom 2 [--night]
// Start python3 -m http.server 8790 in city/ first. --dry-run only counts the frames.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { contains, geo, meta, tiles } from './map-offline.mjs';

const { values: opts } = parseArgs({ options: {
  bbox: { type: 'string' }, step: { type: 'string' }, zoom: { type: 'string' },
  night: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, out: { type: 'string' }
} });
const zoom = Number(opts.zoom ?? 2), step = Number(opts.step ?? Math.floor(390 / zoom));
const box = opts.bbox === undefined ? [0, 0, meta.w, meta.h] : opts.bbox.split(/[, ]+/).map(Number);
const [x0, y0, x1, y1] = box;
if (box.length !== 4 || !box.every(Number.isFinite) || x0 < 0 || y0 < 0 || x1 < x0 || y1 < y0 ||
    x1 > meta.w || y1 > meta.h || !(zoom >= 0.02 && zoom <= 12) || !Number.isFinite(step) || step < 1)
  throw Error('Expected --bbox x0,y0,x1,y1 (map metres, inclusive centres), --step >= 1 and --zoom 0.02..12');

const cells = new Map(), hw = 195 / zoom, hh = 422 / zoom;
const grid = (a, lo, hi, max) => [Math.max(0, Math.ceil((lo - a) / step)), Math.floor((Math.min(hi, max) - a) / step)];
// Clip each edge to the camera rectangle (including segments crossing it with both ends outside).
function crosses(p, x, y, closed) {
  for (let i = closed ? 0 : 2, j = closed ? p.length - 2 : 0; i < p.length; j = i, i += 2) {
    const ax = p[j] - x, ay = p[j + 1] - y, dx = p[i] - p[j], dy = p[i + 1] - p[j + 1];
    if ((!dx && Math.abs(ax) > hw) || (!dy && Math.abs(ay) > hh)) continue;
    const u = dx ? (-hw - ax) / dx : 0, v = dx ? (hw - ax) / dx : 1;
    const s = dy ? (-hh - ay) / dy : 0, t = dy ? (hh - ay) / dy : 1;
    if (Math.max(0, Math.min(u, v), Math.min(s, t)) <= Math.min(1, Math.max(u, v), Math.max(s, t))) return true;
  }
  return false;
}
function mark([l, t, r, b], hit) {
  const [i0, i1] = grid(x0, l - hw, r + hw, x1), [j0, j1] = grid(y0, t - hh, b + hh, y1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const key = j * (meta.w + 1) + i;
    if (cells.has(key)) continue;
    const x = +(x0 + i * step).toFixed(3), y = +(y0 + j * step).toFixed(3);
    if (!hit || hit(x, y)) cells.set(key, { x, y });
  }
}
const features = new Set(['park', 'market', 'pitch', 'play', 'school']);
const props = new Set(['church', 'memorial', 'tram_stop', 'bus_stop', 'headframe', 'tvtower', 'aircraft',
  'fountain', 'chimney', 'cooling', 'fuel', 'kiosk', 'shop', 'cafe', 'pharmacy', 'play', 'mast']);
for await (const { tile } of tiles()) {
  for (const a of [...tile.blds, ...tile.areas.filter(a => features.has(a.cls))])
    mark(a.bb, (x, y) => contains(a, x, y) || a.rings.some(p => crosses(p, x, y, true)));
  for (const p of tile.pts) if (props.has(p.kind)) mark([p.x, p.y, p.x, p.y]);
  for (const line of [...tile.roads, ...tile.rails]) if (line.flags & 1) {
    const p = line.pts;
    for (let i = 2; i < p.length; i += 2) {
      const a = p[i - 2], b = p[i - 1], c = p[i], d = p[i + 1];
      mark([Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)], (x, y) => crosses(p, x, y, false));
    }
  }
}
const time = opts.night ? 'night' : 'day', out = opts.out || 'out/atlas', index = join(out, 'index.html');
console.log(`${cells.size} frames, ${time}, z=${zoom}, step=${step} m`);
if (opts['dry-run']) process.exit(0);

mkdirSync(out, { recursive: true });
writeFileSync(index, `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Mini KR · Атлас</title><style>body{font:16px system-ui;background:#19202c;color:white}a{color:#aadeff}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}article{padding:6px}
img{width:100%;height:auto;display:block;margin-bottom:6px}</style>
<h1>Кривой Рог · ${opts.night ? 'Ночь' : 'День'}</h1>
<p>Шаг ${step} м · масштаб ${zoom} px/м · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a></p><main>\n`);
if (cells.size) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    // The standalone map does not need the external Telegram SDK.
    await page.route(/^https?:\/\/(?!127\.0\.0\.1:8790\/)/, route => route.abort());
    let n = 0;
    for (const { x, y } of [...cells.values()].sort((a, b) => a.y - b.y || a.x - b.x)) {
      const png = `${x}_${y}.png`, { lat, lon } = geo(x, y);
      const url = `http://127.0.0.1:8790/public/index.html?map=/build/map/&hq=1&time=${time}&x=${x}&y=${y}&z=${zoom}`;
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__city?.renderReady && !document.getElementById('loading'));
      const pending = await page.evaluate(async () => {
        await window.__city.renderReady(8000);
        if (window.__city.pending()) await window.__city.renderReady(8000);
        return window.__city.pending();
      });
      if (pending) throw Error('Map tiles still missing at ' + url);
      await page.screenshot({ path: join(out, png) });
      appendFileSync(index, `<article><a href="${png}"><img loading="lazy" width="390" height="844" src="${png}" alt="${x}, ${y}"></a>
<b>${x}, ${y}</b> · <a href="https://www.openstreetmap.org/#map=18/${lat}/${lon}">OSM</a> · <a href="https://www.google.com/maps/@${lat},${lon},120m/data=!3m1!1e3">Google Maps</a><br>${lat}, ${lon}</article>\n`);
      console.log(`${++n}/${cells.size} ${png}`);
    }
  } finally { await browser.close(); }
}
appendFileSync(index, '</main></html>\n');
