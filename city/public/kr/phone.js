// Mini KR phone: the character takes out a phone and the long-term things live in its apps (the way, messages,
// meetings, postcards, my home, the car dealer, settings). What to do with a thing on the map is the context menu
// (kr/control.js ctxMenu); what I do for myself is the phone. A DOM overlay, nothing drawn per frame.
import { cards } from './cards.js';

const CSS = `
#phone-btn{position:fixed;right:10px;bottom:calc(var(--bot) + 288px);width:44px;height:44px;padding:0;border-radius:50%;background:var(--ink);color:#fff;font-size:20px;box-shadow:var(--sh);z-index:2}
@media (max-width:500px){#phone-btn{bottom:calc(var(--bot) + 204px)}}
body.video #phone-btn,body.picking #phone-btn,body.ctl #phone-btn,body:has(#card:not([hidden])) #phone-btn,body:has(#hcard:not([hidden])) #phone-btn,body:has(#join:not([hidden])) #phone-btn,body:has(#chat:not([hidden])) #phone-btn,body:has(#phone:not([hidden])) #phone-btn{display:none!important}
#phone{position:fixed;left:50%;bottom:calc(var(--bot) + 8px);transform:translateX(-50%);width:min(320px,92vw);height:min(560px,78vh);z-index:30;border-radius:34px;background:#15171c;padding:10px;box-shadow:0 18px 50px rgba(0,0,0,.45),inset 0 0 0 2px #2c3038;animation:phUp .22s ease-out}
@keyframes phUp{from{transform:translate(-50%,40px);opacity:0}to{transform:translateX(-50%);opacity:1}}
#phone .scr{position:relative;width:100%;height:100%;border-radius:26px;overflow:hidden;display:flex;flex-direction:column;color:#fff;font-family:inherit}
#phone .sb{display:flex;justify-content:space-between;align-items:center;padding:8px 18px 4px;font-size:12px;font-weight:700;letter-spacing:.02em}
#phone .notch{position:absolute;top:6px;left:50%;transform:translateX(-50%);width:84px;height:18px;border-radius:10px;background:#15171c}
#phone .body{flex:1;overflow:auto;padding:6px 14px 12px}
#phone .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px 8px;padding:14px 4px}
#phone .app{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;padding:0;color:#fff;font-size:11px;font-weight:600;height:auto;text-shadow:0 1px 2px rgba(0,0,0,.5)}
#phone .app i{display:grid;place-items:center;width:54px;height:54px;border-radius:15px;font-size:27px;font-style:normal;box-shadow:0 3px 8px rgba(0,0,0,.3),inset 0 -3px 0 rgba(0,0,0,.18)}
#phone .app b{position:absolute;margin:-6px 0 0 40px;min-width:18px;height:18px;border-radius:9px;background:#ff3b30;font-size:11px;line-height:18px;text-align:center;padding:0 4px}
#phone .clock{text-align:center;font-size:46px;font-weight:300;margin:10px 0 0;letter-spacing:.02em}
#phone .date{text-align:center;font-size:13px;opacity:.85}
#phone .hb{display:block;width:140px;height:22px;margin:0 auto;border:0;background:linear-gradient(rgba(255,255,255,.8),rgba(255,255,255,.8)) center/110px 5px no-repeat;padding:0;cursor:pointer}
#phone-bg{position:fixed;inset:0;z-index:29;background:rgba(10,12,24,.35)}
#phone .px{position:absolute;top:-10px;right:-10px;width:36px;height:36px;border-radius:50%;border:2px solid #2c3038;background:#15171c;color:#fff;font:700 16px/1 system-ui,sans-serif;z-index:2;padding:0;cursor:pointer}
#phone .hd{display:flex;align-items:center;gap:8px;padding:4px 0 10px}
#phone .hd button{width:32px;height:32px;padding:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:16px}
#phone .hd h4{margin:0;font-size:17px}
#phone .it{display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;margin:0 0 8px;border-radius:14px;background:rgba(255,255,255,.1);color:#fff;font-size:14px;text-align:left;height:auto;font-weight:600}
#phone .it small{display:block;font-weight:500;opacity:.7;font-size:12px;margin-top:2px}
#phone .it.on{background:#ffd200;color:#151820}
#phone .note{font-size:12px;opacity:.7;line-height:1.4;margin:6px 2px}
#phone .card{display:flex;gap:10px;align-items:center;padding:8px 10px;margin-bottom:6px;border-radius:12px;background:rgba(255,255,255,.08);font-size:13px}
#phone .offer{background:rgba(15,20,40,.45);padding:12px;margin:10px 0;border-radius:15px;font-size:13px}
#phone .paint{display:flex;justify-content:space-between;margin:12px 0}
#phone .paint button{width:26px;height:26px;padding:0;border-radius:50%;border:1px solid #ffffff55}
#phone .paint [aria-pressed=true]{outline:2px solid white;outline-offset:2px}
#phone .offer .it{justify-content:center;margin:0}
#phone .offer .it:disabled{background:#ffffff20;color:white}
#phone .card i{font-style:normal;font-size:22px}
`;
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const LEAVE_KEY = 'kr_leave_v1'; // what the character does when I leave the game: 'life' | 'wait'
export function leaveMode() { try { return localStorage.getItem(LEAVE_KEY) === 'life' ? 'life' : 'wait'; } catch (e) { return 'wait'; } } // by default the character stays where I left it

export class Phone {
  // o: { ctl: () => Control, chat, mine, editLook, kyiv: () => Date (Kyiv wall clock in UTC fields), weather: () => text,
  //      night: () => 0..1, buzz, toast, home: () => my home or null, goHome, unread: () => n }
  constructor(o) {
    this.o = o;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const b = document.createElement('button'); b.id = 'phone-btn'; b.type = 'button'; b.setAttribute('aria-label', 'Телефон'); b.textContent = '📱'; b.hidden = true;
    b.onclick = () => { o.buzz('sel'); this.open(); }; document.body.appendChild(b); this.btn = b;
    // a dim backdrop: a tap anywhere off the phone puts it away
    const bg = document.createElement('div'); bg.id = 'phone-bg'; bg.hidden = true; bg.onclick = () => this.close(); document.body.appendChild(bg); this.bg = bg;
    const p = document.createElement('div'); p.id = 'phone'; p.hidden = true; document.body.appendChild(p); this.el = p;
    p.onclick = e => this.click(e);
    // a swipe down on the phone (from its top, or anywhere while the screen is not scrolled) puts it away too
    let ty = null, tx = 0;
    p.addEventListener('touchstart', e => { const b = e.target.closest('.body'); ty = e.touches.length !== 1 || b && b.scrollTop > 0 ? null : e.touches[0].clientY; tx = e.touches[0].clientX; }, { passive: true });
    p.addEventListener('touchcancel', () => { ty = null; });
    p.addEventListener('touchend', e => { if (ty == null) return; const t = e.changedTouches[0], dy = t.clientY - ty; ty = null; if (dy > 90 && Math.abs(t.clientX - tx) < dy * 0.6) this.close(); }, { passive: true });
    this.screen = 'home'; this.tick = null;
    // an admin opened the game from Telegram: the phone gets the admin panel (worker/admin.js checks the signed initData)
    const init = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData;
    if (init) fetch('/api/adm/whoami', { headers: { 'x-tg-init': init } }).then(r => { this.admin = r.ok; if (r.ok && this.isOpen() && this.screen === 'home') this.render(); }).catch(() => {});
  }
  show(on) { this.btn.hidden = !on; }
  isOpen() { return !this.el.hidden; }
  open(screen = 'home') {
    this.screen = screen; this.el.hidden = false; this.bg.hidden = false; this.render(); this.o.syncBack?.();
    const c = this.o.ctl(); if (c && c.av) c.av.phone = true;
    clearInterval(this.tick); this.tick = setInterval(() => { if (this.screen === 'home') this.render(); }, 15000);
  }
  close() {
    if (this.el.hidden) return false;
    this.el.hidden = true; this.bg.hidden = true; clearInterval(this.tick); this.o.syncBack?.();
    const c = this.o.ctl(); if (c && c.av) c.av.phone = false;
    return true;
  }
  back() { if (this.el.hidden) return false; if (this.screen !== 'home') { this.screen = this.screen === 'invite' ? 'flat' : 'home'; this.render(); return true; } return this.close(); }
  wall() { // the wallpaper follows the real sky over Kryvyi Rih
    const n = this.o.night();
    return n > 0.6 ? 'linear-gradient(170deg,#0e1a3a,#2b2350 55%,#5b2e3a)' : n > 0.2 ? 'linear-gradient(170deg,#3a4f8f,#c0687a 60%,#f2a65a)' : 'linear-gradient(170deg,#3f8fd8,#86c3ef 55%,#e9f3fb)';
  }
  frame(body) {
    const d = this.o.kyiv(), tm = pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
    return `<div class="scr" style="background:${this.wall()}"><div class="notch"></div><div class="sb"><span>${tm}</span><span>▂▄▆ 4G 🔋</span></div><div class="body">${body}</div><button class="hb" data-a="close" aria-label="Убрать телефон"></button></div><button class="px" data-a="close" aria-label="Закрыть телефон">✕</button>`;
  }
  head(t) { return `<div class="hd"><button data-a="back" aria-label="Назад">‹</button><h4>${t}</h4></div>`; }
  async loadCars(panel) {
    const api = this.o.api || this.o.ctl()?.o?.api;
    const r = await api?.('/api/car/shop').catch(() => null);
    if (!panel.isConnected || !this.isOpen()) return;
    if (!r?.ok || !Array.isArray(r.d?.models)) {
      const msg = r?.d?.error === 'bad initData' ? 'Открой город заново из Telegram.' : 'Не удалось загрузить цены.';
      panel.innerHTML = `<div class="note">${msg}</div><button class="it" data-app="cars">Попробовать снова</button>`;
      return;
    }
    const { models, car, coins } = r.d;
    const current = models.find(m => m.model === car?.model);
    const credit = current ? Math.floor(current.price * 0.4) : 0;
    panel.innerHTML = `<b>${coins} ₴</b><div class="note">Зарплата +12 ₴ в час · в кошельке до 5 000 ₴</div><div class="note">${current
      ? `Примем в зачёт «${esc(current.name)}» за 40% цены — ${credit} ₴.`
      : 'От дешёвых к дорогим. Доставим к подъезду.'}</div>` + models.map(m => {
      const cost = m.price - credit, refund = Math.min(-cost, 5000 - coins);
      const label = cost > coins ? `Не хватает ${cost - coins} ₴` : cost > 0 ? `Купить за ${cost} ₴`
        : refund ? `Купить · вернём ${refund} ₴` : 'Купить без доплаты';
      const color = m === current && m.cols.includes(car.col) ? car.col : m.cols[0];
      return `<div class="offer"><b>🚗 ${esc(m.name)}${m === current ? ' · твоя' : ''}</b> · ${m.price} ₴
        <div class="paint">${m.cols.map(col => `<button data-col="${col}" style="background:${col}" aria-label="Цвет ${col}" aria-pressed="${col === color}"></button>`).join('')}</div>
        ${refund < -cost ? '<div class="note">В кошельке поместится до 5000 ₴.</div>' : ''}
        <button class="it on" data-model="${m.model}" ${cost > coins ? 'disabled' : ''}>${label}</button></div>`;
    }).join('');
    panel.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled || this.buying || !panel.isConnected || !this.isOpen()) return;
      const selected = btn.closest('.offer').querySelector('[aria-pressed="true"]');
      if (btn.dataset.col) {
        selected.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-pressed', 'true');
      } else this.buyCar(api, panel, btn.dataset.model, selected.dataset.col, car?.model ?? null);
    };
  }
  async buyCar(api, panel, model, col, trade) {
    if (this.buying) return;
    const o = this.o, spot = o.parkSpot?.();
    if (!spot) return o.toast('Не нашлось места у подъезда');
    this.buying = true;
    panel.inert = true;
    const { x, y, dx, dy } = spot;
    const { ok, d } = await api('/api/car/buy', { model, col, trade, x, y, dx, dy }).catch(() => ({ ok: false, d: {} }));
    this.buying = false;
    panel.inert = false;
    if (ok && d.ok) {
      o.toast('🚗 Машина ждёт у подъезда');
      o.carBought?.(d.coins);
    } else {
      const messages = { coins: `Не хватает ${d.need} ₴`, spot: 'Нужна стоянка в пределах 80 м от подъезда',
        daily: 'Можно купить только 3 машины за 24 часа', 'too often': 'Подожди 10 секунд между покупками',
        stale: 'Машина изменилась. Проверь условия обмена' };
      o.toast(messages[d.error] || 'Не удалось подтвердить покупку. Проверь баланс');
    }
    if (this.isOpen() && this.screen === 'cars') this.render();
  }
  render() {
    const s = this.screen, c = this.o.ctl(), walking = !!(c && c.active);
    let body = '';
    if (s === 'home') {
      const d = this.o.kyiv(), M = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], W = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
      const un = this.o.unread ? this.o.unread() : 0, nc = cards().length;
      const apps = [['route', '🧭', 'Маршрут', '#2f7cf6'], ['msg', '💬', 'Сообщения', '#34c759', un], ['meet', '☕', 'Встречи', '#b0703a'], ['cards', '📮', 'Открытки', '#ff9f0a', 0, nc], ['flat', '🏠', 'Мой дом', '#ff6b6b'], ['cars', '🚗', 'Автосалон', '#5856d6'], ['look', '👕', 'Внешность', '#af52de'], ['joy', '🕹', 'Джойстик', '#636366'], ['set', '⚙️', 'Настройки', '#8e8e93'], ...(this.admin ? [['adm', '🛠', 'Админка', '#1c1c1e']] : [])];
      body = `<div class="clock">${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}</div><div class="date">${W[d.getUTCDay()]}, ${d.getUTCDate()} ${M[d.getUTCMonth()]} · ${esc(this.o.weather())}</div><div class="grid">${apps.map(([k, ico, t, col, badge]) => `<button class="app" data-app="${k}"><i style="background:${col}">${ico}</i>${badge ? `<b>${badge}</b>` : ''}${t}</button>`).join('')}</div>`;
    } else if (s === 'route') {
      body = this.head('Маршрут') + `<button class="it" data-a="home">🏠<span>Домой<small>Пешком, на транспорте или на машине</small></span></button><button class="it" data-a="stop">🚏<span>Ближайшая остановка<small>На остановке выберешь маршрут</small></span></button><button class="it" data-a="pick">📍<span>Выбрать на карте<small>Нажми на любое место — подскажу, как добраться</small></span></button>` + (walking ? '' : '<div class="note">Выбери цель, чтобы начать прогулку.</div>');
    } else if (s === 'cards') {
      const L = cards().slice().reverse();
      body = this.head('Открытки · ' + L.length) + (L.length ? L.slice(0, 80).map(c => `<div class="card"><i>${esc(c.ico || '📮')}</i><span><b>${esc(c.n || '')}</b><br><small>${esc(c.kind || '')}${c.st ? ' · ' + esc(c.st) : ''}</small></span></div>`).join('') : '<div class="note">Подходи к кафе, аптекам, почте и памятникам — каждое новое место попадёт сюда открыткой.</div>');
    } else if (s === 'flat') {
      const h = this.o.home();
      const action = this.o.atHome?.() ? '<button class="it" data-app="invite">👋 <span>Позвать в гости</span></button>'
        : '<button class="it" data-a="gohome">🚪<span>Зайти домой<small>Квартира — отдельный мир, город подождёт</small></span></button>';
      body = this.head('Мой дом') + (h ? `${action}<button class="it" data-a="flyhome">🔭<span>Показать дом на карте</span></button><div class="note">Дома нажми 🛠, чтобы сменить обои, пол или мебель. Друзья могут позвонить в домофон.</div>` : '<div class="note">Сначала заселись — выбери дом на карте.</div>');
    } else if (s === 'invite') {
      body = this.head('Позвать в гости') + '<div class="note">Приглашение действует 10 минут, пока ты дома.</div><div class="contacts">Загружаем…</div>';
    } else if (s === 'cars') {
      body = this.head('Автосалон') + (this.o.home() ? '<div class="dealer"><div class="note">Загружаем цены…</div></div>'
        : '<div class="note">Сначала заселись — выбери дом на карте.</div>');
    } else if (s === 'set') {
      const m = leaveMode();
      body = this.head('Настройки') + `<div class="note">Когда я выхожу из игры, мой персонаж…</div><button class="it ${m === 'life' ? 'on' : ''}" data-a="leave-life">🏠<span>Живёт своей жизнью<small>Вернётся домой и пойдёт по распорядку дня</small></span></button><button class="it ${m === 'wait' ? 'on' : ''}" data-a="leave-wait">🏁<span>Ждёт меня на месте<small>Остаётся там, где я вышел (или доходит до цели) и ждёт до 3 часов</small></span></button>`;
    }
    this.el.innerHTML = this.frame(body);
    const panel = s === 'cars' && this.el.querySelector('.dealer');
    if (panel) this.loadCars(panel);
    if (s === 'invite') this.inviteList(this.el.querySelector('.contacts'));
  }
  async inviteList(panel) {
    const r = await this.o.api('/api/chat/threads');
    if (!panel.isConnected || !this.isOpen() || this.screen !== 'invite') return;
    if (!r.ok || !Array.isArray(r.d?.threads)) { panel.textContent = 'Не удалось загрузить собеседников'; return; }
    panel.innerHTML = r.d.threads.map(({ n }) => `<button class="it" data-invite="${esc(n)}">👋 <span>${esc(n)}</span></button>`).join('') ||
      '<div class="note">Сначала напиши кому-нибудь в личные сообщения.</div>';
  }
  async invite(t) {
    if (!this.o.atHome()) return this.o.toast('Сначала зайди домой');
    t.disabled = true;
    const r = await this.o.api('/api/visit/invite', { to: t.dataset.invite });
    if (r.ok && r.d.ok) { t.textContent = '✓ ' + t.dataset.invite + ' · приглашение отправлено'; return; }
    t.disabled = false;
    this.o.toast(r.status === 429 ? 'Можно отправить 6 приглашений в час' : 'Сейчас не получается пригласить гостя', 3500);
  }
  click(e) {
    const t = e.target.closest('button'); if (!t) return;
    const o = this.o, c = o.ctl(); o.buzz('sel');
    const app = t.dataset.app, a = t.dataset.a;
    if ((a === 'home' || app === 'meet') && !o.home()) return o.toast('Сначала заселись — выбери дом на карте');
    if (a === 'stop' && c?.active && c.mode !== 'walk' && c.mode !== 'wait') return o.toast('Сначала выйди из транспорта');
    if (app === 'joy' || app === 'meet' || a === 'flyhome' || a === 'home' || a === 'stop' || a === 'pick') o.toCity?.();
    if (a === 'close') return this.close();
    if (a === 'back') return this.back();
    if (t.dataset.invite) return this.invite(t);
    if (app === 'adm') { location.href = '/admin.html'; return; } // the same Mini App window: Telegram's script keeps the signed launch data for the next page
    if (app === 'msg') { this.close(); o.chat.open(); return; }
    if (app === 'meet') { this.close(); o.mine(); return; }
    if (app === 'look') { this.close(); o.editLook(); return; }
    if (app === 'joy') { this.close(); if (c) { if (!c.active) c.start(); c.toggleJoy(); } return; }
    if (app) { this.screen = app; this.render(); return; }
    const walk = () => { if (c && !c.active) c.start(); return c && c.active; };
    if (a === 'home') { this.close(); if (walk()) c.goHome(); return; }
    if (a === 'stop') { this.close(); if (walk()) c.nearestStop(); return; }
    if (a === 'pick') { this.close(); if (walk()) o.toast('📍 Нажми на карте, куда хочешь попасть', 3500); else o.toast('Сначала выбери дом'); return; }
    if (a === 'gohome') { this.close(); o.enterHome(); return; }
    if (a === 'flyhome') { this.close(); o.flyHome(); return; }
    if (a === 'leave-life' || a === 'leave-wait') {
      try { localStorage.setItem(LEAVE_KEY, a.slice(6)); } catch (err) { return o.toast('Не удалось сохранить настройку на этом устройстве'); }
      o.toast(a === 'leave-wait' ? '🏁 Персонаж подождёт тебя до 3 часов' : '🏠 Персонаж будет жить своей жизнью'); this.render();
    }
  }
}
