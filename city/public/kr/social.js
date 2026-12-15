// Mini KR social layer: players greet each other with preset actions (never free text), add neighbours,
// and the world answers with emoji bubbles over the characters and snowballs thrown between them.
// Server side: /api/social/* in worker/index.js (authenticated by initData, rate-limited in D1).
import { K } from './draw.js';
import { hash } from './data.js';
import { avatarSprite, cleanLook } from './avatar.js';

// "did" is in the present tense on purpose: it needs no grammatical gender ("Оля машет тебе")
export const ACTS = {
  wave: { e: '👋', label: 'Помахать', did: 'машет тебе' },
  knock: { e: '✊', label: 'Постучать', did: 'стучит в твоё окно' },
  snowball: { e: '❄️', label: 'Снежок', did: 'кидает в тебя снежок' },
  coffee: { e: '☕', label: 'Кофе', did: 'угощает тебя кофе' },
  flowers: { e: '💐', label: 'Цветы', did: 'дарит тебе цветы' },
  heart: { e: '❤️', did: 'шлёт тебе' }, laugh: { e: '😂', did: 'шлёт тебе' }, fire: { e: '🔥', did: 'шлёт тебе' },
  like: { e: '👍', did: 'шлёт тебе' }, tree: { e: '🎄', did: 'поздравляет тебя' },
  friend: { e: '🏠', did: 'добавляет тебя в соседи' },
};
const MAIN = ['wave', 'knock', 'snowball', 'coffee', 'flowers'], REACT = ['heart', 'laugh', 'fire', 'like', 'tree'];
const ERR = {
  'too fast': 'Не так быстро — подожди минутку', 'day limit': 'На сегодня хватит приветов — завтра ещё',
  'pair limit': 'Этому соседу на сегодня хватит — попробуй завтра', 'no player': 'Сначала создай персонажа',
  'not a member': 'Ты больше не в канале города', 'no such player': 'Этот житель уехал', 'bad initData': 'Открой город заново из Telegram',
  'too many friends': 'Слишком много соседей',
};
const AMBIENT = ['👋', '🙂', '😄', '❄️', '☕', '🎄', '👍', '✨'];
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const HEAD = 3.2; // the top of a character's head above its feet, m

function ago(t) {
  const m = Math.floor((Date.now() - t) / 60e3);
  if (m < 1) return 'только что'; if (m < 60) return m + ' мин';
  const h = Math.floor(m / 60); if (h < 24) return h + ' ч';
  const d = Math.floor(h / 24); return d === 1 ? 'вчера' : d + ' дн';
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function mini(look) { // a small figure for lists and chips
  const c = el('canvas', 'soc-av'); c.width = 12; c.height = 23;
  try { c.getContext('2d').drawImage(avatarSprite(cleanLook(look || {}), 'down', 0), 0, 0); } catch (e) {}
  return c;
}

export class Social {
  // o: { api(path, body), me() -> { player }, inTg() -> bool, find(name) -> resident, select(name), toast(text, ms), buzz(kind), card() -> current card resident or null }
  constructor(o) {
    this.o = o;
    this.data = null; // the last inbox answer
    this.friends = new Set(); this.ignored = new Set();
    this.unread = 0;
    this.fx = []; // queued and running effects
    this.cur = new Map(); this.prev = new Map(); // characters seen this frame / the last one: name -> { x, y, r }
    this.busy = 0;
    this.timer = null;
  }
  isFriend(n) { return this.friends.has(String(n).toLowerCase()); }
  myName() { const p = this.o.me().player; return p ? p.name : null; }
  start() {
    if (!this.o.inTg() || !this.o.me().player) return;
    this.refresh();
    if (!this.timer) {
      this.timer = setInterval(() => { if (document.visibilityState === 'visible') this.refresh(); }, 45000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.refresh(); });
    }
  }
  async refresh() {
    const r = await this.o.api('/api/social/inbox');
    if (!r.ok || !r.d.player) return;
    this.data = r.d;
    this.friends = new Set(r.d.friends.map(f => f.n.toLowerCase()));
    this.ignored = new Set(r.d.ignored.map(n => n.toLowerCase()));
    const fresh = r.d.items.filter(i => i.fresh);
    if (fresh.length) this.announce(fresh);
    const c = this.o.card(); if (c && this.isMe(c)) this.card(c); // the "me" card is open: show what came
  }
  isMe(r) { const n = this.myName(); return !!(r && r.tg && n && r.n.toLowerCase() === n.toLowerCase()); }
  announce(fresh) {
    const a = fresh[0], act = ACTS[a.k] || ACTS.wave;
    const more = fresh.length - 1;
    this.o.toast(`${a.n} ${act.did} ${act.e}` + (more > 0 ? ` · и ещё ${more} — смотри в своей карточке` : ''), 5500);
    this.o.buzz('ok');
    this.unread += fresh.length; this.badge();
    const me = this.myName();
    fresh.slice(0, 4).forEach((i, k) => this.play(i.k, i.n, me, k * 2.2)); // in the world, one after another
  }
  badge() {
    const b = document.getElementById('mebtn'); if (!b) return;
    let d = b.querySelector('.soc-dot');
    if (!this.unread) { if (d) d.remove(); return; }
    if (!d) { d = el('span', 'soc-dot'); b.appendChild(d); }
    d.textContent = this.unread > 9 ? '9+' : String(this.unread);
  }
  // an effect in the world: from -> to (names); it starts when its target is on screen
  play(kind, from, to, delay = 0) {
    this.fx.push({ kind, from: from && from.toLowerCase(), to: to && to.toLowerCase(), delay, born: performance.now() / 1000, start: null });
    if (this.fx.length > 12) this.fx.shift();
  }

  // ---- the card of a player
  card(r) {
    const card = document.getElementById('card'); if (!card) return;
    let box = document.getElementById('card-social');
    if (!box) { box = el('div'); box.id = 'card-social'; card.insertBefore(box, card.querySelector('.actions')); }
    box.textContent = '';
    if (!r || !r.tg) return;
    if (this.isMe(r)) return this.myCard(box);
    const me = this.o.me();
    if (!this.o.inTg() || !me.player) {
      box.appendChild(el('div', 'soc-note', this.o.inTg() ? 'Создай своего персонажа — и сможешь махать соседям, кидать снежки и дарить кофе.' : 'Махать соседям можно в Mini KR в Telegram.'));
      return;
    }
    const name = r.n, acts = el('div', 'soc-acts');
    for (const k of MAIN) {
      const b = el('button', 'soc-a'); b.type = 'button';
      b.append(el('b', null, ACTS[k].e), el('span', null, ACTS[k].label));
      b.onclick = () => this.send(name, k);
      acts.appendChild(b);
    }
    const reacts = el('div', 'chips soc-react');
    for (const k of REACT) { const b = el('button', 'chip', ACTS[k].e); b.type = 'button'; b.setAttribute('aria-label', 'Отправить ' + ACTS[k].e); b.onclick = () => this.send(name, k); reacts.appendChild(b); }
    const row = el('div', 'soc-row');
    const isF = this.friends.has(name.toLowerCase());
    const fb = el('button', 'sec soc-fr' + (isF ? ' on' : ''), isF ? '✓ Сосед' : '＋ В соседи'); fb.type = 'button';
    fb.onclick = () => this.friend(r, !this.friends.has(name.toLowerCase()));
    const ign = this.ignored.has(name.toLowerCase());
    const ib = el('button', 'soc-ign', ign ? 'Показывать снова' : 'Скрыть'); ib.type = 'button';
    ib.onclick = () => {
      if (!ign && ib.dataset.sure !== '1') { ib.dataset.sure = '1'; ib.textContent = 'Точно скрыть?'; return; }
      this.ignore(r, !ign);
    };
    row.append(fb, ib);
    box.append(acts, reacts, row);
    if (ign) box.appendChild(el('div', 'soc-note', 'Ты скрыл(а) этого жителя: его приветы до тебя не доходят.'));
  }
  myCard(box) {
    const d = this.data;
    this.unread = 0; this.badge();
    if (!this.o.inTg()) return;
    if (!d) { box.appendChild(el('div', 'soc-note', 'Загружаю приветы…')); this.refresh(); return; }
    // what came this week
    box.appendChild(el('div', 'soc-h', d.items.length ? 'Тебе писали' : 'Тебе пока никто не махал'));
    if (!d.items.length) box.appendChild(el('div', 'soc-note', 'Найди соседей на карте, нажми на них и помаши первым 👋'));
    for (const i of d.items.slice(0, 8)) {
      const act = ACTS[i.k] || ACTS.wave, row = el('div', 'soc-item');
      const who = el('button', 'soc-who'); who.type = 'button'; who.append(mini(i.look), el('span', null, i.n)); who.onclick = () => this.o.select(i.n);
      const what = el('span', 'soc-what', act.did.replace(/^шлёт тебе$/, 'шлёт') + ' ' + act.e);
      const when = el('span', 'soc-when', ago(i.t));
      const back = el('button', 'chip', '👋'); back.type = 'button'; back.setAttribute('aria-label', 'Помахать в ответ'); back.onclick = () => this.send(i.n, 'wave');
      row.append(who, what, when, back); box.appendChild(row);
    }
    // neighbours
    if (d.friends.length) {
      box.appendChild(el('div', 'soc-h', 'Мои соседи · ' + d.friends.length));
      const chips = el('div', 'soc-people');
      for (const f of d.friends) { const b = el('button', 'soc-who'); b.type = 'button'; b.append(mini(f.look), el('span', null, f.n + (f.m ? ' ❤' : ''))); b.onclick = () => this.o.select(f.n); chips.appendChild(b); }
      box.appendChild(chips);
    }
    if (d.fans.length) {
      box.appendChild(el('div', 'soc-h', 'Добавили тебя в соседи'));
      const chips = el('div', 'soc-people');
      for (const f of d.fans) {
        const b = el('button', 'soc-who'); b.type = 'button'; b.append(mini(f.look), el('span', null, f.n + '  ＋'));
        b.onclick = async () => { const r = this.o.find(f.n); if (r) await this.friend(r, true); else this.o.select(f.n); };
        chips.appendChild(b);
      }
      box.appendChild(chips);
    }
    if (d.ignored.length) {
      box.appendChild(el('div', 'soc-h', 'Скрытые'));
      const chips = el('div', 'soc-people');
      for (const n of d.ignored) { const b = el('button', 'soc-who', n + '  ✕'); b.type = 'button'; b.onclick = () => this.ignore({ n, tg: 1 }, false); chips.appendChild(b); }
      box.appendChild(chips);
    }
    // the bot's messages
    const row = el('div', 'optrow soc-mute'); row.appendChild(el('span', null, 'Бот'));
    const chips = el('div', 'chips');
    for (const [on, label] of [[false, 'Сообщать о приветах'], [true, 'Не сообщать']]) {
      const c = el('button', 'chip' + (!!d.mute === on ? ' on' : ''), label); c.type = 'button';
      c.onclick = async () => { const r = await this.o.api('/api/social/prefs', { mute: on }); if (r.ok) { d.mute = on; this.o.buzz('sel'); this.card(this.o.card()); } else this.o.toast(ERR[r.d.error] || 'Не получилось', 3000); };
      chips.appendChild(c);
    }
    row.appendChild(chips); box.appendChild(row);
    if (!d.bot) box.appendChild(el('div', 'soc-note', 'Чтобы бот сообщал о приветах, нажми «Start» в чате с ботом.'));
  }
  async send(name, kind) {
    const now = performance.now();
    if (now - this.busy < 900) return; this.busy = now;
    const r = await this.o.api('/api/social/send', { to: name, kind });
    if (!r.ok) { this.o.toast(ERR[r.d.error] || 'Не получилось, попробуй ещё раз', 3500); this.o.buzz('err'); return; }
    this.o.buzz('ok');
    this.o.toast(`${ACTS[kind].e} → ${name}`, 2200);
    this.play(kind, this.myName(), name);
  }
  async friend(r, on) {
    const res = await this.o.api('/api/social/friend', { to: r.n, on });
    if (!res.ok) { this.o.toast(ERR[res.d.error] || 'Не получилось, попробуй ещё раз', 3500); this.o.buzz('err'); return; }
    const k = r.n.toLowerCase();
    if (on) this.friends.add(k); else this.friends.delete(k);
    if (this.data) {
      if (on && !this.data.friends.some(f => f.n.toLowerCase() === k)) { const fan = this.data.fans.find(f => f.n.toLowerCase() === k); this.data.friends.unshift({ n: r.n, look: r.look || (fan && fan.look), m: !!fan }); }
      if (!on) this.data.friends = this.data.friends.filter(f => f.n.toLowerCase() !== k);
      this.data.fans = this.data.fans.filter(f => f.n.toLowerCase() !== k || !on);
    }
    this.o.buzz('ok');
    if (on) { this.o.toast(r.n + ' теперь твой сосед 🏠 — окно отмечено на карте', 3000); this.play('friend', this.myName(), r.n); }
    const c = this.o.card(); if (c) this.card(c);
  }
  async ignore(r, on) {
    const res = await this.o.api('/api/social/ignore', { to: r.n, on });
    if (!res.ok) { this.o.toast(ERR[res.d.error] || 'Не получилось', 3000); return; }
    const k = r.n.toLowerCase();
    if (on) { this.ignored.add(k); this.friends.delete(k); } else this.ignored.delete(k);
    if (this.data) {
      this.data.ignored = on ? [...this.data.ignored, r.n] : this.data.ignored.filter(n => n.toLowerCase() !== k);
      if (on) { this.data.friends = this.data.friends.filter(f => f.n.toLowerCase() !== k); this.data.fans = this.data.fans.filter(f => f.n.toLowerCase() !== k); this.data.items = this.data.items.filter(i => i.n.toLowerCase() !== k); }
    }
    this.o.toast(on ? r.n + ' скрыт(а): приветы от этого жителя не придут' : r.n + ' снова может тебе махать', 3000);
    const c = this.o.card(); if (c) this.card(c);
  }

  // ---- the world
  track(r, a) { this.cur.set(r.n.toLowerCase(), { x: a.x, y: a.y, r }); } // a character drawn this frame
  hit(p, z) { // a tap on a character (its body stands above its feet)
    let best = null, bd = 1e9; const tol = 10 / z;
    for (const a of this.prev.values()) {
      const dx = Math.abs(p.x - a.x), dy = a.y - p.y;
      if (dx < 1.2 + tol && dy > -0.6 - tol && dy < HEAD + tol) { const d = dx + Math.abs(dy - HEAD / 2) * 0.5; if (d < bd) { bd = d; best = a.r; } }
    }
    return best;
  }
  winOf(r) { const h = r && (r.home || r.h); return h ? { x: h.x, y: h.y - (h.floor * 3 + 1.5) * K, win: 1 } : null; }
  // where a named player is now: the character if it is drawn, else the lit window
  spot(name, win = false) {
    if (!name) return null;
    if (!win) { const a = this.cur.get(name) || this.prev.get(name); if (a) return { x: a.x, y: a.y - HEAD - 0.4 }; }
    return this.winOf(this.o.find(name));
  }
  draw(ctx, time, z, v) {
    const inV = (p, m = 4) => p && p.x > v.x0 - m && p.x < v.x1 + m && p.y > v.y0 - m && p.y < v.y1 + m;
    // friends' windows from afar: a little heart over the flat (closer up, their name labels carry it)
    if (z >= 1.2 && z < 2.5 && this.friends.size) for (const n of this.friends) {
      const w = this.winOf(this.o.find(n)); if (!inV(w, 2)) continue;
      ctx.save(); ctx.translate(w.x, w.y - 1.6); ctx.scale(1 / z, 1 / z);
      ctx.fillStyle = 'rgba(22,26,48,.9)'; ctx.beginPath(); ctx.arc(0, -9, 9, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-3, -1); ctx.lineTo(3, -1); ctx.lineTo(0, 3); ctx.fill();
      ctx.translate(0, -9); ctx.scale(1.5, 1.5); heart(ctx, 0, 0, '#ffc446');
      ctx.restore();
    }
    // a greeting between two characters standing near each other, now and then (only for fun: nothing is sent)
    if (z >= 3) {
      const list = [...this.prev.values()];
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j], d = Math.hypot(A.x - B.x, A.y - B.y);
        if (d > 11 || d < 0.8) continue;
        const ph = hash(A.r.n + '|' + B.r.n), P = 14, t = time + (ph % 1000) / 1000 * P, slot = Math.floor(t / P), k = t - slot * P;
        if ((hash(ph + ':' + slot) % 2) || k > 4) continue;
        const e1 = AMBIENT[hash(slot + 'a' + ph) % AMBIENT.length], e2 = AMBIENT[hash(slot + 'b' + ph) % AMBIENT.length];
        if (k < 2) bubble(ctx, A.x, A.y - HEAD - 0.4, e1, z, fade(k, 2), k);
        if (k > 1.4 && k < 3.8) bubble(ctx, B.x, B.y - HEAD - 0.4, e2, z, fade(k - 1.4, 2.4), k);
      }
    }
    // effects of real interactions
    const now = performance.now() / 1000;
    this.fx = this.fx.filter(f => {
      const B = this.spot(f.to, f.kind === 'knock'), A = this.spot(f.from);
      if (f.start == null) {
        if (now - f.born > 180) return false; // the target never came on screen
        if (now - f.born < f.delay || !inV(B, 0) || z < 1.5 || covered(B, v, z)) return true; // wait until it can be seen
        f.start = time;
      }
      const t = time - f.start, act = ACTS[f.kind] || ACTS.wave;
      if (!B) return t < 6;
      const fromVis = A && inV(A, 30) && Math.hypot(A.x - B.x, A.y - B.y) > 1;
      if (f.kind === 'snowball') {
        const fly = fromVis ? Math.min(1.1, 0.35 + Math.hypot(A.x - B.x, A.y - B.y) / 25) : 0;
        if (fromVis && t < fly) { // up and over in an arc
          const k = t / fly, x = A.x + (B.x - A.x) * k, y = A.y + (B.y - A.y) * k - Math.sin(k * Math.PI) * (1.5 + Math.hypot(A.x - B.x, A.y - B.y) * 0.25);
          if (t < 1.4) bubble(ctx, A.x, A.y, '❄️', z, 1 - k, t);
          ctx.fillStyle = 'rgba(40,55,80,.25)'; ctx.beginPath(); ctx.ellipse(A.x + (B.x - A.x) * k, A.y + HEAD + 0.4 + (B.y - A.y) * k, 0.35, 0.12, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#8aa0b8'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.arc(x, y, 0.32, 0, 7); ctx.fill(); ctx.stroke();
        } else { // the hit: a puff of snow, then the bubble
          const k = t - fly;
          if (k < 0.7) for (let i = 0; i < 9; i++) {
            const a = i / 9 * Math.PI * 2 + 0.3, r = 0.3 + k * 2.4;
            ctx.fillStyle = `rgba(255,255,255,${(1 - k / 0.7).toFixed(3)})`;
            ctx.fillRect(B.x + Math.cos(a) * r - 0.15, B.y + 0.8 + Math.sin(a) * r * 0.7 + k * k * 2 - 0.15, 0.3, 0.3);
          }
          if (k > 0.2) bubble(ctx, B.x, B.y, '❄️', z, fade(k - 0.2, 3.2), k);
        }
        return t < fly + 3.6;
      }
      if (f.kind === 'knock') { // at the window: "тук-тук", the bubble shakes
        bubble(ctx, B.x, B.y - 0.6, '✊ тук-тук', z, fade(t, 4), t, true);
        return t < 4;
      }
      if (fromVis && t < 2.2) bubble(ctx, A.x, A.y, act.e, z, fade(t, 2.2), t); // the sender's gesture
      const t2 = fromVis ? t - 0.9 : t;
      if (t2 > 0) bubble(ctx, B.x, B.y, f.kind === 'friend' ? '🏠❤️' : act.e, z, fade(t2, 4), t2, f.kind === 'wave');
      return t2 < 4;
    });
    this.prev = this.cur; this.cur = new Map();
  }
}
function covered(p, v, z) { // under the open card at the bottom of the screen
  const c = document.getElementById('card');
  return !!(c && !c.hidden && (p.y - v.y0) * z > c.getBoundingClientRect().top - 30);
}
const fade = (t, d) => Math.max(0, Math.min(1, t / 0.18, (d - t) / 0.35));
// a speech bubble with an emoji, constant size on screen; its tail points down at (x, y)
function bubble(ctx, x, y, text, z, alpha, t, wiggle = false) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(1 / z, 1 / z);
  const pop = Math.min(1, t / 0.18), s = 0.6 + 0.4 * pop + (pop < 1 ? 0 : 0.04 * Math.sin(t * 9) * Math.exp(-t * 2));
  ctx.globalAlpha = alpha; ctx.scale(s, s);
  ctx.font = `15px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = Math.max(28, ctx.measureText(text).width + 14), h = 26, y0 = -h - 7;
  ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.strokeStyle = 'rgba(22,26,48,.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, y0, w, h, 13) : ctx.rect(-w / 2, y0, w, h);
  ctx.moveTo(-5, y0 + h - 0.5); ctx.lineTo(0, -1); ctx.lineTo(5, y0 + h - 0.5);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.fillRect(-4.5, y0 + h - 2, 9, 2.5); // hide the seam between the tail and the body
  ctx.fillStyle = '#161a30';
  if (wiggle) { ctx.translate(0, y0 + h / 2); ctx.rotate(Math.sin(t * 14) * 0.25); ctx.fillText(text, 0, 1); }
  else ctx.fillText(text, 0, y0 + h / 2 + 1);
  ctx.restore();
}
function heart(ctx, x, y, col) { // a pixel heart, 7 x 6 screen px
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  ctx.fillStyle = col;
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < 7; i++) if (rows[j][i] === '#') ctx.fillRect(x - 3.5 + i, y - 3 + j, 1, 1);
}
