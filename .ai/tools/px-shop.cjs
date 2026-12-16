// Run from the worktree root. Fulfil local app requests from disk, including an offline wallet.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 4, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url()), file = url.pathname;
      if (url.hostname !== 'localhost') return route.abort();
      if (file.startsWith('/api/')) return route.fulfill({ json: file === '/api/flat/get' ? { coins: 300 } : {} });
      const path = resolve('city' + file);
      return /^\/(public|build\/map)\//.test(file) && existsSync(path) ? route.fulfill({ path }) : route.abort();
    });
    const open = async id => {
      await page.evaluate(id => window.__city.shopScene.open({ id }), id);
      await page.locator('#shop canvas').waitFor({ state: 'visible' });
      await page.waitForTimeout(600);
    };
    for (const time of ['day', 'night']) {
      await page.goto('http://localhost/public/index.html?map=/build/map/&hq=1&x=14400&y=23700&z=8&time=' + time);
      await page.waitForFunction(() => window.__city);
      await open('w12345');
      const canvas = await page.locator('#shop canvas').boundingBox();
      assert.equal(canvas.width, 390);
      const name = '.ai/mock/shop_' + time;
      await page.screenshot({ path: name + '.png', scale: 'css' });
      for (const [key, x, y, width, height] of [['till', 118, 466, 126, 120], ['shelf', 25, 172, 162, 92]]) {
        await page.screenshot({ path: name + '_' + key + '_4x.png', clip: { x: canvas.x + x, y: canvas.y + y, width, height } });
      }
      await page.locator('#shop .close').tap();
      await page.locator('#shop').waitFor({ state: 'hidden' });
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
