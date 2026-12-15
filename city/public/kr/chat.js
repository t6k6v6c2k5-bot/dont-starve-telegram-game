// Mini KR chat: the city room, the district room and private threads between players.
// Server side: /api/chat/* in worker/chat.js (initData auth, rate limits, ignores, reports, a swear mask).
// The client polls (no sockets): every few seconds while the sheet is open, slower when it is closed — then
// only for the unread counter and for the speech bubbles over the speakers' characters on the map.
// Every piece of user text is put into the page with textContent (never innerHTML) or drawn on the canvas.
import { avatarSprite, cleanLook, randomLook } from './avatar.js';
import { queueBubble } from './bubbles.js';
import { appVisible, onAppVisibility } from './data.js';

const ERR = {
  'too fast': 'Не так быстро — подожди пару секунд', 'day limit': 'На сегодня хватит сообщений', repeat: 'Это уже отправлено',
  'you ignore': 'Ты скрыл(а) этого жителя — сначала верни его в своей карточке', 'too many people': 'Сегодня уже много новых собеседников — продолжим завтра',
  'no player': 'Писать могут жители: создай персонажа', 'not a member': 'Ты больше не в канале города', 'no district': 'Сначала выбери дом — тогда будет чат района',
  'no such player': 'Этот житель уехал', 'bad initData': 'Открой город заново из Telegram', empty: 'Напиши что-нибудь',
};
const HEAD = 3.2;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (cls, text, label) => { const b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };
function mini(look) {
  const c = el('canvas', 'soc-av'); c.width = 12; c.height = 23;
  try { c.getContext('2d').drawImage(avatarSprite(cleanLook(look || {}), 'down', 0), 0, 0); } catch (e) {}
  return c;
}
const kyivFormat = options => new Intl.DateTimeFormat('ru', { timeZone: 'Europe/Kyiv', ...options });
const hm = kyivFormat({ hour: '2-digit', minute: '2-digit' }), day = kyivFormat({}), date = kyivFormat({ day: 'numeric', month: 'short' });
function when(t) {
  if (!Number.isFinite(t) || Math.abs(t) > 864e13) return '';
  const now = Date.now();
  if (now - t < 60e3) return 'сейчас';
  return day.format(t) === day.format(now) ? hm.format(t) : date.format(t) + ' ' + hm.format(t);
}

export class Chat {
  // o: { api(path, body), me() -> { player }, inTg() -> bool, toast(t, ms), buzz(kind), select(name), demo: bool }
  constructor(o) {
    this.o = o;
    this.tab = 'city'; this.dm = null; // the open private thread: a name
    this.rooms = { city: [], district: [] }; this.threads = new Map(); // name -> messages
    this.last = { city: null, district: null }; this.dmLast = new Map();
    this.unread = 0; this.byThread = {};
    this.bubbles = new Map(); // name (lower case) -> { text, t0 }
    this.district = null; this.player = false;
    this.timer = null; this.busy = false; this.sending = false;
    this.drafts = new Map(); this.view = 'city';
    const api = o.demo ? demoApi(o) : o.api;
    this.api = async (...args) => {
      try { const r = await api(...args); if (r?.d) return r; } catch {}
      return { ok: false, d: {} };
    };
    this.build();
  }
  // ---- the button and the sheet
  build() {
    const b = btn('', '', 'Чат'); b.id = 'chatbtn'; b.hidden = true;
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.1" stroke-linejoin="round"><path d="M4 5.5h16v10H10l-4.5 3.5V15.5H4z"/></svg>'; // a static icon, no user text
    b.onclick = () => this.open();
    document.body.appendChild(b); this.btn = b;
    const s = el('div', 'panel'); s.id = 'chat'; s.hidden = true;
    const x = btn('x', '✕', 'Закрыть'); x.onclick = () => this.close();
    const head = el('div', 'ch-head');
    this.backB = btn('ch-back', '←', 'Назад'); this.backB.onclick = () => this.openTab('dms');
    this.title = el('h2', null, 'Чат');
    head.append(this.backB, this.title);
    this.tabs = el('div', 'chips ch-tabs');
    this.list = el('div', 'ch-list');
    this.note = el('div', 'soc-note ch-note');
    const form = el('form', 'ch-form');
    this.input = el('input'); this.input.maxLength = 300; this.input.placeholder = 'Сообщение'; this.input.autocomplete = 'off'; this.input.setAttribute('enterkeyhint', 'send');
    const send = btn('ch-send', '', 'Отправить'); send.type = 'submit';
    send.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="#fff"><path d="M3 20.5l18-8.5L3 3.5l2.5 7L15 12l-9.5 1.5z"/></svg>';
    form.append(this.input, send);
    form.onsubmit = e => { e.preventDefault(); this.send(); };
    this.form = form;
    s.append(x, head, this.tabs, this.note, this.list, form);
    document.body.appendChild(s); this.sheet = s;
    const tgw = window.Telegram && window.Telegram.WebApp;
    if (tgw && tgw.initData && tgw.BackButton) tgw.BackButton.onClick(() => { if (!this.sheet.hidden) { if (this.dm) this.openTab('dms'); else this.close(); } });
  }
  show(on) { this.btn.hidden = !on; }
  isOpen() { return !this.sheet.hidden; }
  open(tab) {
    this.sheet.hidden = false;
    for (const id of ['card', 'hcard']) { const e = document.getElementById(id); if (e) e.hidden = true; }
    this.back(true);
    this.openTab(tab || (this.dm ? 'dm' : this.tab === 'dm' ? 'dms' : this.tab));
    this.loop(false);
  }
  close() { this.sheet.hidden = true; this.back(false); this.loop(); }
  back(on) {
    const tgw = window.Telegram && window.Telegram.WebApp; if (!tgw || !tgw.initData || !tgw.BackButton) return;
    if (on) tgw.BackButton.show(); else { const c = document.getElementById('card'), h = document.getElementById('hcard'); if ((!c || c.hidden) && (!h || h.hidden)) tgw.BackButton.hide(); }
  }
  openDm(name) { this.dm = name; this.open('dm'); }
  openTab(tab) {
    if (tab !== 'dm') this.dm = null;
    const view = tab === 'dm' ? 'dm:' + this.dm : tab;
    if (view !== this.view) {
      if (this.input.value) this.drafts.set(this.view, this.input.value); else this.drafts.delete(this.view);
      this.view = view; this.input.value = this.drafts.get(view) || '';
    }
    this.tab = tab;
    this.renderTabs();
    this.render(true);
    this.poll(true);
  }
  renderTabs() {
    this.tabs.textContent = '';
    const dmView = this.tab === 'dm';
    this.backB.hidden = !dmView; this.tabs.hidden = dmView;
    this.title.textContent = dmView ? this.dm : 'Чат';
    const list = [['city', 'Город'], ...(this.district ? [['district', this.district]] : []), ['dms', 'Личные']];
    for (const [k, label] of list) {
      const c = btn('chip' + (this.tab === k ? ' on' : ''), label); c.onclick = () => { this.o.buzz('sel'); this.openTab(k); };
      if (k === 'dms' && this.unread) c.appendChild(el('span', 'ch-dot', this.unread > 9 ? '9+' : String(this.unread)));
      this.tabs.appendChild(c);
    }
  }
  canWrite() { return this.o.demo || (this.o.inTg() && this.o.me().player); }
  render(scroll) {
    const L = this.list, keep = L.scrollHeight - L.scrollTop - L.clientHeight < 40;
    L.textContent = ''; this.note.textContent = '';
    const tab = this.tab, write = this.canWrite();
    this.form.hidden = tab === 'dms' || !write || (tab === 'district' && !this.district);
    if (!this.o.demo && !this.o.inTg()) { this.note.textContent = 'Чат жителей работает в Mini KR внутри Telegram.'; return; }
    if (!write) this.note.textContent = 'Читать могут все, писать — жители: создай персонажа и заселись.';
    if (tab === 'dms') return this.renderThreads();
    const msgs = tab === 'dm' ? this.threads.get(this.dm) || [] : this.rooms[tab] || [];
    const loading = tab === 'dm' ? !this.dmLast.has(this.dm) : this.last[tab] == null;
    if (!msgs.length && loading) { L.appendChild(el('div', 'soc-note ch-empty', 'Загружаю…')); return; }
    if (!msgs.length) L.appendChild(el('div', 'soc-note ch-empty', tab === 'dm' ? 'Начни разговор с приветствия 👋' : tab === 'district' ? 'Здесь пишут соседи по району. Поздоровайся!' : 'Здесь пишет весь город. Будь вежлив(а) 🙂'));
    let prevN = null;
    for (const m of msgs) {
      const row = el('div', 'ch-msg' + (m.me ? ' me' : ''));
      if (!m.me && tab !== 'dm' && m.n !== prevN) {
        const who = btn('ch-who'); who.append(mini(m.look), el('span', null, m.n)); who.onclick = () => { this.close(); this.o.select(m.n); };
        row.appendChild(who);
      }
      prevN = m.n;
      const b = el('div', 'ch-b'); b.appendChild(el('span', 'ch-x', m.x)); b.appendChild(el('span', 'ch-t', when(m.t)));
      row.appendChild(b);
      if (!m.me) { b.onclick = () => this.actions(row, m); const mo = btn('ch-more', '⋯', 'Действия с сообщением'); mo.onclick = e => { e.stopPropagation(); this.actions(row, m); }; b.appendChild(mo); }
      L.appendChild(row);
    }
    if (scroll || keep) L.scrollTop = L.scrollHeight;
  }
  actions(row, m) { // tap on someone's message: reply in private, report
    const old = row.querySelector('.ch-acts'); if (old) { old.remove(); return; }
    for (const e of this.list.querySelectorAll('.ch-acts')) e.remove();
    const a = el('div', 'ch-acts');
    if (this.tab !== 'dm' && this.canWrite()) { const d = btn('chip', '💬 Написать лично'); d.onclick = () => this.openDm(m.n); a.appendChild(d); }
    const r = btn('chip', '⚑ Пожаловаться'); r.onclick = async () => {
      if (r.dataset.sure !== '1') { r.dataset.sure = '1'; r.textContent = 'Точно пожаловаться?'; return; }
      if (r.disabled) return;
      r.disabled = true;
      const res = await this.api('/api/chat/report', { id: m.id });
      if (!res.ok) { r.disabled = false; this.o.toast(ERR[res.d.error] || 'Не получилось', 2500); return; }
      this.drop(m.id); this.o.toast('Жалоба отправлена. Ты больше не видишь это сообщение', 3000); this.o.buzz('ok');
    };
    a.appendChild(r); row.appendChild(a);
  }
  drop(id) {
    for (const k of ['city', 'district']) this.rooms[k] = this.rooms[k].filter(m => m.id !== id);
    for (const [n, l] of this.threads) this.threads.set(n, l.filter(m => m.id !== id));
    this.render();
  }
  async renderThreads() {
    const L = this.list;
    if (!L.childNodes.length) L.appendChild(el('div', 'soc-note', 'Загружаю…'));
    if (this.loadingThreads) { this.reloadThreads = true; return; }
    this.loadingThreads = true;
    const r = await this.api('/api/chat/threads');
    this.loadingThreads = false;
    const again = this.reloadThreads; this.reloadThreads = false;
    if (!this.isOpen() || this.tab !== 'dms') return;
    if (again) return this.renderThreads();
    L.textContent = '';
    if (!r.ok || !Array.isArray(r.d.threads)) { L.appendChild(el('div', 'soc-note', ERR[r.d.error] || 'Не получилось загрузить')); return; }
    if (!r.d.threads.length) L.appendChild(el('div', 'soc-note ch-empty', 'Пока нет личных сообщений. Нажми на жителя на карте или на сообщение в чате города — и напиши ему.'));
    for (const t of r.d.threads) {
      if (!t?.n) continue;
      const row = btn('ch-th');
      const mid = el('span', 'ch-th-m'); mid.append(el('b', null, t.n), el('span', null, (t.me ? 'Ты: ' : '') + t.x));
      row.append(mini(t.look), mid, el('span', 'ch-t', when(t.t)));
      if (t.u) row.appendChild(el('span', 'ch-dot', String(t.u)));
      row.onclick = () => this.openDm(t.n);
      L.appendChild(row);
    }
  }
  // ---- network
  start() {
    this.show(true);
    if (this.started) return; this.started = true;
    this.loop();
    onAppVisibility(() => this.loop());
    const dm = new URLSearchParams(location.search).get('dm');
    if (dm && this.canWrite()) setTimeout(() => this.openDm(dm.slice(0, 16)), 600);
  }
  loop(immediate = true) {
    clearTimeout(this.timer);
    if ((!this.o.demo && !this.o.inTg()) || !appVisible()) return;
    const tick = async () => {
      const timer = this.timer;
      if (appVisible()) await this.poll();
      if (timer === this.timer && appVisible()) this.loop(false);
    };
    this.timer = setTimeout(tick, immediate ? 50 : this.isOpen() ? 3500 : 15000);
  }
  async poll(switched = false) {
    if (!this.o.demo && !this.o.inTg()) return;
    if (this.busy) { if (switched) this.repoll = true; return; }
    this.busy = true;
    try {
      const room = this.isOpen() && this.tab !== 'dms' ? this.tab : 'city';
      const to = room === 'dm' ? this.dm : undefined;
      const after = (to ? this.dmLast.get(to) : this.last[room]) || 0;
      const r = await this.api('/api/chat/poll', { room, after, to });
      if (r.ok && Array.isArray(r.d.msgs)) this.took(room, r.d, to);
      else if (this.isOpen() && this.tab === room && (!to || this.dm === to)) {
        const msg = ERR[r.d.error] || 'Не удалось обновить чат. Повторю через несколько секунд.';
        const empty = this.list.querySelector('.ch-empty');
        if (empty) empty.textContent = msg;
        else this.note.textContent = msg;
        this.pollError = this.view;
      }
    } finally {
      this.busy = false;
      if (this.repoll) { this.repoll = false; if (appVisible()) this.poll(); }
    }
  }
  took(tab, d, to) {
    if (d.district !== undefined && d.district !== this.district) {
      if (tab === 'district' && this.last.district && d.district) {
        // The cursor belonged to the old district. Fetch the new history from scratch.
        d = { ...d, msgs: [] }; this.repoll = true;
      }
      this.district = d.district; this.rooms.district = []; this.last.district = null;
      this.drafts.delete('district');
      if (this.tab === 'district') {
        this.input.value = '';
        if (!this.district) { this.tab = this.view = 'city'; this.input.value = this.drafts.get('city') || ''; }
        if (this.isOpen()) this.render(true);
      }
      if (this.isOpen()) this.renderTabs();
    }
    const first = tab === 'dm' ? !this.dmLast.has(to) : this.last[tab] == null;
    this.player = !!d.player;
    const prevU = this.unread;
    this.unread = d.unread || 0; this.byThread = d.threads || {}; if (d.ring && this.o.onRing) this.o.onRing(d.ring); // a guest at my intercom (kr/visit.js)
    this.badge();
    if (this.unread > prevU && !(this.isOpen() && this.tab === 'dms')) {
      const who = Object.keys(this.byThread)[0];
      if (who && !(this.isOpen() && this.tab === 'dm' && this.dm === who)) { this.o.toast('💬 Новое сообщение от ' + who, 3500); this.o.buzz('ok'); }
    }
    const l = tab === 'dm' ? this.threads.get(to) || [] : this.rooms[tab];
    const msgs = d.msgs.filter(m => m?.id != null);
    const add = msgs.filter(m => !l.some(x => x.id === m.id));
    if (add.length) {
      l.push(...add); l.sort((a, b) => a.id - b.id);
      if (l.length > 200) l.splice(0, l.length - 200);
    }
    if (tab === 'dm') {
      this.threads.set(to, l);
      if (msgs.length || first) this.dmLast.set(to, msgs.at(-1)?.id || 0);
    } else if (tab !== 'district' || this.district) {
      if (msgs.length || first) this.last[tab] = msgs.at(-1)?.id || 0;
      if (!first) for (const m of add) if (!m.me) this.say(m.n, m.x);
    }
    if (!this.isOpen()) return;
    if (this.unread !== prevU) {
      this.renderTabs();
      if (this.tab === 'dms') this.renderThreads();
    }
    if (this.tab === tab && (!to || this.dm === to) && (add.length || first || this.pollError === this.view)) {
      this.pollError = null; this.render();
    }
  }
  badge() {
    let d = this.btn.querySelector('.ch-dot');
    if (!this.unread) { if (d) d.remove(); return; }
    if (!d) { d = el('span', 'ch-dot'); this.btn.appendChild(d); }
    d.textContent = this.unread > 9 ? '9+' : String(this.unread);
  }
  async send() {
    const text = this.input.value.trim();
    if (!text || this.sending || this.form.hidden) return;
    const tab = this.tab, to = this.dm, view = this.view, district = this.district;
    this.sending = true;
    try {
      const r = await this.api('/api/chat/send', { room: tab === 'dm' ? 'dm' : tab, to: tab === 'dm' ? to : undefined, text });
      if (!r.ok || r.d.msg?.id == null) { this.o.toast(ERR[r.d.error] || 'Не отправилось, попробуй ещё раз', 3000); this.o.buzz('err'); return; }
      if (tab === 'district' && this.district !== district) return;
      if (this.view === view && this.input.value.trim() === text) this.input.value = '';
      if (this.drafts.get(view)?.trim() === text) this.drafts.delete(view);
      this.o.buzz('light');
      const m = r.d.msg;
      const l = tab === 'dm' ? this.threads.get(to) || [] : this.rooms[tab];
      if (!l.some(x => x.id === m.id)) {
        l.push(m); l.sort((a, b) => a.id - b.id);
        if (l.length > 200) l.shift();
      }
      if (tab === 'dm') this.threads.set(to, l); else this.say(m.n, m.x);
      if (this.isOpen() && this.view === view) this.render(true);
      else if (this.isOpen() && this.tab === 'dms' && tab === 'dm') this.renderThreads();
    } finally { this.sending = false; }
  }
  // ---- speech bubbles over characters on the map (general rooms only)
  say(name, text) { if (name) { this.bubbles.set(String(name).toLowerCase(), { text, t0: performance.now() / 1000 }); if (this.bubbles.size > 30) this.bubbles.delete(this.bubbles.keys().next().value); } }
  speaking(name) { const b = this.bubbles.get(String(name).toLowerCase()); return !!(b && performance.now() / 1000 - b.t0 < 6); }
  // social.cur: the characters drawn this frame (name -> { x, y, r })
  draw(ctx, time, z, v, cur) {
    if (!this.bubbles.size || z < 2) return;
    const now = performance.now() / 1000;
    for (const [n, b] of this.bubbles) {
      const t = now - b.t0;
      if (t > 6.2) { this.bubbles.delete(n); continue; }
      const a = cur.get(n); if (!a) continue;
      if (a.x < v.x0 - 20 || a.x > v.x1 + 20 || a.y < v.y0 - 5 || a.y > v.y1 + 30) continue;
      textBubble(ctx, a.x, a.y - HEAD - 0.4, b.text, z, Math.max(0, Math.min(1, t / 0.2, (6 - t) / 0.4)), t, 'c' + n);
    }
  }
}

// a speech bubble with up to two lines of text (cut with "…"), constant size on screen; tail at (x, y).
// Laid out with every other bubble of the frame (kr/bubbles.js)
export function textBubble(ctx, x, y, text, z, alpha, t, key = null, prio = 3) {
  queueBubble(ctx, x, y, text, { style: 'text', alpha, t, key, prio });
}

// ---- ?demo_life=1: canned answers so the sheet can be seen (and screenshotted) outside Telegram
function demoApi(o) {
  const t = Date.now(), L = n => randomLook(n * 7919 + 13);
  let id = 10;
  const city = [
    { id: 1, n: 'Оля', look: L(1), x: 'Всем привет! Кто сегодня на Металургов?', t: t - 25 * 60e3 },
    { id: 2, n: 'Дима', look: L(2), x: 'Я! Снег убрали наконец 🙌', t: t - 22 * 60e3 },
    { id: 3, n: 'Катя', look: L(3), x: 'В «Noble Brew» сегодня отличный капучино ☕', t: t - 9 * 60e3 },
    { id: 4, n: 'Дима', look: L(2), x: 'Пойдём вечером погулять в сквер?', t: t - 4 * 60e3 },
  ];
  const dmList = [{ id: 5, n: 'Оля', look: L(1), x: 'Привет! Пойдём на кофе?', t: t - 30 * 60e3 }, { id: 7, n: 'Дима', look: L(2), x: 'До встречи у фонтана', t: t - 3 * 3600e3 }];
  let unread = 1;
  return async (path, body = {}) => {
    if (path === '/api/chat/poll') {
      if (body.room === 'dm' && body.to === 'Оля') unread = 0;
      const msgs = body.room === 'dm' ? dmList.filter(m => m.n === body.to) : body.room === 'district' ? [{ id: 6, n: 'Сосед', look: L(4), x: 'У нас во дворе горка — дети в восторге', t: t - 50 * 60e3 }] : city;
      return { ok: true, d: { msgs: msgs.filter(m => m.id > (body.after || 0)), district: 'Соцгород', unread, threads: unread ? { 'Оля': 1 } : {}, player: true } };
    }
    if (path === '/api/chat/threads') return { ok: true, d: { threads: dmList.map(m => ({ ...m, u: m.n === 'Оля' ? unread : 0 })) } };
    if (path === '/api/chat/send') { const m = { id: ++id, n: 'Я', look: L(0), x: String(body.text).slice(0, 300), t: Date.now(), me: 1 }; return { ok: true, d: { ok: true, msg: m } }; }
    if (path === '/api/chat/report') return { ok: true, d: { ok: true } };
    return o.api(path, body);
  };
}
