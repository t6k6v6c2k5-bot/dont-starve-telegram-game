import { newCards, cardActs, cardBot, cardDo, cardOver, cardWait, cardView, rng, deckOf, type CardRules, cardName, newDurak } from '../src/engine/cards'; import { solvable, newKlon } from '../src/engine/klondike'; import { writeFileSync } from 'fs';
let bad = 0; const ok = (n: string, c: boolean, x: any = '') => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', n, x); };
const all: CardRules[] = []; for (const players of [2, 3, 4]) { for (const mode of ['simple', 'throw', 'pass'] as const) for (const deck of [24, 36, 52] as const) for (const toss of ['all', 'near'] as const) if (!(deck === 24 && players === 4)) all.push({ kind: 'durak', deck, mode, toss, players }); for (const long of [true, false]) all.push({ kind: 'one', long, players }); }
const t0 = Date.now(); let stuck = 0, lost = 0, steps = 0, games = 0;
for (const ru of all) for (let g = 0; g < 60; g++) {
  const r = rng(g * 77 + 5), s = newCards(ru, r); let k = 0; const N = s.kind === 'durak' ? ru.kind === 'durak' ? ru.deck : 0 : 36;
  while (!cardOver(s) && k++ < 6000) {
    const w = cardWait(s); if ((s.phase as string) === 'round') { cardDo(s, 0, { t: 'next' }); continue; } if (!w.length) { stuck++; console.log('нет хода', JSON.stringify(s)); break; }
    const i = w[(r() * w.length) | 0], ac = cardActs(s, i); let a = g % 2 ? ac[(r() * ac.length) | 0] : cardBot(s, i, 1, r); if (!a || !cardDo(s, i, a)) { stuck++; console.log('бот промолчал', JSON.stringify({ i, a, s })); break; }
    // подкидывание вне очереди
    if (r() < .2) { const j = (r() * s.n) | 0, b = cardActs(s, j); if (b.length && (s.phase as string) !== 'round') cardDo(s, j, b[(r() * b.length) | 0]); }
    const cs = s.kind === 'durak' ? [...s.hands.flat(), ...s.deck, ...s.gone, ...s.table.flatMap((x) => (x.d === null ? [x.a] : [x.a, x.d]))] : [...s.hands.flat(), ...s.deck, ...s.pile]; if (cs.length !== N || new Set(cs).size !== N) { lost++; break; }
    const v = cardView(s, i); if (s.phase === 'play' && (v.s.open || (v as any).deck || (v.s as any).seed)) bad++;
  } if (!cardOver(s)) stuck++; steps += k; games++;
}
ok('все карточные режимы доигрываются', !stuck && !lost, `${games} партий, ${steps} действий, застряло ${stuck}, потеряно карт ${lost}, ${Date.now() - t0} мс`);
{ // простой дурак: у ходящего пара, защитник отвечает сразу и никого не ждёт
  let g = 0, seen = 0, good = 0; while (seen < 50 && g++ < 5000) { const s = newDurak({ kind: 'durak', deck: 36, mode: 'simple', toss: 'all', players: 2 }, rng(g)), h = s.hands[s.att], c = h.find((x) => h.some((y) => y !== x && y % 13 === x % 13)); if (c === undefined) continue; seen++; const at = s.att, d = s.def; cardDo(s, at, { t: 'play', c }); const add = cardActs(s, at).some((a) => a.t === 'play'); if (cardWait(s).join() === '' + d && cardActs(s, d).some((a) => a.t === 'take') && add && cardDo(s, d, { t: 'take' }) && !s.table.length) good++; }
  ok('простой дурак: защитник не ждёт соперника', seen === 50 && good === 50, good); }
const duel = (a: number, b: number) => { let w = 0, l = 0; for (let g = 0; g < 300; g++) { const r = rng(g + 1), s = newDurak({ kind: 'durak', deck: 36, mode: 'throw', toss: 'all', players: 2 }, r); let k = 0; while (!cardOver(s) && k++ < 900) { const i = cardWait(s)[0]; cardDo(s, i, cardBot(s, i, (i === 0) === (g % 2 === 0) ? a : b, r) ?? cardActs(s, i).at(-1)!); } const A = g % 2 === 0 ? 0 : 1; if (s.loser === A) l++; else if (s.loser! >= 0) w++; } return w / (w + l); };
const x = duel(1, 0), y = duel(2, 1); ok('дурак: обычный против новичка', x > .6, x.toFixed(2)); ok('дурак: сильный против обычного', y > .52, y.toFixed(2));
if (process.env.SEEDS) { for (const d of [1, 3] as const) { const o: number[] = []; const e = Date.now() + 25000; for (let i = 1; o.length < 500 && Date.now() < e; i++) if (solvable(i, d, 40)) o.push(i); console.log('решаемых раскладов', d, o.length, o.at(-1)); writeFileSync(`src/engine/deals${d}.json`, JSON.stringify(o)); } }
process.exit(bad ? 1 : 0);
