const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 1200 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:8790/public/assets/px/furn/meta.json');
  const data = await p.evaluate(async () => {
    const I = await import('/public/kr/interior.js'); await I.loadFurn('?v=t', '/public/assets/px/furn/');
    const out = [];
    const cfg = [[11,2],[23,3],[37,1],[41,2],[58,3],[77,2],[90,1],[123,3]];
    for (const [seed, rooms] of cfg) {
      const pl = I.flatPlan(seed, { rooms, month: 12, floor: 3, levels: 5 });
      const c = document.createElement('canvas'); c.width = 700; c.height = 560;
      const g = c.getContext('2d'); g.fillStyle = '#222'; g.fillRect(0, 0, 700, 560);
      I.drawFlat(g, pl, {});
      out.push({ url: c.toDataURL(), items: pl.items.map(a => a.join(',')).join(' ') });
    }
    return out;
  });
  const fs = require('fs');
  data.forEach((d, i) => { fs.writeFileSync(process.env.S + '/flat' + i + '.png', Buffer.from(d.url.split(',')[1], 'base64')); console.log(i, d.items); });
  await b.close();
})();
