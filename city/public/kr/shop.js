import { hashStr } from './schedule.js';
import { indoorAvatar } from './avatar3d.js';
import { onPx } from './pxchar.js';
import { drawAvatar } from './avatar.js';
import { pathIn } from './interior.js';
import { GOODS, MAX_ITEMS } from './groceries.js';

const S = 12, W = 22, H = 26, TOP = 56, BLUE = '#1f3f93', RED = '#e3262d';
const tags = ['Молоко', 'Сир', 'Вареники', 'Пломбір', 'Хліб', 'Булка', 'Томати', 'Огірки', 'Кава', 'Сік', 'Мило', 'Прання']; // shelf tags in Ukrainian, as in a real ATB
const CSS = `
#shop{position:fixed;inset:0;z-index:4;background:#151e35;color:white;font:600 14px system-ui;touch-action:none;user-select:none}
#shop:not([hidden]){display:flex;flex-direction:column;padding:calc(var(--top,0px) + 8px) 8px calc(var(--bot,0px) + 8px);gap:8px}
#shop header,#shop footer{display:flex;align-items:center;gap:8px;background:#283957;border-radius:16px;padding:6px}
#shop header{justify-content:space-between;padding-right:14px}
#shop b{background:#1f3f93;border-bottom:4px solid #e3262d;font:bold italic 20px system-ui;padding:3px 10px;border-radius:10px}
#shop main{flex:1;min-height:0;display:grid;place-items:center;grid-template:100%/100%}
#shop canvas{image-rendering:pixelated;cursor:pointer}
#shop button{border:0;border-radius:12px;min-height:42px;padding:0 12px;background:#e1eafa;color:#192944;font:bold 14px system-ui}
#shop button.pay{background:#e3262d;color:white}
#shop button:disabled{opacity:.6}
#shop output{flex:1;padding-left:6px;font-size:13px}
`;

// Cache the legacy pixel poses too, so walking does no sprite lookup or composition.
function pixelAvatar(look) {
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d');
  sheet.width = 5 * 40; sheet.height = 4 * 52;
  const row = { up: 0, down: 52, left: 104, right: 156 };
  for (const dir in row) for (let i = 0; i < 5; i++) drawAvatar(g, i * 40 + 20, row[dir] + 46, look, dir, i, 12.5);
  return (ctx, x, y, dir, step) => ctx.drawImage(sheet, step * 40, row[dir], 40, 52, x - 20, y - 46, 40, 52);
}

function plan(id) {
  const seed = hashStr(id), fixtures = [], items = [];
  function add(x, y, w, h, rise, kind, goods) {
    fixtures.push({ x, y, w, h, rise, kind, goods });
    // One stool footprint per blocked cell for the flat pathfinder.
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) items.push(['stool', i, j, 0]);
  }
  const pairs = [4, 6, 8, 10];
  for (let i = 0; i < 4; i++) add(1 + i * 5, 0, 5, 2, 31, 'cold', GOODS[i ^ (seed & 1)]);
  for (let i = 0; i < 4; i++) {
    const first = pairs[(i + (seed >> 2)) & 3], y = 7 + (i >> 1) * 7, x = 2 + (i % 2) * 10;
    for (let k = 0; k < 2; k++) add(x + k * 4, y, 4, 2, 19, 'shelf', GOODS[first + k]);
  }
  add(1, 22, 2, 2, 9, 'baskets');
  add(6, 22, 1, 2, 12, 'gate');
  for (let i = 0; i < 2; i++) add(9 + i * 6 + (seed >> 1 & 1), 21, 4, 2, 21, 'till');
  return { w: W, h: H, rooms: [{ x: 0, y: 0, w: W, h: H }], doors: [], items, fixtures };
}

// Bake the floor and transparent fixtures once. Split the latter at the player's feet for depth.
function paint(p, floor, stock) {
  let g = floor.getContext('2d');
  const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, TOP + y, w, h); };
  const label = (x, y, s, size, c, mw) => {
    g.fillStyle = c; g.font = 'bold ' + size + 'px sans-serif'; g.textAlign = 'center'; g.fillText(s, x, TOP + y, mw || (size < 9 ? 29 : 100));
  };
  box(0, -TOP, 264, TOP, '#a4bbd3');
  box(0, -54, 264, 21, BLUE); box(0, -33, 264, 4, RED);
  label(132, -37, 'АТБ', 18, 'white');
  for (const x of [15, 183]) {
    box(x, -47, 66, 5, '#729fe2'); box(x + 2, -47, 62, 3, '#f0ffff');
  }
  box(0, 0, 264, H * S, '#adb9c3');
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++)
    box(i * S, j * S, 11, 11, (i + j) % 2 ? '#e3e6df' : '#d6dcd8');
  box(0, 0, 4, 312, '#677e9d'); box(260, 0, 4, 312, '#677e9d');
  box(0, 307, 264, 5, BLUE); box(34, 282, 40, 30, '#526383');
  for (let y = 285; y < 312; y += 4) box(36, y, 36, 1, '#7888a4');
  label(54, 303, 'ВХОД', 10, 'white');
  for (let y = 0; y < 9; y++) box(34 + y * 2, 270 - y, 40 - y * 4, 1, '#4e5767');
  g = stock.getContext('2d');
  for (const f of p.fixtures) {
    const x = f.x * S, y = f.y * S - f.rise, w = f.w * S, h = f.h * S + f.rise;
    const r = (a, b, c, d, col) => box(x + a, y + b, c, d, col);
    r(2, h - 5, w + 2, 8, '#37426640');
    if (f.kind === 'gate') {
      r(1, 6, 10, 30, '#465570'); r(3, 0, 8, 31, '#8496a5'); r(4, 2, 6, 4, '#48fa93');
      r(-30, 12, 36, 4, '#4c6174'); r(-30, 12, 36, 2, '#f1ffff');
      for (let i = 0; i < 3; i++) r(-27 + i * 10, 12, 4, 2, RED);
    } else if (f.kind === 'baskets') {
      for (let j = 20; j >= 0; j -= 5) {
        r(2, j + 3, 20, 10, '#aa1a36'); r(0, j, 24, 5, RED); r(2, j, 20, 2, '#ff8169');
      }
      r(3, 2, 18, 6, '#752035'); r(6, 0, 2, 9, '#273953');
    } else if (f.kind === 'till') {
      r(25, 4, 15, 15, '#663c36'); r(27, 6, 12, 11, '#ffcb99');
      r(29, 10, 2, 2, '#422f36'); r(35, 10, 2, 2, '#422f36'); r(31, 14, 4, 1, RED);
      r(25, 1, 15, 5, BLUE); r(23, 5, 18, 2, RED);
      r(23, 17, 19, 12, BLUE); r(30, 17, 5, 7, RED); r(36, 20, 4, 3, 'white');
      r(0, 24, w, 21, BLUE); r(0, 24, w, 9, '#8498ad'); r(2, 25, 21, 6, '#293243');
      r(0, 33, w, 2, RED); r(10, 9, 3, 17, '#475675'); r(3, 3, 17, 12, '#26344a');
      label(x + 11, y + 13, x < 150 ? '1' : '2', 11, '#74ffab');
      label(x + 24, y + 43, 'КАССА', 9, 'white');
    } else {
      const cold = f.kind === 'cold', n = GOODS.indexOf(f.goods);
      const col = ['#e4f6ff','#fffacb','#98e187','#ffb9d5','#bd6c32','#ecab50','#ee4636','#59ad58','#743b31','#ffab27','#fa8ac0','#7b85ef'][n];
      r(0, 0, w, h, '#394864'); r(2, 2, w - 4, h - 5, cold ? '#96cfe7' : '#7c6b62');
      r(1, 1, w - 2, 5, cold ? '#ecffff' : '#b4c2ce'); r(1, 6, w - 2, 2, cold ? '#5bd8ff' : BLUE);
      for (let b = h - 12; b > 12; b -= 12) {
        r(1, b, w - 2, 2, '#d5dce2');
        for (let a = 4; a < w - 7; a += 8) {
          if (n >= 4 && n <= 7) {
            r(a, b - 6, 7, 5, col); r(a + 1, b - 7, 5, 7, col);
            r(a + 2, b - 8, 3, 2, n < 6 ? '#ffcd76' : '#336c40');
          } else {
            r(a, b - 8, 6, 8, col); r(a + 1, b - 5, 5, 3, n === 0 ? BLUE : '#fffad5');
            r(a + 1, b - 10, 4, 2, n % 2 ? '#559758' : RED);
          }
          r(a + 1, b - 6, 1, 4, '#ffffff80');
        }
      }
      if (cold) { r(3, 7, 2, 35, '#efffff'); r(w - 5, 7, 2, 35, '#efffff'); r(10, 7, 5, 35, '#ffffff42'); }
      r(1, h - 10, w - 2, 9, BLUE); r(w - 19, h - 10, 17, 9, '#ffda65');
      label(x + (w - 19) / 2, y + h - 2, tags[n], tags[n].length > 5 ? 7 : 8, 'white', w - 23); // squeezed to fit before the price
      label(x + w - 11, y + h - 2, f.goods.price, 10, '#352741');
    }
  }
}

export class ShopScene {
  constructor(o) {
    this.o = o;
    this.frame = this.frame.bind(this);
    this.fit = this.fit.bind(this);
  }
  isOpen() { return !!this.p; }
  build() {
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    const el = this.el = document.createElement('div'); el.id = 'shop';
    el.innerHTML = '<header><b>АТБ</b><button class="cart"></button><span></span></header><main><canvas></canvas></main>'
      + '<footer><output></output><button class="pay">Оплатить</button><button class="exit">На улицу</button></footer>';
    document.body.appendChild(el);
    this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d');
    this.floor = document.createElement('canvas'); this.stock = document.createElement('canvas');
    for (const c of [this.cv, this.floor, this.stock]) { c.width = W * S; c.height = TOP + H * S; }
    this.cart = el.querySelector('.cart'); this.pay = el.querySelector('.pay');
    this.status = el.querySelector('output'); this.balance = el.querySelector('span');
    el.querySelector('.exit').onclick = () => this.close();
    this.cart.onclick = () => {
      if (this.busy || !this.bag.length) return;
      this.update('Убрано · ' + this.bag.pop().name);
    };
    this.pay.onclick = () => this.buy();
    this.cv.onclick = e => {
      const b = this.cv.getBoundingClientRect();
      this.tap((e.clientX - b.left) * this.cv.width / b.width, (e.clientY - b.top) * this.cv.height / b.height - TOP);
    };
  }
  open(B) {
    if (this.p) return;
    if (!this.el) this.build();
    const p = this.p = plan(B.id);
    this.stock.getContext('2d').clearRect(0, 0, this.stock.width, this.stock.height);
    paint(p, this.floor, this.stock);
    this.el.hidden = false; this.bag = []; this.coins = null; this.till = false;
    this.av = { x: 4, y: 24, dir: 'up' }; const look = this.o.look();
    this.avatar = indoorAvatar(look, 12.5) || pixelAvatar(look);
    this.update('Нажми на товар, затем на кассу');
    this.fit(); addEventListener('resize', this.fit);
    this.o.changed(true);
    this.o.api('/api/flat/get').then(r => {
      if (this.p !== p || this.coins != null) return;
      if (r.ok) { this.coins = r.d.coins; this.update(); }
    });
  }
  close() {
    if (!this.p) return;
    removeEventListener('resize', this.fit); cancelAnimationFrame(this.raf);
    this.p = this.path = this.avatar = null; this.el.hidden = true; this.o.changed(false);
  }
  fit() {
    const main = this.cv.parentNode, dpr = devicePixelRatio || 1;
    const fit = Math.min(main.clientWidth / this.cv.width, main.clientHeight / this.cv.height);
    const s = Math.floor(fit * dpr + 0.06) / dpr || fit; // whole device pixels; a hair over the edge beats a much smaller scene
    this.cv.style.width = this.cv.width * s + 'px'; this.cv.style.height = this.cv.height * s + 'px';
    this.draw(0);
  }
  update(msg) {
    if (msg) this.status.textContent = msg;
    const n = this.bag.length, total = this.bag.reduce((sum, g) => sum + g.price, 0);
    this.cart.textContent = '🛒 ' + n + ' · ' + total + ' 🪙' + (n ? ' ↶' : '');
    this.cart.disabled = !n || this.busy;
    this.cart.title = n ? 'Убрать ' + this.bag[n - 1].name : 'Корзина пуста';
    this.balance.textContent = '🪙 ' + (this.coins ?? '—');
    this.pay.hidden = !this.till || !n; this.pay.disabled = !!this.busy;
  }
  tap(px, py) {
    if (!this.p || this.busy) return;
    const f = this.p.fixtures.find(t => px >= t.x * S && px < (t.x + t.w) * S &&
      py >= t.y * S - t.rise && py < (t.y + t.h) * S);
    let x = Math.floor(px / S), y = Math.floor(py / S);
    if (f) { x = f.x + Math.floor(f.w / 2); y = f.y + f.h; }
    const a = this.av, path = pathIn(this.p, [Math.round(a.x), Math.round(a.y)], [x, y]);
    if (!path.length) return;
    this.path = path; this.index = 0; this.target = f; this.till = false;
    this.update(f?.goods ? f.goods.name + ' · ' + f.goods.price + ' 🪙' : 'Иду…');
    cancelAnimationFrame(this.raf); this.last = performance.now(); this.raf = requestAnimationFrame(this.frame);
  }
  frame(now) {
    const a = this.av, next = this.path[this.index], dx = next[0] - a.x, dy = next[1] - a.y;
    const d = Math.hypot(dx, dy), move = Math.min(0.5, Math.max(0, now - this.last) * 0.006); this.last = now;
    if (d) a.dir = dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (d <= move) { a.x = next[0]; a.y = next[1]; this.index++; }
    else { a.x += dx * move / d; a.y += dy * move / d; }
    if (this.index === this.path.length) {
      this.path = null; this.arrive(); this.draw(0); return;
    }
    this.draw(1 + Math.floor(now / 125) % 4); this.raf = requestAnimationFrame(this.frame);
  }
  arrive() {
    const f = this.target, g = f?.goods;
    if (f) this.av.dir = 'up';
    this.till = f?.kind === 'till';
    if (g) {
      if (this.bag.length >= MAX_ITEMS) return this.update('Корзина полна · нажми на кассу');
      this.bag.push(g); this.o.buzz('light'); this.update('+ ' + g.name);
    } else this.update(this.till ? (this.bag.length ? 'На кассе' : 'Корзина пуста') : 'Нажми на товар или кассу');
  }
  draw(step) {
    const a = this.av, g = this.g, feet = TOP + Math.round((a.y + 0.5) * S);
    g.drawImage(this.floor, 0, 0); g.drawImage(this.stock, 0, 0);
    if (this.avatar(g, Math.round((a.x + 0.5) * S), feet, a.dir, step) === false && !this.waitPx) { this.waitPx = true; onPx(() => { this.waitPx = false; if (this.p) this.draw(0); }); } // the figure's sheet still loading
    for (let i = 0; i < this.p.fixtures.length; i++) {
      const f = this.p.fixtures[i], bottom = TOP + (f.y + f.h) * S;
      if (bottom <= feet || bottom - f.rise - f.h * S >= feet) continue;
      const x = f.x * S, y = TOP + f.y * S - f.rise, w = f.w * S, h = bottom - y;
      g.drawImage(this.stock, x, y, w, h, x, y, w, h);
    }
  }
  async buy() {
    if (!this.p || this.busy || !this.till || !this.bag.length) return;
    const p = this.p;
    this.busy = true; this.update('Оплата…');
    const r = await this.o.api('/api/shop/buy', { items: this.bag.map(g => g.id) });
    this.busy = false;
    if (!this.p) return;
    if (r.ok) this.coins = r.d.coins;
    if (p !== this.p) return this.update();
    if (r.ok) {
      this.bag.length = 0; this.o.buzz('ok'); this.update('Оплачено! Спасибо за покупку');
    } else {
      const d = r.d;
      this.o.buzz('err');
      this.update(d.error === 'coins' ? 'Не хватает ' + d.need + ' 🪙' : d.error === 'daily' ? 'Лимит · 3 покупки за сутки'
        : r.status === 429 ? 'Повтори через ' + Math.ceil(d.retryAfter / 1000) + ' с'
        : r.status === 401 ? 'Открой игру в Telegram' : r.status === 403 || r.status === 404 ? 'Сначала заселись' : 'Не удалось оплатить');
    }
  }
}
