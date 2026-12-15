// Mini KR chat: the city room, the district room and private threads between players.
// Server side: /api/chat/* in worker/chat.js (initData auth, rate limits, ignores, reports, a swear mask).
// The client polls (no sockets): every few seconds while the sheet is open, slower when it is closed — then
// only for the unread counter and for the speech bubbles over the speakers' characters on the map.
// Every piece of user text is put into the page with textContent (never innerHTML) or drawn on the canvas.
import { avatarSprite, cleanLook, randomLook } from './avatar.js';

const ERR = {
  'too fast': 'Не так быстро — подожди пару секунд', 'day limit': 'На сегодня хватит сообщений', repeat: 'Это уже отправлено',
  'you ignore': 'Ты скрыл(а) этого жителя — сначала верни его в своей карточке', 'too many people': 'Сегодня уже много новых собеседников — продолжим завтра',
  'no player': 'Писать могут жители: создай персонажа', 'not a member': 'Ты больше не в канале города', 'no district': 'Сначала выбери дом — тогда будет чат района',
  'no such player': 'Этот житель уехал', 'bad initData': 'Открой город заново из Telegram', empty: 'Напиши что-нибудь',
};
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const HEAD = 3.2;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (cls, text, label) => { const b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };
function mini(look) {
  const c = el('canvas', 'soc-av'); c.width = 12; c.height = 23;
  try { c.getContext('2d').drawImage(avatarSprite(cleanLook(look || {}), 'down', 0), 0, 0); } catch (e) {}
  return c;
}
const hm = t => new Date(t).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' });
function when(t) {
  const d = Date.now() - t;
  if (d < 60e3) return 'сейчас';
  const day = x => new Date(x).toLocaleDateString('ru', { timeZone: 'Europe/Kyiv' });
  return day(t) === day(Date.now()) ? hm(t) : new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' }) + ' ' + hm(t);
}

export class Chat {
  // o: { api(path, body), me() -> { player }, inTg() -> bool, toast(t, ms), buzz(kind), select(name), demo: bool }
  constructor(o) {
    this.o = o;
    this.tab = 'city'; this.dm = null; // the open private thread: a name
    this.rooms = { city: [], district: [] }; this.threads = new Map(); // name -> messages
    this.last = { city: 0, district: 0 }; this.dmLast = new Map();
    this.unread = 0; this.byThread = {};
    this.bubbles = new Map(); // name (lower case) -> { text, t0 }
    this.district = null; this.player = false;
    this.timer = null; this.busy = false; this.sending = false;
    this.api = o.demo ? demoApi(o) : o.api;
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
    this.loop();
  }
  close() { this.sheet.hidden = true; this.back(false); this.loop(); }
  back(on) {
    const tgw = window.Telegram && window.Telegram.WebApp; if (!tgw || !tgw.initData || !tgw.BackButton) return;
    if (on) tgw.BackButton.show(); else { const c = document.getElementById('card'), h = document.getElementById('hcard'); if ((!c || c.hidden) && (!h || h.hidden)) tgw.BackButton.hide(); }
  }
  openDm(name) { this.dm = name; this.open('dm'); }
  openTab(tab) {
    if (tab !== 'dm') this.dm = tab === 'dms' ? null : this.dm;
    this.tab = tab;
    this.renderTabs();
    this.render(true);
    this.poll();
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
    if (!msgs.length) L.appendChild(el('div', 'soc-note ch-empty', tab === 'dm' ? 'Напиши первым — ' + this.dm + ' увидит сообщение в городе.' : tab === 'district' ? 'Здесь пишут соседи по району. Поздоровайся!' : 'Здесь пишет весь город. Будь вежлив(а) 🙂'));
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
      if (!m.me) b.onclick = () => this.actions(row, m);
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
      const res = await this.api('/api/chat/report', { id: m.id });
      if (!res.ok) { this.o.toast(ERR[res.d.error] || 'Не получилось', 2500); return; }
      this.drop(m.id); this.o.toast('Спасибо! Сообщение скрыто', 2500); this.o.buzz('ok');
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
    if (!this.threadList) L.appendChild(el('div', 'soc-note', 'Загружаю…'));
    const r = await this.api('/api/chat/threads');
    if (this.tab !== 'dms') return;
    L.textContent = '';
    if (!r.ok) { L.appendChild(el('div', 'soc-note', ERR[r.d.error] || 'Не получилось загрузить')); return; }
    this.threadList = r.d.threads;
    if (!r.d.threads.length) L.appendChild(el('div', 'soc-note ch-empty', 'Пока нет личных сообщений. Нажми на жителя на карте или на сообщение в чате города — и напиши ему.'));
    for (const t of r.d.threads) {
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
    this.loop();
    document.addEventListener('visibilitychange', () => this.loop());
    const dm = new URLSearchParams(location.search).get('dm');
    if (dm && this.canWrite()) setTimeout(() => this.openDm(dm.slice(0, 16)), 600);
  }
  loop() {
    clearTimeout(this.timer);
    if (!this.o.demo && !this.o.inTg()) return;
    const tick = async () => {
      if (document.visibilityState === 'visible') await this.poll();
      this.timer = setTimeout(tick, this.isOpen() ? 3500 : 15000);
    };
    this.timer = setTimeout(tick, 50);
  }
  async poll() {
    if (this.busy || (!this.o.demo && !this.o.inTg())) return;
    this.busy = true;
    try {
      const tab = this.isOpen() ? this.tab : 'city';
      if (tab === 'dms') { const r = await this.api('/api/chat/poll', { room: 'city', after: this.last.city }); if (r.ok) this.took('city', r.d); return; }
      const room = tab === 'dm' ? 'dm' : tab, after = tab === 'dm' ? this.dmLast.get(this.dm) || 0 : this.last[tab] || 0;
      const r = await this.api('/api/chat/poll', { room, after, to: tab === 'dm' ? this.dm : undefined });
      if (r.ok) this.took(tab, r.d);
    } finally { this.busy = false; }
  }
  took(tab, d) {
    const first = tab === 'dm' ? !this.dmLast.has(this.dm) : !this.last[tab];
    if (d.district !== undefined && d.district !== this.district) { this.district = d.district; if (this.isOpen()) this.renderTabs(); }
    this.player = !!d.player;
    const prevU = this.unread;
    this.unread = d.unread || 0; this.byThread = d.threads || {};
    this.badge();
    if (this.unread > prevU && !(this.isOpen() && this.tab === 'dms')) {
      const who = Object.keys(this.byThread)[0];
      if (who && !(this.isOpen() && this.tab === 'dm' && this.dm === who)) { this.o.toast('💬 Новое сообщение от ' + who, 3500); this.o.buzz('ok'); }
    }
    const msgs = d.msgs || [];
    if (tab === 'dm') {
      const l = this.threads.get(this.dm) || [];
      const add = msgs.filter(m => !l.some(x => x.id === m.id));
      this.threads.set(this.dm, [...l, ...add].slice(-200));
      if (msgs.length) this.dmLast.set(this.dm, msgs[msgs.length - 1].id); else if (first) this.dmLast.set(this.dm, 0);
    } else {
      const l = this.rooms[tab] || [];
      const add = msgs.filter(m => !l.some(x => x.id === m.id));
      this.rooms[tab] = [...l, ...add].slice(-200);
      if (msgs.length) this.last[tab] = msgs[msgs.length - 1].id;
      if (!first) for (const m of add) if (!m.me) this.say(m.n, m.x); // speech bubbles for what is new (not the backlog)
    }
    if (this.isOpen() && (this.tab === tab || (this.tab === 'dms' && this.unread !== prevU))) { if (this.tab === 'dms') this.renderTabs(); else if (msgs.length || first) this.render(); }
    if (this.isOpen() && this.unread !== prevU) this.renderTabs();
  }
  badge() {
    let d = this.btn.querySelector('.ch-dot');
    if (!this.unread) { if (d) d.remove(); return; }
    if (!d) { d = el('span', 'ch-dot'); this.btn.appendChild(d); }
    d.textContent = this.unread > 9 ? '9+' : String(this.unread);
  }
  async send() {
    const text = this.input.value.trim();
    if (!text || this.sending) return;
    const tab = this.tab, to = this.dm;
    this.sending = true;
    try {
      const r = await this.api('/api/chat/send', { room: tab === 'dm' ? 'dm' : tab, to: tab === 'dm' ? to : undefined, text });
      if (!r.ok) { this.o.toast(ERR[r.d.error] || 'Не отправилось, попробуй ещё раз', 3000); this.o.buzz('err'); return; }
      this.input.value = ''; this.o.buzz('light');
      const m = r.d.msg;
      if (tab === 'dm') { const l = this.threads.get(to) || []; if (!l.some(x => x.id === m.id)) l.push(m); this.threads.set(to, l); }
      else { const l = this.rooms[tab]; if (!l.some(x => x.id === m.id)) l.push(m); this.say(m.n, m.x); }
      this.render(true);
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
      textBubble(ctx, a.x, a.y - HEAD - 0.4, b.text, z, Math.max(0, Math.min(1, t / 0.2, (6 - t) / 0.4)), t);
    }
  }
}

// a speech bubble with up to two lines of text (cut with "…"), constant size on screen; tail at (x, y)
export function textBubble(ctx, x, y, text, z, alpha, t) {
  if (alpha <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(1 / z, 1 / z);
  const pop = Math.min(1, t / 0.18); ctx.globalAlpha = alpha; ctx.scale(0.7 + 0.3 * pop, 0.7 + 0.3 * pop);
  ctx.font = `600 12px Inter, system-ui, sans-serif, ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = wrap(ctx, String(text), 150, 2), lh = 15;
  const w = Math.max(30, ...lines.map(l => ctx.measureText(l).width)) + 16, h = lines.length * lh + 10, y0 = -h - 7;
  ctx.fillStyle = 'rgba(255,255,255,.97)'; ctx.strokeStyle = 'rgba(22,26,48,.2)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, y0, w, h, 11) : ctx.rect(-w / 2, y0, w, h);
  ctx.moveTo(-5, y0 + h - 0.5); ctx.lineTo(0, -1); ctx.lineTo(5, y0 + h - 0.5);
  ctx.fill(); ctx.stroke();
  ctx.fillRect(-4.5, y0 + h - 2, 9, 2.5);
  ctx.fillStyle = '#161a30';
  lines.forEach((l, i) => ctx.fillText(l, 0, y0 + 5 + lh / 2 + i * lh + 0.5));
  ctx.restore();
}
function wrap(ctx, text, maxW, maxLines) {
  const words = text.split(' '), out = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i], next = cur ? cur + ' ' + w : w;
    if (ctx.measureText(next).width <= maxW) { cur = next; continue; }
    if (cur) out.push(cur); cur = w;
    while (ctx.measureText(cur).width > maxW) { let k = cur.length - 1; while (k > 1 && ctx.measureText(cur.slice(0, k)).width > maxW) k--; out.push(cur.slice(0, k)); cur = cur.slice(k); }
    if (out.length >= maxLines) { cur = ''; out.length = maxLines; out[maxLines - 1] = out[maxLines - 1].replace(/.{0,1}$/, '…'); return out; }
  }
  if (cur) out.push(cur);
  if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] += '…'; }
  return out;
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
  const dmList = [{ id: 5, n: 'Оля', look: L(1), x: 'Привет! Пойдём на кофе?', t: t - 30 * 60e3 }];
  return async (path, body = {}) => {
    if (path === '/api/chat/poll') {
      const msgs = body.room === 'dm' ? dmList : body.room === 'district' ? [{ id: 6, n: 'Сосед', look: L(4), x: 'У нас во дворе горка — дети в восторге', t: t - 50 * 60e3 }] : city;
      return { ok: true, d: { msgs: msgs.filter(m => m.id > (body.after || 0)), district: 'Соцгород', unread: body.room === 'dm' ? 0 : 1, threads: body.room === 'dm' ? {} : { 'Оля': 1 }, player: true } };
    }
    if (path === '/api/chat/threads') return { ok: true, d: { threads: [{ n: 'Оля', look: L(1), x: 'Привет! Пойдём на кофе?', t: t - 30 * 60e3, me: 0, u: 1 }, { n: 'Дима', look: L(2), x: 'До встречи у фонтана', t: t - 3 * 3600e3, me: 1, u: 0 }] } };
    if (path === '/api/chat/send') { const m = { id: ++id, n: 'Я', look: L(0), x: String(body.text).slice(0, 300), t: Date.now(), me: 1 }; return { ok: true, d: { ok: true, msg: m } }; }
    if (path === '/api/chat/report') return { ok: true, d: { ok: true } };
    return o.api(path, body);
  };
}
