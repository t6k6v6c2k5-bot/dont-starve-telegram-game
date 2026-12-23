// Поиск лучшего хода: альфа-бета с таблицей перестановок для шахмат и шашек
import { Chess, isCap, mPromo } from './chess';
import { Checkers, type CMove } from './checkers';
import type { Game } from './game';

export interface Limits { depth: number; ms: number }
export interface Line { id: string; score: number }
export interface Found { id: string; score: number; depth: number; nodes: number; lines: Line[]; pv: string[] }
export const MATE = 30000, INF = 32000;
class Stop extends Error {}

const TB = 18, TN = 1 << TB, TM = TN - 1;
const tk = new Int32Array(TN), tm = new Int32Array(TN), ts = new Int16Array(TN), td = new Int8Array(TN), tf = new Uint8Array(TN);
const clearTT = () => { tk.fill(0); tf.fill(0); };
const toTT = (s: number, p: number) => (s > MATE - 500 ? s + p : s < -MATE + 500 ? s - p : s), fromTT = (s: number, p: number) => (s > MATE - 500 ? s - p : s < -MATE + 500 ? s + p : s);

const VAL = [0, 100, 320, 330, 500, 900, 2000];
const CENTER = Int8Array.from({ length: 64 }, (_, s) => { const r = s >> 3, c = s & 7; return Math.max(0, Math.max(3 - r, r - 4), Math.max(3 - c, c - 4)); });
const PASS = [0, 10, 15, 25, 45, 75, 120, 0];

function evalChess(g: Chess): number {
  const goal = g.rules.goal, b = g.b, us = g.stm;
  if (goal === 'lose') {
    let v = 0; for (let s = 0; s < 64; s++) { const p = b[s]; if (p) { const a = p < 0 ? -p : p; const w = [0, 100, 160, 150, 190, 170, 90][a]; v -= p > 0 ? w : -w; } }
    return v * us;
  }
  const ph = Math.min(24, g.ph); let v = (g.mg * ph + g.eg * (24 - ph)) / 24;
  // пешечная структура, лёгкая безопасность короля, пара слонов
  const wp = [0, 0, 0, 0, 0, 0, 0, 0], bp = [0, 0, 0, 0, 0, 0, 0, 0]; const wm = [9, 9, 9, 9, 9, 9, 9, 9], bm = [-1, -1, -1, -1, -1, -1, -1, -1]; let wb = 0, bb = 0;
  for (let s = 8; s < 56; s++) { const p = b[s]; if (p === 1) { wp[s & 7]++; if ((s >> 3) < wm[s & 7]) wm[s & 7] = s >> 3; } else if (p === -1) { bp[s & 7]++; if ((s >> 3) > bm[s & 7]) bm[s & 7] = s >> 3; } }
  // крайние чёрные пешки сверху и белые снизу для проходных
  const bt = [9, 9, 9, 9, 9, 9, 9, 9], wt = [-1, -1, -1, -1, -1, -1, -1, -1];
  for (let s = 8; s < 56; s++) { const p = b[s], c = s & 7, r = s >> 3; if (p === -1 && r < bt[c]) bt[c] = r; else if (p === 1 && r > wt[c]) wt[c] = r; }
  for (let s = 0; s < 64; s++) {
    const p = b[s]; if (!p) continue; const c = s & 7, r = s >> 3;
    if (p === 1) {
      if (wp[c] > 1) v -= 8; if (!(c && wp[c - 1]) && !(c < 7 && wp[c + 1])) v -= 12;
      if (!(bt[c] < r) && !(c && bt[c - 1] < r) && !(c < 7 && bt[c + 1] < r)) v += PASS[7 - r] * (ph < 12 ? 1.3 : .7);
    } else if (p === -1) {
      if (bp[c] > 1) v += 8; if (!(c && bp[c - 1]) && !(c < 7 && bp[c + 1])) v += 12;
      if (!(wt[c] > r) && !(c && wt[c - 1] > r) && !(c < 7 && wt[c + 1] > r)) v -= PASS[r] * (ph < 12 ? 1.3 : .7);
    } else if (p === 3) wb++; else if (p === -3) bb++;
    else if (p === 4) { if (!wp[c]) v += bp[c] ? 10 : 20; } else if (p === -4) { if (!bp[c]) v -= wp[c] ? 10 : 20; }
    else if (p === 6 && ph > 10) { for (let d = -9; d <= -7; d++) if (s + d >= 0 && b[s + d] === 1) v += 9; } else if (p === -6 && ph > 10) { for (let d = 7; d <= 9; d++) if (s + d < 64 && b[s + d] === -1) v -= 9; }
  }
  if (wb > 1) v += 30; if (bb > 1) v -= 30;
  // у соперника голый король: гоним его к краю и подводим своего
  if (ph < 13 && goal === 'mate') { let w = 0, k = 0; for (let s = 0; s < 64; s++) if (b[s] > 0) w++; else if (b[s] < 0) k++; if ((w === 1) !== (k === 1) && ph > 1) { const st = k === 1 ? 1 : -1, lk = g.ksq[k === 1 ? 1 : 0], sk = g.ksq[k === 1 ? 0 : 1], md = Math.abs((lk >> 3) - (sk >> 3)) + Math.abs((lk & 7) - (sk & 7)); v += st * (CENTER[lk] * 45 + (14 - md) * 14); } }
  if (goal === 'hill') v += (CENTER[g.ksq[1]] - CENTER[g.ksq[0]]) * 55;
  if (goal === 'checks') v += [0, 90, 280, 0][g.checks[0]] - [0, 90, 280, 0][g.checks[1]];
  return (v * us | 0) + 10;
}

export class ChessSearch {
  nodes = 0; end = 0; kill: number[][] = []; hist = new Int32Array(64 * 64); path: number[] = [];
  constructor(public g: Chess) {}
  order(l: number[], h: number, ply: number) {
    const b = this.g.b, k = this.kill[ply] || [], sc = l.map((m) => m === h ? 1e9 : isCap(m) ? 1e6 + VAL[Math.abs(b[(m >> 6) & 63]) || 1] * 10 - VAL[Math.abs(b[m & 63])] + mPromo(m) * 100 : mPromo(m) === 5 ? 9e5 : k[0] === m ? 8e5 : k[1] === m ? 7e5 : this.hist[(m & 63) * 64 + ((m >> 6) & 63)]);
    for (let i = 1; i < l.length; i++) { const m = l[i], s = sc[i]; let j = i - 1; while (j >= 0 && sc[j] < s) { l[j + 1] = l[j]; sc[j + 1] = sc[j]; j--; } l[j + 1] = m; sc[j + 1] = s; }
    return l;
  }
  tick() { if ((++this.nodes & 1023) === 0 && Date.now() > this.end) throw new Stop(); }
  special(ply: number) { const s = this.g.special(); return s ? (s === this.g.stm ? MATE - ply : ply - MATE) : 0; }
  legalAfter(us: number) { return !this.g.royal || !this.g.attacked(this.g.ksq[us > 0 ? 0 : 1], -us); }
  q(a: number, b: number, ply: number, dep: number): number {
    this.tick(); const g = this.g, sp = this.special(ply); if (sp) return sp;
    if (!g.royal) { // поддавки: взятия обязательны, спокойной оценки при бое нет
      const l = g.pseudo(true).filter(isCap); if (!l.length || dep > 10) { return evalChess(g) + (g.pseudo().length ? 0 : 0); }
      let best = -INF; for (const m of this.order(l, 0, ply)) { g.make(m); const s = -this.q(-b, -a, ply + 1, dep + 1); g.unmake(); if (s > best) best = s; if (s > a) a = s; if (a >= b) break; } return best;
    }
    const st = evalChess(g); if (st >= b || ply > 60) return st; if (st > a) a = st; let best = st;
    for (const m of this.order(g.pseudo(true), 0, ply)) {
      if (!mPromo(m) && st + VAL[Math.abs(g.b[(m >> 6) & 63]) || 1] + 200 < a) continue;
      if (dep > 2 && isCap(m) && VAL[Math.abs(g.b[m & 63])] > VAL[Math.abs(g.b[(m >> 6) & 63]) || 1] + 50 && g.attacked((m >> 6) & 63, -g.stm)) continue;
      const us = g.stm; g.make(m); if (!this.legalAfter(us)) { g.unmake(); continue; }
      const s = -this.q(-b, -a, ply + 1, dep + 1); g.unmake(); if (s > best) best = s; if (s > a) a = s; if (a >= b) break;
    }
    return best;
  }
  s(d: number, a: number, b: number, ply: number, nul: boolean): number {
    const g = this.g, sp = this.special(ply); if (sp) return sp;
    const ka = g.keyA(), kb = g.keyB(); const key = (ka >>> 0) * 1048576 + ((kb >>> 0) & 0xfffff);
    if (ply && (g.half >= 100 || this.path.includes(key))) return 0;
    const chk = g.inCheck(); if (chk) d++; if (d <= 0) return this.q(a, b, ply, 0); if (ply > 50) return evalChess(g); this.tick();
    const i = ka & TM; let h = 0;
    if (tf[i] && tk[i] === kb) { h = tm[i]; if (ply && td[i] >= d) { const s = fromTT(ts[i], ply); if (tf[i] === 1 || (tf[i] === 2 && s >= b) || (tf[i] === 3 && s <= a)) return s; } }
    if (nul && !chk && d >= 3 && g.royal && g.rules.goal === 'mate' && g.ph > 2 && b < MATE - 500 && evalChess(g) >= b) { g.makeNull(); this.path.push(key); const s = -this.s(d - 3, -b, -b + 1, ply + 1, false); this.path.pop(); g.unmakeNull(); if (s >= b) return s; }
    let l = g.pseudo(); if (!g.royal) { const c = l.filter(isCap); if (c.length) l = c; if (l.length === 1) d++; }
    this.order(l, h, ply); const a0 = a, us = g.stm; let best = -INF, bm = 0, n = 0; this.path.push(key);
    for (const m of l) {
      g.make(m); if (!this.legalAfter(us)) { g.unmake(); continue; } n++; let s: number;
      if (n === 1) s = -this.s(d - 1, -b, -a, ply + 1, true);
      else { const r = d >= 3 && n > 4 && !isCap(m) && !mPromo(m) && !chk ? (n > 12 ? 2 : 1) : 0; s = -this.s(d - 1 - r, -a - 1, -a, ply + 1, true); if (s > a && (r || s < b)) s = -this.s(d - 1, -b, -a, ply + 1, true); }
      g.unmake(); if (s > best) { best = s; bm = m; } if (s > a) a = s;
      if (a >= b) { if (!isCap(m)) { const k = (this.kill[ply] ??= [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } this.hist[(m & 63) * 64 + ((m >> 6) & 63)] += d * d; } break; }
    }
    this.path.pop();
    if (!n) return !g.royal ? MATE - ply : chk ? ply - MATE : 0;
    tk[i] = kb; tm[i] = bm; ts[i] = toTT(best, ply); td[i] = d; tf[i] = best >= b ? 2 : best > a0 ? 1 : 3; return best;
  }
  hint() { const i = this.g.keyA() & TM; return tf[i] && tk[i] === this.g.keyB() ? tm[i] : 0; }
}

function evalCheckers(g: Checkers): number {
  const { b, size: n, rules: ru, men, kings } = g; const kv = ru.flying ? (n === 10 ? 330 : 310) : 145; let v = (men[0] - men[1]) * 100 + (kings[0] - kings[1]) * kv; const tot = men[0] + men[1] + kings[0] + kings[1];
  let pos = 0; const e = n - 1;
  for (let s = 0; s < b.length; s++) {
    const p = b[s]; if (!p) continue; const r = s / n | 0, c = s % n, mid = c > 1 && c < n - 2 ? 3 : 0;
    if (p === 1) { const a = e - r; pos += a * (tot < n + 2 ? 5 : 2) + mid; if (r === e) pos += tot > n ? 7 : 0; if (a >= n - 3) pos += 12; if (r < e && ((c && b[s + n - 1] > 0) || (c < e && b[s + n + 1] > 0))) pos += 3; }
    else if (p === -1) { pos -= r * (tot < n + 2 ? 5 : 2) + mid; if (r === 0) pos -= tot > n ? 7 : 0; if (r >= n - 3) pos -= 12; if (r && ((c && b[s - n - 1] < 0) || (c < e && b[s - n + 1] < 0))) pos -= 3; }
    else { const cen = Math.min(r, e - r, c, e - c) * 3 + (r + c === e ? 12 : 0); pos += p > 0 ? cen : -cen; }
  }
  if (ru.goal === 'lose') return (-(v * 1) - pos * .3) * g.stm | 0;
  if (v) v += (v > 0 ? 1 : -1) * Math.max(0, 24 - tot) * 2; // размен выгоден сильной стороне
  return ((v + pos) * g.stm | 0) + 3;
}
const uniq = (l: CMove[]) => { if (l.length < 2 || l[0].caps.length < 2) return l; const s = new Set<string>(); return l.filter((m) => { const k = m.path[0] + '/' + m.path[m.path.length - 1] + '/' + [...m.caps].sort().join(); return !s.has(k) && !!s.add(k); }); };
export class CheckersSearch {
  nodes = 0; end = 0; hist = new Int32Array(10000); path: number[] = [];
  constructor(public g: Checkers) {}
  tick() { if ((++this.nodes & 511) === 0 && Date.now() > this.end) throw new Stop(); }
  code(m: CMove) { return (m.path[0] * 100 + m.path[m.path.length - 1]) * 16 + Math.min(15, m.caps.length) + 1; }
  s(d: number, a: number, b: number, ply: number): number {
    const g = this.g; this.tick(); const must = g.rules.must; let caps = g.caps();
    const ka = g.keyA(), kb = g.keyB(), key = (ka >>> 0) * 1048576 + ((kb >>> 0) & 0xfffff);
    if (ply && (this.path.includes(key) || g.dull())) return 0;
    if (d <= 0 && (!caps.length || ply > 40)) return evalCheckers(g); let st = -INF;
    if (d <= 0 && !must) { st = evalCheckers(g); if (st >= b) return st; if (st > a) a = st; }
    const l = d <= 0 || (caps.length && must) ? uniq(caps) : uniq(caps).concat(g.quietMoves()); if (!l.length) return g.rules.goal === 'lose' ? MATE - ply : ply - MATE;
    if (l.length === 1 && ply < 30) d++;
    const i = ka & TM; let h = 0;
    if (tf[i] && tk[i] === kb) { h = tm[i]; if (ply && td[i] >= d) { const s = fromTT(ts[i], ply); if (tf[i] === 1 || (tf[i] === 2 && s >= b) || (tf[i] === 3 && s <= a)) return s; } }
    if (l.length > 1) { const sc = new Map(l.map((m) => { const c = this.code(m); return [m, c === h ? 1e9 : m.caps.length * 1e6 + (m.king ? 5e5 : 0) + this.hist[m.path[0] * 100 + m.path[m.path.length - 1]]]; })); l.sort((x, y) => sc.get(y)! - sc.get(x)!); }
    const a0 = a; let best = st, bm = 0, n = 0; this.path.push(key);
    for (const m of l) {
      g.make(m); n++; let s: number;
      if (n === 1) s = -this.s(d - 1, -b, -a, ply + 1);
      else { const r = d >= 4 && n > 4 && !m.caps.length && !m.king ? 1 : 0; s = -this.s(d - 1 - r, -a - 1, -a, ply + 1); if (s > a && (r || s < b)) s = -this.s(d - 1, -b, -a, ply + 1); }
      g.unmake(); if (s > best) { best = s; bm = this.code(m); } if (s > a) a = s; if (a >= b) { if (!m.caps.length && d > 0) this.hist[m.path[0] * 100 + m.path[m.path.length - 1]] += d * d; break; }
    }
    this.path.pop(); if (d >= 0) { tk[i] = kb; tm[i] = bm; ts[i] = toTT(best, ply); td[i] = Math.min(100, d); tf[i] = best >= b ? 2 : best > a0 ? 1 : 3; } return best;
  }
}

/** Оценивает все ходы корня. multi=true даёт точные оценки каждого хода (для слабых ботов и разбора). */
export function think(game: Game, lim: Limits, multi = false): Found | null {
  const root = game.legal(); if (!root.length) return null; clearTT();
  const g = game.g; const S: any = g instanceof Chess ? new ChessSearch(g) : new CheckersSearch(g); const start = Date.now(); S.end = start + lim.ms; const hist = () => g.keys.slice(-1 - (g instanceof Chess ? g.half : g.quiet)); S.path = hist(); const depthG = g.st.length;
  let list = root.map((m) => ({ m, s: 0 })), done = 0;
  const run = (d: number, a: number, b: number) => S instanceof ChessSearch ? S.s(d, a, b, 1, true) : S.s(d, a, b, 1);
  const forced = root.length === 1;
  for (let d = 1; d <= lim.depth; d++) {
    const next: typeof list = []; let a = -INF;
    try {
      for (const x of list) {
        g.make(x.m.raw); let s: number;
        if (multi || !next.length) s = -run(d - 1, -INF, INF); else { s = -run(d - 1, -a - 1, -a); if (s > a) s = -run(d - 1, -INF, -a); }
        g.unmake(); next.push({ m: x.m, s }); if (s > a) a = s;
      }
    } catch (e) {
      if (!(e instanceof Stop)) throw e; while (g.st.length > depthG) g.unmake();
      S.path = hist(); if (!done) { list = next.concat(list.slice(next.length)); } else if (!multi && next.length) { // частично просмотренная глубина: берём лучший из неё
        const top = next.reduce((p, c) => (c.s > p.s ? c : p)); list = [top, ...list.filter((x) => x.m !== top.m)]; } break;
    }
    next.sort((x, y) => y.s - x.s); list = next; done = d; if (forced && d >= 6) break; if (Math.abs(list[0].s) > MATE - 200 && d > MATE - Math.abs(list[0].s)) break; if (!multi && Date.now() - start > lim.ms * .6) break;
  }
  const pv: string[] = [list[0].m.id];
  return { id: list[0].m.id, score: list[0].s, depth: done, nodes: S.nodes, lines: list.map((x) => ({ id: x.m.id, score: x.s })), pv };
}
