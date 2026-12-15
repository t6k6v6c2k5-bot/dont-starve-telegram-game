import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { flatRoute } from '../worker/flat.js';
import { CAR_MODELS, carOf } from '../worker/presence.js';

// Run the worker's actual statements in an in-memory SQLite transaction per D1 batch.
const sql = new DatabaseSync(':memory:');
const db = {
  prepare(query) {
    const stmt = sql.prepare(query);
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      first() { return stmt.get(...args); },
      async run() { return this.execute(); },
      execute() { return stmt.columns().length ? { results: stmt.all(...args) } : { meta: stmt.run(...args) }; },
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
sql.exec('CREATE TABLE players (tg_id INTEGER PRIMARY KEY, name TEXT, home TEXT, active INTEGER)');
const home = JSON.stringify({ ex: 100, ey: 200 });
for (let id = 1; id <= 4; id++)
  sql.prepare('INSERT INTO players VALUES (?, ?, ?, ?)').run(id, 'Игрок ' + id, id === 3 ? '{}' : home, id === 4 ? 0 : 1);
let now = Date.UTC(2026, 11, 15);
Date.now = () => now;
const request = (path, body = {}, id = 1) => flatRoute({ json: async () => body }, { DB: db }, '/api/car/' + path,
  { tgUser: () => id && { id }, json: (d, status = 200) => ({ status, ...d }) });
const shop = () => request('shop');
assert.equal((await request('shop', {}, 0)).status, 401);
assert.equal((await request('shop', {}, 4)).status, 403);
const { models, coins, car } = await shop();
assert.equal(coins, 300);
assert.equal(car, null);
assert.deepEqual(models.map(m => m.model).sort(), [...CAR_MODELS].sort());
for (const m of models) {
  assert.ok(m.name && m.price >= 1200 && m.price <= 4900);
  assert.ok(m.cols.length >= 6 && m.cols.length <= 8 && m.cols.every(c => /^#[a-f0-9]{6}$/.test(c)));
}
const cheap = models[0], top = models.at(-1);
const offer = { model: cheap.model, col: cheap.cols[1], x: 148, y: 264, dx: 0, dy: -1, price: -5000 };
const buy = (changes, id) => request('buy', { ...offer, ...changes }, id);
for (const bad of [{ model: 'fake' }, { col: '#000000' }, { y: 264.01 }, { x: '100' }, { dx: null }, { dy: 0 }])
  assert.equal((await buy(bad)).status, 400);
assert.equal((await buy({}, 3)).status, 400);
assert.deepEqual(await buy(), { status: 409, error: 'coins', need: cheap.price - 300 });
assert.equal((await shop()).car, null);
sql.exec('UPDATE wallets SET coins = 5000');
const race = await Promise.all([buy(), buy()]);
assert.equal(race.filter(r => r.ok).length, 1);
assert.equal(race.filter(r => r.status === 429).length, 1);
const first = await shop();
assert.equal(first.coins, 5000 - cheap.price);
assert.deepEqual({ ...first.car }, { model: cheap.model, col: offer.col });
const { price, ...parked } = offer;
assert.deepEqual({ ...await carOf({ DB: db }, 1) }, parked);
now += 9999;
assert.equal((await buy()).error, 'too often');
now++;
assert.equal((await buy({ trade: null })).error, 'stale');
assert.equal((await buy({ model: top.model })).need, top.price - cheap.price * 0.4 - first.coins);
const second = models[2], cost = second.price - cheap.price * 0.4;
sql.exec("CREATE TRIGGER fail BEFORE INSERT ON cars BEGIN SELECT RAISE(ABORT, 'test rollback'); END");
await assert.rejects(buy({ model: second.model }), /test rollback/);
assert.deepEqual(await shop(), first);
sql.exec('DROP TRIGGER fail');
assert.equal((await buy({ model: second.model })).coins, first.coins - cost);
now += 10000;
assert.equal((await buy()).coins, first.coins - cost - cheap.price + second.price * 0.4);
now += 10000;
const before = await shop();
assert.equal((await buy()).error, 'daily');
assert.deepEqual(await shop(), before);
await request('shop', {}, 2);
now += 86400000 - 30000;
assert.ok((await buy()).ok);
sql.exec('UPDATE wallets SET coins = 5000');
assert.ok((await buy({ model: top.model }, 2)).ok);
now += 10000;
assert.equal((await buy({}, 2)).coins, 5000 - top.price + top.price * 0.4 - cheap.price);
now += 10000;
sql.exec('UPDATE wallets SET coins = 5000');
assert.ok((await buy({ model: top.model })).ok);
now += 10000;
sql.exec('UPDATE wallets SET coins = 4900');
assert.equal((await buy()).coins, 5000);
sql.close();
console.log('OK car catalog, parking, wallet, trade-in, concurrent purchases, rollback, rolling limits');
