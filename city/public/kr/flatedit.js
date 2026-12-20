import { CATALOG, applyPatch, flatPlan } from './interior.js';
import { flatCost } from './flatbase.js';

const css = `
#home .fe{position:absolute;inset:0;color:#ffe9c7;font:600 14px system-ui}
#home:has(.fe) .hm-bot,#home:has(.fe) .hm-top{visibility:hidden}
.fe [hidden]{display:none}
.fe-mark{position:absolute;outline:2px solid #ffd27a;background:#ffd27a33;pointer-events:none}
.fe-bar,.fe-tools{position:absolute;left:6px;right:6px;display:flex;align-items:center;justify-content:center;gap:4px;padding:5px;border-radius:18px;background:#281e26f5}
.fe-bar{bottom:calc(var(--bot, 0px) + 8px)}
.fe-tools{top:calc(var(--top, 0px) + 8px);flex-wrap:wrap;max-height:52%;overflow:auto;touch-action:pan-y}
#home .fe button{font:600 clamp(11px,3.3vw,15px) system-ui;min-height:40px;padding:0 7px;background:#59414a;color:inherit;box-shadow:none;white-space:nowrap}
#home .fe button.on{background:#ffd27a;color:#392e38}
#home .fe button.swatch{width:32px;min-height:32px;border:2px solid transparent}
#home .fe button.swatch.on{border-color:white;box-shadow:0 0 0 2px #ffd27a}
.fe-bar span{white-space:nowrap;font-size:12px}
.fe-tools span{padding:4px}
`;
const clone = p => JSON.parse(JSON.stringify(p));

export class FlatEditor {
  constructor(o) { this.o = o; }
  isOpen() { return !!this.scene; }
  open(scene) {
    if (this.scene || scene.mode !== 'flat' || scene.opt.owner) return;
    if (!Number.isInteger(scene.opt.coins)) return this.o.toast('Не удалось загрузить баланс');
    this.scene = scene;
    this.opt = scene.opt;
    this.base = scene.base;
    this.plan = flatPlan(this.base.seed, this.base.opts);
    this.saved = this.opt.patch || {};
    this.patch = applyPatch(this.plan, this.saved) ? this.saved : {};
    this.dirty = false;
    this.coins = this.opt.coins;
    this.mode = 'furniture';
    this.reset();
    const el = this.el = document.createElement('div');
    el.className = 'fe';
    el.innerHTML = '<style>' + css + '</style><div class="fe-mark"></div><div class="fe-tools"></div><div class="fe-bar"></div>';
    scene.el.appendChild(el);
    this.mark = el.querySelector('.fe-mark');
    this.resize = () => this.highlight();
    addEventListener('resize', this.resize);
    let down;
    el.onpointerdown = e => {
      if (e.target !== el || down) return;
      el.setPointerCapture(e.pointerId);
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: scene.cx };
    };
    el.onpointermove = e => {
      if (!down || down.id !== e.pointerId) return;
      const dx = e.clientX - down.x;
      if (Math.hypot(dx, e.clientY - down.y) > 7) down.drag = true;
      if (down.drag) { scene.cx = down.cx - dx / scene.s; scene.place(); this.highlight(); }
    };
    el.onlostpointercapture = e => { if (down?.id === e.pointerId) down = null; };
    el.onpointerup = e => {
      if (!down || down.id !== e.pointerId) return;
      if (!down.drag && !this.closing) this.tap(...scene.cellAt(e.clientX, e.clientY));
      down = null;
    };
    this.show(scene.p);
    this.render();
  }
  reset() { this.item = this.room = this.buy = null; this.shop = this.moving = false; this.rot = 0; }
  show(p) {
    const s = this.scene;
    if (s.opt !== this.opt || !s.isOpen()) return;
    const cx = s.cx;
    s.setPlan(p);
    s.cx = cx;
    s.panT = Infinity;
    const a = s.av;
    if (!s.free(Math.round(a.x), Math.round(a.y))) [a.x, a.y] = s.near(a.x, a.y);
    s.fit();
  }
  highlight() {
    const s = this.scene, it = this.item;
    let box = this.room;
    if (it) {
      const [code, x, y, rot] = it, c = CATALOG[code];
      box = { x, y, w: rot % 2 ? c.h : c.w, h: rot % 2 ? c.w : c.h };
    }
    this.mark.hidden = !box;
    if (!box) return;
    const k = 14 * s.s; // the scene's cell (interior.js S): the frame sits on the piece
    this.mark.style.cssText = `left:${s.ox + box.x*k}px;top:${s.oy + box.y*k}px;width:${box.w*k}px;height:${box.h*k}px`;
  }
  tap(x, y) {
    const s = this.scene;
    if (this.buy) {
      const p = clone(this.patch);
      (p.add ||= []).push([this.buy, x, y, this.rot]);
      this.change(p, -1);
    } else if (this.moving) this.edit(x, y, this.item[3]);
    else {
      this.reset();
      if (this.mode === 'furniture') {
        this.item = s.p.items.find(([code, i, j, r]) => {
          const c = CATALOG[code];
          return x >= i && y >= j && x < i + (r%2 ? c.h : c.w) && y < j + (r%2 ? c.w : c.h);
        }) || s.itemAt(x, y);
      } else this.room = s.p.rooms.find(r => x >= r.x && y >= r.y && x < r.x+r.w && y < r.y+r.h);
      this.render();
    }
  }
  edit(x, y, rot) {
    const p = clone(this.patch), i = this.scene.p.items.indexOf(this.item);
    // applyPatch keeps surviving original items in order, followed by purchases.
    const ids = this.plan.items.map((_, j) => j).filter(j => !p.remove?.includes(j));
    const id = ids[i], remove = x == null;
    if (id == null) {
      if (remove) p.add.splice(i - ids.length, 1);
      else p.add[i - ids.length] = [this.item[0], x, y, rot];
    } else {
      p.move = (p.move || []).filter(m => m[0] !== id);
      if (remove) (p.remove ||= []).push(id);
      else {
        const [, a, b, r] = this.plan.items[id];
        if (x !== a || y !== b || rot !== r) p.move.push([id, x, y, rot]);
      }
    }
    this.change(p, remove ? null : i);
  }
  decorate(key, value) {
    const p = clone(this.patch), { id, wall, floor } = this.room;
    const r = { id, wall, floor, [key]: value }, orig = this.plan.rooms[id];
    p.rooms = (p.rooms || []).filter(c => c.id !== id);
    if (r.wall !== orig.wall || r.floor !== orig.floor) p.rooms.push(r);
    this.change(p, null, id);
  }
  change(p, index, room) {
    const plan = applyPatch(this.plan, p);
    if (!plan) return this.o.toast('Сюда не встанет');
    { // a rug or a curtain hangs on the papered back wall, not in mid-air over the floor
      const was = new Set((applyPatch(this.plan, this.patch) || this.plan).items.map(i => i.join()));
      if (plan.items.some(i => (i[0] === 'rug' || i[0] === 'curtain') && !was.has(i.join()) && !(i[3] === 0 && i[2] === 0))) return this.o.toast('Это вешают на стену, к верхнему краю комнаты');
    }
    if (new TextEncoder().encode(JSON.stringify(p)).length > 8192) return this.o.toast('Слишком много изменений');
    const cost = flatCost(this.plan, this.saved, p);
    if (cost > this.coins) return this.o.toast('Не хватает ' + (cost - this.coins) + ' ₴ · зарплата +12 ₴ каждый час', 5000);
    this.dirty = true;
    this.patch = p;
    this.reset();
    if (index != null) this.item = plan.items.at(index);
    if (room != null) this.room = plan.rooms[room];
    this.show(plan);
    this.render();
    this.queue(1000);
  }
  render() {
    const bar = this.el.querySelector('.fe-bar'), tools = this.el.querySelector('.fe-tools');
    bar.replaceChildren(); tools.replaceChildren();
    const label = (text, parent = tools) => {
      const span = document.createElement('span'); span.textContent = text; parent.append(span);
    };
    const button = (text, fn, on = false, parent = tools) => {
      const b = document.createElement('button');
      b.textContent = text; b.onclick = fn; b.className = on ? 'on' : ''; parent.append(b);
      return b;
    };
    this.highlight();
    tools.hidden = this.closing === true;
    if (this.closing) { label('Сохраняю…', bar); return; }
    for (const [mode, title] of [['furniture','🛋 Мебель'], ['rooms','🎨 Стены/пол']])
      button(title, () => { this.mode = mode; this.reset(); this.render(); }, this.mode === mode, bar);
    button(Math.min(5000, this.coins - flatCost(this.plan, this.saved, this.patch)) + ' ₴', () => this.o.toast('Зарплата +12 ₴ в час · в кошельке до 5 000 ₴. Можно купить мебель, машину и продукты в АТБ.', 6000), false, bar); // where coins come from
    button('✔ Готово', () => this.close(), true, bar);
    const cancel = () => { this.reset(); this.render(); };
    if (this.mode === 'rooms') {
      if (!this.room) return label('Нажми на комнату · 15 ₴ за отделку');
      for (const [key, colors] of [['wall',['#d39880','#94af95','#dec084','#77a5a1','#9eb6c6','#bd98a3']], ['floor',['#bf8658','#cfab77','#a1bdba']]]) {
        label(key === 'wall' ? 'Обои' : 'Пол');
        colors.forEach((color, i) => {
          const b = button('', () => this.decorate(key, i), this.room[key] === i);
          b.classList.add('swatch'); b.style.background = color;
          b.setAttribute('aria-label', (key === 'wall' ? 'Обои ' : 'Пол ') + (i + 1));
        });
      }
    } else if (this.shop) {
      button('✕ Закрыть', cancel, true);
      for (const c of Object.values(CATALOG)) if (c.code !== 'mail' && c.code !== 'radiator')
        button(c.name + ' · ' + c.price + ' ₴', () => { this.shop = false; this.buy = c.code; this.render(); });
    } else if (this.buy || this.moving) {
      label(CATALOG[this.buy || this.item[0]].name + ' · Нажми на клетку');
      if (this.buy) button('↻ ' + this.rot * 90 + '°', () => { this.rot = (this.rot + 1) % 4; this.render(); });
      button('Отмена', cancel);
    } else if (this.item) {
      const [, x, y, r] = this.item;
      button('↻ Повернуть', () => this.edit(x, y, (r + 1) % 4));
      button('✋ Переставить', () => { this.moving = true; this.render(); });
      button('🗑 Убрать', () => this.edit());
    } else {
      label('Нажми на мебель');
      button('Купить', () => { this.shop = true; this.render(); }, true);
    }
  }
  queue(ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), ms);
  }
  async save() {
    if (this.saving || !this.scene || !this.dirty) return;
    const wait = this.nextSave - Date.now();
    if (wait > 0) return this.queue(wait);
    const patch = this.patch, el = this.el;
    this.saving = true;
    const { ok, d } = await this.o.api('/api/flat/save', { patch, base: this.base }).catch(() => ({ ok: false, d: {} }));
    if (this.el !== el) return;
    this.saving = false;
    if (d.error === 'too often' && Number.isFinite(d.retryAfter) && !this.retried) {
      this.retried = true;
      this.nextSave = Date.now() + d.retryAfter + 50;
      return this.queue(d.retryAfter + 50);
    }
    this.retried = false;
    if (ok && d.ok && Number.isInteger(d.coins)) {
      this.nextSave = Date.now() + 3000;
      this.saved = this.opt.patch = patch; if (this.o.saved) this.o.saved(patch, d.month ?? this.opt.month, d.coins);
      this.coins = this.opt.coins = d.coins;
      if (this.patch !== patch) { this.render(); this.queue(1000); return; }
    } else {
      this.o.toast(d.error === 'coins' ? 'Не хватает ' + d.need + ' ₴' : 'Не удалось сохранить. Зайди в квартиру заново');
      if (Number.isInteger(d.need)) this.coins = this.opt.coins = flatCost(this.plan, this.saved, patch) - d.need;
      this.patch = this.saved;
      this.reset();
      this.show(applyPatch(this.plan, this.saved) || this.plan);
    }
    clearTimeout(this.timer);
    this.dirty = false;
    if (this.closing) this.close();
    else this.render();
  }
  close() {
    if (!this.scene) return;
    clearTimeout(this.timer);
    if (this.dirty && this.scene.isOpen() && this.scene.opt === this.opt) {
      this.closing = true;
      this.render();
      this.save();
      return;
    }
    removeEventListener('resize', this.resize);
    this.el.remove();
    if (this.scene.opt === this.opt) this.scene.panT = performance.now();
    this.scene = this.el = null;
    this.closing = this.saving = this.retried = false;
  }
}
