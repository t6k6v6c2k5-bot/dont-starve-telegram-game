const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:8790/public/index.html?map=/build/map/&hq=1&x=14400&y=23700&z=8`);
  await p.waitForFunction(() => window.__city, null, { timeout: 30000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => window.__city.shopScene.open({ id: 'w12345' })); await p.waitForTimeout(2500);
  await p.screenshot({ path: process.env.S + '/shop1.png' });
  await p.evaluate(() => window.__city.shopScene.open && 0); 
  await b.close();
})();
