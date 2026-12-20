// "Я дома": my own flat as a scene of its own. While it is open the city does not draw at all.
import { flatBase } from './flatbase.js';
import { hashStr as hash } from './schedule.js';
import { applyPatch, flatPlan, drawFlat, stairPlan, walkGrid, itemSprite, loadFurn, CATALOG } from './interior.js';
import { ASSET_V } from './assetv.js';
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], DIAG = [[0, 1], [2, 1], [2, 3], [0, 3]]; // NE SE SW NW as two straight steps
import { seatsOf, tableOf, drawFigure, tvScreen, deskScreen, panOn, mug, centre, dirTo, toAv, sizeOf, CHANNELS } from './homelife.js';

const S = 14, TOP = 64; // interior.js: pixels per half-metre cell, wall height above row 0
const KIND = { fridge: ['eat', 5], weights: ['sport', 15], cat: ['fun', 0], sink: ['', 0] }; // the needs an activity feeds (worker /api/home/act) and after how long
const SEAT = new Set(['sofa', 'chair', 'stool']);
const DO = { // what tapping a piece of furniture does
  sofa: 'Отдыхаю на диване 🛋', bed: n => n ? 'Сплю 😴' : 'Валяюсь на кровати', tv: 'Смотрю телевизор 📺', stove: 'Готовлю ужин 🍳', kettle: 'Ставлю чайник ☕',
  fridge: 'Ищу, что поесть 🧀', desk: 'Сижу за компьютером 💻', cat: 'Глажу кота 🐈', bath: 'Набираю ванну 🛁', sink: 'Умываюсь', wc: 'Занято 🚽',
  books: 'Читаю 📖', tree: 'Любуюсь ёлкой 🎄', chair: 'Сижу в кресле', table: 'Пью чай за столом ☕', stool: 'Сижу на табуретке', unit: 'Перебираю хрусталь',
  china: 'Перебираю хрусталь', closet: 'Выбираю, что надеть', washer: 'Запускаю стирку 🫧', weights: 'Качаюсь 💪', mirror: 'Смотрюсь в зеркало', heater: 'Грею руки',
  ficus: 'Поливаю фикус 🪴', plant: 'Поливаю герань 🪴', cactus: 'Поливаю кактус 🌵', lamp: 'Щёлкаю торшером', shoes: 'Переобуваюсь', hooks: 'Вешаю куртку',
};
const CSS = `#home{position:fixed;inset:0;z-index:4;background:#1d1a28;touch-action:none;user-select:none;-webkit-user-select:none}
#home canvas{position:absolute;inset:0;width:100%;height:100%}
#home .hm-top{position:absolute;left:10px;right:10px;top:calc(var(--top, 0px) + 8px);display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:18px;background:rgba(40,30,38,.78);color:#ffe9c7;font:600 14px system-ui;backdrop-filter:blur(6px)}
#home .hm-top b{font-size:16px}#home .hm-top small{display:block;font-weight:500;opacity:.75;font-size:12px}#home .hm-top .hm-clk{margin-left:auto;text-align:right}
#home .hm-bot{position:absolute;left:10px;right:10px;bottom:calc(var(--bot, 0px) + 12px);display:flex;align-items:center;gap:8px}
#home .hm-st{flex:1;min-width:0;padding:7px 14px;border-radius:18px;background:rgba(40,30,38,.78);color:#ffe9c7;font:600 13px/1.25 system-ui;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;align-self:center}
#home button{min-height:44px;padding:0 16px;border:0;border-radius:999px;background:#ffd27a;color:#3a2a20;font:700 15px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#home button.sec{width:44px;padding:0;background:rgba(255,233,199,.92);font-size:20px}
#home .hm-fl{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);padding:14px 22px;border-radius:18px;background:rgba(40,30,38,.85);color:#ffe9c7;font:700 22px system-ui;pointer-events:none}
#toast{z-index:40}`;

const byDepth = (a, b) => a.y - b.y;
export class HomeScene {
  constructor(o) { this.o = o; this.opt = {}; this.p = null; this.raf = 0; this.av = null; this.path = null; this.act = ''; this.frame = this.frame.bind(this); }
  isOpen() { return !!this.p; }
  build() {
    if (this.el) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const el = this.el = document.createElement('div'); el.id = 'home'; el.hidden = true;
    el.innerHTML = '<canvas></canvas><div class="hm-top"><div><b class="hm-h">🏠 Дома</b><small class="hm-sub"></small></div><div class="hm-clk"><b class="hm-t"></b><small class="hm-w"></small></div></div>'
      + '<div class="hm-bot"><div class="hm-st"></div><button class="sec" data-k="edit" aria-label="Обустройство">🛠</button><button class="sec" data-k="phone" aria-label="Телефон">📱</button><button data-k="out">🚪 На улицу</button></div><div class="hm-fl" hidden></div>';
    document.body.appendChild(el);
    this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d');
    el.querySelector('[data-k=out]').onclick = () => { if (!this.p) return; if (this.opt.onOut) this.opt.onOut(); else this.close(true); };
    el.querySelector('[data-k=edit]').onclick = () => this.o.edit && this.o.edit();
    el.querySelector('[data-k=phone]').onclick = () => this.o.phone && this.o.phone();
    this.resize = () => this.fit();
    // Drag pans a flat wider than the screen; a short touch is a tap
    this.cv.addEventListener('pointerdown', e => { if (!e.isPrimary) return; this.cv.setPointerCapture(e.pointerId); this.down = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: this.cx, moved: false }; });
    this.cv.addEventListener('pointermove', e => { const down = this.down; if (!down || down.id !== e.pointerId) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 8) down.moved = true; if (down.moved) { this.cx = down.cx - dx / this.s; this.panT = performance.now(); this.place(); } });
    this.cv.addEventListener('pointerup', e => { if (this.down?.id !== e.pointerId) return; if (!this.down.moved) this.tap(e.clientX, e.clientY); this.down = null; });
    this.cv.addEventListener('lostpointercapture', e => { if (this.down?.id === e.pointerId) this.down = null; });
  }
  // home: { ti, tj, bi, floor, levels, street, district }
  // opt: { owner: whose flat (its look), title, outLabel, onOut, others: () => [{ n, x, y, look, a }], stairs: { door, then } }
  open(home, opt = {}) {
    loadFurn('?v=' + ASSET_V); // the drawn furniture (the flat bakes again once it is in)
    if (!home || this.isOpen()) return false;
    this.build(); this.opt = opt; this.home = home; this.figs = new Map(); this.items = []; this.view = {}; this.nextInfo = 0;
    const id = home.ti + '_' + home.tj + ':' + home.bi, f = (home.floor | 0) + 1, lv = home.levels | 0, owner = opt.owner || (this.o.who ? this.o.who() : '');
    const { seed, opts } = this.base = flatBase(home, owner, opt.month || this.o.kyiv().getUTCMonth() + 1, opt.patch);
    this.flat = () => {
      const p = flatPlan(seed, opts);
      return (opt.patch && applyPatch(p, opt.patch)) || p;
    };
    this.el.querySelector('[data-k=edit]').hidden = !!opt.owner;
    this.el.querySelector('.hm-h').textContent = opt.title || '🏠 Дома';
    this.el.querySelector('[data-k=out]').textContent = opt.outLabel || '🚪 На улицу';
    this.el.querySelector('.hm-sub').textContent = [home.street, home.floor != null ? f + '-й этаж' : '', home.district].filter(Boolean).join(' · ');
    if (opt.stairs && lv > 1) this.enterStairs(id, lv, f, opt.stairs); else this.enterFlat();
    addEventListener('resize', this.resize);
    this.el.hidden = false;
    this.visible(true);
    if (this.o.changed) this.o.changed(true);
    return true;
  }
  setPlan(p) { this.p = p; this.grid = walkGrid(p); this.cx = null; this.panT = 0; this.path = null; this.pending = null; this.act = ''; this.job = {}; this.goal = this.tvOn = this.deskOn = this.panOn = this.cup = null; this.togetherT = 0; this.togetherDone = false; }
  enterFlat() {
    this.mode = 'flat'; this.setPlan(this.flat());
    const d = this.p.doors[0]; this.door = [d[0], d[1]];
    this.av = { x: d[0], y: d[1], dir: 'up', step: 0, pose: 'stand' };
    const inn = this.near(d[0], d[1] - 3); if (inn) this.go(inn, null);
    this.fit(); this.status(this.opt.owner ? 'В гостях · нажми на мебель' : 'Дома · нажми на мебель');
  }
  // the stairwell: in at the street door, up the flights floor by floor (a counter), along the landing to the door, a knock
  enterStairs(id, lv, f, st) {
    this.mode = 'stairs'; this.setPlan(stairPlan(id + '#stairs', { levels: lv }));
    const P = this.p, n = P.doors.length - 3, di = 3 + hash(id + ':' + f) % n, dd = P.doors[di];
    this.av = { x: P.doors[0][0], y: P.doors[0][1], dir: 'up', step: 0 }; this.fit();
    const fl = this.el.querySelector('.hm-fl'), wait = ms => new Promise(r => { this.stairTimer = setTimeout(r, ms); }), walk = to => new Promise(r => { this.go(to, null); if (this.path) this.arrived = r; else r(); });
    this.status('Поднимаюсь на ' + f + '-й этаж…');
    (async () => {
      await walk([9, 7]);
      for (let k = 2; k <= f && this.p === P; k++) { fl.hidden = false; fl.textContent = '⬆ ' + k + '-й этаж'; this.av.y = 7; await wait(f > 6 ? 450 : 750); }
      if (this.p !== P) return; fl.hidden = true;
      await walk([dd[0], 1]); if (this.p !== P) return;
      this.av.dir = 'up'; this.status('Тук-тук-тук… 🚪'); if (this.o.buzz) this.o.buzz('medium');
      await wait(1600); if (this.p !== P) return;
      this.status(st.text || 'Дверь открывается'); await wait(700); if (this.p !== P) return;
      this.enterFlat(); if (st.then) st.then();
    })();
  }
  close(out) {
    if (!this.p) return;
    removeEventListener('resize', this.resize);
    clearTimeout(this.stairTimer); this.down = null;
    this.p = null; this.mode = null; this.el.hidden = true; this.el.querySelector('.hm-fl').hidden = true; cancelAnimationFrame(this.raf); this.raf = 0;
    this.arrived = null; this.path = null; this.items.length = 0; this.figs.clear(); this.opt = {}; this.flat = null; this.grid = null;
    if (this.o.changed) this.o.changed(false, out);
  }
  fit() {
    this.shade = null;
    const dpr = Math.min(3, devicePixelRatio || 1), W = innerWidth, H = innerHeight, cv = this.cv;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const bw = this.bw = this.p.w * S + 8, bh = this.p.h * S + TOP + 8, top = 70, bot = 80;
    const fit = Math.min(Math.max((W - 16) / bw, Math.min(2.6 * (W - 16) / bw, 2.6)), (H - top - bot) / bh); // close enough to feel at home: a wide flat pans, the camera follows me
    this.s = Math.max(1, Math.floor(fit * dpr)) / dpr; // whole device pixels per art pixel: crisp
    this.oy = Math.round(top + (H - top - bot - bh * this.s) / 2 + TOP * this.s);
    this.dpr = dpr; if (this.cx == null) this.cx = (this.av.x + 0.5) * S; this.place();
  }
  place() { // the horizontal camera: centred on cx (art px from cell 0), kept inside the flat
    const W = innerWidth, s = this.s, span = this.bw * s;
    if (span <= W - 16) { this.ox = Math.round((W - span) / 2 + 4 * s); this.cx = (this.bw / 2 - 4); return; }
    const lo = (W - 8) / s / 2 - 4 - 4, hi = this.bw - 4 - (W - 8) / s / 2 + 4; this.cx = Math.max(lo, Math.min(hi, this.cx));
    this.ox = Math.round(W / 2 - this.cx * s);
  }
  cellAt(px, py) { return [Math.floor((px - this.ox) / (S * this.s)), Math.floor((py - this.oy) / (S * this.s))]; }
  free(x, y) { return x >= 0 && y >= 0 && x < this.p.w && y < this.p.h && this.grid[y * this.p.w + x] > 0; }
  near(x, y) { // the closest walkable cell, by straight distance
    let best = null, bd = 1e9;
    for (let j = 0; j < this.p.h; j++) for (let i = 0; i < this.p.w; i++) if (this.free(i, j)) { const d = (i - x) ** 2 + (j - y) ** 2; if (d < bd) { bd = d; best = [i, j]; } }
    return best;
  }
  itemAt(x, y) {
    let hit = null;
    for (const it of this.p.items) {
      const c = CATALOG[it[0]], [w, h] = it[3] % 2 ? [c.h, c.w] : [c.w, c.h];
      if (x >= it[1] && y >= it[2] - (c.height > 1.2 ? 2 : 0) && x < it[1] + w && y < it[2] + h) hit = it; // tall things also catch taps on their upper part
    }
    return hit;
  }
  tap(px, py) {
    if (!this.p || this.mode !== 'flat') return;
    const [x, y] = this.cellAt(px, py), it = this.itemAt(x, y);
    if (it) { if (this.o.buzz) this.o.buzz('light'); this.use(it); return; }
    if (y < 0 && this.p.windows.some(w => x >= w[0] && x < w[0] + 2)) { this.status('За окном: ' + (this.o.weather() || 'зима')); return; }
    this.job = {}; this.stand();
    const to = this.free(x, y) ? [x, y] : this.near(x, y);
    if (to) this.go(to, null);
  }
  // walking: Dijkstra over 8 directions (a diagonal step only where both of its corners are open), then the corners
  // nobody would take are pulled straight, so I walk lines across a room instead of a staircase of cells
  step(i, d) { // the cell one step from i in direction d (0..7: N E S W NE SE SW NW), or -1
    const g = this.grid, w = this.p.w;
    if (d < 4) return g[i] & (1 << d) ? i + DX[d] + DY[d] * w : -1;
    const a = DIAG[d - 4][0], b = DIAG[d - 4][1], ia = g[i] & (1 << a) ? i + DX[a] + DY[a] * w : -1, ib = g[i] & (1 << b) ? i + DX[b] + DY[b] * w : -1;
    return ia >= 0 && ib >= 0 && g[ia] & (1 << b) && g[ib] & (1 << a) ? ia + DX[b] + DY[b] * w : -1;
  }
  dists(from) { // cost (cells) and the previous cell of every cell reachable from 'from'
    const n = this.p.w * this.p.h, w = this.p.w, cost = new Float32Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const s0 = from[1] * w + from[0]; if (!this.grid[s0]) return null; cost[s0] = 0;
    for (;;) {
      let i = -1, bc = 1e9; for (let k = 0; k < n; k++) if (!done[k] && cost[k] < bc) { bc = cost[k]; i = k; }
      if (i < 0) break; done[i] = 1;
      for (let d = 0; d < 8; d++) { const j = this.step(i, d); if (j >= 0) { const c = bc + (d < 4 ? 1 : 1.4142); if (c < cost[j]) { cost[j] = c; prev[j] = i; } } }
    }
    return { cost, prev };
  }
  clear(x0, y0, x1, y1) { // can I walk straight from cell to cell? every crossing on the way must be a legal step
    const w = this.p.w, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4);
    let ci = Math.round(y0) * w + Math.round(x0);
    for (let k = 1; k <= n; k++) {
      const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n), j = y * w + x;
      if (j === ci) continue;
      let ok = false; for (let d = 0; d < 8 && !ok; d++) ok = this.step(ci, d) === j;
      if (!ok) return false; ci = j;
    }
    return true;
  }
  route(from, to) {
    const w = this.p.w, D = this.dists(from); if (!D) return [];
    let i = to[1] * w + to[0]; if (D.cost[i] >= 1e9) return [];
    const cells = []; for (; i >= 0; i = D.prev[i]) cells.push([i % w, Math.floor(i / w)]); cells.reverse();
    const out = [cells[0]]; let k = 0;
    while (k < cells.length - 1) { let m = cells.length - 1; while (m > k + 1 && !this.clear(cells[k][0], cells[k][1], cells[m][0], cells[m][1])) m--; out.push(cells[m]); k = m; }
    return out;
  }
  go(to, act) {
    const at = [Math.round(this.av.x), Math.round(this.av.y)], path = this.route(at, to);
    if (!path.length) return;
    if (path.length === 1 && Math.hypot(this.av.x - to[0], this.av.y - to[1]) < 0.05) { this.path = this.pending = null; this.act = act ? act.txt : ''; if (act) this.status(act.txt); return; }
    if (path.length === 1) path.push(path[0]);
    this.path = path; this.pi = 1; this.pending = act; this.act = '';
    this.mark = { x: to[0], y: to[1], t: performance.now() };
    if (act) this.status('Иду…');
  }
  // ---- activities: one job at a time; a new tap cancels the old one (its promises simply never go on)
  stand() {
    const a = this.av; if (!a) return;
    if (a.back) { a.x = a.back[0]; a.y = a.back[1]; a.back = null; }
    a.pose = 'stand'; a.seatCol = a.blanket = null; a.chair = 0; a.side = 0; a.carry = null; this.goal = null; this.tvOn = this.deskOn = this.panOn = null;
  }
  walk(to) { const tok = this.job; return new Promise(r => { this.go(to, null); const done = () => r(this.job === tok && !!this.p); if (this.path) this.arrived = done; else done(); }); }
  wait(ms) { const tok = this.job; return new Promise(r => setTimeout(() => r(this.job === tok && !!this.p), ms)); }
  approach(it, front) { // the nearest reachable cell next to a piece (front: in front of it if any is)
    const [w, h] = sizeOf(it), at = [Math.round(this.av.x), Math.round(this.av.y)];
    let best = null, bl = 1e9; const D = this.dists(at); if (!D) return null;
    const R = this.p.rooms.find(r => it[1] >= r.x && it[1] < r.x + r.w && it[2] >= r.y && it[2] < r.y + r.h);
    const inR = (i, j) => !R || i >= R.x && i < R.x + R.w && j >= R.y && j < R.y + R.h;
    if (front) for (let i = it[1]; i < it[1] + w; i++) { const j = it[2] + h; if (this.free(i, j) && inR(i, j)) { const L = D.cost[j * this.p.w + i]; if (L < bl) { bl = L; best = [i, j]; } } }
    if (best) return best;
    // beside it, in its own room (never across a wall), along a side rather than at a corner
    for (const corner of [false, true]) {
      for (let j = it[2] - 1; j <= it[2] + h; j++) for (let i = it[1] - 1; i <= it[1] + w; i++) {
        const sideX = i >= it[1] && i < it[1] + w, sideY = j >= it[2] && j < it[2] + h;
        if (sideX === sideY && !corner || !this.free(i, j) || !inR(i, j)) continue;
        const L = D.cost[j * this.p.w + i]; if (L < bl) { bl = L; best = [i, j]; }
      }
      if (best) return best;
    }
    return null;
  }
  face(it) { const a = this.av, [cx, cy] = centre(it); a.dir = dirTo(cx - (a.x + 0.5) * S, cy - (a.y + 0.8) * S); }
  seatPose(F) { // the reported spot of a seated or lying figure: take the seat's facing, side and colours from this flat
    F.sk = F.x + ',' + F.y;
    for (const it of this.p.items) for (const st of seatsOf(it)) {
      const v = toAv(st.px, st.py); if (Math.hypot(F.x - v.x, F.y - v.y) > 0.3) continue;
      const col = CATALOG[it[0]].color; F.dir = st.dir; F.side = st.side || 0;
      F.seatCol = st.pose === 'sit' && it[0] !== 'stool' ? col : st.pose === 'sit' ? '#ba7148' : null; F.blanket = it[0] === 'bed' ? col : null;
      return;
    }
  }
  seatFree(it) { // a seat on it nobody else takes
    const taken = [...this.figs.values()];
    return seatsOf(it).find(st => { const v = toAv(st.px, st.py); return !taken.some(f => Math.hypot(f.x - v.x, f.y - v.y) < 0.8); });
  }
  nearest(codes, from) { // the closest piece of these kinds with a free seat
    let best = null, bd = 1e9; const [fx, fy] = from;
    for (const it of this.p.items) if (codes.includes(it[0]) && this.seatFree(it)) { const [cx, cy] = centre(it), d = Math.hypot(cx - fx, cy - fy); if (d < bd) { bd = d; best = it; } }
    return best;
  }
  async sitOn(it, look) { // walk up, then settle on the seat; look: what to face (a piece) or null
    const st = this.seatFree(it); if (!st) return false;
    const to = it[0] === 'stool' || it[0] === 'chair' || it[0] === 'sofa' || it[0] === 'bed' || it[0] === 'bath' ? this.approach(it) : null;
    if (!to || !(await this.walk(to))) return false;
    const a = this.av, v = toAv(st.px, st.py);
    a.back = [Math.round(a.x), Math.round(a.y)]; a.x = v.x; a.y = v.y; a.pose = st.pose; a.dir = st.dir; a.side = st.side || 0;
    const col = CATALOG[it[0]].color; a.seatCol = st.pose === 'sit' && it[0] !== 'stool' ? col : st.pose === 'sit' ? '#ba7148' : null; a.blanket = it[0] === 'bed' ? col : null;
    if (look && it[0] === 'stool') { const [cx, cy] = centre(look); a.dir = dirTo(cx - st.px, cy - st.py); } // a sofa or an armchair faces its own way
    return st;
  }
  timed(kind, sec, done) { if (kind) this.goal = { kind, at: performance.now() + sec * 1000, tok: this.job, done }; }
  async use(it) {
    const tok = this.job = {}, code = it[0], night = this.o.night() > 0.5, a = this.av, h = this.o.kyiv().getUTCHours();
    const watching = this.tvOn === it && a.pose === 'sit';
    if (watching) { this.ch = (this.ch + 1) % CHANNELS.length; this.status('📺 ' + CHANNELS[this.ch].n); return; } // tapping the TV again: next channel
    this.stand();
    const ok = () => this.job === tok && this.p, guests = this.figs.size > 0;
    if (code === 'tv') {
      const seat = this.nearest(['sofa', 'chair'], centre(it));
      if (seat) { if (!(await this.sitOn(seat, it))) return; } else { const to = this.approach(it); if (!to || !(await this.walk(to))) return; }
      if (!ok()) return;
      this.tvOn = it; this.ch = this.ch ?? ((h * 7) % CHANNELS.length); this.status('📺 ' + CHANNELS[this.ch].n + ' · нажми на ТВ — другой канал');
      this.timed('tv', 20);
    } else if (SEAT.has(code)) {
      if (!(await this.sitOn(it, this.p.items.find(q => q[0] === 'table' && code === 'stool' && Math.hypot(centre(q)[0] - centre(it)[0], centre(q)[1] - centre(it)[1]) < 40) || null))) return this.busy(it);
      this.status(code === 'stool' ? (guests ? 'Сидим на кухне, болтаем ☕' : 'Сижу на кухне') : code === 'chair' ? 'Сижу в кресле 🪑' : guests ? 'Сидим на диване вместе 🛋' : 'Отдыхаю на диване 🛋');
      if (code === 'sofa') this.timed('nap', 40);
    } else if (code === 'table') {
      const st = this.nearest(['stool'], centre(it)); if (!st) return this.status('Все табуретки заняты');
      if (await this.sitOn(st, it)) this.status(guests ? 'Сидим на кухне, болтаем ☕' : 'Сижу за столом');
    } else if (code === 'bed') {
      if (!(await this.sitOn(it, null))) return this.busy(it);
      this.status(night ? 'Сплю 😴 Спокойной ночи' : 'Прилёг отдохнуть 😌'); this.timed(night ? 'sleep' : 'nap', night ? 15 : 25);
    } else if (code === 'bath') {
      if (!(await this.sitOn(it, null))) return this.busy(it);
      this.status('Принимаю душ 🚿'); this.timed('shower', 10, () => { this.status('Свежий и чистый ✨'); setTimeout(() => { if (this.job === tok) this.stand(); }, 1500); });
    } else if (code === 'kettle' || code === 'stove') {
      const to = this.approach(it); if (!to || !(await this.walk(to))) return; this.face(it);
      const tea = code === 'kettle' && (h >= 21 || h < 6), cook = code === 'stove';
      this.status(cook ? (h < 11 ? 'Жарю яичницу 🍳' : 'Готовлю ужин 🍳') : tea ? 'Завариваю чай 🍵' : guests ? 'Варю кофе на всех ☕' : 'Варю кофе ☕');
      if (cook) this.panOn = it;
      if (!(await this.wait(cook ? 5000 : 3500))) return;
      this.panOn = null; a.carry = cook ? 'plate' : 'cup'; this.status(cook ? 'Несу тарелку к столу…' : 'Несу чашку…');
      const seat = this.nearest(['stool'], centre(it)) || this.nearest(['chair', 'sofa'], centre(it));
      const table = this.p.items.find(q => q[0] === 'table');
      if (seat) {
        const st = await this.sitOn(seat, seat[0] === 'stool' ? table : null); if (!st || !ok()) return;
        if (seat[0] === 'stool' && table) { const [tx, ty] = centre(table); this.cup = { x: st.px + (tx - st.px) * 0.55, y: ty - 10, t: performance.now(), what: a.carry }; a.carry = null; }
      }
      this.status(cook ? (guests ? 'Ужинаем вместе 🍽' : 'Ужинаю 🍽') : tea ? 'Пью чай 🍵' : guests ? 'Пьём кофе вместе ☕' : 'Пью кофе на кухне ☕');
      this.timed(cook ? 'cook' : tea ? 'tea' : 'coffee', cook ? 8 : 10);
    } else if (code === 'books') {
      const to = this.approach(it); if (!to || !(await this.walk(to))) return; this.face(it);
      this.status('Выбираю книгу 📖'); if (!(await this.wait(1500))) return; a.carry = 'book';
      const seat = this.nearest(['chair', 'sofa'], centre(it)) || this.nearest(['stool'], centre(it));
      if (seat && !(await this.sitOn(seat, null))) return;
      if (!ok()) return; a.carry = 'book'; this.status('Читаю 📖'); this.timed('read', 20);
    } else if (code === 'desk') {
      const to = this.approach(it, true); if (!to || !(await this.walk(to))) return; this.face(it);
      a.back = [a.x, a.y]; a.pose = 'sit'; a.seatCol = '#3a3f48'; a.chair = 1; if (a.dir === 'up') a.y -= 0.15; else if (a.dir === 'left') a.x += 0.35; else if (a.dir === 'right') a.x -= 0.35; // at its side: the chair pulled out a little
      this.deskOn = it; this.status('Играю на компьютере 🎮'); this.timed('game', 25);
    } else {
      const to = this.approach(it); if (!to || !(await this.walk(to))) return; this.face(it);
      const t = DO[code], txt = typeof t === 'function' ? t(night) : t || CATALOG[code].name; this.status(txt);
      const k = KIND[code]; if (k && k[1]) this.timed(k[0], k[1]);
    }
  }
  drawCup(g, now, t) {
    const c = this.cup, fresh = Math.max(0, 1 - (now - c.t) / 120000);
    if (c.what === 'plate') { g.fillStyle = '#f3f1ea'; g.fillRect(Math.round(c.x - 4), Math.round(c.y), 8, 2); g.fillStyle = fresh > 0.3 ? '#e8a33c' : '#d9d3c4'; g.fillRect(Math.round(c.x - 2), Math.round(c.y - 1), 4, 2); } else mug(g, c.x, c.y, t, fresh);
  }
  // the furniture in front of a figure, drawn again over it (the flat is one baked picture under the figures),
  // with what shows on it; not the seat, bed or bath the figure is on
  cover(g, f, night, now, t) {
    const fx = (f.x + 0.5) * S, fy = (f.y + 0.8) * S, on = f.pose && f.pose !== 'stand', p = this.p;
    for (const it of p.items) {
      const sp = itemSprite(p, it);
      if (sp.front <= fy + 1 || fx + 14 < sp.x0 || fx - 14 > sp.x0 + sp.w || fy - 50 > sp.y0 + sp.h || fy + 6 < sp.y0) continue;
      if (on) { const [w, h] = sizeOf(it); if (f.x + 0.5 > it[1] - 0.2 && f.x + 0.5 < it[1] + w + 0.2 && f.y + 0.8 > it[2] - 0.3 && f.y + 0.8 < it[2] + h + 0.4) continue; }
      if (night < 1) g.drawImage(sp.day, sp.x0, sp.y0);
      if (night > 0) { const al = g.globalAlpha; if (night < 1) g.globalAlpha = al * night; g.drawImage(sp.dusk, sp.x0, sp.y0); g.globalAlpha = al; }
      if (it[0] === 'tree') garland(g, sp, t, night);
      if (it === this.tvOn) tvScreen(g, it, this.ch, t);
      if (it === this.deskOn) deskScreen(g, it, t);
      if (it === this.panOn) panOn(g, it, t);
      if (this.cup && this.cup.x > sp.x0 && this.cup.x < sp.x0 + sp.w && this.cup.y > sp.y0 && this.cup.y < sp.front) this.drawCup(g, now, t);
    }
  }
  busy(it) { this.status(CATALOG[it[0]].name + ': место занято'); }
  status(t) { this.el.querySelector('.hm-st').textContent = t; if (this.av) this.av.act = t; }
  visible(on) {
    if (!this.p) return;
    if (!on) { cancelAnimationFrame(this.raf); this.raf = 0; }
    else if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  }
  frame(now) {
    this.raf = 0;
    if (!this.p) return;
    const dt = Math.min(0.1, (now - this.last) / 1000), t = now / 1000; this.last = now;
    const a = this.av;
    if (this.path) { // up to 4.4 cells (2.2 m) a second: speeds up from a stand, slows down for the last steps
      let rest = 0; for (let k = this.pi, px = a.x, py = a.y; k < this.path.length; k++) { rest += Math.hypot(this.path[k][0] - px, this.path[k][1] - py); px = this.path[k][0]; py = this.path[k][1]; }
      const top = this.mode === 'stairs' ? 4.4 : 4.4; a.v = Math.min(top, (a.v || 0) + dt * 14, Math.max(1.2, rest * 4));
      let left = dt * a.v;
      while (left > 0 && this.path) {
        const [tx, ty] = this.path[this.pi], dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
        if (d > 1e-4) { const ax = Math.abs(dx), ay = Math.abs(dy), hz = a.dir === 'left' || a.dir === 'right'; if (hz ? ay > ax * 1.3 : ax > ay * 1.3) a.dir = ax > ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); else if (hz) a.dir = dx > 0 ? 'right' : 'left'; else a.dir = dy > 0 ? 'down' : 'up'; }
        const m = Math.min(d, left); a.walked = (a.walked || 0) + m;
        if (d <= left) { a.x = tx; a.y = ty; left -= d; if (++this.pi >= this.path.length) { this.path = null; a.v = 0; if (this.arrived) { const r = this.arrived; this.arrived = null; r(); } } }
        else { a.x += dx / d * left; a.y += dy / d * left; left = 0; }
      }
      a.step = this.path ? 1 + Math.floor(a.walked * 1.5) % 4 : 0;
      if (!this.path && this.pending) { const p = this.pending; this.pending = null; this.act = p.txt; this.status(p.txt); const dx = p.x - a.x, dy = p.y - a.y; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    }
    if (now - this.panT > 2500) { const want = (a.x + 0.5) * S, c0 = this.cx; this.cx += (want - this.cx) * (1 - Math.exp(-dt * 3)); this.place(); if (Math.abs(this.cx - c0) < 1e-3) this.cx = c0; } // the camera follows me unless I have just panned
    if (this.goal && now >= this.goal.at) { const G = this.goal; this.goal = null; if (G.tok === this.job) { if (this.o.acted) this.o.acted(G.kind); if (G.done) G.done(); } }
    const view = this.view;
    if (now >= this.nextInfo) {
      this.nextInfo = now + 1000;
      const k = this.o.kyiv(), tm = String(k.getUTCHours()).padStart(2, '0') + ':' + String(k.getUTCMinutes()).padStart(2, '0');
      if (tm !== this.tm) this.el.querySelector('.hm-t').textContent = this.tm = tm;
      const w = this.o.weather() || ''; if (w !== this.wTxt) this.el.querySelector('.hm-w').textContent = this.wTxt = w;
      view.night = this.o.night(); view.snow = this.o.snow(); this.look = this.o.look();
    }
    const g = this.g, s = this.s, night = view.night;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = night > 0.5 ? '#16131f' : '#2a2433'; g.fillRect(0, 0, innerWidth, innerHeight);
    view.scale = s * 2 * S; view.ox = this.ox; view.oy = this.oy;
    drawFlat(g, this.p, view, t);
    g.save(); g.translate(this.ox, this.oy); g.scale(s, s); g.imageSmoothingEnabled = false;
    const figs = this.opt.others && this.mode === 'flat' ? this.opt.others() : null, items = this.items;
    items.length = 1; items[0] = a;
    if (figs) for (const o of figs) { // the others in the flat: they glide to their reported cell
      if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      let ox = o.x, oy = o.y; // standing where my flat has furniture (their copy differs, a December tree): the nearest free cell
      if ((o.pose || 'stand') === 'stand' && this.grid && !this.free(Math.round(ox), Math.round(oy))) { const c = this.near(ox, oy); if (c) [ox, oy] = c; }
      let F = this.figs.get(o.n); if (!F) this.figs.set(o.n, F = { x: ox, y: oy, dir: 'down', step: 0 });
      const dx = ox - F.x, dy = oy - F.y, d = Math.hypot(dx, dy), v = Math.min(d, dt * 2.6);
      if (d > 0.02) { F.x += dx / d * v; F.y += dy / d * v; F.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); F.step = 1 + Math.floor(t * 8) % 4; } else F.step = 0;
      F.n = o.n; F.look = o.look; F.pose = o.pose || 'stand'; F.carry = o.carry || null; if (F.pose !== 'stand') { F.x = o.x; F.y = o.y; F.step = 0; if (F.sk !== o.x + ',' + o.y) this.seatPose(F); } else F.side = F.blanket = F.seatCol = null, F.sk = ''; items.push(F);
    }
    if (this.figs.size > items.length - 1) {
      for (const [name, f] of this.figs) if (!items.includes(f)) this.figs.delete(name);
    }
    if (items.length > 1) items.sort(byDepth);
    if (this.mark) { const M = this.mark, k = (now - M.t) / 700; if (k >= 1 || !this.path) this.mark = null; else { const r = 3 + 5 * k; g.strokeStyle = `rgba(255,233,170,${(1 - k).toFixed(2)})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse((M.x + 0.5) * S, (M.y + 0.75) * S, r, r * 0.55, 0, 0, Math.PI * 2); g.stroke(); } }
    for (const it of this.p.items) if (it[0] === 'tree') garland(g, itemSprite(this.p, it), t, night);
    if (this.tvOn) tvScreen(g, this.tvOn, this.ch, t);
    if (this.deskOn) deskScreen(g, this.deskOn, t);
    if (this.panOn) panOn(g, this.panOn, t);
    if (this.cup) this.drawCup(g, now, t);
    let together = false;
    for (const f of items) {
      const x = (f.x + 0.5) * S, y = (f.y + 0.8) * S;
      drawFigure(g, f, f === a ? this.look : f.look, t, { zzz: f.pose === 'lie' && night > 0.4, company: items.length > 1, under: tableOf(f, this.p.items), bed: f.pose === 'lie' ? this.p.items.find(i => i[0] === 'bed' && f.x + 0.5 > i[1] && f.x + 0.5 < i[1] + sizeOf(i)[0] && f.y + 0.8 > i[2] && f.y + 0.8 < i[2] + sizeOf(i)[1] + 0.5) : null, bath: f.pose === 'shower' ? this.p.items.find(i => i[0] === 'bath' && f.x + 0.5 > i[1] && f.x + 0.5 < i[1] + sizeOf(i)[0] && f.y + 0.8 > i[2] && f.y + 0.8 < i[2] + sizeOf(i)[1] + 0.5) : null });
      this.cover(g, f, night, now, t);
      if (f === a) continue;
      if (f.pose === 'sit' && a.pose === 'sit') together = true;
      g.font = '600 9px system-ui'; g.textAlign = 'center'; g.fillStyle = 'rgba(40,30,38,.75)';
      const w = f.width ||= g.measureText(f.n).width + 8;
      g.fillRect(x - w / 2, y - 52, w, 12); g.fillStyle = '#ffe9c7'; g.fillText(f.n, x, y - 43);
    }
    g.restore();
    if (together && !this.togetherDone) { this.togetherT ||= now; if (now - this.togetherT > 20000) { this.togetherDone = true; if (this.o.acted) this.o.acted('guests'); this.status('👥 Хорошо посидели вместе'); } } else if (!together) this.togetherT = 0;
    if (a.pose === 'lie' && night > 0.5) { g.fillStyle = 'rgba(8,8,24,.38)'; g.fillRect(0, 0, innerWidth, innerHeight); } // lights out
    if (this.tvOn && night > 0.3) { g.fillStyle = `rgba(110,170,255,${(0.05 + 0.03 * Math.sin(t * 7)).toFixed(3)})`; g.fillRect(0, 0, innerWidth, innerHeight); } // the TV's flicker in the dark
    if (night > 0.3) {
      if (!this.shade || this.shadeNight !== night) {
        this.shadeNight = night;
        const r = Math.max(innerWidth, innerHeight), gr = this.shade = g.createRadialGradient(innerWidth / 2, innerHeight / 2, r * 0.2, innerWidth / 2, innerHeight / 2, r * 0.75);
        gr.addColorStop(0, 'rgba(255,170,80,0)'); gr.addColorStop(1, `rgba(20,10,20,${0.5 * night})`);
      }
      g.fillStyle = this.shade; g.fillRect(0, 0, innerWidth, innerHeight);
    }
    this.raf = requestAnimationFrame(this.frame);
  }
}

// the garland on the New Year tree: bulbs on the needles of its sprite, twinkling in waves; after dark they glow and
// throw a warm light round the tree (the room is cosy with only the tree lit)
const GCOL = ['#ffc23a', '#ff3b30', '#3aa8ff', '#5dff6a', '#ff4fc0'];
function garland(g, sp, t, night) {
  if (!sp._bulbs) {
    const d = sp.day.getContext('2d').getImageData(0, 0, sp.w, sp.h).data, cand = [];
    for (let y = 1; y < sp.h - 1; y += 2) for (let x = 1; x < sp.w - 1; x += 2) { const i = (y * sp.w + x) * 4; if (d[i + 3] > 200 && d[i + 1] > d[i] + 4 && d[i + 1] >= d[i + 2] - 6) cand.push([x, y]); }
    const n = Math.min(24, cand.length), out = []; // stratified over the rows, so the lights wind down the whole crown
    for (let k = 0; k < n; k++) { const c = cand[Math.floor((k + (k * 0.618034 % 1)) / n * cand.length)]; out.push([c[0], c[1], GCOL[k % GCOL.length], k * 1.7]); }
    sp._bulbs = out;
  }
  const B = sp._bulbs; if (!B.length) return;
  const dark = Math.min(1, Math.max(0, (night - 0.2) * 1.6));
  g.save();
  if (dark > 0) { // a warm pool of light round the tree
    const cx = sp.x0 + sp.w / 2, cy = sp.y0 + sp.h * 0.55, R = Math.max(sp.w, sp.h) * 1.1;
    const rg = g.createRadialGradient(cx, cy, 2, cx, cy, R); rg.addColorStop(0, `rgba(255,180,100,${0.3 * dark})`); rg.addColorStop(1, 'rgba(255,180,100,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = rg; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  }
  for (const [x, y, c, ph] of B) {
    const tw = 0.5 + 0.5 * Math.sin(t * 2.6 + ph + Math.sin(t * 0.8 + ph) * 1.5), X = sp.x0 + x, Y = sp.y0 + y;
    g.fillStyle = c;
    if (dark > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = dark * (0.2 + 0.3 * tw); g.fillRect(X - 1.5, Y - 1.5, 3, 3); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = dark > 0 ? 0.6 + 0.4 * tw : 0.75; g.fillRect(X - 0.5, Y - 0.5, 1.5, 1.5);
  }
  g.restore();
}
