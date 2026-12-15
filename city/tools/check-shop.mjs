import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { flatRoute } from '../worker/flat.js';
import { shopRoute } from '../worker/shop.js';
import { lifeRoute } from '../worker/chat.js';
import { needsAt } from '../public/kr/needs.js';

// Run the worker's actual statements in an in-memory SQLite transaction per D1 batch.
const sql = new DatabaseSync(':memory:');
const db = {
  prepare(query) {
    let args = [];
    return {
      bind(...values) { args = query.includes('?1') ? [Object.fromEntries(values.map((v, i) => [i + 1, v]))] : values; return this; },
      first() { return sql.prepare(query).get(...args); },
      async all() { return this.execute(); },
      async run() { return this.execute(); },
      execute() { const stmt = sql.prepare(query); return stmt.columns().length ? { results: stmt.all(...args) } : { meta: stmt.run(...args) }; },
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
let now = Date.UTC(2026, 11, 15, 10);
Date.now = () => now;
const env = { DB: db }, H = { tgUser: id => id && { id }, json: (d, status = 200) => ({ status, ...d }) };
const request = body => ({ method: 'POST', json: async () => body });
const buy = (items, initData = 1) => shopRoute(request({ items, initData, price: -900, cost: 0 }), env, H);
const wallet = async () => (await flatRoute(request({ initData: 1 }), env, '/api/flat/get', H)).coins;
const needs = async () => (await lifeRoute(request({ initData: 1 }), env, {}, { pathname: '/api/hangout/mine' }, H)).needs;
assert.deepEqual(await buy(['milk'], null), { status: 401, error: 'bad initData' });
assert.equal((await buy(['milk'], 2)).status, 403);
for (const bad of [null, [], 'milk', ['milk', 'fake'], [{ id: 'milk', price: 1 }], Array(21).fill('bread')])
  assert.equal((await buy(bad)).status, 400);
assert.deepEqual(await buy(Array(20).fill('coffee')), { status: 409, error: 'coins', need: 180 });
assert.equal(await wallet(), 300);
const before = await needs();
const basket = ['bread', 'milk', 'milk', 'soap'];
const race = await Promise.all([buy(basket), buy(basket)]);
assert.deepEqual(race.find(r => r.ok), { status: 200, ok: true, coins: 266 });
assert.equal(race.find(r => r.status === 429).error, 'too often');
assert.equal(await wallet(), 266);
const events = [{ t: now, k: 'shop' }];
assert.deepEqual(await needs(), needsAt('Тест', now, events));
assert.ok((await needs()).food > before.food);
now += 9999;
assert.equal((await buy(['soap'])).retryAfter, 1);
now++;
sql.exec("CREATE TRIGGER fail BEFORE INSERT ON shop_sales BEGIN SELECT RAISE(ABORT, 'rollback'); END");
await assert.rejects(buy(['milk']), /rollback/);
assert.equal(await wallet(), 266);
sql.exec('DROP TRIGGER fail');
assert.equal((await buy(['soap'])).coins, 255);
assert.deepEqual(await needs(), needsAt('Тест', now, events));
now += 10000;
assert.equal((await buy(Array(20).fill('bread'))).coins, 155);
now += 10000;
assert.equal((await buy(['bread'])).error, 'daily');
now += 86400000 - 30000;
assert.equal((await buy(['bread'])).coins, 150);
sql.close();
console.log('OK shop checkout, wallet, validation, rollback, rolling limits and needs');
