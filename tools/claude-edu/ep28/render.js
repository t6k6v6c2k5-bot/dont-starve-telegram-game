// ep28 renderer: screen-demo style. node render.js [words.json] [--frames a,b,c]
// Reads voice word timings (tools/cartoons/words.py output), maps them onto the script tokens,
// renders demo.html frame-by-frame with Playwright, then encodes out/silent.mp4.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = require('playwright');
const DIR = __dirname, OUT = path.join(DIR, 'out'), FR = path.join(OUT, 'frames');
const FPS = 30;
const args = process.argv.slice(2);
const wordsFile = args.find(a => a.endsWith('.json')) || path.join(OUT, 'words.json');
const only = (args.find(a => a.startsWith('--frames=')) || '').replace('--frames=', '');
const NOVOICE = args.includes('--novoice');
const Y = s => `<em>${s}</em>`;
let DUR, scenes, caps, cfg;

if (NOVOICE) {
  // ---- muted version (no voice): hand-made phrase timeline, one short full phrase per scene, each >= 1.4 s ----
  // [scene, start, end, caption html or null]
  const PH = [
    ['cover', 0.0, 2.6, null],                                    // header + sticker carry the hook
    ['tools', 2.6, 4.5, Y('125 команд') + ' в бесплатной ' + Y('OBS')],
    ['config', 4.5, 6.4, 'Бесплатная программа ' + Y('obs-mcp')],
    ['term', 6.4, 8.2, 'Подключается к OBS ' + Y('за вечер')],
    ['chatType', 8.2, 10.2, 'Пишешь: ' + Y('«камера и запись»')],
    ['chatTools', 10.2, 12.2, 'Claude сам вызывает ' + Y('команды')],
    ['switch', 12.2, 14.2, 'Сцена сменилась, ' + Y('запись идёт')],
    ['honestA', 14.2, 16.0, Y('Честно:') + ' нужен Claude Desktop'],
    ['honestB', 16.0, 17.8, 'Каждая команда тратит ' + Y('лимит')],
    ['end', 17.8, 21.0, 'Напиши ' + Y('«КЛОД»') + ' в комментариях'],
  ];
  DUR = 21.0;
  scenes = PH.map(p => [p[0], p[1], p[0] === 'end' ? DUR + 1 : p[2]]);
  caps = PH.filter(p => p[3]).map(p => [p[3], p[1], p[0] === 'end' ? DUR + 1 : p[2]]);
  cfg = { scenes, caps, hookEnd: 2.6, stk: [[0, 2.6], [17.8, DUR + 1]], capOut: true };
  fs.writeFileSync(path.join(OUT, 'timeline_novoice.json'), JSON.stringify({ DUR, phrases: PH.filter(p => p[3]).map(p => [p[3].replace(/<[^>]+>/g, ''), p[1], p[2]]), cfg }, null, 1));
  console.log('NOVOICE DUR', DUR);
} else {
// ---- script tokens (voice text) ----
const tokens = fs.readFileSync(path.join(DIR, 'voice_text.txt'), 'utf8').replace(/—/g, ' ').split(/\s+/).filter(Boolean);
const SENT = [[0, 10], [11, 18], [19, 29], [30, 38], [39, 45]]; // token ranges per sentence
const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');
const W = JSON.parse(fs.readFileSync(wordsFile, 'utf8')); // [[word,start,end],...]

// sentence anchors: first word of each sentence found in whisper output, in order
const anchors = ['клод', 'открытая', 'пишешь', 'честно', 'хочешь'];
const sIdx = []; let from = 0;
for (const a of anchors) {
  let k = W.findIndex((w, i) => i >= from && norm(w[0]).startsWith(a.slice(0, 5)));
  if (k < 0) throw new Error('anchor not found: ' + a);
  sIdx.push(k); from = k + 1;
}
sIdx.push(W.length);
// per-token start/end: proportional char mapping within each sentence
const T = [];
SENT.forEach(([a, b], si) => {
  const ws = W.slice(sIdx[si], sIdx[si + 1]);
  const t0 = ws[0][1], t1 = ws[ws.length - 1][2];
  // whisper char timeline
  const wl = ws.map(w => Math.max(1, norm(w[0]).length)), wt = wl.reduce((x, y) => x + y, 0);
  const posTime = p => { // p in [0,1] of whisper chars -> time
    let acc = 0;
    for (let i = 0; i < ws.length; i++) {
      const f = wl[i] / wt;
      if (p <= acc + f || i === ws.length - 1) { const q = Math.min(1, Math.max(0, (p - acc) / f)); return ws[i][1] + q * (ws[i][2] - ws[i][1]); }
      acc += f;
    }
    return t1;
  };
  const tl = []; for (let i = a; i <= b; i++) tl.push(Math.max(1, norm(tokens[i]).length));
  const tt = tl.reduce((x, y) => x + y, 0); let acc = 0;
  for (let i = a; i <= b; i++) { const l = tl[i - a]; T[i] = [posTime(acc / tt), posTime((acc + l) / tt)]; acc += l; }
  T[a][0] = t0; T[b][1] = t1;
});

const st = i => T[i][0], en = i => T[i][1];
const lastEnd = en(45);
DUR = Math.min(20, +(lastEnd + 0.9).toFixed(2));
const lead = 0.08;

// ---- scenes ----
const cut = i => Math.max(0, st(i) - lead);
scenes = [
  ['cover', 0, Math.max(2.8, cut(8))],
  ['tools', Math.max(2.8, cut(8)), cut(11)],
  ['config', cut(11), cut(13)],
  ['term', cut(13), cut(19)],
  ['chatType', cut(19), cut(23)],
  ['chatTools', cut(23), cut(28)],
  ['switch', cut(28), cut(30)],
  ['honestA', cut(30), cut(34)],
  ['honestB', cut(34), cut(39)],
  ['end', cut(39), DUR + 1],
];
// ---- kinetic captions: [html, firstTok, lastTok] ----
const chunks = [
  ['Claude ведёт', 0, 1], ['твой стрим', 2, 3], [Y('125') + ' команд', 4, 7], ['в бесплатной ' + Y('OBS'), 8, 10],
  ['Открытая программа', 11, 12], ['подключает к ' + Y('OBS'), 13, 16], [Y('за вечер'), 17, 18],
  ['Пишешь:', 19, 19], [Y('«камера и запись»'), 20, 22], ['он сам переключает', 23, 25], ['сцену и ' + Y('жмёт запись'), 26, 29],
  [Y('Честно:'), 30, 30], ['нужен Claude Desktop', 31, 33], ['каждая команда', 34, 36], ['тратит ' + Y('лимит'), 37, 38],
  ['Хочешь так же?', 39, 41], ['Напиши ' + Y('«КЛОД»'), 42, 43], [Y('в комментариях'), 44, 45],
];
caps = chunks.map((c, i) => [c[0], Math.max(0, st(c[1]) - 0.04), i + 1 < chunks.length ? Math.max(0, st(chunks[i + 1][1]) - 0.04) : DUR + 1]);
cfg = { scenes, caps, hookEnd: scenes[0][2], stk: [[0, scenes[0][2]], [cut(39), DUR + 1]] };
fs.writeFileSync(path.join(OUT, 'timeline.json'), JSON.stringify({ DUR, tokens: tokens.map((t, i) => [t, +st(i).toFixed(2), +en(i).toFixed(2)]), cfg }, null, 1));
console.log('DUR', DUR, 'CTA(Хочешь)', st(39).toFixed(2));
console.log(scenes.map(s => `${s[0]} ${s[1].toFixed(2)}-${s[2].toFixed(2)} (${(s[2] - s[1]).toFixed(2)}s)`).join('\n'));
}

(async () => {
  const toolNames = fs.readFileSync(path.join(DIR, 'tool_names.txt'), 'utf8').split('\n').filter(Boolean);
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  await pg.goto('file://' + path.join(DIR, 'demo.html'));
  await pg.evaluate(() => document.fonts.ready);
  await pg.evaluate(n => { init(n); fit(); }, toolNames);
  const N = Math.round(DUR * FPS);
  let list = [...Array(N).keys()];
  const QA = path.join(OUT, NOVOICE ? 'qa3' : 'qa');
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
    execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${FR}/%05d.png -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -movflags +faststart ${OUT}/${NOVOICE ? 'silent_novoice' : 'silent'}.mp4`);
    console.log('\nsilent.mp4 ok', N, 'frames');
  }
})();
