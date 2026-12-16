const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch:true, isMobile:true, deviceScaleFactor:2 });
  p.on('pageerror', e => console.log('ERR', e.message));
  let member = false, player = null;
  await p.route('https://telegram.org/**', r => r.fulfill({ contentType: 'text/javascript', body: `window.Telegram={WebApp:{initData:'user=%7B%22id%22%3A1%7D&hash=x',initDataUnsafe:{user:{id:1,first_name:'Влад'}},ready(){},expand(){},openTelegramLink(u){},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}}}` }));
  await p.route('**/api/config', r => r.fulfill({ json: { tg: true, channel: 'https://t.me/pixelkr', bot: 'pixelkr_bot' } }));
  await p.route('**/api/state', r => r.fulfill({ json: { pop: 0, budget: 0, residents: [], events: [], players: player ? [{ n: player.name, look: player.look, h: player.home, t: Date.now() }] : [] } }));
  await p.route('**/api/me', r => r.fulfill({ json: { configured: true, member, channel: 'https://t.me/pixelkr', player } }));
  await p.route('**/api/me/save', async r => { const d = JSON.parse(r.request().postData()); player = { name: d.name, look: d.look, home: d.home || (player && player.home), joined: Date.now() }; r.fulfill({ json: { ok: true, player } }); });
  for (const [x,y,z,n] of [[14400,23700,8,'c8']]) {
    await p.goto(`http://127.0.0.1:8790/public/index.html?map=/build/map/&hq=1&time=night&x=${x}&y=${y}&z=${z}`);
    await p.waitForFunction(() => window.__city, null, { timeout: 30000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => window.__city.renderReady(8000)); await p.waitForTimeout(1500);
    await p.screenshot({ path: process.env.S + '/cur_'+n+'.png' });
  }
  await p.click('#mebtn'); await p.waitForTimeout(300);
  member = true; await p.click('#join-check'); await p.waitForTimeout(600);
  await p.click('#join-next'); await p.waitForTimeout(1500);
  await p.evaluate(() => window.__city.renderReady(8000));
  await p.evaluate(([a, b]) => window.__city.tap(a, b), [350,360]); await p.waitForTimeout(800);
  await p.click('#settle-go'); await p.waitForTimeout(4500); await p.evaluate(() => window.__city.renderReady(8000));
  await p.waitForTimeout(2000); await p.click('#card-close'); await p.waitForTimeout(1500);
  await p.screenshot({ path: process.env.S + '/cur_player.png' });
  await p.click('#ctl-go'); await p.waitForTimeout(3500); await p.evaluate(() => { window.__city.cam.z = 12; }); await p.waitForTimeout(1500);
  await p.screenshot({ path: process.env.S + '/walkn1.png' });
  await p.evaluate(() => window.__city.tap(200, 600)); await p.waitForTimeout(700);
  await p.screenshot({ path: process.env.S + '/walkn2.png' });
  await b.close(); })();
