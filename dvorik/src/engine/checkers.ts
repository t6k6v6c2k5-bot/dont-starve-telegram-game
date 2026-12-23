// Шашки: одна реализация на все варианты, поведение задаётся флагами правил.
// Клетка 0 — левый верх (сторона чёрных внизу списка сверху). 1 простая, 2 дамка; белые > 0.
import type { Result } from './chess';
export interface CheckersRules {
  kind: 'checkers'; size: 8 | 10;
  back: boolean;      // простые бьют назад
  flying: boolean;    // дальнобойная дамка
  must: boolean;      // бить обязательно
  max: boolean;       // правило большинства
  promo: 'go' | 'stop' | 'pass'; // дошла до края во время боя: стала дамкой и бьёт дальше | остановилась | бьёт дальше простой
  goal: 'win' | 'lose';
  first: 1 | -1;
}
export interface CMove { path: number[]; caps: number[]; king: boolean /* стала дамкой */ }
const D4 = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const RAYC: Record<number, Int8Array[][]> = {};
function rays(n: number) {
  if (RAYC[n]) return RAYC[n]; const out: Int8Array[][] = [];
  for (let s = 0; s < n * n; s++) out.push(D4.map(([dr, dc]) => { const a = []; let r = (s / n | 0) + dr, c = s % n + dc; while (r >= 0 && r < n && c >= 0 && c < n) { a.push(r * n + c); r += dr; c += dc; } return Int8Array.from(a); }));
  return (RAYC[n] = out);
}
let sd = 0x1234567;
const rn = () => { sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5; return sd | 0; };
const HA = Int32Array.from({ length: 5 * 100 }, rn), HB = Int32Array.from({ length: 5 * 100 }, rn), HS = [rn(), rn()];

export class Checkers {
  size: number; b: Int8Array; stm: 1 | -1; ha = 0; hb = 0;
  men = [0, 0]; kings = [0, 0];
  quiet = 0; // полуходов подряд только дамками и без взятий
  road = 0;  // полуходов подряд: одинокая дамка держит большак против трёх
  st: any[] = []; keys: number[] = []; R: Int8Array[][];
  constructor(public rules: CheckersRules, setup?: string) {
    const n = this.size = rules.size; this.b = new Int8Array(n * n); this.R = rays(n); this.stm = rules.first;
    if (setup) this.load(setup); else {
      const rows = n === 8 ? 3 : 4;
      for (let s = 0; s < n * n; s++) { const r = s / n | 0; if ((r + s % n) % 2 === 0) continue; if (r < rows) this.put(-1, s); else if (r >= n - rows) this.put(1, s); }
      this.keys.push(this.key());
    }
  }
  put(p: number, s: number) { this.b[s] = p; const i = (p + 2) * 100 + s; this.ha ^= HA[i]; this.hb ^= HB[i]; (p === 1 || p === -1 ? this.men : this.kings)[p > 0 ? 0 : 1]++; }
  del(s: number) { const p = this.b[s]; this.b[s] = 0; const i = (p + 2) * 100 + s; this.ha ^= HA[i]; this.hb ^= HB[i]; (p === 1 || p === -1 ? this.men : this.kings)[p > 0 ? 0 : 1]--; }
  /** w:<клетки через запятую, К = дамка>:b... Пример "w c3,Kd4 b e5 b" */
  load(s: string) {
    this.b.fill(0); this.ha = this.hb = 0; this.men = [0, 0]; this.kings = [0, 0]; const [, w, , bl, t] = s.split(' ');
    for (const [l, k] of [[w, 1], [bl, -1]] as const) if (l && l !== '-') for (const q of l.split(',')) { const K = q[0] === 'K'; this.put(k * (K ? 2 : 1), this.idx(K ? q.slice(1) : q)); }
    this.stm = t === 'b' ? -1 : 1; this.quiet = 0; this.road = 0; this.keys = [this.key()];
  }
  dump() { const l = (k: number) => { const o: string[] = []; this.b.forEach((p, s) => { if (p * k > 0) o.push((p * k === 2 ? 'K' : '') + this.name(s)); }); return o.join(',') || '-'; }; return `w ${l(1)} b ${l(-1)} ${this.stm > 0 ? 'w' : 'b'}`; }
  name(s: number) { return 'abcdefghij'[s % this.size] + (this.size - (s / this.size | 0)); }
  idx(q: string) { return q.charCodeAt(0) - 97 + (this.size - +q.slice(1)) * this.size; }
  num(s: number) { return (s >> 1) + 1; }
  keyA() { return this.ha ^ (this.stm > 0 ? 0 : HS[0]); }
  keyB() { return this.hb ^ (this.stm > 0 ? 0 : HS[1]); }
  key() { return (this.keyA() >>> 0) * 1048576 + ((this.keyB() >>> 0) & 0xfffff); }
  last(side: number) { return side > 0 ? 0 : this.size - 1; }

  caps(): CMove[] {
    const out: CMove[] = [], b = this.b, us = this.stm, n = this.size;
    for (let s = 0; s < b.length; s++) if (b[s] * us > 0) {
      const p = b[s]; b[s] = 0; this.jump(s, p * us === 2, p * us === 2, [s], [], out, us); b[s] = p;
    }
    if (this.rules.max && out.length > 1) { let m = 0; for (const x of out) if (x.caps.length > m) m = x.caps.length; return out.filter((x) => x.caps.length === m); }
    return out;
  }
  /** продолжение боя с клетки s; возвращает true, если есть куда бить */
  private jump(s: number, king: boolean, was: boolean, path: number[], caps: number[], out: CMove[], us: number): boolean {
    const b = this.b, n = this.size, ru = this.rules, last = this.last(us); let any = false;
    if (out.length > 400) return true;
    for (let d = 0; d < 4; d++) {
      const ray = this.R[s][d], fwd = us > 0 ? d < 2 : d > 1;
      if (!king) {
        if (!fwd && !ru.back) continue; if (ray.length < 2) continue;
        const v = ray[0], t = ray[1]; if (b[v] * us >= 0 || caps.includes(v) || b[t]) continue;
        any = true; path.push(t); caps.push(v);
        const reach = (t / n | 0) === last;
        if (reach && ru.promo === 'go') { if (!this.jump(t, true, was, path, caps, out, us)) out.push({ path: path.slice(), caps: caps.slice(), king: true }); }
        else if (reach && ru.promo === 'stop') out.push({ path: path.slice(), caps: caps.slice(), king: true });
        else if (!this.jump(t, false, was, path, caps, out, us)) out.push({ path: path.slice(), caps: caps.slice(), king: reach });
        path.pop(); caps.pop();
      } else {
        let i = 0; if (ru.flying) while (i < ray.length && !b[ray[i]]) i++;
        if (i >= ray.length - 1) continue; const v = ray[i]; if (b[v] * us >= 0 || caps.includes(v) || b[ray[i + 1]]) continue;
        any = true; caps.push(v); const lands: number[] = [];
        for (let j = i + 1; j < ray.length && !b[ray[j]]; j++) { lands.push(ray[j]); if (!ru.flying) break; }
        let cont = false; const from = out.length;
        for (const t of lands) { path.push(t); if (this.jump(t, true, was, path, caps, out, us)) cont = true; path.pop(); }
        if (!cont) { out.length = from; for (const t of lands) out.push({ path: [...path, t], caps: caps.slice(), king: !was }); }
        caps.pop();
      }
    }
    return any;
  }
  quietMoves(): CMove[] {
    const out: CMove[] = [], b = this.b, us = this.stm, n = this.size, last = this.last(us);
    for (let s = 0; s < b.length; s++) {
      const p = b[s] * us; if (p <= 0) continue;
      for (let d = 0; d < 4; d++) {
        if (p === 1 && !(us > 0 ? d < 2 : d > 1)) continue; const ray = this.R[s][d];
        for (let i = 0; i < ray.length && !b[ray[i]]; i++) { out.push({ path: [s, ray[i]], caps: [], king: p === 1 && (ray[i] / n | 0) === last }); if (p === 1 || !this.rules.flying) break; }
      }
    }
    return out;
  }
  legal(): CMove[] { const c = this.caps(); if (c.length && this.rules.must) return c; return c.concat(this.quietMoves()); }
  make(m: CMove) {
    const f = m.path[0], t = m.path[m.path.length - 1], p = this.b[f], us = this.stm;
    this.st.push([m, p, m.caps.map((c) => this.b[c]), this.quiet, this.road]);
    this.del(f); for (const c of m.caps) this.del(c); this.put(m.king ? us * 2 : p, t);
    this.quiet = m.caps.length || p === us ? 0 : this.quiet + 1; this.stm = -us as 1 | -1;
    this.road = this.onRoad() ? this.road + 1 : 0;
  }
  unmake() {
    const [m, p, cs, q, r] = this.st.pop(); this.stm = -this.stm as 1 | -1; this.del(m.path[m.path.length - 1]); this.put(p, m.path[0]);
    for (let i = 0; i < cs.length; i++) this.put(cs[i], m.caps[i]); this.quiet = q; this.road = r;
  }
  private onRoad() {
    if (this.men[0] || this.men[1] || !this.rules.flying || this.size !== 8) return false; const [w, b] = this.kings; if (!((w === 1 && b === 3) || (b === 1 && w === 3))) return false;
    const l = w === 1 ? 2 : -2; for (let i = 0; i < 8; i++) if (this.b[(7 - i) * 8 + i] === l) return true; return false;
  }
  play(m: CMove) { this.make(m); this.keys.push(this.key()); }
  undo() { this.unmake(); this.keys.pop(); }
  reps() { const k = this.keys[this.keys.length - 1]; let n = 0; for (const x of this.keys) if (x === k) n++; return n; }
  /** ничейные лимиты без учёта повторений */
  dull(): string | null {
    const ru = this.rules, k = this.kings;
    if (ru.goal === 'lose') return this.quiet >= 60 ? 'quiet' : null;
    if (!this.men[0] && !this.men[1] && ru.flying) {
      if (k[0] >= 1 && k[1] >= 1 && k[0] + k[1] <= 3 && this.quiet >= 10) return 'few';
      if (this.road >= 10) return 'road';
      if (this.size === 10 && Math.min(k[0], k[1]) === 1 && k[0] + k[1] === 4 && this.quiet >= 32) return 'few';
    }
    const lim = !ru.flying ? 80 : ru.size === 10 ? 50 : ru.max ? 40 : 30;
    return this.quiet >= lim ? 'quiet' : null;
  }
  /** сколько полуходов осталось до ничьей по счётчику */
  drawLeft(): number | null {
    const ru = this.rules, k = this.kings, q = this.quiet; if (ru.goal === 'lose') return 60 - q; const l = [(!ru.flying ? 80 : ru.size === 10 ? 50 : ru.max ? 40 : 30) - q];
    if (!this.men[0] && !this.men[1] && ru.flying) { if (k[0] >= 1 && k[1] >= 1 && k[0] + k[1] <= 3) l.push(10 - q); if (this.road) l.push(10 - this.road); if (this.size === 10 && Math.min(k[0], k[1]) === 1 && k[0] + k[1] === 4) l.push(32 - q); } return Math.min(...l);
  }
  result(): Result {
    if (!this.legal().length) {
      const l = -this.stm as 1 | -1, i = this.stm > 0 ? 0 : 1, none = !(this.men[i] + this.kings[i]);
      return this.rules.goal === 'lose' ? { winner: this.stm, reason: none ? 'gaveall' : 'blocked' } : { winner: l, reason: none ? 'allcaptured' : 'blocked' };
    }
    if (this.reps() >= 3) return { winner: 0, reason: 'repetition' };
    const d = this.dull(); return d ? { winner: 0, reason: d } : null;
  }
  canWin(side: number) { const i = side > 0 ? 0 : 1; return this.men[i] + this.kings[i] > 0; }
  id(m: CMove) { return m.path.map((s) => this.name(s)).join(m.caps.length ? 'x' : '-'); }
  find(id: string) { return this.legal().find((m) => this.id(m) === id); }
  san(m: CMove) {
    const num = this.size === 10, q = (s: number) => (num ? '' + this.num(s) : this.name(s)); const a = q(m.path[0]), z = q(m.path[m.path.length - 1]);
    return m.caps.length ? a + (num ? 'x' : ':') + z : a + '-' + z;
  }
}
