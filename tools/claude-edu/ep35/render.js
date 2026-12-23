// ep35 renderer (ep34 light design, YouTube Shorts без съёмок / MoneyPrinterTurbo). Copied from ep34/render.js.
//   node render.js out/words.json                      -> out/frames -> out/silent.mp4 + out/timeline.json   (finish.sh)
//   node render.js out/est_words.json --tag=preview    -> out/silent_preview.mp4 + out/timeline_preview.json (no voice yet)
//   node render.js out/est_words.json --tag=preview --frames=0,90,...  -> PNGs into out/qa/
// words.json = tools/cartoons/words.py output [[word,start,end],...]; mapped onto voice_text.txt tokens per sentence.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { chromium } = require('playwright');
const DIR = __dirname, OUT = path.join(DIR, 'out');
const FPS = 30;
const args = process.argv.slice(2);
const wordsFile = args.find(a => a.endsWith('.json')) || path.join(OUT, 'words.json');
const only = (args.find(a => a.startsWith('--frames=')) || '').replace('--frames=', '');
const TAG = (args.find(a => a.startsWith('--tag=')) || '').replace('--tag=', '');
const FR = path.join(OUT, TAG ? 'frames_' + TAG : 'frames');

// ---- script tokens (voice text) ----
const tokens = fs.readFileSync(path.join(DIR, 'voice_text.txt'), 'utf8').replace(/—/g, ' ').split(/\s+/).filter(Boolean);
if (tokens.length !== 47) throw new Error('voice_text.txt changed: ' + tokens.length + ' tokens (expected 47) - update SENT/chunks');
const SENT = [[0, 9], [10, 16], [17, 24], [25, 28], [29, 38], [39, 46]]; // token ranges per sentence
const anchors = [null, ['откр'], ['сам', 'пиш'], ['сцен', 'мож'], ['чест'], ['напи']]; // first word(s) of sentences 2..6 in whisper output
const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');
const spokenLen = w => Math.max(1, norm(w).replace(/[0-9]/g, 'xxxx').length); // "55"/"10" from whisper ~ spoken length
const W = JSON.parse(fs.readFileSync(wordsFile, 'utf8')).filter(w => norm(w[0]).length); // [[word,start,end],...]

// sentence anchors in whisper output (fallback: proportional position if a word was misheard)
const totalChars = tokens.reduce((s, t) => s + spokenLen(t), 0);
const sIdx = [0]; let from = 1;
for (let si = 1; si < SENT.length; si++) {
  let k = W.findIndex((w, i) => i >= from && anchors[si].every((a, j) => W[i + j] && norm(W[i + j][0]).startsWith(a)));
  if (k < 0) {
    const before = tokens.slice(0, SENT[si][0]).reduce((s, t) => s + spokenLen(t), 0);
    k = Math.max(from, Math.round(W.length * before / totalChars));
    console.warn('anchor not found, estimated:', anchors[si], '->', k, W[k] && W[k][0]);
  }
  sIdx.push(k); from = k + 1;
}
sIdx.push(W.length);
// per-token start/end: proportional char mapping within each sentence
const T = [];
SENT.forEach(([a, b], si) => {
  const ws = W.slice(sIdx[si], sIdx[si + 1]);
  const t0 = ws[0][1], t1 = ws[ws.length - 1][2];
  const wl = ws.map(w => spokenLen(w[0])), wt = wl.reduce((x, y) => x + y, 0);
  const posTime = p => {
    let acc = 0;
    for (let i = 0; i < ws.length; i++) {
      const f = wl[i] / wt;
      if (p <= acc + f || i === ws.length - 1) { const q = Math.min(1, Math.max(0, (p - acc) / f)); return ws[i][1] + q * (ws[i][2] - ws[i][1]); }
      acc += f;
    }
    return t1;
  };
  const tl = []; for (let i = a; i <= b; i++) tl.push(spokenLen(tokens[i]));
  const tt = tl.reduce((x, y) => x + y, 0); let acc = 0;
  for (let i = a; i <= b; i++) { const l = tl[i - a]; T[i] = [posTime(acc / tt), posTime((acc + l) / tt)]; acc += l; }
  T[a][0] = t0; T[b][1] = t1;
});

const st = i => T[i][0], en = i => T[i][1];
const DUR = +(en(46) + 1.0).toFixed(2);
const lead = 0.08;
const cut = i => Math.max(0, st(i) - lead);

// ---- scenes (one per voice beat) ----
const hookEnd = Math.max(2.8, cut(10));
const scenes = [
  ['hook', 0, hookEnd],            // «Канал на Ютубе без съёмок: пишешь тему, получаешь готовый шортс.»
  ['repo', hookEnd, cut(17)],      // «Открытый код, сто сорок семь тысяч звёзд.»
  ['feat', cut(17), cut(25)],      // «Сам пишет сценарий, озвучивает, подбирает видео и субтитры.»
  ['llm', cut(25), cut(29)],       // «Сценарий может писать Клод.»
  ['honest', cut(29), cut(39)],    // «Честно: нужен бесплатный ключ Пексельс, а за Клод платишь сам.»
  ['cta', cut(39), DUR + 1],       // «Напиши «Клод» в комментариях — пришлю ссылку и инструкцию.»
];
const s0 = n => scenes.find(s => s[0] === n)[1];
const marks = {
  hook: { topic: st(5), done: st(7) },
  repo: { stamp: st(11) - s0('repo'), cnt: st(12) - s0('repo'), cntEnd: st(16) - s0('repo') },
  feat: { f0: st(19) - s0('feat'), f1: st(20) - s0('feat'), f2: st(21) - s0('feat'), f3: st(23) - s0('feat') },
  llm: { pick: st(28) - s0('llm') },
  honest: { h2: st(34) - s0('honest') },
};
// ---- karaoke captions: chunks of [displayWord, tokenIndex]; Latin names on screen, Cyrillic in TTS ----
const E = s => `<b style="font-weight:900">${s}</b>`;
const chunks = [
  [['Открытый', 10], ['код,', 11]],
  [['147', 12], ['тысяч', 15], ['звёзд', 16]],
  [['Сам', 17], ['пишет', 18], ['сценарий,', 19]],
  [['озвучивает,', 20]],
  [['подбирает', 21], ['видео', 22]],
  [['и', 23], ['субтитры', 24]],
  [['Сценарий', 25], ['может', 26], ['писать', 27], ['Claude', 28]],
  [['Честно:', 29], ['нужен', 30], ['бесплатный', 31]],
  [['ключ', 32], ['Pexels,', 33]],
  [['а', 34], ['за', 35], ['Claude', 36]],
  [['платишь', 37], ['сам', 38]],
  [['Напиши', 39], ['«КЛОД»', 40]],
  [['в', 41], ['комментариях', 42]],
  [['пришлю', 43], ['ссылку', 44], ['и', 45], ['инструкцию', 46]],
];
const caps = chunks.map((c, i) => ({
  w: c.map(([h, k]) => [E(h), Math.max(0, st(k) - 0.04), en(k)]),
  a: Math.max(0, st(c[0][1]) - 0.06),
  b: i + 1 < chunks.length ? Math.max(0, st(chunks[i + 1][0][1]) - 0.06) : DUR + 1,
}));
const cfg = { scenes, caps, hookEnd, stk: [[0, hookEnd], [cut(39), DUR + 1]], marks };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, TAG ? `timeline_${TAG}.json` : 'timeline.json'),
  JSON.stringify({ DUR, CTA: +st(39).toFixed(2), tokens: tokens.map((t, i) => [t, +st(i).toFixed(2), +en(i).toFixed(2)]), cfg }, null, 1));
console.log('DUR', DUR, 'CTA(Напиши)', st(39).toFixed(2));
console.log(scenes.map(s => `${s[0]} ${s[1].toFixed(2)}-${Math.min(s[2], DUR).toFixed(2)} (${(Math.min(s[2], DUR) - s[1]).toFixed(2)}s)`).join('\n'));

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
    const name = TAG ? `silent_${TAG}` : 'silent';
    execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${FR}/%05d.png -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -movflags +faststart ${OUT}/${name}.mp4`);
    console.log(`\n${name}.mp4 ok`, N, 'frames');
  }
})();
