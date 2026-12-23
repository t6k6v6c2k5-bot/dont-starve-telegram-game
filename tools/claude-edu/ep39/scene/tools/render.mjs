// Offline frame-by-frame render (skill: offline-render.md, simplified for a CPU/SwiftShader box): step mode, exactly 1/FPS
// of reel time per frame, one sub-frame per frame + the reprojection motion blur, PNG per frame, resumable.
// usage: node render.mjs outDir f0 f1 [W] [H] [fps] [query]
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(import.meta.dirname, '..');
const [out, F0, F1, W = '540', H = '960', FPS = '30', extra = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('[pageerror] ' + e.message));
await page.route('http://app.local/**', (r) => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(root, 'dist/index.html')) }));
await page.route('https://cdn.jsdelivr.net/npm/three@0.187.0/build/**', (r) => { const f = r.request().url().split('/build/')[1]; r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(root, 'node_modules/three/build', f)) }); });
const t0 = Date.now();
await page.goto(`http://app.local/?w=${W}&h=${H}&` + extra);
await page.waitForFunction('window.__shotReady || window.__shotError', null, { timeout: 900000 });
const err = await page.evaluate('window.__shotError || null'); if (err) { console.log('[shotError] ' + err); process.exit(1); }
const dt = 1 / +FPS;
// pre-roll: start a few frames early (inside the same shot) so motion blur and the streak smoothing have history
const pre = Math.max(0, +F0 - 3);
await page.evaluate((t) => window.__seek(t), pre * dt);
let f = pre;
await page.evaluate(() => window.__step(0));
for (; f <= +F1; f++) {
  const url = await page.evaluate((d) => window.__grab(d), f === pre ? 0 : dt);
  if (f >= +F0) fs.writeFileSync(path.join(out, 'f' + String(f).padStart(4, '0') + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  if (f % 30 === 0) console.log('frame', f, 'T', (await page.evaluate('window.__T()')).toFixed(3), ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
console.log('done', F0, F1, ((Date.now() - t0) / 1000).toFixed(0) + 's');
await browser.close();
