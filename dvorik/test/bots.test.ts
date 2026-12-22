import { Game, PRESETS, type Rules } from '../src/engine/game'; import { think, MATE } from '../src/engine/search'; import { BOTS, botMove } from '../src/engine/bots'; import { readFileSync } from 'fs';
let bad = 0; const ok = (n: string, c: boolean, x: any = '') => { if (!c) bad++; console.log(c ? 'ok ' : 'BAD', n, x); };
// каждый вариант доигрывается до конца легальными ходами
for (const p of PRESETS) { const g = new Game(p.rules, 100); let n = 0; const fast = { ...BOTS[3], ms: 30, depth: 2 }; while (!g.result() && n < 400) { const m = botMove(g, fast)!; if (!g.move(m)) { ok('нелегальный ход ' + p.id, false, m); break; } n++; } const h = Game.from(p.rules, 100, g.moves); ok('партия ' + p.id, h.moves.length === g.moves.length && [...h.board].join() === [...g.board].join(), `${n} ходов ${JSON.stringify(g.result())}`); while (g.moves.length) g.undo(); ok(' откат ' + p.id, [...g.board].join() === [...new Game(p.rules, 100).board].join()); }
// тактика: мат в 2, скорость
const m2 = new Game(PRESETS[0].rules, 'r1bq2r1/b4pk1/p1pp1p2/1p2pP2/1P2P1PB/3P4/1PPQ2P1/R3K2R w KQ - 0 1'); const f = think(m2, { depth: 8, ms: 3000 })!; ok('мат в 2', f.id === 'd2h6' && f.score > MATE - 10, JSON.stringify([f.id, f.score, f.depth]));
for (const p of [PRESETS[0], PRESETS[5], PRESETS[6]]) { const t = Date.now(), r = think(new Game(p.rules), { depth: 40, ms: 1500 })!; console.log('скорость', p.name, 'глубина', r.depth, Math.round(r.nodes / (Date.now() - t)), 'тыс. поз/с', r.id); }
// сильный обыгрывает слабого
const duel = (a: number, b: number, r: Rules, n: number) => { let s = 0; for (let i = 0; i < n; i++) { const g = new Game(r); let k = 0; const w = i % 2 ? b : a; while (!g.result() && k++ < 200) { const id = (g.turn > 0) === (w === a) ? a : b; const B = { ...BOTS[id - 1], ms: Math.min(60, BOTS[id - 1].ms) }; g.move(botMove(g, B)!); } const res = g.result(); if (!res || !res.winner) s += .5; else if ((res.winner > 0) === (w === a)) s++; } return s; };
for (const pi of [0, 5]) for (const [a, b] of [[2, 1], [4, 2], [5, 3], [7, 5]]) { const s = duel(a, b, PRESETS[pi].rules, 6); ok(`${PRESETS[pi].name}: уровень ${a} против ${b}`, s >= 3.5, s + '/6'); }
process.exit(bad ? 1 : 0);
