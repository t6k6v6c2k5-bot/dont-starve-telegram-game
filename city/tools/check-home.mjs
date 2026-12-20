import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Visit } from '../public/kr/visit.js';
import { homeRoute } from '../worker/home.js';
import { visitRoute } from '../worker/visit.js';
import { lifeRoute } from '../worker/chat.js';
import { needsAt } from '../public/kr/needs.js';

// Run the worker's actual statements in an in-memory SQLite transaction per D1 batch.
const sql = new DatabaseSync(':memory:');
const db = {
  prepare(query) {
    let args = [];
    return {
      bind(...values) { args = query.includes('?1') ? [Object.fromEntries(values.map((v, i) => [i + 1, v]))] : values; return this; },
      async first() { return sql.prepare(query).get(...args); },
      async all() { return this.execute(); },
      async run() { return this.execute(); },
      execute() {
        const stmt = sql.prepare(query);
        if (stmt.columns().length) return { results: stmt.all(...args) };
        const meta = stmt.run(...args);
        return { meta: { ...meta, last_row_id: meta.lastInsertRowid } };
      },
    };
  },
  async batch(statements) {
    sql.exec('BEGIN');
    try {
      const rows = statements.map(s => s.execute());
      sql.exec('COMMIT');
      return rows;
    } catch (e) { sql.exec('ROLLBACK'); throw e; }
  },
};
sql.exec("CREATE TABLE players (tg_id INTEGER PRIMARY KEY, name TEXT, home TEXT, active INTEGER, look TEXT); INSERT INTO players VALUES (1,'Тест','{}',1,NULL),(2,'Друг','{}',0,NULL)");
sql.exec(`CREATE TABLE ignores (from_id INTEGER, to_id INTEGER);
  CREATE TABLE social_prefs (tg_id INTEGER PRIMARY KEY, mute INTEGER, bot_ok INTEGER);
  CREATE TABLE visits (id INTEGER PRIMARY KEY AUTOINCREMENT, guest INTEGER NOT NULL, host INTEGER NOT NULL, st TEXT NOT NULL, ts INTEGER NOT NULL, gx REAL, gy REAL, ga TEXT, gt INTEGER, hx REAL, hy REAL, ha TEXT, ht INTEGER);
  INSERT INTO social_prefs VALUES (3,0,1),(4,1,1),(5,0,0)`);
let now = Date.UTC(2026, 11, 15, 10);
Date.now = () => now;
const sent = [], tasks = [], ctx = { waitUntil: p => tasks.push(p) };
const env = { DB: db, BOT_TOKEN: true }, H = { tgUser: id => id && { id }, json: (d, status = 200) => ({ status, ...d }),
  tg: async (_, method, msg) => sent.push(msg), appUrl: () => 'https://example.org' };
const request = (initData, body) => ({ method: 'POST', json: async () => ({ initData, ...body }) });
const act = (k, id = 1) => homeRoute(request(id, { k }), env, H);
const life = (id, pathname, body) => lifeRoute(request(id, body), env, ctx, { pathname }, H);
const needs = async () => (await life(1, '/api/hangout/mine')).needs;
const visit = (id, path, b) => visitRoute(request(id, b), env, ctx, '/api/visit/' + path, H);
const home = (open = true) => visit(1, 'home', { open });
const invite = n => visit(1, 'invite', { to: 'Гость' + n });
const answer = (n, id, yes = true) => visit(n, 'answer', { id, yes });
const poll = id => life(id, '/api/chat/poll', { atHome: id === 1 });

assert.equal((await act('tea', null)).status, 401);
assert.equal((await act('tea', 2)).status, 403);
for (const k of [null, 1, ['sleep'], 'shop', 'home_tv', 'constructor']) assert.equal((await act(k)).status, 400);
const before = await needs();
assert.deepEqual((await Promise.all([act('coffee'), act('coffee')])).map(r => r.status).sort(), [200, 429]);
assert.deepEqual(await needs(), needsAt('Тест', now, [{ t: now, k: 'home_coffee' }]));
assert.ok((await needs()).food > before.food);
assert.equal((await needs()).social, before.social);
for (const k of ['sleep','nap','shower','bath','tea','cook','eat','tv','read','game','sport','guests']) assert.ok((await act(k)).ok);
const start = now;
now += 1200e3 - 1;
assert.equal((await act('coffee')).status, 429);
now++;
assert.ok((await act('coffee')).ok);
now = start + 10800e3 - 1;
assert.equal((await act('sleep')).status, 429);
now++;
assert.ok((await act('sleep')).ok);
for (let i = 15; i < 40; i++) { now += 1200e3; assert.ok((await act('tea')).ok); }
assert.equal((await act('cook')).status, 429);
now = start + 864e5;
assert.ok((await act('cook')).ok);

for (let n = 3; n <= 10; n++) {
  sql.prepare("INSERT INTO players VALUES (?, ?, '{}', 1, NULL)").run(n, 'Гость' + n);
  if (n < 10) sql.prepare("INSERT INTO chat_messages (room, from_id, to_id, text, ts) VALUES (?, ?, 1, 'Привет', ?)").run('dm:1:' + n, n, now);
}
assert.equal((await invite(3)).status, 409);
await home();
assert.equal((await invite(10)).status, 409);
sql.exec('INSERT INTO ignores VALUES (3,1)');
assert.equal((await invite(3)).status, 409);
sql.exec('DELETE FROM ignores');
const { id } = await invite(3);
assert.ok(id);
assert.equal((await invite(3)).status, 409);
assert.deepEqual((await poll(3)).invite, { id, n: 'Тест', left: 600e3, look: null });
assert.equal((await answer(4, id)).status, 404);
assert.ok((await answer(3, id)).ok);
assert.equal((await answer(3, id)).status, 409);
assert.deepEqual((await poll(1)).arrivals, [{ id, n: 'Гость3', look: null }]);
const pos = (n, body) => visit(n, 'pos', { id, x: 2, y: 3, ...body });
await pos(3, { pose: 'sit', act: '<b>Смотрю ТВ 📺</b>', a: 'ТВ' });
const other = (await pos(1, { pose: 'fake', act: 'a'.repeat(60) })).other;
assert.deepEqual(other, { n: 'Гость3', x: 2, y: 3, look: null, a: 'ТВ', pose: 'sit', act: 'Смотрю ТВ 📺', age: 0 });
assert.deepEqual((await poll(1)).arrivals, []);
const host = (await pos(3)).other;
assert.equal(host.pose, 'stand');
assert.equal(host.act.length, 40);
await visit(3, 'end', { id });
const second = await invite(3);
assert.ok((await answer(3, second.id, false)).ok);
assert.equal((await poll(3)).invite, null);
const four = await invite(4);
assert.ok((await invite(5)).ok);
await Promise.all(tasks);
assert.deepEqual(sent.map(m => m.text), ['🏠 Тест зовёт тебя в гости']);
await home(false);
assert.equal((await answer(4, four.id)).error, 'out');
await home();
const stale = await invite(6);
now += 60e3;
assert.equal((await answer(6, stale.id)).error, 'out');
now += 540e3;
await home();
assert.equal((await poll(6)).invite, null);
assert.equal((await answer(6, stale.id)).error, 'too late');
assert.ok((await invite(7)).ok);
assert.equal((await invite(8)).status, 429);
now += 3600e3;
await home();
const group = await Promise.all([3, 4, 5, 6, 7].map(invite));
const accepted = await Promise.all(group.map((r, i) => answer(i + 3, r.id)));
assert.equal(accepted.filter(r => r.ok).length, 4);
assert.equal(accepted.filter(r => r.error === 'busy').length, 1);
assert.equal((await invite(8)).status, 409);
await home(false);
assert.equal((await visit(3, 'pos', { id: group[0].id })).st, 'gone');
// Run the client invitation path with the real worker routes and a minimal scene/DOM.
globalThis.document = { head: { appendChild() {} }, body: { appendChild() {} }, createElement: () => ({ style: {}, addEventListener() {}, remove() {} }) };
now += 3600e3;
await home();
assert.ok((await invite(3)).ok);
const scene = { isOpen: () => false, open(h, opt) { this.opt = opt; this.isOpen = () => true; return true; } };
const api = n => async (path, body) => {
  const d = path === '/api/flat/get' ? { status: 200 } : await visit(n, path.split('/').pop(), body);
  return { ok: d.status === 200, d, status: d.status };
};
const guest = new Visit({ api: api(3), home: () => scene, prepare() {}, resident: () => ({ home: {} }) });
guest.poll = () => {};
guest.onVisits(await poll(3));
assert.match(guest.ask.innerHTML, /Пойти/);
await guest.ask.onclick({ target: { closest: () => ({ dataset: { y: '1' } }) } });
assert.equal(scene.opt.owner, 'Тест');
assert.ok(scene.opt.stairs);
scene.mode = 'flat';
scene.av = { x: 2, y: 3, pose: 'lie', act: 'Отдыхаю' };
await guest.positions();
const flat = { isOpen: () => true, opt: {}, mode: 'flat', av: { x: 4, y: 5, pose: 'sit', act: 'Пью чай' } };
const notes = [], owner = new Visit({ api: api(1), home: () => flat, toast: msg => notes.push(msg) });
owner.inside = true;
owner.poll = () => {};
owner.onVisits(await poll(1));
owner.onVisits(await poll(1));
assert.deepEqual(notes, ['👋 Гость3 пришёл в гости']);
assert.ok(!owner.ask);
await owner.positions();
assert.equal(flat.opt.others()[0].pose, 'lie');
await guest.positions();
assert.equal(scene.opt.others()[0].act, 'Пью чай');
await home(false);

// Ordinary intercom rings still require a host answer.
now += 10000;
await poll(1);
const bell = await visit(3, 'ring', { to: 'Тест' });
assert.ok(bell.id);
assert.equal((await poll(1)).ring.id, bell.id);
assert.ok((await answer(1, bell.id)).ok);
assert.equal((await visit(3, 'pos', { id: bell.id })).st, 'in');
await Promise.all(tasks);
sql.close();
console.log('OK home activities, needs, visits migration, invitations, notifications, limits and positions');
