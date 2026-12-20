// Client regressions with local events, stubbed API responses and no browser or timers.
import assert from 'node:assert/strict';
import { swipeClose } from '../public/kr/swipe.js';
import { Visit } from '../public/kr/visit.js';
import { kyivTime } from '../public/kr/schedule.js';

function element() {
  const handlers = {}, children = {};
  return {
    style: {}, dataset: {}, scrollTop: 0, classList: { add() {}, remove() {} },
    addEventListener(k, f) { handlers[k] = f; },
    touch(k, x, y, count = 1) {
      const t = { clientX: x, clientY: y };
      handlers['touch' + k]({ target: { closest: () => null }, touches: Array(count).fill(t), changedTouches: [t] });
    },
    getBoundingClientRect: () => ({ top: 0 }),
    querySelector: k => children[k] ||= element(),
    appendChild() {}, insertBefore() {}, remove() { this.removed = true; },
  };
}
globalThis.location = { search: '' };
globalThis.window = {};
globalThis.document = { visibilityState: 'visible', head: element(), body: element(), createElement: element, getElementById: element };
globalThis.setInterval = () => {};
const events = new EventTarget();
globalThis.addEventListener = events.addEventListener.bind(events);
globalThis.dispatchEvent = events.dispatchEvent.bind(events);
globalThis.localStorage = { getItem: () => 'null', setItem() { throw Error('private mode'); } };

const { Control } = await import('../public/kr/control.js');
const { Phone } = await import('../public/kr/phone.js');
const { ShopScene } = await import('../public/kr/shop.js');
const { Chat } = await import('../public/kr/chat.js');
const { Quests } = await import('../public/kr/quests.js');
const { XMAS } = await import('../public/kr/xmas.js');
const { flatThumb } = await import('../public/kr/flatthumb.js');

const panel = element();
let closed = 0;
swipeClose(panel, () => closed++);
for (const [x, y, end, count] of [[0, 150, 'cancel', 1], [200, 110, 'end', 1], [0, 140, 'end', 2], [0, 10, 'end', 1]]) {
  panel.touch('start', 0, 0);
  panel.touch('move', 0, 130);
  if (count === 2) panel.touch('start', 0, 0, count);
  panel.touch(end, x, y);
  assert.equal(closed, 0);
  assert.equal(panel.style.translate, '');
}
panel.scrollTop = 10;
panel.touch('start', 0, 0); panel.touch('end', 0, 110);
assert.equal(closed, 0);
panel.scrollTop = 0;
panel.touch('start', 0, 0); panel.touch('end', 0, 110);
assert.equal(closed, 1);

const visit = new Visit({ home: () => ({ isOpen: () => false }), api: assert.fail });
visit.intercom('Улица', []);
const bg = visit.panelBg;
assert.match(visit.panel.innerHTML, /aria-label="Закрыть"/);
bg.onclick();
assert.ok(bg.removed && !visit.panel);
for (const how of ['swipe', 'outside', 'x']) {
  visit.onRing({ id: how, n: '<Гость>' }, true);
  const ask = visit.ask, bg = visit.askBg;
  assert.match(ask.innerHTML, /&lt;Гость&gt;/);
  if (how === 'swipe') { ask.touch('start', 0, 0); ask.touch('end', 0, 130); }
  if (how === 'outside') bg.onclick();
  if (how === 'x') await ask.onclick({ target: { closest: () => ({ dataset: { k: 'x' } }) } });
  assert.ok(!visit.ask && ask.removed && bg.removed);
}

const phone = Object.assign(Object.create(Phone.prototype), { el: element(), screen: 'invite', render() {} });
assert.ok(phone.back()); assert.equal(phone.screen, 'flat');
assert.ok(phone.back()); assert.equal(phone.screen, 'home');

const day = kyivTime(Date.now()).day;
let claims = 0, back = 0;
const ctl = { active: true, mode: 'ride', av: { x: XMAS.x, y: XMAS.y } };
const wallet = new Quests({ ctl: () => ctl, mine: () => true, syncBack: () => back++,
  api: async (_, b) => { if (b.claim) claims++; return { ok: false }; } });
const data = { day, coins: 300, quests: [{ id: 'tree', n: 1 }, { id: 'walk', n: 500 }] };
wallet.apply(data);
wallet.open(); wallet.bg.onclick(); assert.equal(back, 2); assert.ok(!wallet.isOpen());
wallet.tick(); assert.equal(claims, 0);
ctl.mode = 'walk'; wallet.tick(); await Promise.resolve();
ctl.av.x += 10;
wallet.tick(); assert.equal(claims, 1);
wallet.add('walk', 20); assert.equal(wallet.prog().walk, 30);
wallet.apply({ ...data, day: day - 1, coins: 1 }); assert.equal(wallet.coins, 300);
wallet.apply({ ...data, day: day + 1 }); assert.deepEqual(wallet.prog(), {});

const received = [];
addEventListener('kr-quest', e => received.push(e.detail));
for (const household of [true, false]) {
  const shop = new ShopScene({ api: async () => ({ ok: true, d: { coins: 270 } }) });
  Object.assign(shop, { p: {}, till: true, bag: [{ id: household ? 'soap' : 'milk', household }], update() {} });
  const pending = shop.buy(); shop.p = null;
  await pending;
  assert.equal(wallet.coins, 270);
  assert.equal(received.length, household ? 0 : 1);
}
for (const [tab, id] of [['district', 1], ['city', null], ['city', 2]]) {
  const chat = Object.assign(Object.create(Chat.prototype), {
    view: tab, tab, form: {}, input: { value: 'Тест' }, drafts: new Map(), rooms: { [tab]: [] },
    o: { toast() {}, buzz() {} }, api: async () => ({ ok: true, d: { msg: { id } } }), say() {}, isOpen: () => false,
  });
  await chat.send();
}
assert.deepEqual(received, ['shop', 'chat']);

const line = { t: 'bus', ref: '7', kind: 'автобус', icon: '🚌' };
const stop = { p: {}, name: 'Парк', lines: [] };
const vehicle = { x: 1, y: 1, dx: 1, dy: 0, dwell: 5, served: 1 };
const c = Object.assign(Object.create(Control.prototype), {
  active: true, seq: 0, mode: 'wait', av: { x: 0, y: 0 }, stop,
  o: { life: { cars: [] }, toast() {} }, status() {}, ui: { sheet: element(), ctx: element() },
  T: { label: () => line, arrivals: () => [{ lab: line, here: true, c: vehicle }], nextStops: () => [], stopName: () => 'Конечная' },
  homePlan: { t: 'bus', ref: '7', S: { p: {} }, exit: { name: 'Центр' } },
});
c.renderSheet(); assert.equal(c.mode, 'wait');
c.homePlan.S = stop; c.homePlan.t = 'trolley';
c.renderSheet(); assert.doesNotMatch(c.ui.sheet.innerHTML, /7 ★/);
c.board(vehicle); assert.equal(c.homePlan, null);
c.mode = 'ride'; vehicle.served = 2; c.renderRide(true);
assert.match(c.ui.sheet.innerHTML, /Конечная/);
c.freeSpot = () => ({ x: 1, y: 1 }); c.riding(.1);
assert.ok(!vehicle.rider && !vehicle.pin && c.ui.sheet.hidden && c.mode === 'walk');
c.covers = () => true; c.G = { done: Promise.resolve() };
const walk = c.walkTo(2, 1); c.cancelRouting(); await walk;
assert.equal(c.path, null);

c.mode = 'drive'; c.home = { x: 20, y: 20, nx: 0, ny: 1 };
c.auto = { label: 'Старый маршрут' };
c.startAuto = (n, walk) => { assert.equal(c.auto, null); assert.ok(walk && n.then.home); };
c.goHome(); assert.equal(c.nav.label, 'Домой');
Object.assign(c, { mode: 'alight', alT: 1, from: c.av, to: c.av, ensureGraph() {},
  afterAlight: { dest: { x: 10, y: 10 } }, walkTo: assert.fail });
const timer = globalThis.setTimeout;
let resume;
globalThis.setTimeout = f => { resume = f; };
try { c.alighting(1); } finally { globalThis.setTimeout = timer; }
c.cancelRouting(); resume();

let loads = 0;
const fresh = new Quests({ mine: () => true, api: async () => { loads++; return { ok: true, d: data }; } });
const loading = Promise.all([fresh.load(), fresh.load()]);
fresh.setCoins(230); await loading;
assert.equal(fresh.coins, 230);
assert.equal(loads, 1); assert.equal(fresh.day, day);

// Canvas smoke test with no art downloads. Check cache reuse and invalidation at both light extremes.
globalThis.fetch = async () => ({ ok: false });
const ctx = { globalAlpha: 1, save() {}, restore() {}, translate() {}, scale() {}, fillRect() {}, drawImage() {},
  createRadialGradient: () => ({ addColorStop() {} }) };
globalThis.OffscreenCanvas = class { getContext() { return ctx; } };
document.createElement = () => ({ getContext: () => ctx });
for (let i = 0; i < 8; i++) {
  const h = { ti: i, tj: 1, bi: i, floor: i, levels: 9 }, patch = {};
  const thumb = (night, height = 48, p = patch) => flatThumb('test', h, 'Тест', null, night, 96, height, 12, p);
  const day = thumb(0);
  assert.equal(thumb(0), day);
  assert.notEqual(thumb(1), day);
  assert.notEqual(thumb(0, 64), day);
  assert.notEqual(thumb(0, 48, {}), day);
}
console.log('OK gestures, visits, phone, wallet, quests, checkout, chat, transport, paths, 8 flat thumbnail seeds');
