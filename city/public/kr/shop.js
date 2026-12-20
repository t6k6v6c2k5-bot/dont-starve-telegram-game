import { hashStr } from './schedule.js';
import { loadAvatarMeta, pxOf } from './avatar3d.js';
import { onPx, pxLoad, pxDraw, pxSheet, PX_PPM } from './pxchar.js';
import { ASSET_V } from './assetv.js';
import { pathIn } from './interior.js';
import { GOODS, MAX_ITEMS } from './groceries.js';

const S = PX_PPM / 2, W = 27, H = 40, TOP = 84, EDGE = 6;
const CW = W * S + 2 * EDGE, CH = TOP + H * S + EDGE;
const CSS = `
#shop{position:fixed;inset:0;z-index:4;background:#151e35;color:white;font:600 14px system-ui;touch-action:none;user-select:none}
#shop:not([hidden]){display:flex;flex-direction:column;padding:calc(var(--top,0px) + 8px) 0 calc(var(--bot,0px) + 8px);gap:8px}
#shop header,#shop footer{display:flex;align-items:center;gap:8px;margin:0 8px;background:#283957;border-radius:16px;padding:6px}
#shop header{justify-content:space-between;white-space:nowrap}
#shop b{background:#1f3f93;border-bottom:4px solid #e3262d;font:bold italic 20px system-ui;padding:3px 10px;border-radius:10px}
#shop main{flex:1;min-height:0;display:grid;place-items:center;grid-template:100%/100%}
#shop canvas{image-rendering:pixelated;cursor:pointer}
#shop button{border:0;border-radius:12px;min-height:42px;padding:0 12px;background:#e1eafa;color:#192944;font:bold 14px system-ui}
#shop button.close{width:42px;padding:0;font-size:22px}
#shop button.pay{background:#e3262d;color:white}
#shop button:disabled{opacity:.6}
#shop output{flex:1;padding-left:6px;font-size:13px}
@media(max-width:370px){#shop header{gap:4px;font-size:12px}#shop button{font-size:12px;padding:0 7px}#shop b{font-size:16px;padding:3px 6px}}
`;

const staff = ['#653939', '#b77745'].map(hair => ({
  id: 'f_coat', home: true, col: { hair, top: '#3054a5', scarf: '#dc3947' }
}));
const visitors = [
  { id: 'm_parka', col: { top: '#39776d', hat: '#b93941' } },
  { id: 'f_coat', col: { top: '#ad5834', scarf: '#e3b647' } },
  { id: 'm_parka', col: { top: '#705083', hat: '#eda740' } }
];

function plan(id) {
  const seed = hashStr(id), fixtures = [], items = [], shoppers = [];
  function add(x, y, w, h, kind, goods) {
    fixtures.push({ x, y, w, h, kind, goods, left: EDGE + x * S, bottom: TOP + (y + h) * S });
    // One stool footprint per blocked cell for the flat pathfinder.
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) items.push(['stool', i, j, 0]);
  }
  for (let i = 0; i < 4; i++) add(1 + i * 6 + (i >> 1), 0, 6, 1, 'cold', GOODS[i ^ (seed & 1)]);
  for (let i = 0; i < 4; i++) {
    const first = 4 + 2 * ((i + (seed >> 2)) & 3), x = 2 + i % 2 * 13, y = 10 + (i >> 1) * 10;
    for (let k = 0; k < 2; k++) add(x + k * 5, y, 5, 1, 'shelf', GOODS[first + k]);
  }
  add(1, 31, 2, 2, 'baskets');
  add(6, 31, 1, 2, 'gate');
  for (let i = 0; i < 2; i++) add(9 + i * 9, 31, 7, 2, 'till');
  add(7, 37, 5, 3, 'carts');

  // One clear lane per shopper, with stops at the centres of the bays.
  for (let i = 0; i <= seed % 3; i++) {
    const lane = (i + (seed >>> 5)) % 3, y = 4 + lane * 10;
    const x = [4, 9, 17, 22][(seed >> (i * 3)) & 3];
    shoppers.push({ x, y, lane: y, dir: 'up', step: 0, sign: x < 13 ? 1 : -1, wait: i * 800, px: visitors[i] });
  }
  return { w: W, h: H, rooms: [{ x: 0, y: 0, w: W, h: H }], doors: [], items, fixtures, shoppers };
}

async function loadArt() {
  const art = {};
  const names = ['wall', 'tile', 'mat', 'baskets', 'carts', 'gate', 'till', 'queue', 'digits', 'stool', ...GOODS.map(g => g.id)];
  await Promise.all(names.map(async name => {
    const img = art[name] = new Image();
    img.src = 'assets/px/' + (name === 'stool' ? 'furn/' : 'shop/') + name + '.png?v=' + ASSET_V;
    await img.decode();
  }));
  return art;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Bake the poses once. pxDraw resolves the outfit and its recolouring outside the animation loop.
const row = { up: 0, down: 56, left: 112, right: 168 };
function poses(px) {
  const sheet = canvas(5 * 48, 4 * 56), g = sheet.getContext('2d');
  for (const dir in row) for (let i = 0; i < 5; i++)
    pxDraw(g, i * 48 + 24, row[dir] + 53, px, dir, i ? 'walk' : 'stand', (i - 1) / 4, 1, true);
  return sheet;
}

function paint(p, floor, stock, art, night) {
  const g = floor.getContext('2d'), s = stock.getContext('2d');
  s.clearRect(0, 0, CW, CH);
  g.drawImage(art.wall, 0, 0);
  for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4)
    g.drawImage(art.tile, EDGE + i * S, TOP + j * S);
  const box = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  // Cool light from the fridges and daylight through the entrance.
  for (let i = 0; i < 4; i++) {
    box(EDGE, TOP + S, W * S, (i + 1) * S, '#8ae9ff17');
    box(EDGE, TOP + (36 + i) * S, W * S, (4 - i) * S, night ? '#29497a23' : '#c0e4fa27');
  }
  for (const x of [EDGE, CW - EDGE - S]) box(x, TOP, S, H * S, '#43577932');
  box(EDGE, TOP + 31 * S, W * S, 2 * S, '#3d598530');
  box(EDGE, TOP + 33 * S, W * S, 2, '#778699');
  for (const x of [0, CW - EDGE]) {
    box(x, TOP, EDGE, CH - TOP, '#292338');
    box(x + 1, TOP, 4, H * S, '#78788c');
    box(x + 1, TOP, 2, H * S, '#d7dfe0');
  }
  box(0, CH - EDGE, CW, EDGE, '#292338');
  box(1, CH - EDGE, CW - 2, 3, '#acb7c0');
  box(1, CH - EDGE, CW - 2, 1, '#fffcf0');
  g.drawImage(art.mat, EDGE + S, CH - art.mat.height);
  let till = 0;
  for (const f of p.fixtures) {
    const x = f.left, b = f.bottom, img = art[f.goods?.id || f.kind];
    f.top = b - img.height;
    box(x + 2, b - 5, img.width + 2, 10, '#39294720');
    box(x, b - 2, img.width, 4, '#39294742');
    if (f.kind === 'till') {
      g.drawImage(art.queue, x + 49, b + S);
      g.drawImage(art.queue, x + 49, b + 4 * S);
      s.drawImage(art.stool, x + 56, b - 46);
      pxDraw(s, x + 63, b - 22, staff[till++], 'down', 'sit', 0, 1, false);
    }
    s.drawImage(img, x, f.top);
    if (f.goods) {
      const price = String(f.goods.price), start = x + img.width - 10 - price.length * 3;
      const tag = f.top + (f.kind === 'cold' ? 19 : 17);
      for (let i = 0; i < price.length; i++)
        s.drawImage(art.digits, Number(price[i]) * 6, 0, 5, 7, start + i * 6, tag, 5, 7);
    } else if (f.kind === 'till') {
      s.fillStyle = '#a0f7c6';
      s.fillRect(x + 32, f.top + 11, 7, 9);
      s.drawImage(art.digits, till * 6, 0, 5, 7, x + 33, f.top + 12, 5, 7);
    }
  }
  g.drawImage(stock, 0, 0);
}

function browse(a, player, dt, now) {
  // Step aside when the player uses the same aisle.
  const near = Math.abs(player.x - a.x) < 3 && Math.abs(player.y - a.lane) < 1.2;
  const dy = a.lane + (near ? 1.5 : 0) - a.y;
  if (dy) {
    a.dir = dy > 0 ? 'down' : 'up';
    a.y += Math.sign(dy) * Math.min(Math.abs(dy), dt * .004);
  } else if (a.wait > 0) {
    a.wait -= dt; a.dir = 'up'; a.step = 0; return;
  } else {
    const end = a.sign > 0 ? 22 : 4;
    a.dir = a.sign > 0 ? 'right' : 'left';
    a.x += a.sign * Math.min(Math.abs(end - a.x), dt * .002);
    if (a.x === end) { a.sign *= -1; a.wait = 2100; }
  }
  a.step = 1 + Math.floor(now / 160) % 4;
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
    el.innerHTML = '<header><b>АТБ</b><button class="cart"></button><span></span><button class="close" aria-label="Закрыть">×</button></header><main><canvas></canvas></main>'
      + '<footer><output></output><button class="pay">Оплатить</button><button class="exit">На улицу</button></footer>';
    document.body.appendChild(el);
    this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d');
    this.cv.width = CW; this.cv.height = CH;
    this.floor = canvas(CW, CH); this.stock = canvas(CW, CH);
    el.querySelector('.close').onclick = () => this.close();
    el.onclick = e => { if (e.target === el || e.target === this.cv.parentNode) this.close(); };
    let start;
    el.onpointerdown = e => { if (e.isPrimary) start = e.clientY; };
    el.onpointerup = e => { if (e.isPrimary && e.clientY - start > 70) this.close(); };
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
      this.tap((e.clientX - b.left) * this.cv.width / b.width, (e.clientY - b.top) * this.cv.height / b.height);
    };
  }
  open(B) {
    if (this.p) return;
    if (!this.el) this.build();
    const p = this.p = plan(B.id);
    this.cv.style.visibility = 'hidden';
    this.el.hidden = false; this.bag = []; this.coins = null; this.till = false;
    this.av = { x: 4, y: 37, dir: 'up', step: 0 };
    this.update('Загрузка магазина…');
    this.fit(); addEventListener('resize', this.fit);
    this.o.changed(true);
    const failed = () => { if (this.p === p) this.update('Не удалось загрузить магазин. Зайди ещё раз'); };
    // A failed character image does not fire onPx.
    this.loadTimer = setTimeout(failed, 15000);
    Promise.all([this.art || loadArt(), pxLoad(), loadAvatarMeta().catch(() => null)]).then(([art, meta]) => {
      if (this.p !== p) return;
      this.art = art;
      if (!meta) throw new Error('px meta');
      this.av.px = pxOf(this.o.look()) || visitors[0];
      this.prepare(p);
    }).catch(failed);
    this.o.api('/api/flat/get').then(r => {
      if (this.p !== p || this.coins != null) return;
      if (r.ok) { this.coins = r.d.coins; this.update(); }
    });
  }
  prepare(p) {
    if (this.p !== p) return;
    const people = [this.av, ...p.shoppers];
    const looks = [...staff, ...people.map(a => a.px)];
    if (looks.map(pxSheet).includes(null)) {
      onPx(() => this.prepare(p));
      return;
    }
    for (const a of people) a.sheet = poses(a.px);
    paint(p, this.floor, this.stock, this.art, this.o.night?.() > .5);
    clearTimeout(this.loadTimer);
    this.cv.style.visibility = 'visible';
    this.update('Нажми на товар, затем на кассу');
    this.last = performance.now() - 32; this.frame(this.last + 32);
  }
  close() {
    if (!this.p) return;
    removeEventListener('resize', this.fit); cancelAnimationFrame(this.raf); clearTimeout(this.loadTimer);
    this.p = this.path = this.av = null; this.el.hidden = true; this.o.changed(false);
  }
  fit() {
    const main = this.cv.parentNode, dpr = devicePixelRatio || 1;
    const fit = Math.min(main.clientWidth / this.cv.width, main.clientHeight / this.cv.height);
    const s = fit < 1 ? fit : Math.floor(fit * dpr) / dpr;
    this.cv.style.width = this.cv.width * s + 'px'; this.cv.style.height = this.cv.height * s + 'px';
  }
  update(msg) {
    if (msg) this.status.textContent = msg;
    const n = this.bag.length, total = this.bag.reduce((sum, g) => sum + g.price, 0);
    this.cart.textContent = '🛒 ' + n + ' · ' + total + ' ₴' + (n ? ' ↶' : '');
    this.cart.disabled = !n || this.busy;
    this.cart.title = n ? 'Убрать ' + this.bag[n - 1].name : 'Корзина пуста';
    this.balance.textContent = (this.coins ?? '—') + ' ₴';
    this.pay.hidden = !this.till || !n; this.pay.disabled = !!this.busy;
  }
  tap(px, py) {
    if (!this.av?.sheet || this.busy) return;
    const f = this.p.fixtures.find(t => px >= t.left && px < t.left + t.w * S && py >= t.top && py < t.bottom);
    let x = Math.floor((px - EDGE) / S), y = Math.floor((py - TOP) / S);
    if (f) {
      x = f.x + (f.kind === 'till' ? 4 : Math.floor(f.w / 2));
      y = f.kind === 'carts' ? f.y - 1 : f.y + f.h + 1;
    }
    const a = this.av, path = pathIn(this.p, [Math.round(a.x), Math.round(a.y)], [x, y]);
    if (!path.length) return;
    this.path = path; this.index = 0; this.target = f; this.till = false;
    this.update(f?.goods ? f.goods.name + ' · ' + f.goods.price + ' ₴' : 'Иду…');
  }
  frame(now) {
    const dt = Math.min(90, now - this.last);
    this.raf = requestAnimationFrame(this.frame);
    if (dt < 30) return;
    this.last = now;
    if (this.path) this.walk(dt, now);
    const a = this.av, shoppers = this.p.shoppers;
    this.g.drawImage(this.floor, 0, 0);
    for (let i = 0; i < shoppers.length; i++) {
      const b = shoppers[i];
      browse(b, a, dt, now);
      if (b.y <= a.y) this.draw(b);
    }
    this.draw(a);
    for (let i = 0; i < shoppers.length; i++) if (shoppers[i].y > a.y) this.draw(shoppers[i]);
  }
  walk(dt, now) {
    const a = this.av, next = this.path[this.index], dx = next[0] - a.x, dy = next[1] - a.y;
    const d = Math.hypot(dx, dy), move = dt * .006;
    if (d) a.dir = dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (d <= move) { a.x = next[0]; a.y = next[1]; this.index++; }
    else { a.x += dx * move / d; a.y += dy * move / d; }
    if (this.index === this.path.length) {
      this.path = null; this.arrive(); a.step = 0;
    } else a.step = 1 + Math.floor(now / 125) % 4;
  }
  arrive() {
    const f = this.target, g = f?.goods;
    if (f) this.av.dir = f.kind === 'carts' ? 'down' : 'up';
    this.till = f?.kind === 'till';
    if (g) {
      if (this.bag.length >= MAX_ITEMS) return this.update('Корзина полна · нажми на кассу');
      this.bag.push(g); this.o.buzz('light'); this.update('+ ' + g.name);
    } else this.update(this.till ? (this.bag.length ? 'На кассе' : 'Корзина пуста') : 'Нажми на товар или кассу');
  }
  draw(a) {
    const x = EDGE + Math.round((a.x + .5) * S), feet = TOP + Math.round((a.y + .5) * S);
    this.g.drawImage(a.sheet, a.step * 48, row[a.dir], 48, 56, x - 24, feet - 53, 48, 56);
    // Restore only foreground fixtures crossing this figure.
    for (let i = 0; i < this.p.fixtures.length; i++) {
      const f = this.p.fixtures[i], w = f.w * S, h = f.bottom - f.top;
      if (f.bottom <= feet || f.top > feet + 3 || f.left >= x + 24 || f.left + w <= x - 24) continue;
      this.g.drawImage(this.stock, f.left, f.top, w, h, f.left, f.top, w, h);
    }
  }
  async buy() {
    if (!this.p || this.busy || !this.till || !this.bag.length) return;
    const p = this.p;
    this.busy = true; this.update('Оплата…');
    const food = this.bag.some(g => !g.household);
    const r = await this.o.api('/api/shop/buy', { items: this.bag.map(g => g.id) });
    this.busy = false;
    if (r.ok) {
      dispatchEvent(new CustomEvent('kr-coins', { detail: r.d.coins }));
      if (food) dispatchEvent(new CustomEvent('kr-quest', { detail: 'shop' }));
    }
    if (!this.p) return;
    if (r.ok) this.coins = r.d.coins;
    if (p !== this.p) return this.update();
    if (r.ok) {
      this.bag.length = 0; this.o.buzz('ok'); this.update('Оплачено! Спасибо за покупку');
    } else {
      const d = r.d;
      this.o.buzz('err');
      this.update(d.error === 'coins' ? 'Не хватает ' + d.need + ' ₴ · +12 ₴ в час' : d.error === 'daily' ? 'Лимит · 3 покупки за сутки'
        : r.status === 429 ? 'Повтори через ' + Math.ceil(d.retryAfter / 1000) + ' с'
        : r.status === 401 ? 'Открой игру в Telegram' : r.status === 403 || r.status === 404 ? 'Сначала заселись' : 'Не удалось оплатить');
    }
  }
}
