import { Chess, type ChessRules } from '../src/engine/chess'; import { Checkers } from '../src/engine/checkers'; import { PRESETS } from '../src/engine/game'; import { Chess as Ref } from 'chess.js';
let bad = 0; const eq = (n: string, a: any, b: any) => { const ok = a === b; if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', n, a, ok ? '' : 'ждали ' + b); };
const perft = (g: any, d: number): number => { let l = g.legal(); if (g.size === 8 && l[0]?.caps) { const s = new Set(); l = l.filter((m: any) => { const k = m.path[0] + '/' + m.path.at(-1) + '/' + [...m.caps].sort(); return !s.has(k) && s.add(k); }); } if (d === 1) return l.length; let n = 0; for (const m of l) { g.make(m); n += perft(g, d - 1); g.unmake(); } return n; };
const R = (goal: any, start: any = 'classic'): ChessRules => ({ kind: 'chess', start, goal });
eq('старт', perft(new Chess(R('mate')), 4), 197281);
eq('kiwipete', perft(new Chess(R('mate'), 518, 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), 3), 97862);
eq('поз3', perft(new Chess(R('mate'), 518, '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'), 5), 674624);
eq('поз4', perft(new Chess(R('mate'), 518, 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1'), 4), 422333);
eq('960 a', perft(new Chess(R('mate', 'fischer'), 518, 'bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9'), 4), 326672);
eq('960 b', perft(new Chess(R('mate', 'fischer'), 518, '2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9'), 4), 667366);
eq('антишахматы', perft(new Chess(R('lose')), 4), 153299);
const ck = (id: string, d: number) => perft(new Checkers(PRESETS.find((p) => p.id === id)!.rules as any), d);
eq('русские', ck('russian', 8), 929899); eq('бразильские', ck('brazil', 8), 907830); eq('английские', ck('english', 8), 845931); eq('международные', ck('inter', 6), 167140);
// хеш/оценка восстанавливаются, случайные партии против chess.js, SAN
let r = 7; const rnd = (n: number) => (r = (r * 1103515245 + 12345) & 0x7fffffff) % n;
for (let g = 0; g < 40; g++) {
  const a = new Chess(R('mate')), b = new Ref();
  for (let i = 0; i < 120; i++) {
    const l = a.legal(), s = l.map((m) => a.san(m)).sort().join(), t = b.moves().sort().join(); if (s !== t) { eq('SAN ' + a.fen(), s, t); break; }
    const res = a.result(); if (!!res !== b.isGameOver()) { eq('конец ' + a.fen(), JSON.stringify(res), b.isGameOver()); break; } if (res) break;
    const m = l[rnd(l.length)], n = a.san(m); a.play(m); b.move(n);
    const h = [a.ha, a.hb, a.mg, a.eg, a.ph].join(), c = new Chess(R('mate'), 518, a.fen()); if (h !== [c.ha, c.hb, c.mg, c.eg, c.ph].join()) { eq('инкремент', h, ''); break; }
  }
}
// все 960 расстановок различны и корректны
import { fischerRow } from '../src/engine/chess'; const S = new Set<string>(); for (let i = 0; i < 960; i++) { const f = fischerRow(i); S.add(f); if (!/R.*K.*R/.test(f)) bad++; } eq('960 расстановок', S.size, 960); eq('518 = классика', fischerRow(518), 'RNBQKBNR');
// турецкий удар и бой с превращением
const rus = PRESETS.find((p) => p.id === 'russian')!.rules as any;
const show = (s: string, id = 'russian') => { const g = new Checkers(PRESETS.find((p) => p.id === id)!.rules as any, s); return g.legal().map((m) => g.id(m)).sort().join(' '); };
eq('дамкой дальше', show('w c5 b b6,d8x w'.replace(',d8x', ',c3')), 'c5xa7'); eq('бой назад', show('w e5 b d4 w'), 'e5xc3'); eq('назад нельзя', show('w e5 b d4 w', 'english'), 'e5-d6 e5-f6');
eq('превращение в бою', show('w b6 b c7,f6 w'), 'b6xd8xg5 b6xd8xh4');
eq('большинство', show('w c3 b d4,b4,b6 w', 'brazil'), 'c3xa5xc7');
process.exit(bad ? 1 : 0);
