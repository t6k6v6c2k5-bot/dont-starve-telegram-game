// Daily tasks and the wallet (worker/quest.js). The wallet sits in the top bar: hryvnias and a dot while a task waits;
// a tap opens today's three tasks. Progress is counted here once a second from what the character does
// (kr/control.js state); shop and chat purchases/messages come as 'kr-quest' events. A finished task is claimed at once.
import { appVisible, META } from './data.js';
import { kyivTime } from './schedule.js';
import { XMAS } from './xmas.js';

const CSS = `
#wallet{display:none;align-items:center;gap:5px;height:30px;padding:0 11px;border-radius:999px;background:#161a30;color:#ffd77a;font-weight:800;font-size:13.5px;font-variant-numeric:tabular-nums;white-space:nowrap;flex:none;position:relative;box-shadow:none}
#wallet.on{display:inline-flex}#wallet i{position:absolute;top:-3px;right:-3px;width:10px;height:10px;border-radius:50%;background:#3cc47c;box-shadow:0 0 0 2px #fff}#wallet i[hidden]{display:none}
#wallet.pop{animation:wpop .5s}@keyframes wpop{40%{transform:scale(1.18)}}
#quests{position:fixed;left:50%;top:calc(var(--top) + 54px);transform:translateX(-50%);width:min(360px,calc(100% - 20px));max-height:calc(100% - var(--top) - var(--bot) - 54px);overflow:auto;z-index:20;padding:14px 14px 10px;border-radius:20px;animation:up .22s cubic-bezier(.2,.8,.2,1)}
#quests[hidden]{display:none}#quests h3{margin:0 34px 2px 2px;font-size:17px;font-weight:800}#quests .sub{font-size:12px;color:var(--ink2);margin:0 2px 10px}
#quests .q{display:flex;align-items:center;gap:10px;padding:9px 4px;border-top:1px solid rgba(22,26,48,.07)}#quests .q .t{flex:1;font-size:13.5px;font-weight:600;line-height:1.3}
#quests .q .bar{height:4px;border-radius:2px;background:rgba(22,26,48,.08);margin-top:5px;overflow:hidden}#quests .q .bar b{display:block;height:100%;background:#3cc47c}
#quests .q .r{font-weight:800;font-size:14px;color:#1f8a4c;white-space:nowrap}#quests .q.done .t{color:var(--ink2);text-decoration:line-through}#quests .q.done .r::before{content:"✓ "}
#quests .x{position:absolute;top:10px;right:10px}
#quests-bg{position:fixed;inset:0;z-index:19}#quests-bg[hidden]{display:none}
body.video #wallet,body.picking #wallet{display:none!important}
@media (max-width:500px){#top:has(#wallet.on) .stat{display:none}}`;
const CAFE = new Set(['cafe', 'rest', 'fast', 'bake']);

export class Quests {
  // o: { api(path, body), toast(t, ms), buzz(kind), ctl() -> Control, atHome() -> bool, mine() -> bool }
  constructor(o) {
    this.o = o; this.list = []; this.coins = null; this.day = null; this.claiming = new Set();
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const w = this.w = document.createElement('button'); w.id = 'wallet'; w.type = 'button'; w.title = 'Кошелёк и задания'; w.innerHTML = '<span>— ₴</span><i hidden></i>';
    w.onclick = () => { o.buzz && o.buzz('sel'); this.open(); };
    const top = document.getElementById('top'); top.insertBefore(w, top.querySelector('h1').nextSibling);
    const bg = this.bg = document.createElement('div'); bg.id = 'quests-bg'; bg.hidden = true; bg.onclick = () => this.close(); document.body.appendChild(bg);
    const p = this.p = document.createElement('div'); p.id = 'quests'; p.className = 'panel'; p.hidden = true; document.body.appendChild(p);
    let y0 = null;
    p.addEventListener('touchstart', e => { y0 = e.touches.length === 1 && !p.scrollTop ? e.touches[0].clientY : null; }, { passive: true });
    p.addEventListener('touchcancel', () => { y0 = null; });
    p.addEventListener('touchend', e => { if (y0 != null && (e.changedTouches[0].clientY - y0 > 60 || (p.scrollHeight <= p.clientHeight && y0 - e.changedTouches[0].clientY > 60))) this.close(); y0 = null; }, { passive: true });
    addEventListener('kr-quest', async e => {
      if (this.day == null || kyivTime(Date.now()).day > this.day) await this.load();
      if (this.day != null && kyivTime(Date.now()).day <= this.day) this.add(e.detail, 1);
    });
    addEventListener('kr-coins', e => this.setCoins(e.detail));
    this.last = null;
    setInterval(() => this.tick(), 1000);
    setInterval(() => { if (appVisible()) this.load(); }, 5 * 60e3);
  }
  key() { return 'kr_quest_' + this.day; }
  prog() {
    if (this.progress) return this.progress;
    let p;
    try { p = JSON.parse(localStorage.getItem(this.key())); } catch (e) { /* session only */ }
    return this.progress = p && typeof p === 'object' && !Array.isArray(p) ? p : {};
  }
  async load() {
    if (!this.o.mine()) { this.w.classList.remove('on'); return; }
    if (this.loading) return this.loading;
    const coins = this.coins;
    const request = this.loading = this.o.api('/api/quest', {}).then(r => {
      if (this.loading !== request) return;
      this.loading = null;
      if (!r.ok || r.d?.day < kyivTime(Date.now()).day) this.reloadAt = Date.now() + 30000;
      if (r.ok) this.apply(coins === this.coins ? r.d : { ...r.d, coins: this.coins });
    });
    return request;
  }
  apply(d) {
    if (!Number.isInteger(d?.day) || d.day < this.day || !Array.isArray(d.quests)) return;
    if (d.day !== this.day) { this.progress = this.last = null; this.retry = {}; }
    this.day = d.day; this.list = d.quests; this.setCoins(d.coins);
    this.w.classList.add('on'); this.w.querySelector('i').hidden = !this.list.some(q => !q.done);
    if (this.day >= kyivTime(Date.now()).day) for (const q of this.list) if (!q.done && this.prog()[q.id] >= q.n) this.claim(q); // finished while offline from the server
    if (!this.p.hidden) this.render();
  }
  setCoins(c) { if (!Number.isFinite(c)) return; const up = this.coins != null && c > this.coins; this.coins = c; this.w.querySelector('span').textContent = c.toLocaleString('ru') + ' ₴'; if (up) { this.w.classList.remove('pop'); void this.w.offsetWidth; this.w.classList.add('pop'); } }
  add(id, v) {
    const q = this.list.find(k => k.id === id); if (!q || q.done || this.day == null) return;
    const p = this.prog();
    if (p[id] >= q.n) return this.claim(q);
    p[id] = Math.min(q.n, (Number(p[id]) || 0) + v);
    try { localStorage.setItem(this.key(), JSON.stringify(p)); } catch (e) { /* private mode */ }
    if (p[id] >= q.n) this.claim(q); else if (!this.p.hidden) this.render();
  }
  async claim(q) {
    if (this.claiming.has(q.id) || this.retry[q.id] > Date.now()) return;
    this.claiming.add(q.id);
    const r = await this.o.api('/api/quest', { claim: q.id }); this.claiming.delete(q.id);
    if (!r.ok) { this.retry[q.id] = Date.now() + 30000; return; }
    if (r.d.day < this.day) return;
    this.loading = null;
    if (r.d.paid) { this.o.toast('✅ ' + q.t + (r.d.coins === 5000 ? ' · кошелёк полон' : ' · +' + r.d.paid + ' ₴'), 4000); this.o.buzz && this.o.buzz('ok'); }
    this.apply(r.d);
  }
  tick() { // what the character did this second
    if (!appVisible() || !this.o.mine()) { this.last = null; return; }
    if (this.day == null || kyivTime(Date.now()).day > this.day) {
      this.last = null;
      if (!(this.reloadAt > Date.now())) this.load();
      return;
    }
    if (this.o.atHome?.()) { this.last = null; this.add('home', 1); return; }
    const c = this.o.ctl?.();
    if (!c || !c.active || !c.av || !this.list.length) { this.last = null; return; }
    const a = c.mode === 'drive' && c.car ? c.car : c.av, L = this.last, d = L && L.mode === c.mode ? Math.hypot(a.x - L.x, a.y - L.y) : 0;
    this.last = { x: a.x, y: a.y, mode: c.mode };
    if (d > 0 && d < 60) { if (c.mode === 'walk') this.add('walk', d); else if (c.mode === 'drive') this.add('drive', d); }
    if (c.mode === 'ride') this.add('ride', 1);
    if (c.mode !== 'walk' && c.mode !== 'wait') return;
    const x = c.av.x, y = c.av.y;
    if (Math.hypot(x - XMAS.x, y - XMAS.y) < 25) this.add('tree', 1);
    if (this.list.some(q => q.id === 'cafe' && !q.done) && META && META.poi && META.poi.some(p => CAFE.has(p.c) && Math.abs(p.x - x) < 14 && Math.abs(p.y - y) < 14)) this.add('cafe', 1);
  }
  isOpen() { return !this.p.hidden; }
  open() { this.render(); this.p.hidden = this.bg.hidden = false; this.p.scrollTop = 0; this.o.syncBack?.(); this.load(); }
  close() { this.p.hidden = this.bg.hidden = true; this.o.syncBack?.(); }
  render() {
    const p = this.prog(), esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    this.p.innerHTML = `<button class="x" aria-label="Закрыть">✕</button><h3>${this.coins != null ? this.coins.toLocaleString('ru') + ' ₴' : 'Кошелёк'}</h3>
      <div class="sub">Зарплата +12 ₴ в час · в кошельке до 5 000 ₴</div>` +
      this.list.map(q => { const v = Math.min(q.n, p[q.id] || 0), f = q.done ? 1 : v / q.n;
        return `<div class="q ${q.done ? 'done' : ''}"><div class="t">${esc(q.t)}${q.n > 1 && !q.done ? `<div class="bar"><b style="width:${Math.round(f * 100)}%"></b></div>` : ''}</div><div class="r">+${q.r} ₴</div></div>`; }).join('') +
      `<div class="sub" style="margin:8px 2px 0">Задания обновляются в полночь по Киеву. Машину можно купить в телефоне, мебель — дома, продукты — в АТБ.</div>`;
    this.p.querySelector('.x').onclick = () => this.close();
  }
}
