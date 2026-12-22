// Поиск комбинаций в русских шашках: партии слабых ботов, затем проверка единственности решения
import { writeFileSync } from 'fs'; import { Game, PRESETS } from '../src/engine/game'; import { think } from '../src/engine/search'; import { BOTS, botMove } from '../src/engine/bots'; import type { Checkers } from '../src/engine/checkers';
const id = process.argv[2], end = Date.now() + +process.argv[3] * 1000, ru = PRESETS.find((p) => p.id === 'russian')!.rules; const out: any[] = [], seen = new Set<string>();
const mat = (g: Game) => { const c = g.g as Checkers; return c.men[0] - c.men[1] + 3 * (c.kings[0] - c.kings[1]); }; const gap = (g: Game, d: number, ms = 1500) => { const f = think(g, { depth: d, ms }, true)!; const same = (a: string) => a.split('x').at(-1); const l = f.lines.filter((x, i) => !i || !(x.id[0] + x.id[1] === f.id.slice(0, 2) && same(x.id) === same(f.id) && Math.abs(x.score - f.score) < 5)); return { f, best: l[0].score, second: l[1]?.score ?? -9999 }; };
while (Date.now() < end) {
  const g = new Game(ru); const A = { ...BOTS[2 + (Math.random() * 2 | 0)], ms: 40, noise: 45 };
  while (!g.result() && g.moves.length < 90 && Date.now() < end) {
    g.move(botMove(g, A)!); if (g.moves.length < 10 || g.result() || g.legal().length < 4) continue; const sg = g.turn, m0 = mat(g) * sg; if (m0 > 0) continue;
    const c = g.g as Checkers, key = c.dump(); if (seen.has(key)) continue; seen.add(key); const q = gap(g, 5, 200); if (q.best < 150 || q.second > 60) continue; const v = gap(g, 11, 2500); if (v.best < 170 || v.second > 50 || v.f.depth < 9) continue;
    // линия решения
    const start = g.moves.length, sol: string[] = []; let own = 0, good = true, sac = false;
    for (let k = 0; k < 9; k++) {
      if (g.result()) break; const mine = g.turn === sg; if (mine) { const u = g.legal().length > 1 ? gap(g, 9, 900) : null; if (u && u.second > u.best - 90) { if (own === 0) good = false; break; } const mv = u ? u.f.id : g.legal()[0].id; const quiet = !mv.includes('x'); g.move(mv); sol.push(mv); own++; if (quiet && !g.result() && g.legal()[0].caps.length) sac = true; if (mat(g) * sg >= m0 + 2 && !g.result() && !g.legal()[0].caps.length) break; }
      else { const mv = g.legal().length > 1 ? think(g, { depth: 9, ms: 400 })!.id : g.legal()[0].id; g.move(mv); sol.push(mv); }
    }
    while (sol.length && sol.length % 2 === 0) { sol.pop(); } const win = !!g.result() || mat(g) * sg >= m0 + 1; while (g.moves.length > start) g.undo(); const mine = Math.ceil(sol.length / 2);
    if (good && sac && win && mine >= 2) { const men = c.men[0] + c.men[1] + c.kings[0] + c.kings[1]; out.push([key, sol.join(' '), Math.min(2200, 500 + mine * 250 + men * 25), mine === 2 ? 'Удар в 2 хода' : `Комбинация в ${mine} ${mine < 5 ? 'хода' : 'ходов'}`]); writeFileSync(`dist/pz-${id}.json`, JSON.stringify(out)); }
  }
}
console.log(id, out.length);
