// Карты. Код карты: масть*13 + достоинство (0 = двойка … 12 = туз). Масти: 0 пики, 1 червы, 2 бубны, 3 трефы
export const suit = (c: number) => (c / 13) | 0, rank = (c: number) => c % 13;
export const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'В', 'Д', 'К', 'Т'];
export const SUIT_NAMES = ['пики', 'червы', 'бубны', 'трефы'];
export const isRed = (c: number) => suit(c) === 1 || suit(c) === 2;
export interface DurakRules { kind: 'durak'; deck: 24 | 36 | 52; mode: 'simple' | 'throw' | 'pass'; toss: 'all' | 'near'; players: number }
export interface OneRules { kind: 'one'; long: boolean; players: number }
export type CardRules = DurakRules | OneRules;
export type Act = { t: 'play'; c: number; s?: number } | { t: 'beat'; c: number; i: number } | { t: 'pass'; c: number } | { t: 'take' } | { t: 'done' } | { t: 'draw' } | { t: 'skip' } | { t: 'next' };
export type Rand = () => number;
/** Mulberry32: одинаковый расклад при одинаковом зерне */
export const rng = (a: number): Rand => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function deckOf(n: number) { const lo = n === 24 ? 7 : n === 36 ? 4 : 0, d: number[] = []; for (let s = 0; s < 4; s++) for (let r = lo; r < 13; r++) d.push(s * 13 + r); return d; }
export function shuffle(d: number[], r: Rand) { for (let i = d.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; } return d; }

export interface Ev { t: string; seat?: number; c?: number; i?: number; n?: number; s?: number; cards?: number[] }
// ───────── Дурак ─────────
export interface Durak {
  kind: 'durak'; rules: DurakRules; n: number; hands: number[][]; deck: number[]; trump: number; trumpCard: number;
  table: { a: number; d: number | null; by: number }[]; att: number; def: number; phase: 'play' | 'take' | 'over'; ok: boolean[]; cap: number; bouts: number; gone: number[]; out: number[]; loser: number | null; ev: Ev[];
}
const nextOf = (s: { n: number }, live: (i: number) => boolean, from: number) => { for (let k = 1; k <= s.n; k++) { const i = (from + k) % s.n; if (live(i)) return i; } return from; };
const alive = (s: Durak) => (i: number) => s.hands[i].length > 0 || s.deck.length > 0;
export const beats = (d: number, a: number, tr: number) => suit(d) === suit(a) ? rank(d) > rank(a) : suit(d) === tr;

export function newDurak(rules: DurakRules, r: Rand): Durak {
  const n = rules.players, deck = shuffle(deckOf(rules.deck), r), hands: number[][] = Array.from({ length: n }, () => []);
  for (let k = 0; k < 6; k++) for (let i = 0; i < n; i++) hands[i].push(deck.pop()!);
  // 24 карты на четверых раздаются целиком: козырь показывает последняя розданная карта
  const trumpCard = deck.length ? deck[0] : hands[n - 1][5], trump = suit(trumpCard);
  let att = -1, low = 99; hands.forEach((h, i) => h.forEach((c) => { if (suit(c) === trump && rank(c) < low) { low = rank(c); att = i; } })); if (att < 0) att = (r() * n) | 0;
  const s: Durak = { kind: 'durak', rules, n, hands, deck, trump, trumpCard, table: [], att, def: 0, phase: 'play', ok: Array(n).fill(false), cap: 0, bouts: 0, gone: [], out: [], loser: null, ev: [] };
  s.def = nextOf(s, alive(s), att); s.cap = Math.min(5, hands[s.def].length); return s;
}
const mayToss = (s: Durak, i: number) => {
  if (i === s.def || !s.hands[i].length) return false; if (i === s.att) return true; if (s.rules.mode === 'simple') return false;
  return s.rules.toss === 'all' || i === nextOf(s, (x) => s.hands[x].length > 0 && x !== s.def, s.def);
};
/** в простом дураке атакующий может добавить карты того же достоинства, пока защитник не ответил. Защитник его не ждёт */
export const laying = (s: Durak) => s.rules.mode === 'simple' && s.phase === 'play' && s.table.length > 0 && !s.ok[s.att] && s.table.every((x) => x.d === null) && s.table.length < Math.min(s.cap, s.hands[s.def].length) && s.hands[s.att].some((c) => rank(c) === rank(s.table[0].a));
const open = (s: Durak) => s.table.filter((x) => x.d === null).length;
function tossable(s: Durak, i: number): number[] {
  if (!mayToss(s, i) || s.table.length >= s.cap) return []; if (s.phase === 'play' && open(s) >= s.hands[s.def].length) return [];
  if (!s.table.length) return i === s.att ? s.hands[i] : [];
  if (s.rules.mode === 'simple' && !laying(s)) return [];
  const rk = new Set<number>(); for (const x of s.table) { rk.add(rank(x.a)); if (x.d !== null) rk.add(rank(x.d)); } return s.hands[i].filter((c) => rk.has(rank(c)));
}
export function durakActs(s: Durak, i: number): Act[] {
  if (s.phase === 'over') return []; const o: Act[] = [];
  if (i === s.def) {
    if (s.phase !== 'play' || !s.table.length) return o; const h = s.hands[i];
    s.table.forEach((x, k) => { if (x.d === null) for (const c of h) if (beats(c, x.a, s.trump)) o.push({ t: 'beat', c, i: k }); });
    if (s.rules.mode === 'pass' && s.table.every((x) => x.d === null)) { const to = nextOf(s, (x) => s.hands[x].length > 0, i); if (to !== i && s.table.length + 1 <= Math.min(s.bouts ? 6 : 5, s.hands[to].length)) for (const c of h) if (rank(c) === rank(s.table[0].a)) o.push({ t: 'pass', c }); }
    if (open(s)) o.push({ t: 'take' }); return o;
  }
  for (const c of tossable(s, i)) o.push({ t: 'play', c });
  if (s.table.length && !s.ok[i] && mayToss(s, i) && (s.phase === 'take' || !open(s) || laying(s))) o.push({ t: 'done' }); return o;
}
export function durakWait(s: Durak): number[] {
  if (s.phase === 'over') return []; if (!s.table.length) return [s.att]; if (s.phase === 'play' && open(s)) return [s.def];
  return s.hands.map((_, i) => i).filter((i) => !s.ok[i] && tossable(s, i).length > 0);
}
const same = (a: Act, b: Act) => a.t === b.t && (a as any).c === (b as any).c && (a as any).i === (b as any).i;
export function durakDo(s: Durak, i: number, a: Act): boolean {
  if (!durakActs(s, i).some((x) => same(x, a))) return false; s.ev = [];
  const rm = (c: number) => { const h = s.hands[i]; h.splice(h.indexOf(c), 1); };
  if (a.t === 'play') { rm(a.c); s.table.push({ a: a.c, d: null, by: i }); s.ok.fill(false); s.ev.push({ t: 'play', seat: i, c: a.c, i: s.table.length - 1 }); }
  else if (a.t === 'beat') { rm(a.c); s.table[a.i].d = a.c; s.ok.fill(false); s.ev.push({ t: 'beat', seat: i, c: a.c, i: a.i }); }
  else if (a.t === 'pass') { rm(a.c); s.table.push({ a: a.c, d: null, by: i }); s.att = i; s.def = nextOf(s, (x) => s.hands[x].length > 0 && x !== i, i); s.cap = Math.min(s.bouts ? 6 : 5, s.hands[s.def].length); s.ok.fill(false); s.ev.push({ t: 'pass', seat: i, c: a.c, i: s.table.length - 1, n: s.def }); }
  else if (a.t === 'take') { s.phase = 'take'; s.ok.fill(false); s.ev.push({ t: 'take', seat: i }); }
  else if (a.t === 'done') { s.ok[i] = true; s.ev.push({ t: 'done', seat: i }); }
  if (s.table.length && !(s.phase === 'play' && open(s)) && !durakWait(s).length) endBout(s);
  return true;
}
function endBout(s: Durak) {
  const took = s.phase === 'take', all = s.table.flatMap((x) => (x.d === null ? [x.a] : [x.a, x.d]));
  if (took) { s.hands[s.def].push(...all); s.ev.push({ t: 'took', seat: s.def, cards: all }); } else { s.gone.push(...all); s.ev.push({ t: 'beaten', cards: all }); }
  s.table = []; s.phase = 'play'; s.ok.fill(false); s.bouts++;
  const ord: number[] = []; for (let k = 0; k < s.n; k++) { const i = (s.att + k) % s.n; if (i !== s.def) ord.push(i); } ord.push(s.def);
  for (const i of ord) { let k = 0; while (s.hands[i].length < 6 && s.deck.length) { s.hands[i].push(s.deck.pop()!); k++; } if (k) s.ev.push({ t: 'deal', seat: i, n: k }); }
  for (const i of ord) if (!s.hands[i].length && !s.out.includes(i)) { s.out.push(i); s.ev.push({ t: 'out', seat: i }); }
  const left = s.hands.map((h, i) => (h.length ? i : -1)).filter((i) => i >= 0);
  if (left.length <= 1) { s.phase = 'over'; s.loser = left.length ? left[0] : -1; s.ev.push({ t: 'over', seat: s.loser }); return; }
  const live = (i: number) => s.hands[i].length > 0; s.att = !took && live(s.def) ? s.def : nextOf(s, live, s.def); s.def = nextOf(s, live, s.att); s.cap = Math.min(6, s.hands[s.def].length);
}

// ───────── Сто одно ─────────
export interface One {
  kind: 'one'; rules: OneRules; n: number; hands: number[][]; deck: number[]; pile: number[]; suit: number; turn: number; drew: boolean; scores: number[]; dead: number[]; phase: 'play' | 'round' | 'over';
  round: number; dealer: number; seed: number; last: { win: number; add: number[]; reset: number[] } | null; winner: number | null; ev: Ev[];
}
export const onePts = (c: number) => [0, 0, 0, 0, 6, 7, 8, 0, 10, 2, 3, 4, 11][rank(c)];
const R6 = 4, R7 = 5, RQ = 10, RK = 11, RA = 12;
export function newOne(rules: OneRules, r: Rand): One {
  const s: One = { kind: 'one', rules, n: rules.players, hands: [], deck: [], pile: [], suit: 0, turn: 0, drew: false, scores: Array(rules.players).fill(0), dead: [], phase: 'play', round: 0, dealer: (r() * rules.players) | 0, seed: (r() * 2 ** 31) | 0, last: null, winner: null, ev: [] };
  dealOne(s); return s;
}
const oneLive = (s: One) => (i: number) => !s.dead.includes(i);
/** на сервере тасуем криптослучайно, чтобы раздачу нельзя было вычислить по своим картам */
export const secure: { f: Rand | null } = { f: null };
const oneRand = (s: One) => { if (secure.f) return secure.f; const r = rng(s.seed); s.seed = (r() * 2 ** 31) | 0; return rng(s.seed); };
function dealOne(s: One) {
  const r = oneRand(s); s.deck = shuffle(deckOf(36), r); s.hands = Array.from({ length: s.n }, (_, i) => (oneLive(s)(i) ? s.deck.splice(-5) : []));
  let k = s.deck.length - 1; while ([R6, R7, RQ, RA, RK].includes(rank(s.deck[k]))) k--; s.pile = s.deck.splice(k, 1); s.suit = suit(s.pile[0]);
  s.dealer = nextOf(s, oneLive(s), s.dealer); s.turn = nextOf(s, oneLive(s), s.dealer); s.drew = false; s.phase = 'play'; s.round++; s.ev.push({ t: 'newround', n: s.round });
}
const top = (s: One) => s.pile[s.pile.length - 1];
export const oneFits = (s: One, c: number) => rank(c) === RQ || (rank(top(s)) === RQ ? suit(c) === s.suit : suit(c) === s.suit || rank(c) === rank(top(s)));
export function oneActs(s: One, i: number): Act[] {
  if (s.phase === 'round') return [{ t: 'next' }]; if (s.phase !== 'play' || i !== s.turn) return []; const o: Act[] = [];
  for (const c of s.hands[i]) if (oneFits(s, c)) { if (rank(c) === RQ) for (let q = 0; q < 4; q++) o.push({ t: 'play', c, s: q }); else o.push({ t: 'play', c }); }
  o.push(s.drew || (!s.deck.length && s.pile.length < 2) ? { t: 'skip' } : { t: 'draw' }); return o;
}
function pull(s: One, i: number, n: number) {
  let k = 0; for (; k < n; k++) { if (!s.deck.length) { const t = s.pile.pop()!; if (!s.pile.length) { s.pile.push(t); break; } s.deck = shuffle(s.pile, oneRand(s)); s.pile = [t]; s.ev.push({ t: 'reshuffle' }); } s.hands[i].push(s.deck.pop()!); }
  if (k) s.ev.push({ t: 'deal', seat: i, n: k });
}
export function oneDo(s: One, i: number, a: Act): boolean {
  if (!oneActs(s, i).some((x) => same(x, a) && (x as any).s === (a as any).s)) return false; s.ev = [];
  if (a.t === 'next') { dealOne(s); return true; }
  if (a.t === 'draw') { pull(s, i, 1); s.drew = true; return true; }
  const nx = () => nextOf(s, oneLive(s), s.turn);
  if (a.t === 'skip') { s.ev.push({ t: 'skip', seat: i }); s.turn = nx(); s.drew = false; return true; }
  if (a.t !== 'play') return false; const h = s.hands[i], c = a.c; h.splice(h.indexOf(c), 1); s.pile.push(c); s.suit = a.s ?? suit(c); s.ev.push({ t: 'play', seat: i, c, s: a.s }); s.drew = false;
  s.turn = nx(); const r = rank(c), pen = r === R6 ? 1 : r === R7 ? 2 : r === RK && suit(c) === 0 ? 4 : 0;
  if (pen) { pull(s, s.turn, pen); s.ev.push({ t: 'skip', seat: s.turn }); s.turn = nx(); } else if (r === RA) { s.ev.push({ t: 'skip', seat: s.turn }); s.turn = nx(); }
  if (!h.length) endRound(s, i, c); return true;
}
function endRound(s: One, w: number, c: number) {
  const add = s.hands.map((h) => h.reduce((x, y) => x + onePts(y), 0)), reset: number[] = []; if (rank(c) === RQ) add[w] = suit(c) === 0 ? -40 : -20;
  add.forEach((x, i) => { if (s.dead.includes(i)) return; s.scores[i] += x; if (s.scores[i] === 101) { s.scores[i] = 0; reset.push(i); } });
  s.last = { win: w, add, reset }; s.phase = 'round'; s.ev.push({ t: 'round', seat: w });
  const live = () => s.scores.map((_, i) => i).filter(oneLive(s));
  if (!s.rules.long) { const l = live(); const m = Math.min(...l.map((i) => s.scores[i])); s.winner = s.scores[w] === m ? w : l.find((i) => s.scores[i] === m)!; s.phase = 'over'; return; }
  for (const i of live()) if (s.scores[i] > 101) { s.dead.push(i); s.ev.push({ t: 'dead', seat: i }); } const l = live(); if (l.length <= 1) { s.winner = l[0] ?? w; s.phase = 'over'; }
}

// ───────── общее ─────────
export type Cards = Durak | One;
export const newCards = (r: CardRules, rnd: Rand): Cards => (r.kind === 'durak' ? newDurak(r, rnd) : newOne(r, rnd));
export const cardActs = (s: Cards, i: number) => (s.kind === 'durak' ? durakActs(s, i) : oneActs(s, i));
export const cardDo = (s: Cards, i: number, a: Act) => (s.kind === 'durak' ? durakDo(s, i, a) : oneDo(s, i, a));
export const cardWait = (s: Cards): number[] => (s.kind === 'durak' ? durakWait(s) : s.phase === 'play' ? [s.turn] : []);
export const cardOver = (s: Cards) => s.phase === 'over';
/** Места от лучшего к худшему; группы с ничьёй в одном массиве */
export function cardPlaces(s: Cards): number[][] {
  if (s.kind === 'durak') { if (s.loser === null) return []; const o = s.out.filter((i) => i !== s.loser); return s.loser < 0 ? [o] : [o, [s.loser]]; }
  const live = s.scores.map((_, i) => i).filter((i) => i !== s.winner); return [[s.winner!], live];
}
/** Что видит игрок: чужие карты заменены количеством */
export interface CardView { kind: 'durak' | 'one'; me: number; hand: number[]; counts: number[]; deckN: number; acts: Act[]; wait: number[]; ev: Ev[]; s: any }
export function cardView(s: Cards, me: number): CardView {
  const { hands, deck, ev, ...rest } = s as any; delete rest.seed; if (rest.pile) { rest.pileN = rest.pile.length; rest.pile = rest.pile.slice(-4); } if (rest.gone) { rest.goneN = rest.gone.length; delete rest.gone; } if (rest.table) rest.table = rest.table.map((x: any) => ({ ...x }));
  // чужие взятые из колоды карты в событиях не раскрываются: там только количество
  return { kind: s.kind, me, hand: hands[me]?.slice() ?? [], counts: hands.map((h: number[]) => h.length), deckN: deck.length, acts: me >= 0 ? cardActs(s, me) : [], wait: cardWait(s), ev, s: { ...rest, open: s.phase === 'over' || (s.kind === 'one' && s.phase === 'round') ? hands : null } };
}
export function cleanCards(x: any): CardRules | null {
  if (!x) return null; const players = [2, 3, 4].includes(x.players) ? x.players : 2;
  if (x.kind === 'durak') return [24, 36, 52].includes(x.deck) && ['simple', 'throw', 'pass'].includes(x.mode) ? { kind: 'durak', deck: x.deck, mode: x.mode, toss: x.toss === 'near' && players > 2 ? 'near' : 'all', players } : null;
  return x.kind === 'one' ? { kind: 'one', long: !!x.long, players } : null;
}
export const cardKey = (r: CardRules) => (r.kind === 'durak' ? `k-${r.deck}-${r.mode}-${r.toss}-${r.players}` : `o-${+r.long}-${r.players}`);
export const cardName = (r: CardRules) => (r.kind === 'durak' ? { simple: 'Дурак простой', throw: 'Дурак подкидной', pass: 'Дурак переводной' }[r.mode] : 'Сто одно');

// ───────── боты ─────────
const cost = (c: number, tr: number) => rank(c) + (suit(c) === tr ? 13 : 0);
/** skill: 0 новичок, 1 обычный, 2 сильный */
export function cardBot(s: Cards, me: number, skill = 1, r: Rand = Math.random): Act | null {
  const acts = cardActs(s, me); if (!acts.length) return null; if (acts.length === 1) return acts[0];
  if (skill === 0 && r() < .3) { const l = acts.filter((a) => a.t !== 'take'); return l[(r() * l.length) | 0] ?? acts[0]; }
  if (s.kind === 'one') {
    const pl = acts.filter((a) => a.t === 'play') as any[]; if (!pl.length) return acts[0]; const h = s.hands[me], by = [0, 0, 0, 0]; h.forEach((c) => by[suit(c)]++);
    const danger = s.hands[nextOf(s, oneLive(s), me)].length <= 2;
    const v = (a: any) => { const k = rank(a.c); let x = onePts(a.c) + by[suit(a.c)] * 1.5; if (k === RQ) x = (h.length <= 2 ? 40 : -6) + by[a.s] * 3; if ([R6, R7, RA].includes(k) || (k === RK && suit(a.c) === 0)) x += danger ? 25 : 4; return x; };
    return pl.reduce((p, c) => (v(c) > v(p) ? c : p));
  }
  const d = s as Durak, tr = d.trump, h = d.hands[me], late = d.deck.length === 0;
  // конец игры вдвоём: все карты вычисляются, считаем варианты до конца
  if (skill >= 2 && late && d.hands.filter((x) => x.length).length === 2 && h.length + d.hands[me === d.att ? d.def : d.att].length <= 14) { const b = solve(d, me); if (b) return b; }
  const min = (l: Act[]) => l.reduce((p, c) => (cost((c as any).c, tr) < cost((p as any).c, tr) ? c : p));
  if (me === d.def) {
    const ps = acts.filter((a) => a.t === 'pass'), beat = acts.filter((a) => a.t === 'beat') as any[];
    if (ps.length) { const p = min(ps); if (cost((p as any).c, tr) < 13 + (late ? 13 : 5)) return p; }
    // сперва кроем самую трудную карту
    const idx = d.table.map((x, i) => (x.d === null ? i : -1)).filter((i) => i >= 0), opt = idx.map((i) => beat.filter((b) => b.i === i)); if (opt.some((o) => !o.length)) return { t: 'take' };
    const hard = opt.reduce((p, c) => (c.length < p.length ? c : p)); const ranks = new Set(d.table.flatMap((x) => [rank(x.a), x.d === null ? -1 : rank(x.d)]));
    const best = hard.reduce((p, c) => (cost(c.c, tr) - (ranks.has(rank(c.c)) ? 1.5 : 0) < cost(p.c, tr) - (ranks.has(rank(p.c)) ? 1.5 : 0) ? c : p));
    const k = cost(best.c, tr); if (!late && k >= 13 + 7 && d.table.length <= 2 && h.length < 9 && d.deck.length > 4 && skill > 0) return { t: 'take' }; return best;
  }
  const pl = acts.filter((a) => a.t === 'play') as any[], done = acts.find((a) => a.t === 'done'); if (!pl.length) return done ?? null;
  if (!d.table.length) { const v = (a: any) => cost(a.c, tr) - (h.filter((c) => rank(c) === rank(a.c) && suit(c) !== tr).length > 1 ? 2.2 : 0); return pl.reduce((p, c) => (v(c) < v(p) ? c : p)); }
  const m = min(pl) as any, k = cost(m.c, tr); if (!done) return k < 9 && r() < .75 ? m : null; // докинуть, пока отбивается
  return k < (late ? 15 : d.phase === 'take' ? 8 : 11) ? m : done;
}
function solve(root: Durak, me: number): Act | null {
  let nodes = 0; const memo = new Map<string, number>(); const other = (s: Durak) => s.hands.findIndex((h, i) => i !== me && h.length > 0);
  const cl = (s: Durak): Durak => ({ ...s, hands: s.hands.map((h) => h.slice()), table: s.table.map((x) => ({ ...x })), ok: s.ok.slice(), out: s.out.slice(), gone: [], ev: [] });
  const key = (s: Durak) => s.hands.map((h) => h.slice().sort((a, b) => a - b).join('.')).join('|') + '/' + s.table.map((x) => x.a + ':' + x.d).join() + '/' + s.att + s.phase + s.ok.map(Number).join('');
  const go = (s: Durak, d: number): number => {
    if (s.phase === 'over') return s.loser === me ? -1 : s.loser === -1 ? 0 : 1; if (++nodes > 25000 || d > 60) return 0; const k = key(s), m = memo.get(k); if (m !== undefined) return m; memo.set(k, 0);
    const w = durakWait(s)[0]; let l = durakActs(s, w); let best = -2; const sg = w === me ? 1 : -1; for (const a of l) { const c = cl(s); durakDo(c, w, a); const v = sg * go(c, d + 1); if (v > best) best = v; if (best === 1) break; } best *= sg; memo.set(k, best); return best;
  };
  if (other(root) < 0) return null; let b: Act | null = null, bv = -2; const l = durakActs(root, me).sort((x: any, y: any) => cost(x.c ?? 30, root.trump) - cost(y.c ?? 30, root.trump));
  for (const a of l) { const c = cl(root); durakDo(c, me, a); const v = go(c, 0); if (v > bv) { bv = v; b = a; } if (v === 1) break; } return nodes > 25000 && bv <= 0 ? null : b;
}
