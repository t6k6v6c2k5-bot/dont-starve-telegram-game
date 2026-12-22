import { deckOf, rank, suit, isRed, shuffle, rng } from './cards';
// Косынка. Достоинство для пасьянса: туз = 0 … король = 12
export const kr = (c: number) => (rank(c) + 1) % 13;
export interface Klon { tab: number[][]; up: number[]; /** сколько закрытых в столбце */ stock: number[]; waste: number[]; found: number[][]; draw: 1 | 3; moves: number; seed: number }
export type From = { p: 'w' } | { p: 't'; i: number; k: number } | { p: 'f'; i: number };
export type To = { p: 't'; i: number } | { p: 'f'; i: number };
export function newKlon(seed: number, draw: 1 | 3): Klon {
  const d = shuffle(deckOf(52), rng(seed)), tab: number[][] = []; for (let i = 0; i < 7; i++) tab.push(d.splice(-1 - i)); return { tab, up: tab.map((_, i) => i), stock: d, waste: [], found: [[], [], [], []], draw, moves: 0, seed };
}
export const cloneK = (s: Klon): Klon => ({ ...s, tab: s.tab.map((t) => t.slice()), up: s.up.slice(), stock: s.stock.slice(), waste: s.waste.slice(), found: s.found.map((f) => f.slice()) });
export const pick = (s: Klon, f: From): number[] => f.p === 'w' ? s.waste.slice(-1) : f.p === 'f' ? s.found[f.i].slice(-1) : f.k >= s.up[f.i] ? s.tab[f.i].slice(f.k) : [];
export function canPut(s: Klon, cs: number[], t: To): boolean {
  if (!cs.length) return false; const c = cs[0]; if (t.p === 'f') return cs.length === 1 && t.i === suit(c) && s.found[t.i].length === kr(c);
  const col = s.tab[t.i]; if (!col.length) return kr(c) === 12; const b = col[col.length - 1]; return s.up[t.i] < col.length && isRed(b) !== isRed(c) && kr(b) === kr(c) + 1;
}
export function moveK(s: Klon, f: From, t: To): boolean {
  if (f.p === t.p && 'i' in f && f.i === t.i) return false; const cs = pick(s, f); if (!canPut(s, cs, t)) return false;
  if (f.p === 'w') s.waste.pop(); else if (f.p === 'f') s.found[f.i].pop(); else { s.tab[f.i].length = f.k; if (s.up[f.i] >= f.k && f.k > 0) s.up[f.i] = f.k - 1; if (!f.k) s.up[f.i] = 0; }
  (t.p === 'f' ? s.found : s.tab)[t.i].push(...cs); s.moves++; return true;
}
export function drawK(s: Klon): boolean { if (!s.stock.length) { if (!s.waste.length) return false; s.stock = s.waste.reverse(); s.waste = []; } else for (let i = 0; i < s.draw && s.stock.length; i++) s.waste.push(s.stock.pop()!); s.moves++; return true; }
export const wonK = (s: Klon) => s.found.every((f) => f.length === 13);
/** куда уйдёт карта по одному касанию */
export function autoTo(s: Klon, f: From): To | null {
  const cs = pick(s, f); if (!cs.length) return null; const sf: To = { p: 'f', i: suit(cs[0]) }; if (f.p !== 'f' && canPut(s, cs, sf)) return sf;
  let e: To | null = null; for (let i = 0; i < 7; i++) if (canPut(s, cs, { p: 't', i }) && !(f.p === 't' && f.i === i)) { if (s.tab[i].length) return { p: 't', i }; e ??= { p: 't', i }; } return e && f.p === 't' && f.k === 0 ? null : e;
}
export const canFinish = (s: Klon) => !s.stock.length && !s.waste.length && s.up.every((u) => u === 0) && !wonK(s);
/** полезные ходы для подсказки, лучшие первыми */
export function hintsK(s: Klon): { f: From; t: To; v: number }[] {
  const o: { f: From; t: To; v: number }[] = []; const lowest = Math.min(...s.found.map((f) => f.length));
  for (let i = 0; i < 7; i++) { const c = s.tab[i]; if (!c.length) continue; const l: From = { p: 't', i, k: c.length - 1 }, tf: To = { p: 'f', i: suit(c[c.length - 1]) }; if (canPut(s, pick(s, l), tf)) o.push({ f: l, t: tf, v: 60 + (kr(c[c.length - 1]) <= lowest + 1 ? 30 : 0) + (s.up[i] === c.length - 1 && s.up[i] ? 25 : 0) });
    const k = s.up[i]; for (let j = 0; j < 7; j++) if (j !== i && canPut(s, c.slice(k), { p: 't', i: j }) && (k > 0 || (s.tab[j].length > 0 && s.waste.concat(...s.tab).some((x) => kr(x) === 12)))) o.push({ f: { p: 't', i, k }, t: { p: 't', i: j }, v: k > 0 ? 70 + k : 20 }); }
  if (s.waste.length) { const f: From = { p: 'w' }, c = s.waste[s.waste.length - 1]; if (canPut(s, [c], { p: 'f', i: suit(c) })) o.push({ f, t: { p: 'f', i: suit(c) }, v: 55 + (kr(c) <= lowest + 1 ? 30 : 0) }); for (let j = 0; j < 7; j++) if (canPut(s, [c], { p: 't', i: j })) o.push({ f, t: { p: 't', i: j }, v: 45 }); }
  return o.sort((a, b) => b.v - a.v);
}
/** случайные прогоны с подсказками: true, если расклад точно решается */
export function solvable(seed: number, draw: 1 | 3, tries: number): boolean {
  for (let t = 0; t < tries; t++) { const s = newKlon(seed, draw), r = rng(seed * 31 + t); let idle = 0; const lim = 60; while (idle < lim && s.moves < 400) { const h = hintsK(s); if (h.length && r() < .93) { const k = r() < .75 ? 0 : (r() * h.length) | 0; const before = h[k].v; moveK(s, h[k].f, h[k].t); idle = before >= 45 ? 0 : idle + 1; } else { if (!drawK(s)) break; idle++; } if (wonK(s)) return true; } } return false;
}
