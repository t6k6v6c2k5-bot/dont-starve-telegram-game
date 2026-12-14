// Bake the overview raster tiles of the map with the real renderer in headless Chromium.
//   node tools/bake-map.cjs http://127.0.0.1:8790/public/index.html?map=/build/map/ build/map
// Writes <out>/r/2/<i>_<j>.webp (2 m per pixel, 512 px tiles) and adds them to meta.json;
// coarser levels are made from these by tools/raster_pyramid.py.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const [url, out, mppArg = '2'] = process.argv.slice(2);
  const mpp = +mppArg;
  const meta = JSON.parse(fs.readFileSync(path.join(out, 'meta.json'), 'utf8'));
  const span = 512 * mpp, nx = Math.ceil(meta.w / span), ny = Math.ceil(meta.h / span);
  const dir = path.join(out, 'r', String(mpp)); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 600, height: 600 } });
  p.on('pageerror', e => console.error('pageerror', e.message));
  await p.goto(url + (url.includes('?') ? '&' : '?') + 'bake=1&snow=0');
  await p.waitForFunction(() => window.__city && window.__city.bakeTile, null, { timeout: 60000 });
  const tiles = [];
  const t0 = Date.now();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const data = await p.evaluate(([m, a, c]) => window.__city.bakeTile(m, a, c), [mpp, i, j]);
    fs.writeFileSync(path.join(dir, `${i}_${j}.webp`), Buffer.from(data.split(',')[1], 'base64'));
    tiles.push([i, j]);
    if (tiles.length % 50 === 0) console.log(tiles.length, '/', nx * ny, Math.round((Date.now() - t0) / 1000) + 's');
  }
  await b.close();
  console.log('done', tiles.length);
})();
