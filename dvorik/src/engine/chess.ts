// Шахматы: позиция, генерация ходов, правила вариантов.
// Клетка 0 = a8, 63 = h1. Белые > 0, чёрные < 0. 1 пешка 2 конь 3 слон 4 ладья 5 ферзь 6 король
export type ChessGoal = 'mate' | 'hill' | 'checks' | 'lose';
export interface ChessRules { kind: 'chess'; start: 'classic' | 'fischer'; goal: ChessGoal }

export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const FL_EP = 1 << 15, FL_CASTLE = 1 << 16, FL_CAP = 1 << 17, FL_DBL = 1 << 18;
export const mFrom = (m: number) => m & 63;
export const mTo = (m: number) => (m >> 6) & 63;
export const mPromo = (m: number) => (m >> 12) & 7;
export const isCap = (m: number) => (m & FL_CAP) !== 0;
export const isEp = (m: number) => (m & FL_EP) !== 0;
export const isCastle = (m: number) => (m & FL_CASTLE) !== 0;

export const sqName = (s: number) => 'abcdefgh'[s & 7] + (8 - (s >> 3));
export const sqIdx = (n: string) => n.charCodeAt(0) - 97 + (8 - +n[1]) * 8;

// предрасчёт лучей
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
const RAYS: Int8Array[][] = [], KNIGHT: Int8Array[] = [], KING: Int8Array[] = [];
for (let s = 0; s < 64; s++) {
  const r = s >> 3, c = s & 7;
  RAYS.push(DIRS.map(([dr, dc]) => {
    const a: number[] = [];
    for (let i = 1; i < 8; i++) { const y = r + dr * i, x = c + dc * i; if (y < 0 || y > 7 || x < 0 || x > 7) break; a.push(y * 8 + x); }
    return Int8Array.from(a);
  }));
  const j = (l: number[][]) => Int8Array.from(l.map(([a, b]) => [r + a, c + b]).filter(([y, x]) => y >= 0 && y < 8 && x >= 0 && x < 8).map(([y, x]) => y * 8 + x));
  KNIGHT.push(j([[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]));
  KING.push(j(DIRS));
}

let seed = 0x9e3779b9 | 0;
const rnd32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const ZA = Int32Array.from({ length: 13 * 64 }, rnd32), ZB = Int32Array.from({ length: 13 * 64 }, rnd32);
const ZS = [rnd32(), rnd32()], ZCA = Int32Array.from({ length: 256 }, rnd32), ZCB = Int32Array.from({ length: 256 }, rnd32);
const ZEA = Int32Array.from({ length: 65 }, rnd32), ZEB = Int32Array.from({ length: 65 }, rnd32);
const ZKA = Int32Array.from({ length: 8 }, rnd32), ZKB = Int32Array.from({ length: 8 }, rnd32);

// PeSTO
const MGV = [0, 82, 337, 365, 477, 1025, 0], EGV = [0, 94, 281, 297, 512, 936, 0], PH = [0, 0, 1, 1, 2, 4, 0];
const T = (s: string) => s.trim().split(/[\s,]+/).map(Number);
const MG = [[],
T('0 0 0 0 0 0 0 0 98 134 61 95 68 126 34 -11 -6 7 26 31 65 56 25 -20 -14 13 6 21 23 12 17 -23 -27 -2 -5 12 17 6 10 -25 -26 -4 -4 -10 3 3 33 -12 -35 -1 -20 -23 -15 24 38 -22 0 0 0 0 0 0 0 0'),
T('-167 -89 -34 -49 61 -97 -15 -107 -73 -41 72 36 23 62 7 -17 -47 60 37 65 84 129 73 44 -9 17 19 53 37 69 18 22 -13 4 16 13 28 19 21 -8 -23 -9 12 10 19 17 25 -16 -29 -53 -12 -3 -1 18 -14 -19 -105 -21 -58 -33 -17 -28 -19 -23'),
T('-29 4 -82 -37 -25 -42 7 -8 -26 16 -18 -13 30 59 18 -47 -16 37 43 40 35 50 37 -2 -4 5 19 50 37 37 7 -2 -6 13 13 26 34 12 10 4 0 15 15 15 14 27 18 10 4 15 16 0 7 21 33 1 -33 -3 -14 -21 -13 -12 -39 -21'),
T('32 42 32 51 63 9 31 43 27 32 58 62 80 67 26 44 -5 19 26 36 17 45 61 16 -24 -11 7 26 24 35 -8 -20 -36 -26 -12 -1 9 -7 6 -23 -45 -25 -16 -17 3 0 -5 -33 -44 -16 -20 -9 -1 11 -6 -71 -19 -13 1 17 16 7 -37 -26'),
T('-28 0 29 12 59 44 43 45 -24 -39 -5 1 -16 57 28 54 -13 -17 7 8 29 56 47 57 -27 -27 -16 -16 -1 17 -2 1 -9 -26 -9 -10 -2 -4 3 -3 -14 2 -11 -2 -5 2 14 5 -35 -8 11 2 8 15 -3 1 -1 -18 -9 10 -15 -25 -31 -50'),
T('-65 23 16 -15 -56 -34 2 13 29 -1 -20 -7 -8 -4 -38 -29 -9 24 2 -16 -20 6 22 -22 -17 -20 -12 -27 -30 -25 -14 -36 -49 -1 -27 -39 -46 -44 -33 -51 -14 -14 -22 -46 -44 -30 -15 -27 1 7 -8 -64 -43 -16 9 8 -15 36 12 -54 8 -28 24 14')];
const EG = [[],
T('0 0 0 0 0 0 0 0 178 173 158 134 147 132 165 187 94 100 85 67 56 53 82 84 32 24 13 5 -2 4 17 17 13 9 -3 -7 -7 -8 3 -1 4 7 -6 1 0 -5 -1 -8 13 8 8 10 13 0 2 -7 0 0 0 0 0 0 0 0'),
T('-58 -38 -13 -28 -31 -27 -63 -99 -25 -8 -25 -2 -9 -25 -24 -52 -24 -20 10 9 -1 -9 -19 -41 -17 3 22 22 22 11 8 -18 -18 -6 16 25 16 17 4 -18 -23 -3 -1 15 10 -3 -20 -22 -42 -20 -10 -5 -2 -20 -23 -44 -29 -51 -23 -15 -22 -18 -50 -64'),
T('-14 -21 -11 -8 -7 -9 -17 -24 -8 -4 7 -12 -3 -13 -4 -14 2 -8 0 -1 -2 6 0 4 -3 9 12 9 14 10 3 2 -6 3 13 19 7 10 -3 -9 -12 -3 8 10 13 3 -7 -15 -14 -18 -7 -1 4 -9 -15 -27 -23 -9 -23 -5 -9 -16 -5 -17'),
T('13 10 18 15 12 12 8 5 11 13 13 11 -3 3 8 3 7 7 7 5 4 -3 -5 -3 4 3 13 1 2 1 -1 2 3 5 8 4 -5 -6 -8 -11 -4 0 -5 -1 -7 -12 -8 -16 -6 -6 0 2 -9 -9 -11 -3 -9 2 3 -1 -5 -13 4 -20'),
T('-9 22 22 27 27 19 10 20 -17 20 32 41 58 25 30 0 -20 6 9 49 47 35 19 9 3 22 24 45 57 40 57 36 -18 28 19 47 31 34 39 23 -16 -27 15 6 9 17 10 5 -22 -23 -30 -16 -16 -23 -36 -32 -33 -28 -22 -43 -5 -32 -20 -41'),
T('-74 -35 -18 -18 -11 15 4 -17 -12 17 14 17 17 38 23 11 10 17 23 15 20 45 44 13 -8 22 24 27 26 33 26 3 -18 -4 21 24 27 23 9 -11 -19 -3 11 21 23 16 7 -9 -27 -11 4 13 14 4 -5 -17 -53 -34 -21 -11 -28 -14 -24 -43')];
export const PMG = new Int32Array(13 * 64), PEG = new Int32Array(13 * 64);
for (let p = 1; p <= 6; p++) for (let s = 0; s < 64; s++) {
  PMG[(6 + p) * 64 + s] = MGV[p] + MG[p][s]; PEG[(6 + p) * 64 + s] = EGV[p] + EG[p][s];
  PMG[(6 - p) * 64 + s] = -(MGV[p] + MG[p][s ^ 56]); PEG[(6 - p) * 64 + s] = -(EGV[p] + EG[p][s ^ 56]);
}

export function fischerRow(id: number): string {
  id = ((id % 960) + 960) % 960;
  const a: string[] = Array(8).fill('');
  a[(id % 4) * 2 + 1] = 'B'; id = id >> 2;
  a[(id % 4) * 2] = 'B'; id = id >> 2;
  const free = () => a.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
  a[free()[id % 6]] = 'Q'; id = Math.floor(id / 6);
  const [n1, n2] = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]][id];
  const f = free(); a[f[n1]] = 'N'; a[f[n2]] = 'N';
  const g = free(); a[g[0]] = 'R'; a[g[1]] = 'K'; a[g[2]] = 'R';
  return a.join('');
}

export type Result = { winner: 1 | -1 | 0; reason: string } | null;

export class Chess {
  size = 8;
  b = new Int8Array(64);
  stm: 1 | -1 = 1;
  cr = [-1, -1, -1, -1]; // клетки ладей: белые кор., белые ферз., чёрные кор., чёрные ферз.
  ep = -1; half = 0; full = 1;
  ksq = [0, 0]; checks = [0, 0];
  ha = 0; hb = 0; mg = 0; eg = 0; ph = 0;
  cnt = [0, 0];
  st: any[] = []; keys: number[] = [];
  castleAllowed: boolean; royal: boolean;
  constructor(public rules: ChessRules, startId = 518, fen?: string) {
    this.royal = rules.goal !== 'lose'; this.castleAllowed = this.royal;
    const row = rules.start === 'fischer' ? fischerRow(startId) : 'RNBQKBNR';
    this.setFen(fen ?? `${row.toLowerCase()}/pppppppp/8/8/8/8/PPPPPPPP/${row} w KQkq - 0 1`);
  }
  put(p: number, s: number) {
    this.b[s] = p; const i = (p + 6) * 64 + s;
    this.ha ^= ZA[i]; this.hb ^= ZB[i]; this.mg += PMG[i]; this.eg += PEG[i];
    this.ph += PH[p < 0 ? -p : p]; this.cnt[p > 0 ? 0 : 1]++;
    if (p === 6) this.ksq[0] = s; else if (p === -6) this.ksq[1] = s;
  }
  del(s: number) {
    const p = this.b[s], i = (p + 6) * 64 + s; this.b[s] = 0;
    this.ha ^= ZA[i]; this.hb ^= ZB[i]; this.mg -= PMG[i]; this.eg -= PEG[i];
    this.ph -= PH[p < 0 ? -p : p]; this.cnt[p > 0 ? 0 : 1]--;
  }
  setFen(fen: string) {
    this.b.fill(0); this.ha = this.hb = this.mg = this.eg = this.ph = 0; this.cnt = [0, 0]; this.st = []; this.keys = [];
    const [pos, s, cas, ep, h, f, chk] = fen.split(' ');
    let i = 0;
    for (const ch of pos) {
      if (ch === '/') continue;
      if (ch >= '1' && ch <= '8') { i += +ch; continue; }
      const p = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1; this.put(ch < 'a' ? p : -p, i++);
    }
    this.stm = s === 'b' ? -1 : 1; this.cr = [-1, -1, -1, -1];
    if (this.castleAllowed) for (const c of cas || '') {
      if (c === '-') continue;
      const w = c < 'a', base = w ? 56 : 0, k = this.ksq[w ? 0 : 1], rk = w ? R : -R; let sq = -1, l = c.toLowerCase();
      if (k >> 3 !== base >> 3) continue;
      if (l === 'k') { for (let x = base + 7; x > k; x--) if (this.b[x] === rk) { sq = x; break; } }
      else if (l === 'q') { for (let x = base; x < k; x++) if (this.b[x] === rk) { sq = x; break; } }
      else { const x = base + l.charCodeAt(0) - 97; if (this.b[x] === rk) sq = x; }
      if (sq >= 0) this.cr[(w ? 0 : 2) + (sq > k ? 0 : 1)] = sq;
    }
    this.ep = ep && ep !== '-' ? sqIdx(ep) : -1; this.half = +h || 0; this.full = +f || 1;
    const m = chk && /^\+(\d)\+(\d)$/.exec(chk); this.checks = m ? [+m[1], +m[2]] : [0, 0];
    this.keys.push(this.keyNum());
  }
  fen() {
    let s = '';
    for (let r = 0; r < 8; r++) {
      let e = 0;
      for (let c = 0; c < 8; c++) { const p = this.b[r * 8 + c]; if (!p) { e++; continue; } if (e) s += e; e = 0; const l = 'pnbrqk'[Math.abs(p) - 1]; s += p > 0 ? l.toUpperCase() : l; }
      if (e) s += e; if (r < 7) s += '/';
    }
    const cr = this.cr.map((q, i) => q < 0 ? '' : this.rules.start === 'fischer' ? (i < 2 ? 'ABCDEFGH' : 'abcdefgh')[q & 7] : 'KQkq'[i]).join('') || '-';
    return `${s} ${this.stm > 0 ? 'w' : 'b'} ${cr} ${this.ep < 0 ? '-' : sqName(this.ep)} ${this.half} ${this.full}` + (this.rules.goal === 'checks' ? ` +${this.checks[0]}+${this.checks[1]}` : '');
  }
  crBits() { const c = this.cr; return (c[0] >= 0 ? 1 : 0) | (c[1] >= 0 ? 2 : 0) | (c[2] >= 0 ? 4 : 0) | (c[3] >= 0 ? 8 : 0); }
  epReal() { // взятие на проходе реально возможно (для ключа повторений)
    if (this.ep < 0) return 64; const f = this.ep & 7, o = this.ep + (this.stm > 0 ? 8 : -8), p = this.stm * P;
    return (f > 0 && this.b[o - 1] === p) || (f < 7 && this.b[o + 1] === p) ? this.ep : 64;
  }
  keyA() { const e = this.epReal(); return this.ha ^ (this.stm > 0 ? 0 : ZS[0]) ^ ZCA[this.crBits()] ^ ZEA[e] ^ ZKA[this.checks[0]] ^ ZKB[4 + this.checks[1]]; }
  keyB() { const e = this.epReal(); return this.hb ^ (this.stm > 0 ? 0 : ZS[1]) ^ ZCB[this.crBits()] ^ ZEB[e] ^ ZKB[this.checks[0]] ^ ZKA[4 + this.checks[1]]; }
  keyNum() { return (this.keyA() >>> 0) * 1048576 + ((this.keyB() >>> 0) & 0xfffff); }

  attacked(s: number, by: number): boolean {
    const b = this.b, f = s & 7;
    // пешки: белая бьёт вверх (s-7,s-9) => белая пешка на s+7/s+9
    if (by > 0) { if (s < 56) { if (f > 0 && b[s + 7] === P) return true; if (f < 7 && b[s + 9] === P) return true; } }
    else if (s > 7) { if (f > 0 && b[s - 9] === -P) return true; if (f < 7 && b[s - 7] === -P) return true; }
    const kn = KNIGHT[s], n = by * N; for (let i = 0; i < kn.length; i++) if (b[kn[i]] === n) return true;
    const kg = KING[s], k = by * K; for (let i = 0; i < kg.length; i++) if (b[kg[i]] === k) return true;
    const ry = RAYS[s], q = by * Q, rk = by * R, bi = by * B;
    for (let d = 0; d < 8; d++) { const a = ry[d]; for (let i = 0; i < a.length; i++) { const p = b[a[i]]; if (p) { if (p === q || p === (d < 4 ? rk : bi)) return true; break; } } }
    return false;
  }
  inCheck(side: number = this.stm) { return this.royal && this.attacked(this.ksq[side > 0 ? 0 : 1], -side); }

  pseudo(capsOnly = false): number[] {
    const b = this.b, us = this.stm, out: number[] = [];
    const add = (f: number, t: number, fl: number) => out.push(f | t << 6 | fl);
    const pawn = (f: number, t: number, fl: number) => {
      if (t < 8 || t > 55) { for (const p of this.royal ? [Q, N, R, B] : [Q, N, R, B, K]) out.push(f | t << 6 | p << 12 | fl); } else out.push(f | t << 6 | fl);
    };
    for (let s = 0; s < 64; s++) {
      const p = b[s] * us; if (p <= 0) continue;
      if (p === P) {
        const d = us > 0 ? -8 : 8, t = s + d, c = s & 7;
        if (!b[t]) { if (!capsOnly || t < 8 || t > 55) pawn(s, t, 0); if (!capsOnly && (s >> 3) === (us > 0 ? 6 : 1) && !b[t + d]) add(s, t + d, FL_DBL); }
        if (c > 0) { const x = t - 1; if (b[x] * us < 0) pawn(s, x, FL_CAP); else if (x === this.ep) add(s, x, FL_CAP | FL_EP); }
        if (c < 7) { const x = t + 1; if (b[x] * us < 0) pawn(s, x, FL_CAP); else if (x === this.ep) add(s, x, FL_CAP | FL_EP); }
      } else if (p === N || p === K) {
        const l = p === N ? KNIGHT[s] : KING[s];
        for (let i = 0; i < l.length; i++) { const v = b[l[i]] * us; if (v < 0) add(s, l[i], FL_CAP); else if (!v && !capsOnly) add(s, l[i], 0); }
        if (p === K && !capsOnly && this.castleAllowed) this.castles(s, out);
      } else {
        const ry = RAYS[s];
        for (let d = p === B ? 4 : 0, e = p === R ? 4 : 8; d < e; d++) {
          const a = ry[d];
          for (let i = 0; i < a.length; i++) { const v = b[a[i]] * us; if (v > 0) break; if (v < 0) { add(s, a[i], FL_CAP); break; } if (!capsOnly) add(s, a[i], 0); }
        }
      }
    }
    return out;
  }
  private castles(k: number, out: number[]) {
    const o = this.stm > 0 ? 0 : 2, base = this.stm > 0 ? 56 : 0;
    if (this.cr[o] < 0 && this.cr[o + 1] < 0) return;
    if (this.attacked(k, -this.stm)) return;
    for (let i = 0; i < 2; i++) {
      const r = this.cr[o + i]; if (r < 0) continue;
      const kt = base + (i ? 2 : 6), rt = base + (i ? 3 : 5);
      const lo = Math.min(k, r, kt, rt), hi = Math.max(k, r, kt, rt); let ok = true;
      for (let x = lo; x <= hi && ok; x++) if (x !== k && x !== r && this.b[x]) ok = false;
      if (!ok) continue;
      // путь короля не под ударом (ладья и король временно сняты)
      const kp = this.b[k], rp = this.b[r]; this.b[k] = 0; this.b[r] = 0;
      for (let x = Math.min(k, kt); x <= Math.max(k, kt) && ok; x++) if (x !== k && this.attacked(x, -this.stm)) ok = false;
      if (ok) { this.b[rt] = rp; if (this.attacked(kt, -this.stm)) ok = false; this.b[rt] = 0; }
      this.b[k] = kp; this.b[r] = rp;
      if (ok) out.push(k | r << 6 | FL_CASTLE);
    }
  }
  make(m: number) {
    const f = m & 63, t = (m >> 6) & 63, us = this.stm, p = this.b[f], pr = (m >> 12) & 7; let cap = 0, cs = t;
    const c = this.cr;
    if (m & FL_CAP) { if (m & FL_EP) cs = t + (us > 0 ? 8 : -8); cap = this.b[cs]; }
    this.st.push([m, cap, cs, c[0], c[1], c[2], c[3], this.ep, this.half, this.checks[0], this.checks[1], this.ksq[0], this.ksq[1]]);
    if (m & FL_CASTLE) {
      const base = us > 0 ? 56 : 0, kside = t > f, rk = this.b[t]; this.del(f); this.del(t); this.put(p, base + (kside ? 6 : 2)); this.put(rk, base + (kside ? 5 : 3));
    } else { if (cap) this.del(cs); this.del(f); this.put(pr ? pr * us : p, t); }
    if (p === us * K) { const o = us > 0 ? 0 : 2; c[o] = c[o + 1] = -1; }
    for (let i = 0; i < 4; i++) if (c[i] === f || c[i] === t) c[i] = -1;
    this.ep = m & FL_DBL ? (f + t) >> 1 : -1;
    this.half = cap || p === us * P ? 0 : this.half + 1; if (us < 0) this.full++;
    this.stm = -us as 1 | -1;
    if (this.rules.goal === 'checks' && this.attacked(this.ksq[us > 0 ? 1 : 0], us)) this.checks[us > 0 ? 0 : 1] = Math.min(3, this.checks[us > 0 ? 0 : 1] + 1);
  }
  unmake() {
    const u = this.st.pop(); if (u.length === 2) { this.ep = u[0]; this.half = u[1]; this.stm = -this.stm as 1 | -1; return; }
    const m = u[0], f = m & 63, t = (m >> 6) & 63, us = -this.stm as 1 | -1; this.stm = us;
    if (m & FL_CASTLE) {
      const base = us > 0 ? 56 : 0, kside = t > f, kt = base + (kside ? 6 : 2), rt = base + (kside ? 5 : 3); this.del(kt); this.del(rt); this.put(us * K, f); this.put(us * R, t);
    } else { const p = this.b[t]; this.del(t); this.put((m >> 12) & 7 ? us * P : p, f); if (u[1]) this.put(u[1], u[2]); }
    this.cr = [u[3], u[4], u[5], u[6]]; this.ep = u[7]; this.half = u[8]; this.checks[0] = u[9]; this.checks[1] = u[10]; this.ksq[0] = u[11]; this.ksq[1] = u[12];
    if (us < 0) this.full--;
  }
  // ход, пропустивший соперника через «null move»
  makeNull() { this.st.push([this.ep, this.half]); this.ep = -1; this.half++; this.stm = -this.stm as 1 | -1; }
  unmakeNull() { const u = this.st.pop(); this.ep = u[0]; this.half = u[1]; this.stm = -this.stm as 1 | -1; }

  legal(): number[] {
    if (this.special()) return [];
    let l = this.pseudo();
    if (!this.royal) { const c = l.filter(isCap); return c.length ? c : l; }
    const us = this.stm; const o: number[] = [];
    for (const m of l) { this.make(m); if (!this.attacked(this.ksq[us > 0 ? 0 : 1], -us)) o.push(m); this.unmake(); }
    return o;
  }
  /** досрочная победа по цели варианта */
  special(): 1 | -1 | 0 {
    const g = this.rules.goal;
    if (g === 'hill') { for (const i of [0, 1]) { const k = this.ksq[i]; if (k === 27 || k === 28 || k === 35 || k === 36) return i ? -1 : 1; } }
    else if (g === 'checks') { if (this.checks[0] >= 3) return 1; if (this.checks[1] >= 3) return -1; }
    else if (g === 'lose') { if (!this.cnt[0]) return 1; if (!this.cnt[1]) return -1; }
    return 0;
  }
  insufficient(): boolean {
    const g = this.rules.goal; if (g === 'hill' || g === 'lose') return false;
    const m: number[] = []; for (let s = 0; s < 64; s++) { const p = Math.abs(this.b[s]); if (p && p !== K) { if (p === P || p === R || p === Q) return false; m.push(p === B ? 10 + ((s >> 3) + s & 1) : p); } }
    if (g === 'checks') return m.length === 0;
    return m.length <= 1 || (m.every((x) => x === m[0]) && m[0] >= 10);
  }
  /** есть ли у стороны чем выиграть (для просрочки времени) */
  canWin(side: number): boolean {
    if (this.rules.goal !== 'mate') return true;
    for (let s = 0; s < 64; s++) if (this.b[s] * side > 0 && this.b[s] !== side * K) return true; return false;
  }
  play(m: number) { this.make(m); this.keys.push(this.keyNum()); }
  undo() { this.unmake(); this.keys.pop(); }
  reps() { const k = this.keys[this.keys.length - 1]; let n = 0; for (const x of this.keys) if (x === k) n++; return n; }
  result(): Result {
    const g = this.rules.goal, sp = this.special();
    if (sp) return { winner: sp, reason: g === 'hill' ? 'hill' : g === 'checks' ? 'checks' : 'gaveall' };
    if (!this.legal().length) {
      if (g === 'lose') return { winner: this.stm, reason: 'gaveall' };
      return this.inCheck() ? { winner: -this.stm as 1 | -1, reason: 'mate' } : { winner: 0, reason: 'stalemate' };
    }
    if (this.insufficient()) return { winner: 0, reason: 'material' };
    if (this.half >= 100) return { winner: 0, reason: 'fifty' };
    if (this.reps() >= 3) return { winner: 0, reason: 'repetition' };
    return null;
  }
  id(m: number) { return sqName(m & 63) + sqName((m >> 6) & 63) + (mPromo(m) ? '  nbrqk'[mPromo(m)] : ''); }
  find(id: string) { return this.legal().find((m) => this.id(m) === id); }
  san(m: number): string {
    const f = m & 63, t = (m >> 6) & 63, p = Math.abs(this.b[f]); let s = '';
    if (m & FL_CASTLE) s = t > f ? 'O-O' : 'O-O-O';
    else if (p === P) s = (isCap(m) ? 'abcdefgh'[f & 7] + 'x' : '') + sqName(t) + (mPromo(m) ? '=' + '  NBRQK'[mPromo(m)] : '');
    else {
      const same = this.legal().filter((x) => x !== m && ((x >> 6) & 63) === t && !isCastle(x) && this.b[x & 63] === this.b[f]).map((x) => x & 63); let d = '';
      if (same.length) d = !same.some((x) => (x & 7) === (f & 7)) ? sqName(f)[0] : !same.some((x) => x >> 3 === f >> 3) ? sqName(f)[1] : sqName(f);
      s = '  NBRQK'[p] + d + (isCap(m) ? 'x' : '') + sqName(t);
    }
    this.play(m); const c = this.inCheck(), r = c && !this.legal().length && !this.special(); this.undo();
    return s + (r ? '#' : c ? '+' : '');
  }
}
