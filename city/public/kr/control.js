// Mini KR: walk your own character through the city and ride the trolleybuses and marshrutkas.
// "Гулять" takes the character out of its entrance; the camera follows it. A tap on the map walks there along the
// pavements (the pedestrian graph of kr/routine.js, built around wherever you are: kerbs of both sides of a street,
// footpaths, zebras; at a signalled crossing you wait for the green man). An on-screen stick walks freely, but never
// onto a carriageway (except at a zebra) or into a building. Stops show as small signs: tap one to walk there; the
// sheet lists what is coming (route number, where to, minutes) from kr/transit.js; when a vehicle stands at the
// stop with its doors open, "Сесть" walks you in, the camera rides along, "Выйти на следующей" gets you off at the
// next stop. Other viewers see you where you are: the position goes to the server every 5 s (POST /api/me/pos) and
// everybody's client draws the players reported there (GET /api/presence) instead of their daily routine.
// A player with their own car (kr/drive.js) walks up to it and drives it; anybody's car is drawn where it stands.
// travelTo() takes you to a meeting place (kr/hangout.js): on foot when it is near, else by a line that goes there.
import { swipeClose } from './swipe.js';
import { Graph } from './routine.js';
import { getTile, requestTile, tilesIn, pointAt } from './data.js';
import { project, controllersOf, pedLight } from './traffic.js';
import { pointInRing } from './draw.js';
import { drawAvatar } from './avatar.js';
import { Transit, bindTransit } from './transit.js';
import { Car, parkSpot, streetAt, RoadGraph, pilot } from './drive.js';
import { drawVehicle } from './vehicles.js';
import { Away } from './away.js';
import { leaveMode } from './phone.js';
import { scanCards, addCard, cards, SIGN, short } from './cards.js';

export const CONTROL_ON = true; // the feature switch: false = nothing of this module shows or runs unless the URL has ?ctl=1
const WALK = 1.45, RUN_K = 1.25; // m/s
const DELAY = 11000; // others' trails are played this far behind (reports every 5 s, a cache of 3 s, polls every 5 s)
const MAIN = new Set(['pri', 'sec', 'ter']);
const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const minTxt = s => s < 40 ? 'подъезжает' : '~' + Math.max(1, Math.round(s / 60)) + ' мин';

function tilesReady(x, y, R) {
  const wait = [];
  for (const [i, j] of tilesIn(x - R, y - R, x + R, y + R)) if (!getTile(i, j)) { const p = requestTile(i, j); if (p && p.then) wait.push(p); }
  return wait.length ? Promise.all(wait) : null;
}
function inBuilding(x, y) {
  for (const [i, j] of tilesIn(x - 1, y - 1, x + 1, y + 1)) {
    const t = getTile(i, j); if (!t) return true; // not loaded: not there yet
    for (const b of t.blds) if (x > b.bb[0] && x < b.bb[2] && y > b.bb[1] && y < b.bb[3] && b.lv >= 1 && pointInRing(b.rings[0], x, y)) return true;
  }
  return false;
}
// a walker's place in the draw order: blocks sort by their southmost point, so a figure close in front of a wall (at a
// door, on the pavement along a long or turned block) sorts after that block, or the wall and its porch cover it
export function walkerY(x, y) {
  let sy = y;
  for (const [i, j] of tilesIn(x - 1, y - 3, x + 1, y + 1)) {
    const t = getTile(i, j); if (!t) continue;
    for (const b of t.blds) {
      if (b.bb[3] <= sy || x < b.bb[0] || x > b.bb[2] || y < b.bb[1] - 0.5 || b.lv < 1 || pointInRing(b.rings[0], x, y)) continue;
      for (const d of [0.6, 1.4, 2.4]) if (pointInRing(b.rings[0], x, y - d)) { sy = b.bb[3] + 0.01; break; }
    }
  }
  return sy;
}
// on a street's carriageway (yard roads do not count), and not on a zebra
function onStreet(x, y) {
  let hit = false;
  for (const [i, j] of tilesIn(x - 1, y - 1, x + 1, y + 1)) {
    const t = getTile(i, j); if (!t) continue;
    for (const r of t.roads) { if (!MAIN.has(r.cls) || (r.flags & 2)) continue; if (project(r.pts, x, y).dist < r.w / 2 + 0.2) { hit = true; break; } }
    if (hit) { for (const p of t.pts) if ((p.kind === 'crossing' || p.kind === 'crossing_sig') && Math.hypot(p.x - x, p.y - y) < 4) return false; return true; }
  }
  return false;
}
function ctrlNear(x, y) { // a signal controller over a crossing at (x, y)
  for (const [i, j] of tilesIn(x - 40, y - 40, x + 40, y + 40)) { const t = getTile(i, j); if (!t) continue; for (const c of controllersOf(t)) if (Math.hypot(c.x - x, c.y - y) < (c.junction ? 40 : 22)) return c; }
  return null;
}
function nearestNode(G, x, y, maxD) {
  let best = -1, bd = maxD; const r = Math.ceil(maxD / G.NC), gx = Math.floor(x / G.NC), gy = Math.floor(y / G.NC);
  for (let a = gx - r; a <= gx + r; a++) for (let b = gy - r; b <= gy + r; b++) for (const j of G.ng.get(a * 65536 + b) || []) { const d = Math.hypot(G.X[j] - x, G.Y[j] - y); if (d < bd && G.adj[j].length) { bd = d; best = j; } }
  return best;
}

const CSS = `
#ctl-go{position:fixed;left:10px;bottom:calc(var(--bot) + 98px);height:40px;border-radius:999px;padding:0 15px 0 12px;box-shadow:var(--sh)}
#ctl-home{position:fixed;left:10px;bottom:calc(var(--bot) + 146px);height:40px;border-radius:999px;padding:0 15px 0 12px;box-shadow:var(--sh);background:#ffd98a;color:#3a2a10;font-weight:700}
body.ctl #mebtn,body.ctl #news,body.ctl #ctl-go,body.ctl #ctl-home,body.athome #ctl-home{display:none!important}
body:has(#card:not([hidden])) #ctl-go,body:has(#hcard:not([hidden])) #ctl-go,body:has(#join:not([hidden])) #ctl-go,body:has(#chat:not([hidden])) #ctl-go,body:has(#card:not([hidden])) #ctl-home,body:has(#hcard:not([hidden])) #ctl-home,body:has(#join:not([hidden])) #ctl-home,body:has(#chat:not([hidden])) #ctl-home,body:has(#phone:not([hidden])) #ctl-home{display:none!important}
#ctl-bar{left:10px;right:10px;bottom:var(--bot);height:46px;padding:0 6px 0 14px;display:flex;align-items:center;gap:6px;border-radius:999px}
#ctl-bar .st{flex:1;min-width:0;font-size:12px;line-height:1.2;font-weight:600;color:var(--ink2);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.ctl-opt{cursor:pointer;padding:9px 4px;border-radius:12px}.ctl-opt:active{background:rgba(22,26,48,.06)}
.ctl-opt .ico{font-size:22px;width:30px;text-align:center}.ctl-opt .to b{font-size:15px}.ctl-opt .to small{display:block;font-size:12px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ctl-opt .eta{font-weight:800;color:var(--ink);font-size:15px}.ctl-opt.best .eta{color:#1f8a4c}.ctl-opt .tag{font-size:10px;font-weight:800;color:#1f8a4c;display:block;text-align:right}
.ctl-hint{font-size:12px;color:var(--ink2);background:rgba(36,86,166,.08);border-radius:10px;padding:7px 10px;margin:4px 0 6px}
#ctl-bar button{height:34px;border-radius:999px;padding:0 11px;font-size:13px;white-space:nowrap;flex:none}#ctl-bar button[data-k=home],#ctl-bar button[data-k=phone]{padding:0;width:34px}
#ctl-bar button.sec{background:rgba(22,26,48,.07);color:var(--ink)}
#ctl-bar button.on{background:var(--acc);color:var(--ink)}
#ctl-bar button.car{background:var(--ink);color:#fff}

#ctl-nav{position:fixed;left:50%;top:calc(var(--top, 0px) + 64px);transform:translateX(-50%);padding:7px 14px;border-radius:999px;font-size:13px;font-weight:700;white-space:nowrap;box-shadow:var(--sh)}
body:has(#ctl-nav:not([hidden])) #toast{top:calc(var(--top, 0px) + 108px)}body:has(#ctl-cards:not([hidden])) #toast{max-width:calc(100vw - 120px)}
#ctl-nav b.nx{margin-left:8px;opacity:.5;font-weight:600}#ctl-nav{cursor:pointer}
#ctl-nav i{display:inline-block;font-style:normal;margin-right:6px;transition:transform .2s}
#ctl-ctx{left:10px;right:10px;bottom:calc(var(--bot) + 54px);padding:10px 12px;display:flex;flex-direction:column;gap:8px;animation:ctxIn .16s ease-out}@keyframes ctxIn{from{transform:translateY(10px);opacity:0}}
#ctl-ctx .h{padding-right:34px;overflow-wrap:anywhere;font-size:14px;font-weight:700;display:flex;gap:8px;align-items:center}#ctl-ctx .h small{font-weight:500;color:var(--ink2);font-size:12px}
#ctl-ctx .a{display:flex;gap:6px;flex-wrap:wrap}#ctl-ctx .a button{height:36px;padding:0 14px;border-radius:999px;font-size:13px}#ctl-ctx .a button.sec{background:rgba(22,26,48,.07);color:var(--ink)}
body:has(#ctl-sheet:not([hidden])) #ctl-ctx{display:none}
body:has(#ctl-sheet:not([hidden])) #zoom,body:has(#ctl-ctx:not([hidden])) #zoom{display:none}
#ctl-sheet{left:10px;right:10px;bottom:calc(var(--bot) + 54px);padding:12px 14px;max-height:46vh;overflow:auto}
#ctl-sheet h3{margin:0 30px 2px 0;font-size:16px;line-height:1.25}
#ctl-sheet .sub{font-size:12px;color:var(--ink2);margin-bottom:6px}
#ctl-sheet .x{top:8px;right:8px}
.ctl-row{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line);font-size:14px}
.ctl-row:last-child{border-bottom:0}
.ctl-row .to{flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.2}
.ctl-row .eta{color:var(--ink2);font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums}
.ctl-row button{height:30px;padding:0 12px;border-radius:999px;font-size:13px;background:var(--acc);color:var(--ink)}
.ctl-num{min-width:30px;height:24px;padding:0 6px;border-radius:7px;display:inline-grid;place-items:center;font-weight:800;font-size:12px;background:var(--ink);color:#fff;white-space:nowrap}
.ctl-num.trolley{background:#2456a6}.ctl-num.mini{background:var(--acc);color:var(--ink)}.ctl-num.bus{background:#2e7a4c}
.ctl-acts{display:flex;gap:6px;margin-top:8px}.ctl-acts button{flex:1;min-height:44px;padding:4px 10px;line-height:1.15;border-radius:999px;font-size:13px}
.ctl-acts button.sec{background:rgba(22,26,48,.07);color:var(--ink)}.ctl-acts button.on{background:var(--acc);color:var(--ink)}
#ctl-joy{position:fixed;left:16px;bottom:calc(var(--bot) + 62px);width:108px;height:108px;border-radius:50%;background:rgba(22,26,48,.13);border:1px solid rgba(255,255,255,.65);touch-action:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
#ctl-joy i{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px;border-radius:50%;background:var(--ink);box-shadow:var(--sh)}
#ctl-cards{position:fixed;right:10px;top:calc(var(--top, 0px) + 64px);height:34px;border-radius:999px;padding:0 12px;box-shadow:var(--sh);font-weight:700}
#ctl-cards.new{animation:ctlpop .6s ease 2}@keyframes ctlpop{50%{transform:scale(1.18)}}
.ctl-card{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid rgba(22,26,48,.07)}.ctl-card .ico{font-size:22px;width:30px;text-align:center}.ctl-card small{display:block;opacity:.6;font-size:12px}
#ctl-me{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--bot) + 56px);height:34px;border-radius:999px;box-shadow:var(--sh);padding:0 14px}
body.ctl-sheet #ctl-me{bottom:calc(var(--bot) + 54px + 46vh)}
#ctl-ticket{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);padding:14px 18px;border-radius:18px;background:var(--ink);color:#fff;font-weight:700;font-size:15px;text-align:center;box-shadow:var(--sh);pointer-events:none;animation:ctlt 1.8s ease forwards}
#ctl-ticket b{display:block;font-size:34px;line-height:1.1;animation:ctlc .9s ease}
@keyframes ctlt{0%{opacity:0;transform:translate(-50%,-30%) scale(.9)}12%{opacity:1;transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-60%)}}
@keyframes ctlc{0%{transform:translateX(-40px) rotate(-14deg)}60%{transform:translateX(6px) rotate(4deg)}100%{transform:none}}
`;

export class Control {
  // o: { life, cam, canvas, toast, buzz, api, me, inTg, find (name -> resident), hit (world point -> resident), look (), conf () }
  constructor(o) {
    this.o = o; this.active = false; this.mode = 'off'; this.follow = true;
    this.on = CONTROL_ON || new URLSearchParams(location.search).has('ctl');
    if (!this.on) return; // switched off: no UI, no traffic hooks, no network
    this.T = new Transit(); bindTransit(this.T);
    this.av = null; this.path = null; this.joy = null; this.G = null; this.seq = 0; this.time = 0;
    this.pres = new Map(); this.sentT = 0; this.pollT = 0; this.idleT = 0; this.uiT = 0;
    const q = new URLSearchParams(location.search); this.dbg = q.has('ctl'); this.quick = q.has('bus'); this.fast = this.dbg ? Math.min(8, +q.get('fast') || 1) : 1; // tests: &ctl=1 start at the camera, &bus=1 the vehicles come quickly, &fast=4 walk faster
    if (this.dbg) window.__ctl = this;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const el = (tag, id, cls, html, parent = document.body) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html != null) e.innerHTML = html; parent.appendChild(e); return e; };
    this.ui = {
      go: el('button', 'ctl-go', '', '🚶 Гулять'),
      home: el('button', 'ctl-home', '', '🏠'),
      bar: el('div', 'ctl-bar', 'panel', '<span class="st"></span><button class="car" data-k="car" hidden>🚗 В машину</button><button class="sec" data-k="auto" hidden>🤖 Автопилот</button><button class="sec" data-k="home" aria-label="Домой">🏠</button><button class="sec" data-k="phone" aria-label="Телефон">📱</button><button data-k="end">Выйти</button>'),
      nav: el('div', 'ctl-nav', 'panel', ''),
      sheet: el('div', 'ctl-sheet', 'panel', ''),
      joy: el('div', 'ctl-joy', '', '<i></i>'),
      me: el('button', 'ctl-me', '', '◎ К персонажу'),
      cards: el('button', 'ctl-cards', 'panel', ''),
      ctx: el('div', 'ctl-ctx', 'panel', ''),
    };
    for (const k of ['go', 'home', 'bar', 'sheet', 'joy', 'me', 'nav', 'cards', 'ctx']) this.ui[k].hidden = true;
    this.ui.ctx.onclick = e => { const t = e.target.closest('button'); if (!t || !this.ctxAct) return; o.buzz('sel'); const f = this.ctxAct[t.dataset.i]; this.hideCtx(); if (f) f(); };
    this.ui.cards.onclick = () => { o.buzz('sel'); this.showCards(); };
    this.away = new Map(); this.A = new Away(); this.met = new Map(); this.clockOff = 0; // players gone home from where they left the game
    this.cars = new Map(); this.car = null; this.nav = null; // players' cars by name; the one I drive; where I am heading
    this.ui.go.onclick = () => { o.buzz(); this.start(); };
    this.ui.home.setAttribute('aria-label', 'Домой'); this.ui.home.onclick = () => { o.buzz(); if (o.enterHome) o.enterHome(); }; // not walking: straight in
    this.ui.nav.onclick = () => { o.buzz('sel'); if (this.auto) this.stopAuto(); this.nav = null; this.pendingAuto = null; this.ui.nav.hidden = true; }; // ✕: I do not go there after all
    this.ui.me.onclick = () => { this.follow = true; this.ui.me.hidden = true; if (o.unwatch) o.unwatch(); };
    this.ui.bar.onclick = e => {
      const k = e.target.dataset && e.target.dataset.k; if (!k) return; o.buzz('sel');
      if (k === 'end') { const risky = this.mode === 'ride' || this.mode === 'board' || this.mode === 'drive'; if (risky && !(this.endAsk > performance.now())) { this.endAsk = performance.now() + 3000; o.toast(this.mode === 'drive' ? 'Нажми ещё раз — машина припаркуется рядом, прогулка закончится' : 'Нажми ещё раз — выйдешь из транспорта и закончишь прогулку', 3000); return; } this.endAsk = 0; this.end(); }
      else if (k === 'home') this.goHome();
      else if (k === 'stop') this.nearestStop();
      else if (k === 'car') this.carBtn();
      else if (k === 'auto') { if (this.auto) this.stopAuto('✋ Ведёшь сам'); else if (this.nav) this.startAuto(this.nav); }
      else if (k === 'joy') this.toggleJoy();
      else if (k === 'phone' && o.phone) o.phone().open();
    };
    this.ui.sheet.onclick = e => this.sheetClick(e);
    swipeClose(this.ui.sheet, () => this.closeSheet());
    swipeClose(this.ui.ctx, () => this.hideCtx());
    // the stick
    const J = this.ui.joy, knob = J.firstChild;
    const jm = e => { const r = J.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } if (this.auto) { if (m < 0.3) return; this.stopAuto('✋ Автопилот выключен — ведёшь сам'); } this.joy = { x: dx, y: dy }; knob.style.transform = `translate(${dx * 32}px,${dy * 32}px)`; };
    J.addEventListener('pointerdown', e => { J.setPointerCapture(e.pointerId); this.joyHeld = true; this.cancelRouting(); this.path = null; this.dest = null; if (this.mode !== 'ride') this.homePlan = null; this.pendingAuto = null; this.afterAlight = null; this.closeWays(); jm(e); });
    J.addEventListener('pointermove', e => { if (this.joyHeld) jm(e); });
    const ju = () => { this.joy = null; this.joyHeld = false; knob.style.transform = ''; };
    J.addEventListener('pointerup', ju); J.addEventListener('pointercancel', ju);
    // panning the map away from the character stops the camera following it (pinch-zoom does not)
    const ptr = new Map(); let moved = 0;
    o.canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; });
    o.canvas.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; if (ptr.size === 1) { moved += Math.abs(e.clientX - p[0]) + Math.abs(e.clientY - p[1]); if (moved > 14 && this.active && this.follow) { this.follow = false; this.ui.me.hidden = false; } } p[0] = e.clientX; p[1] = e.clientY; });
    const pu = e => ptr.delete(e.pointerId); o.canvas.addEventListener('pointerup', pu); o.canvas.addEventListener('pointercancel', pu);
    addEventListener('pagehide', () => { if (this.active) { if (this.mode === 'drive') this.park(true, true); this.send(true, true); } });
    document.addEventListener('visibilitychange', () => { // Telegram folded away: the world stands still here, the others see me go home after 45 s
      if (document.hidden) { this.hiddenAt = Date.now(); if (this.active && this.mode !== 'drive' && leaveMode() === 'wait') this.send(true, true); return; } // the others see me wait here, not head home
      if (!this.active || !this.hiddenAt) return;
      const gone = Date.now() - this.hiddenAt; this.hiddenAt = 0;
      if (gone > 120e3 && (leaveMode() !== 'wait' || gone > 3 * 3600e3)) this.end('Пока тебя не было, персонаж ушёл домой'); else this.send(false, true); // waiting mode: it has stood here all along
    }); // left the game: the car stays parked, the character goes home from here (kr/away.js)
  }

  toggleJoy() { this.ui.joy.hidden = !this.ui.joy.hidden; }
  // ------------------------------------------------------------ start / end
  player() { const m = this.o.me(); return m && m.player && m.player.home ? m.player : null; }
  canStart() { return !this.o.me().player || !!this.player() || this.dbg; } // a guest walks too (nobody sees them); a resident without a home picks one first
  start() {
    if (this.active || !this.canStart()) return;
    const p = this.player(), cam = this.o.cam;
    let x = cam.x, y = cam.y;
    if (p) {
      const h = p.home; x = h.ex + h.nx * 2.2; y = h.ey + h.ny * 2.2; this.home = { x: h.ex, y: h.ey, nx: h.nx, ny: h.ny };
      const w = this.away.get(this.myName()), f = w && !w.done && this.A.at(w, h, Date.now()); // still on my way home from where I left: go on from there
      if (f && !f.hidden) { x = f.x; y = f.y; }
      let hs = null; try { hs = JSON.parse(localStorage.getItem('kr_here_v1')); } catch (e) { /* none */ }
      if (!w && hs && leaveMode() === 'wait' && Date.now() - hs.t < 3 * 3600e3 && Number.isFinite(hs.x)) { x = hs.x; y = hs.y; } // waiting where I left it
      const lo = this.lastOff; // I have just ended here (the server has not told the others yet): from this very spot
      if (lo && Date.now() - lo.t < (lo.meet ? 3 * 3600e3 : 60e3)) { x = lo.x; y = lo.y; }
    }
    else { const s = this.freeSpot(x, y); x = s.x; y = s.y; this.home = { x, y, nx: 0, ny: 1 }; if (!this.dbg) setTimeout(() => this.o.toast('👋 Ты гуляешь гостем — выбери свой дом, и тебя увидят другие жители', 5000), 6500); }
    if (this.dbg && new URLSearchParams(location.search).has('car') && !this.dbgCar) { const k = parkSpot(x + 6, y, 60); if (k) { this.dbgCar = true; this.cars.set('я', { n: 'Я', model: 'octavia', col: '#2b3a55', x: k.x, y: k.y, dx: k.dx, dy: k.dy, drive: false }); } } // tests: &ctl=1&car=1 a car of mine nearby
    this.av = { x, y, dir: 'down', step: 0, alpha: 0, moving: false };
    this.active = true; this.mode = 'walk'; this.follow = true; this.idleT = 0; this.path = null; this.homePlan = null;
    if (this.o.unwatch) this.o.unwatch();

    document.body.classList.add('ctl');
    this.ui.bar.hidden = false; this.ui.me.hidden = true; this.ui.go.hidden = true;
    if (cam.z < 4) this.zoomTo = 5;
    this.status('Нажми на карту');
    this.o.toast('👆 Нажми на карту — пойдёшь туда. На дом — к подъезду, на автобус — сядешь', 6500);
    this.ensureGraph(x, y, 320);
    this.send(false, true);
  }
  end(msg, meet = false) { // meet: I have come to my meeting (kr/hangout.js draws me there from now on)
    if (!this.active) return;
    try { localStorage.removeItem('kr_here_v1'); } catch (e) { /* private mode */ }
    this.cancelRouting(); this.hideCtx();
    this.ending = true; setTimeout(() => { this.ending = false; }, 0); // ended on purpose: home, not on to the goal
    this.meetOff = meet;
    if (this.mode === 'drive') this.park(true, true);
    if (this.av) this.lastOff = { x: this.av.x, y: this.av.y, t: Date.now(), meet };
    this.auto = null; this.pendingAuto = null;
    if (this.veh) { this.veh.pin = false; this.veh.rider = false; }
    for (const c of this.o.life.cars) if (c.pinFor) { c.pin = false; c.pinFor = null; }
    this.active = false; this.mode = 'off'; this.veh = null; this.stop = null; this.path = null; this.joy = null; this.homePlan = null; this.nav = null; this.afterAlight = null; this.ways = null;
    document.body.classList.remove('ctl', 'ctl-sheet', 'ctl-drive');
    for (const k of ['bar', 'sheet', 'joy', 'me', 'nav', 'cards']) this.ui[k].hidden = true;

    this.send(true, true);
    if (msg) this.o.toast(msg);
  }
  freeSpot(x, y) { // the nearest point off the carriageways and out of the houses
    for (let r = 0; r < 40; r += 1.5) for (let a = 0; a < 12; a++) { const px = x + Math.cos(a / 12 * 6.283) * r, py = y + Math.sin(a / 12 * 6.283) * r; if (!onStreet(px, py) && !inBuilding(px, py)) return { x: px, y: py }; }
    return { x, y };
  }
  status(t) { const s = this.ui.bar.querySelector('.st'); if (s.textContent !== t) s.textContent = t; }

  // ------------------------------------------------------------ the pedestrian graph around wherever you are
  covers(x, y) { const G = this.G; return G && G.ready && Math.hypot(x - G.cx, y - G.cy) < G.R - 50; }
  async ensureGraph(cx, cy, R) {
    const key = Math.round(cx) + ',' + Math.round(cy) + ',' + R;
    if (this.G && this.G.key === key) return this.G.done;
    const G = new Graph(cx, cy, R); G.key = key; G.ready = false;
    this.G = G;
    G.done = (async () => {
      const w = tilesReady(cx, cy, R + 40); if (w) await w.catch(() => {}); // a tile that failed: build with what there is
      const it = G.build(); const t0 = performance.now();
      for (let done = false; !done;) {
        const s0 = performance.now();
        while (performance.now() - s0 < 5) if (it.next().done) { done = true; break; }
        if (!done) await new Promise(r => setTimeout(r, 0));
      }
      G.ready = true; G.ms = Math.round(performance.now() - t0); this.graphMs = G.ms;
      return G;
    })();
    return G.done;
  }
  cancelRouting() {
    this.seq++; this.owTok = (this.owTok || 0) + 1; this.wantBoard = null;
  }
  // walk to (tx, ty) along the pavements; then: { stop: S } waits there, { home: true } goes in
  async walkTo(tx, ty, then = null) {
    const a = this.av; if (!a) return;
    this.owTok = (this.owTok || 0) + 1; this.dest = { x: tx, y: ty, then }; this.path = null; this.idleT = 0;
    if (!(then && then.car)) this.pendingAuto = null;
    this.closeWays();
    if (this.mode === 'wait') this.leaveStop();
    const D = Math.hypot(tx - a.x, ty - a.y), seq = ++this.seq;
    if (!this.covers(a.x, a.y) || !this.covers(tx, ty)) {
      const R = Math.max(260, Math.min(900, D / 2 + 160));
      this.status('Прокладываю путь…');
      await this.ensureGraph((a.x + tx) / 2, (a.y + ty) / 2, Math.round(R));
    } else await this.G.done;
    if (seq !== this.seq || !this.active) return;
    const G = this.G;
    let s = G.anchor('s' + seq, a.x, a.y); if (s < 0) s = nearestNode(G, a.x, a.y, 30);
    let e = G.anchor('t' + seq, tx, ty); if (e < 0) e = nearestNode(G, tx, ty, 45);
    const ids = s >= 0 && e >= 0 ? G.path(s, e) : null;
    if (!ids) { // nowhere to go by the pavements: a short hop straight there if nothing stands in the way
      if (D < 25 && !this.blockedLine(a.x, a.y, tx, ty)) { this.path = [{ x: tx, y: ty }]; this.pi = 0; this.status('Иду'); return; }
      this.o.toast('Туда не пройти пешком'); this.dest = null; this.status('Нажми на карту — пойдёшь туда'); return;
    }
    const P = [];
    for (let k = 0; k < ids.length; k++) {
      const n = ids[k], cross = k > 0 && G.isCross(ids[k - 1], n);
      const pt = { x: G.X[n], y: G.Y[n], cross };
      if (cross) { const px = G.X[ids[k - 1]], py = G.Y[ids[k - 1]], mx = (px + pt.x) / 2, my = (py + pt.y) / 2; pt.ctrl = ctrlNear(mx, my); pt.ang = Math.atan2(pt.x - px, -(pt.y - py)); }
      P.push(pt);
    }
    if (Math.hypot(P[P.length - 1].x - tx, P[P.length - 1].y - ty) > 0.5 && !onStreet(tx, ty) && !inBuilding(tx, ty)) P.push({ x: tx, y: ty });
    this.path = P; this.pi = 0;
    this.status(this.walkText());
  }
  walkText() { const t = this.dest && this.dest.then; return t && t.stop ? 'Иду на остановку ' + t.stop.name : t && t.home ? 'Иду домой' : t && t.place ? 'Иду: ' + t.place : t && t.car ? 'Иду к машине' : 'Иду'; }
  blockedLine(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 1; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; if (onStreet(x, y) || inBuilding(x, y)) return true; } return false; }

  // ------------------------------------------------------------ taps
  tap(p, z) {
    if (!this.on) return false;
    const mine = this.myCar(), onCar = c => c && !c.drive && Math.abs(p.x - c.x) < 2.8 && p.y < c.y + 1.2 && p.y > c.y - 3.2;
    if (!this.active) {
      if (onCar(mine) && this.canStart()) { this.o.buzz('sel'); this.start(); this.carBtn(); return true; }
      for (const c of this.cars.values()) if (c !== mine && onCar(c)) { this.o.buzz('light'); this.o.toast('🚗 Машина: ' + c.n); return true; }
      return false;
    }
    if (this.mode === 'ride' || this.mode === 'board' || this.mode === 'alight') return false;
    if (!this.ui.ctx.hidden && this.ui.sheet.hidden) { this.hideCtx(); return true; }
    if (!this.ui.sheet.hidden) {
      // At the stop a tap on the vehicle itself is still a boarding request.
      const vehicle = this.mode === 'wait' && this.vehAt(p);
      if (vehicle) { this.tapVehicle(vehicle); return true; }
      if (this.closeSheet()) return true;
    }
    if (this.mode === 'drive') { this.o.buzz('light'); this.nav = { x: p.x, y: p.y, label: 'Точка на карте' }; this.mark = { x: p.x, y: p.y, t: this.time }; if (this.auto) this.startAuto(this.nav, false); return true; } // a new goal: the autopilot re-plans, it never keeps driving to the old one
    if (onCar(mine)) { this.o.buzz('sel'); this.carBtn(); return true; }
    { const V = this.vehAt(p); if (V) { this.tapVehicle(V); return true; } } // a bus or trolleybus: get on it, never walk off the stop
    for (const S of (this.stopsVis || []).slice().reverse()) if (Math.abs(p.x - S.px) < 1.6 + 14 / z && p.y < S.py + 0.5 + 6 / z && p.y > Math.min(S.py - 5.5 - 16 / z, S.py - 3 - 34 / z)) { this.o.buzz('sel'); this.homePlan = null; this.goStop(S); return true; }
    if (this.o.hit(p)) return false; // a player: their card as usual
    { const B = (this.mode === 'walk' || this.mode === 'wait') && this.o.house && this.o.house(p); if (B && this.ctxBuilding(B)) return true; } // a house: go to its door, with what can be done there
    this.o.buzz('light');
    this.homePlan = null; this.afterAlight = null; this.wantBoard = null; // my own tap: whatever plan there was is off
    if ((this.mode === 'walk' || this.mode === 'wait') && Math.hypot(p.x - this.av.x, p.y - this.av.y) > 300) { this.mark = { x: p.x, y: p.y, t: this.time }; this.offerWays(p.x, p.y, {}, 'Точка на карте'); return true; } // far: how to get there
    this.walkTo(p.x, p.y);
    this.mark = { x: p.x, y: p.y, t: this.time };
    return true;
  }
  hideCtx() { if (!this.ui.ctx.hidden) { this.ui.ctx.hidden = true; this.ctxAct = null; this.o.syncBack?.(); } clearTimeout(this.ctxT); }
  showCtx(ico, title, sub, acts) { // acts: [[label, fn, primary]]
    this.ctxAct = acts.map(a => a[1]);
    this.ui.ctx.innerHTML = `<button class="x" aria-label="Закрыть">✕</button><div class="h"><span>${ico}</span><span>${esc(title)}${sub ? `<br><small>${esc(sub)}</small>` : ''}</span></div><div class="a">${acts.map((a, i) => `<button data-i="${i}" class="${a[2] ? '' : 'sec'}">${esc(a[0])}</button>`).join('')}</div>`;
    this.ui.ctx.hidden = false; this.o.syncBack?.(); clearTimeout(this.ctxT); this.ctxT = setTimeout(() => this.hideCtx(), 7000);
  }
  ctxBuilding(B) { // the context menu of a house: the character already walks to its door; the chips say what else
    const a = this.av; if (!a) return false;
    let door = null, bd = 1e9;
    for (const e of B.ents || []) { const d = Math.hypot(e.x - a.x, e.y - a.y); if (d < bd) { bd = d; door = e; } }
    if (!door) { const r = B.rings[0]; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, x0 = r[i], y0 = r[i + 1], dx = r[j] - x0, dy = r[j + 1] - y0, L2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((a.x - x0) * dx + (a.y - y0) * dy) / L2)), x = x0 + dx * k, y = y0 + dy * k, d = Math.hypot(x - a.x, y - a.y); if (d < bd) { bd = d; door = { x, y }; } } }
    if (!door) return false;
    const info = this.o.bldInfo ? this.o.bldInfo(B) : {}, s = B.atb ? null : (B.signs || []).find(q => q.name && q.name.length > 1);
    const D = B.dealer;
    const [ico, kind] = info.mine ? ['🏠', 'Мой дом'] : D ? ['🚗', 'Автосалон'] : B.atb ? ['🛒', 'Супермаркет'] : s ? (SIGN[s.k] || SIGN.other) : ['🏢', B.kind === 'church' ? 'Храм' : B.lv > 2 ? B.lv + '-этажный дом' : 'Здание'];
    const title = info.mine ? 'Мой дом' : D ? D.n : B.atb ? 'АТБ' : s ? s.name : short(B.st) || kind, sub = D ? 'Автосалон · ' + D.sub : (info.mine ? short(B.st) : s || B.atb ? kind + (B.st ? ' · ' + short(B.st) : '') : '') + (info.players ? (info.mine ? '' : ' · ') + 'жильцов-игроков: ' + info.players : ''); // never the house number
    const tx = door.x, ty = door.y, far = Math.hypot(tx - a.x, ty - a.y) > 300;
    const go = () => { if (far) this.offerWays(tx, ty, info.mine ? { home: true } : { place: title }, title); else this.walkTo(tx, ty, info.mine ? { home: true } : null); };
    this.homePlan = null; this.afterAlight = null; this.wantBoard = null; this.o.buzz('light');
    go(); this.mark = { x: tx, y: ty, t: this.time };
    const acts = [];
    if (info.mine) acts.push(['🚪 Зайти домой', () => { if (Math.hypot(tx - a.x, ty - a.y) < 30 || !this.active) this.o.enterHome && this.o.enterHome(); else this.o.toast('🚶 Иду домой — зайду, как только дойду', 3000); }, true]);
    else if (info.players) acts.push(['🔔 Домофон', () => { if (Math.hypot(tx - a.x, ty - a.y) < 40 || !this.active) this.o.intercom(B); else { const th = { place: title, icom: B }; if (far) this.offerWays(tx, ty, th, title); else this.walkTo(tx, ty, th); this.o.toast('🚶 Иду к подъезду — там позвоню в домофон', 3000); } }, true]);
    if (D) acts.push(['🚗 Выбрать машину', () => this.o.openCars && this.o.openCars(), true]);
    else if (B.atb) acts.push(['🛒 Зайти', () => { if (Math.hypot(tx - a.x, ty - a.y) < 40 || !this.active) this.o.enterShop(B); else { const th = { place: title, shop: B }; if (far) this.offerWays(tx, ty, th, title); else this.walkTo(tx, ty, th); this.o.toast('🚶 Иду в АТБ — зайду, как только дойду', 3000); } }, !info.players]);
    acts.push(['🚶 Подойти', () => go(), false]);
    if (!far && acts.length < 2) { if (s) this.o.toast(`${ico} ${title} · ${kind}`, 2500); return true; } // nothing to do inside: walk there, say what it is
    if (this.ui.sheet.hidden) this.showCtx(ico, title, sub, acts);
    return true;
  }
  vehAt(p) { // a line vehicle under the finger (the body stands about 3 m tall: the tap lands above its ground point)
    let best = null, bd = 1e9;
    for (const c of this.o.life.cars) {
      if ((c.type !== 'bus' && c.type !== 'trolley') || c.rider || !this.T.label(c) || (c.tl && c.tl.depot)) continue;
      const qx = p.x - c.x, qy = p.y + 1.2 - c.y, al = qx * c.dx + qy * c.dy, la = -qx * c.dy + qy * c.dx;
      if (Math.abs(al) < 6.5 && Math.abs(la) < 3.4) { const d = Math.hypot(qx, qy); if (d < bd) { bd = d; best = c; } }
    }
    return best;
  }
  tapVehicle(c) {
    const lab = this.T.label(c), name = lab.text + (lab.to ? ' → ' + lab.to : '');
    if (this.mode === 'wait' && this.stop && c.dwell > 0 && this.T.dwellingAt(c, this.stop)) { this.o.buzz('sel'); this.homePlan = null; return this.board(c); }
    if (this.mode === 'wait') { this.o.buzz('light'); this.o.toast(c.dwell > 0 ? name + ' стоит не у этой остановки' : name + ' — сядешь, когда остановится и откроет двери', 3000); return; }
    if (this.mode !== 'walk') return;
    let S = null; // stopped at a stop near me: walk there and get on if it still waits
    if (c.dwell > 0) for (const q of this.T.stopsIn({ x0: c.x - 30, y0: c.y - 30, x1: c.x + 30, y1: c.y + 30 })) { const Q = this.T.stopInfo(q); if (this.T.dwellingAt(c, Q)) { S = Q; break; } }
    if (!S) { let bd = 120; for (const q of this.T.stopsIn({ x0: c.x - 120, y0: c.y - 120, x1: c.x + 120, y1: c.y + 120 })) { const Q = this.T.stopInfo(q); if (!Q.lines.some(o => o.L.ref === lab.ref && o.L.t === lab.t)) continue; const d = Math.hypot(Q.x - this.av.x, Q.y - this.av.y); if (d < bd) { bd = d; S = Q; } } }
    this.o.buzz('sel');
    if (!S) { this.o.toast(name + '. Садятся на остановке — нажми на знак 🚏', 3500); return; }
    this.homePlan = null; this.wantBoard = { t: lab.t, ref: lab.ref, S: S.p };
    this.o.toast(`🚏 Иду на ост. ${S.name} — сяду в ${lab.text}`, 3500); this.goStop(S);
  }
  goStop(S) {
    if (this.wantBoard && this.wantBoard.S !== S.p) this.wantBoard = null;
    if (this.homePlan && this.homePlan.S && this.homePlan.S.p !== S.p) this.homePlan = null;
    if (this.mode === 'wait' && this.stop === S) return;
    const a = this.av;
    if (Math.hypot(a.x - S.x, a.y - S.y) < 3) return this.atStop(S);
    this.walkTo(S.x, S.y, { stop: S });
  }
  atStop(S) {
    this.seq++; this.owTok = (this.owTok || 0) + 1;
    this.hideCtx(); this.mode = 'wait'; this.stop = S; this.path = null; this.dest = null;
    const a = this.av; a.dir = dirOf(S.fx || 0.01, S.fy); a.moving = false; // facing the road
    this.T.spawnFor(S, this.o.life, this.quick, this.homePlan && this.homePlan.ref);
    this.status('Остановка: ' + S.name);
    this.renderSheet(true);
  }
  showCards() {
    if (this.mode === 'wait') this.leaveStop();
    if (this.mode !== 'walk') return;
    this.closeWays(); this.hideCtx();
    const L = cards().slice().reverse(), d = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    const rows = L.slice(0, 40).map(c => `<div class="ctl-card"><span class="ico">${c.ico}</span><span><b>${esc(c.n)}</b><small>${esc(c.kind)}${c.st ? ' · ' + esc(c.st) : ''} · ${d(c.t)}</small></span></div>`).join('');
    const html = `<button class="x" data-k="cclose" aria-label="Закрыть">✕</button><h3>📮 Открытки · ${L.length}</h3><div class="sub">Места, до которых ты дошёл сам: кафе, аптеки, почта, памятники</div>${rows}`;
    this.ui.sheet.innerHTML = html; this.ui.sheet.dataset.h = html; this.ui.sheet.hidden = false; document.body.classList.add('ctl-sheet');
  }
  closeSheet() { // Telegram Back: the stop / ways / cards sheet, as its ✕ would (never the ride's sheet: that is the ride itself)
    if (!this.ui) return false;
    if (this.ui.sheet.hidden && !this.ui.ctx.hidden) { this.hideCtx(); return true; }
    if (this.ui.sheet.hidden || this.mode === 'ride' || this.mode === 'board') return false;
    const x = this.ui.sheet.querySelector('button.x'); if (x) { x.click(); return true; }
    return false;
  }
  closeWays() { if (!this.ways) return; this.ways = null; this.ui.sheet.hidden = true; document.body.classList.remove('ctl-sheet'); }
  leaveStop() {
    if (this.mode !== 'wait') return;
    if (this.wantBoard?.S === this.stop?.p) this.wantBoard = null;
    this.mode = 'walk'; this.stop = null; this.ui.sheet.hidden = true; document.body.classList.remove('ctl-sheet');
    for (const c of this.o.life.cars) if (c.pinFor && !c.rider) { c.pin = false; c.pinFor = null; }
  }

  // ------------------------------------------------------------ home: on foot, or by a line that passes near home
  goHome() {
    const h = this.home; if (!this.av || !h) return;
    if (this.mode === 'board' || this.mode === 'alight') return this.o.toast('Дождись окончания посадки или высадки');
    if (this.mode === 'drive') {
      this.stopAuto();
      this.nav = { x: h.x + h.nx * 2.2, y: h.y + h.ny * 2.2, label: 'Домой', then: { home: true } };
      return this.startAuto(this.nav, true);
    }
    if (this.mode === 'walk' && Math.hypot(h.x - this.av.x, h.y - this.av.y) < 40) { this.end('Ты дома 🏠'); if (this.o.enterHome) setTimeout(() => this.o.enterHome(), 300); return; } // at the door already
    if (this.mode === 'ride') { this.exitReq = true; this.homePlan = null; this.afterAlight = { dest: { x: h.x + h.nx * 2.2, y: h.y + h.ny * 2.2 }, then: { home: true } }; this.o.toast('🔔 Выхожу на следующей — потом домой', 3000); this.renderRide(true); return; }
    this.offerWays(h.x + h.nx * 2.2, h.y + h.ny * 2.2, { home: true }, 'Домой');
  }
  // a meeting place and the like: { x, y, label, id }. Starts the walk if you are at home.
  travelTo(p) {
    if (!this.on) return false;
    if (!this.active) { if (!this.canStart()) return false; this.start(); }
    this.nav = { x: p.x, y: p.y, label: p.label || 'Точка на карте', id: p.id }; p = this.nav;
    if (this.mode === 'drive') { this.startAuto(this.nav, true); return true; }
    if (this.mode === 'ride' || this.mode === 'board' || this.mode === 'alight') { this.o.toast('Выйди на остановке, дальше подскажу дорогу'); return true; }
    this.offerWays(p.x, p.y, { place: p.label }, p.label);
    return true;
  }
  // ------------------------------------------------------------ "Как добраться": on foot, by a line (with the stops), by my car
  lineWays(hx, hy, R = 650) { // the lines from a stop near me to a stop near there: [{ S, L, st, min, walk1, walk2, ride }]
    const a = this.av, best = new Map();
    for (const p of this.T.stopsIn({ x0: a.x - R, y0: a.y - R, x1: a.x + R, y1: a.y + R })) {
      const S = this.T.stopInfo(p), dS = Math.hypot(S.x - a.x, S.y - a.y);
      if (dS > R) continue;
      for (const o of S.lines) {
        let bs = null;
        for (const st of o.L.stops) { if (st.s <= o.s + 150) continue; const d = Math.hypot(st.x - hx, st.y - hy); if (d < 750 && (!bs || d < bs.d)) bs = { ...st, d }; }
        if (!bs) continue;
        const walk1 = dS * 1.3 / WALK / 60, walk2 = bs.d * 1.3 / WALK / 60, ride = (bs.s - o.s) / 7.5 / 60, min = walk1 + 3 + ride + walk2; // ~3 min waiting
        const k = o.L.t + o.L.ref, b = best.get(k);
        if (!b || min < b.min) best.set(k, { S, L: o.L, st: bs, min, walk1, walk2, ride });
      }
    }
    return [...best.values()].sort((x, y) => x.min - y.min);
  }
  offerWays(hx, hy, then, label, again) {
    const a = this.av; if (!a) return;
    if (this.mode === 'wait') this.leaveStop();
    const D = Math.hypot(hx - a.x, hy - a.y);
    if (D < 300) { this.homePlan = null; this.walkTo(hx, hy, then); return; } // near: just go
    if (!again) { // stops are read from loaded tiles: fetch those around both ends first (a failed tile is skipped)
      this.cancelRouting();
      this.path = this.dest = this.homePlan = this.pendingAuto = null;
      const ws = [tilesReady(a.x, a.y, 700), tilesReady(hx, hy, 500)].filter(Boolean);
      if (ws.length) { const tk = this.owTok; this.status('Ищу маршрут…'); Promise.all(ws).catch(() => {}).then(() => { if (this.active && tk === this.owTok) this.offerWays(hx, hy, then, label, true); }); return; }
    }
    this.pendingAuto = null;
    const W = [], fm = m => m < 1 ? '1 мин' : m < 60 ? Math.round(m) + ' мин' : Math.floor(m / 60) + ' ч ' + Math.round(m % 60) + ' мин', km = d => d < 1000 ? Math.round(d / 10) * 10 + ' м' : (d / 1000).toFixed(1) + ' км';
    if (D < 5000) W.push({ k: 'walk', ico: '🚶', t: 'Пешком', sub: km(D * 1.3) + ' по тротуарам', min: D * 1.3 / WALK / 60 });
    const seen = new Set();
    for (const w of this.lineWays(hx, hy)) {
      if (seen.size >= 3) break; if (seen.has(w.L.ref + w.L.t)) continue; seen.add(w.L.ref + w.L.t);
      const kind = w.L.t === 'trolley' ? 'Троллейбус' : w.L.t === 'mini' ? 'Маршрутка' : 'Автобус', ico = w.L.t === 'trolley' ? '🚎' : w.L.t === 'mini' ? '🚐' : '🚌';
      W.push({ k: 'line', ico, t: `${kind} №${w.L.ref}`, sub: `от ост. ${w.S.name} до ост. ${w.st.name}`, min: w.min, w });
    }
    const car = this.myCar();
    if (car && D < 9000) { const dc = Math.hypot(car.x - a.x, car.y - a.y); if (dc < 1500) W.push({ k: 'car', ico: '🚗', t: 'На своей машине', sub: (dc < 10 ? 'машина рядом' : 'машина в ' + km(dc)) + ' · автопилот', min: dc * 1.3 / WALK / 60 + D * 1.35 / 9 / 60 + 0.7 }); }
    if (!W.length) W.push({ k: 'walk', ico: '🚶', t: 'Пешком', sub: km(D * 1.3) + ' — далеко, но дойдёшь', min: D * 1.3 / WALK / 60 }); // never a dead end
    if (then && then.home) W.push({ k: 'home', ico: '🏠', t: 'Сразу домой', sub: 'прогулка закончится — персонаж доберётся сам', min: 0, nb: true });
    let bi = 0; W.forEach((w, i) => { if (!w.nb && w.min < W[bi].min) bi = i; });
    this.ways = { hx, hy, then, label, W };
    const rows = W.map((w, i) => `<div class="ctl-row ctl-opt${i === bi && W.length > 1 ? ' best' : ''}" data-opt="${i}"><span class="ico">${w.ico}</span><span class="to"><b>${esc(w.t)}</b><small>${esc(w.sub)}</small></span><span class="eta">${w.nb ? '' : fm(w.min)}${i === bi && W.length > 1 ? '<span class="tag">быстрее</span>' : ''}</span></div>`).join('');
    const html = `<button class="x" data-k="close" aria-label="Закрыть">✕</button><h3>🧭 Как добраться</h3><div class="sub">${esc(label || 'Туда')} · ${km(D)} по прямой</div>${rows}${W.some(w => w.k === 'line') ? '<div class="ctl-hint">Персонаж сам дойдёт до остановки, сядет в нужный транспорт и выйдет у цели.</div>' : ''}`;
    this.hideCtx(); this.stop = null; this.ui.sheet.innerHTML = html; this.ui.sheet.dataset.h = html; this.ui.sheet.hidden = false; document.body.classList.add('ctl-sheet');
    this.status('Выбери, как добраться');
  }
  takeWay(i) {
    const P = this.ways, w = P && P.W[i]; if (!w) return;
    this.ways = null; this.ui.sheet.hidden = true; document.body.classList.remove('ctl-sheet');
    const { hx, hy, then, label } = P;
    if (w.k === 'walk') { this.homePlan = null; this.walkTo(hx, hy, then); return; }
    if (w.k === 'home') { this.end('🏠 Персонаж пошёл домой сам'); return; }
    if (w.k === 'car') { this.nav = { x: hx, y: hy, label: label || 'Туда', then, id: this.nav && this.nav.id }; if (this.mode === 'drive') { this.startAuto(this.nav, true); return; } this.pendingAuto = this.nav; this.o.toast('🚗 Идём к машине, дальше — автопилот', 3000); this.carBtn(); return; }
    const L = w.w;
    this.homePlan = { ref: L.L.ref, t: L.L.t, L: L.L, exit: L.st, dest: { x: hx, y: hy }, then, S: L.S };
    this.o.toast(`${w.ico} ${w.t}: иду на ост. ${L.S.name}, выйду на ${L.st.name}`, 4500);
    this.goStop(L.S);
  }
  nearestStop() {
    const a = this.av; if (!a || this.mode !== 'walk' && this.mode !== 'wait') return;
    let best = null, bd = 700;
    for (const p of this.T.stopsIn({ x0: a.x - 700, y0: a.y - 700, x1: a.x + 700, y1: a.y + 700 })) { const S = this.T.stopInfo(p), d = Math.hypot(S.x - a.x, S.y - a.y); if (d < bd) { bd = d; best = S; } }
    if (!best) { this.o.toast('Рядом нет остановок'); return; }
    this.homePlan = null; this.o.toast('🚏 Иду на ост. ' + best.name + ' — там выберешь, на чём ехать', 3000); this.goStop(best);
  }
  goTo(hx, hy, then) {
    const a = this.av; if (!a) return;
    const D = Math.hypot(hx - a.x, hy - a.y), what = then.home ? 'Домой' : 'Туда';
    if (D < 700) { this.homePlan = null; this.walkTo(hx, hy, then); return; }
    // a stop near me served by a line that passes a stop near home further along
    let best = null;
    for (const p of this.T.stopsIn({ x0: a.x - 450, y0: a.y - 450, x1: a.x + 450, y1: a.y + 450 })) {
      const S = this.T.stopInfo(p), dS = Math.hypot(S.x - a.x, S.y - a.y);
      for (const o of S.lines) {
        let bs = null;
        for (const st of o.L.stops) { if (st.s <= o.s + 150) continue; const d = Math.hypot(st.x - hx, st.y - hy); if (d < 700 && (!bs || d < bs.d)) bs = { ...st, d }; }
        if (!bs) continue;
        const cost = dS + bs.d + (bs.s - o.s) / 6;
        if (!best || cost < best.cost) best = { S, L: o.L, st: bs, cost };
      }
    }
    if (best) {
      this.homePlan = { S: best.S, ref: best.L.ref, t: best.L.t, L: best.L, exit: best.st, dest: { x: hx, y: hy }, then };
      this.o.toast(what + ': ' + (best.L.t === 'trolley' ? 'троллейбус' : best.L.t === 'mini' ? 'маршрутка' : 'автобус') + ' №' + best.L.ref + ' до ост. ' + best.st.name, 4500);
      this.goStop(best.S);
    } else if (D < 1700) { this.homePlan = null; this.walkTo(hx, hy, then); }
    else {
      this.homePlan = null;
      const car = this.myCar();
      this.o.toast((then.home ? 'До дома' : 'Туда') + ' далеко, а подходящей линии рядом нет — подойди к другой остановке' + (car ? ' или возьми машину 🚗' : ''), 4500);
      if (!then.home) { this.nav = this.nav || { x: hx, y: hy, label: then.place }; }
    }
  }

  // ------------------------------------------------------------ per frame
  camera(dt) {
    if (!this.on) return;
    if (this.zoomTo) { const c = this.o.cam; c.z += (this.zoomTo - c.z) * Math.min(1, dt * 3); if (Math.abs(c.z - this.zoomTo) < 0.05) this.zoomTo = 0; }
    if (!this.active || !this.follow) return;
    const C = this.car;
    const tgt = this.mode === 'ride' && this.veh ? { x: this.veh.x, y: this.veh.y - 3 } : this.mode === 'drive' && C ? { x: C.x + C.dx * C.v * 0.9, y: C.y + C.dy * C.v * 0.9 - 2 } : this.av ? { x: this.av.x, y: this.av.y - 1.5 } : null;
    if (!tgt) return;
    const cam = this.o.cam, k = 1 - Math.exp(-dt * (this.mode === 'ride' || this.mode === 'drive' ? 6 : 4));
    if (!this.ui.sheet.hidden) { if (this.sheetH == null || this.sheetHtml !== this.ui.sheet.dataset.h) { this.sheetHtml = this.ui.sheet.dataset.h; this.sheetH = this.ui.sheet.offsetHeight; } tgt.y += Math.min(innerHeight * 0.46, this.sheetH) / 2 / cam.z; } // keep the figure above the sheet
    cam.x += (tgt.x - cam.x) * k; cam.y += (tgt.y - cam.y) * k;
  }
  update(dt, time, v, z) {
    if (!this.on) return;
    this.time = time;
    if ((this.uiT -= dt) <= 0) { this.uiT = 1; this.ui.go.hidden = this.active || !this.canStart() || !!this.o.hidden(); this.ui.home.hidden = this.active || !this.player() || !!this.o.hidden(); if (this.o.syncBack) this.o.syncBack(); } // Telegram's Back follows the walk's sheet too
    this.T.step(this.o.life, dt);
    if (this.dbg && !this.autoT && this.T.ready && (this.waitT = (this.waitT || 0) + dt) > 1.5 && !tilesIn(this.o.cam.x - 30, this.o.cam.y - 30, this.o.cam.x + 30, this.o.cam.y + 30).some(([i, j]) => !getTile(i, j))) { this.autoT = 1; this.start(); } // ?ctl=1: start walking at the camera (tests)
    this.presence(dt);
    this.solid();
    if (!this.active) return;
    const a = this.av;
    a.alpha = Math.min(1, a.alpha + dt * 2);
    const nv = this.nav; // waiting at my meeting is not idling; at a stop the time runs at half speed
    if (nv && nv.id && Math.hypot(nv.x - a.x, nv.y - a.y) < 120) this.idleT = Math.min(this.idleT, 300); else this.idleT += this.mode === 'wait' ? dt / 2 : dt;
    if (this.idleT > 600) return this.end('Персонаж ушёл домой — долго стоял без дела');
    { const k = z >= 2 ? Math.round(v.x0 / 4) + ',' + Math.round(v.y0 / 4) + ',' + Math.round(v.x1 / 4) + ',' + Math.round(v.y1 / 4) : '';
      if (k !== this.stopsKey || (this.stopsT = (this.stopsT || 0) - dt) <= 0) { this.stopsKey = k; this.stopsT = 0.5; this.stopsVis = k ? this.T.stopsIn({ x0: v.x0 - 10, y0: v.y0 - 10, x1: v.x1 + 10, y1: v.y1 + 30 }).map(p => this.T.stopInfo(p)).filter((S, i, A) => !A.some((Q, j) => j < i && Q.name === S.name && Q.side === S.side && Math.hypot(Q.px - S.px, Q.py - S.py) < 40)) : []; } } // twin poles of one stop: one sign
    a.moving = false;
    if (this.mode === 'walk' || this.mode === 'wait') {
      if (this.joy && Math.hypot(this.joy.x, this.joy.y) > 0.15) this.stick(dt);
      else if (this.path) this.walkPath(dt);
    } else if (this.mode === 'board') this.boarding(dt);
    else if (this.mode === 'ride') this.riding(dt);
    else if (this.mode === 'alight') this.alighting(dt);
    else if (this.mode === 'drive') this.driving(dt);
    if ((this.carT = (this.carT || 0) - dt) <= 0) { this.carT = 0.4; this.carUi(); this.navUi(); }
    { const T = this.trail || (this.trail = []), L = T[T.length - 1], t = Date.now(); // my trail for the others (send)
      if (!L || Math.hypot(a.x - L[0], a.y - L[1]) > 0.8 || (t - L[2] > 1500 && Math.hypot(a.x - L[0], a.y - L[1]) > 0.05)) { T.push([Math.round(a.x * 10) / 10, Math.round(a.y * 10) / 10, t]); if (T.length > 40) T.shift(); } }
    if (a.moving) { this.idleT = 0; a.step = Math.floor(time * 6.5) % 4; } else a.step = 0;
    if ((this.cardT = (this.cardT || 0) - dt) <= 0) { // открытки: the places walked up to
      this.cardT = 1; const on = this.mode === 'walk' || this.mode === 'wait', n = cards().length;
      this.ui.cards.hidden = !on || !n; if (this.ui.cards.dataset.n !== String(n)) { this.ui.cards.textContent = '📮 ' + n; this.ui.cards.dataset.n = n; }
      const c = on && scanCards(a.x, a.y);
      if (c) { const k = addCard(c); if (this.player() && this.o.inTg()) this.o.api('/api/me/outing', {}).then(r => { if (r.ok && r.d.counted) setTimeout(() => this.o.toast('🎈 Прогулка подняла настроение', 2500), 4800); }); this.o.toast(`📮 Новая открытка: ${c.ico} ${c.n}${c.st ? ' · ' + c.st : ''}${k === 1 ? ' — подходи к кафе, аптекам и памятникам, собирай город' : ' · всего ' + k}`, 4500); this.o.buzz('ok'); this.ui.cards.classList.remove('new'); void this.ui.cards.offsetWidth; this.ui.cards.classList.add('new'); this.cardT = 0; }
    }
    if (this.mode === 'wait' && (this.sheetT = (this.sheetT || 0) - dt) <= 0) { this.sheetT = 0.5; this.T.spawnFor(this.stop, this.o.life, this.quick, this.homePlan && this.homePlan.ref); this.renderSheet(); }
  }
  stick(dt) {
    const a = this.av, j = this.joy, sp = WALK * RUN_K * Math.min(1, Math.hypot(j.x, j.y)), L = Math.hypot(j.x, j.y);
    const dx = j.x / L * sp * dt, dy = j.y / L * sp * dt;
    const ok = (x, y) => !onStreet(x, y) && !inBuilding(x, y);
    if (ok(a.x + dx, a.y + dy)) { a.x += dx; a.y += dy; } else if (ok(a.x + dx, a.y)) a.x += dx; else if (ok(a.x, a.y + dy)) a.y += dy; else { a.dir = dirOf(j.x, j.y); return; }
    a.dir = dirOf(j.x, j.y); a.moving = true;
    if (this.mode === 'wait') this.leaveStop();
  }
  walkPath(dt) {
    const a = this.av, P = this.path;
    let left = this.fast * WALK * dt * (Math.hypot((this.dest && this.dest.x) - a.x, (this.dest && this.dest.y) - a.y) > 250 ? RUN_K : 1);
    while (left > 0 && this.pi < P.length) {
      const t = P[this.pi];
      if (t.cross && !t.ok) { // at the kerb: look both ways; at a signal wait for the green man
        t.wait = (t.wait || 0) + dt;
        const green = !t.ctrl || pedLight(t.ctrl, t.ang) === 'g';
        if (t.wait > 1.2 && green) t.ok = true;
        else { this.status(t.ctrl && !green ? 'Жду зелёный' : 'Смотрю по сторонам'); a.dir = dirOf(t.x - a.x || 0.01, t.y - a.y); return; }
        this.status('Перехожу дорогу');
      }
      const dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy);
      if (d <= left) { a.x = t.x; a.y = t.y; left -= d; this.pi++; if (d > 0.05) a.dir = dirOf(dx, dy); }
      else { a.x += dx / d * left; a.y += dy / d * left; a.dir = dirOf(dx, dy); left = 0; }
      a.moving = true;
    }
    if (this.pi >= P.length) { // arrived
      const then = this.dest && this.dest.then; this.path = null; this.dest = null;
      if (then && then.stop) this.atStop(then.stop);
      else if (then && then.home) { this.end('Ты дома 🏠'); if (this.o.enterHome) setTimeout(() => this.o.enterHome(), 500); }
      else if (then && then.car) this.enterCar();
      else if (then && then.icom) { this.status('У подъезда'); this.o.intercom(then.icom); }
      else if (then && then.shop) { this.status('У АТБ'); this.o.enterShop(then.shop); }
      else if (then && then.place) { if (this.nav && !this.nav.id && Math.hypot(this.nav.x - a.x, this.nav.y - a.y) < 40) this.nav = null; this.status('На месте: ' + then.place); this.o.toast('📍 Ты на месте: ' + then.place, 3500); this.o.buzz('ok'); }
      else this.status('Нажми на карту — пойдёшь туда');
    } else if (!P[this.pi].cross || P[this.pi].ok) this.status(this.walkText());
  }

  // ------------------------------------------------------------ the stop sheet
  renderSheet(open = false) {
    const S = this.stop; if (!S) return;
    const arr = this.T.arrivals(S, this.o.life);
    this.arr = arr;
    for (const c of this.o.life.cars) if (c.pinFor === S && !c.rider && this.T.t - (c.pinT || 0) > 8 && !arr.some(o => o.c === c)) { c.pin = false; c.pinFor = null; } // gone past: the next one may come
    const rows = [], seen = new Set();
    for (const o of arr.slice(0, 6)) {
      const k = o.lab.t + o.lab.ref; seen.add(k);
      const pref = this.homePlan && this.homePlan.t === o.lab.t && this.homePlan.ref === o.lab.ref ? ' ★' : '';
      rows.push(`<div class="ctl-row"><span class="ctl-num ${o.lab.t}">${o.lab.icon} ${esc(o.lab.ref || '—')}${pref}</span><span class="to">${esc(o.lab.kind)}${o.lab.to ? ' → ' + esc(o.lab.to) : ''}</span>${o.here ? `<button data-board="${esc(o.lab.t + '|' + o.lab.ref)}">Сесть</button>` : `<span class="eta">${minTxt(o.eta)}</span>`}</div>`);
    }
    { const cl = S.cool || {}, rest = S.lines.filter(o => !seen.has(o.L.t + o.L.ref)).sort((a, b) => (cl[a.L.t + a.L.ref] || 0) - (cl[b.L.t + b.L.ref] || 0)); // not on the way yet: they come in turn, two at a time
      rest.forEach((o, i) => { const k = o.L.t + o.L.ref; if (seen.has(k)) return; seen.add(k); const eta = Math.max(0, (cl[k] || 0) - this.T.t) + 70 + Math.floor(i / 2) * 80, pref = this.homePlan && this.homePlan.t === o.L.t && this.homePlan.ref === o.L.ref ? ' ★' : '';
        rows.push(`<div class="ctl-row"><span class="ctl-num ${o.L.t}">${o.L.t === 'trolley' ? '🚎' : o.L.t === 'mini' ? '🚐' : '🚌'} ${esc(o.L.ref)}${pref}</span><span class="to">${o.L.t === 'trolley' ? 'троллейбус' : o.L.t === 'mini' ? 'маршрутка' : 'автобус'} → ${esc(o.L.to)}</span><span class="eta">${minTxt(eta)}</span></div>`); }); }
    if (!rows.length) rows.push('<div class="ctl-row"><span class="to" style="color:var(--ink2)">Пока ничего не видно — подожди немного</span></div>');
    const lines = S.lines.map(o => o.L.ref).filter((v, i, l) => l.indexOf(v) === i);
    const hp = this.homePlan, hint = hp ? `Ждём ${hp.t === 'trolley' ? 'троллейбус' : hp.t === 'mini' ? 'маршрутку' : 'автобус'} №${esc(hp.ref)} (★). Посадка автоматическая — нажимать «Сесть» не нужно. Выход — ост. ${esc(hp.exit.name)}.` : 'Когда транспорт остановится и откроет двери, появится кнопка «Сесть». Едет туда, куда указано после стрелки.';
    const html = `<button class="x" data-k="close" aria-label="Уйти с остановки">✕</button><h3>🚏 ${esc(S.name)}</h3><div class="sub">${lines.length ? 'Здесь останавливаются: ' + esc(lines.join(', ')) : 'Маршрутки по улице'}</div><div class="ctl-hint">${hint}</div>${rows.join('')}`;
    if (this.ui.sheet.dataset.h !== html) { this.ui.sheet.innerHTML = html; this.ui.sheet.dataset.h = html; }
    if (open) { this.ui.sheet.hidden = false; document.body.classList.add('ctl-sheet'); }
    if (this.wantBoard && this.wantBoard.S === S.p) { const W = this.wantBoard, o = arr.find(o => o.here && o.lab.ref === W.ref && o.lab.t === W.t); if (o) { this.wantBoard = null; return this.board(o.c); } } // the one I tapped on the street
    // going home by a chosen line: get on it by yourself
    if (this.homePlan?.S && this.homePlan.S.p === S.p) { const o = arr.find(o => o.here && o.lab.ref === this.homePlan.ref && o.lab.t === this.homePlan.t); if (o) this.board(o.c); }
  }
  sheetClick(e) {
    const op = e.target.closest('[data-opt]'); if (op) { this.o.buzz('sel'); this.takeWay(+op.dataset.opt); return; }
    const t = e.target.closest('button'); if (!t) return;
    this.o.buzz('sel');
    if (t.dataset.k === 'cclose') { this.ui.sheet.hidden = true; document.body.classList.remove('ctl-sheet'); return; }
    if (t.dataset.k === 'close') { if (this.mode === 'wait') this.homePlan = null; if (this.ways) { if (this.nav && !this.nav.id) this.nav = null; this.closeWays(); } this.pendingAuto = null; this.leaveStop(); this.status('Нажми на карту — пойдёшь туда'); return; }
    if (t.dataset.board != null) { const o = this.arr && this.arr.find(o => o.here && o.lab.t + '|' + o.lab.ref === t.dataset.board); if (o && o.c.dwell > 0) this.board(o.c); else this.o.toast('Уже уехал'); return; }
    if (t.dataset.k === 'exit') { this.exitReq = !this.exitReq; this.o.buzz(this.exitReq ? 'medium' : 'sel'); this.renderRide(true); return; }
    if (t.dataset.k === 'out') { this.alight(); return; }
    if (t.dataset.k === 'fare') { this.fare(); return; }
  }

  // ------------------------------------------------------------ boarding, riding, getting off
  board(c) {
    if (this.mode !== 'wait' || !c) return;
    this.cancelRouting(); this.atServed = null;
    const lab = this.T.label(c);
    if (this.homePlan && (!lab || lab.t !== this.homePlan.t || lab.ref !== this.homePlan.ref)) this.homePlan = null;
    this.afterAlight = null; this.termT = 0; this.exitReq = false;
    const a = this.av, sd = ((a.x - c.x) * -c.dy + (a.y - c.y) * c.dx) > 0 ? 1 : -1, door = c.type === 'trolley' ? 2.6 : 1.8;
    c.dwell = Math.max(c.dwell, 4); c.pin = true; c.rider = true; c.pinFor = null;
    this.veh = c; this.mode = 'board'; this.boardT = 0; this.from = { x: a.x, y: a.y }; this.door = { x: c.x + c.dx * door - c.dy * sd * 1.3, y: c.y + c.dy * door + c.dx * sd * 1.3 };
    this.served0 = c.served; this.exitReq = false; this.paid = false; this.rideStops = 0;
    this.ui.sheet.hidden = true; document.body.classList.remove('ctl-sheet');
    this.status('Захожу в ' + (lab ? lab.kind.replace(/а$/, 'у') : 'салон'));
    for (const o of this.o.life.cars) if (o !== c && o.pinFor) { o.pin = false; o.pinFor = null; }
  }
  boarding(dt) {
    const a = this.av, c = this.veh; this.boardT += dt;
    const k = Math.min(1, this.boardT / 1.3);
    a.x = this.from.x + (this.door.x - this.from.x) * k; a.y = this.from.y + (this.door.y - this.from.y) * k; a.moving = true; a.dir = dirOf(this.door.x - this.from.x, this.door.y - this.from.y); a.alpha = 1 - Math.max(0, k - 0.6) / 0.4;
    if (c.dwell > 0) c.dwell = Math.max(c.dwell, 1.2);
    if (k >= 1) { this.mode = 'ride'; this.stop = null; this.rideT = 0; this.follow = true; this.ui.me.hidden = true; this.renderRide(true); this.o.buzz('ok'); }
  }
  riding(dt) {
    const c = this.veh, life = this.o.life;
    if (!life.cars.includes(c)) { // the vehicle left the road network we know: off at the last spot
      const s = this.freeSpot(c.x, c.y); this.av.x = s.x; this.av.y = s.y; this.av.alpha = 0; this.veh = null; this.mode = 'walk';
      c.rider = c.pin = false; this.homePlan = this.afterAlight = this.atServed = null; this.exitReq = false;
      this.ui.sheet.hidden = true; document.body.classList.remove('ctl-sheet'); this.status('Поездка прервалась — выбери путь на карте'); this.o.toast('Транспорт ушёл с маршрута — поездка прервалась'); return;
    }
    this.av.x = c.x; this.av.y = c.y; this.rideT += dt; this.idleT = 0;
    const tl = c.tl; // the end of the line (or off it): everybody out at the next stop, or right here if none comes
    const Ln = tl && tl.L, endD = Ln ? Math.hypot(c.x - Ln.X[Ln.n - 1], c.y - Ln.Y[Ln.n - 1]) : 1e9;
    if (Ln && this.rideT > 8 && ((tl.i >= Ln.n - 3 && endD < 80) || (tl.lost && tl.lostT > 90))) { // really at the end of the line, or off it for good (a red light off the polyline is not)
      if (!this.termT) { this.termT = this.time; this.exitReq = true; this.o.toast(tl.lost && endD >= 80 ? 'Транспорт сбился с маршрута — выходим на ближайшей остановке' : 'Конечная — выходим на ближайшей остановке', 3500); this.renderRide(true); }
      else if (this.time - this.termT > 25 && this.rideT > 3) { this.termT = 0; this.o.toast('Конечная — все выходят'); return this.alight(); }
    } else this.termT = 0;
    if (c.dwell > 0 && c.served && c.served !== this.served0) { // a new stop: the doors open
      if (c.served !== this.atServed) { this.atServed = c.served; this.rideStops++; this.renderRide(true); }
      const plan = this.homePlan;
      if (this.exitReq || (plan && Math.hypot(c.x - plan.exit.x, c.y - plan.exit.y) < 40)) { if (this.rideT > 3) return this.alight(); } // the planned stop itself, not the next platform 100 m off
      if (this.exitReq) c.dwell = Math.max(c.dwell, 1.5);
    } else if (this.atServed && !(c.dwell > 0)) { this.atServed = null; this.served0 = c.served; this.renderRide(true); }
    if ((this.rideUi = (this.rideUi || 0) - dt) <= 0) { this.rideUi = 0.6; this.renderRide(); }
  }
  renderRide(force = false) {
    const c = this.veh; if (!c) return;
    const lab = this.T.label(c) || { kind: 'автобус', ref: '', icon: '🚌', t: 'bus', to: '' };
    if (force || !this.nextT || this.time - this.nextT > 1) { { const here = c.served && c.dwell > 0 ? this.T.stopName(c.x, c.y, c.tl && c.tl.L) : null; this.next = this.T.nextStops(c, 3, 4000).find(o => !(o.dist < 60 && (o.name === here || o.dist < 25))) || null; } /* not the twin pole of this very stop */ this.nextT = this.time; }
    const atStop = c.dwell > 0 && c.served && c.served !== this.served0;
    const nx = this.next;
    const now = atStop ? `Остановка: <b>${esc(this.T.stopName(c.x, c.y, c.tl && c.tl.L))}</b> · двери открыты` : nx ? `Следующая: <b>${esc(nx.name)}</b> · ${nx.dist < 1000 ? Math.round(nx.dist / 10) * 10 + ' м' : (nx.dist / 1000).toFixed(1) + ' км'}` : 'Следующая остановка пока неизвестна';
    const html = `<h3><span class="ctl-num ${lab.t}">${lab.icon} ${esc(lab.ref || '—')}</span> ${esc(lab.kind)}${lab.to ? ' → ' + esc(lab.to) : ''}</h3><div class="sub">${now}${this.homePlan ? (this.homePlan.then && this.homePlan.then.home ? ' · выйду у дома: ' : ' · выйду: ') + esc(this.homePlan.exit.name) : ''}</div>
<div class="ctl-acts">${atStop ? '<button data-k="out">Выйти здесь</button>' : `<button data-k="exit" class="${this.exitReq ? 'on' : ''}">${this.exitReq ? '🔔 Выхожу на следующей' : 'Выйти на следующей'}</button>`}<button data-k="fare" class="sec">${this.paid ? '🎫 Билет пробит' : '🎫 Пробить билет'}</button></div>`;
    if (this.ui.sheet.dataset.h !== html) { this.ui.sheet.innerHTML = html; this.ui.sheet.dataset.h = html; }
    this.ui.sheet.hidden = false; document.body.classList.add('ctl-sheet');
    this.status(`${lab.icon} ${lab.kind} №${lab.ref || '—'} · ${this.rideStops} ост.`);
  }
  fare() {
    if (this.paid) { this.o.toast('Билет уже пробит'); return; }
    this.paid = true; this.o.buzz('ok');
    const t = document.createElement('div'); t.id = 'ctl-ticket'; t.innerHTML = '<b>🎫📟</b>Билет пробит ✓ <small>игра, без списания</small>'; document.body.appendChild(t);
    setTimeout(() => t.remove(), 1900); this.renderRide(true);
  }
  alight() {
    const c = this.veh; if (!c) return;
    const p = { x: c.x - c.dy * 1.5, y: c.y + c.dx * 1.5 }; // the doors are on the kerb side (the right of the way it goes)
    const r = c.r, q = project(r.pts, c.x, c.y), o = pointAt(r.pts, q.d), off = r.w / 2 + 1.7;
    let kx = o.x - c.dy * off, ky = o.y + c.dx * off;
    if (onStreet(kx, ky) || inBuilding(kx, ky)) { const s = this.freeSpot(kx, ky); kx = s.x; ky = s.y; }
    this.mode = 'alight'; this.alT = 0; this.from = p; this.to = { x: kx, y: ky };
    this.av.x = p.x; this.av.y = p.y; this.av.alpha = 0.2;
    c.dwell = Math.max(c.dwell || 0, 2);
    const lb = this.T.label(c), plan = this.homePlan && lb && lb.t === this.homePlan.t && lb.ref === this.homePlan.ref ? this.homePlan : null; this.homePlan = null;
    this.ui.sheet.hidden = true; document.body.classList.remove('ctl-sheet');
    this.veh = null; c.rider = false; c.pin = false; this.exitReq = false;
    this.afterAlight = plan || this.afterAlight || null; // the plan, or "home" asked on the way
    this.status('Выхожу'); this.o.buzz('light');
  }
  alighting(dt) {
    const a = this.av; this.alT += dt;
    const k = Math.min(1, this.alT / 1.1);
    a.x = this.from.x + (this.to.x - this.from.x) * k; a.y = this.from.y + (this.to.y - this.from.y) * k; a.moving = true; a.dir = dirOf(this.to.x - this.from.x, this.to.y - this.from.y); a.alpha = Math.min(1, 0.2 + k);
    if (k >= 1) { this.mode = 'walk'; this.status('Нажми на карту — пойдёшь туда'); this.G = null; this.ensureGraph(a.x, a.y, 320); if (this.afterAlight) { const P = this.afterAlight, seq = this.seq; this.afterAlight = null; setTimeout(() => { if (seq !== this.seq || !this.active || this.mode !== 'walk' || this.path) return; if (Math.hypot(P.dest.x - a.x, P.dest.y - a.y) > 700) this.offerWays(P.dest.x, P.dest.y, P.then, P.then && P.then.place || (P.then && P.then.home ? 'Домой' : 'Туда')); else this.walkTo(P.dest.x, P.dest.y, P.then); }, 300); } }
  }

  // ------------------------------------------------------------ your own car
  myCar() { // { n, model, col, x, y, dx, dy } of my car, or null
    const me = this.myName(); if (!me) return null;
    const c = this.cars.get(me); if (c) return c;
    const m = this.o.me(), r = m && m.car; if (!r) return null;
    const rec = { n: this.player().name, model: r.model, col: r.col, x: r.x, y: r.y, dx: r.dx, dy: r.dy, drive: false };
    this.cars.set(me, rec); return rec;
  }
  carUi() { // the car button of the bar: "К машине" / "В машину" / "Припарковаться"
    const b = this.ui.bar.querySelector('[data-k=car]'), c = this.myCar();
    let t = '';
    if (this.mode === 'drive') t = '🅿️ Парковка';
    else if (c && (this.mode === 'walk' || this.mode === 'wait')) { const d = Math.hypot(c.x - this.av.x, c.y - this.av.y); t = d < 7 ? '🚗 В машину' : d < 1500 ? '🚗 К машине' : ''; }
    b.hidden = !t; if (t && b.textContent !== t) b.textContent = t;
    const ab = this.ui.bar.querySelector('[data-k=auto]'), at = this.mode === 'drive' && (this.auto || this.nav) ? (this.auto ? '✋ Сам' : '🤖 Авто') : '';
    ab.hidden = !at; if (at && ab.textContent !== at) ab.textContent = at;
  }
  carBtn() {
    if (this.mode === 'drive') return this.park();
    const c = this.myCar(); if (!c || (this.mode !== 'walk' && this.mode !== 'wait')) return;
    if (this.mode === 'wait') this.leaveStop();
    if (Math.hypot(c.x - this.av.x, c.y - this.av.y) < 7) return this.enterCar();
    const s = this.freeSpot(c.x - c.dy * 2.2, c.y + c.dx * 2.2);
    this.homePlan = null; this.walkTo(s.x, s.y, { car: true });
  }
  enterCar() {
    const rec = this.myCar(); if (!rec || this.mode === 'drive') return;
    this.car = new Car(rec); this.car.rec = rec; rec.drive = true;
    this.mode = 'drive'; this.path = null; this.dest = null; this.av.alpha = 0;
    document.body.classList.add('ctl-drive');
    this.ui.joy.hidden = false;
    if (this.o.cam.z > 4.5 || this.o.cam.z < 2.6) this.zoomTo = 3.6;
    this.status('🚗 Заводим…'); this.send(false, true); this.o.buzz('ok');
    if (this.pendingAuto) { const n = this.pendingAuto; this.pendingAuto = null; this.startAuto(n, true); }
    else this.o.toast('🚗 Джойстик — руль и газ. Потяни назад — тормоз и задний ход', 4000);
  }
  driving(dt) {
    const C = this.car, a = this.av;
    const near = []; for (const o of this.o.life.cars) { const ex = o.x - C.x, ey = o.y - C.y; if (ex * ex + ey * ey < 400) near.push(o); }
    for (const o of this.cars.values()) if (o !== C.rec && o.obj) near.push(o.obj);
    for (const w of this.o.life.walkers) { const ex = w.x - C.x, ey = w.y - C.y; if (ex * ex + ey * ey < 225 && (w.a ?? 1) > 0.5) near.push(w); } // people crossing: the car stops for them
    const was = C.bump > 0;
    let J = this.joy;
    if (this.auto && this.auto.pts && !J) {
      const r = pilot(C, this.auto, near);
      if (r.done) {
        const A = this.auto; this.auto = null; this.o.buzz('ok');
        if (A.walk && this.nav) { const n = this.nav; this.o.toast('📍 Приехали — паркуюсь, дальше пешком', 3000); this.park(true); const seq = this.seq; setTimeout(() => { if (seq === this.seq && this.nav === n && this.active && this.mode === 'walk') this.walkTo(n.x, n.y, n.then && (n.then.home || n.then.place) ? n.then : { place: n.label }); }, 400); return; }
        this.o.toast('📍 Приехали: ' + A.label + ' — припаркуйся 🅿️', 4000); J = null;
      }
      else J = r;
    }
    C.step(dt, J, near); if (C.rescued) { C.rescued = false; this.o.toast('🚗 Выехали из тупика на дорогу'); }
    if (C.bump > 0 && !was) this.o.buzz('err');
    a.x = C.x; a.y = C.y; a.dir = dirOf(C.dx, C.dy); a.moving = false; a.alpha = 0;
    if (Math.abs(C.v) > 0.3) this.idleT = 0;
    const rec = C.rec; rec.x = C.x; rec.y = C.y; rec.dx = C.dx; rec.dy = C.dy;
    if ((this.driveUi = (this.driveUi || 0) - dt) <= 0) { this.driveUi = 0.3; const st = streetAt(C.x, C.y); this.status(`${this.auto ? (this.auto.pts ? '🤖 ' : '🤖 прокладываю… ') : '🚗 '}${C.kmh()} км/ч${st && st.name ? ' · ' + st.name : st ? '' : ' · двор'}`); }
  }
  async startAuto(n, walk = false) { // walk: once there, park and walk the last metres
    const C = this.car; if (!C || !n) return;
    const D = Math.hypot(n.x - C.x, n.y - C.y);
    if (D > 9000) { this.o.toast('Слишком далеко для автопилота — веди сам по стрелке'); return; }
    const A = this.auto = { label: n.label, pts: null, i: 0, walk }, seq = ++this.autoSeq || (this.autoSeq = 1);
    const m = 300 + D * 0.15, x0 = Math.min(C.x, n.x) - m, y0 = Math.min(C.y, n.y) - m, x1 = Math.max(C.x, n.x) + m, y1 = Math.max(C.y, n.y) + m;
    let G = null;
    try { G = await RoadGraph.build(x0, y0, x1, y1, async tiles => { const w = []; for (const [i, j] of tiles) if (!getTile(i, j)) { const p = requestTile(i, j); if (p && p.then) w.push(p.catch(() => {})); } if (w.length) await Promise.all(w); }); }
    catch (e) { console.warn('autopilot', e); }
    if (this.auto !== A || !this.car) return;
    if (!G) { this.auto = null; this.o.toast('Не получилось проложить путь — нет связи. Веди сам по стрелке'); return; }
    const s = G.nearest(C.x, C.y, 40), e = G.nearest(n.x, n.y, 120), ids = s >= 0 && e >= 0 ? G.path(s, e) : null;
    if (!ids || ids.length < 2) { this.auto = null; this.o.toast('Не нашёл дорогу туда — веди сам по стрелке'); return; }
    A.pts = G.route(ids); A.i = 0;
    let L = 0; for (let k = 1; k < A.pts.length; k++) L += Math.hypot(A.pts[k].x - A.pts[k - 1].x, A.pts[k].y - A.pts[k - 1].y);
    this.o.toast(`🤖 Автопилот: ${n.label} · ${L < 1000 ? Math.round(L / 10) * 10 + ' м' : (L / 1000).toFixed(1) + ' км'}. Тронь джойстик — поведёшь сам`, 4500);
  }
  stopAuto(msg) { if (!this.auto) return; this.auto = null; if (msg) this.o.toast(msg, 2500); }
  park(quiet = false, leaving = false) { // leaving: the 'off' report carries the car (one request)
    const C = this.car; if (!C) return;
    const st = streetAt(C.x, C.y);
    if (st && st.main) { // never in a lane of a through street: the nearest yard drive or side street
      const k = parkSpot(C.x, C.y, 40, true);
      if (k) { C.x = k.x; C.y = k.y; if (k.dx * C.dx + k.dy * C.dy < 0) { k.dx = -k.dx; k.dy = -k.dy; } C.dx = k.dx; C.dy = k.dy; C.h = Math.atan2(k.dy, k.dx); }
      else if (!quiet) { this.o.toast('🚫 Здесь нельзя парковаться — сверни во двор или на тихую улицу', 3500); this.o.buzz('err'); return; }
    }
    this.auto = null;
    C.v = 0; const rec = C.rec; rec.drive = false; rec.x = C.x; rec.y = C.y; rec.dx = C.dx; rec.dy = C.dy; rec.obj = null;
    const o = this.o; this.parked = leaving ? { x: Math.round(C.x * 10) / 10, y: Math.round(C.y * 10) / 10, dx: C.dx, dy: C.dy } : null;
    if (!leaving && o.inTg() && o.conf() && o.conf().tg) o.api('/api/me/pos', { x: Math.round(C.x * 10) / 10, y: Math.round(C.y * 10) / 10, mode: 'car', car: { dx: C.dx, dy: C.dy }, park: true });
    this.sentT = performance.now();
    const s = this.freeSpot(C.x - C.dy * 2.2, C.y + C.dx * 2.2);
    this.car = null; this.mode = 'walk'; this.av.x = s.x; this.av.y = s.y; this.av.alpha = 0; this.joy = null;
    document.body.classList.remove('ctl-drive'); this.G = null; this.ensureGraph(s.x, s.y, 320);
    if (!quiet) { this.o.buzz('ok'); this.status('Машина припаркована 🅿️'); }
  }
  navUi() { // the arrow to where you are heading (a meeting) while you walk or drive
    const n = this.nav, e = this.ui.nav;
    if (!n || !this.active || !this.av) { e.hidden = true; return; }
    const x = this.mode === 'ride' && this.veh ? this.veh.x : this.av.x, y = this.mode === 'ride' && this.veh ? this.veh.y : this.av.y;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < 25) { e.hidden = true; if (!n.here) { n.here = true; if (this.mode === 'drive') { this.o.toast('📍 Приехали: ' + n.label + ' — припаркуйся', 3500); this.o.buzz('ok'); } } return; }
    n.here = false;
    const ang = Math.atan2(n.y - y, n.x - x) * 180 / Math.PI + 90;
    const html = `<i style="transform:rotate(${Math.round(ang / 5) * 5}deg)">⬆</i>${esc(n.label)} · ${d < 1000 ? Math.round(d / 10) * 10 + ' м' : (d / 1000).toFixed(1) + ' км'}<b class="nx">✕</b>`;
    if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; }
    e.hidden = false;
  }
  // every player's car, parked or driven, stands in the city's way (kr/traffic.js) and is drawn (items)
  solid() {
    const L = [];
    for (const rec of this.cars.values()) {
      if (this.car && rec === this.car.rec) { L.push(this.car); continue; }
      if (rec.drive) { rec.obj = null; continue; } // somebody drives it: drawn at their reported spot
      if (!rec.obj || rec.obj.x !== rec.x || rec.obj.y !== rec.y) { const o = new Car(rec); o.still = true; rec.obj = o; }
      L.push(rec.obj);
    }
    this.o.life.solid = L;
  }

  // ------------------------------------------------------------ presence: where the players under control are
  async send(off = false, now = false) {
    const o = this.o; if (!o.inTg() || !(o.conf() && o.conf().tg) || !this.player()) return;
    const t = performance.now(); if (!now && t - this.sentT < 5000) return; this.sentT = t;
    if (off) { const a = this.av, m = this.meetOff ? 'meet' : this.mode === 'ride' || this.mode === 'board' ? 'ride' : this.mode === 'wait' ? 'wait' : 'walk', goal = m === 'meet' || this.ending ? null : this.goalOf() || this.hereGoal(true); this.meetOff = false; const pk = this.parked; this.parked = null; o.api('/api/me/pos', a ? { off: true, x: Math.round(a.x * 10) / 10, y: Math.round(a.y * 10) / 10, mode: m, parked: pk, goal } : { off: true, parked: pk }); return; }
    const a = this.av; if (!a) return;
    const tn = Date.now(), tr = (this.trail || []).filter(q => tn - q[2] < 7000).slice(-16).map(q => [q[0], q[1], tn - q[2]]);
    const goal = this.goalOf(), stay = !goal && this.mode !== 'drive' && this.hereGoal(true) ? 1 : 0; // stay: if this app is killed before it can say goodbye, the others still see me wait here
    const goal0 = goal; // where I am going: if I close the app the character goes on there and waits (the phone's settings)
    if (this.mode === 'drive' && this.car) { const C = this.car; o.api('/api/me/pos', { x: Math.round(C.x * 10) / 10, y: Math.round(C.y * 10) / 10, mode: 'car', car: { dx: Math.round(C.dx * 1000) / 1000, dy: Math.round(C.dy * 1000) / 1000 }, tr, goal }); return; }
    const lab = this.veh ? this.T.label(this.veh) : null;
    o.api('/api/me/pos', { x: Math.round(a.x * 10) / 10, y: Math.round(a.y * 10) / 10, mode: this.mode === 'ride' || this.mode === 'board' ? 'ride' : this.mode === 'wait' ? 'wait' : 'walk', veh: lab ? { line: lab.ref, t: lab.t, dir: lab.to } : null, tr, goal: goal0, stay });
  }
  hereGoal(keep) { // left the game with nowhere to go: the character stays on this spot and waits (off the carriageway)
    if (leaveMode() !== 'wait' || !this.av || this.mode === 'ride' || this.mode === 'board') return null;
    const s = this.freeSpot(this.av.x, this.av.y), g = { x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, l: '' };
    if (keep) try { localStorage.setItem('kr_here_v1', JSON.stringify({ x: g.x, y: g.y, t: Date.now() })); } catch (e) { /* private mode */ } // the next start picks up here before the presence poll
    return g;
  }
  goalOf() { // "Дойти и ждать": the place the character is on its way to, unless it is home or a stop
    if (leaveMode() !== 'wait' || !this.av) return null;
    const a = this.av, ok = (x, y, then) => !(then && (then.home || then.stop || then.car)) && Math.hypot(x - a.x, y - a.y) > 30;
    const plan = this.afterAlight || this.homePlan, d = this.dest;
    if (plan?.then?.home || d?.then?.home) return null;
    const n = plan?.dest ? { ...plan.dest, then: plan.then } : this.nav;
    if (n && ok(n.x, n.y, n.then)) return { x: Math.round(n.x * 10) / 10, y: Math.round(n.y * 10) / 10, l: (n.then && n.then.place) || n.label || '' };
    if (d && ok(d.x, d.y, d.then)) return { x: Math.round(d.x * 10) / 10, y: Math.round(d.y * 10) / 10, l: (d.then && d.then.place) || '' };
    return null;
  }
  presence(dt) {
    if (this.active) this.send();
    const conf = this.o.conf(); if (!conf || !conf.tg) return;
    if ((this.pollT -= dt) > 0 || this.pollBusy) return; this.pollT = 5; this.pollBusy = true; // one poll in flight; an older snapshot never rolls anything back
    fetch('/api/presence', { signal: AbortSignal.timeout(8000) }).then(r => r.ok ? r.json() : null).then(d => {
      if (!d || !Array.isArray(d.players)) return;
      if (d.now) { if (this.pollNow && d.now < this.pollNow) return; this.pollNow = d.now; }
      const now = performance.now(), seen = new Set(), off = d.now ? Date.now() - d.now : 0, awaySeen = new Set();
      for (const p of d.players) {
        const k = String(p.n).toLowerCase();
        if (p.m === 'away' && p.veh && p.veh.was === 'meet') { this.met.set(k, p.ts + off); this.pres.delete(k); this.away.delete(k); continue; } // came to their meeting: kr/hangout.js has them
        if (p.m === 'away' || (p.age || 0) > 45e3) { // not reporting any more: on the way home from that spot (kr/away.js)
          awaySeen.add(k);
          const t0 = p.ts + off + (p.m === 'away' ? 0 : 20e3), was = p.m === 'away' ? (p.veh && p.veh.was) || 'walk' : p.m;
          const o = this.away.get(k);
          const goal = p.veh && p.veh.goal && Number.isFinite(p.veh.goal.x) && Number.isFinite(p.veh.goal.y) ? p.veh.goal : p.veh && p.veh.stay ? { x: p.x, y: p.y, l: '' } : null; // stay: gone without a word, waits on its spot
          if (!o || o.x !== p.x || o.y !== p.y || o.ts !== p.ts || o.was !== was || o.goal?.x !== goal?.x || o.goal?.y !== goal?.y || o.goal?.l !== goal?.l) this.away.set(k, { n: p.n, x: p.x, y: p.y, t0, ts: p.ts, was, goal });
          continue;
        }
        seen.add(k);
        const o = this.pres.get(k);
        if (o && o.ts >= p.ts) continue;
        const cur = o ? this.presPos(o, now) : { x: p.x, y: p.y };
        // the trail of the last seconds (the reporter samples it as it goes): played back a few seconds late, the figure
        // follows the very pavements they walked instead of a straight line between two reports
        const buf = o && o.m === p.m && o.buf ? o.buf : [], tr = p.veh && Array.isArray(p.veh.tr) ? p.veh.tr : null;
        if (tr && p.m !== 'ride') {
          const last = buf.length ? buf[buf.length - 1][2] : -Infinity;
          for (const [x, y, ago] of tr) { const t = p.ts + off - ago; if (t > last + 50) buf.push([x, y, t]); }
          const t = p.ts + off; if (t > (buf.length ? buf[buf.length - 1][2] : -Infinity) + 50) buf.push([p.x, p.y, t]);
          while (buf.length > 2 && buf[1][2] < Date.now() - 40e3) buf.shift();
        }
        this.pres.set(k, { n: p.n, x0: cur.x, y0: cur.y, x: p.x, y: p.y, m: p.m, veh: p.veh, ts: p.ts, tr: now, age: p.age || 0, buf: tr ? buf : null });
      }
      for (const k of [...this.pres.keys()]) if (!seen.has(k)) this.pres.delete(k);
      for (const k of [...this.away.keys()]) if (!awaySeen.has(k)) this.away.delete(k);
      if (Array.isArray(d.cars)) {
        const keep = new Set();
        for (const c of d.cars) {
          const k = String(c.n).toLowerCase(); keep.add(k);
          const rec = this.cars.get(k);
          if (this.car && rec === this.car.rec) continue; // mine, under way: my own position wins
          if (rec) Object.assign(rec, { model: c.model, col: c.col, drive: c.drive, x: c.x, y: c.y, dx: c.dx, dy: c.dy });
          else this.cars.set(k, { n: c.n, model: c.model, col: c.col, x: c.x, y: c.y, dx: c.dx, dy: c.dy, drive: c.drive });
        }
        for (const k of [...this.cars.keys()]) if (!keep.has(k) && !(this.car && this.cars.get(k) === this.car.rec)) this.cars.delete(k);
      }
    }).catch(() => {}).finally(() => { this.pollBusy = false; });
  }
  presPos(o, now) {
    const B = o.buf;
    if (B && B.length) { // DELAY behind real time along the trail
      const t = Date.now() - DELAY;
      if (t <= B[0][2]) return { x: B[0][0], y: B[0][1], moving: false, dx: 0, dy: 1 };
      let i = 1; while (i < B.length && B[i][2] < t) i++;
      if (i >= B.length) { const L = B[B.length - 1], P = B[Math.max(0, B.length - 2)]; return { x: L[0], y: L[1], moving: false, dx: L[0] - P[0], dy: L[1] - P[1] }; }
      const a = B[i - 1], b = B[i], k = (t - a[2]) / Math.max(1, b[2] - a[2]), dx = b[0] - a[0], dy = b[1] - a[1];
      return { x: a[0] + dx * k, y: a[1] + dy * k, moving: Math.hypot(dx, dy) > 0.15, dx, dy };
    }
    const k = Math.min(1, (now - o.tr) / 5000); return { x: o.x0 + (o.x - o.x0) * k, y: o.y0 + (o.y - o.y0) * k, moving: k < 1 && Math.hypot(o.x - o.x0, o.y - o.y0) > 0.5, dx: o.x - o.x0, dy: o.y - o.y0 };
  }
  myName() { const p = this.player(); return p ? p.name.toLowerCase() : this.dbgCar ? 'я' : ''; }
  // a player whose figure this module draws (under control here or reported by the server): the routine leaves them
  busy(r) {
    if (!this.on || !r || !r.n) return false;
    const k = r.n.toLowerCase();
    if (this.active && k === this.myName()) return true;
    if (this.pres.has(k)) return true;
    const w = this.away.get(k); return !!(w && !w.done);
  }
  items(items, inV, time, z, social) {
    if (this.lit) this.lit.length = 0;
    if (!this.on) return;
    const now = performance.now(), me = this.myName(), night = this.o.night ? this.o.night() : 0;
    const lit = this.lit || (this.lit = []); // cars under way keep their lights on at night (app.js draws them with the traffic's)
    const car = c => { if (inV(c.x, c.y, 6)) { items.push({ y: c.y + 0.4, fn: ctx => drawVehicle(ctx, c, night) }); if (!c.still) lit.push(c); } };
    for (const o of this.o.life.solid || []) car(o); // players' cars: parked ones, and mine under way
    if (this.active && this.av && this.mode !== 'ride' && this.mode !== 'drive') {
      const a = this.av, look = this.o.look();
      if (inV(a.x, a.y, 4)) items.push({ y: walkerY(a.x, a.y), fn: ctx => { if (a.alpha < 1) ctx.globalAlpha = Math.max(0, a.alpha); drawAvatar(ctx, a.x, a.y, look, a.dir, a.step, 0.85); ctx.globalAlpha = 1; } });
      const r = me && this.o.find(me); if (r) { social.track(r, a); r.now = this.nowText(this.mode); }
    } else if (this.active && this.mode === 'drive') { const r = me && this.o.find(me); if (r) { r.now = this.nowText('drive'); if (this.car) social.track(r, this.car); }
    }
    this.riders = [];
    const ms = Date.now();
    for (const [k, w] of this.away) {
      if (w.done || (k === me && this.active)) continue;
      const r = this.o.find(k); if (!r) continue;
      const f = this.A.at(w, r.home || r.h, ms);
      if (!f) { w.done = true; continue; }
      r.now = f.text; if (f.hidden) continue;
      if (!inV(f.x, f.y, 4)) continue;
      items.push({ y: walkerY(f.x, f.y), fn: ctx => drawAvatar(ctx, f.x, f.y, r.look, f.dir, f.step, 0.85) });
      social.track(r, f);
    }
    for (const [k, o] of this.pres) {
      if (k === me && this.active) continue;
      const r = this.o.find(k); if (!r) continue;
      const p = this.presPos(o, now);
      r.now = this.nowText(o.m, o.veh);
      if (o.m === 'car') { // driving their car: the car at the reported spot, pointing the way it goes
        const rec = this.cars.get(k); if (!rec) continue;
        const L = Math.hypot(p.dx, p.dy), v = o.veh || {};
        const c = rec.live || (rec.live = new Car(rec)); c.x = p.x; c.y = p.y;
        if (L > 0.3) { c.dx = p.dx / L; c.dy = p.dy / L; } else if (v.dx != null) { c.dx = v.dx; c.dy = v.dy; }
        c.v = p.moving ? 5 : 0; c.sp = c.v;
        this.riders.push({ r, x: c.x, y: c.y + 1.5, veh: { t: 'car' } });
        social.track(r, c); car(c); continue;
      }
      if (o.m === 'ride') { // on board: a marker over the vehicle of that line nearest the reported spot
        let best = null, bd = 60;
        for (const c of this.o.life.cars) { if (!c.tl || !o.veh || c.tl.ref !== String(o.veh.line)) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
        this.riders.push({ r, x: best ? best.x : p.x, y: best ? best.y : p.y, veh: o.veh }); social.track(r, this.riders[this.riders.length - 1]);
        continue;
      }
      if (!inV(p.x, p.y, 4)) continue;
      const dir = p.moving ? dirOf(p.dx, p.dy) : 'down', step = p.moving ? Math.floor(time * 6.5) % 4 : 0;
      items.push({ y: walkerY(p.x, p.y), fn: ctx => drawAvatar(ctx, p.x, p.y, r.look, dir, step, 0.85) });
      social.track(r, p);
    }
  }
  nowText(m, veh) {
    if (m === 'ride') { const v = veh || (this.veh && this.T.label(this.veh)) || {}; const t = v.t || v.type; return 'едет: ' + (t === 'trolley' ? 'троллейбус' : t === 'mini' ? 'маршрутка' : 'автобус') + (v.line || v.ref ? ' №' + (v.line || v.ref) : ''); }
    if (m === 'wait') return 'ждёт на остановке';
    if (m === 'car' || m === 'drive') return 'за рулём своей машины 🚗';
    return 'гуляет по городу';
  }
  // overlay in world coordinates: stop signs, route numbers, the way, riders' markers
  draw(ctx, M, time, z, v) {
    if (!this.on) return;
    ctx.setTransform(...M);
    const ui = (x, y, fn) => { ctx.save(); ctx.translate(x, y); ctx.scale(1 / z, 1 / z); fn(); ctx.restore(); };
    ctx.font = '700 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const o of this.riders || []) ui(o.x, o.y - 4, () => { const t = (o.veh && o.veh.t === 'trolley' ? '🚎 ' : o.veh && o.veh.t === 'car' ? '🚗 ' : '🚌 ') + o.r.n; const w = ctx.measureText(t).width + 14; ctx.fillStyle = 'rgba(22,26,48,.88)'; rr(ctx, -w / 2, -24, w, 18, 9); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(t, 0, -15); });
    { const c = this.myCar(); // my car, where it stands: a small yellow tag
      const C = this.car; if (C) ui(C.x, C.y - 2.6, () => pin(ctx, time, 1));
      if (c && !c.drive && z >= 2 && c.x > v.x0 - 5 && c.x < v.x1 + 5 && c.y > v.y0 - 5 && c.y < v.y1 + 10) ui(c.x, c.y - 2.2, () => pin(ctx, time, 0.75)); }
    if (!this.active) return;
    if (this.av && (this.mode === 'walk' || this.mode === 'wait')) { const a = this.av; // me on foot: a ring at the feet and a tag, so I am found at a glance
      ctx.fillStyle = 'rgba(255,196,70,.28)'; ctx.beginPath(); ctx.ellipse(a.x, a.y, 0.55, 0.26, 0, 0, 7); ctx.fill();
      ui(a.x, a.y - 2.9, () => pin(ctx, time, 1)); }
    if (this.auto && this.auto.pts && this.mode === 'drive') { // the autopilot's way
      const P = this.auto.pts; ctx.strokeStyle = 'rgba(70,150,255,.85)'; ctx.lineWidth = Math.max(0.5, 3.5 / z); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(this.car.x, this.car.y);
      for (let k = this.auto.i + 1; k < P.length; k++) ctx.lineTo(P[k].x, P[k].y);
      ctx.stroke();
      const e = P[P.length - 1]; ctx.fillStyle = 'rgba(70,150,255,.95)'; ctx.beginPath(); ctx.ellipse(e.x, e.y, 1.4, 0.7, 0, 0, 7); ctx.fill();
    }
    // the way ahead
    if (this.path && this.pi < this.path.length && this.mode === 'walk') {
      ctx.strokeStyle = 'rgba(255,196,70,.9)'; ctx.lineWidth = Math.max(0.35, 2.5 / z); ctx.setLineDash([1.2, 1.2]); ctx.beginPath(); ctx.moveTo(this.av.x, this.av.y);
      for (let k = this.pi; k < this.path.length; k++) ctx.lineTo(this.path[k].x, this.path[k].y);
      ctx.stroke(); ctx.setLineDash([]);
      const e = this.path[this.path.length - 1]; ctx.fillStyle = 'rgba(255,196,70,.95)'; ctx.beginPath(); ctx.ellipse(e.x, e.y, 0.9, 0.45, 0, 0, 7); ctx.fill();
    }
    // stop signs: a blue plate on a pole with the letters of the lines
    for (const S of this.stopsVis || []) {
      const sel = this.stop === S;
      ui(S.px, S.py - 2.4, () => { // above head height: the people waiting under it stay in sight
        const lab = S.lines.length ? S.lines.slice(0, 3).map(o => o.L.ref).join(' ') + (S.lines.length > 3 ? '…' : '') : 'М';
        ctx.font = '800 10px Inter, system-ui, sans-serif';
        const w = Math.max(20, ctx.measureText(lab).width + 12);
        ctx.fillStyle = 'rgba(22,26,48,.35)'; ctx.fillRect(-1, -14, 2, 14);
        ctx.fillStyle = sel ? '#ffc446' : '#2456a6'; rr(ctx, -w / 2, -32, w, 18, 6); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = sel ? '#161a30' : '#fff'; ctx.fillText(lab, 0, -23);
      });
    }
    // route numbers over the line vehicles near you
    for (const c of this.o.life.cars) {
      if ((c.type !== 'bus' && c.type !== 'trolley') || c.x < v.x0 - 10 || c.x > v.x1 + 10 || c.y < v.y0 - 10 || c.y > v.y1 + 20) continue;
      const lab = this.T.label(c); if (!lab || (c.tl && c.tl.depot)) continue;
      const mine = c === this.veh;
      ui(c.x, c.y - (c.type === 'trolley' ? 5.2 : 4.2), () => {
        const t = lab.icon + ' ' + lab.ref; ctx.font = '800 11px Inter, system-ui, sans-serif'; const w = ctx.measureText(t).width + 12;
        ctx.fillStyle = mine ? '#ffc446' : lab.t === 'trolley' ? '#2456a6' : lab.t === 'mini' ? '#ffc446' : '#2e7a4c'; rr(ctx, -w / 2, -22, w, 18, 9); ctx.fill();
        ctx.fillStyle = mine || lab.t === 'mini' ? '#161a30' : '#fff'; ctx.fillText(t, 0, -13);
      });
    }
    if (this.mark && this.time - this.mark.t < 0.6) { const k = (this.time - this.mark.t) / 0.6; ctx.strokeStyle = `rgba(255,196,70,${1 - k})`; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.ellipse(this.mark.x, this.mark.y, 0.6 + k * 2, (0.6 + k * 2) * 0.5, 0, 0, 7); ctx.stroke(); }
  }
}
// the marker over me and my car: a small pixel chevron, bobbing a little, in screen pixels (2 per art pixel)
function pin(ctx, t, a) {
  const P = 2, y0 = -4 + Math.round(Math.sin(t * 3) * 1.5);
  ctx.globalAlpha = a; ctx.fillStyle = '#2a2238'; ctx.fillRect(-5.5 * P, y0 - P, 11 * P, P);
  for (let r = 0; r < 5; r++) ctx.fillRect((-5.5 + r) * P, y0 + r * P, (11 - 2 * r) * P, P);
  ctx.fillStyle = '#ffc446'; for (let r = 0; r < 4; r++) ctx.fillRect((-4.5 + r) * P, y0 + r * P, (9 - 2 * r) * P, P);
  ctx.fillStyle = '#fff1b8'; ctx.fillRect(-4.5 * P, y0, 4 * P, P); ctx.fillStyle = '#d98a1e'; ctx.fillRect(-0.5 * P, y0 + 3 * P, P, P);
  ctx.globalAlpha = 1;
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
