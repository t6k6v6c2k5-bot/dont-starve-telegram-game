// "Я дома": my own flat as a scene of its own. While it is open the city does not draw at all.
import { flatBase } from './flatbase.js';
import { hashStr as hash } from './schedule.js';
import { applyPatch, flatPlan, drawFlat, stairPlan, drawStair, pathIn, walkGrid, CATALOG } from './interior.js';
import { drawAvatar } from './avatar.js';

const S = 12, TOP = 56; // interior.js: pixels per half-metre cell, wall height above row 0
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
#home .hm-st{flex:1;min-width:0;padding:10px 14px;border-radius:999px;background:rgba(40,30,38,.78);color:#ffe9c7;font:600 14px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#home button{min-height:44px;padding:0 16px;border:0;border-radius:999px;background:#ffd27a;color:#3a2a20;font:700 15px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#home button.sec{width:44px;padding:0;background:rgba(255,233,199,.92);font-size:20px}
#home .hm-fl{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);padding:14px 22px;border-radius:18px;background:rgba(40,30,38,.85);color:#ffe9c7;font:700 22px system-ui;pointer-events:none}
#toast{z-index:40}`;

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
    el.querySelector('[data-k=out]').onclick = () => { if (this.opt.onOut) this.opt.onOut(); else this.close(true); };
    el.querySelector('[data-k=edit]').onclick = () => this.o.edit && this.o.edit();
    el.querySelector('[data-k=phone]').onclick = () => this.o.phone && this.o.phone();
    let down = null; // drag pans a flat wider than the screen; a short touch is a tap
    this.cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, cx: this.cx, moved: false }; });
    this.cv.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 8) down.moved = true; if (down.moved) { this.cx = down.cx - dx / this.s; this.panT = performance.now(); this.place(); } });
    this.cv.addEventListener('pointerup', e => { if (down && !down.moved) this.tap(e.clientX, e.clientY); down = null; });
    this.cv.addEventListener('pointercancel', () => { down = null; });
    addEventListener('resize', () => this.p && this.fit());
  }
  // home: { ti, tj, bi, floor, levels, street, district }
  // opt: { owner: whose flat (its look), title, outLabel, onOut, others: () => [{ n, x, y, look, a }], stairs: { door, then } }
  open(home, opt = {}) {
    if (!home || this.isOpen()) return false;
    this.build(); this.opt = opt; this.home = home; this.figs = new Map();
    const id = home.ti + '_' + home.tj + ':' + home.bi, f = (home.floor | 0) + 1, lv = home.levels | 0, owner = opt.owner || (this.o.who ? this.o.who() : '');
    const { seed, opts } = this.base = flatBase(home, owner, opt.month || this.o.kyiv().getMonth() + 1);
    this.flat = () => {
      const p = flatPlan(seed, opts);
      return (opt.patch && applyPatch(p, opt.patch)) || p;
    };
    this.el.querySelector('[data-k=edit]').hidden = !!opt.owner;
    this.el.querySelector('.hm-h').textContent = opt.title || '🏠 Дома';
    this.el.querySelector('[data-k=out]').textContent = opt.outLabel || '🚪 На улицу';
    this.el.querySelector('.hm-sub').textContent = [home.street, home.floor != null ? f + ' этаж' : '', home.district].filter(Boolean).join(' · ');
    if (opt.stairs && lv > 1) this.enterStairs(id, lv, f, opt.stairs); else this.enterFlat();
    this.el.hidden = false; this.last = performance.now();
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
    if (this.o.changed) this.o.changed(true);
    return true;
  }
  setPlan(p) { this.p = p; this.grid = walkGrid(p); this.cx = null; this.panT = 0; this.path = null; this.pending = null; this.act = ''; }
  enterFlat() {
    this.mode = 'flat'; this.setPlan(this.flat());
    const d = this.p.doors[0]; this.door = [d[0], d[1]];
    this.av = { x: d[0], y: d[1], dir: 'up', step: 0 };
    const inn = this.near(d[0], d[1] - 3); if (inn) this.go(inn, null);
    this.fit(); this.status(this.opt.owner ? 'В гостях. Нажми на мебель — займёшься делом' : 'Дома. Нажми на мебель — займёшься делом');
  }
  // the stairwell: in at the street door, up the flights floor by floor (a counter), along the landing to the door, a knock
  enterStairs(id, lv, f, st) {
    this.mode = 'stairs'; this.setPlan(stairPlan(id + '#stairs', { levels: lv }));
    const P = this.p, n = P.doors.length - 3, di = 3 + hash(id + ':' + f) % n, dd = P.doors[di];
    this.av = { x: P.doors[0][0], y: P.doors[0][1], dir: 'up', step: 0 }; this.fit();
    const fl = this.el.querySelector('.hm-fl'), wait = ms => new Promise(r => setTimeout(r, ms)), walk = to => new Promise(r => { this.go(to, null); if (this.path) this.arrived = r; else r(); });
    this.status('Подъезд. Поднимаюсь на ' + f + ' этаж…');
    (async () => {
      await walk([9, 7]);
      for (let k = 2; k <= f && this.p === P; k++) { fl.hidden = false; fl.textContent = '⬆ ' + k + ' этаж'; this.av.y = 7; await wait(f > 6 ? 450 : 750); }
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
    this.p = null; this.mode = null; this.el.hidden = true; this.el.querySelector('.hm-fl').hidden = true; cancelAnimationFrame(this.raf); this.raf = 0;
    this.arrived = null; this.path = null; this.figs.clear(); this.opt = {}; this.flat = null; this.grid = null;
    if (this.o.changed) this.o.changed(false, out);
  }
  fit() {
    const dpr = Math.min(3, devicePixelRatio || 1), W = innerWidth, H = innerHeight, cv = this.cv;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const bw = this.bw = this.p.w * S + 8, bh = this.p.h * S + TOP + 8, top = 70, bot = 80;
    const fit = Math.min(Math.max((W - 16) / bw, Math.min(1.7 * (W - 16) / bw, 2)), (H - top - bot) / bh); // a wide flat may be up to 1.7 screens wide: then it pans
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
    if (it) {
      const c = CATALOG[it[0]], [w, h] = it[3] % 2 ? [c.h, c.w] : [c.w, c.h], at = [Math.round(this.av.x), Math.round(this.av.y)];
      let best = null, bl = 1e9; // the nearest reachable cell next to it
      for (let j = it[2] - 1; j <= it[2] + h; j++) for (let i = it[1] - 1; i <= it[1] + w; i++) if (this.free(i, j)) { const L = pathIn(this.p, at, [i, j]).length; if (L && L < bl) { bl = L; best = [i, j]; } }
      const a = DO[it[0]], txt = typeof a === 'function' ? a(this.o.night() > 0.5) : a || c.name;
      if (best) { this.go(best, { txt, x: it[1] + w / 2 - 0.5, y: it[2] + h / 2 - 0.5 }); if (this.o.buzz) this.o.buzz('light'); }
      return;
    }
    if (y < 0 && this.p.windows.some(w => x >= w[0] && x < w[0] + 2)) { this.status('За окном: ' + (this.o.weather() || 'зима')); return; }
    const to = this.free(x, y) ? [x, y] : this.near(x, y);
    if (to) this.go(to, null);
  }
  go(to, act) {
    const at = [Math.round(this.av.x), Math.round(this.av.y)], path = pathIn(this.p, at, to);
    if (!path.length) return;
    if (path.length === 1) { this.path = this.pending = null; this.act = act ? act.txt : ''; if (act) this.status(act.txt); return; }
    this.path = path; this.pi = 1; this.pending = act; this.act = '';
    if (act) this.status('Иду…');
  }
  status(t) { this.el.querySelector('.hm-st').textContent = t; }
  frame(now) {
    this.raf = 0;
    if (!this.p) return;
    const dt = Math.min(0.1, (now - this.last) / 1000), t = now / 1000; this.last = now;
    const a = this.av;
    if (this.path) { // 2.6 cells (1.3 m) a second
      let left = dt * (this.mode === "stairs" ? 4.2 : 2.6);
      while (left > 0 && this.path) {
        const [tx, ty] = this.path[this.pi], dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
        if (d > 1e-4) a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        if (d <= left) { a.x = tx; a.y = ty; left -= d; if (++this.pi >= this.path.length) { this.path = null; if (this.arrived) { const r = this.arrived; this.arrived = null; r(); } } }
        else { a.x += dx / d * left; a.y += dy / d * left; left = 0; }
      }
      a.step = this.path ? 1 + Math.floor(t * 8) % 4 : 0;
      if (!this.path && this.pending) { const p = this.pending; this.pending = null; this.act = p.txt; this.status(p.txt); const dx = p.x - a.x, dy = p.y - a.y; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    }
    if (now - this.panT > 2500) { const want = (a.x + 0.5) * S, c0 = this.cx; this.cx += (want - this.cx) * (1 - Math.exp(-dt * 3)); this.place(); if (Math.abs(this.cx - c0) < 1e-3) this.cx = c0; } // the camera follows me unless I have just panned
    const k = this.o.kyiv(); this.el.querySelector('.hm-t').textContent = String(k.getHours()).padStart(2, '0') + ':' + String(k.getMinutes()).padStart(2, '0');
    const w = this.o.weather() || ''; if (w !== this.wTxt) this.el.querySelector('.hm-w').textContent = this.wTxt = w;
    const g = this.g, s = this.s, night = this.o.night();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = night > 0.5 ? '#16131f' : '#2a2433'; g.fillRect(0, 0, innerWidth, innerHeight);
    drawFlat(g, this.p, { scale: s * 2 * S, ox: this.ox, oy: this.oy, night, snow: this.o.snow(), time: t });
    g.save(); g.translate(this.ox, this.oy); g.scale(s, s); g.imageSmoothingEnabled = false;
    const figs = this.opt.others && this.mode === 'flat' ? this.opt.others() : null, items = [[a.y, () => drawAvatar(g, (a.x + 0.5) * S, (a.y + 0.8) * S, this.o.look(), a.dir, a.step, 12.5)]];
    if (figs) for (const o of figs) { // the others in the flat: they glide to their reported cell
      if (!Number.isFinite(o.x)) continue;
      let F = this.figs.get(o.n); if (!F) this.figs.set(o.n, F = { x: o.x, y: o.y, dir: 'down', step: 0 });
      const dx = o.x - F.x, dy = o.y - F.y, d = Math.hypot(dx, dy), v = Math.min(d, dt * 2.6);
      if (d > 0.02) { F.x += dx / d * v; F.y += dy / d * v; F.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); F.step = 1 + Math.floor(t * 8) % 4; } else F.step = 0;
      items.push([F.y, () => { drawAvatar(g, (F.x + 0.5) * S, (F.y + 0.8) * S, o.look, F.dir, F.step, 12.5); g.font = '600 9px system-ui'; g.textAlign = 'center'; g.fillStyle = 'rgba(40,30,38,.75)'; const w = g.measureText(o.n).width + 8; g.fillRect((F.x + 0.5) * S - w / 2, (F.y + 0.8) * S - 52, w, 12); g.fillStyle = '#ffe9c7'; g.fillText(o.n, (F.x + 0.5) * S, (F.y + 0.8) * S - 43); }]);
    }
    if (this.figs.size > (figs ? figs.length : 0)) {
      for (const name of this.figs.keys()) if (!figs || !figs.some(o => o.n === name)) this.figs.delete(name);
    }
    items.sort((p, q) => p[0] - q[0]); for (const it of items) it[1]();
    g.restore();
    if (night > 0.3) { // a warm lamp-lit vignette in the evening
      const r = Math.max(innerWidth, innerHeight), gr = g.createRadialGradient(innerWidth / 2, innerHeight / 2, r * 0.2, innerWidth / 2, innerHeight / 2, r * 0.75);
      gr.addColorStop(0, 'rgba(255,170,80,0)'); gr.addColorStop(1, `rgba(20,10,20,${0.5 * night})`); g.fillStyle = gr; g.fillRect(0, 0, innerWidth, innerHeight);
    }
    this.raf = requestAnimationFrame(this.frame);
  }
}
