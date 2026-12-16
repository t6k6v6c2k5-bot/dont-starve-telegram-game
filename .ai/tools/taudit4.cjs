const { chromium } = require('playwright');
(async () => {
  const [x, y] = process.argv.slice(2).map(Number);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch:true, isMobile:true, deviceScaleFactor:2 });
  p.on('pageerror', e => console.log('ERR', e.message));
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  let member = false, player = null;
  await p.route('https://telegram.org/**', r => r.fulfill({ contentType: 'text/javascript', body: `window.Telegram={WebApp:{initData:'user=%7B%22id%22%3A1%7D&hash=x',initDataUnsafe:{user:{id:1,first_name:'Влад'}},ready(){},expand(){},openTelegramLink(u){console.log('open',u)},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}}}` }));
  await p.route('**/api/config', r => r.fulfill({ json: { tg: true, channel: 'https://t.me/pixelkr', bot: 'pixelkr_bot' } }));
  await p.route('**/api/state', r => r.fulfill({ json: { pop: 0, budget: 0, residents: [], events: [], players: player ? [{ n: player.name, look: player.look, h: player.home, t: Date.now() }] : [] } }));
  await p.route('**/api/me', r => r.fulfill({ json: { configured: true, member, channel: 'https://t.me/pixelkr', player } }));
  await p.route('**/api/me/save', async r => { const d = JSON.parse(r.request().postData()); player = { name: d.name, look: d.look, home: d.home || (player && player.home), joined: Date.now() }; console.log('SAVE', JSON.stringify(d.home)); r.fulfill({ json: { ok: true, player } }); });
  await p.goto(`http://127.0.0.1:8790/public/index.html?map=/build/map/&hq=1&time=day&x=${x}&y=${y}&z=5`);
  await p.waitForFunction(() => window.__city, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  await p.click('#mebtn'); await p.waitForTimeout(300);
  await p.screenshot({ path: process.env.S + '/j1.png' });
  member = true; await p.click('#join-check'); await p.waitForTimeout(600);
  await p.screenshot({ path: process.env.S + '/j2.png' });
  await p.click('#join-next'); await p.waitForTimeout(1500);
  await p.evaluate(() => window.__city.renderReady(8000));
  await p.evaluate(([a, b]) => window.__city.tap(a, b), [+(process.argv[4] || 210), +(process.argv[5] || 410)]);
  await p.waitForTimeout(800);
  await p.screenshot({ path: process.env.S + '/j3.png' });
  const ok = await p.evaluate(() => !document.getElementById('hcard-settle').hidden && !document.getElementById('settle-go').disabled);
  console.log('settle', ok, await p.evaluate(() => document.getElementById('settle-msg').textContent));
  if (ok) { await p.click('#settle-go'); await p.waitForTimeout(4500); await p.evaluate(() => window.__city.renderReady(8000)); await p.screenshot({ path: process.env.S + '/j4.png' }); }
  await p.waitForTimeout(3000); await p.screenshot({ path: process.env.S + '/j5.png' }); await p.click('#card-close'); await p.waitForTimeout(800); await p.screenshot({ path: process.env.S + '/j6.png' }); await p.click('#ctl-home'); await p.waitForTimeout(2500); console.log('athome', await p.evaluate(()=>document.body.classList.contains('athome')));
  const shot = async (name) => { const box = await p.evaluate(() => { const h = window.__city.homeScene, a = h.av; return { x: h.ox + (a.x + 0.5) * 14 * h.s, y: h.oy + (a.y + 0.8) * 14 * h.s }; });
    await p.screenshot({ path: process.env.S + '/au/' + name + '.png', clip: { x: Math.max(0, Math.min(390 - 240, box.x - 120)), y: Math.max(0, box.y - 200), width: 240, height: 260 } }); };
  const n = await p.evaluate(() => window.__city.homeScene.p.items.length);
  for (let i = 0; i < n; i++) {
    const code = await p.evaluate(i => window.__city.homeScene.p.items[i][0], i);
    // stand right behind it (the row above its footprint), and at its sides
    const spots = await p.evaluate(i => { const h = window.__city.homeScene, it = h.p.items[i], sz = h.p.items && window.__city.homeScene; const out = [];
      const C = h.constructor; const [x, y] = [it[1], it[2]]; for (let dx = -1; dx <= 4; dx++) for (const dy of [-1, 0, 1]) { const cx = x + dx, cy = y + dy; if (h.free(cx, cy)) out.push([cx, cy]); } return out.slice(0, 3); }, i);
    let k = 0;
    for (const [cx, cy] of []) {
      await p.evaluate(([cx, cy]) => { const h = window.__city.homeScene; h.stand(); h.path = null; const a = h.av; a.x = cx; a.y = cy; a.dir = 'down'; a.step = 0; }, [cx, cy]);
      await p.waitForTimeout(250); await shot(`${String(i).padStart(2,'0')}_${code}_b${k++}`);
    }
    const used = await p.evaluate(i => { const h = window.__city.homeScene, it = h.p.items[i]; if (!['sofa','chair','stool','bed','bath','table','desk','tv'].includes(it[0])) return false; h.stand(); h.use(it); return true; }, i);
    if (used) { await p.waitForTimeout(6000); await shot(`${String(i).padStart(2,'0')}_${code}_use`); }
  }
  await b.close();
})();
