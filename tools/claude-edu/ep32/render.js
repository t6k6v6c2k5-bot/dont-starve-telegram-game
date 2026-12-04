// ep32 renderer — copied from ep28/render.js (--novoice branch only; no voice in this episode).
// node render.js --novoice [--frames=a,b,c]  -> out/silent_novoice.mp4 (or QA PNGs in out/qa/)
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = require('playwright');
const DIR = __dirname, OUT = path.join(DIR, 'out'), FR = path.join(OUT, 'frames');
const FPS = 30;
const args = process.argv.slice(2);
const only = (args.find(a => a.startsWith('--frames=')) || '').replace('--frames=', '');
const Y = s => `<em>${s}</em>`;

// ---- muted version: hand-made phrase timeline, one short phrase per scene, each >= 1.8 s ----
// [scene, start, end, caption html or null]
const PH = [
  ['cover', 0.0, 2.6, null],                                        // header + sticker carry the hook
  ['chatType', 2.6, 4.6, 'Просишь Claude ' + Y('проверить плату')],
  ['run', 4.6, 6.5, 'Скилл ' + Y('kicad-happy') + ' читает схему'],
  ['findings', 6.5, 8.5, 'Нашёл ' + Y('3 проблемы') + ' до заказа'],
  ['hl1', 8.5, 10.4, 'Нет ' + Y('конденсаторов') + ' у микросхем'],
  ['hl2', 10.4, 12.3, Y('Футпринт') + ' не совпадает со схемой'],
  ['fix', 12.3, 14.2, 'Исправляешь и ' + Y('проверяешь снова')],
  ['pass', 14.2, 16.2, 'Плата ' + Y('прошла проверку')],
  ['honestA', 16.2, 18.1, Y('Честно:') + ' нужны Claude Code и KiCad'],
  ['honestB', 18.1, 20.0, 'Свою проверку ' + Y('не заменяет')],
  ['end', 20.0, 22.8, 'Напиши ' + Y('«КЛОД»') + ' в комментариях'],
];
const DUR = 22.8;
const scenes = PH.map(p => [p[0], p[1], p[0] === 'end' ? DUR + 1 : p[2]]);
const caps = PH.filter(p => p[3]).map(p => [p[3], p[1], p[0] === 'end' ? DUR + 1 : p[2]]);
const cfg = { scenes, caps, hookEnd: 2.6, stk: [[0, 2.6], [20.0, DUR + 1]] };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'timeline_novoice.json'), JSON.stringify({ DUR, phrases: PH.filter(p => p[3]).map(p => [p[3].replace(/<[^>]+>/g, ''), p[1], p[2]]), cfg }, null, 1));
console.log('NOVOICE DUR', DUR);

(async () => {
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  await pg.goto('file://' + path.join(DIR, 'demo.html'));
  await pg.evaluate(() => document.fonts.ready);
  await pg.evaluate(() => { init(); fit(); });
  const N = Math.round(DUR * FPS);
  let list = [...Array(N).keys()];
  const QA = path.join(OUT, 'qa');
  if (only) { list = only.split(',').map(Number); fs.mkdirSync(QA, { recursive: true }); }
  else { fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true }); }
  for (const f of list) {
    await pg.evaluate(([t, c]) => render(t, c), [f / FPS, cfg]);
    const file = only ? path.join(QA, `f${String(f).padStart(4, '0')}.png`) : path.join(FR, `${String(f).padStart(5, '0')}.png`);
    await pg.screenshot({ path: file });
    if (!only && f % 60 === 0) process.stdout.write(f + ' ');
  }
  await br.close();
  if (!only) {
    execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${FR}/%05d.png -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -movflags +faststart ${OUT}/silent_novoice.mp4`);
    console.log('\nsilent_novoice.mp4 ok', N, 'frames');
  }
})();
