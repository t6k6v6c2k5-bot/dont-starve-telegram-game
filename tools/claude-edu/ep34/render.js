// ep34 renderer (ep33 light design, Telegram agent / NanoClaw). Copied from ep33/render.js.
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
if (tokens.length !== 50) throw new Error('voice_text.txt changed: ' + tokens.length + ' tokens (expected 50) - update SENT/chunks');
const SENT = [[0, 8], [9, 16], [17, 24], [25, 31], [32, 41], [42, 49]]; // token ranges per sentence
const anchors = [null, 'внут', 'ищет', 'бота', 'чест', 'напи']; // first word of sentences 2..5 in whisper output
const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');
const spokenLen = w => Math.max(1, norm(w).replace(/[0-9]/g, 'xxxx').length); // "55"/"10" from whisper ~ spoken length
const W = JSON.parse(fs.readFileSync(wordsFile, 'utf8')).filter(w => norm(w[0]).length); // [[word,start,end],...]

// sentence anchors in whisper output (fallback: proportional position if a word was misheard)
const totalChars = tokens.reduce((s, t) => s + spokenLen(t), 0);
const sIdx = [0]; let from = 1;
for (let si = 1; si < SENT.length; si++) {
  let k = W.findIndex((w, i) => i >= from && norm(w[0]).startsWith(anchors[si]));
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
const DUR = +(en(49) + 1.0).toFixed(2);
const lead = 0.08;
const cut = i => Math.max(0, st(i) - lead);

// ---- scenes (one per voice beat) ----
const hookEnd = Math.max(2.8, cut(9));
const scenes = [
  ['hook', 0, hookEnd],            // «Свой ИИ-агент в Телеграме: сам пишет тебе по утрам.»
  ['repo', hookEnd, cut(17)],      // «Внутри Клод, открытый код, тридцать одна тысяча звёзд.»
  ['feat', cut(17), cut(25)],      // «Ищет в интернете, помнит тебя, работает по расписанию.»
  ['setup', cut(25), cut(32)],     // «Бота берёшь в БотФазер, ставишь парой команд.»
  ['honest', cut(32), cut(42)],    // «Честно: нужна подписка на Клод или ключ и включённый компьютер.»
  ['cta', cut(42), DUR + 1],       // «Напиши «Клод» в комментариях — пришлю ссылку и инструкцию.»
];
const s0 = n => scenes.find(s => s[0] === n)[1];
const marks = {
  repo: { stamp: st(11) - s0('repo'), cnt: st(13) - s0('repo'), cntEnd: en(16) - s0('repo') },
  feat: { f1: st(20) - s0('feat'), f2: st(22) - s0('feat') },
  setup: { s2: st(29) - s0('setup') },
  honest: { h2: st(39) - s0('honest') },
};
// ---- karaoke captions: chunks of [displayWord, tokenIndex]; Latin names on screen, Cyrillic in TTS ----
const E = s => `<b style="font-weight:900">${s}</b>`;
const chunks = [
  [['Внутри', 9], ['Claude,', 10]],
  [['открытый', 11], ['код,', 12]],
  [['31', 13], ['тысяча', 15], ['звёзд', 16]],
  [['Ищет', 17], ['в', 18], ['интернете,', 19]],
  [['помнит', 20], ['тебя,', 21]],
  [['работает', 22], ['по', 23], ['расписанию', 24]],
  [['Бота', 25], ['берёшь', 26], ['в', 27], ['@BotFather,', 28]],
  [['ставишь', 29], ['парой', 30], ['команд', 31]],
  [['Честно:', 32], ['нужна', 33], ['подписка', 34]],
  [['на', 35], ['Claude', 36], ['или', 37], ['ключ', 38]],
  [['и', 39], ['включённый', 40], ['компьютер', 41]],
  [['Напиши', 42], ['«КЛОД»', 43]],
  [['в', 44], ['комментариях', 45]],
  [['пришлю', 46], ['ссылку', 47], ['и', 48], ['инструкцию', 49]],
];
const caps = chunks.map((c, i) => ({
  w: c.map(([h, k]) => [E(h), Math.max(0, st(k) - 0.04), en(k)]),
  a: Math.max(0, st(c[0][1]) - 0.06),
  b: i + 1 < chunks.length ? Math.max(0, st(chunks[i + 1][0][1]) - 0.06) : DUR + 1,
}));
const cfg = { scenes, caps, hookEnd, stk: [[0, hookEnd], [cut(42), DUR + 1]], marks };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, TAG ? `timeline_${TAG}.json` : 'timeline.json'),
  JSON.stringify({ DUR, CTA: +st(42).toFixed(2), tokens: tokens.map((t, i) => [t, +st(i).toFixed(2), +en(i).toFixed(2)]), cfg }, null, 1));
console.log('DUR', DUR, 'CTA(Напиши)', st(42).toFixed(2));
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
