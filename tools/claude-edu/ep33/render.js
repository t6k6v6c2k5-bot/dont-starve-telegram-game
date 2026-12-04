// ep33 renderer (light "Content Skills" design). Based on ep28/render.js (voice mode).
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
if (tokens.length !== 46) throw new Error('voice_text.txt changed: ' + tokens.length + ' tokens (expected 46) - update SENT/chunks');
const SENT = [[0, 6], [7, 23], [24, 29], [30, 37], [38, 45]]; // token ranges per sentence
const anchors = [null, 'кида', 'став', 'чест', 'напи']; // first word of sentences 2..5 in whisper output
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
const DUR = +(en(45) + 1.0).toFixed(2);
const lead = 0.08;
const cut = i => Math.max(0, st(i) - lead);

// ---- scenes (one per voice beat) ----
const hookEnd = Math.max(2.8, cut(7));
const scenes = [
  ['hook', 0, hookEnd],              // «Пятьдесят пять ИИ-помощников для твоего блога, бесплатно.»
  ['repo', hookEnd, cut(15)],        // «Кидаешь Клоду чужой вирусный ролик: он разберёт его,»
  ['chain', cut(15), cut(24)],       // «напишет десять хуков, сценарий, подпись и ответы на комментарии.»
  ['term', cut(24), cut(30)],        // «Ставится парой команд в Клод Код.»
  ['honest', cut(30), cut(38)],      // «Честно: Клод Код работает только на платном тарифе.»
  ['cta', cut(38), DUR + 1],         // «Напиши «Клод» в комментариях — пришлю ссылку и инструкцию.»
];
const s0 = n => scenes.find(s => s[0] === n)[1];
const marks = {
  hook: { stamp: Math.min(st(6), hookEnd - 0.7) },  // OPEN SOURCE stamp on «бесплатно»
  chain: { n2: st(16) - s0('chain'), n3: st(18) - s0('chain'), n4: st(19) - s0('chain'), n5: st(21) - s0('chain') },
};
// ---- karaoke captions: chunks of [displayWord, tokenIndex]; Latin names on screen, Cyrillic in TTS ----
const E = s => `<b style="font-weight:900">${s}</b>`;
const chunks = [
  [['Кидаешь', 7], ['Клоду', 8]],
  [['чужой', 9], ['вирусный', 10], ['ролик:', 11]],
  [['он', 12], ['разберёт', 13], ['его,', 14]],
  [['напишет', 15], ['10', 16], ['хуков,', 17]],
  [['сценарий,', 18], ['подпись', 19]],
  [['и', 20], ['ответы', 21], ['на', 22], ['комментарии', 23]],
  [['Ставится', 24], ['парой', 25], ['команд', 26]],
  [['в', 27], ['Claude', 28], ['Code', 29]],
  [['Честно:', 30], ['Claude', 31], ['Code', 32]],
  [['работает', 33], ['только', 34], ['на', 35], ['платном', 36], ['тарифе', 37]],
  [['Напиши', 38], ['«КЛОД»', 39]],
  [['в', 40], ['комментариях', 41]],
  [['пришлю', 42], ['ссылку', 43], ['и', 44], ['инструкцию', 45]],
];
const caps = chunks.map((c, i) => ({
  w: c.map(([h, k]) => [E(h), Math.max(0, st(k) - 0.04), en(k)]),
  a: Math.max(0, st(c[0][1]) - 0.06),
  b: i + 1 < chunks.length ? Math.max(0, st(chunks[i + 1][0][1]) - 0.06) : DUR + 1,
}));
const cfg = { scenes, caps, hookEnd, stk: [[0, hookEnd], [cut(38), DUR + 1]], marks };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, TAG ? `timeline_${TAG}.json` : 'timeline.json'),
  JSON.stringify({ DUR, CTA: +st(38).toFixed(2), tokens: tokens.map((t, i) => [t, +st(i).toFixed(2), +en(i).toFixed(2)]), cfg }, null, 1));
console.log('DUR', DUR, 'CTA(Напиши)', st(38).toFixed(2));
console.log(scenes.map(s => `${s[0]} ${s[1].toFixed(2)}-${Math.min(s[2], DUR).toFixed(2)} (${(Math.min(s[2], DUR) - s[1]).toFixed(2)}s)`).join('\n'));

(async () => {
  const skills = fs.readFileSync(path.join(DIR, 'skill_names.txt'), 'utf8').split('\n').filter(Boolean);
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } });
  await pg.goto('file://' + path.join(DIR, 'demo.html'));
  await pg.evaluate(() => document.fonts.ready);
  await pg.evaluate(n => { init(n); fit(); }, skills);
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
