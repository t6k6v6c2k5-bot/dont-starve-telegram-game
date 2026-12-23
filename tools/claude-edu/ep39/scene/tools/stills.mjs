// usage: node stills.mjs outPrefix "t1,t2,..." [W] [H] [query]   -> PNG per time + a contact sheet (one page load)
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const sharp = require('sharp');
const root = path.resolve(import.meta.dirname, '..');
const [out, times, W = '540', H = '960', extra = ''] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (!/GPU stall|Automatic fallback/.test(t)) logs.push('[' + m.type() + '] ' + t.slice(0, 400)); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
await page.route('http://app.local/**', (r) => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(root, 'dist/index.html')) }));
await page.route('https://cdn.jsdelivr.net/npm/three@0.187.0/build/**', (r) => { const f = r.request().url().split('/build/')[1]; r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(root, 'node_modules/three/build', f)) }); });
const t0 = Date.now();
await page.goto(`http://app.local/?w=${W}&h=${H}&` + extra);
await page.waitForFunction('window.__shotReady || window.__shotError', null, { timeout: 900000 });
const err = await page.evaluate('window.__shotError || null'); if (err) { console.log('[shotError] ' + err); console.log(logs.join('\n')); process.exit(1); }
console.log('boot', ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(await page.evaluate('window.__info')));
const files = [];
for (const tt of times.split(',').map(Number)) {
  const t1 = Date.now();
  await page.evaluate((t) => window.__seek(Math.max(0, t - 2 / 30)), tt);
  await page.evaluate(() => window.__step(0));
  await page.evaluate(() => window.__step(1 / 30));
  const url = await page.evaluate(() => window.__grab(1 / 30));
  const f = `${out}_${tt.toFixed(2)}.png`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); files.push([f, tt.toFixed(2)]);
  console.log('t', tt, ((Date.now() - t1) / 1000).toFixed(1) + 's');
}
console.log(logs.slice(0, 15).join('\n'));
await browser.close();
const tw = 300, th = Math.round(tw * H / W), cols = Math.min(files.length, 6), rows = Math.ceil(files.length / cols), comps = [];
for (let i = 0; i < files.length; i++) {
  comps.push({ input: await sharp(files[i][0]).resize(tw, th).toBuffer(), left: (i % cols) * tw, top: Math.floor(i / cols) * (th + 20) + 20 });
  comps.push({ input: Buffer.from(`<svg width="${tw}" height="20"><rect width="100%" height="100%" fill="#000"/><text x="6" y="15" font-family="monospace" font-size="13" fill="#fff">${files[i][1]}</text></svg>`), left: (i % cols) * tw, top: Math.floor(i / cols) * (th + 20) });
}
await sharp({ create: { width: cols * tw, height: rows * (th + 20), channels: 3, background: '#000' } }).composite(comps).jpeg({ quality: 88 }).toFile(out + '_sheet.jpg');
