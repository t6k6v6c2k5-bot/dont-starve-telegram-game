// Mini KR: going to see a neighbour (worker/visit.js). The intercom lists the players living in the house (name and
// floor, never the flat number); a ring reaches the host through the chat poll; let in, the guest climbs the
// stairwell (kr/home.js) and knocks, then both stand in the host's flat and see each other move (a poll every 1.5 s).
import { swipeClose } from './swipe.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `#icom{position:fixed;left:50%;bottom:calc(var(--bot, 0px) + 12px);transform:translateX(-50%);width:min(380px,calc(100% - 20px));z-index:9;padding:14px;border-radius:22px;background:#2e2a36;color:#f1ead8;font:600 14px system-ui;box-shadow:0 10px 30px rgba(0,0,0,.4)}
#icom h3{margin:0 40px 4px;font-size:17px}#icom .sub{opacity:.7;font-weight:500;font-size:12px;margin-bottom:10px}
#icom .ls{display:flex;flex-direction:column;gap:6px;max-height:44vh;overflow:auto}
#icom button{min-height:44px;border:0;border-radius:14px;padding:0 14px;font:600 15px system-ui;text-align:left;background:#46404f;color:#f1ead8;display:flex;align-items:center;gap:10px}
#icom button small{margin-left:auto;opacity:.7;font-weight:500}#icom .ic-x{margin-top:10px;justify-content:center;background:#ffd27a;color:#3a2a20;width:100%}
#icom .ring{font-size:40px;text-align:center;animation:icr .5s ease-in-out infinite alternate}@keyframes icr{from{transform:rotate(-12deg)}to{transform:rotate(12deg)}}
#icom .msg{text-align:center;margin:6px 0 2px;font-size:15px}
#vask{position:fixed;left:50%;top:calc(var(--top, 0px) + 70px);transform:translateX(-50%);width:min(360px,calc(100% - 20px));z-index:41;padding:14px;border-radius:20px;background:#2e2a36;color:#f1ead8;font:600 15px system-ui;box-shadow:0 10px 30px rgba(0,0,0,.45)}
#vask .question,#icom .msg{padding-right:36px;overflow-wrap:anywhere}
#icom .x,#vask .x{top:6px;right:6px;min-height:36px;width:36px;height:36px;padding:0;border-radius:50%;justify-content:center}
#vask .a{display:flex;gap:8px;margin-top:10px}#vask button{flex:1;min-height:44px;border:0;border-radius:14px;font:700 15px system-ui;background:#46404f;color:#f1ead8}#vask button.y{background:#ffd27a;color:#3a2a20}`;
const X = '<button class="x" data-k="x" aria-label="Закрыть">✕</button>';
function backdrop(z, close) {
  const bg = document.createElement('div');
  bg.style.cssText = 'position:fixed;inset:0;z-index:' + z;
  bg.onclick = close;
  document.body.appendChild(bg);
  return bg;
}
const ERR = { offline: '🔕 Дома никого — не отвечают. Можно отправить сообщение', out: '🚶 Хозяин сейчас гуляет по городу — попробуй позже', busy: '🏠 Там уже полно гостей', no: '🚪 Сейчас не могут принять. Попробуй позже', 'too often': 'Подожди немного и позвони ещё раз', 'no such player': 'Такого жильца уже нет' };

export class Visit {
  // o: { api, toast, buzz, home: () => HomeScene, myHome: () => home, resident: name => { home, look } | null, me: () => name, chat: name => void }
  constructor(o) { this.o = o; this.cur = null; this.hosting = new Map(); this.asked = new Map(); this.timer = 0; this.list = []; }
  css() { if (this.styled) return; this.styled = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }
  // the intercom panel of a house: L = [{ n, floor }] players living there (not me)
  intercom(title, L) {
    if (this.cur || this.hosting.size || this.answering || this.ask || this.o.home().isOpen()) return;
    this.css(); this.closePanel();
    const el = this.panel = document.createElement('div'); el.id = 'icom';
    el.innerHTML = X + `<h3>🔔 Домофон</h3><div class="sub">${esc(title)} · кому позвонить?</div><div class="ls">${L.map((r, i) => `<button data-i="${i}">👤 ${esc(r.n)}<small>${r.floor != null ? r.floor + 1 + '-й этаж' : ''}</small></button>`).join('')}</div><button class="ic-x" data-k="x">Отмена</button>`;
    el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k === 'x') return this.cancel(); const r = L[+b.dataset.i]; if (r) this.ring(r.n); };
    this.panelBg = backdrop(8, () => this.cancel());
    swipeClose(el, () => this.cancel(), 56);
    document.body.appendChild(el); this.o.syncBack?.();
  }
  closePanel() { if (this.panel) { this.panelBg.remove(); this.panelBg = null; this.panel.remove(); this.panel = null; this.o.syncBack?.(); } }
  panelMsg(html, btn = 'Отмена') { if (!this.panel) return; this.panel.innerHTML = X + html + `<button class="ic-x" data-k="x">${btn}</button>`; }
  async ring(name) {
    if (this.cur || this.hosting.size || this.answering || this.ask || this.o.home().isOpen()) return;
    const c = this.cur = { n: name, st: 'ring', t0: Date.now() };
    this.panelMsg(`<div class="ring">🔔</div><div class="msg">Звоню: ${esc(name)}…</div><div class="sub" style="text-align:center">Ждём, пока откроют</div>`);
    const r = await this.o.api('/api/visit/ring', { to: name });
    if (this.cur !== c) { if (r.ok && r.d.id) this.o.api('/api/visit/end', { id: r.d.id }); return; }
    if (!r.ok || r.d.error || !r.d.id) { const e = r.d && r.d.error; this.cur = null; this.panelMsg(`<div class="msg">${esc(ERR[e] || 'Домофон не работает — нет связи')}</div>`, 'Закрыть'); if (this.o.buzz) this.o.buzz('err'); return; }
    this.cur.id = r.d.id; this.poll(true);
  }
  cancel() { if (this.cur?.id) this.o.api('/api/visit/end', { id: this.cur.id }); this.cur = null; this.closePanel(); this.poll(); }
  // the poll: my visit as a guest, and the guests in my flat as a host
  poll(now = false) {
    clearTimeout(this.timer);
    if (this.polling || (!this.cur && !this.hosting.size)) return;
    this.timer = setTimeout(() => this.tick(), now ? 50 : this.cur && this.cur.st === 'ring' ? 2000 : 1500);
  }
  async tick() {
    this.polling = true;
    try { await this.positions(); } finally { this.polling = false; this.poll(); }
  }
  state(r, v) {
    if (r.ok && r.d.st) { v.errors = 0; return r.d.st; }
    v.errors = (v.errors || 0) + 1;
    if ([401, 403, 404].includes(r.status) || v.errors >= 5) {
      this.o.api('/api/visit/end', { id: v.id });
      return 'gone';
    }
    return null;
  }
  async positions() {
    const H = this.o.home(), me = H && H.isOpen() && H.mode === 'flat' ? H.av : null, a = H ? H.act : '';
    const pos = me ? { x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, a, pose: me.pose, act: me.act } : {};
    const c = this.cur;
    if (c && c.id) {
      const r = await this.o.api('/api/visit/pos', { id: c.id, ...(c.st === 'in' ? pos : {}) });
      const st = this.cur === c && this.state(r, c);
      if (st) {
        c.other = r.d.other;
        if (c.st === 'ring' && st === 'in') this.letIn(c);
        else if (c.st === 'ring' && (st === 'no' || st === 'missed' || st === 'gone')) { this.cur = null; this.panelMsg(`<div class="msg">${esc(st === 'no' ? ERR.no : '🔕 Никто не открыл')}</div>`, 'Закрыть'); if (this.o.buzz) this.o.buzz('err'); }
        else if (c.st === 'in' && st !== 'in') { this.cur = null; this.closePanel(); this.o.toast(c.errors ? 'Связь потеряна — визит окончен' : '👋 Хозяин проводил тебя — визит окончен', 3500); if (H?.opt.owner === c.n) H.close(true); }
        else c.st = st;
      }
    }
    for (const [id, g] of [...this.hosting]) {
      if (this.hosting.get(id) !== g) continue;
      const r = await this.o.api('/api/visit/pos', { id, ...pos });
      if (this.hosting.get(id) !== g) continue;
      const st = this.state(r, g); if (!st) continue;
      if (st !== 'in') { this.hosting.delete(id); this.o.toast('👋 ' + g.n + ' ушёл(а) из гостей', 3000); continue; }
      g.other = r.d.other;
    }
  }
  // let in: the stairwell, a knock, the host's flat
  async letIn(c) {
    c.st = 'in'; this.panelMsg('<div class="msg">Загружаю квартиру…</div>'); if (this.o.buzz) this.o.buzz('ok');
    if (this.o.home().isOpen()) return this.cancel();
    const R = this.o.resident(c.n); if (!R || !R.home) { this.o.toast('Не нашёл квартиру — попробуй ещё раз'); this.cancel(); return; }
    const flat = await this.o.api('/api/flat/get', { name: c.n });
    if (this.cur !== c) return;
    if (this.o.home().isOpen()) return this.cancel();
    this.closePanel();
    const F = flat.ok && flat.d ? flat.d : {}; // no furniture data (a bad network): the flat as built
    c.look = R.look;
    this.o.home().open(R.home, { patch: F.patch, month: F.month, owner: c.n, title: '🏠 В гостях · ' + c.n, outLabel: '🚪 Уйти', onOut: () => this.leave(), others: () => this.guests(c),
      stairs: { text: c.n + ' открывает дверь', then: () => this.o.toast('🏠 Ты в гостях · ' + c.n + '. «Уйти» — выйти на улицу', 3500) } });
  }
  leave() {
    const c = this.cur; this.cur = null; this.poll();
    if (c && c.id) this.o.api('/api/visit/end', { id: c.id });
    const H = this.o.home(); if (H && H.isOpen()) H.close(true);
  }
  // the host: a guest at the intercom (from the chat poll)
  dismiss() {
    clearTimeout(this.askTimer);
    this.askBg?.remove(); this.askBg = null;
    this.ask?.remove(); this.ask = null; this.inviteId = null; this.o.syncBack?.();
  }
  back() {
    if (this.ask) this.dismiss();
    else if (this.panel) this.cancel();
    else return false;
    return true;
  }
  atHome() { return !!this.inside && this.o.home().isOpen() && !this.o.home().opt.owner; }
  hostIn() {
    this.inside = true;
    this.o.api('/api/visit/home', { open: true });
  }
  onVisits({ arrivals, ring, invite }) {
    if (this.atHome()) for (const g of arrivals || []) {
      if (this.hosting.has(g.id)) continue;
      this.hosting.set(g.id, g);
      this.o.home().opt.others = () => this.guests();
      this.o.toast('👋 ' + g.n + ' пришёл в гости', 3500); this.poll(true);
    }
    // A short intercom ring takes priority. Offer the invitation again afterwards.
    if (ring && this.inviteId && !this.asked.has(ring.id)) {
      this.asked.delete(this.inviteId); this.dismiss();
    }
    if (ring) this.onRing(ring);
    if (invite && !this.hosting.size) this.onRing(invite, true);
  }
  onRing(r, invited = false) {
    if (!r || this.cur || this.panel || this.ask || this.answering) return;
    const now = Date.now();
    for (const [id, t] of this.asked) if (now >= t) this.asked.delete(id);
    if (this.asked.has(r.id)) return;
    this.asked.set(r.id, now + (r.left ?? 60e3));
    this.css();
    const el = this.ask = document.createElement('div'); el.id = 'vask';
    if (invited) this.inviteId = r.id;
    const question = invited ? `👋 <b>${esc(r.n)}</b> зовёт в гости` : `🔔 <b>${esc(r.n)}</b> звонит в домофон. Впустить в гости?`;
    el.innerHTML = X + `<div class="question">${question}</div><div class="a"><button data-y="0">Не сейчас</button><button class="y" data-y="1">${invited ? 'Пойти' : 'Впустить'}</button></div>`;
    this.askBg = backdrop(40, () => this.dismiss());
    swipeClose(el, () => this.dismiss());
    if (this.o.buzz) this.o.buzz('medium');
    this.askTimer = setTimeout(() => this.dismiss(), invited ? (r.left ?? 60e3) : Math.min(55e3, r.left ?? 55e3));
    el.onclick = async e => {
      const b = e.target.closest('button'); if (!b || this.ask !== el) return; this.dismiss();
      if (b.dataset.k === 'x') return;
      const yes = b.dataset.y === '1';
      if (yes) this.answering = el;
      const res = await this.o.api('/api/visit/answer', { id: r.id, yes });
      if (!yes) return;
      if (this.answering !== el) { if (res.ok) this.o.api('/api/visit/end', { id: r.id }); return; }
      this.answering = false;
      if (!res.ok || !res.d.ok) {
        if (res.status !== 409) this.o.api('/api/visit/end', { id: r.id });
        if (invited) {
          const msg = { out: 'Хозяин уже ушёл', busy: ERR.busy, 'too late': 'Время приглашения истекло' };
          this.o.toast(msg[res.d?.error] || 'Не удалось принять приглашение', 3000); return;
        }
        this.o.toast(res.status === 409 ? 'Уже не получается впустить гостя' : 'Не удалось ответить на звонок', 2500); return;
      }
      if (invited) {
        this.o.prepare();
        this.cur = { id: r.id, n: r.n, look: r.look };
        this.letIn(this.cur); this.poll(true); return;
      }
      const g = { id: r.id, n: r.n, look: r.look, other: null }; this.hosting.set(r.id, g);
      const H = this.o.home();
      if (!H.isOpen()) {
        const flat = await this.o.api('/api/flat/get');
        if (!this.hosting.has(r.id)) return;
        const h = this.o.myHome();
        if (!H.isOpen() && (!h || !H.open(h, flat.ok ? flat.d : {}))) { this.hostOut(); return; }
      }
      if (H.opt.owner) { this.hostOut(); return; } // away visiting someone myself
      H.opt.others = () => this.guests();
      this.o.toast('🚪 ' + r.n + ' поднимается к тебе', 3500); this.poll(true);
    };
    document.body.appendChild(el); this.o.syncBack?.();
  }
  guests(host) {
    this.list.length = 0;
    if (host) this.addFigure(host);
    else for (const g of this.hosting.values()) this.addFigure(g);
    return this.list;
  }
  addFigure(g) {
    const o = g.other;
    if (!o || o.x == null || o.age >= 90e3) return;
    o.look ||= g.look;
    this.list.push(o);
  }
  // the host leaves the flat: the guests are seen out
  hostOut() {
    if (this.inside) { this.inside = false; this.o.api('/api/visit/home', { open: false }); }
    for (const id of this.hosting.keys()) this.o.api('/api/visit/end', { id });
    this.answering = false; this.hosting.clear(); this.poll();
  }
}
