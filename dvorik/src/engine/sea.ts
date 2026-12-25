// Морской бой. Поле 10 на 10, клетка = строка*10 + столбец. Корабли не касаются друг друга даже углами
import type { Rand } from './cards';
export interface SeaRules { kind: 'sea'; mode: 'classic' | 'turn' | 'salvo'; players: number }
export interface Ship { c: number; v: 0 | 1; n: number }
export type SeaAct = { t: 'fire'; c: number } | { t: 'fleet'; f?: number[] } | { t: 'give' };
export interface SeaEv { t: string; seat: number; c?: number; r?: number }
export interface Sea { kind: 'sea'; rules: SeaRules; n: 2; phase: 'set' | 'play' | 'over'; fleets: (Ship[] | null)[]; /** выстрелы игрока по порядку */ shots: number[][]; turn: number; left: number; winner: number | null; gave?: boolean; ev: SeaEv[] }
export const SIZES = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1], SHIPS = ['', 'Катер', 'Эсминец', 'Крейсер', 'Линкор'], COLS = 'АБВГДЕЖЗИК';
export const seaCell = (c: number) => COLS[c % 10] + (((c / 10) | 0) + 1);
export const cells = (s: Ship) => Array.from({ length: s.n }, (_, i) => s.c + i * (s.v ? 10 : 1));
export const inside = (s: Ship) => s.c >= 0 && s.c < 100 && (s.v ? ((s.c / 10) | 0) + s.n <= 10 : (s.c % 10) + s.n <= 10);
/** клетки вокруг корабля */
export function around(s: Ship) { const a = cells(s), o = new Set<number>(); for (const c of a) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = (c % 10) + x, Y = ((c / 10) | 0) + y; if (X >= 0 && X < 10 && Y >= 0 && Y < 10 && !a.includes(Y * 10 + X)) o.add(Y * 10 + X); } return [...o]; }
/** можно ли поставить корабль рядом с остальными */
export const fits = (s: Ship, rest: Ship[]) => { if (!inside(s)) return false; const no = new Set(rest.flatMap((x) => [...cells(x), ...around(x)])); return cells(s).every((c) => !no.has(c)); };
export function randomFleet(r: Rand): Ship[] {
  for (;;) { const f: Ship[] = []; for (const n of SIZES) { let ok = false; for (let k = 0; k < 120 && !ok; k++) { const s: Ship = { c: (r() * 100) | 0, v: r() < .5 ? 0 : 1, n }; if (fits(s, f)) { f.push(s); ok = true; } } if (!ok) break; } if (f.length === 10) return f; }
}
/** флот в сообщении: десять чисел «клетка*2 + поворот» в порядке SIZES */
export const packFleet = (f: Ship[]) => { const l = [...f].sort((a, b) => b.n - a.n); return l.map((s) => s.c * 2 + s.v); };
export function readFleet(x: any): Ship[] | null { if (!Array.isArray(x) || x.length !== 10) return null; const f: Ship[] = []; for (let i = 0; i < 10; i++) { if (!Number.isInteger(x[i]) || x[i] < 0 || x[i] > 199) return null; const s: Ship = { c: x[i] >> 1, v: (x[i] & 1) as 0 | 1, n: SIZES[i] }; if (!fits(s, f)) return null; f.push(s); } return f; }
export const newSea = (rules: SeaRules, r: Rand): Sea => ({ kind: 'sea', rules, n: 2, phase: 'set', fleets: [null, null], shots: [[], []], turn: r() < .5 ? 0 : 1, left: 1, winner: null, ev: [] });
const at = (f: Ship[], c: number) => f.find((s) => cells(s).includes(c));
const sunk = (s: Ship, sh: number[]) => cells(s).every((c) => sh.includes(c));
/** сколько кораблей игрока ещё на плаву */
export const afloat = (g: Sea, i: number) => (g.fleets[i] ?? []).filter((s) => !sunk(s, g.shots[1 - i])).length;
const quota = (g: Sea, i: number) => (g.rules.mode === 'salvo' ? Math.min(afloat(g, i), 100 - g.shots[i].length) : 1);
export function seaActs(g: Sea, i: number): SeaAct[] {
  if (g.phase === 'set') return g.fleets[i] ? [] : [{ t: 'fleet' }]; if (g.phase !== 'play' || g.turn !== i) return [];
  const no = new Set(g.shots[i]), o: SeaAct[] = []; for (let c = 0; c < 100; c++) if (!no.has(c)) o.push({ t: 'fire', c }); return o;
}
export const seaWait = (g: Sea) => (g.phase === 'set' ? [0, 1].filter((i) => !g.fleets[i]) : g.phase === 'play' ? [g.turn] : []);
export function seaDo(g: Sea, i: number, a: SeaAct, r: Rand = Math.random): boolean {
  if (i !== 0 && i !== 1) return false;
  if (a.t === 'give') { if (g.phase === 'over') return false; g.ev = [{ t: 'give', seat: i }]; g.gave = true; g.winner = 1 - i; g.phase = 'over'; for (const k of [0, 1]) g.fleets[k] ??= randomFleet(r); return true; }
  if (a.t === 'fleet') { if (g.phase !== 'set' || g.fleets[i]) return false; const f = readFleet(a.f); if (!f) return false; g.fleets[i] = f; g.ev = [{ t: 'fleet', seat: i }]; if (g.fleets[0] && g.fleets[1]) { g.phase = 'play'; g.left = quota(g, g.turn); g.ev.push({ t: 'start', seat: g.turn }); } return true; }
  if (a.t !== 'fire' || g.phase !== 'play' || g.turn !== i || !Number.isInteger(a.c) || a.c < 0 || a.c > 99 || g.shots[i].includes(a.c)) return false;
  g.shots[i].push(a.c); const s = at(g.fleets[1 - i]!, a.c), k = s ? (sunk(s, g.shots[i]) ? 2 : 1) : 0; g.ev = [{ t: 'fire', seat: i, c: a.c, r: k }];
  if (k === 2 && !afloat(g, 1 - i)) { g.winner = i; g.phase = 'over'; return true; }
  if (g.rules.mode === 'classic') { if (!s) g.turn = 1 - i; } else if (--g.left <= 0) { g.turn = 1 - i; g.left = quota(g, g.turn); }
  return true;
}
export interface SeaView { kind: 'sea'; me: number; acts: SeaAct[]; wait: number[]; ev: SeaEv[]; counts: number[]; hand: never[]; deckN: number; s: { phase: Sea['phase']; turn: number; left: number; winner: number | null; gave?: boolean; ready: boolean[]; mine: Ship[] | null; /** [клетка, 0 мимо, 1 попал] */ shots: [number, number][][]; /** потопленные корабли каждого игрока */ sunk: Ship[][]; open: (Ship[] | null)[] | null } }
/** Соперник видит только результаты выстрелов и потопленные корабли */
export function seaView(g: Sea, me: number): SeaView {
  return { kind: 'sea', me, acts: me >= 0 ? seaActs(g, me) : [], wait: seaWait(g), ev: g.ev, counts: [0, 1].map((i) => (g.fleets[i] ? afloat(g, i) : 10)), hand: [], deckN: 0,
    s: { phase: g.phase, turn: g.turn, left: g.left, winner: g.winner, gave: g.gave, ready: g.fleets.map(Boolean), mine: me >= 0 ? g.fleets[me] : null, shots: g.shots.map((l, i) => l.map((c) => [c, g.fleets[1 - i] && at(g.fleets[1 - i]!, c) ? 1 : 0] as [number, number])), sunk: g.fleets.map((f, i) => (f ?? []).filter((s) => sunk(s, g.shots[1 - i]))), open: g.phase === 'over' ? g.fleets : null } };
}
export const seaPlaces = (g: Sea) => (g.winner === null ? [] : [[g.winner], [1 - g.winner]]);
export const cleanSea = (x: any): SeaRules | null => (x?.kind === 'sea' ? { kind: 'sea', mode: ['turn', 'salvo'].includes(x.mode) ? x.mode : 'classic', players: 2 } : null);
export const seaName = (r: SeaRules) => ({ classic: 'Морской бой', turn: 'Морской бой по очереди', salvo: 'Морской бой залпами' })[r.mode];

const SP: [number[], number[]][][] = []; /** все места для корабля длины n: его клетки и клетки вокруг */
const spots = (n: number) => (SP[n] ??= (n === 1 ? [0] : [0, 1]).flatMap((v) => Array.from({ length: 100 }, (_, c) => ({ c, v, n }) as Ship).filter(inside).map((s) => [cells(s), around(s)] as [number[], number[]])));
/** Бот знает ровно то же, что видит человек на его месте. 0 новичок, 1 обычный, 2 сильный */
export function seaBot(g: Sea, me: number, skill = 1, r: Rand = Math.random): SeaAct | null {
  if (g.phase === 'set') return g.fleets[me] ? null : { t: 'fleet', f: packFleet(randomFleet(r)) }; if (g.phase !== 'play' || g.turn !== me) return null;
  const v = seaView(g, me).s, b = new Int8Array(100), dead = v.sunk[1 - me], left = SIZES.slice(); for (const [c, h] of v.shots[me]) b[c] = h ? 2 : 1; for (const s of dead) { for (const c of cells(s)) b[c] = 1; for (const c of around(s)) b[c] = 1; left.splice(left.indexOf(s.n), 1); }
  const shot = new Set(g.shots[me]), hits = [...b.keys()].filter((c) => b[c] === 2), free = [...b.keys()].filter((c) => b[c] === 0); const any = (l: number[]) => l[(r() * l.length) | 0]; const raw = [...Array(100).keys()].filter((c) => !shot.has(c)); if (!free.length) return raw.length ? { t: 'fire', c: any(raw) } : null;
  if (skill === 0 && r() < (hits.length ? .5 : .85)) return { t: 'fire', c: any(r() < .3 ? raw : free) };
  // сколько способов поставить оставшиеся корабли проходит через каждую клетку
  const w = new Float64Array(100); for (const n of new Set(left)) { const q = left.filter((x) => x === n).length; for (const [cs, ar] of spots(n)) { let h = 0, no = false; for (const x of cs) if (b[x] === 1) { no = true; break; } else if (b[x] === 2) h++; if (no || (hits.length && !h) || (hits.length && ar.some((x) => b[x] === 2))) continue; const k = q * (h ? 60 ** (h - 1) : 1); for (const x of cs) if (!b[x]) w[x] += k; } }
  if (skill < 2 && !hits.length) { const l = free.filter((c) => w[c] > 0); return { t: 'fire', c: any(l.length ? l : free) }; }
  let m = 0; for (const c of free) m = Math.max(m, w[c]); const best = free.filter((c) => w[c] >= m * (hits.length ? .999 : .93)); return { t: 'fire', c: any(m ? best : free) };
}
